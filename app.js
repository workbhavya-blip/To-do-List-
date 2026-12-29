const STORAGE_KEY = "get-it-done.tasks.v1";
const SETTINGS_KEY = "get-it-done.settings.v1";
const BRAIN_DUMP_STORAGE_KEY = "notify.brain-dump.v1";
const BRAIN_CATEGORIES = ["Personal", "Work", "Ideas", "Errands"];
const DEFAULT_SETTINGS = { remindersEnabled: false, reminderMinutes: 15 };
const MINUTE_MS = 60 * 1000;
const FIVE_MINUTES_MS = 5 * MINUTE_MS;
const TIMER_PRESETS = [
  { value: 5 * MINUTE_MS, label: "5 minutes" },
  { value: 10 * MINUTE_MS, label: "10 minutes" },
  { value: 15 * MINUTE_MS, label: "15 minutes" },
  { value: 25 * MINUTE_MS, label: "25 minutes" },
  { value: 30 * MINUTE_MS, label: "30 minutes" },
  { value: 60 * MINUTE_MS, label: "1 hour" },
];

const taskList = document.querySelector("#task-list");
const emptyState = document.querySelector("#empty-state");
const form = document.querySelector("#add-form");
const titleInput = document.querySelector("#task-title");
const dueInput = document.querySelector("#task-due");
const categoryInput = document.querySelector("#task-category");
const priorityInput = document.querySelector("#task-priority");
const routineInput = document.querySelector("#task-routine");
const reminderToggle = document.querySelector("#reminder-toggle");
const reminderLabel = document.querySelector("#reminder-label");
const brandLink = document.querySelector("#brand-link");
const intervalSelect = document.querySelector("#reminder-interval");
const brainDumpForm = document.querySelector("#brain-add-form");
const brainInput = document.querySelector("#brain-input");
const brainList = document.querySelector("#brain-list");
const brainEmpty = document.querySelector("#brain-empty");
const toast = document.querySelector("#toast");

let tasks = loadTasks();
let brainDumpEntries = loadBrainDumpEntries();
let settings = loadSettings();
let activeFilter = "all";
let editingBrainDumpId = null;
let expandedTaskId = null;
let timerPanelTaskId = null;
let editingSubtaskId = null;
let highlightedSubtaskId = null;
let draggedTaskId = null;
let toastTimeout;

function loadTasks() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    if (!Array.isArray(saved)) throw new TypeError("Saved tasks must be a list.");
    return saved.filter((task) =>
      task &&
      typeof task.id === "string" &&
      typeof task.title === "string" &&
      typeof task.completed === "boolean"
    ).map((task) => {
      const estimate = Number(task.estimatedDurationMs);
      const elapsed = Number(task.elapsedDurationMs);
      const validStartedAt = typeof task.timerStartedAt === "string" &&
        !Number.isNaN(new Date(task.timerStartedAt).getTime())
        ? task.timerStartedAt
        : null;
      const status = ["idle", "running", "paused"].includes(task.timerStatus)
        ? task.timerStatus
        : "idle";
      return {
        ...task,
        category: typeof task.category === "string" ? task.category : "",
        priority: ["low", "normal", "high"].includes(task.priority) ? task.priority : "normal",
        isRoutine: task.isRoutine === true,
        subtasks: Array.isArray(task.subtasks)
        ? task.subtasks.filter((subtask) =>
          subtask &&
          typeof subtask.id === "string" &&
          typeof subtask.title === "string" &&
          typeof subtask.completed === "boolean"
        )
        : [],
        estimatedDurationMs: Number.isFinite(estimate) && estimate > 0 ? estimate : null,
        elapsedDurationMs: Number.isFinite(elapsed) && elapsed > 0 ? elapsed : 0,
        timerStartedAt: status === "running" ? validStartedAt : null,
        timerStatus: status === "running" && !validStartedAt ? "paused" : status,
        timerNotices: {
          halfway: task.timerNotices?.halfway === true,
          fiveMinutes: task.timerNotices?.fiveMinutes === true,
          expired: task.timerNotices?.expired === true,
        },
        actualDurationMs: task.actualDurationMs !== null &&
          Number.isFinite(Number(task.actualDurationMs)) &&
          Number(task.actualDurationMs) >= 0
          ? Number(task.actualDurationMs)
          : null,
      };
    });
  } catch (error) {
    console.error("Could not load saved tasks.", error);
    return [];
  }
}

function loadSettings() {
  try {
    const saved = JSON.parse(localStorage.getItem(SETTINGS_KEY) || "{}");
    const minutes = Number(saved.reminderMinutes);
    return {
      remindersEnabled: saved.remindersEnabled === true,
      reminderMinutes: [5, 15, 30, 60].includes(minutes) ? minutes : DEFAULT_SETTINGS.reminderMinutes,
    };
  } catch (error) {
    console.error("Could not load reminder settings.", error);
    return { ...DEFAULT_SETTINGS };
  }
}

function loadBrainDumpEntries() {
  try {
    const saved = JSON.parse(localStorage.getItem(BRAIN_DUMP_STORAGE_KEY) || "[]");
    if (!Array.isArray(saved)) throw new TypeError("Saved brain dump entries must be a list.");
    return saved.filter((entry) =>
      entry &&
      typeof entry.id === "string" &&
      typeof entry.content === "string" &&
      typeof entry.completed === "boolean"
    ).map((entry) => ({
      ...entry,
      category: BRAIN_CATEGORIES.includes(entry.category) ? entry.category : "",
    }));
  } catch (error) {
    console.error("Could not load brain dump entries.", error);
    return [];
  }
}

function saveTasks() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
    return true;
  } catch (error) {
    console.error("Could not save tasks.", error);
    showToast("Your browser couldn’t save this change. Check your storage settings.");
    return false;
  }
}

function saveBrainDumpEntries() {
  try {
    localStorage.setItem(BRAIN_DUMP_STORAGE_KEY, JSON.stringify(brainDumpEntries));
    return true;
  } catch (error) {
    console.error("Could not save brain dump entries.", error);
    showToast("Your brain dump couldn’t be saved. Check your browser storage settings.");
    return false;
  }
}

function saveSettings() {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch (error) {
    console.error("Could not save reminder settings.", error);
    showToast("Your reminder settings couldn’t be saved.");
  }
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => toast.classList.remove("show"), 3500);
}

function formatDue(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return `Due ${new Intl.DateTimeFormat(undefined, { weekday: "short", hour: "numeric", minute: "2-digit" }).format(date)}`;
}

function visibleTasks() {
  if (activeFilter === "active") return tasks.filter((task) => !task.completed);
  if (activeFilter === "done") return tasks.filter((task) => task.completed);
  return tasks;
}

function elapsedTimeFor(task, now = Date.now()) {
  const carried = task.elapsedDurationMs || 0;
  if (task.timerStatus !== "running" || !task.timerStartedAt) return carried;
  return carried + Math.max(0, now - new Date(task.timerStartedAt).getTime());
}

function remainingTimeFor(task, now = Date.now()) {
  if (!task.estimatedDurationMs) return null;
  return Math.max(0, task.estimatedDurationMs - elapsedTimeFor(task, now));
}

function formatClock(milliseconds) {
  const seconds = Math.max(0, Math.ceil(milliseconds / 1000));
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remainder = seconds % 60;
  return hours > 0
    ? `${hours}:${String(minutes).padStart(2, "0")}:${String(remainder).padStart(2, "0")}`
    : `${String(minutes).padStart(2, "0")}:${String(remainder).padStart(2, "0")}`;
}

function formatEstimate(milliseconds) {
  if (!milliseconds) return "Not set";
  const minutes = Math.round(milliseconds / MINUTE_MS);
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const remainder = minutes % 60;
  return remainder ? `${hours} hr ${remainder} min` : `${hours} hr`;
}

function dueState(dueAt, now = Date.now()) {
  if (!dueAt) return "normal";
  const difference = new Date(dueAt).getTime() - now;
  if (difference < 0) return "overdue";
  if (difference <= 60 * MINUTE_MS) return "approaching";
  return "normal";
}

function dueLabel(dueAt, now = Date.now()) {
  const state = dueState(dueAt, now);
  const prefix = state === "overdue" ? "Past due · " : state === "approaching" ? "Due soon · " : "";
  return `${prefix}${formatDue(dueAt)}`;
}

async function showDesktopNotification(title, options) {
  if (!("Notification" in window) || Notification.permission !== "granted") return;
  if (window.BloomListMossReminders?.desktopNotificationsAllowed() === false) return;
  try {
    if ("serviceWorker" in navigator) {
      const registration = await navigator.serviceWorker.ready;
      await registration.showNotification(title, options);
      return;
    }
    const notification = new Notification(title, options);
    notification.onclick = () => {
      window.focus();
      notification.close();
    };
  } catch (error) {
    console.error("Could not display a BloomList notification.", error);
  }
}

