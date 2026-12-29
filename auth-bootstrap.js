(() => {
  const STATE_KEYS = [
    "get-it-done.tasks.v1",
    "get-it-done.settings.v1",
    "notify.brain-dump.v1",
    "notify.forest.v1",
    "bloomlist.focus.v1",
    "bloomlist.achievements.v1",
    "bloomlist.companion.v1",
    "bloomlist.growth-outbox.v1",
  ];
  const app = document.querySelector("#bloomlist-app");
  const authShell = document.querySelector("#auth-shell");
  const setupMessage = document.querySelector("#auth-setup-message");
  const authSignOut = document.querySelector("#auth-signout");
  const syncStatusElement = document.querySelector("#auth-sync-status");
  const accountControls = document.querySelector("#account-controls");
  const accountName = document.querySelector("#account-name");
  const legacyDialog = document.querySelector("#legacy-import-dialog");
  const legacyStatus = document.querySelector("#legacy-import-status");
  const authForms = {
    login: document.querySelector("#login-form"),
    register: document.querySelector("#register-form"),
    forgot: document.querySelector("#forgot-form"),
    reset: document.querySelector("#reset-form"),
  };
  const nativeStorage = {
    getItem: Storage.prototype.getItem,
    setItem: Storage.prototype.setItem,
    removeItem: Storage.prototype.removeItem,
  };
  const pendingWrites = new Map();
  const writeTimers = new Map();
  const localStorageArea = window.localStorage;
  let supabaseClient = null;
  let activeUser = null;
  let activeProfile = null;
  let openingUserId = null;
  let openingAccount = null;
  let appStarted = false;
  let recoveryMode = false;

  function setAuthView(name) {
    for (const [viewName, form] of Object.entries(authForms)) {
      form.hidden = viewName !== name;
      form.querySelectorAll(".auth-message").forEach((message) => {
        message.textContent = "";
        delete message.dataset.kind;
      });
    }
  }

  function showSetupMessage(message) {
    setupMessage.textContent = message;
    setupMessage.hidden = false;
  }

  function setMessage(id, message, kind = "error") {
    const element = document.querySelector(`#${id}`);
    element.textContent = message;
    element.dataset.kind = kind;
    element.setAttribute("role", kind === "success" ? "status" : "alert");
    element.setAttribute("aria-live", kind === "success" ? "polite" : "assertive");
  }

  function setBusy(form, busy, label) {
    const button = form.querySelector(".auth-submit");
    button.disabled = busy;
    button.classList.toggle("is-loading", busy);
    button.textContent = busy ? label : button.dataset.idleLabel;
  }

  function authErrorMessage(error) {
    const message = String(error?.message || "").toLowerCase();
    if (message.includes("invalid login credentials")) return "That email and password combination doesn’t match.";
    if (message.includes("email not confirmed")) return "Please verify your email from the link we sent before logging in.";
    if (message.includes("rate limit") || message.includes("too many")) return "Too many attempts. Please wait a little and try again.";
    if (message.includes("already registered") || message.includes("already been registered")) {
      return "An account may already use that email. Try logging in or resetting your password.";
    }
    return "We couldn’t complete that request. Check your connection and try again.";
  }

  function isStrongPassword(password) {
    return password.length >= 12 && /[A-Za-z]/.test(password) && /\d/.test(password);
  }

  function appRedirectUrl() {
    return new URL(window.location.pathname, window.location.origin).toString();
  }

  function clearAuthCallbackUrl() {
    if (window.location.search || window.location.hash) {
      window.history.replaceState(null, document.title, window.location.pathname);
    }
  }

  function scopedKey(userId, key) {
    return `bloomlist.account.${encodeURIComponent(userId)}.${key}`;
  }

  function pendingKey(userId, key) {
    return `bloomlist.account.${encodeURIComponent(userId)}.sync-pending.${key}`;
  }

  function showSyncStatus(message, retry = false) {
    syncStatusElement.replaceChildren(document.createTextNode(message));
    syncStatusElement.hidden = false;
    if (retry) {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = "Retry sync";
      button.addEventListener("click", () => flushPendingWrites(activeUser?.id));
      syncStatusElement.append(button);
    }
  }

  function clearSyncStatus() {
    syncStatusElement.replaceChildren();
    syncStatusElement.hidden = true;
  }

  function queueStateWrite(userId, key, value) {
    const queueKey = `${userId}:${key}`;
    pendingWrites.set(queueKey, { userId, key, value });
    clearTimeout(writeTimers.get(queueKey));
    writeTimers.set(queueKey, setTimeout(() => {
      void flushStateWrite(queueKey);
    }, 350));
  }

  async function flushStateWrite(queueKey) {
    clearTimeout(writeTimers.get(queueKey));
    writeTimers.delete(queueKey);
    const write = pendingWrites.get(queueKey);
    if (!write || !supabaseClient) return true;
    pendingWrites.delete(queueKey);

    const { data: sessionData, error: sessionError } = await supabaseClient.auth.getSession();
    if (sessionError || sessionData.session?.user.id !== write.userId) {
      if (!pendingWrites.has(queueKey)) pendingWrites.set(queueKey, write);
      if (activeUser?.id === write.userId) {
        showSyncStatus("Your saved changes are waiting for you to sign in to the same account.", true);
      }
      return false;
    }

    let value = null;
    try {
      value = write.value === null ? null : JSON.parse(write.value);
    } catch (error) {
      console.error(`Could not serialize BloomList state key ${write.key}.`, error);
      if (!pendingWrites.has(queueKey)) pendingWrites.set(queueKey, write);
      if (activeUser?.id === write.userId) showSyncStatus("A saved change could not be uploaded. Reload the page or retry after checking your data.");
      return false;
    }

    const { error } = await supabaseClient.rpc("save_own_bloomlist_state", {
      p_user_id: write.userId,
      p_key: write.key,
      p_value: value,
    });
    if (error) {
      if (!pendingWrites.has(queueKey)) pendingWrites.set(queueKey, write);
      if (activeUser?.id === write.userId) {
        showSyncStatus("Your latest change is saved on this device but hasn’t synced to your account.", true);
      }
      return false;
    }
    if (!pendingWrites.has(queueKey)) {
      nativeStorage.removeItem.call(localStorageArea, pendingKey(write.userId, write.key));
    }
    if (activeUser?.id === write.userId &&
        !Array.from(pendingWrites.values()).some((item) => item.userId === write.userId)) {
      clearSyncStatus();
    }
    return true;
  }

  async function flushPendingWrites(userId) {
    const keys = Array.from(pendingWrites.entries())
      .filter(([, write]) => write.userId === userId)
      .map(([key]) => key);
    const results = await Promise.all(keys.map((key) => flushStateWrite(key)));
    return results.every(Boolean);
  }

  function installAccountStorage() {
    Storage.prototype.getItem = function getAccountItem(key) {
      if (this === localStorageArea && activeUser && STATE_KEYS.includes(String(key))) {
        return nativeStorage.getItem.call(this, scopedKey(activeUser.id, String(key)));
      }
      return nativeStorage.getItem.call(this, key);
    };
    Storage.prototype.setItem = function setAccountItem(key, value) {
      if (this === localStorageArea && activeUser && STATE_KEYS.includes(String(key))) {
        const stateKey = String(key);
        const serialized = String(value);
        nativeStorage.setItem.call(this, scopedKey(activeUser.id, stateKey), serialized);
        nativeStorage.setItem.call(this, pendingKey(activeUser.id, stateKey), "1");
        queueStateWrite(activeUser.id, stateKey, serialized);
        return;
      }
      return nativeStorage.setItem.call(this, key, value);
    };
    Storage.prototype.removeItem = function removeAccountItem(key) {
      if (this === localStorageArea && activeUser && STATE_KEYS.includes(String(key))) {
        const stateKey = String(key);
        nativeStorage.removeItem.call(this, scopedKey(activeUser.id, stateKey));
        nativeStorage.setItem.call(this, pendingKey(activeUser.id, stateKey), "1");
        queueStateWrite(activeUser.id, stateKey, null);
        return;
      }
      return nativeStorage.removeItem.call(this, key);
    };
  }

  async function getProfile(userId) {
    const { data, error } = await supabaseClient
      .from("profiles")
      .select("id,display_name,avatar_path,preferences,onboarding_completed_at,guided_tour_completed_at,guided_tour_skipped_at,legacy_import_status")
      .eq("id", userId)
      .single();
    if (error) throw error;
    return data;
  }

  async function getAccountState() {
    const { data, error } = await supabaseClient
      .from("bloomlist_user_state")
      .select("state_key,state_value");
    if (error) throw error;
    return new Map((data || []).map((row) => [row.state_key, row.state_value]));
  }

  function collectLegacyState() {
    return new Map(STATE_KEYS
      .map((key) => [key, nativeStorage.getItem.call(localStorageArea, key)])
      .filter(([, value]) => value !== null));
  }

  async function updateImportStatus(userId, status) {
    const { data, error } = await supabaseClient
      .from("profiles")
      .update({ legacy_import_status: status })
      .eq("id", userId)
      .select("id,display_name,avatar_path,preferences,onboarding_completed_at,guided_tour_completed_at,guided_tour_skipped_at,legacy_import_status")
      .single();
    if (error) throw error;
    activeProfile = data;
  }

  function askLegacyImport(errorMessage = "") {
    return new Promise((resolve) => {
      let settled = false;
      const finish = (choice) => {
        if (settled) return;
        settled = true;
        legacyDialog.close();
        resolve(choice);
      };
      legacyStatus.textContent = errorMessage;
      const confirmButton = document.querySelector("#legacy-import-confirm");
      const declineButton = document.querySelector("#legacy-import-decline");
      confirmButton.textContent = errorMessage ? "Try import again" : "Import to my account";
      declineButton.textContent = "Start fresh";
      confirmButton.onclick = () => finish(true);
      declineButton.onclick = () => finish(false);
      legacyDialog.addEventListener("cancel", (event) => {
        event.preventDefault();
        finish(false);
      }, { once: true });
      legacyDialog.showModal();
    });
  }

  async function importLegacyState(userId, legacyState) {
    const state = {};
    for (const [key, serialized] of legacyState) {
      try {
        state[key] = JSON.parse(serialized);
      } catch (error) {
        console.error(`Could not import legacy BloomList data for ${key}.`, error);
        throw new Error("Some browser data isn’t valid JSON, so it could not be imported.");
      }
    }
    const { error } = await supabaseClient.rpc("import_own_bloomlist_state", {
      p_user_id: userId,
      p_state: state,
    });
    if (error) throw error;
    for (const [key, serialized] of legacyState) {
      nativeStorage.setItem.call(localStorageArea, scopedKey(userId, key), serialized);
    }
  }

  async function handleLegacyImport(profile, userId) {
    const legacyState = collectLegacyState();
    if (profile.legacy_import_status !== "pending" || legacyState.size === 0) return profile;
    let failureMessage = "";
    while (true) {
      const shouldImport = await askLegacyImport(failureMessage);
      if (!shouldImport) {
        await updateImportStatus(userId, "declined");
        return activeProfile;
      }
      try {
        await importLegacyState(userId, legacyState);
        activeProfile = { ...profile, legacy_import_status: "imported" };
        return activeProfile;
      } catch (error) {
        console.error("Could not complete the browser data import.", error);
        failureMessage = "We couldn’t finish the import. Your original browser data is untouched. Check your connection and try again, or continue without importing.";
      }
    }
  }

  function restoreAccountStorage(userId, remoteState) {
    for (const key of STATE_KEYS) {
      const accountKey = scopedKey(userId, key);
      const dirty = nativeStorage.getItem.call(localStorageArea, pendingKey(userId, key)) === "1";
      if (dirty) {
        queueStateWrite(userId, key, nativeStorage.getItem.call(localStorageArea, accountKey));
        continue;
      }
      if (remoteState.has(key)) {
        nativeStorage.setItem.call(localStorageArea, accountKey, JSON.stringify(remoteState.get(key)));
      } else {
        const cached = nativeStorage.getItem.call(localStorageArea, accountKey);
        if (cached !== null) {
          nativeStorage.setItem.call(localStorageArea, pendingKey(userId, key), "1");
          queueStateWrite(userId, key, cached);
        }
      }
    }
  }

  function loadFeatureScript(source) {
    return new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = source;
      script.async = false;
      script.onload = () => resolve();
      script.onerror = () => reject(new Error(`Could not load ${source}.`));
      document.body.append(script);
    });
  }

  function getLocalLoginDate() {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const day = String(now.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }

  async function recordDailyLogin(userId) {
    const status = document.querySelector("#daily-login-status");
    const retryButton = document.querySelector("#daily-login-retry");
    try {
      if (!userId || !supabaseClient) throw new Error("A signed-in BloomList account is required.");
      const { error } = await supabaseClient.rpc("record_daily_login", {
        p_login_date: getLocalLoginDate(),
      });
      if (error) throw error;
      if (status) status.textContent = "Today’s visit is in your calendar. Come back whenever it feels right.";
      if (retryButton) retryButton.hidden = true;
      window.BloomListDailyLoginJustRecorded = true;
      document.dispatchEvent(new Event("bloomlist:daily-login-recorded"));
      return true;
    } catch (error) {
      console.error("Could not save today’s BloomList login.", error);
      if (status) {
        status.textContent = "Today’s visit couldn’t be saved yet. Check your connection or database setup, then try again.";
      }
      if (retryButton) retryButton.hidden = false;
      return false;
    }
  }

  function exposeAccountApi() {
    window.BloomListAuth = Object.freeze({
      client: supabaseClient,
      getUser: () => activeUser,
      getProfile: () => activeProfile,
      recordDailyLogin: () => recordDailyLogin(activeUser?.id),
      setProfile: (profile) => { activeProfile = profile; },
      async saveGuidedTourStatus(completed, options = {}) {
        const user = activeUser;
        if (!user?.id) throw new Error("Sign in to save your Moss tutorial progress.");
        const timestamp = new Date().toISOString();
        const existingPrefs = activeProfile?.preferences && typeof activeProfile.preferences === "object"
          ? activeProfile.preferences
          : {};
        const nextPrefs = {
          ...existingPrefs,
          guidedTourVersion: 2,
        };
        if (options.focusClockCompleted) {
          nextPrefs.focusClockTutorialCompletedAt = timestamp;
          nextPrefs.focusClockTutorialSkippedAt = null;
        } else if (options.focusClockSkipped) {
          if (!nextPrefs.focusClockTutorialCompletedAt) {
            nextPrefs.focusClockTutorialSkippedAt = timestamp;
          }
        }
        const update = { preferences: nextPrefs };
        if (!options.chapterOnly) {
          if (completed) {
            update.guided_tour_completed_at = timestamp;
            update.guided_tour_skipped_at = null;
          } else {
            update.guided_tour_skipped_at = timestamp;
          }
        }
        const { data, error } = await supabaseClient.from("profiles")
          .update(update)
          .eq("id", user.id)
          .select("id,display_name,avatar_path,preferences,onboarding_completed_at,guided_tour_completed_at,guided_tour_skipped_at,legacy_import_status")
          .single();
        if (error) throw error;
        activeProfile = data;
        return data;
      },
      shouldReduceMotion: () => activeProfile?.preferences?.reduceMotion === true ||
        window.matchMedia("(prefers-reduced-motion: reduce)").matches,
      clearLocalAccountData() {
        if (!activeUser) return;
        const userId = activeUser.id;
        for (const key of STATE_KEYS) {
          nativeStorage.removeItem.call(localStorageArea, scopedKey(userId, key));
          nativeStorage.removeItem.call(localStorageArea, pendingKey(userId, key));
          const queueKey = `${userId}:${key}`;
          clearTimeout(writeTimers.get(queueKey));
          writeTimers.delete(queueKey);
          pendingWrites.delete(queueKey);
        }
      },
      async logout() {
        const synced = await flushPendingWrites(activeUser?.id);
        if (!synced && !window.confirm("Some changes haven’t synced yet. They’ll stay on this device for your next sign-in. Log out anyway?")) return false;
        const { error } = await supabaseClient.auth.signOut();
        if (error) throw error;
        window.location.reload();
        return true;
      },
    });
  }

  async function startAccount(user) {
    let [profile, remoteState] = await Promise.all([
      getProfile(user.id),
      getAccountState(),
    ]);
    profile = await handleLegacyImport(profile, user.id);
    if (profile.legacy_import_status === "imported") remoteState = await getAccountState();

    activeUser = user;
    activeProfile = profile;
    restoreAccountStorage(user.id, remoteState);
    installAccountStorage();
    exposeAccountApi();
    accountName.textContent = profile.display_name || user.email || "My account";

    await loadFeatureScript("forest.js?v=4");
    await loadFeatureScript("garden.js?v=2");
    await loadFeatureScript("companion.js?v=5");
    await loadFeatureScript("navigation.js?v=5");
    await loadFeatureScript("achievements.js?v=3");
    await loadFeatureScript("growth-journal.js?v=3");
    await loadFeatureScript("monthly-growth-report.js?v=2");
    await loadFeatureScript("focus.js?v=4");
    await loadFeatureScript("app.js?v=7");
    await loadFeatureScript("profile.js?v=4");
    await loadFeatureScript("motivation-vault.js?v=1");
    await loadFeatureScript("guided-tour.js?v=7");
    await loadFeatureScript("daily-calendar.js?v=4");
    await loadFeatureScript("moss-reminders.js?v=1");

    appStarted = true;
    app.hidden = false;
    authShell.hidden = true;
    accountControls.hidden = false;
    authSignOut.hidden = true;
    const tourPrefs = profile.preferences && typeof profile.preferences === "object" ? profile.preferences : {};
    const hasSeenFocusChapter = Boolean(tourPrefs.focusClockTutorialCompletedAt || tourPrefs.focusClockTutorialSkippedAt);
    if (!profile.onboarding_completed_at) {
      document.querySelector("#onboarding-dialog").showModal();
    } else if (!profile.guided_tour_completed_at && !profile.guided_tour_skipped_at) {
      window.setTimeout(() => window.BloomListTour.start(), 0);
    } else if (!hasSeenFocusChapter) {
      window.setTimeout(() => window.BloomListTour.startFocusChapter(), 0);
    }
  }

  function openAccount(user) {
    if (appStarted) {
      if (activeUser?.id === user.id) return Promise.resolve();
      window.location.reload();
      return Promise.resolve();
    }
    if (openingAccount && openingUserId === user.id) return openingAccount;
    openingUserId = user.id;
    openingAccount = startAccount(user)
      .catch((error) => {
        console.error("Could not load BloomList account data.", error);
        app.hidden = true;
        authShell.hidden = false;
        accountControls.hidden = true;
        authSignOut.hidden = false;
        showSetupMessage("We couldn’t load this account’s private data. Confirm the BloomList database migration and account policies are applied, then reload to try again.");
      })
      .finally(() => {
        openingAccount = null;
        openingUserId = null;
      });
    return openingAccount;
  }

  function requireConfigured() {
    if (supabaseClient) return true;
    showSetupMessage("Connect a Supabase project first: set its URL and public anon/publishable key in supabase-config.js, then apply the account migration. Never put a service-role key in this website.");
    return false;
  }

  for (const form of Object.values(authForms)) {
    const button = form.querySelector(".auth-submit");
    button.dataset.idleLabel = button.textContent;
  }

  document.querySelectorAll("[data-auth-view]").forEach((button) => {
    button.addEventListener("click", () => setAuthView(button.dataset.authView));
  });
  document.querySelectorAll("[data-password-toggle]").forEach((button) => {
    button.addEventListener("click", () => {
      const input = document.getElementById(button.dataset.passwordToggle);
      const reveal = input.type === "password";
      input.type = reveal ? "text" : "password";
      button.textContent = reveal ? "Hide" : "Show";
      button.setAttribute("aria-label", `${reveal ? "Hide" : "Show"} password`);
    });
  });
  setAuthView("login");

  authForms.login.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!authForms.login.reportValidity()) return;
    if (!requireConfigured()) return;
    const email = document.querySelector("#login-email").value.trim();
    const password = document.querySelector("#login-password").value;
    setBusy(authForms.login, true, "Opening your garden…");
    try {
      const { data, error } = await supabaseClient.auth.signInWithPassword({ email, password });
      if (error) throw error;
      void recordDailyLogin(data.user.id);
      await openAccount(data.user);
    } catch (error) {
      setMessage("login-message", authErrorMessage(error));
    } finally {
      setBusy(authForms.login, false);
    }
  });

  authForms.register.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!authForms.register.reportValidity()) return;
    if (!requireConfigured()) return;
    const name = document.querySelector("#register-name").value.trim();
    const email = document.querySelector("#register-email").value.trim();
    const password = document.querySelector("#register-password").value;
    const confirm = document.querySelector("#register-confirm").value;
    if (!name) {
      setMessage("register-message", "Add a name for your garden profile.");
      return;
    }
    if (name.length > 80) {
      setMessage("register-message", "Keep your display name to 80 characters or fewer.");
      return;
    }
    if (!isStrongPassword(password)) {
      setMessage("register-message", "Use at least 12 characters, including a letter and a number.");
      return;
    }
    if (password !== confirm) {
      setMessage("register-message", "Those passwords don’t match yet.");
      return;
    }
    setBusy(authForms.register, true, "Planting your garden…");
    try {
      const { data, error } = await supabaseClient.auth.signUp({
        email,
        password,
        options: {
          data: { full_name: name },
          emailRedirectTo: appRedirectUrl(),
        },
      });
      if (error) throw error;
      if (data.session && data.user) {
        void recordDailyLogin(data.user.id);
        await openAccount(data.user);
      } else {
        setMessage("register-message", "Account request received. Check your email to verify your address, then log in.", "success");
      }
    } catch (error) {
      setMessage("register-message", authErrorMessage(error));
    } finally {
      setBusy(authForms.register, false);
    }
  });

  authForms.forgot.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!authForms.forgot.reportValidity()) return;
    if (!requireConfigured()) return;
    setBusy(authForms.forgot, true, "Sending link…");
    try {
      const email = document.querySelector("#forgot-email").value.trim();
      const { error } = await supabaseClient.auth.resetPasswordForEmail(email, { redirectTo: appRedirectUrl() });
      if (error) throw error;
      setMessage("forgot-message", "If an account matches that email, a secure reset link is on its way.", "success");
    } catch (error) {
      setMessage("forgot-message", authErrorMessage(error));
    } finally {
      setBusy(authForms.forgot, false);
    }
  });

  authForms.reset.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!authForms.reset.reportValidity()) return;
    if (!requireConfigured()) return;
    const password = document.querySelector("#reset-password").value;
    const confirm = document.querySelector("#reset-confirm").value;
    if (!isStrongPassword(password)) {
      setMessage("reset-message", "Use at least 12 characters, including a letter and a number.");
      return;
    }
    if (password !== confirm) {
      setMessage("reset-message", "Those passwords don’t match yet.");
      return;
    }
    setBusy(authForms.reset, true, "Saving password…");
    try {
      const { data, error } = await supabaseClient.auth.updateUser({ password });
      if (error) throw error;
      recoveryMode = false;
      clearAuthCallbackUrl();
      await openAccount(data.user);
    } catch (error) {
      setMessage("reset-message", authErrorMessage(error));
    } finally {
      setBusy(authForms.reset, false);
    }
  });

  document.querySelector("#logout-button").addEventListener("click", async (event) => {
    const button = event.currentTarget;
    button.disabled = true;
    try {
      await window.BloomListAuth.logout();
    } catch (error) {
      console.error("Could not log out from BloomList.", error);
      button.disabled = false;
      showSyncStatus("We couldn’t log out. Please try again.");
    }
  });

  authSignOut.addEventListener("click", async () => {
    authSignOut.disabled = true;
    const { error } = await supabaseClient.auth.signOut();
    if (error) {
      authSignOut.disabled = false;
      showSetupMessage("We couldn’t sign out. Please try again.");
      return;
    }
    window.location.reload();
  });

  function loadSupabaseLibrary() {
    return new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.js";
      script.onload = () => resolve();
      script.onerror = () => reject(new Error("Could not load Supabase Auth."));
      document.head.append(script);
    });
  }

  async function initializeSupabase() {
    const config = window.BLOOMLIST_SUPABASE_CONFIG;
    const configured = config &&
      typeof config.url === "string" &&
      /^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(config.url) &&
      typeof config.anonKey === "string" &&
      !config.anonKey.startsWith("YOUR_") &&
      config.anonKey.length > 20;
    if (!configured) {
      requireConfigured();
      return;
    }
    if (window.location.protocol === "file:") {
      showSetupMessage("For secure sign-in, serve BloomList from localhost or HTTPS instead of opening the HTML file directly.");
      return;
    }
    if (window.location.protocol !== "https:" &&
        !["localhost", "127.0.0.1"].includes(window.location.hostname)) {
      showSetupMessage("Secure sign-in requires HTTPS. Open BloomList from a secure HTTPS address.");
      return;
    }
    if (!window.supabase?.createClient) {
      try {
        await loadSupabaseLibrary();
      } catch (error) {
        console.error("Could not load the Supabase client.", error);
        showSetupMessage("The account service couldn’t load. Check your internet connection and reload BloomList.");
        return;
      }
    }
    if (!window.supabase?.createClient) {
      showSetupMessage("The account service couldn’t start. Reload BloomList and try again.");
      return;
    }

    supabaseClient = window.supabase.createClient(config.url, config.anonKey, {
      auth: { autoRefreshToken: true, detectSessionInUrl: true, persistSession: true },
    });
    supabaseClient.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY") {
        recoveryMode = true;
        clearAuthCallbackUrl();
        setAuthView("reset");
        return;
      }
      if (event === "SIGNED_OUT" && appStarted) {
        window.location.reload();
        return;
      }
      if (session?.user && !recoveryMode) {
        clearAuthCallbackUrl();
        setTimeout(() => { void openAccount(session.user); }, 0);
      }
    });
    try {
      const { data, error } = await supabaseClient.auth.getSession();
      if (error) throw error;
      if (data.session?.user && !recoveryMode) await openAccount(data.session.user);
    } catch (error) {
      console.error("Could not check the BloomList sign-in session.", error);
      showSetupMessage("We couldn’t check your sign-in session. Reload the page and try again.");
    }
  }

  void initializeSupabase();
})();
