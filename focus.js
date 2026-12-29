(() => {
const FOCUS_STORAGE_KEY = "bloomlist.focus.v1";
const MINUTE_MS = 60_000;
const DEFAULT_FOCUS_DURATION = 25 * MINUTE_MS;
const DEFAULT_BREAK_DURATION = 5 * MINUTE_MS;
const DEFAULT_DISTRACTING_APPS = [
  "Instagram",
  "Netflix",
  "YouTube",
  "Facebook",
  "TikTok",
  "Snapchat",
  "Reddit",
  "Mobile games",
];

const focusControls = {
  card: document.querySelector("#focus-timer-card"),
  modeBadge: document.querySelector("#focus-mode-badge"),
  activeTask: document.querySelector("#focus-active-task"),
  activeTaskTitle: document.querySelector("#focus-active-task-title"),
  activeTaskMeta: document.querySelector("#focus-active-task-meta"),
  completeTask: document.querySelector("#focus-complete-task"),
  clearTask: document.querySelector("#focus-clear-task"),
  duration: document.querySelector("#focus-duration"),
  customRow: document.querySelector("#focus-custom-row"),
  customMinutes: document.querySelector("#focus-custom-minutes"),
  customBreakMinutes: document.querySelector("#focus-custom-break-minutes"),
  customApply: document.querySelector("#focus-custom-apply"),
  countdown: document.querySelector("#focus-countdown"),
  progress: document.querySelector("#focus-progress"),
  progressFill: document.querySelector("#focus-progress-fill"),
  status: document.querySelector("#focus-status"),
  restrictionBanner: document.querySelector("#focus-restriction-banner"),
  start: document.querySelector("#focus-start"),
  pause: document.querySelector("#focus-pause"),
  endSession: document.querySelector("#focus-end-session"),
  reset: document.querySelector("#focus-reset"),
  emergencyUnlock: document.querySelector("#focus-emergency-unlock"),
  breakOffer: document.querySelector("#focus-break-offer"),
  breakOfferText: document.querySelector("#focus-break-offer-text"),
  takeBreak: document.querySelector("#focus-take-break"),
  skipBreak: document.querySelector("#focus-skip-break"),
  returnOffer: document.querySelector("#focus-return-offer"),
  returnOfferText: document.querySelector("#focus-return-offer-text"),
  returnTask: document.querySelector("#focus-return-task"),
  dismissReturn: document.querySelector("#focus-dismiss-return"),
  sessionCount: document.querySelector("#focus-session-count"),
  totalTime: document.querySelector("#focus-total-time"),
  tasksCompleted: document.querySelector("#focus-tasks-completed"),
  totalBreak: document.querySelector("#focus-total-break"),
  distractionStatRow: document.querySelector("#focus-distraction-stat-row"),
  distractionCount: document.querySelector("#focus-distraction-count"),
  bodyDouble: document.querySelector("#body-double-toggle"),
  bodyDoubleMessage: document.querySelector("#body-double-message"),
  soundToggle: document.querySelector("#focus-sound-toggle"),
  appChips: document.querySelector("#focus-app-chips"),
  customAppForm: document.querySelector("#focus-custom-app-form"),
  customAppInput: document.querySelector("#focus-custom-app-input"),
  trackDistractions: document.querySelector("#focus-track-distractions"),
  distractionForm: document.querySelector("#focus-distraction-form"),
  distractionInput: document.querySelector("#focus-distraction-input"),
  distractionList: document.querySelector("#focus-distraction-list"),
  parkingEmpty: document.querySelector("#focus-parking-empty"),
};

function createFocusState() {
  return {
    mode: "focus",
    focusDurationMs: DEFAULT_FOCUS_DURATION,
    breakDurationMs: DEFAULT_BREAK_DURATION,
    remainingMs: DEFAULT_FOCUS_DURATION,
    status: "idle",
    startedAt: null,
    elapsedMs: 0,
    sessionStartIso: null,
    bodyDoubling: false,
    soundEnabled: true,
    trackDistractions: false,
    distractingApps: ["Instagram", "Netflix"],
    customApps: [],
    activeTask: null,
    sessions: [],
    distractions: [],
    totalBreakMs: 0,
    tasksCompletedDuringFocus: 0,
    attemptedDistractions: 0,
    sessionDistractions: 0,
    returningFromBreak: false,
  };
}

function validDuration(value, fallback) {
  const duration = Number(value);
  return Number.isFinite(duration) && duration >= MINUTE_MS && duration <= 180 * MINUTE_MS
    ? Math.round(duration)
    : fallback;
}

function sanitizeStringList(list, maxLen = 40) {
  if (!Array.isArray(list)) return [];
  return [...new Set(list
    .filter((entry) => typeof entry === "string")
    .map((entry) => entry.trim().slice(0, maxLen))
    .filter(Boolean))];
}

function loadFocusState() {
  try {
    const stored = localStorage.getItem(FOCUS_STORAGE_KEY);
    if (!stored) return createFocusState();
    const saved = JSON.parse(stored);
    if (!saved || typeof saved !== "object") throw new TypeError("Saved focus data must be an object.");

    const focusDurationMs = validDuration(saved.focusDurationMs, DEFAULT_FOCUS_DURATION);
    const breakDurationMs = validDuration(saved.breakDurationMs, DEFAULT_BREAK_DURATION);
    const mode = saved.mode === "break" ? "break" : "focus";
    const maxDuration = mode === "focus" ? focusDurationMs : breakDurationMs;
    const savedStatus = ["idle", "running", "paused"].includes(saved.status) ? saved.status : "idle";
    const sessions = Array.isArray(saved.sessions)
      ? saved.sessions.filter((session) =>
        session &&
        typeof session.id === "string" &&
        Number.isFinite(session.durationMs) &&
        session.durationMs > 0 &&
        typeof session.completedAt === "string")
      : [];
    const distractions = Array.isArray(saved.distractions)
      ? saved.distractions.filter((item) =>
        item && typeof item.id === "string" && typeof item.text === "string")
      : [];
    const activeTask = saved.activeTask && typeof saved.activeTask.id === "string" && typeof saved.activeTask.title === "string"
      ? {
          id: saved.activeTask.id,
          title: saved.activeTask.title,
          estimatedCompletionMin: Number(saved.activeTask.estimatedCompletionMin) > 0
            ? Number(saved.activeTask.estimatedCompletionMin)
            : null,
        }
      : null;

    return {
      ...createFocusState(),
      mode,
      focusDurationMs,
      breakDurationMs,
      remainingMs: Math.max(0, Math.min(Number(saved.remainingMs) || maxDuration, maxDuration)),
      status: savedStatus === "running" && typeof saved.startedAt !== "number" ? "paused" : savedStatus,
      startedAt: typeof saved.startedAt === "number" ? saved.startedAt : null,
      elapsedMs: Math.max(0, Number(saved.elapsedMs) || 0),
      sessionStartIso: typeof saved.sessionStartIso === "string" ? saved.sessionStartIso : null,
      bodyDoubling: saved.bodyDoubling === true,
      soundEnabled: saved.soundEnabled !== false,
      trackDistractions: saved.trackDistractions === true,
      distractingApps: Array.isArray(saved.distractingApps)
        ? sanitizeStringList(saved.distractingApps)
        : ["Instagram", "Netflix"],
      customApps: sanitizeStringList(saved.customApps),
      activeTask,
      sessions,
      distractions,
      totalBreakMs: Math.max(0, Number(saved.totalBreakMs) || 0),
      tasksCompletedDuringFocus: Math.max(0, Math.floor(Number(saved.tasksCompletedDuringFocus) || 0)),
      attemptedDistractions: Math.max(0, Math.floor(Number(saved.attemptedDistractions) || 0)),
      sessionDistractions: Math.max(0, Math.floor(Number(saved.sessionDistractions) || 0)),
      returningFromBreak: saved.returningFromBreak === true,
    };
  } catch (error) {
    console.error("Could not load focus room data.", error);
    return createFocusState();
  }
}

let focusState = loadFocusState();
let focusInterval = null;
let focusSaveError = false;
let audioContext = null;

function playGentleChime(kind = "start") {
  if (!focusState.soundEnabled) return;
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    if (!audioContext) audioContext = new AudioCtx();
    if (audioContext.state === "suspended") void audioContext.resume();
    const notes = {
      start: [523.25, 659.25],
      focusComplete: [523.25, 659.25, 783.99],
      breakStart: [440, 554.37],
      breakComplete: [587.33, 440, 659.25],
      distraction: [392, 329.63],
    }[kind] || [523.25];
    const now = audioContext.currentTime;
    notes.forEach((freq, index) => {
      const osc = audioContext.createOscillator();
      const gain = audioContext.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      const startAt = now + index * 0.14;
      gain.gain.setValueAtTime(0.0001, startAt);
      gain.gain.exponentialRampToValueAtTime(0.08, startAt + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, startAt + 0.36);
      osc.connect(gain);
      gain.connect(audioContext.destination);
      osc.start(startAt);
      osc.stop(startAt + 0.38);
    });
  } catch (error) {
    console.debug("Could not play gentle focus chime.", error);
  }
}

function sendBrowserNotification(title, body) {
  if (typeof Notification !== "function" || Notification.permission !== "granted") return;
  try {
    new Notification(title, { body, tag: "bloomlist-focus-clock", renotify: false });
  } catch {
    // Ignore notification restrictions on platforms that require service workers.
  }
}

// Non-blocking Supabase persistence (works safely even before the migration is pushed)
async function syncFocusPreferencesToSupabase() {
  const auth = window.BloomListAuth;
  const user = auth?.getUser?.();
  if (!auth?.client || !user?.id) return;
  try {
    await auth.client.from("focus_preferences").upsert({
      user_id: user.id,
      default_focus_min: Math.max(1, Math.min(180, Math.round(focusState.focusDurationMs / MINUTE_MS))),
      default_break_min: Math.max(1, Math.min(180, Math.round(focusState.breakDurationMs / MINUTE_MS))),
      distracting_apps: focusState.distractingApps,
      sound_enabled: focusState.soundEnabled,
      track_distractions: focusState.trackDistractions,
    }, { onConflict: "user_id" });
  } catch {
    // Local + bloomlist_user_state sync remains active.
  }
}

async function syncFocusSessionToSupabase(record) {
  const auth = window.BloomListAuth;
  const user = auth?.getUser?.();
  if (!auth?.client || !user?.id) return;
  try {
    await auth.client.from("focus_sessions").insert({
      user_id: user.id,
      task_id: record.taskId || null,
      task_title: record.taskTitle || "",
      mode: record.mode,
      planned_duration_ms: record.plannedDurationMs,
      actual_duration_ms: record.durationMs,
      break_duration_ms: record.breakDurationMs || 0,
      distracting_apps: record.distractingApps || [],
      completed_task: record.completedTask === true,
      attempted_distractions: record.attemptedDistractions || 0,
      platform_mode: "web",
      status: record.status || "completed",
      started_at: record.startedAt || null,
      ended_at: record.completedAt,
    });
  } catch {
    // Local + bloomlist_user_state sync remains active.
  }
}

function currentDuration() {
  return focusState.mode === "focus" ? focusState.focusDurationMs : focusState.breakDurationMs;
}

function currentRemaining() {
  if (focusState.status !== "running" || focusState.startedAt === null) return focusState.remainingMs;
  return Math.max(0, focusState.remainingMs - (Date.now() - focusState.startedAt));
}

function saveFocusState() {
  try {
    localStorage.setItem(FOCUS_STORAGE_KEY, JSON.stringify(focusState));
    focusSaveError = false;
    return true;
  } catch (error) {
    console.error("Could not save focus room data.", error);
    focusSaveError = true;
    return false;
  }
}

function setFocusStatus(message) {
  focusControls.status.textContent = message;
  focusControls.status.classList.remove("is-complete");
}

function formatClock(milliseconds) {
  const seconds = Math.ceil(Math.max(0, milliseconds) / 1000);
  const minutesPart = Math.floor(seconds / 60);
  const secondsPart = seconds % 60;
  return `${String(minutesPart).padStart(2, "0")}:${String(secondsPart).padStart(2, "0")}`;
}

function formatDuration(milliseconds) {
  const totalMinutes = Math.round(milliseconds / MINUTE_MS);
  if (totalMinutes < 60) return `${totalMinutes} min`;
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return minutes ? `${hours} hr ${minutes} min` : `${hours} hr`;
}

function allAvailableApps() {
  return [...new Set([...DEFAULT_DISTRACTING_APPS, ...focusState.customApps])];
}

function renderAppChips() {
  if (!focusControls.appChips) return;
  focusControls.appChips.replaceChildren();
  const isBreakActive = focusState.mode === "break" && focusState.status === "running";
  for (const appName of allAvailableApps()) {
    const selected = focusState.distractingApps.includes(appName);
    const chip = document.createElement("button");
    chip.type = "button";
    chip.className = `focus-app-chip${selected ? (isBreakActive ? " is-break-allowed" : " is-selected") : ""}`;
    chip.setAttribute("aria-pressed", String(selected));
    chip.textContent = selected && isBreakActive ? `${appName} (on break)` : appName;
    chip.addEventListener("click", () => {
      if (focusState.distractingApps.includes(appName)) {
        focusState.distractingApps = focusState.distractingApps.filter((item) => item !== appName);
      } else {
        focusState.distractingApps.push(appName);
      }
      saveFocusState();
      void syncFocusPreferencesToSupabase();
      renderAppChips();
      renderFocus();
    });
    focusControls.appChips.append(chip);
  }
}

function syncRatioChips() {
  const focusMin = Math.round(focusState.focusDurationMs / MINUTE_MS);
  const breakMin = Math.round(focusState.breakDurationMs / MINUTE_MS);
  const currentKey = `${focusMin}:${breakMin}`;
  let matched = false;
  document.querySelectorAll("[data-ratio]").forEach((chip) => {
    const isMatch = chip.dataset.ratio === currentKey;
    if (isMatch) matched = true;
    chip.classList.toggle("is-active", isMatch);
    chip.setAttribute("aria-pressed", String(isMatch));
  });
  const customChip = document.querySelector('[data-ratio="custom"]');
  if (customChip && !matched) {
    customChip.classList.add("is-active");
    customChip.setAttribute("aria-pressed", "true");
  }
  if (focusControls.customBreakMinutes) {
    focusControls.customBreakMinutes.value = String(breakMin);
  }
}

function renderFocus() {
  const remaining = currentRemaining();
  const duration = currentDuration();
  const elapsed = Math.max(0, duration - remaining);
  const percent = duration > 0 ? Math.min(100, Math.round((elapsed / duration) * 100)) : 0;
  const isRunning = focusState.status === "running";
  const isFocusRunning = isRunning && focusState.mode === "focus";
  const isBreakRunning = isRunning && focusState.mode === "break";

  focusControls.countdown.textContent = formatClock(remaining);
  focusControls.progress.setAttribute("aria-valuenow", String(percent));
  focusControls.progressFill.style.width = `${percent}%`;
  focusControls.start.textContent = focusState.status === "paused"
    ? (focusState.mode === "break" ? "Resume break" : "Resume focus")
    : (focusState.mode === "break" ? "Start break" : "Start focus");
  focusControls.pause.disabled = !isRunning;
  if (focusControls.endSession) {
    focusControls.endSession.disabled = focusState.status !== "running" && focusState.status !== "paused";
  }
  if (focusControls.emergencyUnlock) {
    focusControls.emergencyUnlock.hidden = !isFocusRunning;
  }
  focusControls.duration.disabled = isRunning;
  focusControls.customApply.disabled = isRunning;
  focusControls.bodyDouble.checked = focusState.bodyDoubling;
  focusControls.bodyDoubleMessage.hidden = !focusState.bodyDoubling;

  if (focusControls.soundToggle) {
    focusControls.soundToggle.setAttribute("aria-pressed", String(focusState.soundEnabled));
    focusControls.soundToggle.textContent = focusState.soundEnabled ? "Sound: On" : "Sound: Muted";
  }
  if (focusControls.trackDistractions) {
    focusControls.trackDistractions.checked = focusState.trackDistractions;
  }

  if (focusControls.card) {
    focusControls.card.classList.toggle("is-focus-active", isFocusRunning);
    focusControls.card.classList.toggle("is-break-active", isBreakRunning);
  }
  if (focusControls.modeBadge) {
    if (isFocusRunning) {
      focusControls.modeBadge.dataset.state = "focus";
      focusControls.modeBadge.textContent = "FOCUS MODE ACTIVE";
    } else if (isBreakRunning) {
      focusControls.modeBadge.dataset.state = "break";
      focusControls.modeBadge.textContent = "BREAK MODE ACTIVE";
    } else if (focusState.status === "paused") {
      focusControls.modeBadge.dataset.state = "paused";
      focusControls.modeBadge.textContent = "SESSION PAUSED";
    } else {
      focusControls.modeBadge.dataset.state = "idle";
      focusControls.modeBadge.textContent = "READY TO GROW";
    }
  }

  if (focusControls.activeTask) {
    const task = focusState.activeTask;
    focusControls.activeTask.hidden = !task;
    if (task) {
      focusControls.activeTaskTitle.textContent = task.title;
      const metaParts = [`${Math.round(focusState.focusDurationMs / MINUTE_MS)}m focus / ${Math.round(focusState.breakDurationMs / MINUTE_MS)}m break`];
      if (task.estimatedCompletionMin) metaParts.push(`Est. ${task.estimatedCompletionMin} min total`);
      focusControls.activeTaskMeta.textContent = metaParts.join(" · ");
    }
  }

  if (focusControls.restrictionBanner) {
    const apps = focusState.distractingApps;
    if (isFocusRunning) {
      focusControls.restrictionBanner.hidden = false;
      focusControls.restrictionBanner.classList.remove("is-break");
      focusControls.restrictionBanner.textContent = apps.length
        ? `In-app focus reminder for: ${apps.join(", ")}. Web browsers cannot block external apps directly—use the Android companion for approved device-level restrictions.`
        : "Focus Mode is active. Select distracting apps to include in your gentle reminders.";
    } else if (isBreakRunning) {
      focusControls.restrictionBanner.hidden = false;
      focusControls.restrictionBanner.classList.add("is-break");
      focusControls.restrictionBanner.textContent = apps.length
        ? `Break time! Your selected apps (${apps.join(", ")}) are available while you rest.`
        : "Break time! Stretch, sip some water, and enjoy your pause.";
    } else {
      focusControls.restrictionBanner.hidden = true;
    }
  }

  // Stats
  focusControls.sessionCount.textContent = String(focusState.sessions.length);
  const totalFocusMs = focusState.sessions.reduce((total, session) => total + session.durationMs, 0);
  focusControls.totalTime.textContent = formatDuration(totalFocusMs);
  if (focusControls.tasksCompleted) {
    focusControls.tasksCompleted.textContent = String(focusState.tasksCompletedDuringFocus);
  }
  if (focusControls.totalBreak) {
    focusControls.totalBreak.textContent = formatDuration(focusState.totalBreakMs);
  }
  if (focusControls.distractionStatRow && focusControls.distractionCount) {
    const showDistractions = focusState.trackDistractions || focusState.attemptedDistractions > 0;
    focusControls.distractionStatRow.hidden = !showDistractions;
    focusControls.distractionCount.textContent = String(focusState.attemptedDistractions);
  }

  if (focusState.status === "running") {
    focusControls.status.textContent = focusState.mode === "focus"
      ? (focusState.activeTask ? `Focusing on “${focusState.activeTask.title}”.` : "You’re here. One moment at a time.")
      : "A little space to rest and reset.";
  } else if (focusState.status === "paused") {
    focusControls.status.textContent = "Paused. Your progress is safe.";
  } else if (focusState.status === "complete") {
    focusControls.status.textContent = focusState.mode === "focus"
      ? "Focus time complete. You showed up for yourself."
      : "Your break is complete. Return whenever you’re ready.";
  } else {
    focusControls.status.textContent = focusState.mode === "focus" ? "Ready when you are." : "Take this break at your own pace.";
  }
  if (focusSaveError) {
    focusControls.status.textContent = "Your focus room couldn’t be saved. Check your browser storage settings.";
    focusControls.status.classList.remove("is-complete");
  }
}

function renderDistractions() {
  focusControls.distractionList.replaceChildren();
  focusControls.parkingEmpty.hidden = focusState.distractions.length > 0;

  for (const distraction of focusState.distractions) {
    const item = document.createElement("li");
    item.className = "focus-distraction-item";
    const text = document.createElement("span");
    text.textContent = distraction.text;
    const remove = document.createElement("button");
    remove.type = "button";
    remove.textContent = "Remove";
    remove.setAttribute("aria-label", `Remove parked thought: ${distraction.text}`);
    remove.addEventListener("click", () => {
      focusState.distractions = focusState.distractions.filter((entry) => entry.id !== distraction.id);
      if (saveFocusState()) renderDistractions();
    });
    item.append(text, remove);
    focusControls.distractionList.append(item);
  }
}

function syncDurationSelect() {
  const durationMinutes = Math.round(currentDuration() / MINUTE_MS);
  const optionExists = [...focusControls.duration.options].some((option) => Number(option.value) === durationMinutes);
  focusControls.duration.value = optionExists ? String(durationMinutes) : "custom";
  focusControls.customRow.hidden = focusControls.duration.value !== "custom";
  if (focusControls.duration.value === "custom") {
    focusControls.customMinutes.value = String(Math.round(focusState.focusDurationMs / MINUTE_MS));
  }
  syncRatioChips();
}

function syncModeButtons() {
  document.querySelectorAll("[data-focus-mode]").forEach((modeButton) => {
    const active = modeButton.dataset.focusMode === focusState.mode;
    modeButton.classList.toggle("is-active", active);
    modeButton.setAttribute("aria-pressed", String(active));
  });
}

function hideOffers() {
  if (focusControls.breakOffer) focusControls.breakOffer.hidden = true;
  if (focusControls.returnOffer) focusControls.returnOffer.hidden = true;
}

function finishSession(endReason = "completed") {
  window.clearInterval(focusInterval);
  focusInterval = null;
  const mode = focusState.mode;
  const actualDurationMs = Math.min(
    currentDuration(),
    focusState.elapsedMs + (focusState.status === "running" ? Math.max(0, Date.now() - (focusState.startedAt || Date.now())) : 0),
  );
  const sessionDistractions = focusState.sessionDistractions;
  const startedAt = focusState.sessionStartIso;
  focusState.remainingMs = endReason === "completed" ? 0 : currentDuration();
  focusState.startedAt = null;
  focusState.sessionStartIso = null;
  focusState.elapsedMs = actualDurationMs;
  focusState.sessionDistractions = 0;
  focusState.status = endReason === "completed" ? "complete" : "idle";

  let completedSession = null;
  if (mode === "focus" && actualDurationMs >= 1000) {
    completedSession = {
      id: crypto.randomUUID(),
      durationMs: actualDurationMs,
      plannedDurationMs: focusState.focusDurationMs,
      breakDurationMs: focusState.breakDurationMs,
      taskId: focusState.activeTask?.id || null,
      taskTitle: focusState.activeTask?.title || "",
      distractingApps: [...focusState.distractingApps],
      attemptedDistractions: sessionDistractions,
      status: endReason,
      startedAt,
      completedAt: new Date().toISOString(),
      mode: "focus",
    };
    focusState.sessions.push(completedSession);
    void syncFocusSessionToSupabase(completedSession);
  } else if (mode === "break" && actualDurationMs >= 1000) {
    focusState.totalBreakMs += actualDurationMs;
    void syncFocusSessionToSupabase({
      durationMs: actualDurationMs,
      plannedDurationMs: focusState.breakDurationMs,
      breakDurationMs: actualDurationMs,
      taskId: focusState.activeTask?.id || null,
      taskTitle: focusState.activeTask?.title || "",
      distractingApps: [...focusState.distractingApps],
      status: endReason,
      startedAt,
      completedAt: new Date().toISOString(),
      mode: "break",
    });
  }

  if (saveFocusState()) {
    if (completedSession && endReason === "completed") {
      document.dispatchEvent(new CustomEvent("notify:focus-session-completed", {
        detail: { session: completedSession, task: focusState.activeTask },
      }));
    }
    if (endReason === "completed") {
      if (mode === "focus") {
        playGentleChime("focusComplete");
        sendBrowserNotification("Focus session complete!", `Time for a ${Math.round(focusState.breakDurationMs / MINUTE_MS)} minute gentle break.`);
        if (focusControls.breakOffer) {
          focusControls.breakOfferText.textContent = `You earned a ${Math.round(focusState.breakDurationMs / MINUTE_MS)} min gentle break! Selected apps are available while you rest.`;
          focusControls.breakOffer.hidden = false;
        }
        focusControls.status.classList.add("is-complete");
      } else {
        playGentleChime("breakComplete");
        sendBrowserNotification("Break complete!", focusState.activeTask ? `Ready to return to “${focusState.activeTask.title}”?` : "Return gently whenever you’re ready.");
        if (focusControls.returnOffer) {
          focusControls.returnOfferText.textContent = focusState.activeTask
            ? `Ready to return gently to “${focusState.activeTask.title}”?`
            : "Ready to return gently to your next focus session?";
          focusControls.returnOffer.hidden = false;
        }
        document.dispatchEvent(new CustomEvent("notify:focus-break-ended", {
          detail: { task: focusState.activeTask },
        }));
      }
    }
  }
  renderAppChips();
  renderFocus();
}

function tickFocusTimer() {
  if (focusState.status !== "running") return;
  if (currentRemaining() <= 0) {
    finishSession("completed");
  } else {
    renderFocus();
  }
}

function startFocusTimer() {
  if (focusState.status === "running") return;
  hideOffers();
  const resumingFromBreak = focusState.mode === "focus" && focusState.returningFromBreak;
  if (focusState.status === "complete") resetFocusTimer();

  if (focusState.status === "paused") {
    focusState.startedAt = Date.now();
  } else {
    focusState.remainingMs = currentDuration();
    focusState.startedAt = Date.now();
    focusState.sessionStartIso = new Date().toISOString();
    focusState.elapsedMs = 0;
    focusState.sessionDistractions = 0;
  }
  focusState.status = "running";
  focusState.returningFromBreak = false;
  if (!saveFocusState()) {
    focusState.status = "paused";
    focusState.startedAt = null;
    renderFocus();
    return;
  }
  window.clearInterval(focusInterval);
  focusInterval = window.setInterval(tickFocusTimer, 250);
  if (focusState.mode === "focus") {
    playGentleChime("start");
    document.dispatchEvent(new CustomEvent(resumingFromBreak ? "notify:focus-returned-from-break" : "notify:focus-mode-started", {
      detail: {
        task: focusState.activeTask,
        durationMs: focusState.focusDurationMs,
        distractingApps: focusState.distractingApps,
      },
    }));
  } else {
    playGentleChime("breakStart");
    document.dispatchEvent(new CustomEvent("notify:focus-break-started", {
      detail: {
        durationMs: focusState.breakDurationMs,
        task: focusState.activeTask,
      },
    }));
  }
  renderAppChips();
  renderFocus();
}

function pauseFocusTimer() {
  if (focusState.status !== "running") return;
  const remaining = currentRemaining();
  const segmentElapsed = focusState.remainingMs - remaining;
  focusState.elapsedMs += Math.max(0, segmentElapsed);
  focusState.remainingMs = remaining;
  focusState.startedAt = null;
  focusState.status = "paused";
  window.clearInterval(focusInterval);
  focusInterval = null;
  if (saveFocusState()) {
    renderAppChips();
    renderFocus();
  }
}

function resetFocusTimer() {
  window.clearInterval(focusInterval);
  focusInterval = null;
  hideOffers();
  focusState.remainingMs = currentDuration();
  focusState.startedAt = null;
  focusState.sessionStartIso = null;
  focusState.elapsedMs = 0;
  focusState.sessionDistractions = 0;
  focusState.status = "idle";
  saveFocusState();
  renderAppChips();
  renderFocus();
}

function switchMode(newMode) {
  if (focusState.status === "running") return;
  hideOffers();
  focusState.mode = newMode === "break" ? "break" : "focus";
  focusState.status = "idle";
  focusState.elapsedMs = 0;
  focusState.remainingMs = currentDuration();
  syncModeButtons();
  syncDurationSelect();
  saveFocusState();
  renderAppChips();
  renderFocus();
}

function applyRatio(focusMin, breakMin) {
  focusState.focusDurationMs = validDuration(focusMin * MINUTE_MS, DEFAULT_FOCUS_DURATION);
  focusState.breakDurationMs = validDuration(breakMin * MINUTE_MS, DEFAULT_BREAK_DURATION);
  focusState.remainingMs = currentDuration();
  focusState.status = "idle";
  focusState.elapsedMs = 0;
  syncDurationSelect();
  saveFocusState();
  void syncFocusPreferencesToSupabase();
  renderFocus();
}

function startTaskFocus(task) {
  if (!task || typeof task.id !== "string") return;
  window.clearInterval(focusInterval);
  focusInterval = null;
  hideOffers();
  focusState.activeTask = {
    id: task.id,
    title: task.title || "Focused task",
    estimatedCompletionMin: Number(task.focusConfig?.estimatedCompletionMin) || null,
  };
  const fMin = Number(task.focusConfig?.focusDurationMin) || Math.round(focusState.focusDurationMs / MINUTE_MS);
  const bMin = Number(task.focusConfig?.breakDurationMin) || Math.round(focusState.breakDurationMs / MINUTE_MS);
  focusState.focusDurationMs = validDuration(fMin * MINUTE_MS, DEFAULT_FOCUS_DURATION);
  focusState.breakDurationMs = validDuration(bMin * MINUTE_MS, DEFAULT_BREAK_DURATION);
  if (Array.isArray(task.focusConfig?.distractingApps) && task.focusConfig.distractingApps.length) {
    focusState.distractingApps = sanitizeStringList(task.focusConfig.distractingApps);
  }
  focusState.mode = "focus";
  focusState.status = "idle";
  focusState.elapsedMs = 0;
  focusState.remainingMs = focusState.focusDurationMs;
  syncModeButtons();
  syncDurationSelect();
  renderAppChips();
  window.location.hash = "focus-room";
  startFocusTimer();
}

// Event listeners
document.querySelectorAll("[data-focus-mode]").forEach((button) => {
  button.addEventListener("click", () => switchMode(button.dataset.focusMode));
});

document.querySelectorAll("[data-ratio]").forEach((button) => {
  button.addEventListener("click", () => {
    if (focusState.status === "running") return;
    if (button.dataset.ratio === "custom") {
      focusControls.customRow.hidden = false;
      focusControls.customMinutes.focus();
      return;
    }
    const [fMin, bMin] = button.dataset.ratio.split(":").map(Number);
    applyRatio(fMin, bMin);
  });
});

focusControls.duration.addEventListener("change", () => {
  if (focusControls.duration.value === "custom") {
    focusControls.customRow.hidden = false;
    return;
  }
  const duration = Number(focusControls.duration.value) * MINUTE_MS;
  if (focusState.mode === "focus") focusState.focusDurationMs = duration;
  else focusState.breakDurationMs = duration;
  focusState.remainingMs = duration;
  focusState.status = "idle";
  focusState.elapsedMs = 0;
  syncRatioChips();
  saveFocusState();
  void syncFocusPreferencesToSupabase();
  renderFocus();
});

focusControls.customApply.addEventListener("click", () => {
  const focusMin = Number(focusControls.customMinutes.value);
  const breakMin = Number(focusControls.customBreakMinutes?.value || Math.round(focusState.breakDurationMs / MINUTE_MS));
  if (!Number.isInteger(focusMin) || focusMin < 1 || focusMin > 180) {
    setFocusStatus("Choose a focus session between 1 and 180 minutes.");
    focusControls.customMinutes.focus();
    return;
  }
  if (!Number.isInteger(breakMin) || breakMin < 1 || breakMin > 60) {
    setFocusStatus("Choose a break between 1 and 60 minutes.");
    if (focusControls.customBreakMinutes) focusControls.customBreakMinutes.focus();
    return;
  }
  applyRatio(focusMin, breakMin);
});

focusControls.start.addEventListener("click", startFocusTimer);
focusControls.pause.addEventListener("click", pauseFocusTimer);
focusControls.reset.addEventListener("click", resetFocusTimer);

if (focusControls.endSession) {
  focusControls.endSession.addEventListener("click", () => finishSession("ended_early"));
}
if (focusControls.emergencyUnlock) {
  focusControls.emergencyUnlock.addEventListener("click", () => {
    finishSession("emergency_unlock");
    setFocusStatus("Restrictions cleared right away. Take care of what you need.");
  });
}

if (focusControls.takeBreak) {
  focusControls.takeBreak.addEventListener("click", () => {
    switchMode("break");
    startFocusTimer();
  });
}
if (focusControls.skipBreak) {
  focusControls.skipBreak.addEventListener("click", () => {
    hideOffers();
    focusState.status = "idle";
    focusState.remainingMs = focusState.focusDurationMs;
    saveFocusState();
    renderFocus();
  });
}
if (focusControls.returnTask) {
  focusControls.returnTask.addEventListener("click", () => {
    focusState.returningFromBreak = true;
    switchMode("focus");
    startFocusTimer();
  });
}
if (focusControls.dismissReturn) {
  focusControls.dismissReturn.addEventListener("click", () => {
    hideOffers();
    focusState.status = "idle";
    focusState.remainingMs = focusState.breakDurationMs;
    saveFocusState();
    renderFocus();
  });
}

if (focusControls.completeTask) {
  focusControls.completeTask.addEventListener("click", () => {
    const task = focusState.activeTask;
    if (!task) return;
    focusState.tasksCompletedDuringFocus += 1;
    saveFocusState();
    document.dispatchEvent(new CustomEvent("bloomlist:complete-task-request", {
      detail: { taskId: task.id },
    }));
    focusState.activeTask = null;
    saveFocusState();
    renderFocus();
  });
}
if (focusControls.clearTask) {
  focusControls.clearTask.addEventListener("click", () => {
    focusState.activeTask = null;
    saveFocusState();
    renderFocus();
  });
}

if (focusControls.soundToggle) {
  focusControls.soundToggle.addEventListener("click", () => {
    focusState.soundEnabled = !focusState.soundEnabled;
    saveFocusState();
    void syncFocusPreferencesToSupabase();
    renderFocus();
    if (focusState.soundEnabled) playGentleChime("start");
  });
}

if (focusControls.trackDistractions) {
  focusControls.trackDistractions.addEventListener("change", () => {
    focusState.trackDistractions = focusControls.trackDistractions.checked;
    saveFocusState();
    void syncFocusPreferencesToSupabase();
    renderFocus();
  });
}

if (focusControls.customAppForm) {
  focusControls.customAppForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const name = focusControls.customAppInput.value.trim().slice(0, 40);
    if (!name) return;
    if (!allAvailableApps().includes(name)) focusState.customApps.push(name);
    if (!focusState.distractingApps.includes(name)) focusState.distractingApps.push(name);
    focusControls.customAppInput.value = "";
    saveFocusState();
    void syncFocusPreferencesToSupabase();
    renderAppChips();
    renderFocus();
  });
}

