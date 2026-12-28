const {
  app,
  BrowserWindow,
  Menu,
  Notification,
  Tray,
  ipcMain,
  nativeImage,
  screen,
  shell,
} = require("electron");
const fs = require("fs");
const path = require("path");
const { createClient } = require("@supabase/supabase-js");

const SUPABASE_URL = "https://vwtwvqdkzjdnhgnhvigh.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_G6cs1OHSHPa6vCMkdbS1Hw_9YUJOhtd";
const BLOOMLIST_URL = "https://bloomlist-ten.vercel.app";

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
}

let mossWindow = null;
let settingsWindow = null;
let taskWidgetWindow = null;
let bloomlistWindow = null;
let tray = null;
let isQuitting = false;
let pollTimer = null;
let cachedTasksPayload = { tasks: [], loading: false, offline: false, error: null };

const statePath = () => path.join(app.getPath("userData"), "moss-state.json");
const sessionPath = () => path.join(app.getPath("userData"), "moss-session.json");

const defaultState = {
  name: "Moss",
  look: "sage",
  animationsEnabled: true,
  visible: true,
  openAtLogin: false,
  maxPerDay: 3,
  quietStart: null,
  quietEnd: null,
  position: null,
  widgetPosition: null,
  keepWidgetOnRestore: false,
  notifiedToday: { date: "", ids: [] },
  userEmail: null,
  upcomingReminders: [],
};

let state = { ...defaultState };

function loadState() {
  try {
    if (fs.existsSync(statePath())) {
      const parsed = JSON.parse(fs.readFileSync(statePath(), "utf8"));
      state = { ...defaultState, ...parsed };
    }
  } catch (error) {
    console.error("Could not load Moss state:", error);
  }
}

function saveState() {
  try {
    fs.writeFileSync(statePath(), JSON.stringify(state, null, 2), "utf8");
  } catch (error) {
    console.error("Could not save Moss state:", error);
  }
}

function createFileStorage() {
  let cache = {};
  try {
    if (fs.existsSync(sessionPath())) {
      cache = JSON.parse(fs.readFileSync(sessionPath(), "utf8"));
    }
  } catch {
    cache = {};
  }
  const persist = () => {
    try {
      fs.writeFileSync(sessionPath(), JSON.stringify(cache), "utf8");
    } catch (error) {
      console.error("Could not persist session:", error);
    }
  };
  return {
    getItem: (key) => (Object.prototype.hasOwnProperty.call(cache, key) ? cache[key] : null),
    setItem: (key, value) => {
      cache[key] = String(value);
      persist();
    },
    removeItem: (key) => {
      delete cache[key];
      persist();
    },
  };
}

let supabase = null;
function getSupabase() {
  if (!supabase) {
    supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
      auth: {
        storage: createFileStorage(),
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: false,
      },
    });
  }
  return supabase;
}

function broadcastState() {
  const payload = { ...state };
  if (mossWindow && !mossWindow.isDestroyed()) {
    mossWindow.webContents.send("moss:state-updated", payload);
  }
  if (settingsWindow && !settingsWindow.isDestroyed()) {
    settingsWindow.webContents.send("moss:state-updated", payload);
  }
}

function clampPosition(x, y, width, height) {
  const displays = screen.getAllDisplays();
  const match = displays.find((d) => {
    const b = d.workArea;
    return x >= b.x - width / 2 && x <= b.x + b.width && y >= b.y - height / 2 && y <= b.y + b.height;
  });
  const area = (match || screen.getPrimaryDisplay()).workArea;
  return {
    x: Math.min(Math.max(x, area.x), area.x + area.width - width),
    y: Math.min(Math.max(y, area.y), area.y + area.height - height),
  };
}

