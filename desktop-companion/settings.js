(() => {
  const $ = (selector) => document.querySelector(selector);
  const tabs = document.querySelectorAll("[data-tab]");
  const settingsSection = $("#tab-settings");
  const remindersSection = $("#tab-reminders");

  function switchTab(name) {
    tabs.forEach((btn) => btn.classList.toggle("is-active", btn.dataset.tab === name));
    settingsSection.hidden = name !== "settings";
    remindersSection.hidden = name !== "reminders";
  }

  tabs.forEach((btn) => btn.addEventListener("click", () => switchTab(btn.dataset.tab)));
  window.mossDesktop.onSwitchTab((tab) => switchTab(tab));

  function renderState(state) {
    if (!state) return;
    const signedIn = Boolean(state.userEmail);
    $("#auth-logged-out").hidden = signedIn;
    $("#auth-logged-in").hidden = !signedIn;
    $("#user-email").textContent = state.userEmail || "";

    $("#setting-enabled").checked = state.visible !== false;
    $("#setting-startup").checked = Boolean(state.openAtLogin);
    $("#setting-animations").checked = state.animationsEnabled !== false;
    $("#setting-keep-widget").checked = Boolean(state.keepWidgetOnRestore);
    $("#setting-look").value = state.look || "sage";
    $("#setting-max-per-day").value = String(state.maxPerDay ?? 3);
    $("#setting-quiet-start").value = state.quietStart || "";
    $("#setting-quiet-end").value = state.quietEnd || "";

    const list = $("#reminders-list");
    const items = state.upcomingReminders || [];
    if (items.length === 0) {
      list.innerHTML = `<p style="font-size:13px;color:#7a6f61;margin:0;">${
        signedIn ? "No upcoming reminders or deadlines right now." : "Sign in to sync your BloomList reminders."
      }</p>`;
    } else {
      list.replaceChildren(
        ...items.map((item) => {
          const div = document.createElement("div");
          div.className = "reminder-item";
          const title = document.createElement("strong");
          title.textContent = item.title;
          const meta = document.createElement("span");
          meta.textContent = `${item.source} • ${item.when}`;
          div.append(title, meta);
          return div;
        })
      );
    }
  }

  window.mossDesktop.getState().then(renderState);
  window.mossDesktop.onStateUpdate(renderState);

  $("#open-bloomlist-btn").addEventListener("click", () => window.mossDesktop.openBloomList());

  $("#login-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const status = $("#auth-status");
    status.classList.remove("is-error");
    status.textContent = "Signing in…";
    const result = await window.mossDesktop.signIn(
      $("#login-email").value.trim(),
      $("#login-password").value
    );
    if (result?.error) {
      status.classList.add("is-error");
      status.textContent = result.error;
    } else {
      status.textContent = "Signed in and synced!";
      $("#login-password").value = "";
    }
  });

  $("#signout-btn").addEventListener("click", async () => {
    await window.mossDesktop.signOut();
    $("#auth-status").textContent = "Signed out.";
  });

  $("#save-settings-btn").addEventListener("click", async () => {
    const status = $("#settings-status");
    status.classList.remove("is-error");
    await window.mossDesktop.updateSettings({
      visible: $("#setting-enabled").checked,
      openAtLogin: $("#setting-startup").checked,
      animationsEnabled: $("#setting-animations").checked,
      keepWidgetOnRestore: $("#setting-keep-widget").checked,
      look: $("#setting-look").value,
      maxPerDay: Number($("#setting-max-per-day").value) || 3,
      quietStart: $("#setting-quiet-start").value || null,
      quietEnd: $("#setting-quiet-end").value || null,
    });
    status.textContent = "Settings saved.";
  });

  $("#refresh-reminders-btn").addEventListener("click", async () => {
    await window.mossDesktop.refreshReminders();
  });
})();
