(() => {
const FOCUS_STORAGE_KEY = "bloomlist.focus.v1";
const MINUTE_MS = 60_000;
const DEFAULT_FOCUS_DURATION = 25 * MINUTE_MS;
const DEFAULT_BREAK_DURATION = 5 * MINUTE_MS;

const focusControls = {
  duration: document.querySelector("#focus-duration"),
  customRow: document.querySelector("#focus-custom-row"),
  customMinutes: document.querySelector("#focus-custom-minutes"),
  customApply: document.querySelector("#focus-custom-apply"),
  countdown: document.querySelector("#focus-countdown"),
  progress: document.querySelector("#focus-progress"),
  progressFill: document.querySelector("#focus-progress-fill"),
  status: document.querySelector("#focus-status"),
  start: document.querySelector("#focus-start"),
  pause: document.querySelector("#focus-pause"),
  reset: document.querySelector("#focus-reset"),
  sessionCount: document.querySelector("#focus-session-count"),
  totalTime: document.querySelector("#focus-total-time"),
  bodyDouble: document.querySelector("#body-double-toggle"),
  bodyDoubleMessage: document.querySelector("#body-double-message"),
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
    bodyDoubling: false,
    sessions: [],
    distractions: [],
  };
}

function validDuration(value, fallback) {
  const duration = Number(value);
  return Number.isFinite(duration) && duration >= MINUTE_MS && duration <= 180 * MINUTE_MS
    ? Math.round(duration)
    : fallback;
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

    return {
      ...createFocusState(),
      mode,
      focusDurationMs,
      breakDurationMs,
      remainingMs: Math.max(0, Math.min(Number(saved.remainingMs) || maxDuration, maxDuration)),
      status: savedStatus === "running" && typeof saved.startedAt !== "number" ? "paused" : savedStatus,
      startedAt: typeof saved.startedAt === "number" ? saved.startedAt : null,
      elapsedMs: Math.max(0, Number(saved.elapsedMs) || 0),
      bodyDoubling: saved.bodyDoubling === true,
      sessions,
      distractions,
    };
  } catch (error) {
    console.error("Could not load focus room data.", error);
    return createFocusState();
  }
}

let focusState = loadFocusState();
let focusInterval = null;
let focusSaveError = false;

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

function renderFocus() {
  const remaining = currentRemaining();
  const duration = currentDuration();
  const elapsed = Math.max(0, duration - remaining);
  const percent = duration > 0 ? Math.min(100, Math.round((elapsed / duration) * 100)) : 0;
  focusControls.countdown.textContent = formatClock(remaining);
  focusControls.progress.setAttribute("aria-valuenow", String(percent));
  focusControls.progressFill.style.width = `${percent}%`;
  focusControls.start.textContent = focusState.status === "paused" ? "Resume focus" : "Start focus";
  focusControls.pause.disabled = focusState.status !== "running";
  focusControls.duration.disabled = focusState.status === "running";
  focusControls.customApply.disabled = focusState.status === "running";
  focusControls.bodyDouble.checked = focusState.bodyDoubling;
  focusControls.bodyDoubleMessage.hidden = !focusState.bodyDoubling;
  focusControls.sessionCount.textContent = String(focusState.sessions.length);
  const totalFocusMs = focusState.sessions.reduce((total, session) => total + session.durationMs, 0);
  focusControls.totalTime.textContent = formatDuration(totalFocusMs);
  if (focusState.status === "running") {
    focusControls.status.textContent = focusState.mode === "focus"
      ? "You’re here. One moment at a time."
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
    focusControls.customMinutes.value = String(durationMinutes);
  }
}