function notifyTimer(task, title, body) {
  showToast(`${title} · ${body}`);
  void showDesktopNotification(title, {
    body,
    tag: `timer-${task.id}-${title}`,
    data: { url: "/#focus-room" },
  });
}

function snapshotRunningTimer(task, now = Date.now()) {
  if (task.timerStatus !== "running") return;
  task.elapsedDurationMs = elapsedTimeFor(task, now);
  task.timerStartedAt = new Date(now).toISOString();
}

function setTaskEstimate(taskId, durationMs) {
  const task = tasks.find((item) => item.id === taskId);
  if (!task || !Number.isFinite(durationMs) || durationMs <= 0) return;
  snapshotRunningTimer(task);
  task.estimatedDurationMs = durationMs;
  task.timerNotices = { halfway: false, fiveMinutes: false, expired: false };
  saveTasks();
  render();
}

function toggleTimer(taskId) {
  const task = tasks.find((item) => item.id === taskId);
  if (!task || task.completed || !task.estimatedDurationMs) return;
  if (task.timerStatus === "running") {
    snapshotRunningTimer(task);
    task.timerStartedAt = null;
    task.timerStatus = "paused";
  } else {
    task.timerStartedAt = new Date().toISOString();
    task.timerStatus = "running";
  }
  saveTasks();
  render();
}

function startJustFive(taskId) {
  const task = tasks.find((item) => item.id === taskId);
  if (!task || task.completed || task.timerStatus === "running") return;
  task.estimatedDurationMs = (task.elapsedDurationMs || 0) + FIVE_MINUTES_MS;
  task.timerStatus = "running";
  task.timerStartedAt = new Date().toISOString();
  task.timerNotices = {
    halfway: (task.elapsedDurationMs || 0) >= task.estimatedDurationMs / 2,
    fiveMinutes: true,
    expired: false,
  };
  saveTasks();
  render();
}

function extendTimer(taskId) {
  const task = tasks.find((item) => item.id === taskId);
  if (!task || task.completed || !task.estimatedDurationMs) return;
  snapshotRunningTimer(task);
  task.estimatedDurationMs = Math.max(task.estimatedDurationMs, task.elapsedDurationMs) + FIVE_MINUTES_MS;
  task.timerNotices = {
    ...task.timerNotices,
    fiveMinutes: false,
    expired: false,
  };
  saveTasks();
  render();
}

function resetTimer(taskId) {
  const task = tasks.find((item) => item.id === taskId);
  if (!task || task.completed) return;
  task.elapsedDurationMs = 0;
  task.timerStartedAt = null;
  task.timerStatus = "idle";
  task.timerNotices = { halfway: false, fiveMinutes: false, expired: false };
  task.actualDurationMs = null;
  saveTasks();
  render();
}

function updateTimerDisplays(now = Date.now()) {
  for (const item of taskList.querySelectorAll(".task-item")) {
    const task = tasks.find((entry) => entry.id === item.dataset.id);
    if (!task) continue;

    const due = item.querySelector(".task-due");
    if (due) {
      const state = dueState(task.dueAt, now);
      due.textContent = dueLabel(task.dueAt, now);
      due.classList.toggle("is-approaching", state === "approaching");
      due.classList.toggle("is-overdue", state === "overdue");
    }

    const remaining = remainingTimeFor(task, now);
    const elapsed = elapsedTimeFor(task, now);
    const badge = item.querySelector("[data-timer-badge]");
    if (badge) {
      badge.classList.toggle("is-running", task.timerStatus === "running");
      badge.classList.toggle("is-urgent", task.timerStatus === "running" &&
        remaining !== null && remaining <= FIVE_MINUTES_MS);
      badge.textContent = task.completed && task.actualDurationMs !== null
        ? `Tracked ${formatClock(task.actualDurationMs)}`
        : task.timerStatus === "running"
          ? remaining === 0 ? "Estimate passed" : `${formatClock(remaining)} left`
          : task.timerStatus === "paused"
            ? `Paused · ${formatClock(remaining)} left`
            : `${formatEstimate(task.estimatedDurationMs)} estimate`;
    }

    const panel = item.querySelector(".timer-panel");
    if (!panel) continue;
    const countdown = panel.querySelector(".timer-countdown");
    countdown.textContent = task.estimatedDurationMs ? formatClock(remaining) : "--:--";
    countdown.classList.toggle("is-urgent", task.timerStatus === "running" &&
      remaining !== null && remaining <= FIVE_MINUTES_MS);
    panel.querySelector(".timer-state").textContent = timerStateMessage(task, remaining);
    const percent = task.estimatedDurationMs
      ? Math.min(100, Math.round((elapsed / task.estimatedDurationMs) * 100))
      : 0;
    panel.querySelector(".timer-progress-fill").style.width = `${percent}%`;
    panel.querySelector(".timer-progress-track").setAttribute("aria-valuenow", String(percent));
    const startPause = panel.querySelector(".timer-control-primary");
    startPause.textContent = task.timerStatus === "running"
      ? "Pause"
      : task.timerStatus === "paused" ? "Resume" : "Start timer";
    startPause.disabled = task.completed || !task.estimatedDurationMs;
    panel.querySelector(".timer-just-five").disabled = task.completed || task.timerStatus === "running";
    panel.querySelector(".timer-control-secondary[aria-label]").disabled =
      task.completed || !task.estimatedDurationMs;
    panel.querySelector(".timer-control-secondary:not([aria-label])").disabled =
      task.completed || !task.estimatedDurationMs;
  }
}

function tickTimers(now = Date.now()) {
  let changed = false;
  for (const task of tasks) {
    if (task.timerStatus !== "running" || !task.estimatedDurationMs) continue;
    const elapsed = elapsedTimeFor(task, now);
    const remaining = Math.max(0, task.estimatedDurationMs - elapsed);
    const notices = task.timerNotices;
    let taskChanged = false;
    if (elapsed >= task.estimatedDurationMs) {
      if (!notices.halfway) {
        notices.halfway = true;
        taskChanged = true;
      }
      if (task.estimatedDurationMs > FIVE_MINUTES_MS && !notices.fiveMinutes) {
        notices.fiveMinutes = true;
        taskChanged = true;
      }
      if (!notices.expired) {
        notices.expired = true;
        notifyTimer(task, "Your time estimate is up", "Keep going or add a little time—your task is still here.");
        taskChanged = true;
      }
      changed = changed || taskChanged;
      continue;
    }
    if (!notices.halfway && elapsed >= task.estimatedDurationMs / 2) {
      notices.halfway = true;
      notifyTimer(task, "Halfway check-in", `You’ve spent about half of your estimate on “${task.title}”.`);
      taskChanged = true;
    }
    if (!notices.fiveMinutes && task.estimatedDurationMs > FIVE_MINUTES_MS &&
      elapsed > 0 && remaining <= FIVE_MINUTES_MS) {
      notices.fiveMinutes = true;
      notifyTimer(task, "Five minutes left", `About five minutes remain for “${task.title}”.`);
      taskChanged = true;
    }
    changed = changed || taskChanged;
  }
  if (changed) saveTasks();
  updateTimerDisplays(now);
}

function timerStateMessage(task, remaining) {
  if (task.timerStatus === "running" && remaining === 0) {
    return "Your estimate is up. Keep going or add time—no need to stop.";
  }
  if (task.timerStatus === "running" && remaining <= FIVE_MINUTES_MS) {
    return "About five minutes left. Take it one step at a time.";
  }
  if (task.timerStatus === "running") return "Timer is running. Pause whenever you need.";
  if (task.timerStatus === "paused") return remaining === 0
    ? "Paused at your estimate. Add time or resume when you’re ready."
    : "Paused—your progress is saved.";
  return task.estimatedDurationMs
    ? "Ready when you are. You can start, or choose just five minutes."
    : "Choose an estimate, or start with just five minutes.";
}

