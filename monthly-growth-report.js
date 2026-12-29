(() => {
  const auth = window.BloomListAuth;
  const $ = (selector) => document.querySelector(selector);
  const form = $("#monthly-growth-controls");
  const status = $("#monthly-growth-status");
  const yearInput = $("#monthly-growth-year");
  const monthInput = $("#monthly-growth-month");
  const monthNames = Array.from({ length: 12 }, (_, index) =>
    new Intl.DateTimeFormat(undefined, { month: "long" }).format(new Date(2020, index, 1)));
  const svgNamespace = "http://www.w3.org/2000/svg";
  let requestId = 0;

  if (!auth?.client || !auth.getUser()) {
    throw new Error("The monthly growth report requires an authenticated BloomList account.");
  }

  function localDateKey(date) {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
  }

  function formatDate(dateKey) {
    const [year, month, day] = dateKey.split("-").map(Number);
    return new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(new Date(year, month - 1, day, 12));
  }

  function formatMonth(year, month) {
    return `${monthNames[month - 1]} ${year}`;
  }

  function monthRange(year, month) {
    const start = new Date(year, month - 1, 1);
    const next = new Date(year, month, 1);
    const previous = new Date(year, month - 2, 1);
    return {
      startKey: localDateKey(start),
      endKey: localDateKey(next),
      previousStartKey: localDateKey(previous),
      startTimestamp: start.toISOString(),
      endTimestamp: next.toISOString(),
      endDate: localDateKey(new Date(year, month, 0)),
      previous: { year: previous.getFullYear(), month: previous.getMonth() + 1 },
    };
  }

  function setStatus(message, isError = false) {
    status.textContent = message;
    status.classList.toggle("is-error", isError);
  }

  function clearReport() {
    $("#monthly-growth-stats").replaceChildren();
    $("#monthly-growth-comparison").replaceChildren();
    $("#monthly-growth-achievements").replaceChildren();
    $("#monthly-growth-goals").replaceChildren();
    $("#monthly-growth-completed-milestones").replaceChildren();
    $("#monthly-growth-upcoming-milestones").replaceChildren();
    $("#monthly-growth-reflections").replaceChildren();
    $("#monthly-growth-period").textContent = "";
    $("#monthly-growth-achievements-empty").hidden = false;
    $("#monthly-growth-goals-empty").hidden = false;
    $("#monthly-growth-completed-milestones-empty").hidden = false;
    $("#monthly-growth-upcoming-milestones-empty").hidden = false;
    $("#monthly-growth-reflections-empty").hidden = false;
  }

  function statValue(activities, logins, kind) {
    if (kind === "tasks") {
      return activities.filter((activity) => activity.activity_type === "task_completed").length;
    }
    if (kind === "logins") return new Set(logins.map((login) => login.login_date)).size;
    if (kind === "focus") {
      return activities.filter((activity) => activity.activity_type === "focus_session")
        .reduce((sum, activity) => sum + Math.max(0, Number(activity.payload?.duration_ms) || 0), 0);
    }
    if (kind === "xp") {
      return activities.filter((activity) => activity.activity_type === "xp_earned")
        .reduce((sum, activity) => sum + (Number(activity.payload?.amount) || 0), 0);
    }
    if (kind === "achievements") {
      return activities.filter((activity) => activity.activity_type === "achievement_unlocked").length;
    }
    return 0;
  }

  function progressRowsByGoal(rows) {
    const grouped = new Map();
    for (const row of rows) {
      const entries = grouped.get(row.goal_id) || [];
      entries.push(row);
      grouped.set(row.goal_id, entries);
    }
    for (const entries of grouped.values()) {
      entries.sort((left, right) => Date.parse(left.recorded_at) - Date.parse(right.recorded_at));
    }
    return grouped;
  }

  function progressAsOf(rows, timestamp) {
    let progress = null;
    for (const row of rows) {
      if (Date.parse(row.recorded_at) > timestamp) break;
      progress = Number(row.progress);
    }
    return progress;
  }

  function goalProgressSeries(goal, historyRows, year, month) {
    const created = new Date(goal.created_at);
    const values = [];
    for (let index = 0; index < month; index += 1) {
      const monthEnd = new Date(year, index + 1, 0, 23, 59, 59, 999);
      if (created > monthEnd) {
        values.push(null);
        continue;
      }
      const savedProgress = progressAsOf(historyRows, monthEnd.getTime());
      values.push(savedProgress === null ? 0 : savedProgress);
    }
    return values;
  }

  function createStatCard(label, value, note, iconId) {
    const card = document.createElement("article");
    card.className = "monthly-growth-stat";
    const icon = document.createElement("span");
    icon.className = "monthly-growth-stat-icon";
    icon.setAttribute("aria-hidden", "true");
    const iconSvg = document.createElementNS(svgNamespace, "svg");
    iconSvg.classList.add("pixel-icon");
    const use = document.createElementNS(svgNamespace, "use");
    use.setAttribute("href", `pixel-art-icons.svg?v=2#${iconId}`);
    iconSvg.append(use);
    icon.append(iconSvg);
    const title = document.createElement("span");
    title.className = "monthly-growth-stat-label";
    title.textContent = label;
    const amount = document.createElement("strong");
    amount.className = "monthly-growth-stat-value";
    amount.textContent = value;
    const detail = document.createElement("small");
    detail.textContent = note;
    card.append(icon, title, amount, detail);
    return card;
  }

  function formatFocusHours(milliseconds) {
    const hours = milliseconds / 3_600_000;
    if (hours === 0) return "0 hr";
    return `${Number(hours.toFixed(1))} hr`;
  }

  function formatDurationDelta(milliseconds) {
    const minutes = Math.round(Math.abs(milliseconds) / 60_000);
    if (minutes < 60) return `${minutes} min`;
    const hours = Math.floor(minutes / 60);
    return minutes % 60 ? `${hours} hr ${minutes % 60} min` : `${hours} hr`;
  }

  function signedDelta(current, previous, formatter = String) {
    const difference = current - previous;
    const sign = difference > 0 ? "+" : difference < 0 ? "−" : "";
    return `${sign}${formatter(Math.abs(difference))}`;
  }

  function renderComparison(current, previous, currentGoalProgress, previousGoalProgress) {
    const rows = [
      ["Tasks completed", current.tasks, previous.tasks],
      ["Login days", current.logins, previous.logins],
      ["Focus hours", current.focus, previous.focus, formatFocusHours],
      ["XP earned", current.xp, previous.xp],
      ["Achievements", current.achievements, previous.achievements],
      ["Goals moved forward", currentGoalProgress, previousGoalProgress],
    ];
    const container = $("#monthly-growth-comparison");
    container.replaceChildren(...rows.map(([label, thisMonth, lastMonth, formatter = String]) => {
      const item = document.createElement("article");
      item.className = "monthly-growth-comparison-item";
      const name = document.createElement("span");
      name.textContent = label;
      const values = document.createElement("strong");
      values.textContent = `${formatter(thisMonth)} · ${signedDelta(thisMonth, lastMonth, formatter)} vs ${formatter(lastMonth)}`;
      item.append(name, values);
      return item;
    }));
  }

  function renderAchievements(activities) {
    const achievements = activities.filter((activity) => activity.activity_type === "achievement_unlocked")
      .sort((left, right) => left.local_date.localeCompare(right.local_date));
    const empty = $("#monthly-growth-achievements-empty");
    const list = $("#monthly-growth-achievements");
    empty.hidden = achievements.length > 0;
    list.replaceChildren(...achievements.map((achievement) => {
      const item = document.createElement("li");
      const icon = document.createElementNS(svgNamespace, "svg");
      icon.classList.add("pixel-icon");
      icon.setAttribute("aria-hidden", "true");
      const use = document.createElementNS(svgNamespace, "use");
      use.setAttribute("href", "pixel-art-icons.svg?v=2#trophy");
      icon.append(use);
      const title = document.createElement("strong");
      title.textContent = achievement.title;
      const date = document.createElement("time");
      date.dateTime = achievement.local_date;
      date.textContent = formatDate(achievement.local_date);
      item.append(icon, title, date);
      return item;
    }));
  }

  function addGoalProgressTrack(card, progress, title) {
    const track = document.createElement("div");
    track.className = "goal-progress-track";
    track.setAttribute("role", "progressbar");
    track.setAttribute("aria-label", `${title} progress as of report month`);
    track.setAttribute("aria-valuemin", "0");
    track.setAttribute("aria-valuemax", "100");
    track.setAttribute("aria-valuenow", String(progress));
    const fill = document.createElement("span");
    fill.style.width = `${progress}%`;
    track.append(fill);
    return track;
  }

  function createGoalChart(goal, values, year) {
    const chart = document.createElement("div");
    chart.className = "monthly-goal-chart";
    const svg = document.createElementNS(svgNamespace, "svg");
    const width = 360;
    const height = 150;
    const left = 28;
    const right = 350;
    const top = 14;
    const bottom = 112;
    const step = values.length > 1 ? (right - left) / (values.length - 1) : 0;
    svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
    svg.setAttribute("role", "group");
    svg.setAttribute("aria-label", `${goal.title} progress during ${year} through ${monthNames[values.length - 1] || "the selected month"}. Focus or hover over a point for its value.`);

    for (const level of [0, 25, 50, 75, 100]) {
      const y = bottom - (level / 100) * (bottom - top);
      const line = document.createElementNS(svgNamespace, "line");
      line.setAttribute("x1", String(left));
      line.setAttribute("x2", String(right));
      line.setAttribute("y1", String(y));
      line.setAttribute("y2", String(y));
      line.setAttribute("class", "monthly-goal-chart-grid");
      svg.append(line);
      const axisLabel = document.createElementNS(svgNamespace, "text");
      axisLabel.setAttribute("x", "2");
      axisLabel.setAttribute("y", String(y + 3));
      axisLabel.setAttribute("class", "monthly-goal-chart-month");
      axisLabel.textContent = `${level}%`;
      svg.append(axisLabel);
    }

    const segments = [];
    let currentSegment = [];
    values.forEach((value, index) => {
      if (value === null) {
        if (currentSegment.length) segments.push(currentSegment);
        currentSegment = [];
        return;
      }
      currentSegment.push({ value, index, x: left + step * index, y: bottom - (value / 100) * (bottom - top) });
    });
    if (currentSegment.length) segments.push(currentSegment);

    for (const segment of segments) {
      if (segment.length > 1) {
        const path = document.createElementNS(svgNamespace, "polyline");
        path.setAttribute("points", segment.map((point) => `${point.x},${point.y}`).join(" "));
        path.setAttribute("class", "monthly-goal-chart-line");
        svg.append(path);
      }
      for (const point of segment) {
        const circle = document.createElementNS(svgNamespace, "circle");
        const monthLabel = monthNames[point.index];
        const label = `${monthLabel} ${year}: ${point.value}%`;
        circle.setAttribute("cx", String(point.x));
        circle.setAttribute("cy", String(point.y));
        circle.setAttribute("r", "4");
        circle.setAttribute("class", "monthly-goal-chart-point");
        circle.setAttribute("tabindex", "0");
        circle.setAttribute("role", "img");
        circle.setAttribute("aria-label", label);
        const title = document.createElementNS(svgNamespace, "title");
        title.textContent = label;
        circle.append(title);
        svg.append(circle);
      }
    }

    values.forEach((value, index) => {
      const label = document.createElementNS(svgNamespace, "text");
      label.setAttribute("x", String(left + step * index));
      label.setAttribute("y", "137");
      label.setAttribute("text-anchor", values.length === 1 ? "start" : "middle");
      label.setAttribute("class", "monthly-goal-chart-month");
      label.textContent = monthNames[index].slice(0, 3);
      svg.append(label);
    });
    chart.append(svg);
    return chart;
  }

  function goalChangeThisMonth(goal, history, range) {
    const currentEnd = new Date(range.endTimestamp).getTime() - 1;
    const previousEnd = new Date(range.startTimestamp).getTime() - 1;
    const current = progressAsOf(history, currentEnd);
    const previous = progressAsOf(history, previousEnd);
    const created = new Date(goal.created_at);
    if (created >= new Date(range.endTimestamp) || current === null) return { current: 0, previous: 0, delta: 0 };
    return { current, previous: previous ?? 0, delta: current - (previous ?? 0) };
  }

  function goalStatusAsOf(goal, asOfTimestamp) {
    const createdAt = Date.parse(goal.created_at);
    if (createdAt > asOfTimestamp) return "Not yet started";
    if (goal.archived_at && Date.parse(goal.archived_at) <= asOfTimestamp) return "Archived";
    if (goal.completed_at && Date.parse(goal.completed_at) <= asOfTimestamp) return "Completed";
    return "Active";
  }

  function createGoalProgressCard(goal, historyRows, year, month, range, asOfTimestamp) {
    const series = goalProgressSeries(goal, historyRows, year, month);
    const progress = series[series.length - 1] ?? 0;
    const change = goalChangeThisMonth(goal, historyRows, range);
    const card = document.createElement("article");
    card.className = "monthly-growth-goal-card";
    const heading = document.createElement("header");
    const title = document.createElement("h3");
    title.textContent = goal.title;
    const badge = document.createElement("span");
    const status = goalStatusAsOf(goal, asOfTimestamp);
    badge.className = `goal-status${status === "Completed" ? " is-completed" : status === "Archived" ? " is-archived" : ""}`;
    badge.textContent = status;
    heading.append(title, badge);
    const description = document.createElement("p");
    description.className = "monthly-growth-goal-description";
    description.textContent = goal.description || goal.category;
    const progressLabel = document.createElement("div");
    progressLabel.className = "monthly-growth-goal-progress-label";
    const percent = document.createElement("strong");
    percent.textContent = `${progress}%`;
    const delta = document.createElement("span");
    const deltaSign = change.delta > 0 ? "+" : "";
    delta.textContent = `${deltaSign}${change.delta}% this month`;
    progressLabel.append(percent, delta);
    card.append(heading, description, progressLabel, addGoalProgressTrack(card, progress, goal.title));
    const chartHeading = document.createElement("h4");
    chartHeading.textContent = `Progress by month · ${formatMonth(year, month)}`;
    card.append(chartHeading, createGoalChart(goal, series, year));
    return { card, change };
  }

  function createMilestoneTimelineItem(milestone, goalTitles, kind) {
    const item = document.createElement("li");
    item.className = `monthly-growth-timeline-item is-${kind}`;
    const mark = document.createElement("span");
    mark.className = "monthly-growth-timeline-mark";
    mark.setAttribute("aria-hidden", "true");
    const icon = document.createElementNS(svgNamespace, "svg");
    icon.classList.add("pixel-icon");
    const use = document.createElementNS(svgNamespace, "use");
    use.setAttribute("href", `pixel-art-icons.svg?v=2#${kind === "completed" ? "flower" : "sparkle"}`);
    icon.append(use);
    mark.append(icon);
    const body = document.createElement("div");
    body.className = "monthly-growth-timeline-copy";
    const title = document.createElement("strong");
    title.textContent = milestone.title;
    const details = document.createElement("span");
    const dateKey = kind === "completed"
      ? localDateKey(new Date(milestone.completed_at))
      : milestone.target_date;
    const goalTitle = goalTitles.get(milestone.goal_id) || "Yearly goal";
    details.textContent = `${goalTitle} · ${kind === "completed" ? "Completed" : "Target"} ${formatDate(dateKey)}`;
    body.append(title, details);
    item.append(mark, body);
    return item;
  }

  function renderMilestones(milestones, goals, range, asOfTimestamp) {
    const goalTitles = new Map(goals.map((goal) => [goal.id, goal.title]));
    const completed = milestones.filter((milestone) => milestone.completed && milestone.completed_at)
      .filter((milestone) => {
        const dateKey = localDateKey(new Date(milestone.completed_at));
        return dateKey >= range.startKey && dateKey < range.endKey;
      })
      .sort((left, right) => left.completed_at.localeCompare(right.completed_at));
    const upcoming = milestones.filter((milestone) => milestone.target_date > range.endDate)
      .filter((milestone) => {
        if (milestone.completed && !milestone.completed_at) return false;
        return !milestone.completed_at || Date.parse(milestone.completed_at) > asOfTimestamp;
      })
      .sort((left, right) => left.target_date.localeCompare(right.target_date));
    const completedList = $("#monthly-growth-completed-milestones");
    const upcomingList = $("#monthly-growth-upcoming-milestones");
    completedList.replaceChildren(...completed.map((milestone) =>
      createMilestoneTimelineItem(milestone, goalTitles, "completed")));
    upcomingList.replaceChildren(...upcoming.map((milestone) =>
      createMilestoneTimelineItem(milestone, goalTitles, "upcoming")));
    $("#monthly-growth-completed-milestones-empty").hidden = completed.length > 0;
    $("#monthly-growth-upcoming-milestones-empty").hidden = upcoming.length > 0;
  }

  function renderReflections(journals) {
    const entries = journals.filter((journal) =>
      [journal.reflection, journal.learned, journal.went_well, journal.improve].some((value) => value?.trim()));
    const container = $("#monthly-growth-reflections");
    container.replaceChildren(...entries.map((journal) => {
      const card = document.createElement("article");
      card.className = "monthly-growth-reflection";
      const heading = document.createElement("h3");
      heading.textContent = formatDate(journal.journal_date);
      card.append(heading);
      for (const [label, field] of [
        ["Reflection", "reflection"],
        ["What I learned", "learned"],
        ["What went well", "went_well"],
        ["What I want to improve", "improve"],
      ]) {
        if (!journal[field]?.trim()) continue;
        const note = document.createElement("p");
        const name = document.createElement("strong");
        name.textContent = `${label}: `;
        note.append(name, document.createTextNode(journal[field]));
        card.append(note);
      }
      return card;
    }));
    $("#monthly-growth-reflections-empty").hidden = entries.length > 0;
  }

  function renderOverview(currentActivities, previousActivities, currentLogins, previousLogins, goals, progressMap, range, year, month, asOfTimestamp) {
    const current = {
      tasks: statValue(currentActivities, currentLogins, "tasks"),
      logins: statValue(currentActivities, currentLogins, "logins"),
      focus: statValue(currentActivities, currentLogins, "focus"),
      xp: statValue(currentActivities, currentLogins, "xp"),
      achievements: statValue(currentActivities, currentLogins, "achievements"),
    };
    const previous = {
      tasks: statValue(previousActivities, previousLogins, "tasks"),
      logins: statValue(previousActivities, previousLogins, "logins"),
      focus: statValue(previousActivities, previousLogins, "focus"),
      xp: statValue(previousActivities, previousLogins, "xp"),
      achievements: statValue(previousActivities, previousLogins, "achievements"),
    };
    let goalsProgressed = 0;
    let previousGoalsProgressed = 0;
    const goalCards = goals.map((goal) => {
      const history = progressMap.get(goal.id) || [];
      const previousReportMonth = range.previous.month === 12 ? 12 : range.previous.month;
      const currentSeries = goalProgressSeries(goal, history, year, month);
      const previousSeries = goalProgressSeries(goal, history,
        range.previous.year, previousReportMonth);
      const currentValue = currentSeries[currentSeries.length - 1];
      const previousValue = previousSeries[previousSeries.length - 1];
      if (currentValue !== null && currentValue !== undefined &&
          currentValue > (previousValue ?? 0)) goalsProgressed += 1;
      if (previousValue !== null && previousValue !== undefined &&
          previousSeries.length > 1 && previousSeries[previousSeries.length - 2] !== null &&
          previousValue > previousSeries[previousSeries.length - 2]) previousGoalsProgressed += 1;
      return createGoalProgressCard(goal, history, year, month, range, asOfTimestamp);
    });
    const stats = $("#monthly-growth-stats");
    const goalIcon = "trophy";
    const focusSnapshot = window.BloomListFocus?.getSnapshot?.() || null;
    const focusSessionsCount = currentActivities.filter((activity) => activity.activity_type === "focus_session").length;
    const focusDetailParts = [`${focusSessionsCount} focus sessions`];
    if (focusSnapshot && focusSnapshot.totalBreakMs > 0) {
      focusDetailParts.push(`${Math.round(focusSnapshot.totalBreakMs / 60_000)}m break`);
    }
    if (focusSnapshot && focusSnapshot.tasksCompletedDuringFocus > 0) {
      focusDetailParts.push(`${focusSnapshot.tasksCompletedDuringFocus} task wins`);
    }
    if (focusSnapshot && focusSnapshot.attemptedDistractions > 0) {
      focusDetailParts.push(`${focusSnapshot.attemptedDistractions} distractions noted`);
    }
    stats.replaceChildren(
      createStatCard("Tasks completed", String(current.tasks), "Finished quests", "checklist"),
      createStatCard("Login days", String(current.logins), "Days you stopped by", "calendar"),
      createStatCard("Focus hours", formatFocusHours(current.focus), focusDetailParts.join(" · "), "clock"),
      createStatCard("XP earned", String(current.xp), "Experience collected", "sparkle"),
      createStatCard("Achievements", String(current.achievements), "Badges unlocked this month", goalIcon),
      createStatCard("Goals progressed", String(goalsProgressed), "Goals that moved forward", "chart"),
    );
    $("#monthly-growth-period").textContent =
      `${formatMonth(year, month)} · compared with ${formatMonth(range.previous.year, range.previous.month)}`;
    renderComparison(current, previous, goalsProgressed, previousGoalsProgressed);
    renderAchievements(currentActivities);
    $("#monthly-growth-goals-empty").hidden = goals.length > 0;
    const goalList = $("#monthly-growth-goals");
    goalList.replaceChildren(...goalCards.map((entry) => entry.card));
    return { goalsProgressed, previousGoalsProgressed };
  }

  function renderReport(data, year, month, range) {
    const isCurrentMonth = range.startKey <= localDateKey(new Date()) && localDateKey(new Date()) < range.endKey;
    const periodEnd = isCurrentMonth ? localDateKey(new Date()) : range.endDate;
    const asOfTimestamp = isCurrentMonth ? Date.now() : Date.parse(range.endTimestamp) - 1;
    const currentActivities = data.activities.filter((item) =>
      item.local_date >= range.startKey && item.local_date < range.endKey && item.local_date <= periodEnd);
    const previousActivities = data.activities.filter((item) =>
      item.local_date >= range.previousStartKey && item.local_date < range.startKey);
    const currentLogins = data.logins.filter((item) =>
      item.login_date >= range.startKey && item.login_date < range.endKey && item.login_date <= periodEnd);
    const previousLogins = data.logins.filter((item) =>
      item.login_date >= range.previousStartKey && item.login_date < range.startKey);
    const milestones = data.milestones;
    const progressMap = progressRowsByGoal(data.progress);
    renderOverview(currentActivities, previousActivities, currentLogins, previousLogins,
      data.goals, progressMap, range, year, month, asOfTimestamp);
    renderMilestones(milestones, data.goals, { ...range, endDate: periodEnd }, asOfTimestamp);
    renderReflections(data.journals);
    setStatus(`Showing your saved progress for ${formatMonth(year, month)}${isCurrentMonth ? ` through ${formatDate(periodEnd)}` : ""}.`);
  }

  async function loadReport() {
    const year = Number(yearInput.value);
    const month = Number(monthInput.value);
    if (!Number.isInteger(year) || year < 1900 || year > 9999 ||
        !Number.isInteger(month) || month < 1 || month > 12) {
      setStatus("Choose a valid year and month to view your report.", true);
      return;
    }
    const request = ++requestId;
    const user = auth.getUser();
    if (!user?.id) {
      setStatus("Sign in to view your private growth report.", true);
      return;
    }
    const range = monthRange(year, month);
    clearReport();
    setStatus(`Gathering your saved records for ${formatMonth(year, month)}…`);
    $("#monthly-growth-refresh").disabled = true;
    try {
      const [activityResult, loginResult, journalResult, goalResult] = await Promise.all([
        auth.client.from("daily_activity")
          .select("id,user_id,activity_type,local_date,occurred_at,title,payload")
          .eq("user_id", user.id)
          .gte("local_date", range.previousStartKey)
          .lt("local_date", range.endKey)
          .order("occurred_at", { ascending: true }),
        auth.client.from("daily_logins")
          .select("user_id,login_date")
          .eq("user_id", user.id)
          .gte("login_date", range.previousStartKey)
          .lt("login_date", range.endKey),
        auth.client.from("daily_journals")
          .select("user_id,journal_date,reflection,learned,went_well,improve")
          .eq("user_id", user.id)
          .gte("journal_date", range.startKey)
          .lt("journal_date", range.endKey)
          .order("journal_date", { ascending: true }),
        auth.client.from("yearly_goals")
          .select("id,user_id,target_year,title,description,category,progress,status,created_at,target_date,completed_at,archived_at")
          .eq("user_id", user.id)
          .eq("target_year", year)
          .order("created_at", { ascending: true }),
      ]);
      for (const result of [activityResult, loginResult, journalResult, goalResult]) {
        if (result.error) throw result.error;
      }
      const goals = goalResult.data || [];
      const goalIds = goals.map((goal) => goal.id);
      let progress = [];
      let milestones = [];
      if (goalIds.length > 0) {
        const [progressResult, milestoneResult] = await Promise.all([
          auth.client.from("goal_progress_history")
            .select("user_id,goal_id,progress,recorded_at")
            .eq("user_id", user.id)
            .in("goal_id", goalIds)
            .lt("recorded_at", range.endTimestamp)
            .order("recorded_at", { ascending: true }),
          auth.client.from("goal_milestones")
            .select("user_id,id,goal_id,title,target_date,completed,completed_at")
            .eq("user_id", user.id)
            .in("goal_id", goalIds),
        ]);
        if (progressResult.error) throw progressResult.error;
        if (milestoneResult.error) throw milestoneResult.error;
        progress = progressResult.data || [];
        milestones = milestoneResult.data || [];
      }
      if (request !== requestId) return;
      renderReport({
        activities: activityResult.data || [],
        logins: loginResult.data || [],
        journals: journalResult.data || [],
        goals,
        progress,
        milestones,
      }, year, month, range);
    } catch (error) {
      if (request !== requestId) return;
      console.error("Could not load the monthly growth report.", error);
      setStatus("Your monthly report could not load. Check your connection and Supabase setup, then try again.", true);
    } finally {
      if (request === requestId) $("#monthly-growth-refresh").disabled = false;
    }
  }

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    void loadReport();
  });
  monthInput.addEventListener("change", () => { void loadReport(); });
  yearInput.addEventListener("change", () => { void loadReport(); });
  window.addEventListener("hashchange", () => {
    if (window.location.hash === "#monthly-growth-report") void loadReport();
  });

  const today = new Date();
  yearInput.value = String(today.getFullYear());
  monthInput.value = String(today.getMonth() + 1);
  if (window.location.hash === "#monthly-growth-report") void loadReport();
})();