function completeFocusTimer() {
  if (focusState.status !== "running") return;
  const mode = focusState.mode;
  const actualDurationMs = Math.min(
    currentDuration(),
    focusState.elapsedMs + Math.max(0, Date.now() - (focusState.startedAt || Date.now())),
  );
  focusState.remainingMs = 0;
  focusState.startedAt = null;
  focusState.elapsedMs = actualDurationMs;
  focusState.status = "complete";

  let completedSession = null;
  if (mode === "focus" && actualDurationMs > 0) {
    completedSession = {
      id: crypto.randomUUID(),
      durationMs: actualDurationMs,
      plannedDurationMs: focusState.focusDurationMs,
      completedAt: new Date().toISOString(),
    };
    focusState.sessions.push(completedSession);
  }

  if (saveFocusState()) {
    if (completedSession) {
      document.dispatchEvent(new CustomEvent("notify:focus-session-completed", {
        detail: { session: completedSession },
      }));
    }
    focusControls.status.textContent = mode === "focus"
      ? "Focus time complete. You showed up for yourself."
      : "Your break is complete. Return whenever you’re ready.";
    focusControls.status.classList.add("is-complete");
  }
  renderFocus();
}

function tickFocusTimer() {
  if (focusState.status !== "running") return;
  if (currentRemaining() <= 0) {
    completeFocusTimer();
  } else {
    renderFocus();
  }
}

function startFocusTimer() {
  if (focusState.status === "running") return;
  if (focusState.status === "complete") resetFocusTimer();

  if (focusState.status === "paused") {
    focusState.startedAt = Date.now();
  } else {
    focusState.remainingMs = currentDuration();
    focusState.startedAt = Date.now();
    focusState.elapsedMs = 0;
  }
  focusState.status = "running";
  if (!saveFocusState()) {
    focusState.status = "paused";
    focusState.startedAt = null;
    renderFocus();
    return;
  }
  focusInterval = window.setInterval(tickFocusTimer, 250);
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
  if (saveFocusState()) renderFocus();
}

function resetFocusTimer() {
  window.clearInterval(focusInterval);
  focusInterval = null;
  focusState.remainingMs = currentDuration();
  focusState.startedAt = null;
  focusState.elapsedMs = 0;
  focusState.status = "idle";
  saveFocusState();
  renderFocus();
}

document.querySelectorAll("[data-focus-mode]").forEach((button) => {
  button.addEventListener("click", () => {
    if (focusState.status === "running") return;
    focusState.mode = button.dataset.focusMode === "break" ? "break" : "focus";
    focusState.status = "idle";
    focusState.elapsedMs = 0;
    focusState.remainingMs = currentDuration();
    document.querySelectorAll("[data-focus-mode]").forEach((modeButton) => {
      const active = modeButton === button;
      modeButton.classList.toggle("is-active", active);
      modeButton.setAttribute("aria-pressed", String(active));
    });
    syncDurationSelect();
    saveFocusState();
    renderFocus();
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
  saveFocusState();
  renderFocus();
});

focusControls.customApply.addEventListener("click", () => {
  const minutes = Number(focusControls.customMinutes.value);
  if (!Number.isInteger(minutes) || minutes < 1 || minutes > 180) {
    setFocusStatus("Choose a session between 1 and 180 minutes.");
    focusControls.customMinutes.focus();
    return;
  }
  const duration = minutes * MINUTE_MS;
  if (focusState.mode === "focus") focusState.focusDurationMs = duration;
  else focusState.breakDurationMs = duration;
  focusState.remainingMs = duration;
  focusState.status = "idle";
  focusState.elapsedMs = 0;
  syncDurationSelect();
  saveFocusState();
  renderFocus();
});

focusControls.start.addEventListener("click", startFocusTimer);
focusControls.pause.addEventListener("click", pauseFocusTimer);
focusControls.reset.addEventListener("click", resetFocusTimer);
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

function startFromSavedTime() {
  const remaining = currentRemaining();
  if (focusState.status === "running" && remaining <= 0) {
    completeFocusTimer();
    return;
  }
  syncDurationSelect();
  document.querySelectorAll("[data-focus-mode]").forEach((button) => {
    const active = button.dataset.focusMode === focusState.mode;
    button.classList.toggle("is-active", active);
    button.setAttribute("aria-pressed", String(active));
  });
  renderFocus();
  renderDistractions();
  if (focusState.status === "running") focusInterval = window.setInterval(tickFocusTimer, 250);
}

startFromSavedTime();
document.dispatchEvent(new CustomEvent("notify:focus-sessions-ready", {
  detail: { sessions: focusState.sessions },
}));
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) tickFocusTimer();
});
})();