function renderTimerPanel(task) {
  const panel = document.createElement("section");
  panel.className = "timer-panel";
  panel.setAttribute("aria-label", `Time assistant for ${task.title}`);

  const heading = document.createElement("div");
  heading.className = "timer-panel-heading";
  const title = document.createElement("h3");
  title.className = "timer-panel-title";
  title.textContent = "Time check";
  const closeButton = document.createElement("button");
  closeButton.className = "timer-close-button";
  closeButton.type = "button";
  closeButton.textContent = "×";
  closeButton.setAttribute("aria-label", "Close timer");
  closeButton.addEventListener("click", () => {
    timerPanelTaskId = null;
    render();
  });
  heading.append(title, closeButton);

  const estimateLabel = document.createElement("label");
  estimateLabel.className = "timer-estimate-label";
  estimateLabel.textContent = "Estimated time";
  const estimateSelect = document.createElement("select");
  estimateSelect.className = "timer-estimate-select";
  estimateSelect.setAttribute("aria-label", `Estimated time for ${task.title}`);
  const unsetOption = document.createElement("option");
  unsetOption.value = "";
  unsetOption.textContent = "Choose a duration";
  unsetOption.disabled = Boolean(task.estimatedDurationMs);
  estimateSelect.append(unsetOption);
  for (const preset of TIMER_PRESETS) {
    const option = document.createElement("option");
    option.value = String(preset.value);
    option.textContent = preset.label;
    estimateSelect.append(option);
  }
  const customOption = document.createElement("option");
  customOption.value = "custom";
  customOption.textContent = "Custom duration";
  estimateSelect.append(customOption);
  const presetMatch = TIMER_PRESETS.find((preset) => preset.value === task.estimatedDurationMs);
  estimateSelect.value = task.estimatedDurationMs ? (presetMatch ? String(presetMatch.value) : "custom") : "";

  const customRow = document.createElement("div");
  customRow.className = "timer-custom-row";
  customRow.hidden = estimateSelect.value !== "custom";
  const customInput = document.createElement("input");
  customInput.type = "number";
  customInput.min = "1";
  customInput.max = "1440";
  customInput.step = "1";
  customInput.value = task.estimatedDurationMs && !presetMatch
    ? String(Math.round(task.estimatedDurationMs / MINUTE_MS))
    : "";
  customInput.placeholder = "Minutes";
  customInput.setAttribute("aria-label", "Custom duration in minutes");
  const applyCustom = document.createElement("button");
  applyCustom.type = "button";
  applyCustom.textContent = "Set time";
  applyCustom.addEventListener("click", () => {
    const minutes = customInput.valueAsNumber;
    if (!Number.isInteger(minutes) || minutes < 1 || minutes > 1440) {
      showToast("Choose a custom duration from 1 minute to 24 hours.");
      return;
    }
    setTaskEstimate(task.id, minutes * MINUTE_MS);
  });
  customRow.append(customInput, applyCustom);

  estimateSelect.addEventListener("change", () => {
    if (estimateSelect.value === "custom") {
      customRow.hidden = false;
      customInput.focus();
      return;
    }
    customRow.hidden = true;
    if (estimateSelect.value) setTaskEstimate(task.id, Number(estimateSelect.value));
  });
  estimateLabel.append(estimateSelect);

  const readout = document.createElement("div");
  readout.className = "timer-readout";
  const countdown = document.createElement("div");
  countdown.className = "timer-countdown";
  countdown.setAttribute("role", "timer");
  countdown.setAttribute("aria-live", "off");
  countdown.textContent = task.estimatedDurationMs
    ? formatClock(remainingTimeFor(task))
    : "--:--";
  const state = document.createElement("p");
  state.className = "timer-state";
  state.textContent = timerStateMessage(task, remainingTimeFor(task));
  readout.append(countdown, state);

  const progress = document.createElement("div");
  progress.className = "timer-progress-track";
  progress.setAttribute("role", "progressbar");
  progress.setAttribute("aria-label", `Estimated time elapsed for ${task.title}`);
  progress.setAttribute("aria-valuemin", "0");
  progress.setAttribute("aria-valuemax", "100");
  const elapsed = elapsedTimeFor(task);
  const progressFill = document.createElement("span");
  progressFill.className = "timer-progress-fill";
  progressFill.style.width = task.estimatedDurationMs
    ? `${Math.min(100, Math.round((elapsed / task.estimatedDurationMs) * 100))}%`
    : "0%";
  progress.setAttribute("aria-valuenow", task.estimatedDurationMs
    ? String(Math.min(100, Math.round((elapsed / task.estimatedDurationMs) * 100)))
    : "0");
  progress.append(progressFill);

  const controls = document.createElement("div");
  controls.className = "timer-controls";
  const startPause = document.createElement("button");
  startPause.className = "timer-control-primary";
  startPause.type = "button";
  startPause.textContent = task.timerStatus === "running"
    ? "Pause"
    : task.timerStatus === "paused" ? "Resume" : "Start timer";
  startPause.disabled = task.completed || !task.estimatedDurationMs;
  startPause.addEventListener("click", () => toggleTimer(task.id));

  const justFive = document.createElement("button");
  justFive.className = "timer-just-five";
  justFive.type = "button";
  justFive.textContent = "Just 5 minutes";
  justFive.disabled = task.completed || task.timerStatus === "running";
  justFive.addEventListener("click", () => startJustFive(task.id));

  const extend = document.createElement("button");
  extend.className = "timer-control-secondary";
  extend.type = "button";
  extend.textContent = "+5 min";
  extend.disabled = task.completed || !task.estimatedDurationMs;
  extend.setAttribute("aria-label", "Extend estimated time by 5 minutes");
  extend.addEventListener("click", () => extendTimer(task.id));

  const reset = document.createElement("button");
  reset.className = "timer-control-secondary";
  reset.type = "button";
  reset.textContent = "Reset";
  reset.disabled = task.completed || !task.estimatedDurationMs;
  reset.addEventListener("click", () => resetTimer(task.id));
  controls.append(startPause, justFive, extend, reset);

  panel.append(heading, estimateLabel, customRow, readout, progress, controls);
  if (task.actualDurationMs !== null) {
    const actual = document.createElement("div");
    actual.className = "timer-comparison";
    const actualText = document.createElement("p");
    actualText.textContent = `Tracked time: ${formatClock(task.actualDurationMs)}`;
    const estimateText = document.createElement("p");
    estimateText.textContent = `Estimate: ${formatEstimate(task.estimatedDurationMs)}`;
    const comparison = document.createElement("p");
    const difference = task.actualDurationMs - (task.estimatedDurationMs || 0);
    comparison.textContent = Math.abs(difference) < MINUTE_MS
      ? "That was close to your estimate—useful info for next time."
      : difference > 0
        ? `${formatClock(difference)} longer than estimated—useful info for next time.`
        : `${formatClock(Math.abs(difference))} less than estimated—useful info for next time.`;
    actual.append(actualText, estimateText, comparison);
    panel.append(actual);
  } else if (task.completed) {
    const untracked = document.createElement("p");
    untracked.className = "timer-untracked";
    untracked.textContent = "No timer time was recorded for this completion.";
    panel.append(untracked);
  }

  return panel;
}

