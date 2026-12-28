(() => {
  const auth = window.BloomListAuth;
  const monthView = document.querySelector("#daily-calendar-month-view");
  const yearView = document.querySelector("#daily-calendar-year-view");
  const monthGrid = document.querySelector("#daily-calendar-grid");
  const yearGrid = document.querySelector("#daily-calendar-year-grid");
  const calendarCard = document.querySelector("#daily-calendar-card");
  const periodLabel = document.querySelector("#daily-calendar-period");
  const dayNote = document.querySelector("#daily-calendar-day-note");
  const loginRetry = document.querySelector("#daily-login-retry");
  const calendarRetry = document.querySelector("#daily-calendar-retry");
  const previousButton = document.querySelector("#daily-calendar-previous");
  const nextButton = document.querySelector("#daily-calendar-next");
  const monthToggle = document.querySelector("#daily-calendar-month-toggle");
  const yearToggle = document.querySelector("#daily-calendar-year-toggle");
  let todayKey = getLocalDateKey(new Date());
  const rewardCatalog = [
    { key: "tiny-flower", name: "Tiny Flower", requirement: "3 visit days", target: 3, kind: "total", icon: "flower" },
    { key: "garden-sprout", name: "Garden Sprout", requirement: "7 consecutive days", target: 7, kind: "streak", icon: "leaf" },
    { key: "butterfly-decoration", name: "Butterfly Decoration", requirement: "14 consecutive days", target: 14, kind: "streak", icon: "sparkle" },
    { key: "golden-tree", name: "Golden Tree", requirement: "30 consecutive days", target: 30, kind: "streak", icon: "tree" },
    { key: "legendary-gardener", name: "Legendary Gardener", requirement: "100 visit days", target: 100, kind: "total", icon: "trophy" },
  ];

  let viewDate = new Date();
  let viewMode = "month";
  let loginDays = [];
  let loginDaySet = new Set();
  let unlockedRewards = new Map();
  let requestNumber = 0;
  let pendingLoginCelebration = window.BloomListDailyLoginJustRecorded === true;
  let currentStats = { total: 0, currentStreak: 0, longestStreak: 0 };
  let selectedDate = "";
  window.BloomListDailyLoginJustRecorded = false;

  function getLocalDateKey(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }

  function dateFromKey(key) {
    const [year, month, day] = key.split("-").map(Number);
    return new Date(year, month - 1, day, 12);
  }

  function dayNumber(key) {
    const [year, month, day] = key.split("-").map(Number);
    return Math.floor(Date.UTC(year, month - 1, day) / 86400000);
  }

  function formatDate(key, options = { dateStyle: "long" }) {
    return new Intl.DateTimeFormat(undefined, options).format(dateFromKey(key));
  }

  function calculateStats(days) {
    let longestStreak = 0;
    let runLength = 0;
    let previousDay = null;
    for (const key of days) {
      const currentDay = dayNumber(key);
      runLength = previousDay !== null && currentDay === previousDay + 1 ? runLength + 1 : 1;
      longestStreak = Math.max(longestStreak, runLength);
      previousDay = currentDay;
    }

    const lastLoginDay = days.length ? dayNumber(days[days.length - 1]) : null;
    const currentDay = dayNumber(todayKey);
    const daysSinceLastLogin = lastLoginDay === null ? null : currentDay - lastLoginDay;
    const currentStreak = daysSinceLastLogin !== null && daysSinceLastLogin >= 0 && daysSinceLastLogin <= 1
      ? runLength
      : 0;
    return { total: days.length, currentStreak, longestStreak };
  }

  function setIcon(element, iconId) {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.classList.add("pixel-icon");
    svg.setAttribute("aria-hidden", "true");
    const use = document.createElementNS("http://www.w3.org/2000/svg", "use");
    use.setAttribute("href", `pixel-art-icons.svg#${iconId}`);
    svg.append(use);
    element.replaceChildren(svg);
  }

  function setSelectedDayNote(key) {
    selectedDate = key;
    document.dispatchEvent(new CustomEvent("bloomlist:journal-date-selected", { detail: { date: key } }));
    if (!key) {
      dayNote.textContent = "Choose a past day to see whether you visited your garden.";
      return;
    }
    if (key > todayKey) {
      dayNote.textContent = `${formatDate(key)} is still ahead. Your garden will be here when the day arrives.`;
    } else if (loginDaySet.has(key)) {
      dayNote.textContent = `You visited your garden on ${formatDate(key)}. This little moment is saved.`;
    } else if (key === todayKey) {
      dayNote.textContent = "No visit has been recorded for today yet. You can stop by whenever it feels right.";
    } else {
      dayNote.textContent = `No visit was recorded on ${formatDate(key)}. That’s a quiet day, not a setback; your garden and keepsakes are still here.`;
    }
  }

  function createDayCell(key, day, { compact = false } = {}) {
    const visited = loginDaySet.has(key);
    const hasReminder = (window.BloomListCalendarReminderDates || []).includes(key);
    const isToday = key === todayKey;
    const isFuture = key > todayKey;
    const element = compact ? document.createElement("span") : document.createElement("button");
    element.className = `daily-calendar-day${compact ? " is-compact" : ""}${visited ? " is-logged" : ""}${hasReminder ? " has-reminder" : ""}${isToday ? " is-today" : ""}${isFuture ? " is-future" : ""}${key === selectedDate ? " is-selected" : ""}`;
    if (compact) {
      element.setAttribute("aria-hidden", "true");
      element.title = `${day}${visited ? ", visit recorded" : ""}`;
    } else {
      element.type = "button";
      element.setAttribute("aria-pressed", String(key === selectedDate));
      element.setAttribute("aria-label", `${formatDate(key)}, ${visited ? "visit recorded" : "no visit recorded"}${hasReminder ? ", reminder scheduled" : ""}${isToday ? ", today" : ""}`);
      if (isToday) element.setAttribute("aria-current", "date");
      element.disabled = isFuture;
      element.addEventListener("click", () => {
        setSelectedDayNote(key);
        monthGrid.querySelectorAll(".daily-calendar-day[aria-pressed]").forEach((cell) => {
          cell.setAttribute("aria-pressed", String(cell === element));
          cell.classList.toggle("is-selected", cell === element);
        });
      });
    }

    const number = document.createElement("span");
    number.className = "daily-calendar-day-number";
    number.textContent = String(day);
    element.append(number);
    if (visited) {
      const flower = document.createElement("span");
      flower.className = "daily-calendar-flower";
      flower.setAttribute("aria-hidden", "true");
      setIcon(flower, "flower");
      element.append(flower);
    }
    if (hasReminder) {
      const marker = document.createElement("span");
      marker.className = "daily-calendar-reminder-mark";
      marker.setAttribute("aria-hidden", "true");
      setIcon(marker, "clock");
      element.append(marker);
    }
    return element;
  }

  function renderMonth() {
    const year = viewDate.getFullYear();
    const month = viewDate.getMonth();
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    periodLabel.textContent = new Intl.DateTimeFormat(undefined, { month: "long", year: "numeric" })
      .format(new Date(year, month, 1, 12));
    monthGrid.replaceChildren();

    for (let blank = 0; blank < firstDay; blank += 1) {
      const empty = document.createElement("span");
      empty.className = "daily-calendar-empty";
      empty.setAttribute("role", "presentation");
      monthGrid.append(empty);
    }
    for (let day = 1; day <= daysInMonth; day += 1) {
      const key = getLocalDateKey(new Date(year, month, day, 12));
      monthGrid.append(createDayCell(key, day));
    }
    updateMonthProgress(year, month, daysInMonth);
  }

  function renderYear() {
    const year = viewDate.getFullYear();
    periodLabel.textContent = String(year);
    const currentYear = Number(todayKey.slice(0, 4));
    const currentMonth = Number(todayKey.slice(5, 7)) - 1;
    updateMonthProgress(currentYear, currentMonth, new Date(currentYear, currentMonth + 1, 0).getDate());
    yearGrid.replaceChildren();
    for (let month = 0; month < 12; month += 1) {
      const monthDays = new Date(year, month + 1, 0).getDate();
      const article = document.createElement("article");
      article.className = "daily-year-month";
      const monthButton = document.createElement("button");
      monthButton.className = "daily-year-month-button";
      monthButton.type = "button";
      const monthName = new Intl.DateTimeFormat(undefined, { month: "long" })
        .format(new Date(year, month, 1, 12));
      const count = loginDays.filter((key) => key.startsWith(`${year}-${String(month + 1).padStart(2, "0")}-`)).length;
      monthButton.setAttribute("aria-label", `${monthName}, ${count} visit days. Open month view.`);
      const name = document.createElement("strong");
      name.textContent = monthName;
      const total = document.createElement("span");
      total.textContent = `${count} ${count === 1 ? "visit day" : "visit days"}`;
      monthButton.append(name, total);
      monthButton.addEventListener("click", () => {
        viewDate = new Date(year, month, 1);
        setViewMode("month");
      });

      const miniGrid = document.createElement("div");
      miniGrid.className = "daily-year-mini-grid";
      miniGrid.setAttribute("aria-hidden", "true");
      const firstDay = new Date(year, month, 1).getDay();
      for (let blank = 0; blank < firstDay; blank += 1) {
        const empty = document.createElement("span");
        empty.className = "daily-year-mini-empty";
        miniGrid.append(empty);
      }
      for (let day = 1; day <= monthDays; day += 1) {
        const key = getLocalDateKey(new Date(year, month, day, 12));
        miniGrid.append(createDayCell(key, day, { compact: true }));
      }
      article.append(monthButton, miniGrid);
      yearGrid.append(article);
    }
  }

  function updateMonthProgress(year, month, daysInMonth) {
    const currentMonth = todayKey.slice(0, 7) === `${year}-${String(month + 1).padStart(2, "0")}`;
    const firstOfMonth = `${year}-${String(month + 1).padStart(2, "0")}-01`;
    const monthIsFuture = firstOfMonth > todayKey;
    const eligibleDays = monthIsFuture ? 0 : currentMonth ? Number(todayKey.slice(-2)) : daysInMonth;
    const visitedDays = loginDays.filter((key) => {
      const [loginYear, loginMonth, loginDay] = key.split("-").map(Number);
      return loginYear === year && loginMonth === month + 1 && loginDay <= eligibleDays;
    }).length;
    const percent = eligibleDays ? Math.round((visitedDays / eligibleDays) * 100) : 0;
    const progress = document.querySelector("#daily-month-progress");
    const fill = document.querySelector("#daily-month-progress-fill");
    progress.setAttribute("aria-valuemax", String(Math.max(1, eligibleDays)));
    progress.setAttribute("aria-valuenow", String(visitedDays));
    fill.style.width = `${percent}%`;
    document.querySelector("#daily-month-percent").textContent = `${percent}%`;
    document.querySelector("#daily-month-progress-caption").textContent = `${visitedDays} of ${eligibleDays} ${eligibleDays === 1 ? "day" : "days"} so far`;
    document.querySelector("#daily-month-gentle-note").textContent = monthIsFuture
      ? "This month is still ahead. Your garden will be ready when it begins."
      : "Your visits and quiet days both belong to your story. You can begin again any time.";
    const plant = document.querySelector("#daily-month-plant");
    plant.dataset.growth = percent >= 75 ? "bloom" : percent >= 35 ? "sprout" : "seedling";
    setIcon(plant, percent >= 75 ? "flower" : percent >= 35 ? "leaf" : "tree");
  }

  function renderMilestones() {
    const grid = document.querySelector("#daily-milestone-grid");
    grid.replaceChildren();
    for (const reward of rewardCatalog) {
      const unlockedAt = unlockedRewards.get(reward.key);
      const current = reward.kind === "total" ? currentStats.total : currentStats.currentStreak;
      const article = document.createElement("article");
      article.className = `daily-milestone${unlockedAt ? " is-unlocked" : ""}`;
      const icon = document.createElement("span");
      icon.className = "daily-milestone-icon";
      setIcon(icon, reward.icon);
      const copy = document.createElement("div");
      copy.className = "daily-milestone-copy";
      const name = document.createElement("h3");
      name.textContent = reward.name;
      const requirement = document.createElement("p");
      requirement.textContent = reward.requirement;
      const state = document.createElement("span");
      state.className = "daily-milestone-state";
      state.textContent = unlockedAt
        ? `Kept safe since ${new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(new Date(unlockedAt))}`
        : `${Math.min(current, reward.target)} of ${reward.target}`;
      copy.append(name, requirement, state);
      article.append(icon, copy);
      grid.append(article);
    }
  }

  function setViewMode(mode) {
    viewMode = mode;
    const isMonth = mode === "month";
    monthView.hidden = !isMonth;
    yearView.hidden = isMonth;
    monthToggle.classList.toggle("is-active", isMonth);
    yearToggle.classList.toggle("is-active", !isMonth);
    monthToggle.setAttribute("aria-pressed", String(isMonth));
    yearToggle.setAttribute("aria-pressed", String(!isMonth));
    renderCalendar();
  }

  function renderCalendar() {
    previousButton.setAttribute("aria-label", viewMode === "month" ? "Previous month" : "Previous year");
    nextButton.setAttribute("aria-label", viewMode === "month" ? "Next month" : "Next year");
    if (viewMode === "month") {
      renderMonth();
      if (!selectedDate || selectedDate.slice(0, 7) !== `${viewDate.getFullYear()}-${String(viewDate.getMonth() + 1).padStart(2, "0")}`) {
        setSelectedDayNote(todayKey.slice(0, 7) === `${viewDate.getFullYear()}-${String(viewDate.getMonth() + 1).padStart(2, "0")}` ? todayKey : "");
      }
    } else {
      renderYear();
    }
  }

  function celebrateNewVisit() {
    pendingLoginCelebration = false;
    window.BloomListDailyLoginJustRecorded = false;
    calendarCard.classList.remove("has-new-visit");
    void calendarCard.offsetWidth;
    calendarCard.classList.add("has-new-visit");
    window.setTimeout(() => calendarCard.classList.remove("has-new-visit"), 1300);
  }

  async function loadCalendarData() {
    const currentToday = getLocalDateKey(new Date());
    if (currentToday !== todayKey) {
      const wasCurrentMonth = viewDate.getFullYear() === Number(todayKey.slice(0, 4)) &&
        viewDate.getMonth() === Number(todayKey.slice(5, 7)) - 1;
      const wasCurrentYear = viewDate.getFullYear() === Number(todayKey.slice(0, 4));
      todayKey = currentToday;
      if (viewMode === "month" && wasCurrentMonth || viewMode === "year" && wasCurrentYear) {
        viewDate = new Date();
      }
      selectedDate = "";
    }
    if (!auth?.client || !auth.getUser()) return;
    const request = ++requestNumber;
    calendarRetry.hidden = true;
    monthGrid.setAttribute("aria-busy", "true");
    yearGrid.setAttribute("aria-busy", "true");
    try {
      const pageSize = 1000;
      const days = [];
      for (let offset = 0; ; offset += pageSize) {
        const { data, error } = await auth.client
          .from("daily_logins")
          .select("login_date")
          .order("login_date", { ascending: true })
          .range(offset, offset + pageSize - 1);
        if (error) throw error;
        days.push(...data.map((row) => row.login_date));
        if (data.length < pageSize) break;
      }

      const { data: rewards, error: rewardError } = await auth.client
        .from("daily_login_rewards")
        .select("reward_key,unlocked_at")
        .order("unlocked_at", { ascending: true });
      if (rewardError) throw rewardError;
      if (request !== requestNumber) return;

      loginDays = [...new Set(days)].sort();
      loginDaySet = new Set(loginDays);
      unlockedRewards = new Map(rewards.map((reward) => [reward.reward_key, reward.unlocked_at]));
      currentStats = calculateStats(loginDays);
      document.querySelector("#daily-total-days").textContent = String(currentStats.total);
      document.querySelector("#daily-current-streak").textContent = String(currentStats.currentStreak);
      document.querySelector("#daily-longest-streak").textContent = String(currentStats.longestStreak);
      renderMilestones();
      renderCalendar();
    } catch (error) {
      console.error("Could not load the BloomList daily login calendar.", error);
      if (request === requestNumber) {
        dayNote.textContent = "Your calendar couldn’t load just now. Your saved visits are still safe; check your connection and try again.";
        calendarRetry.hidden = false;
      }
    } finally {
      if (request === requestNumber) {
        monthGrid.removeAttribute("aria-busy");
        yearGrid.removeAttribute("aria-busy");
      }
    }
  }

  previousButton.addEventListener("click", () => {
    viewDate = viewMode === "month"
      ? new Date(viewDate.getFullYear(), viewDate.getMonth() - 1, 1)
      : new Date(viewDate.getFullYear() - 1, viewDate.getMonth(), 1);
    selectedDate = "";
    renderCalendar();
  });
  nextButton.addEventListener("click", () => {
    viewDate = viewMode === "month"
      ? new Date(viewDate.getFullYear(), viewDate.getMonth() + 1, 1)
      : new Date(viewDate.getFullYear() + 1, viewDate.getMonth(), 1);
    selectedDate = "";
    renderCalendar();
  });
  monthToggle.addEventListener("click", () => setViewMode("month"));
  yearToggle.addEventListener("click", () => setViewMode("year"));
  calendarRetry.addEventListener("click", loadCalendarData);
  loginRetry.addEventListener("click", () => { void auth.recordDailyLogin(); });
  window.addEventListener("hashchange", () => {
    if (window.location.hash === "#daily-login-calendar") {
      if (pendingLoginCelebration) celebrateNewVisit();
      void loadCalendarData();
    }
  });
  document.addEventListener("bloomlist:daily-login-recorded", () => {
    pendingLoginCelebration = true;
    if (window.location.hash === "#daily-login-calendar") {
      celebrateNewVisit();
      void loadCalendarData();
    }
  });
  document.addEventListener("bloomlist:calendar-reminders-updated", renderCalendar);

  renderCalendar();
  if (window.location.hash === "#daily-login-calendar") {
    if (pendingLoginCelebration) celebrateNewVisit();
    void loadCalendarData();
  }
})();
