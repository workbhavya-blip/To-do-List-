(() => {
  const FOCUS_CHAPTER = "focus-clock";
  const SAMPLE_APPS = ["Instagram", "Netflix", "TikTok", "YouTube"];

  const focusChapterSteps = [
    {
      chapter: FOCUS_CHAPTER,
      chapterLabel: "NEW CHAPTER · FOCUS CLOCK",
      route: "focus-room",
      target: ".focus-timer-card",
      title: "Focus Clock & Distraction Control",
      message: "Sometimes Instagram, Netflix and other apps can steal our attention! Let's learn how to make time for the things that matter while still enjoying our breaks.",
      expression: "happy",
      demo: "intro",
    },
    {
      chapter: FOCUS_CHAPTER,
      chapterLabel: "FOCUS CLOCK · STEP 1 OF 10",
      route: "my-tasks",
      target: ".list-panel",
      title: "1. Open My Tasks",
      message: "Start in My Tasks. This is where your daily little quests live before you pick one to focus on.",
      expression: "curious",
      demo: "none",
    },
    {
      chapter: FOCUS_CHAPTER,
      chapterLabel: "FOCUS CLOCK · STEP 2 OF 10",
      route: "my-tasks",
      target: "#task-list .task-item",
      fallbackTarget: "#add-form",
      title: "2. Select a task",
      message: "Pick one task to give your attention to right now. If your list is empty, add a tiny task here—just one is enough.",
      expression: "happy",
      demo: "none",
    },
    {
      chapter: FOCUS_CHAPTER,
      chapterLabel: "FOCUS CLOCK · STEP 3 OF 10",
      route: "focus-room",
      target: "#focus-duration",
      title: "3. Assign a focus duration",
      message: "Choose a focus length that feels kind today. Practise picking a sample focus duration below—nothing changes in your real timer.",
      expression: "curious",
      demo: "focus-duration",
    },
    {
      chapter: FOCUS_CHAPTER,
      chapterLabel: "FOCUS CLOCK · STEP 4 OF 10",
      route: "focus-room",
      target: "[data-focus-mode=\"break\"]",
      title: "4. Choose a break duration",
      message: "Rest helps your focus stay steady. Pick how long your sample break should be after each focus session.",
      expression: "calm",
      demo: "break-duration",
    },
    {
      chapter: FOCUS_CHAPTER,
      chapterLabel: "FOCUS CLOCK · STEP 5 OF 10",
      route: "focus-room",
      target: ".focus-parking-card",
      title: "5. Select distracting apps",
      message: "Try selecting apps you would pause during Focus Mode. On Android, these choices will guide app restrictions once native permissions are available. This web walkthrough is a safe preview—no apps are blocked.",
      expression: "curious",
      demo: "apps",
    },
    {
      chapter: FOCUS_CHAPTER,
      chapterLabel: "FOCUS CLOCK · STEP 6 OF 10",
      route: "focus-room",
      target: "#focus-start",
      title: "6. Start the Focus Clock",
      message: "When you are ready, press Start focus on the real timer. Try starting the sample Focus Clock below to see how it feels.",
      expression: "happy",
      demo: "start-focus",
    },
    {
      chapter: FOCUS_CHAPTER,
      chapterLabel: "FOCUS CLOCK · STEP 7 OF 10",
      route: "focus-room",
      target: "#focus-countdown",
      title: "7. Focus Mode activates",
      message: "While Focus Mode runs, your countdown ticks gently and you can park distracting thoughts for later. In the native Android app, your selected distracting apps stay paused until break time.",
      expression: "calm",
      demo: "focus-active",
    },
    {
      chapter: FOCUS_CHAPTER,
      chapterLabel: "FOCUS CLOCK · STEP 8 OF 10",
      route: "focus-room",
      target: "[data-focus-mode=\"break\"]",
      title: "8. Enter Break Mode",
      message: "When focus finishes—or whenever you need a breather—switch to Gentle break. Try entering Break Mode in the sample preview below.",
      expression: "happy",
      demo: "enter-break",
    },
    {
      chapter: FOCUS_CHAPTER,
      chapterLabel: "FOCUS CLOCK · STEP 9 OF 10",
      route: "focus-room",
      target: ".focus-mode-tabs",
      title: "9. Enjoy your apps on break",
      message: "During Break Mode, the sample countdown switches to your rest timer and your selected apps become available again so you can truly unwind.",
      expression: "celebrating",
      demo: "break-active",
    },
    {
      chapter: FOCUS_CHAPTER,
      chapterLabel: "FOCUS CLOCK · STEP 10 OF 10",
      route: "focus-room",
      target: "#focus-start",
      title: "10. Resume the next focus session",
      message: "Feeling refreshed? Return to Focus Mode and start your next session whenever you are ready. Practise resuming below.",
      expression: "happy",
      demo: "resume-focus",
    },
    {
      chapter: FOCUS_CHAPTER,
      chapterLabel: "FOCUS CLOCK · ANDROID PERMISSIONS",
      route: "focus-room",
      target: ".focus-info-card",
      title: "About Android permissions",
      message: "Real app blocking is not active in this web version yet. On Android, BloomList will ask for explicit consent and system permissions before pausing any apps.",
      expression: "curious",
      demo: "permissions",
    },
    {
      chapter: FOCUS_CHAPTER,
      chapterLabel: "FOCUS CLOCK · COMPLETE",
      route: "focus-room",
      target: ".focus-timer-card",
      title: "You’re ready to focus gently",
      message: "You're ready! Remember, you don't have to be productive every second. Let's focus a little, take a break, and grow together!",
      expression: "celebrating",
      demo: "complete",
      ctaLabel: "Let's Start My First Focus Session!",
      ctaRoute: "focus-room",
    },
  ];

  const allSteps = [
    {
      route: "today",
      target: ".daily-dashboard",
      title: "Your garden at a glance",
      message: "Today gathers your daily challenge and progress. Every finished task earns 20 XP; each 100 XP grows your level.",
      expression: "curious",
    },
    {
      route: "brain-dump",
      target: "#brain-add-form",
      title: "Set a thought down",
      message: "Brain Dump is a safe place for ideas and reminders. Capture a thought now, then turn it into a task whenever you’re ready.",
      expression: "calm",
    },
    {
      route: "my-tasks",
      target: "#add-form",
      title: "Choose your next little quest",
      message: "Add a task here, then give it a due date, priority, or routine. You can also split a task into smaller steps.",
      expression: "happy",
    },
    ...focusChapterSteps,
    {
      route: "my-forest",
      target: ".forest-current-card",
      title: "Watch your forest grow",
      message: "Your completed tasks help trees grow here. Every five tasks grow a tree, and grown trees can give you fruit to collect.",
      expression: "celebrating",
    },
    {
      route: "fruit-shop",
      target: "#forest-shop",
      title: "A little treat for your garden",
      message: "Spend collected fruit on garden backgrounds, decorations, tree species, and companion accessories. Your unlocked items stay yours.",
      expression: "happy",
    },
    {
      route: "my-companion",
      target: "#moss-wardrobe-items",
      title: "Dress me up!",
      message: "Choose Moss’s colors, browse the wardrobe, and equip anything you’ve unlocked. Changing an outfit never costs extra fruit.",
      expression: "celebrating",
    },
    {
      route: "achievements",
      target: "#achievement-grid",
      title: "Celebrate your own milestones",
      message: "Your achievement gallery remembers personal wins from tasks, focus sessions, and your forest. There are no streaks or comparisons.",
      expression: "celebrating",
    },
    {
      route: "yearly-goals",
      target: ".quest-board",
      title: "Grow your bigger dreams gently",
      message: "Choose a goal for any year, break it into milestones, track progress, and add reminders that can be changed whenever life shifts.",
      expression: "curious",
    },
    {
      route: "monthly-growth-report",
      target: ".monthly-growth-overview",
      title: "See how your garden grew",
      message: "Your Monthly Growth Report gathers saved tasks, focus sessions, login days, XP, achievements, goal progress, milestones, and journal notes. Choose an earlier month whenever you want to look back.",
      expression: "happy",
    },
    {
      route: "motivation-vault",
      target: ".vault-featured-card",
      title: "Keep a kind voice close",
      message: "Your Motivation Vault is a private shelf for real recordings from people and moments that matter. Play one whenever you need a gentle reminder that you don't have to take every step at once.",
      expression: "calm",
    },
    {
      route: "daily-login-calendar",
      target: ".daily-calendar-card",
      title: "Keep a gentle visit journal",
      message: "Your calendar records one visit per local day when you sign in. Browse months or the year, and collect login keepsakes that never disappear. Quiet days are always okay.",
      expression: "happy",
    },
    {
      route: "profile",
      target: "#profile-open",
      title: "Your settings live in My profile",
      message: "This is a profile and preferences menu, not a separate tab. Use it for your account, Help & Tutorials, and personal settings whenever you need them.",
      expression: "curious",
    },
  ];

  const app = document.querySelector("#bloomlist-app");
  const layer = document.querySelector("#guided-tour");
  const spotlight = document.querySelector("#guided-tour-spotlight");
  const guide = document.querySelector("#guided-tour-moss");
  const panel = document.querySelector("#guided-tour-panel");
  const label = document.querySelector("#guided-tour-label");
  const chapterBadge = document.querySelector("#guided-tour-chapter");
  const title = document.querySelector("#guided-tour-title");
  const message = document.querySelector("#guided-tour-message");
  const destination = document.querySelector("#guided-tour-destination");
  const interactive = document.querySelector("#guided-tour-interactive");
  const ctaButton = document.querySelector("#guided-tour-cta");
  const stepCount = document.querySelector("#guided-tour-step");
  const progress = document.querySelector("#guided-tour-progress");
  const progressFill = document.querySelector("#guided-tour-progress-fill");
  const backButton = document.querySelector("#guided-tour-back");
  const pauseButton = document.querySelector("#guided-tour-pause");
  const nextButton = document.querySelector("#guided-tour-next");
  const closeButton = document.querySelector("#guided-tour-close");
  const skipButton = document.querySelector("#guided-tour-skip");
  const startButton = document.querySelector("#guided-tour-start");
  const navLinks = [...document.querySelectorAll("[data-page-link]")];
  const originalMoss = document.querySelector("#companion-character");
  const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  if (!app || !layer || !spotlight || !guide || !panel || !originalMoss || !interactive || !ctaButton) {
    throw new Error("BloomList guided tour markup is incomplete.");
  }

  const moss = originalMoss.cloneNode(true);
  moss.removeAttribute("id");
  moss.removeAttribute("aria-label");
  moss.removeAttribute("type");
  moss.setAttribute("tabindex", "-1");
  moss.setAttribute("aria-hidden", "true");
  moss.classList.remove("is-reacting");
  guide.append(moss);

  let activeSteps = allSteps;
  let activeMode = "full";
  let currentStep = 0;
  let running = false;
  let moving = false;
  let paused = false;
  let tourFailed = false;
  let sawFocusChapter = false;
  let originalRoute = "";
  let originalScroll = 0;
  let originalInert = false;
  let lastExpression = "";

  // Isolated interactive sandbox state (never touches real Focus Room or blocks apps)
  const demoState = {
    focusMinutes: 25,
    breakMinutes: 5,
    selectedApps: new Set(["Instagram", "Netflix"]),
    mode: "focus",
    running: false,
    remainingSec: 25 * 60,
    totalSec: 25 * 60,
    timerId: null,
    resumedCount: 0,
  };

  function stopDemoTimer() {
    if (demoState.timerId !== null) {
      window.clearInterval(demoState.timerId);
      demoState.timerId = null;
    }
    demoState.running = false;
  }

  function formatDemoClock(seconds) {
    const safe = Math.max(0, Math.floor(seconds));
    const m = Math.floor(safe / 60);
    const s = safe % 60;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }

  function startDemoClock(mode) {
    stopDemoTimer();
    demoState.mode = mode;
    demoState.totalSec = (mode === "break" ? demoState.breakMinutes : demoState.focusMinutes) * 60;
    demoState.remainingSec = demoState.totalSec;
    demoState.running = true;
    demoState.timerId = window.setInterval(() => {
      if (paused || !running) return;
      demoState.remainingSec = Math.max(0, demoState.remainingSec - 1);
      updateLiveDemoClock();
      if (demoState.remainingSec === 0) {
        stopDemoTimer();
        updateLiveDemoClock();
      }
    }, 1000);
  }

  function updateLiveDemoClock() {
    const timeEl = interactive.querySelector(".tour-demo-clock-time");
    const barEl = interactive.querySelector(".tour-demo-clock-bar span");
    if (timeEl) timeEl.textContent = formatDemoClock(demoState.remainingSec);
    if (barEl && demoState.totalSec > 0) {
      const pct = Math.min(100, Math.round(((demoState.totalSec - demoState.remainingSec) / demoState.totalSec) * 100));
      barEl.style.width = `${pct}%`;
    }
  }

  function makeChip(text, selected, onClick) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `tour-demo-chip${selected ? " is-selected" : ""}`;
    btn.textContent = text;
    btn.setAttribute("aria-pressed", String(selected));
    btn.addEventListener("click", onClick);
    return btn;
  }

  function makePreviewTag(text) {
    const tag = document.createElement("span");
    tag.className = "tour-demo-preview-tag";
    tag.textContent = text;
    return tag;
  }

  function renderInteractive(step) {
    const demo = step.demo;
    interactive.replaceChildren();
    if (!demo || demo === "none" || demo === "complete") {
      interactive.hidden = true;
      return;
    }
    interactive.hidden = false;

    if (demo === "intro") {
      const pills = document.createElement("div");
      pills.className = "tour-demo-intro-icons";
      ["Focus", "Gentle Break", "Grow"].forEach((word) => {
        const pill = document.createElement("span");
        pill.className = "tour-demo-intro-pill";
        pill.textContent = word;
        pills.append(pill);
      });
      const note = document.createElement("p");
      note.className = "tour-demo-note";
      note.textContent = "This interactive chapter lets you practise safely without changing your timer or blocking any apps.";
      interactive.append(pills, note);
      return;
    }

    if (demo === "focus-duration") {
      const heading = document.createElement("p");
      heading.className = "tour-demo-label";
      heading.textContent = "SAMPLE FOCUS DURATION";
      const row = document.createElement("div");
      row.className = "tour-demo-chips";
      [15, 25, 50].forEach((minutes) => {
        row.append(makeChip(`${minutes} min`, demoState.focusMinutes === minutes, () => {
          demoState.focusMinutes = minutes;
          if (demoState.mode === "focus") {
            demoState.totalSec = minutes * 60;
            demoState.remainingSec = demoState.totalSec;
          }
          renderInteractive(step);
        }));
      });
      const note = document.createElement("p");
      note.className = "tour-demo-note";
      note.textContent = `Selected for practice: ${demoState.focusMinutes} min focus session.`;
      interactive.append(heading, row, note);
      return;
    }

    if (demo === "break-duration") {
      const heading = document.createElement("p");
      heading.className = "tour-demo-label";
      heading.textContent = "SAMPLE BREAK DURATION";
      const row = document.createElement("div");
      row.className = "tour-demo-chips";
      [5, 10, 15].forEach((minutes) => {
        row.append(makeChip(`${minutes} min`, demoState.breakMinutes === minutes, () => {
          demoState.breakMinutes = minutes;
          if (demoState.mode === "break") {
            demoState.totalSec = minutes * 60;
            demoState.remainingSec = demoState.totalSec;
          }
          renderInteractive(step);
        }));
      });
      const note = document.createElement("p");
      note.className = "tour-demo-note";
      note.textContent = `Plan: ${demoState.focusMinutes} min focus → ${demoState.breakMinutes} min gentle break.`;
      interactive.append(heading, row, note);
      return;
    }

    if (demo === "apps") {
      const heading = document.createElement("p");
      heading.className = "tour-demo-label";
      heading.textContent = "SAMPLE APP RESTRICTION PREVIEW";
      const list = document.createElement("div");
      list.className = "tour-demo-app-list";
      SAMPLE_APPS.forEach((appName) => {
        const selected = demoState.selectedApps.has(appName);
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = `tour-demo-app-btn${selected ? " is-selected" : ""}`;
        btn.setAttribute("aria-pressed", String(selected));
        const name = document.createElement("span");
        name.textContent = appName;
        const state = document.createElement("span");
        state.className = "tour-demo-app-state";
        state.textContent = selected ? "Selected" : "Allowed";
        btn.append(name, state);
        btn.addEventListener("click", () => {
          if (demoState.selectedApps.has(appName)) demoState.selectedApps.delete(appName);
          else demoState.selectedApps.add(appName);
          renderInteractive(step);
        });
        list.append(btn);
      });
      const note = document.createElement("p");
      note.className = "tour-demo-note";
      note.append(makePreviewTag("Preview only"), document.createTextNode(" App blocking is not active in this web tutorial."));
      interactive.append(heading, list, note);
      return;
    }

    if (demo === "start-focus" || demo === "focus-active" || demo === "enter-break" || demo === "break-active" || demo === "resume-focus") {
      const isBreakView = demo === "break-active" || (demo === "enter-break" && demoState.mode === "break");
      if (demo === "focus-active" && (demoState.mode !== "focus" || !demoState.running)) {
        startDemoClock("focus");
      } else if (demo === "break-active" && (demoState.mode !== "break" || !demoState.running)) {
        startDemoClock("break");
      } else if (demo === "start-focus" && demoState.mode !== "focus") {
        stopDemoTimer();
        demoState.mode = "focus";
        demoState.totalSec = demoState.focusMinutes * 60;
        demoState.remainingSec = demoState.totalSec;
      }

      const clock = document.createElement("div");
      clock.className = `tour-demo-clock${isBreakView ? " is-break" : ""}`;
      const badge = document.createElement("span");
      badge.className = "tour-demo-clock-badge";
      badge.textContent = isBreakView ? "SAMPLE BREAK MODE" : "SAMPLE FOCUS MODE";
      const time = document.createElement("div");
      time.className = "tour-demo-clock-time";
      time.textContent = formatDemoClock(demoState.remainingSec);
      const bar = document.createElement("div");
      bar.className = "tour-demo-clock-bar";
      const fill = document.createElement("span");
      const pct = demoState.totalSec > 0
        ? Math.min(100, Math.round(((demoState.totalSec - demoState.remainingSec) / demoState.totalSec) * 100))
        : 0;
      fill.style.width = `${pct}%`;
      bar.append(fill);

      const appSummary = document.createElement("p");
      appSummary.className = "tour-demo-note";
      const chosen = [...demoState.selectedApps];
      if (chosen.length === 0) {
        appSummary.textContent = "No sample apps selected—you can pick apps anytime in step 5.";
      } else if (isBreakView) {
        appSummary.textContent = `Available during break (preview): ${chosen.join(", ")}.`;
      } else {
        appSummary.textContent = `Would pause on Android (preview): ${chosen.join(", ")}.`;
      }

      const actions = document.createElement("div");
      actions.className = "tour-demo-actions";
      if (demo === "start-focus") {
        const startBtn = document.createElement("button");
        startBtn.type = "button";
        startBtn.className = "tour-demo-btn";
        startBtn.textContent = demoState.running ? "Restart sample focus" : "Try starting sample focus";
        startBtn.addEventListener("click", () => {
          startDemoClock("focus");
          renderInteractive(step);
        });
        actions.append(startBtn);
      } else if (demo === "enter-break") {
        const breakBtn = document.createElement("button");
        breakBtn.type = "button";
        breakBtn.className = "tour-demo-btn";
        breakBtn.textContent = "Switch to Break Mode";
        breakBtn.addEventListener("click", () => {
          startDemoClock("break");
          renderInteractive(step);
        });
        actions.append(breakBtn);
      } else if (demo === "resume-focus") {
        const resumeBtn = document.createElement("button");
        resumeBtn.type = "button";
        resumeBtn.className = "tour-demo-btn";
        resumeBtn.textContent = "Resume sample Focus Mode";
        resumeBtn.addEventListener("click", () => {
          demoState.resumedCount += 1;
          startDemoClock("focus");
          renderInteractive(step);
        });
        actions.append(resumeBtn);
      } else {
        const toggleBtn = document.createElement("button");
        toggleBtn.type = "button";
        toggleBtn.className = "tour-demo-btn is-secondary";
        toggleBtn.textContent = demoState.running ? "Pause preview" : "Resume preview";
        toggleBtn.addEventListener("click", () => {
          if (demoState.running) stopDemoTimer();
          else {
            demoState.running = true;
            demoState.timerId = window.setInterval(() => {
              if (paused || !running) return;
              demoState.remainingSec = Math.max(0, demoState.remainingSec - 1);
              updateLiveDemoClock();
              if (demoState.remainingSec === 0) {
                stopDemoTimer();
                updateLiveDemoClock();
              }
            }, 1000);
          }
          renderInteractive(step);
        });
        actions.append(toggleBtn);
      }

      clock.append(badge, time, bar, appSummary, actions);
      const tagNote = document.createElement("p");
      tagNote.className = "tour-demo-note";
      tagNote.append(makePreviewTag("Safe practice"), document.createTextNode(" Your real Focus Room timer is untouched."));
      interactive.append(clock, tagNote);
      return;
    }

    if (demo === "permissions") {
      const heading = document.createElement("p");
      heading.className = "tour-demo-label";
      heading.textContent = "HOW ANDROID PERMISSIONS WORK";
      const list = document.createElement("ul");
      list.className = "tour-demo-permissions";
      [
        ["Usage Access: ", "Lets the future Android app notice when a selected distracting app opens during Focus Mode."],
        ["Why system permissions are required: ", "Android protects your app activity, so restrictions only work after you explicitly approve them."],
        ["Grant or revoke anytime: ", "Turn Usage Access on or off in Android Settings → Special app access → Usage access."],
        ["If denied: ", "The Focus Clock, breaks, tasks, and distraction parking still work normally—apps simply will not be restricted."],
      ].forEach(([lead, body]) => {
        const item = document.createElement("li");
        const strong = document.createElement("strong");
        strong.textContent = lead;
        item.append(strong, document.createTextNode(body));
        list.append(item);
      });
      const note = document.createElement("p");
      note.className = "tour-demo-note";
      note.append(makePreviewTag("Web preview"), document.createTextNode(" Native Android app blocking is not yet active here, so no restrictions are turned on."));
      interactive.append(heading, list, note);
    }
  }

  function waitForLayout() {
    return new Promise((resolve) => {
      requestAnimationFrame(() => requestAnimationFrame(resolve));
    });
  }

  function shouldReduceMotion() {
    return prefersReducedMotion.matches ||
      document.documentElement.classList.contains("user-reduced-motion") ||
      document.body.classList.contains("forest-motion-off");
  }

  async function navigateTo(route) {
    const hash = route === "profile" ? "today" : route;
    if (window.location.hash.slice(1) !== hash) {
      window.location.hash = hash;
      await new Promise((resolve) => window.setTimeout(resolve, 0));
    }
  }

  function resolveTarget(step) {
    const primary = document.querySelector(step.target);
    if (primary && !primary.closest("[hidden]")) return primary;
    if (step.fallbackTarget) {
      const fallback = document.querySelector(step.fallbackTarget);
      if (fallback && !fallback.closest("[hidden]")) return fallback;
    }
    return null;
  }

  function updateSpotlight(target) {
    const rect = target.getBoundingClientRect();
    const pad = 10;
    const left = Math.max(4, rect.left - pad);
    const top = Math.max(4, rect.top - pad);
    const width = Math.min(window.innerWidth - left - 4, rect.width + pad * 2);
    const height = Math.min(window.innerHeight - top - 4, rect.height + pad * 2);
    const centerX = left + width / 2;
    const centerY = top + height / 2;
    const radius = Math.ceil(Math.hypot(width / 2, height / 2) + 22);

    spotlight.style.left = `${left}px`;
    spotlight.style.top = `${top}px`;
    spotlight.style.width = `${width}px`;
    spotlight.style.height = `${height}px`;
    layer.style.setProperty("--spot-x", `${centerX}px`);
    layer.style.setProperty("--spot-y", `${centerY}px`);
    layer.style.setProperty("--spot-radius", `${radius}px`);
    positionMoss(rect);
  }

  function positionMoss(rect) {
    const width = 90;
    const height = 100;
    const gap = 16;
    const panelRect = panel.getBoundingClientRect();
    const candidates = [
      { x: rect.right + gap, y: rect.top + rect.height / 2 - height / 2, point: "left" },
      { x: rect.left - width - gap, y: rect.top + rect.height / 2 - height / 2, point: "right" },
      { x: rect.left + rect.width / 2 - width / 2, y: rect.bottom + gap, point: "up" },
      { x: rect.left + rect.width / 2 - width / 2, y: rect.top - height - gap, point: "down" },
    ];
    const best = candidates.find(({ x, y }) => {
      const inBounds = x >= 8 && y >= 8 && x + width <= window.innerWidth - 8 && y + height <= window.innerHeight - 8;
      const overlapsPanel = x < panelRect.right && x + width > panelRect.left && y < panelRect.bottom && y + height > panelRect.top;
      return inBounds && !overlapsPanel;
    }) ?? candidates[0];
    const x = Math.max(8, Math.min(window.innerWidth - width - 8, best.x));
    const y = Math.max(8, Math.min(window.innerHeight - height - 8, best.y));
    guide.style.left = `${x}px`;
    guide.style.top = `${y}px`;
    guide.dataset.point = best.point;
  }

  function setExpression(expression) {
    guide.dataset.mood = expression;
    if (lastExpression !== expression) {
      moss.classList.remove("is-reacting");
      void moss.offsetWidth;
      moss.classList.add("is-reacting");
      lastExpression = expression;
      window.setTimeout(() => moss.classList.remove("is-reacting"), 850);
    }
  }

  async function showStep(index) {
    if (moving) return;
    moving = true;
    currentStep = index;
    nextButton.disabled = true;
    backButton.disabled = true;
    stopDemoTimer();
    try {
      const step = activeSteps[index];
      if (step.chapter === FOCUS_CHAPTER) sawFocusChapter = true;
      await navigateTo(step.route);
      if (!running) return;

      const target = resolveTarget(step);
      if (!target) {
        throw new Error(`Guided tour target not found: ${step.target}`);
      }

      if (!shouldReduceMotion() && !target.matches(".nav-link")) {
        target.scrollIntoView({ behavior: "smooth", block: "center", inline: "nearest" });
        await new Promise((resolve) => window.setTimeout(resolve, 320));
      } else {
        target.scrollIntoView({ behavior: "auto", block: "nearest", inline: "nearest" });
      }
      await waitForLayout();
      if (!running) return;

      navLinks.forEach((link) => link.classList.toggle("guided-tour-nav-highlight", link.dataset.pageLink === step.route));
      label.textContent = activeMode === "focus-chapter" ? "FOCUS CLOCK TUTORIAL" : "MOSS'S GARDEN TOUR";
      if (step.chapterLabel) {
        chapterBadge.textContent = step.chapterLabel;
        chapterBadge.hidden = false;
      } else {
        chapterBadge.hidden = true;
      }
      destination.textContent = step.route === "profile" ? "PROFILE & PREFERENCES · NOT A TAB" : step.route.replaceAll("-", " ").toUpperCase();
      title.textContent = step.title;
      message.textContent = step.message;
      message.classList.remove("is-speaking");
      void message.offsetWidth;
      message.classList.add("is-speaking");

      renderInteractive(step);

      if (step.ctaLabel) {
        ctaButton.textContent = step.ctaLabel;
        ctaButton.hidden = false;
      } else {
        ctaButton.hidden = true;
      }

      stepCount.textContent = `${index + 1} / ${activeSteps.length}`;
      progress.setAttribute("aria-valuemax", String(activeSteps.length));
      progress.setAttribute("aria-valuenow", String(index + 1));
      progressFill.style.width = `${((index + 1) / activeSteps.length) * 100}%`;
      nextButton.textContent = index === activeSteps.length - 1 ? "Finish" : "Next";
      setExpression(step.expression);
      await waitForLayout();
      if (running) updateSpotlight(target);
    } finally {
      moving = false;
      if (running) {
        nextButton.disabled = false;
        backButton.disabled = currentStep === 0;
      }
    }
  }

  async function persistStatus(completed) {
    const auth = window.BloomListAuth;
    if (!auth?.saveGuidedTourStatus) return;
    await auth.saveGuidedTourStatus(completed, {
      focusClockCompleted: sawFocusChapter && completed,
      focusClockSkipped: sawFocusChapter && !completed,
      chapterOnly: activeMode === "focus-chapter",
    });
  }

  async function endTour(completed = false, destinationRoute = null) {
    if (!running) return;
    stopDemoTimer();
    try {
      await persistStatus(completed);
    } catch (error) {
      console.error("Could not save Moss's guided-tour status.", error);
      const status = document.querySelector("#auth-sync-status");
      if (status) {
        status.textContent = "Moss couldn’t save your tutorial status. You can replay the tour from Settings.";
        status.hidden = false;
      }
    }
    running = false;
    paused = false;
    layer.hidden = true;
    layer.classList.remove("is-paused");
    interactive.hidden = true;
    interactive.replaceChildren();
    ctaButton.hidden = true;
    chapterBadge.hidden = true;
    pauseButton.textContent = "Pause";
    app.inert = originalInert;
    document.body.classList.remove("guided-tour-active");
    navLinks.forEach((link) => link.classList.remove("guided-tour-nav-highlight"));
    layer.style.removeProperty("--spot-x");
    layer.style.removeProperty("--spot-y");
    layer.style.removeProperty("--spot-radius");
    guide.removeAttribute("data-point");
    const targetRoute = destinationRoute || originalRoute.slice(1);
    if (window.location.hash.slice(1) !== targetRoute) {
      window.location.hash = targetRoute;
      await new Promise((resolve) => window.setTimeout(resolve, 0));
    }
    if (!destinationRoute) {
      window.scrollTo({ top: originalScroll, behavior: "auto" });
      if (startButton) startButton.focus({ preventScroll: true });
    } else {
      const focusStart = document.querySelector("#focus-start");
      if (focusStart) focusStart.focus({ preventScroll: true });
    }
  }

  async function moveNext() {
    if (moving || paused) return;
    if (tourFailed || currentStep === activeSteps.length - 1) {
      await endTour(!tourFailed);
      return;
    }
    try {
      await showStep(currentStep + 1);
    } catch (error) {
      console.error("Could not display the next BloomList tour stop.", error);
      title.textContent = "Let’s take a pause";
      message.textContent = "Moss couldn’t find this part of the garden. You can close the tour and try again.";
      interactive.hidden = true;
      ctaButton.hidden = true;
      nextButton.textContent = "Finish";
      tourFailed = true;
    }
  }

  async function moveBack() {
    if (moving || paused || currentStep === 0) return;
    try {
      await showStep(currentStep - 1);
    } catch (error) {
      console.error("Could not display the previous BloomList tour stop.", error);
      await endTour(false);
    }
  }

  async function launchTour(mode = "full") {
    if (running) return;
    activeMode = mode === "focus-chapter" ? "focus-chapter" : "full";
    activeSteps = activeMode === "focus-chapter" ? focusChapterSteps : allSteps;
    sawFocusChapter = activeMode === "focus-chapter";
    stopDemoTimer();
    demoState.mode = "focus";
    demoState.totalSec = demoState.focusMinutes * 60;
    demoState.remainingSec = demoState.totalSec;
    running = true;
    paused = false;
    moving = false;
    tourFailed = false;
    currentStep = 0;
    originalRoute = window.location.hash || "#today";
    originalScroll = window.scrollY;
    originalInert = app.inert;
    app.inert = true;
    document.body.classList.add("guided-tour-active");
    layer.hidden = false;
    layer.classList.remove("is-paused");
    pauseButton.textContent = "Pause";
    stepCount.textContent = `1 / ${activeSteps.length}`;
    nextButton.textContent = "Next";
    try {
      await showStep(0);
      if (running) nextButton.focus({ preventScroll: true });
    } catch (error) {
      console.error("Could not start the BloomList guided tour.", error);
      title.textContent = "Let’s take a pause";
      message.textContent = "Moss couldn’t find the first garden stop. Close the tour and try again.";
      stepCount.textContent = "—";
      nextButton.textContent = "Finish";
      tourFailed = true;
      nextButton.focus({ preventScroll: true });
    }
  }

  function startTour() {
    return launchTour("full");
  }

  function startFocusChapter() {
    return launchTour("focus-chapter");
  }

  if (startButton) startButton.addEventListener("click", startTour);
  nextButton.addEventListener("click", moveNext);
  backButton.addEventListener("click", moveBack);
  ctaButton.addEventListener("click", () => {
    const step = activeSteps[currentStep];
    endTour(true, step?.ctaRoute || "focus-room");
  });
  pauseButton.addEventListener("click", () => {
    if (!running || moving) return;
    paused = !paused;
    layer.classList.toggle("is-paused", paused);
    pauseButton.textContent = paused ? "Continue" : "Pause";
    nextButton.disabled = paused;
    backButton.disabled = paused || currentStep === 0;
  });
  closeButton.addEventListener("click", () => endTour(false));
  skipButton.addEventListener("click", () => endTour(false));
  window.addEventListener("keydown", (event) => {
    if (!running) return;
    if (event.key === "Escape") {
      event.preventDefault();
      endTour(false);
    } else if (event.key === "ArrowRight") {
      moveNext();
    } else if (event.key === "ArrowLeft") {
      moveBack();
    }
  });
  window.addEventListener("resize", () => {
    if (!running) return;
    const step = activeSteps[currentStep];
    const target = resolveTarget(step);
    if (target) updateSpotlight(target);
  });

  window.BloomListTour = Object.freeze({
    start: startTour,
    startFocusChapter,
    version: 2,
  });
})();