function renderBreakdown(task) {
  const subtasks = task.subtasks;
  const completed = subtasks.filter((subtask) => subtask.completed).length;
  const total = subtasks.length;
  const percent = total ? Math.round((completed / total) * 100) : 0;
  const panel = document.createElement("section");
  panel.className = "breakdown-panel";
  panel.setAttribute("aria-label", `Steps for ${task.title}`);

  const heading = document.createElement("div");
  heading.className = "breakdown-heading";
  const message = document.createElement("p");
  message.className = "breakdown-message";
  message.textContent = total === 0
    ? "Start anywhere. A tiny first step counts."
    : completed === total
      ? "You worked through every step. Nice work."
      : "One small step at a time.";
  const nextButton = document.createElement("button");
  nextButton.className = "next-step-button";
  nextButton.type = "button";
  nextButton.textContent = "What’s my next step?";
  nextButton.addEventListener("click", () => showNextStep(task.id));
  heading.append(message, nextButton);

  const progress = document.createElement("div");
  progress.className = "breakdown-progress";
  const progressTrack = document.createElement("div");
  progressTrack.className = "breakdown-progress-track";
  progressTrack.setAttribute("role", "progressbar");
  progressTrack.setAttribute("aria-label", `Subtask progress for ${task.title}`);
  progressTrack.setAttribute("aria-valuemin", "0");
  progressTrack.setAttribute("aria-valuemax", String(Math.max(total, 1)));
  progressTrack.setAttribute("aria-valuenow", String(completed));
  progressTrack.setAttribute("aria-valuetext", `${completed} of ${total} steps complete`);
  const progressFill = document.createElement("span");
  progressFill.style.width = `${percent}%`;
  progressTrack.append(progressFill);
  const progressCount = document.createElement("span");
  progressCount.className = "breakdown-count";
  progressCount.textContent = `${completed} of ${total} small steps`;
  progress.append(progressTrack, progressCount);

  const addForm = document.createElement("form");
  addForm.className = "subtask-add-form";
  const addInput = document.createElement("input");
  addInput.type = "text";
  addInput.maxLength = 120;
  addInput.placeholder = "Add one tiny next step…";
  addInput.setAttribute("aria-label", `Add a small step for ${task.title}`);
  addInput.required = true;
  const addButton = document.createElement("button");
  addButton.type = "submit";
  addButton.textContent = "＋ Add step";
  addForm.append(addInput, addButton);
  addForm.addEventListener("submit", (event) => {
    event.preventDefault();
    addSubtask(task.id, addInput.value);
  });

  const list = document.createElement("ul");
  list.className = "subtask-list";
  if (total === 0) {
    const empty = document.createElement("li");
    empty.className = "subtask-empty";
    empty.textContent = "Your steps will show up here.";
    list.append(empty);
  }

  subtasks.forEach((subtask, index) => {
    const item = document.createElement("li");
    item.className = `subtask-item${subtask.completed ? " is-done" : ""}${highlightedSubtaskId === subtask.id ? " is-next" : ""}`;
    item.dataset.id = subtask.id;

    const checkbox = document.createElement("input");
    checkbox.className = "subtask-check";
    checkbox.type = "checkbox";
    checkbox.checked = subtask.completed;
    checkbox.setAttribute("aria-label", `${subtask.completed ? "Mark incomplete" : "Mark complete"}: ${subtask.title}`);
    checkbox.addEventListener("change", () => toggleSubtask(task.id, subtask.id, checkbox.checked));

    const copy = document.createElement("div");
    copy.className = "subtask-copy";
    if (highlightedSubtaskId === subtask.id) {
      const badge = document.createElement("span");
      badge.className = "next-step-badge";
      badge.textContent = "NEXT STEP";
      copy.append(badge);
    }

    const actions = document.createElement("div");
    actions.className = "subtask-actions";
    if (editingSubtaskId === subtask.id) {
      const input = document.createElement("input");
      input.className = "subtask-edit-input";
      input.type = "text";
      input.maxLength = 120;
      input.value = subtask.title;
      input.setAttribute("aria-label", "Edit small step");
      input.addEventListener("keydown", (event) => {
        if (event.key === "Enter") {
          event.preventDefault();
          saveSubtaskEdit(task.id, subtask.id, input.value);
        } else if (event.key === "Escape") {
          editingSubtaskId = null;
          render();
        }
      });
      const saveButton = document.createElement("button");
      saveButton.className = "subtask-edit-button";
      saveButton.type = "button";
      saveButton.textContent = "Save";
      saveButton.addEventListener("click", () => saveSubtaskEdit(task.id, subtask.id, input.value));
      const cancelButton = document.createElement("button");
      cancelButton.className = "subtask-edit-button";
      cancelButton.type = "button";
      cancelButton.textContent = "Cancel";
      cancelButton.addEventListener("click", () => {
        editingSubtaskId = null;
        render();
      });
      copy.append(input);
      actions.append(saveButton, cancelButton);
    } else {
      const title = document.createElement("p");
      title.className = "subtask-title";
      title.textContent = subtask.title;
      copy.append(title);

      const moveUp = document.createElement("button");
      moveUp.className = "subtask-move";
      moveUp.type = "button";
      moveUp.textContent = "↑";
      moveUp.disabled = index === 0;
      moveUp.setAttribute("aria-label", `Move ${subtask.title} up`);
      moveUp.addEventListener("click", () => moveSubtask(task.id, subtask.id, -1));
      const moveDown = document.createElement("button");
      moveDown.className = "subtask-move";
      moveDown.type = "button";
      moveDown.textContent = "↓";
      moveDown.disabled = index === total - 1;
      moveDown.setAttribute("aria-label", `Move ${subtask.title} down`);
      moveDown.addEventListener("click", () => moveSubtask(task.id, subtask.id, 1));

      const options = document.createElement("details");
      options.className = "subtask-options";
      const summary = document.createElement("summary");
      summary.textContent = "⋯";
      summary.setAttribute("aria-label", `More options for ${subtask.title}`);
      const menu = document.createElement("div");
      menu.className = "subtask-menu";
      const editButton = document.createElement("button");
      editButton.type = "button";
      editButton.textContent = "Edit";
      editButton.addEventListener("click", () => {
        editingSubtaskId = subtask.id;
        render();
        const editInput = taskList.querySelector(".subtask-edit-input");
        editInput.focus();
        editInput.select();
      });
      const deleteButton = document.createElement("button");
      deleteButton.type = "button";
      deleteButton.textContent = "Delete";
      deleteButton.addEventListener("click", () => deleteSubtask(task.id, subtask.id));
      menu.append(editButton, deleteButton);
      options.append(summary, menu);
      actions.append(moveUp, moveDown, options);
    }

    item.append(checkbox, copy, actions);
    list.append(item);
  });

  panel.append(heading, progress, addForm, list);
  return panel;
}

