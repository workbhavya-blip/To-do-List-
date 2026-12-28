(() => {
  const auth = window.BloomListAuth;
  const $ = (selector) => document.querySelector(selector);
  const preferencesForm = $("#moss-reminder-preferences-form");
  const reminderForm = $("#moss-scheduled-reminder-form");
  const status = $("#moss-reminder-status");
  const list = $("#moss-reminder-list");
  const empty = $("#moss-reminder-list-empty");
  const preferenceDefaults = {
    reminders_enabled: false,
    categories: ["daily_task", "yearly_goal", "focus", "encouragement"],
    reminder_time: "09:00",
    schedule_mode: "daily",
    weekday: null,
    quiet_start: null,
    quiet_end: null,
    max_per_day: 3,
    desktop_notifications_enabled: false,
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
  };
  let preferences = null;
  let reminders = [];
  let loaded = false;
  let loadPromise = null;

  if (!auth?.client || !auth.getUser()) {
    throw new Error("Moss reminders require an authenticated BloomList account.");
  }

  function setStatus(message, isError = false) {
    status.textContent = message;
    status.classList.toggle("is-error", isError);
  }

  function localDateTimeValue(date) {
    const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
    return local.toISOString().slice(0, 16);
  }

  function renderPreferences() {
    if (!preferences) return;
    $("#moss-reminders-enabled").checked = preferences.reminders_enabled;
    document.querySelectorAll("[data-moss-category]").forEach((input) => {
      input.checked = preferences.categories.includes(input.dataset.mossCategory);
    });
    $("#moss-reminder-time").value = preferences.reminder_time?.slice(0, 5) || "09:00";
    $("#moss-reminder-schedule").value = preferences.schedule_mode;
    $("#moss-reminder-weekday").value = String(preferences.weekday ?? 1);
    $("#moss-reminder-weekday").hidden = preferences.schedule_mode !== "weekly";
    $("#moss-weekday-label").hidden = preferences.schedule_mode !== "weekly";
    $("#moss-quiet-start").value = preferences.quiet_start?.slice(0, 5) || "";
    $("#moss-quiet-end").value = preferences.quiet_end?.slice(0, 5) || "";
    $("#moss-reminder-frequency").value = String(preferences.max_per_day);
    $("#moss-desktop-notifications").checked = preferences.desktop_notifications_enabled;
  }

  function createReminderCard(reminder) {
    const card = document.createElement("article");
    card.className = "moss-reminder-card";
    card.dataset.reminderId = reminder.id;
    const copy = document.createElement("div");
    const title = document.createElement("strong");
    title.textContent = reminder.title;
    const time = document.createElement("time");
    time.dateTime = reminder.snoozed_until || reminder.reminder_at;
    time.textContent = new Intl.DateTimeFormat(undefined, {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(new Date(time.dateTime));
    copy.append(title, time);
    const repeat = document.createElement("span");
    repeat.className = "moss-reminder-repeat";
    repeat.textContent = reminder.repeat_mode === "none"
      ? reminder.category.replaceAll("_", " ")
      : `Repeats ${reminder.repeat_mode === "custom" ? `every ${reminder.custom_interval_days} days` : reminder.repeat_mode}`;
    const actions = document.createElement("div");
    actions.className = "moss-reminder-card-actions";
    for (const [action, label] of [["snooze", "Snooze 15 min"], ["complete", "Done"], ["dismiss", "Dismiss"]]) {
      const button = document.createElement("button");
      button.type = "button";
      button.dataset.reminderAction = action;
      button.textContent = label;
      actions.append(button);
    }
    card.append(copy, repeat, actions);
    return card;
  }

  function renderReminders() {
    const active = reminders.filter((reminder) => !reminder.completed_at && !reminder.dismissed_at);
    list.replaceChildren(...active.map(createReminderCard));
    empty.hidden = active.length > 0;
  }

  async function loadSettingsAndReminders() {
    const user = auth.getUser();
    const [preferencesResult, remindersResult] = await Promise.all([
      auth.client.from("moss_reminder_preferences")
        .select("user_id,reminders_enabled,categories,reminder_time,schedule_mode,weekday,quiet_start,quiet_end,max_per_day,desktop_notifications_enabled,timezone")
        .eq("user_id", user.id)
        .maybeSingle(),
      auth.client.from("moss_scheduled_reminders")
        .select("id,user_id,category,title,body,reminder_at,repeat_mode,custom_interval_days,snoozed_until,completed_at,dismissed_at")
        .eq("user_id", user.id)
        .is("completed_at", null)
        .is("dismissed_at", null)
        .order("reminder_at", { ascending: true })
        .limit(50),
    ]);
    if (preferencesResult.error) throw preferencesResult.error;
    if (remindersResult.error) throw remindersResult.error;
    preferences = { ...preferenceDefaults, ...(preferencesResult.data || {}) };
    reminders = remindersResult.data || [];
    renderPreferences();
    renderReminders();
    loaded = true;
  }

  function loadOnce() {
    if (loaded) return Promise.resolve();
    if (!loadPromise) {
      loadPromise = loadSettingsAndReminders().catch((error) => {
        console.error("Could not load Moss reminder settings.", error);
        setStatus("Reminder settings could not load. Check that the Moss reminder migration is applied.", true);
        throw error;
      }).finally(() => { loadPromise = null; });
    }
    return loadPromise;
  }

  function readPreferencesForm() {
    const categories = [...document.querySelectorAll("[data-moss-category]:checked")]
      .map((input) => input.dataset.mossCategory);
    const quietStart = $("#moss-quiet-start").value || null;
    const quietEnd = $("#moss-quiet-end").value || null;
    if (Boolean(quietStart) !== Boolean(quietEnd)) {
      throw new Error("Choose both quiet-hours times, or leave both blank.");
    }
    return {
      user_id: auth.getUser().id,
      reminders_enabled: $("#moss-reminders-enabled").checked,
      categories,
      reminder_time: $("#moss-reminder-time").value,
      schedule_mode: $("#moss-reminder-schedule").value,
      weekday: $("#moss-reminder-schedule").value === "weekly" ? Number($("#moss-reminder-weekday").value) : null,
      quiet_start: quietStart,
      quiet_end: quietEnd,
      max_per_day: Number($("#moss-reminder-frequency").value),
      desktop_notifications_enabled: $("#moss-desktop-notifications").checked,
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
    };
  }

  async function savePreferences(event) {
    event.preventDefault();
    if (!preferencesForm.reportValidity()) return;
    const button = $("#moss-save-reminder-preferences");
    button.disabled = true;
    try {
      const next = readPreferencesForm();
      const { data, error } = await auth.client.from("moss_reminder_preferences")
        .upsert(next, { onConflict: "user_id" })
        .select()
        .single();
      if (error) throw error;
      preferences = { ...preferenceDefaults, ...data };
      renderPreferences();
      if (!preferences.desktop_notifications_enabled) {
        const { error: subscriptionError } = await auth.client.from("moss_push_subscriptions")
          .delete().eq("user_id", auth.getUser().id);
        if (subscriptionError) throw subscriptionError;
        const registration = await window.BloomListPWA?.getRegistration();
        const subscription = await registration?.pushManager.getSubscription();
        if (subscription) await subscription.unsubscribe();
      }
      setStatus("Your reminder preferences are saved. You can change them whenever you need.");
    } catch (error) {
      console.error("Could not save Moss reminder preferences.", error);
      setStatus(error.message || "Reminder preferences could not be saved.", true);
    } finally {
      button.disabled = false;
    }
  }

  async function enablePush() {
    const button = $("#moss-enable-push");
    button.disabled = true;
    try {
      const publicKey = window.BLOOMLIST_PUSH_CONFIG?.vapidPublicKey;
      if (!publicKey) {
        throw new Error("Background notifications need the VAPID public key configured for this project first.");
      }
      if (!("Notification" in window) || !("PushManager" in window)) {
        throw new Error("This browser does not support background notifications. Moss can still remind you while BloomList is open.");
      }
      if (!preferences) await loadOnce();
      let permission = Notification.permission;
      if (permission === "default") permission = await Notification.requestPermission();
      if (permission !== "granted") {
        throw new Error(permission === "denied"
          ? "Notifications are blocked in browser settings. You can still use in-app reminders."
          : "No problem — background notifications remain off until you allow them.");
      }
      const registration = await window.BloomListPWA.getRegistration();
      const existing = await registration.pushManager.getSubscription();
      const subscription = existing || await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: decodeApplicationServerKey(publicKey),
      });
      const serialized = subscription.toJSON();
      if (!serialized.endpoint || !serialized.keys?.p256dh || !serialized.keys?.auth) {
        throw new Error("The browser returned an incomplete notification subscription. Please try again.");
      }
      const user = auth.getUser();
      const { error } = await auth.client.from("moss_push_subscriptions").upsert({
        user_id: user.id,
        endpoint: serialized.endpoint,
        p256dh: serialized.keys.p256dh,
        auth_secret: serialized.keys.auth,
        expires_at: subscription.expirationTime ? new Date(subscription.expirationTime).toISOString() : null,
      }, { onConflict: "endpoint" });
      if (error) throw error;
      const { data, error: preferencesError } = await auth.client.from("moss_reminder_preferences")
        .upsert({
          ...preferences,
          user_id: user.id,
          reminders_enabled: true,
          desktop_notifications_enabled: true,
        }, { onConflict: "user_id" })
        .select()
        .single();
      if (preferencesError) throw preferencesError;
      preferences = { ...preferenceDefaults, ...data };
      renderPreferences();
      setStatus("Background notifications are enabled. Moss will follow your quiet hours and reminder limit.");
    } catch (error) {
      console.error("Could not enable Moss background notifications.", error);
      setStatus(error.message || "Background notifications could not be enabled.", true);
    } finally {
      button.disabled = false;
    }
  }

  function decodeApplicationServerKey(value) {
    const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
    const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, "=");
    const bytes = Uint8Array.from(atob(padded), (character) => character.charCodeAt(0));
    return bytes;
  }

  async function createReminder(event) {
    event.preventDefault();
    if (!reminderForm.reportValidity()) return;
    const repeat = $("#moss-new-reminder-repeat").value;
    const interval = Number($("#moss-new-reminder-interval").value);
    if (repeat === "custom" && (!Number.isInteger(interval) || interval < 1 || interval > 365)) {
      setStatus("Choose a repeat interval from 1 to 365 days.", true);
      return;
    }
    const date = new Date($("#moss-new-reminder-at").value);
    if (Number.isNaN(date.getTime())) {
      setStatus("Choose a valid reminder date and time.", true);
      return;
    }
    const record = {
      user_id: auth.getUser().id,
      category: $("#moss-new-reminder-category").value,
      title: $("#moss-new-reminder-title").value.trim(),
      reminder_at: date.toISOString(),
      repeat_mode: repeat,
      custom_interval_days: repeat === "custom" ? interval : null,
    };
    const button = reminderForm.querySelector("button[type=submit]");
    button.disabled = true;
    try {
      const { data, error } = await auth.client.from("moss_scheduled_reminders")
        .insert(record)
        .select("id,user_id,category,title,body,reminder_at,repeat_mode,custom_interval_days,snoozed_until,completed_at,dismissed_at")
        .single();
      if (error) throw error;
      reminders.push(data);
      renderReminders();
      reminderForm.reset();
      $("#moss-new-reminder-at").value = localDateTimeValue(new Date(Date.now() + 30 * 60_000));
      $("#moss-new-reminder-interval").hidden = true;
      $("#moss-repeat-interval-label").hidden = true;
      setStatus("Your reminder is saved. Background delivery works after Web Push is configured.");
    } catch (error) {
      console.error("Could not save a Moss reminder.", error);
      setStatus(error.message || "That reminder could not be saved.", true);
    } finally {
      button.disabled = false;
    }
  }

  async function updateReminder(reminder, action) {
    const updates = action === "snooze"
      ? { snoozed_until: new Date(Date.now() + 15 * 60_000).toISOString() }
      : action === "complete"
        ? { completed_at: new Date().toISOString(), snoozed_until: null }
        : { dismissed_at: new Date().toISOString(), snoozed_until: null };
    const { data, error } = await auth.client.from("moss_scheduled_reminders")
      .update(updates)
      .eq("id", reminder.id)
      .eq("user_id", auth.getUser().id)
      .select("id,user_id,category,title,body,reminder_at,repeat_mode,custom_interval_days,snoozed_until,completed_at,dismissed_at")
      .single();
    if (error) throw error;
    reminders = reminders.map((item) => item.id === reminder.id ? data : item);
    renderReminders();
  }

  preferencesForm.addEventListener("submit", (event) => { void savePreferences(event); });
  reminderForm.addEventListener("submit", (event) => { void createReminder(event); });
  $("#moss-reminder-schedule").addEventListener("change", (event) => {
    const weekly = event.currentTarget.value === "weekly";
    $("#moss-reminder-weekday").hidden = !weekly;
    $("#moss-weekday-label").hidden = !weekly;
  });
  $("#moss-new-reminder-repeat").addEventListener("change", (event) => {
    const custom = event.currentTarget.value === "custom";
    $("#moss-new-reminder-interval").hidden = !custom;
    $("#moss-repeat-interval-label").hidden = !custom;
  });
  $("#moss-enable-push").addEventListener("click", () => { void enablePush(); });
  list.addEventListener("click", async (event) => {
    const button = event.target.closest("[data-reminder-action]");
    if (!button) return;
    const card = button.closest("[data-reminder-id]");
    const reminder = reminders.find((item) => item.id === card?.dataset.reminderId);
    if (!reminder) return;
    button.disabled = true;
    try {
      await updateReminder(reminder, button.dataset.reminderAction);
      setStatus(button.dataset.reminderAction === "snooze" ? "Reminder snoozed for 15 minutes." : "That reminder is tucked away.");
    } catch (error) {
      console.error("Could not update a Moss reminder.", error);
      setStatus("That reminder couldn’t be updated. Please try again.", true);
    } finally {
      button.disabled = false;
    }
  });
  $("#profile-open").addEventListener("click", () => { void loadOnce().catch(() => {}); });
  $("#moss-new-reminder-at").value = localDateTimeValue(new Date(Date.now() + 30 * 60_000));

  window.BloomListMossReminders = Object.freeze({
    desktopNotificationsAllowed: () => preferences?.desktop_notifications_enabled !== false,
    reload: () => {
      loaded = false;
      return loadOnce();
    },
  });
})();
