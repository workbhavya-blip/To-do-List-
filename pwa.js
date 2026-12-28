(() => {
  if (!("serviceWorker" in navigator)) {
    document.dispatchEvent(new CustomEvent("bloomlist:pwa-status", {
      detail: { message: "This browser does not support background notifications." },
    }));
    return;
  }

  let registrationPromise;
  function getRegistration() {
    if (!registrationPromise) {
      registrationPromise = navigator.serviceWorker.register("/service-worker.js", { scope: "/" })
        .catch((error) => {
          registrationPromise = null;
          console.error("Could not register the BloomList service worker.", error);
          document.dispatchEvent(new CustomEvent("bloomlist:pwa-status", {
            detail: { message: "Background notifications could not be prepared. Check that BloomList is served over HTTPS." },
          }));
          throw error;
        });
    }
    return registrationPromise;
  }

  let installPrompt = null;
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    installPrompt = event;
    const button = document.querySelector("#install-bloomlist");
    if (button) button.hidden = false;
  });

  document.querySelector("#install-bloomlist")?.addEventListener("click", async () => {
    if (!installPrompt) return;
    installPrompt.prompt();
    await installPrompt.userChoice;
    installPrompt = null;
    document.querySelector("#install-bloomlist").hidden = true;
  });

  window.BloomListPWA = Object.freeze({ getRegistration });
  void getRegistration().catch(() => {});
})();
