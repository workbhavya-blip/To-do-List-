(() => {
  const isTouchOnly = window.matchMedia("(hover: none), (pointer: coarse)").matches;
  if (isTouchOnly) return;

  const layer = document.createElement("div");
  layer.className = "butterfly-cursor-layer";
  layer.setAttribute("aria-hidden", "true");

  const cursor = document.createElement("div");
  cursor.className = "butterfly-cursor";
  cursor.innerHTML = `
    <svg viewBox="0 0 32 32" aria-hidden="true">
      <g class="butterfly-wing-left">
        <path d="M15 15C9 4 2 6 4 14c1 4 6 5 11 3Z" fill="#d8c3f0" stroke="#b99ad8" stroke-width="1"/>
        <path d="M15 17C8 18 5 24 10 26c3 1 5-3 5-9Z" fill="#b8e3f4" stroke="#8ec9e2" stroke-width="1"/>
        <circle cx="8.5" cy="12" r="1.5" fill="#f7c4d8"/>
      </g>
      <g class="butterfly-wing-right">
        <path d="M17 15c6-11 13-9 11-1-1 4-6 5-11 3Z" fill="#f7c4d8" stroke="#e29eb9" stroke-width="1"/>
        <path d="M17 17c7 1 10 7 5 9-3 1-5-3-5-9Z" fill="#bfead6" stroke="#8fd3b3" stroke-width="1"/>
        <circle cx="23.5" cy="12" r="1.5" fill="#d8c3f0"/>
      </g>
      <ellipse cx="16" cy="17" rx="1.4" ry="5.8" fill="#6b5670"/>
      <path d="M15.4 11.5Q13 8 11.5 8.5M16.6 11.5Q19 8 20.5 8.5" fill="none" stroke="#6b5670" stroke-width="1" stroke-linecap="round"/>
    </svg>
  `;

  layer.append(cursor);
  document.body.append(layer);
  document.body.classList.add("has-butterfly-cursor");

  const COLORS = ["#d8c3f0", "#f7c4d8", "#b8e3f4", "#bfead6"];
  const NATIVE_CURSOR_SELECTOR = "input, textarea, select, [contenteditable='true']";
  const INTERACTIVE_SELECTOR = "button, a, [role='button'], summary, .today-summary-card, .moss-reminder-card";

  let targetX = -100;
  let targetY = -100;
  let currentX = -100;
  let currentY = -100;
  let rafId = null;
  let lastPetalAt = 0;
  let clickTimeout = null;

  function prefersReducedMotion() {
    return document.documentElement.classList.contains("user-reduced-motion") ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  function clampToViewport(x, y) {
    const maxX = Math.max(0, window.innerWidth - 20);
    const maxY = Math.max(0, window.innerHeight - 20);
    return {
      x: Math.min(Math.max(0, x), maxX),
      y: Math.min(Math.max(0, y), maxY),
    };
  }

  function spawnParticle(type, x, y) {
    if (prefersReducedMotion()) return;
    const el = document.createElement("span");
    el.className = `butterfly-particle butterfly-${type}`;
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    el.style.background = COLORS[Math.floor(Math.random() * COLORS.length)];

    if (type === "sparkle") {
      const angle = Math.random() * Math.PI * 2;
      const dist = 10 + Math.random() * 14;
      el.style.setProperty("--dx", `${Math.cos(angle) * dist}px`);
      el.style.setProperty("--dy", `${Math.sin(angle) * dist}px`);
    } else {
      el.style.setProperty("--dx", `${(Math.random() - 0.5) * 18}px`);
      el.style.setProperty("--dy", `${14 + Math.random() * 16}px`);
      el.style.setProperty("--rot", `${Math.round(Math.random() * 160 - 80)}deg`);
    }

    layer.append(el);
    el.addEventListener("animationend", () => el.remove(), { once: true });
  }

  function tick() {
    currentX += (targetX - currentX) * 0.35;
    currentY += (targetY - currentY) * 0.35;
    cursor.style.transform = `translate3d(${currentX.toFixed(1)}px, ${currentY.toFixed(1)}px, 0)`;

    if (Math.abs(targetX - currentX) > 0.4 || Math.abs(targetY - currentY) > 0.4) {
      rafId = requestAnimationFrame(tick);
    } else {
      rafId = null;
    }
  }

  function scheduleTick() {
    if (!rafId) rafId = requestAnimationFrame(tick);
  }

  document.addEventListener("pointermove", (event) => {
    if (event.pointerType === "touch") return;
    const clamped = clampToViewport(event.clientX, event.clientY);
    targetX = clamped.x;
    targetY = clamped.y;
    if (currentX < 0) {
      currentX = targetX;
      currentY = targetY;
    }
    cursor.classList.add("is-visible");

    const overNative = Boolean(event.target?.closest?.(NATIVE_CURSOR_SELECTOR));
    cursor.classList.toggle("is-hidden-native", overNative);
    cursor.classList.toggle("is-hovering", !overNative && Boolean(event.target?.closest?.(INTERACTIVE_SELECTOR)));

    scheduleTick();

    const now = performance.now();
    if (!overNative && now - lastPetalAt > 240 && Math.random() < 0.28) {
      lastPetalAt = now;
      spawnParticle("petal", clamped.x + 6, clamped.y + 8);
    }
  }, { passive: true });

  document.addEventListener("pointerdown", (event) => {
    if (event.pointerType === "touch") return;
    if (event.target?.closest?.(NATIVE_CURSOR_SELECTOR)) return;
    cursor.classList.add("is-clicking");
    clearTimeout(clickTimeout);
    clickTimeout = setTimeout(() => cursor.classList.remove("is-clicking"), 260);
    for (let i = 0; i < 4; i += 1) {
      spawnParticle("sparkle", event.clientX, event.clientY);
    }
  }, { passive: true });

  document.addEventListener("mouseleave", () => {
    cursor.classList.remove("is-visible");
  });
})();
