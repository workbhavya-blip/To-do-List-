(() => {
  const account = window.BloomListAuth;
  const dialog = document.querySelector("#profile-dialog");
  const profileForm = document.querySelector("#profile-form");
  const passwordForm = document.querySelector("#profile-password-form");
  const avatarInput = document.querySelector("#profile-avatar-file");
  const avatarImage = document.querySelector("#profile-avatar");
  const avatarFallback = document.querySelector("#profile-avatar-fallback");
  const avatarStatus = document.querySelector("#profile-avatar-status");
  const profileStatus = document.querySelector("#profile-status");
  const passwordStatus = document.querySelector("#profile-password-status");
  const deleteStatus = document.querySelector("#profile-delete-status");
  let avatarObjectUrl = null;

  function setStatus(element, message, success = false) {
    element.textContent = message;
    element.style.color = success ? "#42774f" : "";
  }

  function getPreferences(profile) {
    return {
      reduceMotion: profile.preferences?.reduceMotion === true,
      achievementCelebrations: profile.preferences?.achievementCelebrations !== false,
    };
  }

  function applyPreferences(profile) {
    const preferences = getPreferences(profile);
    document.documentElement.classList.toggle("user-reduced-motion", preferences.reduceMotion);
    document.querySelector("#profile-reduced-motion").checked = preferences.reduceMotion;
    document.querySelector("#profile-achievement-celebrations").checked = preferences.achievementCelebrations;
    const celebrationToggle = document.querySelector("#achievement-celebrations-toggle");
    if (celebrationToggle.checked !== preferences.achievementCelebrations) {
      celebrationToggle.checked = preferences.achievementCelebrations;
      celebrationToggle.dispatchEvent(new Event("change", { bubbles: true }));
    }
  }

  async function displayAvatar(path) {
    if (avatarObjectUrl) {
      URL.revokeObjectURL(avatarObjectUrl);
      avatarObjectUrl = null;
    }
    if (!path) {
      avatarImage.removeAttribute("src");
      avatarImage.hidden = true;
      avatarFallback.hidden = false;
      return;
    }
    const { data, error } = await account.client.storage
      .from("profile-avatars")
      .createSignedUrl(path, 3600);
    if (error) throw error;
    avatarImage.src = data.signedUrl;
    avatarImage.hidden = false;
    avatarFallback.hidden = true;
  }

  function renderProfile(profile = account.getProfile()) {
    document.querySelector("#profile-display-name").value = profile.display_name;
    document.querySelector("#profile-email").textContent = account.getUser()?.email || "";
    document.querySelector("#account-name").textContent = profile.display_name || account.getUser()?.email || "My account";
    const focusTutorialStatus = document.querySelector("#focus-tutorial-status");
    if (focusTutorialStatus) {
      const prefs = profile.preferences && typeof profile.preferences === "object" ? profile.preferences : {};
      if (prefs.focusClockTutorialCompletedAt) {
        focusTutorialStatus.textContent = "Focus Clock chapter completed — replay anytime.";
      } else if (prefs.focusClockTutorialSkippedAt) {
        focusTutorialStatus.textContent = "Focus Clock chapter skipped — replay whenever you are ready.";
      } else {
        focusTutorialStatus.textContent = "New chapter available: Focus Clock & Distraction Control.";
      }
    }
    applyPreferences(profile);
    return displayAvatar(profile.avatar_path);
  }

  async function updateProfile(patch) {
    const user = account.getUser();
    const { data, error } = await account.client
      .from("profiles")
      .update(patch)
      .eq("id", user.id)
      .select("id,display_name,avatar_path,preferences,onboarding_completed_at,guided_tour_completed_at,guided_tour_skipped_at,legacy_import_status")
      .single();
    if (error) throw error;
    account.setProfile(data);
    return data;
  }

  document.querySelector("#profile-open").addEventListener("click", async () => {
    setStatus(avatarStatus, "");
    setStatus(profileStatus, "");
    setStatus(passwordStatus, "");
    setStatus(deleteStatus, "");
    document.querySelector("#profile-delete-confirm").value = "";
    try {
      await renderProfile();
      dialog.showModal();
    } catch (error) {
      console.error("Could not load the BloomList profile.", error);
      setStatus(avatarStatus, "Your profile picture couldn’t be loaded. Please try again.");
      dialog.showModal();
    }
  });

  document.querySelectorAll("[data-close-dialog]").forEach((button) => {
    button.addEventListener("click", () => {
      document.getElementById(button.dataset.closeDialog).close();
    });
  });

  profileForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!profileForm.reportValidity()) return;
    const button = profileForm.querySelector("button[type=submit]");
    const name = document.querySelector("#profile-display-name").value.trim();
    if (!name || name.length > 80) {
      setStatus(profileStatus, "Use a display name between 1 and 80 characters.");
      return;
    }
    const oldText = button.textContent;
    button.disabled = true;
    button.textContent = "Saving…";
    setStatus(profileStatus, "");
    const preferences = {
      ...account.getProfile().preferences,
      reduceMotion: document.querySelector("#profile-reduced-motion").checked,
      achievementCelebrations: document.querySelector("#profile-achievement-celebrations").checked,
    };
    try {
      const profile = await updateProfile({ display_name: name, preferences });
      applyPreferences(profile);
      document.querySelector("#account-name").textContent = name;
      setStatus(profileStatus, "Your profile is saved.", true);
    } catch (error) {
      console.error("Could not save the BloomList profile.", error);
      setStatus(profileStatus, "We couldn’t save your profile. Check your connection and try again.");
    } finally {
      button.disabled = false;
      button.textContent = oldText;
    }
  });

  avatarInput.addEventListener("change", async () => {
    const file = avatarInput.files?.[0];
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 2 * 1024 * 1024) {
      setStatus(avatarStatus, "Choose a JPG, PNG, or WebP image smaller than 2 MB.");
      avatarInput.value = "";
      return;
    }
    const user = account.getUser();
    const oldPath = account.getProfile().avatar_path;
    const extension = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
    const path = `${user.id}/${crypto.randomUUID()}.${extension}`;
    avatarInput.disabled = true;
    setStatus(avatarStatus, "Uploading your picture…");
    try {
      const { error: uploadError } = await account.client.storage
        .from("profile-avatars")
        .upload(path, file, { contentType: file.type, upsert: false });
      if (uploadError) throw uploadError;
      let updated;
      try {
        updated = await updateProfile({ avatar_path: path });
      } catch (error) {
        await account.client.storage.from("profile-avatars").remove([path]);
        throw error;
      }
      await displayAvatar(updated.avatar_path);
      if (oldPath) {
        const { error: removeError } = await account.client.storage.from("profile-avatars").remove([oldPath]);
        if (removeError) {
          console.error("Could not remove the previous BloomList avatar.", removeError);
          setStatus(avatarStatus, "Your new picture is saved, but the previous file couldn’t be removed.", false);
          return;
        }
      }
      setStatus(avatarStatus, "Your profile picture is saved.", true);
    } catch (error) {
      console.error("Could not upload the BloomList avatar.", error);
      setStatus(avatarStatus, "We couldn’t save that picture. Check your connection and try again.");
    } finally {
      avatarInput.disabled = false;
      avatarInput.value = "";
    }
  });

  passwordForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!passwordForm.reportValidity()) return;
    const currentPassword = document.querySelector("#profile-current-password").value;
    const newPassword = document.querySelector("#profile-new-password").value;
    const confirmPassword = document.querySelector("#profile-confirm-password").value;
    if (newPassword.length < 12 || !/[A-Za-z]/.test(newPassword) || !/\d/.test(newPassword)) {
      setStatus(passwordStatus, "Use at least 12 characters, including a letter and a number.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setStatus(passwordStatus, "Those new passwords don’t match yet.");
      return;
    }
    const button = passwordForm.querySelector("button[type=submit]");
    const oldText = button.textContent;
    button.disabled = true;
    button.textContent = "Updating…";
    setStatus(passwordStatus, "");
    try {
      const { error: verifyError } = await account.client.auth.signInWithPassword({
        email: account.getUser().email,
        password: currentPassword,
      });
      if (verifyError) throw verifyError;
      const { error } = await account.client.auth.updateUser({ password: newPassword });
      if (error) throw error;
      passwordForm.reset();
      setStatus(passwordStatus, "Your password has been updated.", true);
    } catch (error) {
      console.error("Could not change the BloomList password.", error);
      setStatus(passwordStatus, "We couldn’t update your password. Check your current password and try again.");
    } finally {
      button.disabled = false;
      button.textContent = oldText;
    }
  });

  document.querySelector("#profile-delete-button").addEventListener("click", async (event) => {
    const button = event.currentTarget;
    if (document.querySelector("#profile-delete-confirm").value !== "DELETE") {
      setStatus(deleteStatus, "Type DELETE exactly to confirm account deletion.");
      return;
    }
    if (!window.confirm("Permanently delete your BloomList account and all saved progress? This cannot be undone.")) return;
    button.disabled = true;
    button.textContent = "Deleting…";
    setStatus(deleteStatus, "");
    try {
      const { error } = await account.client.functions.invoke("delete-account", { method: "POST" });
      if (error) throw error;
      account.clearLocalAccountData();
      const { error: signOutError } = await account.client.auth.signOut({ scope: "local" });
      if (signOutError) console.error("The deleted account’s local session could not be cleared.", signOutError);
      window.location.replace(window.location.pathname);
    } catch (error) {
      console.error("Could not delete the BloomList account.", error);
      setStatus(deleteStatus, "We couldn’t delete your account. Confirm the account-deletion service is deployed, then try again.");
      button.disabled = false;
      button.textContent = "Request account deletion";
    }
  });

  let skipTourAfterOnboarding = false;
  const onboardingDoneButton = document.querySelector("#onboarding-done");
  const onboardingTourButton = document.querySelector("#onboarding-tour-start");
  onboardingTourButton.addEventListener("click", () => {
    skipTourAfterOnboarding = true;
    onboardingTourButton.disabled = true;
    onboardingDoneButton.click();
  });

  onboardingDoneButton.addEventListener("click", async () => {
    const button = onboardingDoneButton;
    const status = document.querySelector("#onboarding-status");
    button.disabled = true;
    try {
      const profile = await updateProfile({ onboarding_completed_at: new Date().toISOString() });
      if (profile.onboarding_completed_at) {
        if (skipTourAfterOnboarding && !profile.guided_tour_completed_at) {
          await account.saveGuidedTourStatus(false);
        }
        document.querySelector("#onboarding-dialog").close();
        if (!skipTourAfterOnboarding &&
            !profile.guided_tour_completed_at &&
            !profile.guided_tour_skipped_at) {
          window.BloomListTour.start();
        }
        skipTourAfterOnboarding = false;
      }
    } catch (error) {
      console.error("Could not save BloomList onboarding progress.", error);
      status.textContent = "We couldn’t save that just now. You can try again.";
      skipTourAfterOnboarding = false;
    } finally {
      button.disabled = false;
      onboardingTourButton.disabled = false;
    }
  });

  document.querySelector("#profile-replay-tour").addEventListener("click", () => {
    dialog.close();
    window.BloomListTour.start();
  });

  const replayFocusTutorial = document.querySelector("#settings-replay-focus-tutorial");
  if (replayFocusTutorial) {
    replayFocusTutorial.addEventListener("click", () => {
      dialog.close();
      window.BloomListTour.startFocusChapter();
    });
  }

  const replayFullTour = document.querySelector("#settings-replay-full-tour");
  if (replayFullTour) {
    replayFullTour.addEventListener("click", () => {
      dialog.close();
      window.BloomListTour.start();
    });
  }

  void renderProfile().catch((error) => {
    console.error("Could not apply BloomList account preferences.", error);
  });
})();
