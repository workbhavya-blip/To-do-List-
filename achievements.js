(() => {
const ACHIEVEMENTS_STORAGE_KEY = "bloomlist.achievements.v1";

const ACHIEVEMENTS = [
  { id: "first-step", name: "First Step", category: "tasks", description: "You completed your first task.", requirement: "Complete 1 task.", metric: "tasks", target: 1, badge: "✿" },
  { id: "getting-started", name: "Getting Started", category: "tasks", description: "Ten little wins have found their way onto your path.", requirement: "Complete 10 tasks.", metric: "tasks", target: 10, badge: "10" },
  { id: "blooming", name: "Blooming", category: "tasks", description: "Your steady care is helping things bloom.", requirement: "Complete 50 tasks.", metric: "tasks", target: 50, badge: "❀" },
  { id: "productivity-star", name: "Productivity Star", category: "tasks", description: "A hundred tasks, each one completed at your own pace.", requirement: "Complete 100 tasks.", metric: "tasks", target: 100, badge: "★" },
  { id: "task-master", name: "Task Master", category: "tasks", description: "Five hundred thoughtful steps make a remarkable journey.", requirement: "Complete 500 tasks.", metric: "tasks", target: 500, badge: "500" },
  { id: "seedling", name: "Seedling", category: "forest", description: "Your first tree began to grow.", requirement: "Grow 1 tree.", metric: "trees", target: 1, badge: "♧" },
  { id: "fruitful", name: "Fruitful", category: "forest", description: "You collected your first fruit from the garden.", requirement: "Collect 1 fruit.", metric: "fruits", target: 1, badge: "♡" },
  { id: "forest-keeper", name: "Forest Keeper", category: "forest", description: "Five trees now make their home in your forest.", requirement: "Grow 5 trees.", metric: "trees", target: 5, badge: "♣" },
  { id: "magical-garden", name: "Magical Garden", category: "forest", description: "Your garden has grown into a little woodland.", requirement: "Grow 10 trees.", metric: "trees", target: 10, badge: "✧" },
  { id: "nature-lover", name: "Nature Lover", category: "forest", description: "A hundred fruits gathered through your care.", requirement: "Collect 100 fruits.", metric: "fruits", target: 100, badge: "❋" },
  { id: "focus-beginner", name: "Focus Beginner", category: "focus", description: "You made space for your first focus session.", requirement: "Complete 1 focus session.", metric: "focusSessions", target: 1, badge: "◷" },
  { id: "deep-focus", name: "Deep Focus", category: "focus", description: "Ten times, you gave yourself a little focus space.", requirement: "Complete 10 focus sessions.", metric: "focusSessions", target: 10, badge: "◉" },
  { id: "focus-champion", name: "Focus Champion", category: "focus", description: "Fifty focus sessions, gathered one at a time.", requirement: "Complete 50 focus sessions.", metric: "focusSessions", target: 50, badge: "✦" },
  { id: "time-explorer", name: "Time Explorer", category: "focus", description: "Ten hours of focus, at a pace that belongs to you.", requirement: "Accumulate 10 hours of focus time.", metric: "focusMs", target: 10 * 60 * 60 * 1000, badge: "⌛" },
  { id: "brain-dump-beginner", name: "Brain Dump Beginner", category: "personal", description: "You gave ten thoughts a safe place to land.", requirement: "Capture 10 thoughts.", metric: "brainDump", target: 10, badge: "☁" },
  { id: "routine-builder", name: "Routine Builder", category: "personal", description: "A personal routine has been completed ten times.", requirement: "Complete a routine 10 times.", metric: "routines", target: 10, badge: "↻" },
  { id: "small-steps", name: "Small Steps", category: "personal", description: "Five subtasks turned a big thing into smaller steps.", requirement: "Complete 5 subtasks.", metric: "subtasks", target: 5, badge: "✓" },
  { id: "comeback-bloom", name: "Comeback Bloom", category: "personal", description: "You returned to a task after a pause. That counts.", requirement: "Complete a task after a break.", metric: "comebacks", target: 1, badge: "☀" },
];

const ACHIEVEMENT_CATEGORY_ORDER = ["tasks", "forest", "focus", "personal"];
const achievementGrid = document.querySelector("#achievement-grid");
const achievementDialog = document.querySelector("#achievement-celebration");
let achievementFilter = "all";
let achievementSort = "category";
let lastUnlockedId = null;
let achievementSaveError = false;

function createAchievementState() {
  return {
    unlockedAt: {},
    celebrationsEnabled: true,
    taskCompletions: [],
    taskActivity: [],
    subtaskCompletions: [],
    brainDumpCaptures: [],
    routineCompletions: [],
    comebacks: [],
    focusSessions: [],
    trees: [],
    fruitCollections: [],
    totalFruitCollected: 0,
  };
}

function uniqueRecords(records, idField = "id") {
  const seen = new Set();
  return records.filter((record) => {
    if (!record || typeof record[idField] !== "string" || seen.has(record[idField])) return false;
    seen.add(record[idField]);
    return true;
  });
}

function loadAchievementState() {
  try {
    const stored = localStorage.getItem(ACHIEVEMENTS_STORAGE_KEY);
    if (!stored) return createAchievementState();
    const saved = JSON.parse(stored);
    if (!saved || typeof saved !== "object") throw new TypeError("Saved achievement data must be an object.");
    const initial = createAchievementState();
    return {
      ...initial,
      unlockedAt: saved.unlockedAt && typeof saved.unlockedAt === "object" ? saved.unlockedAt : {},
      celebrationsEnabled: saved.celebrationsEnabled !== false,
      taskCompletions: uniqueRecords(Array.isArray(saved.taskCompletions) ? saved.taskCompletions : [], "taskId"),
      taskActivity: uniqueRecords(Array.isArray(saved.taskActivity) ? saved.taskActivity : []),
      subtaskCompletions: uniqueRecords(Array.isArray(saved.subtaskCompletions) ? saved.subtaskCompletions : [], "subtaskId"),
      brainDumpCaptures: uniqueRecords(Array.isArray(saved.brainDumpCaptures) ? saved.brainDumpCaptures : []),
      routineCompletions: uniqueRecords(Array.isArray(saved.routineCompletions) ? saved.routineCompletions : []),
      comebacks: uniqueRecords(Array.isArray(saved.comebacks) ? saved.comebacks : []),
      focusSessions: uniqueRecords(Array.isArray(saved.focusSessions) ? saved.focusSessions : []),
      trees: uniqueRecords(Array.isArray(saved.trees) ? saved.trees : []),
      fruitCollections: uniqueRecords(Array.isArray(saved.fruitCollections) ? saved.fruitCollections : []),
      totalFruitCollected: Math.max(0, Number(saved.totalFruitCollected) || 0),
    };
  } catch (error) {
    console.error("Could not load achievements.", error);
    return createAchievementState();
  }
}

let achievementState = loadAchievementState();

function saveAchievementState() {
  try {
    localStorage.setItem(ACHIEVEMENTS_STORAGE_KEY, JSON.stringify(achievementState));
    achievementSaveError = false;
    return true;
  } catch (error) {
    console.error("Could not save achievements.", error);
    achievementSaveError = true;
    document.dispatchEvent(new CustomEvent("notify:toast", {
      detail: { message: "Your achievements couldn’t be saved. Check your browser storage settings." },
    }));
    return false;
  }
}

function eventDate(value) {
  if (typeof value !== "string") return null;
  const timestamp = Date.parse(value);
  return Number.isFinite(timestamp) ? timestamp : null;
}

function getAchievementValue(metric) {
  if (metric === "tasks") return achievementState.taskCompletions.length;
  if (metric === "subtasks") return achievementState.subtaskCompletions.length;
  if (metric === "brainDump") return achievementState.brainDumpCaptures.length;
  if (metric === "routines") return achievementState.routineCompletions.length;
  if (metric === "comebacks") return achievementState.comebacks.length;
  if (metric === "focusSessions") return achievementState.focusSessions.length;
  if (metric === "focusMs") return achievementState.focusSessions.reduce((total, session) => total + session.durationMs, 0);
  if (metric === "trees") return achievementState.trees.length;
  if (metric === "fruits") return achievementState.totalFruitCollected;
  return 0;
}

function getAchievementDate(achievement) {
  const target = achievement.target;
  const dateAtThreshold = (records, field) => {
    if (records.length < target || records.some((record) => eventDate(record[field]) === null)) return null;
    return [...records].sort((a, b) => eventDate(a[field]) - eventDate(b[field]))[target - 1][field] || null;
  };
  if (achievement.metric === "tasks") return dateAtThreshold(achievementState.taskCompletions, "completedAt");
  if (achievement.metric === "subtasks") return dateAtThreshold(achievementState.subtaskCompletions, "completedAt");
  if (achievement.metric === "brainDump") return dateAtThreshold(achievementState.brainDumpCaptures, "createdAt");
  if (achievement.metric === "routines") return dateAtThreshold(achievementState.routineCompletions, "completedAt");
  if (achievement.metric === "comebacks") return dateAtThreshold(achievementState.comebacks, "completedAt");
  if (achievement.metric === "focusSessions") return dateAtThreshold(achievementState.focusSessions, "completedAt");
  if (achievement.metric === "trees") return dateAtThreshold(achievementState.trees, "createdAt");
  if (achievement.metric === "fruits") return dateAtThreshold(achievementState.fruitCollections, "collectedAt");
  if (achievement.metric === "focusMs") {
    let accumulated = 0;
    if (achievementState.focusSessions.some((session) => eventDate(session.completedAt) === null)) return null;
    const sessions = [...achievementState.focusSessions].sort((a, b) =>
      eventDate(a.completedAt) - eventDate(b.completedAt));
    for (const session of sessions) {
      accumulated += session.durationMs;
      if (accumulated >= target) return session.completedAt || null;
    }
  }
  return null;
}

function categoryName(category) {
  return {
    tasks: "Tasks",
    forest: "Forest",
    focus: "Focus",
    personal: "Personal growth",
  }[category];
}

function formatAchievementDate(value) {
  const timestamp = eventDate(value);
  if (timestamp === null) return "Date not recorded";
  return new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", year: "numeric" }).format(timestamp);
}

function renderAchievementStats() {
  const stats = [
    ["#achievement-total-unlocked", Object.keys(achievementState.unlockedAt).length],
    ["#achievement-total-tasks", achievementState.taskCompletions.length],
    ["#achievement-total-trees", achievementState.trees.length],
    ["#achievement-total-focus", achievementState.focusSessions.length],
    ["#achievement-total-fruits", achievementState.totalFruitCollected],
  ];
  for (const [selector, value] of stats) {
    const element = document.querySelector(selector);
    const next = String(value);
    if (element.textContent !== next) {
      element.textContent = next;
      element.classList.remove("is-counting");
      void element.offsetWidth;
      element.classList.add("is-counting");
    }
  }
}

function sortAchievements(items) {
  const list = [...items];
  if (achievementSort === "recent") {
    return list.sort((a, b) => {
      const aDate = eventDate(achievementState.unlockedAt[a.id]);
      const bDate = eventDate(achievementState.unlockedAt[b.id]);
      if (aDate === null && bDate !== null) return 1;
      if (aDate !== null && bDate === null) return -1;
      return (bDate || 0) - (aDate || 0) || a.name.localeCompare(b.name);
    });
  }
  if (achievementSort === "progress") {
    return list.sort((a, b) => {
      const aProgress = Math.min(1, getAchievementValue(a.metric) / a.target);
      const bProgress = Math.min(1, getAchievementValue(b.metric) / b.target);
      return bProgress - aProgress || ACHIEVEMENT_CATEGORY_ORDER.indexOf(a.category) - ACHIEVEMENT_CATEGORY_ORDER.indexOf(b.category);
    });
  }
  return list.sort((a, b) =>
    ACHIEVEMENT_CATEGORY_ORDER.indexOf(a.category) - ACHIEVEMENT_CATEGORY_ORDER.indexOf(b.category) ||
    a.target - b.target ||
    a.name.localeCompare(b.name));
}

function renderAchievementGallery() {
  achievementGrid.replaceChildren();
  const filtered = achievementFilter === "all"
    ? ACHIEVEMENTS
    : ACHIEVEMENTS.filter((achievement) => achievement.category === achievementFilter);

  for (const achievement of sortAchievements(filtered)) {
    const value = getAchievementValue(achievement.metric);
    const unlockedAt = achievementState.unlockedAt[achievement.id];
    const isUnlocked = Object.prototype.hasOwnProperty.call(achievementState.unlockedAt, achievement.id);
    const progress = Math.min(100, Math.round((value / achievement.target) * 100));
    const card = document.createElement("article");
    card.className = `achievement-card${isUnlocked ? " is-unlocked" : " is-locked"}`;
    card.dataset.achievementId = achievement.id;

    const badge = document.createElement("div");
    badge.className = `achievement-badge badge-${achievement.category}`;
    badge.setAttribute("aria-hidden", "true");
    if (/^\d+$/.test(achievement.badge)) {
      badge.textContent = achievement.badge;
    } else {
      badge.append(window.BloomIcons.create(window.BloomIcons.forSymbol(achievement.badge)));
    }
    const content = document.createElement("div");
    content.className = "achievement-card-copy";
    const category = document.createElement("p");
    category.className = "achievement-category";
    category.textContent = categoryName(achievement.category);
    const title = document.createElement("h3");
    title.textContent = achievement.name;
    const description = document.createElement("p");
    description.className = "achievement-description";
    description.textContent = achievement.description;
    const requirement = document.createElement("p");
    requirement.className = "achievement-requirement";
    requirement.textContent = achievement.requirement;
    const progressText = document.createElement("p");
    progressText.className = "achievement-progress-text";
    progressText.textContent = isUnlocked
      ? `Unlocked ${formatAchievementDate(unlockedAt)}`
      : achievement.metric === "focusMs"
        ? `${formatAchievementDuration(Math.min(value, achievement.target))} of ${formatAchievementDuration(achievement.target)}`
        : `${Math.min(value, achievement.target)} of ${achievement.target}`;
    const progressTrack = document.createElement("div");
    progressTrack.className = "achievement-progress-track";
    progressTrack.setAttribute("role", "progressbar");
    progressTrack.setAttribute("aria-label", `${achievement.name} progress`);
    progressTrack.setAttribute("aria-valuemin", "0");
    progressTrack.setAttribute("aria-valuemax", "100");
    progressTrack.setAttribute("aria-valuenow", String(isUnlocked ? 100 : progress));
    const progressFill = document.createElement("span");
    progressFill.style.width = `${isUnlocked ? 100 : progress}%`;
    progressTrack.append(progressFill);
    content.append(category, title, description, requirement, progressText, progressTrack);
    card.append(badge, content);
    achievementGrid.append(card);
  }
}

function groupByLocalDay(records) {
  const totals = new Map();
  for (const record of records) {
    const timestamp = eventDate(record.completedAt);
    if (timestamp === null) continue;
    const day = new Date(timestamp).toLocaleDateString();
    totals.set(day, (totals.get(day) || 0) + 1);
  }
  return Math.max(0, ...totals.values());
}

function renderPersonalBests() {
  const longestFocus = Math.max(0, ...achievementState.focusSessions.map((session) => session.durationMs));
  const records = [
    ["Most tasks completed in one day", String(groupByLocalDay(achievementState.taskCompletions))],
    ["Most focus sessions completed in one day", String(groupByLocalDay(achievementState.focusSessions))],
    ["Longest individual focus session", longestFocus ? formatAchievementDuration(longestFocus) : "Not yet recorded"],
    ["Total trees grown", String(achievementState.trees.length)],
    ["Total fruits collected", String(achievementState.totalFruitCollected)],
    ["Most subtasks completed in one day", String(groupByLocalDay(achievementState.subtaskCompletions))],
  ];
  const list = document.querySelector("#personal-bests-list");
  list.replaceChildren();
  for (const [label, value] of records) {
    const item = document.createElement("div");
    item.className = "personal-best-row";
    const title = document.createElement("span");
    title.textContent = label;
    const amount = document.createElement("strong");
    amount.textContent = value;
    item.append(title, amount);
    list.append(item);
  }
}

function formatAchievementDuration(milliseconds) {
  const minutes = Math.round(milliseconds / 60_000);
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  return minutes % 60 ? `${hours} hr ${minutes % 60} min` : `${hours} hr`;
}

function renderAchievementHistory() {
  const history = document.querySelector("#achievement-history");
  const empty = document.querySelector("#achievement-history-empty");
  history.replaceChildren();
  const unlocked = ACHIEVEMENTS
    .filter((achievement) => Object.prototype.hasOwnProperty.call(achievementState.unlockedAt, achievement.id))
    .sort((a, b) => (eventDate(achievementState.unlockedAt[b.id]) || 0) - (eventDate(achievementState.unlockedAt[a.id]) || 0));
  empty.hidden = unlocked.length > 0;
  for (const achievement of unlocked) {
    const item = document.createElement("li");
    item.className = "achievement-history-item";
    const date = document.createElement("time");
    date.textContent = formatAchievementDate(achievementState.unlockedAt[achievement.id]);
    const copy = document.createElement("div");
    const name = document.createElement("strong");
    name.textContent = achievement.name;
    const description = document.createElement("p");
    description.textContent = `${achievement.description} · ${achievement.requirement}`;
    copy.append(name, description);
    item.append(date, copy);
    history.append(item);
  }
}

function renderAchievements() {
  renderAchievementStats();
  renderAchievementGallery();
  renderPersonalBests();
  renderAchievementHistory();
  const toggle = document.querySelector("#achievement-celebrations-toggle");
  toggle.checked = achievementState.celebrationsEnabled;
  document.querySelector(".achievements-view").classList.toggle("has-save-error", achievementSaveError);
}

function showAchievementCelebration(achievement) {
  if (!achievementState.celebrationsEnabled) return;
  document.querySelector("#achievement-celebration-title").textContent = `${achievement.name} is yours!`;
  document.querySelector("#achievement-celebration-description").textContent = achievement.description;
  const celebrationBadge = document.querySelector("#achievement-celebration-badge");
  if (/^\d+$/.test(achievement.badge)) {
    celebrationBadge.textContent = achievement.badge;
  } else {
    celebrationBadge.replaceChildren(window.BloomIcons.create(window.BloomIcons.forSymbol(achievement.badge)));
  }
  if (typeof achievementDialog.showModal === "function") achievementDialog.showModal();
}

function updateUnlocks(celebrate = false) {
  const newlyUnlocked = [];
  for (const achievement of ACHIEVEMENTS) {
    const alreadyUnlocked = Object.prototype.hasOwnProperty.call(achievementState.unlockedAt, achievement.id);
    if (!alreadyUnlocked && getAchievementValue(achievement.metric) >= achievement.target) {
      achievementState.unlockedAt[achievement.id] = getAchievementDate(achievement);
      newlyUnlocked.push(achievement);
    }
  }
  if (!newlyUnlocked.length) {
    renderAchievements();
    return;
  }

  saveAchievementState();
  renderAchievements();
  for (const achievement of newlyUnlocked) {
    document.dispatchEvent(new CustomEvent("notify:achievement-unlocked", {
      detail: {
        id: achievement.id,
        title: achievement.name,
        unlockedAt: achievementState.unlockedAt[achievement.id],
      },
    }));
  }
  if (celebrate) {
    const achievement = newlyUnlocked[0];
    if (achievement.id !== lastUnlockedId) {
      lastUnlockedId = achievement.id;
      showAchievementCelebration(achievement);
    }

    window.BloomListAchievements = Object.freeze({
      getUnlockedSnapshot() {
        return ACHIEVEMENTS
          .filter((achievement) => Object.prototype.hasOwnProperty.call(achievementState.unlockedAt, achievement.id))
          .map((achievement) => ({
            id: achievement.id,
            title: achievement.name,
            unlockedAt: achievementState.unlockedAt[achievement.id],
          }));
      },
    });
  }
}

function addUniqueRecord(records, record, field = "id") {
  if (!record || typeof record[field] !== "string" || records.some((item) => item[field] === record[field])) return false;
  records.push(record);
  return true;
}

function seedFromTasks(detail) {
  const taskRecords = Array.isArray(detail.tasks) ? detail.tasks : [];
  for (const task of taskRecords) {
    if (!task || !task.completed || typeof task.id !== "string") continue;
    addUniqueRecord(achievementState.taskCompletions, {
      taskId: task.id,
      title: task.title || "",
      completedAt: typeof task.completedAt === "string" ? task.completedAt : null,
      routine: task.isRoutine === true,
    }, "taskId");
    if (typeof task.completedAt === "string") {
      addUniqueRecord(achievementState.taskActivity, {
        id: `${task.id}:${task.completedAt}`,
        taskId: task.id,
        completedAt: task.completedAt,
      });
    }
    if (task.isRoutine && typeof task.completedAt === "string") {
      const day = new Date(task.completedAt).toLocaleDateString();
      addUniqueRecord(achievementState.routineCompletions, {
        id: `${task.id}:${day}`,
        completedAt: task.completedAt,
      });
    }
    if (Array.isArray(task.subtasks)) {
      for (const subtask of task.subtasks) {
        if (!subtask || !subtask.completed || typeof subtask.id !== "string") continue;
        addUniqueRecord(achievementState.subtaskCompletions, {
          subtaskId: subtask.id,
          completedAt: typeof subtask.completedAt === "string"
            ? subtask.completedAt
            : typeof task.completedAt === "string" ? task.completedAt : null,
        }, "subtaskId");
      }
    }
  }
  const brainDumpEntries = Array.isArray(detail.brainDumpEntries) ? detail.brainDumpEntries : [];
  for (const entry of brainDumpEntries) {
    if (!entry || typeof entry.id !== "string") continue;
    addUniqueRecord(achievementState.brainDumpCaptures, {
      id: entry.id,
      createdAt: typeof entry.createdAt === "string" ? entry.createdAt : null,
    });
  }
  if (detail.tasks || detail.brainDumpEntries) {
    saveAchievementState();
    updateUnlocks(false);
  }
}

function handleTaskCompleted(event) {
  const detail = event.detail || {};
  const taskId = detail.taskId;
  if (typeof taskId !== "string") return;
  const completedAt = typeof detail.completedAt === "string" ? detail.completedAt : new Date().toISOString();
  const newTask = addUniqueRecord(achievementState.taskCompletions, {
    taskId,
    title: typeof detail.title === "string" ? detail.title : "",
    completedAt,
    routine: detail.isRoutine === true,
  }, "taskId");
  const activityId = `${taskId}:${completedAt}`;
  const previousActivity = [...achievementState.taskActivity]
    .filter((record) => eventDate(record.completedAt) !== null)
    .sort((a, b) => eventDate(b.completedAt) - eventDate(a.completedAt))[0];
  const newActivity = addUniqueRecord(achievementState.taskActivity, {
    id: activityId,
    taskId,
    completedAt,
  });

  let newRoutine = false;
  if (detail.isRoutine === true) {
    const day = new Date(completedAt).toLocaleDateString();
    newRoutine = addUniqueRecord(achievementState.routineCompletions, { id: `${taskId}:${day}`, completedAt });
  }

  const newComeback = newActivity && previousActivity &&
    Date.parse(completedAt) - Date.parse(previousActivity.completedAt) >= 7 * 24 * 60 * 60 * 1000
    ? addUniqueRecord(achievementState.comebacks, { id: activityId, completedAt })
    : false;

  if (newTask || newActivity || newRoutine || newComeback) {
    saveAchievementState();
    updateUnlocks(true);
  }
}

function handleSubtaskCompleted(event) {
  const detail = event.detail || {};
  if (addUniqueRecord(achievementState.subtaskCompletions, {
    subtaskId: detail.subtaskId,
    completedAt: typeof detail.completedAt === "string" ? detail.completedAt : new Date().toISOString(),
  }, "subtaskId")) {
    saveAchievementState();
    updateUnlocks(true);
  }
}

function handleBrainDumpCapture(event) {
  const detail = event.detail || {};
  if (addUniqueRecord(achievementState.brainDumpCaptures, {
    id: detail.entryId,
    createdAt: typeof detail.createdAt === "string" ? detail.createdAt : new Date().toISOString(),
  })) {
    saveAchievementState();
    updateUnlocks(true);
  }
}

function handleFocusSessionsReady(event) {
  const sessions = Array.isArray(event.detail?.sessions) ? event.detail.sessions : [];
  let changed = false;
  for (const session of sessions) {
    if (!session || typeof session.id !== "string") continue;
    changed = addUniqueRecord(achievementState.focusSessions, {
      id: session.id,
      durationMs: Math.max(0, Number(session.durationMs) || 0),
      completedAt: typeof session.completedAt === "string" ? session.completedAt : null,
    }) || changed;
  }
  if (changed) saveAchievementState();
  updateUnlocks(false);
}

function handleFocusSessionCompleted(event) {
  const session = event.detail?.session;
  if (!session || typeof session.id !== "string") return;
  if (addUniqueRecord(achievementState.focusSessions, {
    id: session.id,
    durationMs: Math.max(0, Number(session.durationMs) || 0),
    completedAt: typeof session.completedAt === "string" ? session.completedAt : new Date().toISOString(),
  })) {
    saveAchievementState();
    updateUnlocks(true);
  }
}

function handleForestReady(event) {
  const detail = event.detail || {};
  let changed = false;
  const trees = Array.isArray(detail.trees) ? detail.trees : [];
  for (const tree of trees) {
    if (!tree || typeof tree.id !== "string") continue;
    changed = addUniqueRecord(achievementState.trees, {
      id: tree.id,
      createdAt: typeof tree.createdAt === "string" ? tree.createdAt : null,
    }) || changed;
  }
  const fruitCollections = Array.isArray(detail.fruitCollections) ? detail.fruitCollections : [];
  for (const collection of fruitCollections) {
    if (!collection || typeof collection.treeId !== "string") continue;
    changed = addUniqueRecord(achievementState.fruitCollections, {
      id: collection.treeId,
      collectedAt: typeof collection.collectedAt === "string" ? collection.collectedAt : null,
    }) || changed;
  }
  const totalFruitCollected = Number(detail.totalFruitCollected);
  if (Number.isFinite(totalFruitCollected) && totalFruitCollected > achievementState.totalFruitCollected) {
    achievementState.totalFruitCollected = Math.floor(totalFruitCollected);
    changed = true;
  }
  if (changed) saveAchievementState();
  updateUnlocks(false);
}

document.querySelectorAll("[data-achievement-filter]").forEach((button) => {
  button.addEventListener("click", () => {
    achievementFilter = button.dataset.achievementFilter;
    document.querySelectorAll("[data-achievement-filter]").forEach((filterButton) => {
      const active = filterButton === button;
      filterButton.classList.toggle("is-active", active);
      filterButton.setAttribute("aria-pressed", String(active));
    });
    renderAchievementGallery();
  });
});

document.querySelector("#achievement-sort").addEventListener("change", (event) => {
  achievementSort = event.currentTarget.value;
  renderAchievementGallery();
});

document.querySelector("#achievement-celebrations-toggle").addEventListener("change", (event) => {
  achievementState.celebrationsEnabled = event.currentTarget.checked;
  saveAchievementState();
});

function closeAchievementCelebration() {
  if (achievementDialog.open) achievementDialog.close();
}

document.querySelector("#achievement-celebration-close").addEventListener("click", closeAchievementCelebration);
document.querySelector("#achievement-celebration-done").addEventListener("click", closeAchievementCelebration);
achievementDialog.addEventListener("click", (event) => {
  if (event.target === achievementDialog) closeAchievementCelebration();
});

document.addEventListener("notify:tasks-ready", (event) => seedFromTasks(event.detail || {}));
document.addEventListener("notify:task-completed", handleTaskCompleted);
document.addEventListener("notify:subtask-completed", handleSubtaskCompleted);
document.addEventListener("notify:brain-dump-captured", handleBrainDumpCapture);
document.addEventListener("notify:focus-sessions-ready", handleFocusSessionsReady);
document.addEventListener("notify:focus-session-completed", handleFocusSessionCompleted);
document.addEventListener("notify:forest-ready", handleForestReady);
document.addEventListener("notify:fruit-collected", handleForestReady);

renderAchievements();
})();
