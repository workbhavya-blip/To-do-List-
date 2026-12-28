(() => {
  const auth = window.BloomListAuth;
  const OUTBOX_KEY = "bloomlist.growth-outbox.v1";
  const $ = (selector) => document.querySelector(selector);
  const syncErrors = new Set();
  const selectedDateHeading = $("#growth-journal-date");
  const activityList = $("#growth-activity-list");
  const journalForm = $("#growth-journal-form");
  const manualActivityForm = $("#growth-manual-activity-form");
  const goalForm = $("#yearly-goal-form");
  const goalList = $("#yearly-goal-list");
  const goalDetail = $("#goal-detail-panel");
  const reminderNotice = $("#growth-reminder-notice");
  const goalYearInput = $("#yearly-goals-year");
  let selectedDate = localDateKey(new Date());
  let activities = [];
  let reminders = [];
  let goals = [];
  let milestones = [];
  let selectedGoalId = "";
  let editingGoalId = "";
  let selectedGoalProgress = [];
  let outbox = readOutbox();
  let flushingOutbox = false;
  let journalRequest = 0;
  let goalRequest = 0;
  let lastReminderNotice = "";
  let lastReminderDateKey = "";

  if (!auth?.client || !auth.getUser()) {
    throw new Error("The growth journal requires an authenticated BloomList account.");
  }

  function localDateKey(date) {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
  }

  function formatDate(key) {
    const [year, month, day] = key.split("-").map(Number);
    return new Intl.DateTimeFormat(undefined, { dateStyle: "full" }).format(new Date(year, month - 1, day, 12));
  }

  function localDateTimeValue(date = new Date(Date.now() + 60 * 60 * 1000)) {
    const offset = date.getTimezoneOffset() * 60_000;
    return new Date(date.getTime() - offset).toISOString().slice(0, 16);
  }

  function setStatus(element, message, isError = false) {
    element.textContent = message;
    element.classList.toggle("is-error", isError);
  }

  function renderGlobalSyncStatus() {
    const element = $("#growth-sync-status");
    element.hidden = syncErrors.size === 0;
    element.textContent = syncErrors.size
      ? "Your journal or reminders couldn’t sync just now. Existing tasks are unaffected; check your connection and database setup."
      : "";
  }

  function clearError(message) {
    syncErrors.delete(message);
    renderGlobalSyncStatus();
  }

  function showError(element, message, error) {
    console.error(message, error);
    syncErrors.add(message);
    renderGlobalSyncStatus();
    setStatus(element, `${message} Please check your connection and try again.`, true);
  }

  function readOutbox() {
    try {
      const saved = JSON.parse(localStorage.getItem(OUTBOX_KEY) || "[]");
      return Array.isArray(saved) ? saved.filter((entry) => entry && typeof entry.source_key === "string") : [];
    } catch (error) {
      console.error("Could not read the growth activity outbox.", error);
      syncErrors.add("Your saved activity could not be read.");
      renderGlobalSyncStatus();
      return [];
    }
  }

  function saveOutbox() {
    try {
      localStorage.setItem(OUTBOX_KEY, JSON.stringify(outbox));
      clearError("Pending activity could not be saved.");
      return true;
    } catch (error) {
      console.error("Could not save pending growth activity.", error);
      syncErrors.add("Pending activity could not be saved.");
      renderGlobalSyncStatus();
      setStatus($("#growth-journal-status"), "This activity could not be saved on this device. Check your browser storage settings.", true);
      return false;
    }
  }

  function addActivity(type, sourceKey, title, occurredAt, payload = {}) {
    if (typeof sourceKey !== "string" || !sourceKey || !title || !occurredAt) return;
    if (outbox.some((entry) => entry.source_key === sourceKey)) return;
    const date = new Date(occurredAt);
    if (!Number.isFinite(date.getTime())) return;
    outbox.push({
      source_key: sourceKey,
      activity_type: type,
      local_date: localDateKey(date),
      occurred_at: date.toISOString(),
      title: String(title).slice(0, 240),
      payload,
    });
    if (saveOutbox()) void flushOutbox();
  }

  async function flushOutbox() {
    if (flushingOutbox || outbox.length === 0) return;
    flushingOutbox = true;
    try {
      while (outbox.length) {
        const entry = outbox[0];
        const { error } = await auth.client.rpc("record_own_daily_activity", {
          p_source_key: entry.source_key,
          p_activity_type: entry.activity_type,
          p_local_date: entry.local_date,
          p_occurred_at: entry.occurred_at,
          p_title: entry.title,
          p_payload: entry.payload,
        });
        if (error) throw error;
        outbox.shift();
        if (!saveOutbox()) break;
        if (selectedDate === entry.local_date) void loadJournal(selectedDate);
      }
      if (!outbox.length) {
        const status = $("#growth-journal-status");
        if (status.classList.contains("is-error")) setStatus(status, "Your saved activity is up to date.");
        clearError("Some activity is waiting to sync.");
      }
    } catch (error) {
      showError($("#growth-journal-status"), "Some activity is waiting to sync.", error);
    } finally {
      flushingOutbox = false;
    }
  }

  function seedTaskHistory(event) {
    const tasks = Array.isArray(event.detail?.tasks) ? event.detail.tasks : [];
    for (const task of tasks) {
      if (!task || !task.completed || !task.id || !task.completedAt) continue;
      addTaskAndXp(task.id, task.title || "Completed task", task.completedAt, task.isRoutine === true);
      for (const subtask of task.subtasks || []) {
        if (subtask?.completed && subtask.id) {
          const completedAt = subtask.completedAt || task.completedAt;
          addSubtaskHistory(task, subtask, completedAt);
        }
      }
      for (const entry of Array.isArray(event.detail?.brainDumpEntries) ? event.detail.brainDumpEntries : []) {
        if (!entry?.id || !entry.createdAt) continue;
        addActivity("brain_dump_captured", `brain-dump:${entry.id}`, "Thought saved to Brain Dump", entry.createdAt, {
          entry_id: entry.id,
        });
      }
    }
  }

  function addTaskAndXp(taskId, title, completedAt, isRoutine = false) {
    const payload = { task_id: taskId, is_routine: isRoutine };
    addActivity("task_completed", `task:${taskId}:${completedAt}`, title, completedAt, payload);
    addActivity("xp_earned", `task-xp:${taskId}:${completedAt}`, "Experience earned", completedAt, {
      task_id: taskId,
      amount: 20,
    });
  }

  function addSubtaskHistory(task, subtask, completedAt) {
    addActivity(
      "subtask_completed",
      `subtask:${subtask.id}:${completedAt}`,
      subtask.title || "Completed small step",
      completedAt,
      { task_id: task.id, task_title: task.title || "" },
    );
  }

  function handleTaskCompleted(event) {
    const detail = event.detail || {};
    if (typeof detail.taskId !== "string") return;
    addTaskAndXp(
      detail.taskId,
      typeof detail.title === "string" ? detail.title : "Completed task",
      typeof detail.completedAt === "string" ? detail.completedAt : new Date().toISOString(),
      detail.isRoutine === true,
    );
  }

  function handleSubtaskCompleted(event) {
    const detail = event.detail || {};
    if (typeof detail.subtaskId !== "string") return;
    addSubtaskHistory(
      { id: detail.taskId, title: detail.taskTitle || "" },
      { id: detail.subtaskId, title: detail.subtaskTitle || "Completed small step" },
      typeof detail.completedAt === "string" ? detail.completedAt : new Date().toISOString(),
    );
  }

  function handleFocusSessions(event) {
    for (const session of Array.isArray(event.detail?.sessions) ? event.detail.sessions : []) {
      if (!session?.id || !session.completedAt) continue;
      addActivity("focus_session", `focus:${session.id}`, "Focus session", session.completedAt, {
        duration_ms: Math.max(0, Number(session.durationMs) || 0),
        planned_duration_ms: Math.max(0, Number(session.plannedDurationMs) || 0),
      });
    }
  }

  function handleFocusSession(event) {
    const session = event.detail?.session;
    if (!session?.id) return;
    const completedAt = session.completedAt || new Date().toISOString();
    addActivity("focus_session", `focus:${session.id}`, "Focus session", completedAt, {
      duration_ms: Math.max(0, Number(session.durationMs) || 0),
      planned_duration_ms: Math.max(0, Number(session.plannedDurationMs) || 0),
    });
  }

  function handleForestActivity(event) {
    for (const collection of event.detail?.fruitCollections || []) {
      if (!collection?.treeId || !collection.collectedAt) continue;
      addActivity("fruit_collected", `fruit:${collection.treeId}:${collection.collectedAt}`, "Fruit collected", collection.collectedAt, {
        tree_id: collection.treeId,
        amount: 1,
      });
    }
  }

  function handleAchievement(event) {
    const achievement = event.detail;
    if (!achievement?.id) return;
    const unlockedAt = achievement.unlockedAt || new Date().toISOString();
    addActivity(
      "achievement_unlocked",
      `achievement:${achievement.id}:${unlockedAt}`,
      achievement.title || "Achievement unlocked",
      unlockedAt,
      { achievement_id: achievement.id },
    );
  }

  function handleGoalMilestone(event) {
    const detail = event.detail || {};
    if (!detail.milestoneId || !detail.completedAt) return;
    addActivity(
      "goal_milestone_completed",
      `goal-milestone:${detail.milestoneId}:${detail.completedAt}`,
      detail.title || "Goal milestone completed",
      detail.completedAt,
      { goal_id: detail.goalId || "", goal_title: detail.goalTitle || "" },
    );
  }

  function handleGoalCompleted(event) {
    const detail = event.detail || {};
    if (!detail.goalId || !detail.completedAt) return;
    addActivity(
      "yearly_goal_completed",
      `yearly-goal:${detail.goalId}:${detail.completedAt}`,
      detail.title || "Yearly goal completed",
      detail.completedAt,
      {},
    );
  }

  function seedAchievementHistory() {
    const unlocked = window.BloomListAchievements?.getUnlockedSnapshot?.() || [];
    unlocked.forEach((achievement) => handleAchievement({ detail: achievement }));
  }

  function createActivityElement(activity) {
    const item = document.createElement("li");
    item.className = "growth-activity-item";
    item.dataset.activityType = activity.activity_type;
    const mark = document.createElement("span");
    mark.className = "growth-activity-mark";
    mark.setAttribute("aria-hidden", "true");
    const iconId = activity.activity_type === "focus_session" ? "clock"
      : activity.activity_type === "fruit_collected" ? "berry"
        : activity.activity_type === "achievement_unlocked" ? "trophy"
          : activity.activity_type === "task_completed" || activity.activity_type === "subtask_completed" ? "checklist" : "sparkle";
    const icon = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    icon.classList.add("pixel-icon");
    icon.setAttribute("aria-hidden", "true");
    const use = document.createElementNS("http://www.w3.org/2000/svg", "use");
    use.setAttribute("href", `pixel-art-icons.svg#${iconId}`);
    icon.append(use);
    mark.append(icon);
    const content = document.createElement("div");
    content.className = "growth-activity-copy";
    const title = document.createElement("strong");
    title.textContent = activity.title;
    const detail = document.createElement("span");
    const time = new Date(activity.occurred_at);
    const duration = Number(activity.payload?.duration_ms) || 0;
    detail.textContent = activity.activity_type === "focus_session"
      ? `${time.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })} · ${formatDuration(duration)}`
      : `${time.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })} · ${activityLabel(activity)}`;
    content.append(title, detail);
    item.append(mark, content);
    if (activity.activity_type === "manual") {
      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "growth-text-button";
      remove.dataset.deleteActivity = activity.id;
      remove.textContent = "Remove";
      remove.setAttribute("aria-label", `Remove ${activity.title}`);
      item.append(remove);
    }
    return item;
  }

  function activityLabel(activity) {
    const type = activity.activity_type;
    if (type === "xp_earned") return `${Number(activity.payload?.amount) || 0} XP`;
    return ({
      task_completed: "Task completed",
      subtask_completed: "Small step completed",
      fruit_collected: "Fruit gathered",
      achievement_unlocked: "Achievement unlocked",
      brain_dump_captured: "Thought captured",
      goal_milestone_completed: "Goal milestone completed",
      yearly_goal_completed: "Yearly goal completed",
      manual: "Personal activity",
    })[type] || "Saved activity";
  }

  function formatDuration(milliseconds) {
    const minutes = Math.round(milliseconds / 60_000);
    if (minutes < 60) return `${minutes} min`;
    const hours = Math.floor(minutes / 60);
    const remainder = minutes % 60;
    return remainder ? `${hours} hr ${remainder} min` : `${hours} hr`;
  }

  function renderDailySummary() {
    const tasks = activities.filter((activity) => activity.activity_type === "task_completed").length;
    const sessions = activities.filter((activity) => activity.activity_type === "focus_session");
    const focusMilliseconds = sessions.reduce((sum, session) => sum + (Number(session.payload?.duration_ms) || 0), 0);
    const xp = activities.filter((activity) => activity.activity_type === "xp_earned")
      .reduce((sum, activity) => sum + (Number(activity.payload?.amount) || 0), 0);
    const fruit = activities.filter((activity) => activity.activity_type === "fruit_collected")
      .reduce((sum, activity) => sum + (Number(activity.payload?.amount) || 1), 0);
    const entries = [
      ["Tasks", tasks],
      ["Focus sessions", sessions.length],
      ["Focus time", formatDuration(focusMilliseconds)],
      ["XP earned", xp],
      ["Fruits collected", fruit],
    ];
    const summary = $("#growth-daily-summary");
    summary.replaceChildren();
    for (const [label, value] of entries) {
      const card = document.createElement("article");
      card.className = "growth-summary-stat";
      const name = document.createElement("span");
      name.textContent = label;
      const count = document.createElement("strong");
      count.textContent = String(value);
      card.append(name, count);
      summary.append(card);
    }
    $("#growth-activity-empty").hidden = activities.length > 0;
    activityList.replaceChildren(...activities.map(createActivityElement));
  }

  function setJournalFields(journal) {
    for (const field of ["reflection", "learned", "went_well", "improve"]) {
      $(`#growth-${field.replace("_", "-")}`).value = journal?.[field] || "";
    }
  }

  async function loadJournal(dateKey) {
    selectedDate = dateKey;
    selectedDateHeading.textContent = formatDate(dateKey);
    journalForm.querySelector('button[type="submit"]').disabled = false;
    manualActivityForm.querySelector('button[type="submit"]').disabled = false;
    const request = ++journalRequest;
    try {
      const [journalResult, activityResult] = await Promise.all([
        auth.client.from("daily_journals")
          .select("id,journal_date,reflection,learned,went_well,improve")
          .eq("journal_date", dateKey)
          .maybeSingle(),
        auth.client.from("daily_activity")
          .select("id,source_key,activity_type,occurred_at,title,payload")
          .eq("local_date", dateKey)
          .order("occurred_at", { ascending: true }),
      ]);
      if (journalResult.error) throw journalResult.error;
      if (activityResult.error) throw activityResult.error;
      if (request !== journalRequest) return;
      activities = activityResult.data || [];
      setJournalFields(journalResult.data);
      renderDailySummary();
      renderReminders();
      clearError("This journal page could not load.");
      setStatus($("#growth-journal-status"), "");
    } catch (error) {
      if (request === journalRequest) showError($("#growth-journal-status"), "This journal page could not load.", error);
    }
  }

  function formatReminderDate(isoDate) {
    return new Date(isoDate).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
  }

  function reminderTime(reminder) {
    return reminder.snoozed_until || reminder.reminder_at;
  }

  function createReminderElement(reminder) {
    const item = document.createElement("article");
    const when = new Date(reminderTime(reminder));
    const overdue = when.getTime() < Date.now();
    item.className = `growth-reminder-card${overdue ? " is-waiting" : ""}`;
    const copy = document.createElement("div");
    copy.className = "growth-reminder-copy";
    const title = document.createElement("strong");
    title.textContent = reminder.title;
    const time = document.createElement("span");
    time.textContent = overdue ? `Waiting for you · ${formatReminderDate(reminderTime(reminder))}` : formatReminderDate(reminderTime(reminder));
    const kind = document.createElement("small");
    kind.textContent = reminder.repeat_mode === "none"
      ? reminder.kind
      : `Repeats ${reminder.repeat_mode === "custom" ? `every ${reminder.custom_interval_days} days` : reminder.repeat_mode}`;
    copy.append(title, time, kind);
    const actions = document.createElement("div");
    actions.className = "growth-reminder-actions";
    const snooze = document.createElement("button");
    snooze.type = "button";
    snooze.className = "growth-text-button";
    snooze.dataset.snoozeReminder = reminder.id;
    snooze.textContent = "Snooze 10 min";
    const complete = document.createElement("button");
    complete.type = "button";
    complete.className = "growth-text-button";
    complete.dataset.completeReminder = reminder.id;
    complete.textContent = "Done";
    const reschedule = document.createElement("form");
    reschedule.className = "growth-reminder-reschedule";
    reschedule.dataset.rescheduleReminder = reminder.id;
    const input = document.createElement("input");
    input.type = "datetime-local";
    input.value = localDateTimeValue(new Date(Math.max(Date.now() + 60_000, when.getTime())));
    input.setAttribute("aria-label", `Reschedule ${reminder.title}`);
    const save = document.createElement("button");
    save.type = "submit";
    save.className = "growth-text-button";
    save.textContent = "Reschedule";
    reschedule.append(input, save);
    actions.append(snooze, complete);
    item.append(copy, actions, reschedule);
    return item;
  }

  function renderReminderList(container, list, empty, limit = 8) {
    if (!container) return;
    const selected = list.slice(0, limit);
    container.replaceChildren(...selected.map(createReminderElement));
    if (empty) empty.hidden = selected.length > 0;
  }

  function renderReminders() {
    const active = reminders.filter((reminder) => !reminder.completed_at)
      .sort((a, b) => Date.parse(reminderTime(a)) - Date.parse(reminderTime(b)));
    const reminderDates = [...new Set(active.map((reminder) => localDateKey(new Date(reminderTime(reminder)))))].sort();
    const reminderDateKey = reminderDates.join(",");
    if (reminderDateKey !== lastReminderDateKey) {
      lastReminderDateKey = reminderDateKey;
      window.BloomListCalendarReminderDates = reminderDates;
      document.dispatchEvent(new Event("bloomlist:calendar-reminders-updated"));
    }
    renderReminderList($("#today-reminder-list"), active, $("#today-reminders-empty"), 5);
    renderReminderList($("#yearly-goals-reminders-list"), active, $("#yearly-goals-reminders-empty"), 30);
    const calendarForDay = active.filter((reminder) => localDateKey(new Date(reminderTime(reminder))) === selectedDate);
    renderReminderList($("#growth-calendar-reminder-list"), calendarForDay, $("#growth-calendar-reminders-empty"), 20);
    const goalReminders = active.filter((reminder) => reminder.goal_id === selectedGoalId);
    renderReminderList($("#goal-reminder-list"), goalReminders, $("#goal-reminders-empty"), 20);
  }

  async function loadReminders() {
    const { data, error } = await auth.client.from("goal_reminders")
      .select("id,user_id,goal_id,milestone_id,kind,title,reminder_at,repeat_mode,custom_interval_days,snoozed_until,last_notified_at,last_completed_at,completed_at")
      .order("reminder_at", { ascending: true });
    if (error) {
      showError($("#yearly-goals-status"), "Goal reminders could not load.", error);
      return;
    }
    clearError("Goal reminders could not load.");
    reminders = data || [];
    renderReminders();
    checkDueReminders();
  }

  function checkDueReminders() {
    if (document.hidden) return;
    const due = reminders.find((reminder) => {
      const scheduled = Date.parse(reminderTime(reminder));
      return !reminder.completed_at && scheduled <= Date.now() &&
        (!reminder.last_notified_at || Date.parse(reminder.last_notified_at) < scheduled);
    });
    if (!due || due.id === lastReminderNotice) return;
    lastReminderNotice = due.id;
    reminderNotice.hidden = false;
    reminderNotice.textContent = `A gentle nudge is ready when you are: ${due.title}. You can snooze or reschedule it any time.`;
    const now = new Date().toISOString();
    due.last_notified_at = now;
    void auth.client.from("goal_reminders").update({ last_notified_at: now }).eq("id", due.id)
    .then(({ error }) => {
      if (error) showError($("#yearly-goals-status"), "Reminder notice state could not be saved.", error);
      else clearError("Reminder notice state could not be saved.");
    });
  }

  async function mutateReminder(reminderId, updates) {
    const { data, error } = await auth.client.from("goal_reminders").update(updates)
      .eq("id", reminderId).select().single();
    if (error) {
      showError($("#yearly-goals-status"), "That reminder could not be updated.", error);
      return null;
    }
    clearError("That reminder could not be updated.");
    reminders = reminders.map((reminder) => reminder.id === reminderId ? data : reminder);
    lastReminderNotice = "";
    renderReminders();
    return data;
  }

  async function handleReminderAction(event) {
    const completeButton = event.target.closest("[data-complete-reminder]");
    const snoozeButton = event.target.closest("[data-snooze-reminder]");
    if (snoozeButton) {
      const id = snoozeButton.dataset.snoozeReminder;
      await mutateReminder(id, { snoozed_until: new Date(Date.now() + 10 * 60_000).toISOString(), last_notified_at: null });
      return;
    }
    if (!completeButton) return;
    const reminder = reminders.find((item) => item.id === completeButton.dataset.completeReminder);
    if (!reminder) return;
    if (reminder.repeat_mode === "none") {
      await mutateReminder(reminder.id, { completed_at: new Date().toISOString(), last_completed_at: new Date().toISOString() });
      return;
    }
    const days = reminder.repeat_mode === "daily" ? 1
      : reminder.repeat_mode === "weekly" ? 7 : Number(reminder.custom_interval_days);
    const next = new Date(Math.max(Date.parse(reminder.reminder_at), Date.now()));
    next.setDate(next.getDate() + days);
    await mutateReminder(reminder.id, {
      reminder_at: next.toISOString(),
      snoozed_until: null,
      last_notified_at: null,
      last_completed_at: new Date().toISOString(),
    });
  }

  async function handleReminderReschedule(event) {
    event.preventDefault();
    const form = event.target.closest("[data-reschedule-reminder]");
    if (!form) return;
    const input = form.querySelector('input[type="datetime-local"]');
    const date = new Date(input.value);
    if (!input.value || !Number.isFinite(date.getTime())) {
      input.setCustomValidity("Choose a date and time.");
      input.reportValidity();
      return;
    }
    input.setCustomValidity("");
    await mutateReminder(form.dataset.rescheduleReminder, {
      reminder_at: date.toISOString(),
      snoozed_until: null,
      last_notified_at: null,
    });
  }

  function resetGoalForm() {
    editingGoalId = "";
    goalForm.reset();
    $("#yearly-goal-form-title").textContent = "Plant a new goal";
    $("#yearly-goal-submit").textContent = "Save goal";
    $("#yearly-goal-cancel-edit").hidden = true;
    $("#yearly-goal-progress-value").textContent = "0%";
  }

  function goalSort(a, b) {
    const priority = { high: 0, normal: 1, low: 2 };
    return priority[a.priority] - priority[b.priority] || a.title.localeCompare(b.title);
  }

  function createGoalCard(goal) {
    const article = document.createElement("article");
    article.className = `yearly-goal-card priority-${goal.priority}`;
    const header = document.createElement("header");
    const title = document.createElement("h3");
    title.textContent = goal.title;
    const status = document.createElement("span");
    status.className = `goal-status is-${goal.status}`;
    status.textContent = goal.status;
    header.append(title, status);
    const meta = document.createElement("p");
    meta.className = "growth-muted";
    meta.textContent = `${goal.category} · ${goal.priority} priority${goal.target_date ? ` · target ${new Date(`${goal.target_date}T12:00:00`).toLocaleDateString()}` : ""}`;
    const progressTrack = document.createElement("div");
    progressTrack.className = "goal-progress-track";
    progressTrack.setAttribute("role", "progressbar");
    progressTrack.setAttribute("aria-label", `${goal.title} progress`);
    progressTrack.setAttribute("aria-valuemin", "0");
    progressTrack.setAttribute("aria-valuemax", "100");
    progressTrack.setAttribute("aria-valuenow", String(goal.progress));
    const fill = document.createElement("span");
    fill.style.width = `${goal.progress}%`;
    progressTrack.append(fill);
    const percent = document.createElement("span");
    percent.className = "goal-progress-label";
    percent.textContent = `${goal.progress}%`;
    const actions = document.createElement("div");
    actions.className = "yearly-goal-actions";
    const details = makeButton("Details", "openGoal", goal.id);
    const edit = makeButton("Edit", "editGoal", goal.id);
    const state = goal.status === "archived" ? makeButton("Restore", "restoreGoal", goal.id)
      : goal.status === "completed" ? makeButton("Reopen", "reopenGoal", goal.id)
        : makeButton("Complete", "completeGoal", goal.id);
    const archive = makeButton("Archive", "archiveGoal", goal.id);
    const remove = makeButton("Delete", "deleteGoal", goal.id, "growth-text-button is-danger");
    actions.append(details, edit, state);
    if (goal.status !== "archived") actions.append(archive);
    actions.append(remove);
    article.append(header, meta, progressTrack, percent, actions);
    return article;
  }

  function makeButton(text, action, id, className = "growth-text-button") {
    const button = document.createElement("button");
    button.type = "button";
    button.className = className;
    button.dataset[action] = id;
    button.textContent = text;
    return button;
  }

  function renderGoals() {
    const filter = $("#yearly-goals-filter").value;
    const shown = goals.filter((goal) => filter === "all" || goal.status === filter).sort(goalSort);
    $("#yearly-goals-empty").hidden = shown.length > 0;
    goalList.replaceChildren(...shown.map(createGoalCard));
    $("#yearly-goals-list-title").textContent = `Quests for ${goalYearInput.value}`;
  }

  async function loadGoals() {
    const year = Number(goalYearInput.value);
    if (!Number.isInteger(year) || year < 1900 || year > 9999) {
      setStatus($("#yearly-goals-status"), "Choose a year between 1900 and 9999.", true);
      return;
    }
    const request = ++goalRequest;
    try {
      let query = auth.client.from("yearly_goals")
        .select("id,user_id,target_year,title,description,category,priority,target_date,progress,status,completed_at,archived_at,created_at,updated_at")
        .eq("target_year", year)
        .order("created_at", { ascending: false });
      const filter = $("#yearly-goals-filter").value;
      if (filter !== "all") query = query.eq("status", filter);
      const { data, error } = await query;
      if (error) throw error;
      if (request !== goalRequest) return;
      goals = data || [];
      renderGoals();
      if (selectedGoalId && !goals.some((goal) => goal.id === selectedGoalId)) closeGoalDetails();
      clearError("Your yearly goals could not load.");
      setStatus($("#yearly-goals-status"), "");
    } catch (error) {
      if (request === goalRequest) showError($("#yearly-goals-status"), "Your yearly goals could not load.", error);
    }
  }

  function editGoal(goal) {
    editingGoalId = goal.id;
    goalForm.elements.title.value = goal.title;
    goalForm.elements.description.value = goal.description;
    $("#yearly-goal-category").value = goal.category;
    $("#yearly-goal-priority").value = goal.priority;
    $("#yearly-goal-target-date").value = goal.target_date || "";
    $("#yearly-goal-progress").value = String(goal.progress);
    $("#yearly-goal-progress-value").textContent = `${goal.progress}%`;
    $("#yearly-goal-form-title").textContent = "Tend this goal";
    $("#yearly-goal-submit").textContent = "Save changes";
    $("#yearly-goal-cancel-edit").hidden = false;
    goalForm.scrollIntoView({ behavior: auth.shouldReduceMotion() ? "auto" : "smooth", block: "center" });
  }

  async function saveGoal(event) {
    event.preventDefault();
    const user = auth.getUser();
    const wasEditing = Boolean(editingGoalId);
    const progress = Number($("#yearly-goal-progress").value);
    const record = {
      user_id: user.id,
      target_year: Number(goalYearInput.value),
      title: goalForm.elements.title.value.trim(),
      description: goalForm.elements.description.value.trim(),
      category: $("#yearly-goal-category").value,
      priority: $("#yearly-goal-priority").value,
      target_date: $("#yearly-goal-target-date").value || null,
      progress,
    };
    if (!record.title) return;
    try {
      const result = editingGoalId
        ? await auth.client.from("yearly_goals").update(record).eq("id", editingGoalId).select().single()
        : await auth.client.from("yearly_goals").insert(record).select().single();
      if (result.error) throw result.error;
      resetGoalForm();
      clearError("This goal could not be saved.");
      setStatus($("#yearly-goals-status"), wasEditing ? "Your goal is saved." : "Your new quest is planted.");
      await loadGoals();
      if (selectedGoalId) await openGoalDetails(selectedGoalId);
    } catch (error) {
      showError($("#yearly-goals-status"), "This goal could not be saved.", error);
    }
  }

  async function changeGoalStatus(goal, status) {
    const updates = {
      status,
      completed_at: status === "completed" ? new Date().toISOString() : null,
      archived_at: status === "archived" ? new Date().toISOString() : null,
      ...(status === "completed" ? { progress: 100 } : {}),
    };
    const { error } = await auth.client.from("yearly_goals").update(updates).eq("id", goal.id);
    if (error) {
      showError($("#yearly-goals-status"), "That goal status could not be changed.", error);
      return;
    }
    clearError("That goal status could not be changed.");
    if (status === "completed") {
      document.dispatchEvent(new CustomEvent("notify:goal-completed", {
        detail: { title: goal.title, goalId: goal.id, completedAt: new Date().toISOString() },
      }));
    }
    await loadGoals();
    if (selectedGoalId === goal.id) await openGoalDetails(goal.id);
  }

  async function deleteGoal(goal) {
    if (!window.confirm(`Delete “${goal.title}” and its milestones and reminders? This can’t be undone.`)) return;
    const { error } = await auth.client.from("yearly_goals").delete().eq("id", goal.id);
    if (error) {
      showError($("#yearly-goals-status"), "That goal could not be deleted.", error);
      return;
    }
    clearError("That goal could not be deleted.");
    if (selectedGoalId === goal.id) closeGoalDetails();
    await loadGoals();
  }

  async function handleGoalAction(event) {
    const button = event.target.closest("[data-open-goal],[data-edit-goal],[data-complete-goal],[data-reopen-goal],[data-archive-goal],[data-restore-goal],[data-delete-goal]");
    if (!button) return;
    const goalId = button.dataset.openGoal || button.dataset.editGoal || button.dataset.completeGoal ||
      button.dataset.reopenGoal || button.dataset.archiveGoal || button.dataset.restoreGoal || button.dataset.deleteGoal;
    const goal = goals.find((item) => item.id === goalId);
    if (!goal) return;
    if (button.hasAttribute("data-open-goal")) await openGoalDetails(goal.id);
    else if (button.hasAttribute("data-edit-goal")) editGoal(goal);
    else if (button.hasAttribute("data-delete-goal")) await deleteGoal(goal);
    else if (button.hasAttribute("data-archive-goal")) await changeGoalStatus(goal, "archived");
    else if (button.hasAttribute("data-restore-goal") || button.hasAttribute("data-reopen-goal")) await changeGoalStatus(goal, "active");
    else if (button.hasAttribute("data-complete-goal")) await changeGoalStatus(goal, "completed");
  }

  function renderMilestones() {
    const list = $("#goal-milestone-list");
    $("#goal-milestone-empty").hidden = milestones.length > 0;
    list.replaceChildren();
    $("#goal-reminder-milestone").replaceChildren(new Option("No specific milestone", ""));
    milestones.forEach((milestone, index) => {
      const item = document.createElement("li");
      item.className = `goal-milestone-item${milestone.completed ? " is-complete" : ""}`;
      const checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.checked = milestone.completed;
      checkbox.dataset.toggleMilestone = milestone.id;
      checkbox.setAttribute("aria-label", `${milestone.completed ? "Reopen" : "Complete"} milestone ${milestone.title}`);
      const title = document.createElement("input");
      title.value = milestone.title;
      title.maxLength = 160;
      title.dataset.editMilestone = milestone.id;
      title.setAttribute("aria-label", `Edit milestone ${milestone.title}`);
      const target = document.createElement("span");
      target.className = "goal-milestone-date";
      target.textContent = milestone.target_date ? new Date(`${milestone.target_date}T12:00:00`).toLocaleDateString() : "";
      const save = makeButton("Save", "saveMilestone", milestone.id);
      const remove = makeButton("Remove", "deleteMilestone", milestone.id, "growth-text-button is-danger");
      if (milestone.completed) {
        const reward = document.createElement("span");
        reward.className = "goal-milestone-reward";
        const icon = document.createElementNS("http://www.w3.org/2000/svg", "svg");
        icon.classList.add("pixel-icon");
        icon.setAttribute("aria-label", "Milestone reward");
        const use = document.createElementNS("http://www.w3.org/2000/svg", "use");
        use.setAttribute("href", "pixel-art-icons.svg#trophy");
        icon.append(use);
        reward.append(icon);
        item.append(checkbox, title, reward, save, remove);
      } else {
        item.append(checkbox, title, target, save, remove);
      }
      list.append(item);
      $("#goal-reminder-milestone").append(new Option(milestone.title, milestone.id));
      if (!milestone.position && index) milestone.position = index;
    });
  }

  async function openGoalDetails(goalId) {
    const goal = goals.find((item) => item.id === goalId);
    if (!goal) return;
    selectedGoalId = goalId;
    goalDetail.hidden = false;
    $("#goal-detail-title").textContent = goal.title;
    $("#goal-detail-description").textContent = goal.description || "A goal is allowed to be a work in progress.";
    $("#goal-detail-progress").setAttribute("aria-valuenow", String(goal.progress));
    $("#goal-detail-progress-fill").style.width = `${goal.progress}%`;
    try {
      const [milestoneResult, historyResult] = await Promise.all([
        auth.client.from("goal_milestones")
          .select("id,user_id,goal_id,title,description,target_date,completed,completed_at,position")
          .eq("goal_id", goalId)
          .order("position", { ascending: true }),
        auth.client.from("goal_progress_history")
          .select("progress,recorded_at")
          .eq("goal_id", goalId)
          .order("recorded_at", { ascending: false })
          .limit(12),
      ]);
      if (milestoneResult.error) throw milestoneResult.error;
      if (historyResult.error) throw historyResult.error;
      milestones = milestoneResult.data || [];
      selectedGoalProgress = historyResult.data || [];
      renderMilestones();
      const history = $("#goal-progress-history");
      history.replaceChildren(...selectedGoalProgress.map((entry) => {
        const item = document.createElement("li");
        item.textContent = `${entry.progress}% · ${formatReminderDate(entry.recorded_at)}`;
        return item;
      }));
      renderReminders();
      clearError("Goal details could not load.");
    } catch (error) {
      showError($("#yearly-goals-status"), "Goal details could not load.", error);
    }
  }

  function closeGoalDetails() {
    selectedGoalId = "";
    milestones = [];
    selectedGoalProgress = [];
    goalDetail.hidden = true;
    renderReminders();
  }

  async function addMilestone(event) {
    event.preventDefault();
    const titleInput = $("#goal-milestone-title");
    const title = titleInput.value.trim();
    if (!title || !selectedGoalId) return;
    const { error } = await auth.client.from("goal_milestones").insert({
      user_id: auth.getUser().id,
      goal_id: selectedGoalId,
      title,
      target_date: $("#goal-milestone-date").value || null,
      position: milestones.length,
    });
    if (error) {
      showError($("#yearly-goals-status"), "That milestone could not be added.", error);
      return;
    }
    clearError("That milestone could not be added.");
    event.target.reset();
    await openGoalDetails(selectedGoalId);
  }

  async function toggleMilestone(milestone) {
    const completed = !milestone.completed;
    const { error } = await auth.client.from("goal_milestones").update({
      completed,
      completed_at: completed ? new Date().toISOString() : null,
    }).eq("id", milestone.id);
    if (error) {
      showError($("#yearly-goals-status"), "That milestone could not be updated.", error);
      return;
    }
    clearError("That milestone could not be updated.");
    const nextMilestones = milestones.map((item) => item.id === milestone.id ? { ...item, completed } : item);
    const progress = nextMilestones.length
      ? Math.round((nextMilestones.filter((item) => item.completed).length / nextMilestones.length) * 100)
      : 0;
    const { error: goalError } = await auth.client.from("yearly_goals").update({ progress }).eq("id", selectedGoalId);
    if (goalError) {
      showError($("#yearly-goals-status"), "The milestone is saved, but its goal progress could not update.", goalError);
      return;
    }
    const goal = goals.find((item) => item.id === selectedGoalId);
    if (completed) {
      document.dispatchEvent(new CustomEvent("notify:goal-milestone-completed", {
        detail: {
          title: milestone.title,
          goalTitle: goal?.title || "",
          goalId: selectedGoalId,
          milestoneId: milestone.id,
          completedAt: new Date().toISOString(),
        },
      }));
    }
    await loadGoals();
    await openGoalDetails(selectedGoalId);
  }

  async function handleMilestoneAction(event) {
    const toggle = event.target.closest("[data-toggle-milestone]");
    if (toggle && event.type === "change") {
      const milestone = milestones.find((item) => item.id === toggle.dataset.toggleMilestone);
      if (milestone) await toggleMilestone(milestone);
      return;
    }
    if (event.type !== "click") return;
    const save = event.target.closest("[data-save-milestone]");
    const remove = event.target.closest("[data-delete-milestone]");
    if (save) {
      const title = $(`[data-edit-milestone="${CSS.escape(save.dataset.saveMilestone)}"]`).value.trim();
      if (!title) return;
      const { error } = await auth.client.from("goal_milestones").update({ title }).eq("id", save.dataset.saveMilestone);
      if (error) showError($("#yearly-goals-status"), "That milestone could not be saved.", error);
      else {
      clearError("That milestone could not be saved.");
      await openGoalDetails(selectedGoalId);
      }
      return;
    }
    if (remove) {
      const { error } = await auth.client.from("goal_milestones").delete().eq("id", remove.dataset.deleteMilestone);
      if (error) {
        showError($("#yearly-goals-status"), "That milestone could not be removed.", error);
        return;
      }
      clearError("That milestone could not be removed.");
      const remaining = milestones.filter((item) => item.id !== remove.dataset.deleteMilestone);
      const progress = remaining.length
        ? Math.round((remaining.filter((item) => item.completed).length / remaining.length) * 100)
        : 0;
      const { error: goalError } = await auth.client.from("yearly_goals").update({ progress }).eq("id", selectedGoalId);
      if (goalError) showError($("#yearly-goals-status"), "The milestone is removed, but goal progress could not update.", goalError);
      await loadGoals();
      await openGoalDetails(selectedGoalId);
    }
  }

  async function saveGoalReminder(event) {
    event.preventDefault();
    if (!selectedGoalId) return;
    const input = $("#goal-reminder-at");
    const date = new Date(input.value);
    if (!input.value || !Number.isFinite(date.getTime())) {
      input.setCustomValidity("Choose a date and time.");
      input.reportValidity();
      return;
    }
    input.setCustomValidity("");
    const repeatMode = $("#goal-reminder-repeat").value;
    const record = {
      user_id: auth.getUser().id,
      goal_id: selectedGoalId,
      milestone_id: $("#goal-reminder-milestone").value || null,
      kind: $("#goal-reminder-kind").value,
      title: $("#goal-reminder-title").value.trim(),
      reminder_at: date.toISOString(),
      repeat_mode: repeatMode,
      custom_interval_days: repeatMode === "custom" ? Number($("#goal-reminder-interval").value) : null,
    };
    const { data, error } = await auth.client.from("goal_reminders").insert(record).select().single();
    if (error) {
      showError($("#yearly-goals-status"), "That reminder could not be saved.", error);
      return;
    }
    clearError("That reminder could not be saved.");
    reminders.push(data);
    event.target.reset();
    $("#goal-reminder-interval").hidden = true;
    $("#goal-reminder-at").value = localDateTimeValue();
    renderReminders();
    setStatus($("#yearly-goals-status"), "Your reminder is saved. It will nudge you while BloomList is open.");
  }

  async function saveJournal(event) {
    event.preventDefault();
    if (!selectedDate) return;
    const user = auth.getUser();
    const { error } = await auth.client.from("daily_journals").upsert({
      user_id: user.id,
      journal_date: selectedDate,
      reflection: $("#growth-reflection").value,
      learned: $("#growth-learned").value,
      went_well: $("#growth-went-well").value,
      improve: $("#growth-improve").value,
    }, { onConflict: "user_id,journal_date" });
    if (error) {
      showError($("#growth-journal-status"), "Your reflection could not be saved.", error);
      return;
    }
    clearError("Your reflection could not be saved.");
    setStatus($("#growth-journal-status"), "Your reflection is saved for this day.");
  }

  async function addManualActivity(event) {
    event.preventDefault();
    if (!selectedDate) return;
    const input = $("#growth-manual-activity");
    const title = input.value.trim();
    if (!title) return;
    const occurredAt = new Date();
    const wasToday = selectedDate === localDateKey(occurredAt);
    const sourceKey = `manual:${crypto.randomUUID()}`;
    const { error } = await auth.client.rpc("record_own_daily_activity", {
      p_source_key: sourceKey,
      p_activity_type: "manual",
      p_local_date: selectedDate,
      p_occurred_at: wasToday ? occurredAt.toISOString() : new Date(`${selectedDate}T12:00:00`).toISOString(),
      p_title: title,
      p_payload: {},
    });
    if (error) {
      showError($("#growth-journal-status"), "That activity could not be saved.", error);
      return;
    }
    clearError("That activity could not be saved.");
    input.value = "";
    await loadJournal(selectedDate);
  }

  async function removeManualActivity(event) {
    const button = event.target.closest("[data-delete-activity]");
    if (!button) return;
    const { error } = await auth.client.rpc("delete_own_manual_activity", { p_activity_id: button.dataset.deleteActivity });
    if (error) {
      showError($("#growth-journal-status"), "That personal activity could not be removed.", error);
      return;
    }
    clearError("That personal activity could not be removed.");
    await loadJournal(selectedDate);
  }

  function setJournalDate(event) {
    const key = event.detail?.date;
    if (typeof key === "string" && /^\d{4}-\d{2}-\d{2}$/.test(key)) {
      void loadJournal(key);
    } else if (key === "") {
      selectedDate = "";
      selectedDateHeading.textContent = "Choose a calendar date";
      journalForm.querySelector('button[type="submit"]').disabled = true;
      manualActivityForm.querySelector('button[type="submit"]').disabled = true;
      activities = [];
      setJournalFields(null);
      renderDailySummary();
      renderReminders();
      setStatus($("#growth-journal-status"), "Choose a day in the calendar to open its journal.");
    }
  }

  document.addEventListener("notify:tasks-ready", seedTaskHistory);
  document.addEventListener("notify:brain-dump-captured", (event) => {
    const detail = event.detail || {};
    if (typeof detail.entryId !== "string") return;
    addActivity("brain_dump_captured", `brain-dump:${detail.entryId}`, "Thought saved to Brain Dump",
      detail.createdAt || new Date().toISOString(), { entry_id: detail.entryId });
  });
  document.addEventListener("notify:task-completed", handleTaskCompleted);
  document.addEventListener("notify:subtask-completed", handleSubtaskCompleted);
  document.addEventListener("notify:focus-sessions-ready", handleFocusSessions);
  document.addEventListener("notify:focus-session-completed", handleFocusSession);
  document.addEventListener("notify:forest-ready", handleForestActivity);
  document.addEventListener("notify:fruit-collected", handleForestActivity);
  document.addEventListener("notify:achievement-unlocked", handleAchievement);
  document.addEventListener("notify:goal-milestone-completed", handleGoalMilestone);
  document.addEventListener("notify:goal-completed", handleGoalCompleted);
  document.addEventListener("bloomlist:journal-date-selected", setJournalDate);
  document.addEventListener("visibilitychange", checkDueReminders);

  journalForm.addEventListener("submit", (event) => { void saveJournal(event); });
  manualActivityForm.addEventListener("submit", (event) => { void addManualActivity(event); });
  activityList.addEventListener("click", (event) => { void removeManualActivity(event); });
  goalForm.addEventListener("submit", (event) => { void saveGoal(event); });
  $("#yearly-goal-progress").addEventListener("input", (event) => {
    $("#yearly-goal-progress-value").textContent = `${event.currentTarget.value}%`;
  });
  $("#yearly-goal-cancel-edit").addEventListener("click", resetGoalForm);
  $("#yearly-goals-year").addEventListener("change", () => { void loadGoals(); });
  $("#yearly-goals-filter").addEventListener("change", () => { void loadGoals(); });
  $("#yearly-goals-previous").addEventListener("click", () => {
    goalYearInput.value = String(Number(goalYearInput.value) - 1);
    void loadGoals();
  });
  $("#yearly-goals-next").addEventListener("click", () => {
    goalYearInput.value = String(Number(goalYearInput.value) + 1);
    void loadGoals();
  });
  goalList.addEventListener("click", (event) => { void handleGoalAction(event); });
  $("#goal-detail-close").addEventListener("click", closeGoalDetails);
  $("#goal-milestone-form").addEventListener("submit", (event) => { void addMilestone(event); });
  $("#goal-milestone-list").addEventListener("click", (event) => { void handleMilestoneAction(event); });
  $("#goal-milestone-list").addEventListener("change", (event) => { void handleMilestoneAction(event); });
  $("#goal-reminder-form").addEventListener("submit", (event) => { void saveGoalReminder(event); });
  $("#goal-reminder-repeat").addEventListener("change", (event) => {
    $("#goal-reminder-interval").hidden = event.currentTarget.value !== "custom";
  });
  for (const list of [
    $("#today-reminder-list"),
    $("#yearly-goals-reminders-list"),
    $("#growth-calendar-reminder-list"),
    $("#goal-reminder-list"),
  ]) {
    list.addEventListener("click", (event) => { void handleReminderAction(event); });
    list.addEventListener("submit", (event) => { void handleReminderReschedule(event); });
  }

  const currentYear = new Date().getFullYear();
  goalYearInput.value = String(currentYear);
  $("#goal-reminder-at").value = localDateTimeValue();
  $("#yearly-goal-target-date").value = "";
  resetGoalForm();
  seedAchievementHistory();
  renderDailySummary();
  renderReminders();
  void loadJournal(selectedDate);
  void loadReminders();
  void flushOutbox();
  window.setInterval(checkDueReminders, 60_000);
  if (window.location.hash === "#yearly-goals") void loadGoals();
  window.addEventListener("hashchange", () => {
    if (window.location.hash === "#yearly-goals") {
      void loadGoals();
      void loadReminders();
    } else if (window.location.hash === "#daily-login-calendar") {
      void loadJournal(selectedDate);
      void loadReminders();
    } else if (window.location.hash === "#today") {
      void loadReminders();
    }
  });
})();