focusControls.bodyDouble.addEventListener("change", () => {
  focusState.bodyDoubling = focusControls.bodyDouble.checked;
  saveFocusState();
  renderFocus();
});

focusControls.distractionForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const text = focusControls.distractionInput.value.trim();
  if (!text) return;
  focusState.distractions.unshift({ id: crypto.randomUUID(), text, createdAt: new Date().toISOString() });
  if (saveFocusState()) {
    focusControls.distractionInput.value = "";
    renderDistractions();
    focusControls.distractionInput.focus();
  }
});

// Optional explicit opt-in tab-switch tracking during Focus Mode
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    if (focusState.trackDistractions && focusState.status === "running" && focusState.mode === "focus") {
      focusState.attemptedDistractions += 1;
      focusState.sessionDistractions += 1;
      saveFocusState();
    }
    return;
  }
  tickFocusTimer();
  if (focusState.trackDistractions && focusState.status === "running" && focusState.mode === "focus") {
    playGentleChime("distraction");
    document.dispatchEvent(new CustomEvent("notify:focus-distraction-detected", {
      detail: { task: focusState.activeTask, count: focusState.sessionDistractions },
    }));
  }
});

// Listen for task completion while focusing
document.addEventListener("notify:task-completed", (event) => {
  if (focusState.status === "running" && focusState.mode === "focus") {
    if (!focusState.activeTask || event.detail?.taskId === focusState.activeTask.id) {
      focusState.tasksCompletedDuringFocus += 1;
      saveFocusState();
      renderFocus();
    }
  }
});

function startFromSavedTime() {
  const remaining = currentRemaining();
  if (focusState.status === "running" && remaining <= 0) {
    finishSession("completed");
    return;
  }
  syncDurationSelect();
  syncModeButtons();
  renderAppChips();
  renderFocus();
  renderDistractions();
  if (focusState.status === "running") focusInterval = window.setInterval(tickFocusTimer, 250);
}

window.BloomListFocus = Object.freeze({
  startTaskFocus,
  getDefaultApps: () => [...DEFAULT_DISTRACTING_APPS],
  getSnapshot: () => ({
    totalFocusMs: focusState.sessions.reduce((sum, s) => sum + s.durationMs, 0),
    completedSessions: focusState.sessions.length,
    tasksCompletedDuringFocus: focusState.tasksCompletedDuringFocus,
    totalBreakMs: focusState.totalBreakMs,
    attemptedDistractions: focusState.attemptedDistractions,
  }),
});

startFromSavedTime();
document.dispatchEvent(new CustomEvent("notify:focus-sessions-ready", {
  detail: { sessions: focusState.sessions },
}));
})();