function render() {
  const active = tasks.filter((task) => !task.completed).length;
  const done = tasks.length - active;
  renderDailyDashboard();
  renderLevelHud();
  document.querySelector("#all-count").textContent = String(tasks.length);
  document.querySelector("#active-count").textContent = String(active);
  document.querySelector("#done-count").textContent = String(done);
  document.querySelector("#clear-done").hidden = done === 0;

  const percent = tasks.length ? Math.round((done / tasks.length) * 100) : 0;
  document.querySelector("#progress-fill").style.width = `${percent}%`;
  const progressBar = document.querySelector("#progress-bar");
  progressBar.setAttribute("aria-valuenow", String(percent));
  document.querySelector("#progress-caption").textContent =
    tasks.length ? `${done} of ${tasks.length} little ${tasks.length === 1 ? "win" : "wins"} done · ${percent}%` : "Every checked box is a win.";
  document.querySelector("#task-summary").textContent =
    active === 0 && tasks.length ? "Look at you, showing up for yourself!" :
      active === 1 ? "One little thing at a time." :
        `${active} ${active === 1 ? "thing" : "things"} left on your list. You’ve got this.`;

  const tasksToRender = visibleTasks();
  taskList.replaceChildren();
  for (const [taskIndex, task] of tasksToRender.entries()) {
    const item = document.createElement("li");
    item.className = "task-item";
    item.dataset.id = task.id;

    const checkbox = document.createElement("input");
    checkbox.className = "task-check";
    checkbox.type = "checkbox";
    checkbox.checked = task.completed;
    checkbox.setAttribute("aria-label", `${task.completed ? "Mark incomplete" : "Mark complete"}: ${task.title}`);
    checkbox.addEventListener("change", () => toggleTask(task.id));

    const copy = document.createElement("div");
    copy.className = "task-copy";
    const title = document.createElement("p");
    title.className = "task-title";
    title.textContent = task.title;
    copy.append(title);
    if (task.category || task.priority === "high" || task.priority === "low" || task.isRoutine) {
      const meta = document.createElement("div");
      meta.className = "task-meta";
      if (task.category) {
        const category = document.createElement("span");
        category.className = "task-category-tag";
        category.textContent = task.category;
        meta.append(category);
      }
      if (task.priority !== "normal") {
        const priority = document.createElement("span");
        priority.className = `task-priority-tag priority-${task.priority}`;
        priority.textContent = task.priority === "high" ? "Important" : "Low pressure";
        meta.append(priority);
      }
      if (task.isRoutine) {
        const routine = document.createElement("span");
        routine.className = "task-routine-tag";
        routine.textContent = "Routine";
        meta.append(routine);
      }
      copy.append(meta);
    }
    if (task.dueAt) {
      const due = document.createElement("p");
      due.className = "task-due";
      due.dataset.dueAt = task.dueAt;
      due.textContent = dueLabel(task.dueAt);
      due.classList.toggle("is-approaching", dueState(task.dueAt) === "approaching");
      due.classList.toggle("is-overdue", dueState(task.dueAt) === "overdue");
      copy.append(due);
    }

    if (task.estimatedDurationMs) {
      const timerBadge = document.createElement("span");
      timerBadge.className = "task-timer-badge";
      timerBadge.dataset.timerBadge = "true";
      copy.append(timerBadge);
    }

    if (task.subtasks.length > 0) {
      const completedSubtasks = task.subtasks.filter((subtask) => subtask.completed).length;
      const progress = document.createElement("div");
      progress.className = "task-progress-inline";
      const track = document.createElement("div");
      track.className = "task-progress-track";
      track.setAttribute("role", "progressbar");
      track.setAttribute("aria-label", `Subtask progress for ${task.title}`);
      track.setAttribute("aria-valuemin", "0");
      track.setAttribute("aria-valuemax", String(task.subtasks.length));
      track.setAttribute("aria-valuenow", String(completedSubtasks));
      const fill = document.createElement("span");
      fill.style.width = `${Math.round((completedSubtasks / task.subtasks.length) * 100)}%`;
      track.append(fill);
      const count = document.createElement("span");
      count.textContent = `${completedSubtasks}/${task.subtasks.length} steps`;
      progress.append(track, count);
      copy.append(progress);
    }

    const rowActions = document.createElement("div");
    rowActions.className = "task-row-actions";
    const reorderOptions = document.createElement("details");
    reorderOptions.className = "task-reorder-options";
    const dragHandle = document.createElement("summary");
    dragHandle.className = "task-drag-handle";
    dragHandle.textContent = "⋮⋮";
    dragHandle.draggable = true;
    dragHandle.setAttribute("aria-label", `Reorder ${task.title}. Drag to move, or open for move controls.`);
    dragHandle.setAttribute("aria-describedby", "task-reorder-instructions");
    dragHandle.title = "Drag to reorder or open move controls";
    const reorderMenu = document.createElement("div");
    reorderMenu.className = "task-reorder-menu";
    const moveUp = document.createElement("button");
    moveUp.type = "button";
    moveUp.textContent = "Move up";
    moveUp.disabled = taskIndex === 0;
    moveUp.addEventListener("click", () => moveTaskBy(task.id, -1));
    const moveDown = document.createElement("button");
    moveDown.type = "button";
    moveDown.textContent = "Move down";
    moveDown.disabled = taskIndex === tasksToRender.length - 1;
    moveDown.addEventListener("click", () => moveTaskBy(task.id, 1));
    reorderMenu.append(moveUp, moveDown);
    reorderOptions.append(dragHandle, reorderMenu);

    const startFocusButton = document.createElement("button");
    startFocusButton.className = "start-focus-button";
    startFocusButton.type = "button";
    startFocusButton.textContent = "Start Focus";
    startFocusButton.setAttribute("aria-label", `Start focus session for ${task.title}`);
    startFocusButton.addEventListener("click", () => {
      if (window.BloomListFocus?.startTaskFocus) {
        window.BloomListFocus.startTaskFocus(task);
      } else {
        window.location.hash = "focus-room";
      }
    });

    const timerButton = document.createElement("button");
    timerButton.className = `timer-toggle${timerPanelTaskId === task.id ? " is-open" : ""}`;
    timerButton.type = "button";
    timerButton.textContent = "Timer";
    timerButton.setAttribute("aria-label", `Open timer for ${task.title}`);
    timerButton.setAttribute("aria-expanded", String(timerPanelTaskId === task.id));
    timerButton.addEventListener("click", () => {
      timerPanelTaskId = timerPanelTaskId === task.id ? null : task.id;
      render();
    });

    const breakdownButton = document.createElement("button");
    breakdownButton.className = "breakdown-toggle";
    breakdownButton.type = "button";
    breakdownButton.textContent = expandedTaskId === task.id ? "Hide steps" : "Break it down";
    breakdownButton.setAttribute("aria-expanded", String(expandedTaskId === task.id));
    breakdownButton.addEventListener("click", () => {
      expandedTaskId = expandedTaskId === task.id ? null : task.id;
      editingSubtaskId = null;
      render();
    });

    const remove = document.createElement("button");
    remove.className = "delete-button";
    remove.type = "button";
    remove.textContent = "×";
    remove.setAttribute("aria-label", `Delete ${task.title}`);
    remove.addEventListener("click", () => deleteTask(task.id));

    rowActions.append(reorderOptions, startFocusButton, timerButton, breakdownButton, remove);
    const row = document.createElement("div");
    row.className = `task-row${task.completed ? " is-done" : ""}`;
    row.append(checkbox, copy, rowActions);
    item.append(row);
    if (timerPanelTaskId === task.id) item.append(renderTimerPanel(task));
    if (expandedTaskId === task.id) item.append(renderBreakdown(task));
    taskList.append(item);
  }

  updateTimerDisplays();
  const hasVisibleTasks = visibleTasks().length > 0;
  emptyState.hidden = hasVisibleTasks;
  if (tasks.length && activeFilter !== "all" && !hasVisibleTasks) {
    emptyState.querySelector(".empty-title").textContent =
      activeFilter === "active" ? "All caught up!" : "No checked-off tasks yet.";
    emptyState.lastElementChild.textContent =
      activeFilter === "active" ? "Take a breath. You’ve earned it." : "Your wins will show up here.";
  } else {
    emptyState.querySelector(".empty-title").textContent = "A fresh page, just for you.";
    emptyState.lastElementChild.textContent = "Add a task above, then choose “Break it down” to split it into smaller steps.";
  }
  reminderToggle.classList.toggle("is-on", settings.remindersEnabled);
  reminderLabel.textContent = settings.remindersEnabled ? "Reminders are on" : "Turn on reminders";
  brandLink.classList.toggle("reminders-on", settings.remindersEnabled);
  brandLink.setAttribute("aria-label", `BloomList — go to Today. Reminders are ${settings.remindersEnabled ? "on" : "off"}.`);
}

function clearTaskDropIndicators() {
  for (const item of taskList.querySelectorAll(".task-item")) {
    item.classList.remove("drop-before", "drop-after");
    delete item.dataset.dropPosition;
  }
}

function endTaskDrag() {
  draggedTaskId = null;
  clearTaskDropIndicators();
  taskList.querySelector(".task-item.is-dragging")?.classList.remove("is-dragging");
}

function reorderTask(taskId, targetId, position) {
  if (taskId === targetId) return;
  const sourceIndex = tasks.findIndex((task) => task.id === taskId);
  const targetIndex = tasks.findIndex((task) => task.id === targetId);
  if (sourceIndex < 0 || targetIndex < 0) return;

  const [task] = tasks.splice(sourceIndex, 1);
  const updatedTargetIndex = tasks.findIndex((item) => item.id === targetId);
  tasks.splice(position === "after" ? updatedTargetIndex + 1 : updatedTargetIndex, 0, task);
  saveTasks();
  render();
  const movedItem = [...taskList.querySelectorAll(".task-item")]
    .find((item) => item.dataset.id === taskId);
  movedItem?.querySelector(".task-drag-handle")?.focus({ preventScroll: true });
  showToast("Task order updated.");
}

function moveTaskBy(taskId, offset) {
  const currentTasks = visibleTasks();
  const currentIndex = currentTasks.findIndex((task) => task.id === taskId);
  const target = currentTasks[currentIndex + offset];
  if (!target) return;
  reorderTask(taskId, target.id, offset < 0 ? "before" : "after");
}

taskList.addEventListener("dragstart", (event) => {
  const target = event.target instanceof Element ? event.target : null;
  const handle = target?.closest(".task-drag-handle");
  const item = handle?.closest(".task-item");
  if (!item || !event.dataTransfer) return;

  draggedTaskId = item.dataset.id;
  event.dataTransfer.effectAllowed = "move";
  event.dataTransfer.setData("text/plain", draggedTaskId);
  item.classList.add("is-dragging");
});

taskList.addEventListener("dragover", (event) => {
  if (!draggedTaskId) return;
  const target = event.target instanceof Element ? event.target : null;
  const item = target?.closest(".task-item");
  if (!item) return;
  event.preventDefault();
  if (item.dataset.id === draggedTaskId) return;

  clearTaskDropIndicators();
  const position = event.clientY < item.getBoundingClientRect().top + item.offsetHeight / 2
    ? "before"
    : "after";
  item.dataset.dropPosition = position;
  item.classList.add(position === "before" ? "drop-before" : "drop-after");
  if (event.dataTransfer) event.dataTransfer.dropEffect = "move";
});

taskList.addEventListener("dragleave", (event) => {
  const target = event.target instanceof Element ? event.target : null;
  const item = target?.closest(".task-item");
  if (item && !item.contains(event.relatedTarget)) {
    item.classList.remove("drop-before", "drop-after");
    delete item.dataset.dropPosition;
  }
});

taskList.addEventListener("drop", (event) => {
  const target = event.target instanceof Element ? event.target : null;
  const item = target?.closest(".task-item");
  if (!draggedTaskId || !item) return;
  event.preventDefault();
  const sourceId = event.dataTransfer?.getData("text/plain") || draggedTaskId;
  reorderTask(sourceId, item.dataset.id, item.dataset.dropPosition || "before");
  endTaskDrag();
});

taskList.addEventListener("dragend", endTaskDrag);

function addSubtask(taskId, title) {
  const task = tasks.find((item) => item.id === taskId);
  const cleanTitle = title.trim();
  if (!task || !cleanTitle) return;
  task.subtasks.push({ id: crypto.randomUUID(), title: cleanTitle, completed: false });
  saveTasks();
  render();
  taskList.querySelector(".subtask-add-form input").focus();
}

