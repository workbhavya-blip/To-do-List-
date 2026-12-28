(() => {
  const stage = document.querySelector("#moss-stage");
  const character = document.querySelector("#moss-character");
  const bubble = document.querySelector("#moss-bubble");
  const bubbleEyebrow = document.querySelector("#moss-bubble-eyebrow");
  const bubbleText = document.querySelector("#moss-bubble-text");
  const bubbleClose = document.querySelector("#moss-bubble-close");
  const openBloomListBtn = document.querySelector("#moss-open-bloomlist");
  const nameLabel = document.querySelector("#moss-name");

  let animTimer = null;
  let bubbleTimer = null;
  let dragging = false;
  let moved = false;
  let lastX = 0;
  let lastY = 0;

  const friendlyGreetings = [
    "Hey! Take one gentle step today.",
    "I'm right here with you. No rush.",
    "Ready to check your garden?",
    "You're doing better than you think!",
  ];

  function playAnimation(type, mood = "happy", durationMs = 1500) {
    character.classList.remove("is-jumping", "is-waving", "is-dancing");
    void character.offsetWidth;
    character.classList.add(`is-${type}`);
    stage.dataset.mood = mood;
    clearTimeout(animTimer);
    animTimer = setTimeout(() => {
      character.classList.remove("is-jumping", "is-waving", "is-dancing");
      stage.dataset.mood = "calm";
    }, durationMs);
  }

  function showBubble(eyebrow, text, autoHideMs = 9000) {
    bubbleEyebrow.textContent = eyebrow;
    bubbleText.textContent = text;
    bubble.hidden = false;
    clearTimeout(bubbleTimer);
    if (autoHideMs > 0) {
      bubbleTimer = setTimeout(() => {
        bubble.hidden = true;
      }, autoHideMs);
    }
  }

  function applyState(state) {
    if (!state) return;
    stage.dataset.look = state.look || "sage";
    stage.classList.toggle("animations-off", state.animationsEnabled === false);
    nameLabel.textContent = state.name || "Moss";
  }

  window.mossDesktop.getState().then(applyState);
  window.mossDesktop.onStateUpdate(applyState);

  window.mossDesktop.onReminderPopup((reminder) => {
    playAnimation("jumping", "celebrating", 2200);
    showBubble(reminder.eyebrow || "Gentle Reminder", reminder.body || reminder.title, 15000);
  });

  // Occasional idle dance/wave
  setInterval(() => {
    if (stage.classList.contains("animations-off") || dragging) return;
    const roll = Math.random();
    if (roll < 0.35) {
      playAnimation("dancing", "celebrating", 2000);
    } else if (roll < 0.7) {
      playAnimation("waving", "happy", 1300);
    }
  }, 45000);

  character.addEventListener("pointerdown", (event) => {
    if (event.button !== 0) return;
    dragging = true;
    moved = false;
    lastX = event.screenX;
    lastY = event.screenY;
    character.setPointerCapture(event.pointerId);
  });

  character.addEventListener("pointermove", (event) => {
    if (!dragging) return;
    const dx = event.screenX - lastX;
    const dy = event.screenY - lastY;
    if (Math.abs(dx) > 2 || Math.abs(dy) > 2) moved = true;
    if (dx !== 0 || dy !== 0) {
      window.mossDesktop.moveWindow(dx, dy);
      lastX = event.screenX;
      lastY = event.screenY;
    }
  });

  character.addEventListener("pointerup", (event) => {
    if (!dragging) return;
    dragging = false;
    character.releasePointerCapture(event.pointerId);
    if (moved) {
      window.mossDesktop.savePosition();
    } else {
      playAnimation("jumping", "happy", 1200);
      const msg = friendlyGreetings[Math.floor(Math.random() * friendlyGreetings.length)];
      showBubble("Moss", msg, 6000);
    }
  });

  character.addEventListener("dblclick", () => {
    window.mossDesktop.openBloomList();
  });

  character.addEventListener("contextmenu", (event) => {
    event.preventDefault();
    window.mossDesktop.showContextMenu();
  });

  bubbleClose.addEventListener("click", () => {
    bubble.hidden = true;
  });

  openBloomListBtn.addEventListener("click", () => {
    window.mossDesktop.openBloomList();
  });
})();
