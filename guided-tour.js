(() => {
  const steps = [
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
    {
      route: "focus-room",
      target: "#focus-start",
      title: "Make a pocket of focus",
      message: "Pick a session length that feels kind, start when you’re ready, and pause or reset any time. You can park distracting thoughts for later.",
      expression: "calm",
    },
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
      message: "This is a profile and preferences menu, not a separate tab. Use it for your account and personal settings whenever you need them.",
      expression: "curious",
    },
  ];

  const app = document.querySelector("#bloomlist-app");
  const layer = document.querySelector("#guided-tour");
  const spotlight = document.querySelector("#guided-tour-spotlight");
  const guide = document.querySelector("#guided-tour-moss");
  const panel = document.querySelector("#guided-tour-panel");
  const title = document.querySelector("#guided-tour-title");
  const message = document.querySelector("#guided-tour-message");
  const destination = document.querySelector("#guided-tour-destination");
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

  if (!app || !layer || !spotlight || !guide || !panel || !originalMoss) {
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

  let currentStep = 0;
  let running = false;
  let moving = false;
  let paused = false;
  let tourFailed = false;
  let originalRoute = "";
  let originalScroll = 0;
  let originalInert = false;
  let lastExpression = "";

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
    const gap = 14;
    const panelRect = panel.getBoundingClientRect();
    const candidates = [
      { x: rect.right + gap, y: rect.top - height / 2 },
      { x: rect.left - width - gap, y: rect.top - height / 2 },
      { x: rect.left + rect.width / 2 - width / 2, y: rect.bottom + gap },
      { x: rect.left + rect.width / 2 - width / 2, y: rect.top - height - gap },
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
    try {
      const step = steps[index];
      await navigateTo(step.route);
      if (!running) return;

      const target = document.querySelector(step.target);
      if (!target || target.closest("[hidden]")) {
        throw new Error(`Guided tour target not found: ${step.target}`);
      }

      if (!shouldReduceMotion() && !target.matches(".nav-link")) {
        target.scrollIntoView({ behavior: "smooth", block: "center", inline: "nearest" });
        await new Promise((resolve) => window.setTimeout(resolve, 360));
      } else {
        target.scrollIntoView({ behavior: "auto", block: "nearest", inline: "nearest" });
      }
      await waitForLayout();
      if (!running) return;

      navLinks.forEach((link) => link.classList.toggle("guided-tour-nav-highlight", link.dataset.pageLink === step.route));
      updateSpotlight(target);
      destination.textContent = step.route === "profile" ? "PROFILE & PREFERENCES · NOT A TAB" : step.route.replaceAll("-", " ").toUpperCase();
      title.textContent = step.title;
      message.textContent = step.message;
      message.classList.remove("is-speaking");
      void message.offsetWidth;
      message.classList.add("is-speaking");
      stepCount.textContent = `${index + 1} / ${steps.length}`;
      progress.setAttribute("aria-valuemax", String(steps.length));
      progress.setAttribute("aria-valuenow", String(index + 1));
      progressFill.style.width = `${((index + 1) / steps.length) * 100}%`;
      nextButton.textContent = index === steps.length - 1 ? "Finish" : "Next";
      setExpression(step.expression);
    } finally {
      moving = false;
      if (running) {
        nextButton.disabled = false;
        backButton.disabled = currentStep === 0;
      }
    }
  }

  async function endTour(completed = false) {
    if (!running) return;
    try {
      await window.BloomListAuth.saveGuidedTourStatus(completed);
    } catch (error) {
      console.error("Could not save Moss's guided-tour status.", error);
      const status = document.querySelector("#auth-sync-status");
      status.textContent = "Moss couldn’t save your tutorial status. You can replay the tour from My profile.";
      status.hidden = false;
    }
    running = false;
    paused = false;
    layer.hidden = true;
    layer.classList.remove("is-paused");
    pauseButton.textContent = "Pause";
    app.inert = originalInert;
    document.body.classList.remove("guided-tour-active");
    navLinks.forEach((link) => link.classList.remove("guided-tour-nav-highlight"));
    layer.style.removeProperty("--spot-x");
    layer.style.removeProperty("--spot-y");
    layer.style.removeProperty("--spot-radius");
    if (window.location.hash.slice(1) !== originalRoute.slice(1)) {
      window.location.hash = originalRoute.slice(1);
      await new Promise((resolve) => window.setTimeout(resolve, 0));
    }
    window.scrollTo({ top: originalScroll, behavior: "auto" });
    startButton.focus({ preventScroll: true });
  }

  async function moveNext() {
    if (moving || paused) return;
    if (tourFailed || currentStep === steps.length - 1) {
      await endTour(!tourFailed);
      return;
    }
    try {
      await showStep(currentStep + 1);
    } catch (error) {
      console.error("Could not display the next BloomList tour stop.", error);
      title.textContent = "Let’s take a pause";
      message.textContent = "Moss couldn’t find this part of the garden. You can close the tour and try again.";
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
      await endTour();
    }
  }

  async function startTour() {
    if (running) return;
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
    stepCount.textContent = `1 / ${steps.length}`;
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

  startButton.addEventListener("click", startTour);
  nextButton.addEventListener("click", moveNext);
  backButton.addEventListener("click", moveBack);
  pauseButton.addEventListener("click", () => {
    if (!running || moving) return;
    paused = !paused;
    layer.classList.toggle("is-paused", paused);
    pauseButton.textContent = paused ? "Continue" : "Pause";
    nextButton.disabled = paused;
    backButton.disabled = paused || currentStep === 0;
  });
  closeButton.addEventListener("click", endTour);
  skipButton.addEventListener("click", endTour);
  window.addEventListener("keydown", (event) => {
    if (!running) return;
    if (event.key === "Escape") {
      event.preventDefault();
      endTour();
    } else if (event.key === "ArrowRight") {
      moveNext();
    } else if (event.key === "ArrowLeft") {
      moveBack();
    }
  });
  window.addEventListener("resize", () => {
    if (!running) return;
    const step = steps[currentStep];
    const target = document.querySelector(step.target);
    if (target) updateSpotlight(target);
  });

  window.BloomListTour = Object.freeze({ start: startTour });
})();