function toggleSubtask(taskId, subtaskId, completed) {
  const task = tasks.find((item) => item.id === taskId);
  const subtask = task?.subtasks.find((item) => item.id === subtaskId);
  if (!subtask) return;
  const wasCompleted = subtask.completed;
  subtask.completed = completed;
  subtask.completedAt = completed ? new Date().toISOString() : null;
  if (completed && highlightedSubtaskId === subtaskId) highlightedSubtaskId = null;
  const saved = saveTasks();
  render();
  if (saved && completed && !wasCompleted) {
    document.dispatchEvent(new CustomEvent("notify:subtask-completed", {
      detail: {
        subtaskId,
        taskId,
        taskTitle: task.title,
        subtaskTitle: subtask.title,
        completedAt: subtask.completedAt,
      },
    }));
  }
}

function saveSubtaskEdit(taskId, subtaskId, title) {
  const cleanTitle = title.trim();
  if (!cleanTitle) {
    showToast("Add a little text before saving.");
    return;
  }
  const task = tasks.find((item) => item.id === taskId);
  const subtask = task?.subtasks.find((item) => item.id === subtaskId);
  if (!subtask) return;
  subtask.title = cleanTitle;
  editingSubtaskId = null;
  saveTasks();
  render();
}

function deleteSubtask(taskId, subtaskId) {
  const task = tasks.find((item) => item.id === taskId);
  if (!task) return;
  task.subtasks = task.subtasks.filter((item) => item.id !== subtaskId);
  if (highlightedSubtaskId === subtaskId) highlightedSubtaskId = null;
  saveTasks();
  render();
}

function moveSubtask(taskId, subtaskId, offset) {
  const task = tasks.find((item) => item.id === taskId);
  if (!task) return;
  const currentIndex = task.subtasks.findIndex((item) => item.id === subtaskId);
  const nextIndex = currentIndex + offset;
  if (currentIndex < 0 || nextIndex < 0 || nextIndex >= task.subtasks.length) return;
  [task.subtasks[currentIndex], task.subtasks[nextIndex]] =
    [task.subtasks[nextIndex], task.subtasks[currentIndex]];
  saveTasks();
  render();
}

function showNextStep(taskId) {
  const task = tasks.find((item) => item.id === taskId);
  if (!task) return;
  const nextSubtask = task.subtasks.find((subtask) => !subtask.completed);
  if (!nextSubtask) {
    showToast(task.subtasks.length
      ? "You’ve worked through every small step. Nicely done."
      : "Add one small step, then I can help you choose what’s next.");
    return;
  }
  highlightedSubtaskId = nextSubtask.id;
  render();
  const nextItem = [...taskList.querySelectorAll(".subtask-item")]
    .find((item) => item.dataset.id === nextSubtask.id);
  if (nextItem) {
    nextItem.scrollIntoView({
      behavior: (window.BloomListAuth?.shouldReduceMotion?.() ?? window.matchMedia("(prefers-reduced-motion: reduce)").matches) ? "auto" : "smooth",
      block: "center",
    });
    nextItem.querySelector(".subtask-check").focus({ preventScroll: true });
  }
}