function createMossWindow() {
  const width = 320;
  const height = 340;
  const primary = screen.getPrimaryDisplay().workArea;
  const initialPos = state.position
    ? clampPosition(state.position.x, state.position.y, width, height)
    : { x: primary.x + primary.width - width - 24, y: primary.y + primary.height - height - 24 };

  mossWindow = new BrowserWindow({
    width,
    height,
    x: initialPos.x,
    y: initialPos.y,
    transparent: true,
    frame: false,
    alwaysOnTop: true,
    resizable: false,
    hasShadow: false,
    skipTaskbar: false,
    show: state.visible !== false,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  mossWindow.setAlwaysOnTop(true, "screen-saver");
  mossWindow.loadFile(path.join(__dirname, "moss.html"));

  mossWindow.on("close", (event) => {
    if (!isQuitting) {
      event.preventDefault();
      mossWindow.hide();
      state.visible = false;
      saveState();
      broadcastState();
    }
  });
}

function openSettingsWindow(tab = "settings") {
  if (settingsWindow && !settingsWindow.isDestroyed()) {
    settingsWindow.show();
    settingsWindow.focus();
    settingsWindow.webContents.send("moss:switch-tab", tab);
    return;
  }
  settingsWindow = new BrowserWindow({
    width: 520,
    height: 640,
    title: "Moss Companion — Settings & Reminders",
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  settingsWindow.loadFile(path.join(__dirname, "settings.html"));
  settingsWindow.webContents.once("did-finish-load", () => {
    settingsWindow.webContents.send("moss:switch-tab", tab);
  });
}

function broadcastTasks() {
  if (taskWidgetWindow && !taskWidgetWindow.isDestroyed()) {
    taskWidgetWindow.webContents.send("moss:tasks-updated", cachedTasksPayload);
  }
}

async function fetchTasksForWidget() {
  cachedTasksPayload = { ...cachedTasksPayload, loading: true, error: null };
  broadcastTasks();
  try {
    const client = getSupabase();
    const { data: sessionData, error: sessionError } = await client.auth.getSession();
    if (sessionError || !sessionData?.session?.user) {
      cachedTasksPayload = { tasks: [], loading: false, offline: false, error: "Sign in via Settings to sync tasks." };
      broadcastTasks();
      return cachedTasksPayload;
    }
    const { data, error } = await client
      .from("bloomlist_user_state")
      .select("state_value")
      .eq("user_id", sessionData.session.user.id)
      .eq("state_key", "get-it-done.tasks.v1")
      .maybeSingle();
    if (error) throw error;
    const tasks = Array.isArray(data?.state_value) ? data.state_value : [];
    cachedTasksPayload = { tasks, loading: false, offline: false, error: null };
    broadcastTasks();
    return cachedTasksPayload;
  } catch (error) {
    cachedTasksPayload = { ...cachedTasksPayload, loading: false, offline: true, error: null };
    broadcastTasks();
    return cachedTasksPayload;
  }
}

function showTaskWidget() {
  if (taskWidgetWindow && !taskWidgetWindow.isDestroyed()) {
    taskWidgetWindow.show();
    void fetchTasksForWidget();
    return;
  }
  const width = 320;
  const height = 400;
  const primary = screen.getPrimaryDisplay().workArea;
  const initialPos = state.widgetPosition
    ? clampPosition(state.widgetPosition.x, state.widgetPosition.y, width, height)
    : { x: primary.x + 24, y: primary.y + primary.height - height - 24 };

  taskWidgetWindow = new BrowserWindow({
    width,
    height,
    minWidth: 260,
    minHeight: 72,
    x: initialPos.x,
    y: initialPos.y,
    transparent: true,
    frame: false,
    alwaysOnTop: true,
    minimizable: false,
    resizable: true,
    hasShadow: false,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  taskWidgetWindow.setAlwaysOnTop(true, "screen-saver");
  taskWidgetWindow.loadFile(path.join(__dirname, "task-widget.html"));
  taskWidgetWindow.on("close", (event) => {
    if (!isQuitting) {
      event.preventDefault();
      taskWidgetWindow.hide();
    }
  });
  void fetchTasksForWidget();
}

function hideTaskWidget() {
  if (taskWidgetWindow && !taskWidgetWindow.isDestroyed()) {
    taskWidgetWindow.hide();
  }
}

function openBloomListWindow() {
  if (bloomlistWindow && !bloomlistWindow.isDestroyed()) {
    if (bloomlistWindow.isMinimized()) bloomlistWindow.restore();
    bloomlistWindow.show();
    bloomlistWindow.focus();
    return;
  }
  bloomlistWindow = new BrowserWindow({
    width: 1200,
    height: 820,
    title: "BloomList",
    autoHideMenuBar: true,
  });
  bloomlistWindow.loadURL(BLOOMLIST_URL);

  bloomlistWindow.on("minimize", () => {
    showTaskWidget();
  });
  bloomlistWindow.on("restore", () => {
    if (!state.keepWidgetOnRestore) hideTaskWidget();
  });
  bloomlistWindow.on("show", () => {
    if (!state.keepWidgetOnRestore) hideTaskWidget();
  });
  bloomlistWindow.on("close", (event) => {
    if (!isQuitting) {
      event.preventDefault();
      bloomlistWindow.hide();
    }
  });
}

function createTray() {
  // 16x16 sage green circle PNG data URL
  const iconDataUrl =
    "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAYAAAAf8/9hAAAAWUlEQVR4nGNgGAWjgP6AkeE/AyMDw38GBgYGBgYGBkYGBgYGJgYGBhYGBgYmBgYGZgYGBhYGBgYmBgYGZgYGBhYGBgYmBgYGZgYGBhYGBgYmBgYGZgYGBgYGAB4pBAlj6n5QAAAAAElFTkSuQmCC";
  const icon = nativeImage.createFromDataURL(iconDataUrl);
  tray = new Tray(icon);
  tray.setToolTip("Moss — BloomList Companion");
  const buildMenu = () =>
    Menu.buildFromTemplate([
      {
        label: state.visible ? "Hide Moss" : "Show Moss",
        click: () => {
          if (state.visible) {
            mossWindow?.hide();
            state.visible = false;
          } else {
            mossWindow?.show();
            state.visible = true;
          }
          saveState();
          broadcastState();
          tray.setContextMenu(buildMenu());
        },
      },
      { label: "Open BloomList", click: () => shell.openExternal(BLOOMLIST_URL) },
      { label: "Reminders", click: () => openSettingsWindow("reminders") },
      { label: "Settings", click: () => openSettingsWindow("settings") },
      { type: "separator" },
      {
        label: "Exit Moss",
        click: () => {
          isQuitting = true;
          app.quit();
        },
      },
    ]);
  tray.setContextMenu(buildMenu());
  tray.on("click", () => {
    if (mossWindow?.isVisible()) {
      mossWindow.focus();
    } else {
      mossWindow?.show();
      state.visible = true;
      saveState();
      broadcastState();
    }
  });
}

function isWithinQuietHours(now, quietStart, quietEnd) {
  if (!quietStart || !quietEnd) return false;
  const [sh, sm] = quietStart.split(":").map(Number);
  const [eh, em] = quietEnd.split(":").map(Number);
  if ([sh, sm, eh, em].some((n) => Number.isNaN(n))) return false;
  const current = now.getHours() * 60 + now.getMinutes();
  const start = sh * 60 + sm;
  const end = eh * 60 + em;
  if (start <= end) return current >= start && current < end;
  return current >= start || current < end;
}

function sendReminderNotification(item) {
  if (Notification.isSupported()) {
    const notif = new Notification({
      title: `Moss: ${item.source}`,
      body: item.title,
    });
    notif.on("click", () => shell.openExternal(BLOOMLIST_URL));
    notif.show();
  }
  if (mossWindow && !mossWindow.isDestroyed() && mossWindow.isVisible()) {
    mossWindow.webContents.send("moss:reminder-popup", {
      eyebrow: item.source,
      title: item.title,
      body: item.title,
    });
  }
}

async function pollSupabaseReminders() {
  const client = getSupabase();
  const { data: sessionData, error: sessionError } = await client.auth.getSession();
  if (sessionError || !sessionData?.session?.user) {
    state.userEmail = null;
    state.upcomingReminders = [];
    broadcastState();
    return;
  }

  const user = sessionData.session.user;
  state.userEmail = user.email || "Signed in";

  const todayStr = new Date().toISOString().slice(0, 10);
  if (state.notifiedToday?.date !== todayStr) {
    state.notifiedToday = { date: todayStr, ids: [] };
  }

  try {
    const [prefsRes, mossRemRes, goalRemRes, goalsRes, tasksRes, companionRes] = await Promise.all([
      client
        .from("moss_reminder_preferences")
        .select("reminders_enabled,quiet_start,quiet_end,max_per_day,desktop_notifications_enabled")
        .eq("user_id", user.id)
        .maybeSingle(),
      client
        .from("moss_scheduled_reminders")
        .select("id,title,reminder_at,snoozed_until,category")
        .eq("user_id", user.id)
        .is("completed_at", null)
        .is("dismissed_at", null)
        .order("reminder_at", { ascending: true })
        .limit(20),
      client
        .from("goal_reminders")
        .select("id,title,reminder_at,snoozed_until,kind")
        .eq("user_id", user.id)
        .is("completed_at", null)
        .order("reminder_at", { ascending: true })
        .limit(20),
      client
        .from("yearly_goals")
        .select("id,title,target_date,status")
        .eq("user_id", user.id)
        .eq("status", "active")
        .not("target_date", "is", null)
        .limit(20),
      client
        .from("bloomlist_user_state")
        .select("state_value")
        .eq("user_id", user.id)
        .eq("state_key", "get-it-done.tasks.v1")
        .maybeSingle(),
      client
        .from("bloomlist_user_state")
        .select("state_value")
        .eq("user_id", user.id)
        .eq("state_key", "bloomlist.companion.v1")
        .maybeSingle(),
    ]);

    const remoteCompanion = companionRes.data?.state_value;
    if (remoteCompanion && typeof remoteCompanion === "object") {
      if (typeof remoteCompanion.name === "string" && remoteCompanion.name.trim()) {
        state.name = remoteCompanion.name.trim().slice(0, 16);
      }
      if (["sage", "rose", "lavender"].includes(remoteCompanion.look)) {
        state.look = remoteCompanion.look;
      }
    }

    if (prefsRes.data) {
      if (prefsRes.data.quiet_start && !state.quietStart) state.quietStart = prefsRes.data.quiet_start.slice(0, 5);
      if (prefsRes.data.quiet_end && !state.quietEnd) state.quietEnd = prefsRes.data.quiet_end.slice(0, 5);
      if (prefsRes.data.max_per_day) state.maxPerDay = prefsRes.data.max_per_day;
    }

    const now = new Date();
    const upcoming = [];

    for (const r of mossRemRes.data || []) {
      const targetTime = new Date(r.snoozed_until || r.reminder_at);
      upcoming.push({
        id: `moss:${r.id}`,
        source: "Moss Reminder",
        title: r.title,
        dueAt: targetTime,
        when: targetTime.toLocaleString(),
      });
    }

    for (const g of goalRemRes.data || []) {
      const targetTime = new Date(g.snoozed_until || g.reminder_at);
      upcoming.push({
        id: `goal-rem:${g.id}`,
        source: "Goal Reminder",
        title: g.title,
        dueAt: targetTime,
        when: targetTime.toLocaleString(),
      });
    }

    for (const yg of goalsRes.data || []) {
      const targetTime = new Date(`${yg.target_date}T09:00:00`);
      if (targetTime.getTime() - now.getTime() <= 48 * 3600 * 1000) {
        upcoming.push({
          id: `yearly-goal:${yg.id}`,
          source: "Yearly Goal",
          title: yg.title,
          dueAt: targetTime,
          when: yg.target_date,
        });
      }
    }

    const tasks = Array.isArray(tasksRes.data?.state_value) ? tasksRes.data.state_value : [];
    for (const t of tasks) {
      if (!t.done && t.due) {
        const targetTime = new Date(t.due);
        if (!Number.isNaN(targetTime.getTime())) {
          upcoming.push({
            id: `task:${t.id}`,
            source: "Task Deadline",
            title: t.title || "Untitled task",
            dueAt: targetTime,
            when: targetTime.toLocaleString(),
          });
        }
      }
    }

    upcoming.sort((a, b) => a.dueAt - b.dueAt);
    state.upcomingReminders = upcoming.slice(0, 25).map(({ id, source, title, when }) => ({ id, source, title, when }));

    const quiet = isWithinQuietHours(now, state.quietStart, state.quietEnd);
    const maxPerDay = Number(state.maxPerDay) || 3;
    if (!quiet && state.notifiedToday.ids.length < maxPerDay) {
      for (const item of upcoming) {
        if (state.notifiedToday.ids.length >= maxPerDay) break;
        if (item.dueAt <= now && !state.notifiedToday.ids.includes(item.id)) {
          state.notifiedToday.ids.push(item.id);
          sendReminderNotification(item);
        }
      }
    }

    saveState();
    broadcastState();
  } catch (error) {
    console.error("Reminder poll failed:", error);
  }
}

app.whenReady().then(() => {
  loadState();
  createMossWindow();
  createTray();
  void pollSupabaseReminders();
  pollTimer = setInterval(() => {
    void pollSupabaseReminders();
  }, 60 * 1000);
});

app.on("before-quit", () => {
  isQuitting = true;
  if (pollTimer) clearInterval(pollTimer);
});

app.on("window-all-closed", (event) => {
  // Keep Moss running in background even if settings window is closed
  event.preventDefault();
});

ipcMain.handle("moss:get-state", () => ({ ...state }));

ipcMain.on("moss:move-window", (_event, { dx, dy }) => {
  if (!mossWindow || mossWindow.isDestroyed()) return;
  const [x, y] = mossWindow.getPosition();
  mossWindow.setPosition(Math.round(x + dx), Math.round(y + dy));
});

ipcMain.on("moss:save-position", () => {
  if (!mossWindow || mossWindow.isDestroyed()) return;
  const [x, y] = mossWindow.getPosition();
  state.position = { x, y };
  saveState();
});

ipcMain.on("moss:open-bloomlist", () => {
  openBloomListWindow();
});

ipcMain.on("moss:open-settings", (_event, tab) => {
  openSettingsWindow(tab || "settings");
});

ipcMain.on("moss:hide", () => {
  mossWindow?.hide();
  state.visible = false;
  saveState();
  broadcastState();
});

ipcMain.on("moss:show-context-menu", (event) => {
  const menu = Menu.buildFromTemplate([
    { label: "Open BloomList", click: () => openBloomListWindow() },
    { label: "Task Widget", click: () => showTaskWidget() },
    { label: "Reminders", click: () => openSettingsWindow("reminders") },
    { label: "Settings", click: () => openSettingsWindow("settings") },
    {
      label: "Hide",
      click: () => {
        mossWindow?.hide();
        state.visible = false;
        saveState();
        broadcastState();
      },
    },
    { type: "separator" },
    {
      label: "Exit",
      click: () => {
        isQuitting = true;
        app.quit();
      },
    },
  ]);
  menu.popup({ window: BrowserWindow.fromWebContents(event.sender) });
});

ipcMain.handle("moss:sign-in", async (_event, { email, password }) => {
  const client = getSupabase();
  const { data, error } = await client.auth.signInWithPassword({ email, password });
  if (error) return { error: error.message };
  state.userEmail = data.user?.email || email;
  saveState();
  await pollSupabaseReminders();
  return { ok: true };
});

ipcMain.handle("moss:sign-out", async () => {
  const client = getSupabase();
  await client.auth.signOut();
  state.userEmail = null;
  state.upcomingReminders = [];
  saveState();
  broadcastState();
  return { ok: true };
});

ipcMain.handle("moss:update-settings", async (_event, patch) => {
  state = { ...state, ...patch };
  if (typeof patch.visible === "boolean") {
    if (patch.visible) mossWindow?.show();
    else mossWindow?.hide();
  }
  if (typeof patch.openAtLogin === "boolean") {
    app.setLoginItemSettings({ openAtLogin: patch.openAtLogin });
  }
  if (patch.look && state.userEmail) {
    try {
      const client = getSupabase();
      const { data: sessionData } = await client.auth.getSession();
      const userId = sessionData?.session?.user?.id;
      if (userId) {
        const { data: existing } = await client
          .from("bloomlist_user_state")
          .select("state_value")
          .eq("user_id", userId)
          .eq("state_key", "bloomlist.companion.v1")
          .maybeSingle();
        const nextCompanion = { ...(existing?.state_value || {}), look: patch.look, name: state.name };
        await client.rpc("save_own_bloomlist_state", {
          p_user_id: userId,
          p_key: "bloomlist.companion.v1",
          p_value: nextCompanion,
        });
      }
    } catch (error) {
      console.error("Could not sync companion look to Supabase:", error);
    }
  }
  saveState();
  broadcastState();
  return { ok: true };
});

ipcMain.handle("moss:refresh-reminders", async () => {
  await pollSupabaseReminders();
  return { ok: true };
});

ipcMain.handle("moss:get-tasks", async () => {
  return fetchTasksForWidget();
});

ipcMain.handle("moss:refresh-tasks", async () => {
  return fetchTasksForWidget();
});

ipcMain.handle("moss:toggle-task", async (_event, { taskId, done }) => {
  try {
    const client = getSupabase();
    const { data: sessionData } = await client.auth.getSession();
    const userId = sessionData?.session?.user?.id;
    if (!userId) return { error: "Not signed in" };
    const nextTasks = (cachedTasksPayload.tasks || []).map((t) =>
      t.id === taskId ? { ...t, done: Boolean(done), completedAt: done ? new Date().toISOString() : null } : t
    );
    const { error } = await client.rpc("save_own_bloomlist_state", {
      p_user_id: userId,
      p_key: "get-it-done.tasks.v1",
      p_value: nextTasks,
    });
    if (error) throw error;
    cachedTasksPayload = { tasks: nextTasks, loading: false, offline: false, error: null };
    broadcastTasks();
    if (bloomlistWindow && !bloomlistWindow.isDestroyed()) {
      bloomlistWindow.webContents.reloadIgnoringCache();
    }
    return { ok: true };
  } catch (error) {
    return { error: error.message };
  }
});

ipcMain.on("moss:move-widget", (_event, { dx, dy }) => {
  if (!taskWidgetWindow || taskWidgetWindow.isDestroyed()) return;
  const [x, y] = taskWidgetWindow.getPosition();
  taskWidgetWindow.setPosition(Math.round(x + dx), Math.round(y + dy));
});

ipcMain.on("moss:save-widget-position", () => {
  if (!taskWidgetWindow || taskWidgetWindow.isDestroyed()) return;
  const [x, y] = taskWidgetWindow.getPosition();
  state.widgetPosition = { x, y };
  saveState();
});

ipcMain.on("moss:set-widget-collapsed", (_event, collapsed) => {
  if (!taskWidgetWindow || taskWidgetWindow.isDestroyed()) return;
  const [w] = taskWidgetWindow.getSize();
  taskWidgetWindow.setSize(w, collapsed ? 64 : 400);
});

ipcMain.on("moss:hide-widget", () => {
  hideTaskWidget();
});