function localDateKey(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function renderLevelHud() {
  const { level, experience } = window.BloomListForest.getProgressSnapshot();
  document.querySelector("#player-level").textContent = String(level);
  document.querySelector("#player-xp-label").textContent = `${experience} / 100 XP`;
  document.querySelector("#player-xp-fill").style.width = `${experience}%`;
  const progress = document.querySelector("#player-xp-progress");
  progress.setAttribute("aria-valuenow", String(experience));
  progress.setAttribute("aria-valuetext", `Level ${level}, ${experience} of 100 experience`);
}

function renderDailyDashboard() {
  const now = new Date();
  const todayKey = localDateKey(now);
  const todayTasks = tasks.filter((task) =>
    localDateKey(task.createdAt) === todayKey ||
    localDateKey(task.dueAt) === todayKey ||
    localDateKey(task.completedAt) === todayKey
  );
  const completedToday = todayTasks.filter((task) => task.completed).length;
  const openToday = todayTasks.filter((task) => !task.completed).length;
  const percent = todayTasks.length ? Math.round((completedToday / todayTasks.length) * 100) : 0;
  const challengeComplete = completedToday > 0;
  const completedSubtasks = todayTasks.reduce((count, task) =>
    count + task.subtasks.filter((subtask) => subtask.completed).length, 0);

  document.querySelector("#today-date").textContent =
    new Intl.DateTimeFormat(undefined, { weekday: "short", month: "short", day: "numeric" }).format(now);
  document.querySelector("#daily-dashboard-date").textContent =
    new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" }).format(now);
  document.querySelector("#daily-completion-percent").textContent = `${percent}%`;
  document.querySelector("#daily-completion-count").textContent =
    `${completedToday} of ${todayTasks.length} ${todayTasks.length === 1 ? "task" : "tasks"} complete`;
  document.querySelector("#daily-summary-note").textContent = todayTasks.length
    ? "Tasks added today or due today. One small step counts."
    : "Your day is open; begin whenever you like.";
  document.querySelector("#daily-challenge-text").textContent = !todayTasks.length
    ? "Choose one task that would make today a little easier."
    : challengeComplete
      ? "Your one-task challenge is complete—anything more is optional."
      : "Try one gentle check-off, if you have the space.";
  document.querySelector("#daily-challenge-progress").textContent =
    `${challengeComplete ? 1 : 0} of 1 tiny ${challengeComplete ? "win" : "step"}`;
  document.querySelector("#daily-summary-text").textContent = !todayTasks.length
    ? "A fresh day. You can decide what matters when you’re ready."
    : openToday === 0
      ? "Everything on today’s list is done. Take the win."
      : completedToday > 0
        ? `You’ve done ${completedToday}; ${openToday} ${openToday === 1 ? "task remains" : "tasks remain"}, and your pace is yours.`
        : "Your first step can be small. There’s no rush.";
  document.querySelector("#daily-done-count").textContent = String(completedToday);
  document.querySelector("#daily-open-count").textContent = String(openToday);
  document.querySelector("#daily-subtask-count").textContent = String(completedSubtasks);

  const ring = document.querySelector("#daily-completion-ring");
  ring.setAttribute("aria-valuenow", String(percent));
  ring.setAttribute("aria-valuetext", `${percent}% complete; ${completedToday} of ${todayTasks.length} tasks`);
  document.querySelector("#daily-ring-fill").style.strokeDashoffset =
    String(314.16 * (1 - percent / 100));
  renderTodayTaskLists();
}

function renderTodayTaskLists() {
  const priorityList = document.querySelector("#today-priority-list");
  const priorityEmpty = document.querySelector("#today-priority-empty");
  const deadlineList = document.querySelector("#today-deadline-list");
  const deadlineEmpty = document.querySelector("#today-deadline-empty");
  if (!priorityList || !priorityEmpty || !deadlineList || !deadlineEmpty) return;

  const priorityRank = { high: 0, normal: 1, low: 2 };
  const byPriority = tasks
    .filter((task) => !task.completed)
    .sort((a, b) =>
      (priorityRank[a.priority] ?? 1) - (priorityRank[b.priority] ?? 1) ||
      (a.dueAt ? new Date(a.dueAt).getTime() : Number.MAX_SAFE_INTEGER) -
        (b.dueAt ? new Date(b.dueAt).getTime() : Number.MAX_SAFE_INTEGER) ||
      (new Date(a.createdAt || 0).getTime() - new Date(b.createdAt || 0).getTime()))
    .slice(0, 3);
  const dueTasks = tasks
    .filter((task) => !task.completed && task.dueAt && !Number.isNaN(new Date(task.dueAt).getTime()))
    .sort((a, b) => new Date(a.dueAt).getTime() - new Date(b.dueAt).getTime())
    .slice(0, 5);

  function appendSummaryTask(list, task, metaText) {
    const item = document.createElement("li");
    item.className = "today-task-item";
    const copy = document.createElement("div");
    copy.className = "today-task-copy";
    const title = document.createElement("span");
    title.className = "today-task-title";
    title.textContent = task.title;
    const meta = document.createElement("span");
    meta.className = "today-task-meta";
    meta.textContent = metaText;
    copy.append(title, meta);
    const link = document.createElement("a");
    link.className = "today-task-link";
    link.href = "#my-tasks";
    link.textContent = "Open";
    link.setAttribute("aria-label", `Open ${task.title} in My Tasks`);
    item.append(copy, link);
    list.append(item);
  }

  priorityList.replaceChildren();
  for (const task of byPriority) {
    const labels = [];
    if (task.priority === "high") labels.push("Important");
    if (task.category) labels.push(task.category);
    appendSummaryTask(priorityList, task, labels.join(" · ") || "A task you can take at your own pace");
  }
  priorityEmpty.hidden = byPriority.length > 0;

  deadlineList.replaceChildren();
  for (const task of dueTasks) {
    const dueDate = new Date(task.dueAt);
    const overdue = dueDate.getTime() < Date.now();
    appendSummaryTask(deadlineList, task, `${overdue ? "Overdue · " : ""}${formatDue(task.dueAt)}`);
  }
  deadlineEmpty.hidden = dueTasks.length > 0;
}

function renderBrainDump() {
  brainList.replaceChildren();
  brainEmpty.hidden = brainDumpEntries.length > 0;

  for (const entry of brainDumpEntries) {
    const item = document.createElement("li");
    item.className = `brain-item${entry.completed ? " is-done" : ""}`;
    item.dataset.id = entry.id;

    const checkbox = document.createElement("input");
    checkbox.className = "brain-check";
    checkbox.type = "checkbox";
    checkbox.checked = entry.completed;
    checkbox.setAttribute("aria-label", `${entry.completed ? "Mark incomplete" : "Mark complete"}: ${entry.content}`);
    checkbox.addEventListener("change", () => {
      entry.completed = checkbox.checked;
      saveBrainDumpEntries();
      renderBrainDump();
    });

    const copy = document.createElement("div");
    copy.className = "brain-copy";
    if (editingBrainDumpId === entry.id) {
      const input = document.createElement("input");
      input.className = "brain-edit-input";
      input.type = "text";
      input.maxLength = 500;
      input.value = entry.content;
      input.setAttribute("aria-label", "Edit brain dump entry");
      input.addEventListener("keydown", (event) => {
        if (event.key === "Enter") {
          event.preventDefault();
          saveBrainDumpEdit(entry.id, input.value);
        } else if (event.key === "Escape") {
          editingBrainDumpId = null;
          renderBrainDump();
        }
      });

      const editActions = document.createElement("div");
      editActions.className = "brain-edit-actions";
      const saveButton = document.createElement("button");
      saveButton.type = "button";
      saveButton.textContent = "Save";
      saveButton.addEventListener("click", () => saveBrainDumpEdit(entry.id, input.value));
      const cancelButton = document.createElement("button");
      cancelButton.type = "button";
      cancelButton.textContent = "Cancel";
      cancelButton.addEventListener("click", () => {
        editingBrainDumpId = null;
        renderBrainDump();
      });
      editActions.append(saveButton, cancelButton);
      copy.append(input, editActions);
    } else {
      const text = document.createElement("p");
      text.className = "brain-text";
      text.textContent = entry.content;
      copy.append(text);
      if (entry.category) {
        const categoryTag = document.createElement("span");
        categoryTag.className = "brain-category-tag";
        categoryTag.textContent = entry.category;
        copy.append(categoryTag);
      }
    }

    const actions = document.createElement("div");
    actions.className = "brain-actions";
    if (editingBrainDumpId !== entry.id) {
      const convertButton = document.createElement("button");
      convertButton.className = "brain-convert";
      convertButton.type = "button";
      convertButton.textContent = "Make task";
      convertButton.addEventListener("click", () => convertBrainDump(entry.id));

      const options = document.createElement("details");
      options.className = "brain-options";
      const summary = document.createElement("summary");
      summary.textContent = "⋯";
      summary.setAttribute("aria-label", `More options for ${entry.content}`);

      const menu = document.createElement("div");
      menu.className = "brain-menu";
      const editButton = document.createElement("button");
      editButton.type = "button";
      editButton.textContent = "Edit";
      editButton.addEventListener("click", () => {
        editingBrainDumpId = entry.id;
        renderBrainDump();
        const editInput = brainList.querySelector(".brain-edit-input");
        editInput.focus();
        editInput.select();
      });

      const categoryLabel = document.createElement("label");
      categoryLabel.className = "brain-category-control";
      categoryLabel.append(document.createTextNode("Category (optional)"));
      const categorySelect = document.createElement("select");
      categorySelect.className = "brain-category-select";
      categorySelect.setAttribute("aria-label", `Category for ${entry.content}`);
      const noCategory = document.createElement("option");
      noCategory.value = "";
      noCategory.textContent = "No category";
      categorySelect.append(noCategory);
      for (const category of BRAIN_CATEGORIES) {
        const option = document.createElement("option");
        option.value = category;
        option.textContent = category;
        categorySelect.append(option);
      }
      categorySelect.value = entry.category;
      categorySelect.addEventListener("change", () => {
        entry.category = categorySelect.value;
        saveBrainDumpEntries();
        renderBrainDump();
        const updatedItem = [...brainList.children].find((child) => child.dataset.id === entry.id);
        updatedItem.querySelector(".brain-options").open = true;
      });
      categoryLabel.append(categorySelect);

      const deleteButton = document.createElement("button");
      deleteButton.type = "button";
      deleteButton.textContent = "Delete";
      deleteButton.addEventListener("click", () => deleteBrainDumpEntry(entry.id));
      menu.append(editButton, categoryLabel, deleteButton);
      options.append(summary, menu);
      actions.append(convertButton, options);
    }

    item.append(checkbox, copy, actions);
    brainList.append(item);
  }
}

function saveBrainDumpEdit(id, content) {
  const updatedContent = content.trim();
  if (!updatedContent) {
    showToast("Add a little text before saving.");
    return;
  }
  brainDumpEntries = brainDumpEntries.map((entry) =>
    entry.id === id ? { ...entry, content: updatedContent } : entry
  );
  editingBrainDumpId = null;
  saveBrainDumpEntries();
  renderBrainDump();
}

function deleteBrainDumpEntry(id) {
  brainDumpEntries = brainDumpEntries.filter((entry) => entry.id !== id);
  saveBrainDumpEntries();
  renderBrainDump();
}

function convertBrainDump(id) {
  const entry = brainDumpEntries.find((item) => item.id === id);
  if (!entry) return;
  const now = new Date().toISOString();
  const task = {
    id: crypto.randomUUID(),
    title: entry.content,
    dueAt: null,
    completed: entry.completed,
    category: entry.category || "",
    priority: "normal",
    isRoutine: false,
    subtasks: [],
    estimatedDurationMs: null,
    elapsedDurationMs: 0,
    timerStartedAt: null,
    timerStatus: "idle",
    timerNotices: { halfway: false, fiveMinutes: false, expired: false },
    actualDurationMs: null,
    createdAt: now,
    completedAt: entry.completed ? now : null,
    lastRemindedAt: null,
  };
  tasks.unshift(task);
  if (!saveTasks()) {
    tasks.shift();
    return;
  }
  brainDumpEntries = brainDumpEntries.filter((item) => item.id !== id);
  editingBrainDumpId = null;
  saveBrainDumpEntries();
  render();
  renderBrainDump();
  if (task.completed) {
    document.dispatchEvent(new CustomEvent("notify:task-completed", {
      detail: {
        taskId: task.id,
        title: task.title,
        completedAt: task.completedAt,
        isRoutine: false,
      },
    }));
  }
  showToast("Added to today’s list.");
}

brainDumpForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const content = brainInput.value.trim();
  if (!content) {
    brainInput.focus();
    return;
  }
  const entry = {
    id: crypto.randomUUID(),
    content,
    completed: false,
    category: "",
    createdAt: new Date().toISOString(),
  };
  brainDumpEntries.unshift(entry);
  if (!saveBrainDumpEntries()) {
    brainDumpEntries.shift();
    return;
  }
  brainDumpForm.reset();
  renderBrainDump();
  document.dispatchEvent(new CustomEvent("notify:brain-dump-captured", {
    detail: { entryId: entry.id, createdAt: entry.createdAt },
  }));
  brainInput.focus();
});

function toggleTask(id) {
  const task = tasks.find((item) => item.id === id);
  if (!task) return;
  const wasCompleted = task.completed;
  if (!task.completed) {
    snapshotRunningTimer(task);
    task.timerStartedAt = null;
    if (task.timerStatus === "running") task.timerStatus = "paused";
    task.completed = true;
    task.completedAt = new Date().toISOString();
    task.actualDurationMs = task.elapsedDurationMs > 0 ? task.elapsedDurationMs : null;
  } else {
    task.completed = false;
    task.completedAt = null;
    task.actualDurationMs = null;
  }
  const saved = saveTasks();
  render();
  if (saved && !wasCompleted && task.completed) {
    document.dispatchEvent(new CustomEvent("notify:task-completed", {
      detail: {
        taskId: task.id,
        title: task.title,
        completedAt: task.completedAt,
        isRoutine: task.isRoutine === true,
      },
    }));
  }
}

function deleteTask(id) {
  tasks = tasks.filter((task) => task.id !== id);
  if (expandedTaskId === id) expandedTaskId = null;
  if (timerPanelTaskId === id) timerPanelTaskId = null;
  editingSubtaskId = null;
  highlightedSubtaskId = null;
  saveTasks();
  render();
}

function notifyForTask(task) {
  void showDesktopNotification("Psst! A little task is waiting.", {
    body: `Whenever you feel ready: ${task.title}`,
    tag: `task-${task.id}`,
    renotify: false,
    data: { url: "/#my-tasks" },
  });
}

async function enableReminders() {
  if (!("Notification" in window)) {
    showToast("This browser doesn’t support desktop notifications. Your list still works here.");
    return;
  }
  if (Notification.permission === "denied") {
    showToast("Notifications are blocked by your browser. You can allow them in this site’s settings.");
    return;
  }
  if (Notification.permission === "default") {
    const permission = await Notification.requestPermission();
    if (permission !== "granted") {
      showToast("No worries — reminders stay off until you allow notifications.");
      return;
    }
  }
  settings.remindersEnabled = true;
  saveSettings();
  render();
  showToast("Reminders are on. We’ll gently check in while this page is open.");
  checkReminders();
}

function checkReminders() {
  if (!settings.remindersEnabled ||
      Notification.permission !== "granted" ||
      window.BloomListMossReminders?.desktopNotificationsAllowed() === false) return;
  const now = Date.now();
  const intervalMs = settings.reminderMinutes * 60 * 1000;
  let changed = false;
  for (const task of tasks) {
    if (task.completed) continue;
    if (task.dueAt && new Date(task.dueAt).getTime() > now) continue;
    const lastReminded = task.lastRemindedAt ? new Date(task.lastRemindedAt).getTime() : 0;
    if (now - lastReminded < intervalMs) continue;
    notifyForTask(task);
    task.lastRemindedAt = new Date(now).toISOString();
    changed = true;
  }
  if (changed) saveTasks();
}

const taskFocusApps = new Set(["Instagram", "Netflix"]);
const taskFocusAppChips = document.querySelector("#task-focus-app-chips");
if (taskFocusAppChips) {
  const appOptions = window.BloomListFocus?.getDefaultApps?.() || [
    "Instagram", "Netflix", "YouTube", "Facebook", "TikTok", "Snapchat", "Reddit", "Mobile games",
  ];
  appOptions.forEach((appName) => {
    const chip = document.createElement("button");
    chip.type = "button";
    const selected = taskFocusApps.has(appName);
    chip.className = `focus-app-chip${selected ? " is-selected" : ""}`;
    chip.textContent = appName;
    chip.setAttribute("aria-pressed", String(selected));
    chip.addEventListener("click", () => {
      if (taskFocusApps.has(appName)) taskFocusApps.delete(appName);
      else taskFocusApps.add(appName);
      const active = taskFocusApps.has(appName);
      chip.classList.toggle("is-selected", active);
      chip.setAttribute("aria-pressed", String(active));
    });
    taskFocusAppChips.append(chip);
  });
}

async function syncTaskFocusConfig(task) {
  const auth = window.BloomListAuth;
  const user = auth?.getUser?.();
  if (!auth?.client || !user?.id || !task.focusConfig) return;
  try {
    await auth.client.from("focus_task_configs").upsert({
      user_id: user.id,
      task_id: task.id,
      estimated_completion_min: task.focusConfig.estimatedCompletionMin || null,
      focus_duration_min: task.focusConfig.focusDurationMin,
      break_duration_min: task.focusConfig.breakDurationMin,
      distracting_apps: task.focusConfig.distractingApps || [],
      deadline_at: task.dueAt || null,
    }, { onConflict: "user_id,task_id" });
  } catch {
    // Local task sync via bloomlist_user_state remains active.
  }
}

document.addEventListener("bloomlist:complete-task-request", (event) => {
  const taskId = event.detail?.taskId;
  if (!taskId) return;
  const target = tasks.find((entry) => entry.id === taskId);
  if (target && !target.completed) {
    target.completed = true;
    saveTasks();
    render();
    document.dispatchEvent(new CustomEvent("notify:task-completed", {
      detail: { taskId: target.id, title: target.title },
    }));
  }
});

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const title = titleInput.value.trim();
  if (!title) {
    titleInput.focus();
    return;
  }
  const startBreakdown = event.submitter?.value === "breakdown";
  const estInput = document.querySelector("#task-est-minutes");
  const focusMinInput = document.querySelector("#task-focus-minutes");
  const breakMinInput = document.querySelector("#task-break-minutes");
  const estMin = estInput && Number(estInput.value) > 0 ? Math.min(720, Math.round(Number(estInput.value))) : null;
  const focusDurationMin = focusMinInput ? Math.max(1, Math.min(180, Number(focusMinInput.value) || 25)) : 25;
  const breakDurationMin = breakMinInput ? Math.max(1, Math.min(180, Number(breakMinInput.value) || 5)) : 5;
  const focusConfig = {
    estimatedCompletionMin: estMin,
    focusDurationMin,
    breakDurationMin,
    distractingApps: [...taskFocusApps],
  };
  const task = {
    id: crypto.randomUUID(),
    title,
    dueAt: dueInput.value ? new Date(dueInput.value).toISOString() : null,
    category: categoryInput.value,
    priority: priorityInput.value || "normal",
    isRoutine: routineInput.checked,
    completed: false,
    subtasks: [],
    estimatedDurationMs: estMin ? estMin * MINUTE_MS : null,
    elapsedDurationMs: 0,
    timerStartedAt: null,
    timerStatus: "idle",
    timerNotices: { halfway: false, fiveMinutes: false, expired: false },
    actualDurationMs: null,
    focusConfig,
    createdAt: new Date().toISOString(),
    lastRemindedAt: null,
  };
  tasks.unshift(task);
  void syncTaskFocusConfig(task);
  if (startBreakdown) {
    activeFilter = "all";
    expandedTaskId = task.id;
    document.querySelectorAll(".filter").forEach((button) => {
      const isActive = button.dataset.filter === "all";
      button.classList.toggle("active", isActive);
      button.setAttribute("aria-pressed", String(isActive));
    });
  }
  saveTasks();
  form.reset();
  render();
  if (startBreakdown) {
    taskList.querySelector(".subtask-add-form input").focus();
  } else {
    titleInput.focus();
  }
});

document.querySelectorAll(".filter").forEach((button) => {
  button.addEventListener("click", () => {
    activeFilter = button.dataset.filter;
    document.querySelectorAll(".filter").forEach((filterButton) => {
      const isActive = filterButton === button;
      filterButton.classList.toggle("active", isActive);
      filterButton.setAttribute("aria-pressed", String(isActive));
    });
    render();
  });
});

document.querySelector("#clear-done").addEventListener("click", () => {
  tasks = tasks.filter((task) => !task.completed);
  if (!tasks.some((task) => task.id === expandedTaskId)) expandedTaskId = null;
  if (!tasks.some((task) => task.id === timerPanelTaskId)) timerPanelTaskId = null;
  editingSubtaskId = null;
  highlightedSubtaskId = null;
  saveTasks();
  render();
});

reminderToggle.addEventListener("click", () => {
  if (settings.remindersEnabled) {
    settings.remindersEnabled = false;
    saveSettings();
    render();
    showToast("Reminders are off. You can turn them back on any time.");
  } else {
    enableReminders();
  }
});

intervalSelect.value = String(settings.reminderMinutes);
intervalSelect.addEventListener("change", () => {
  settings.reminderMinutes = Number(intervalSelect.value);
  saveSettings();
  checkReminders();
});

document.addEventListener("notify:forest-ready", renderLevelHud);
document.addEventListener("notify:task-completed", renderLevelHud);
render();
renderBrainDump();
document.dispatchEvent(new CustomEvent("notify:tasks-ready", {
  detail: {
    completedTasks: tasks.filter((task) => task.completed).map((task) => ({
      taskId: task.id,
      title: task.title,
      completedAt: task.completedAt,
    })),
    tasks: tasks.map((task) => ({
      id: task.id,
      title: task.title,
      completed: task.completed,
      completedAt: task.completedAt,
      isRoutine: task.isRoutine,
      subtasks: task.subtasks,
    })),
    brainDumpEntries,
  },
}));
document.addEventListener("notify:toast", (event) => {
  if (typeof event.detail?.message === "string") showToast(event.detail.message);
});
tickTimers();
setInterval(checkReminders, 30_000);
setInterval(tickTimers, 1_000);
setInterval(renderDailyDashboard, 60_000);
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) tickTimers();
});
