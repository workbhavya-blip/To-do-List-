const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("mossDesktop", {
  getState: () => ipcRenderer.invoke("moss:get-state"),
  moveWindow: (dx, dy) => ipcRenderer.send("moss:move-window", { dx, dy }),
  savePosition: () => ipcRenderer.send("moss:save-position"),
  showContextMenu: () => ipcRenderer.send("moss:show-context-menu"),
  openBloomList: () => ipcRenderer.send("moss:open-bloomlist"),
  openSettings: (tab) => ipcRenderer.send("moss:open-settings", tab),
  hideMoss: () => ipcRenderer.send("moss:hide"),
  signIn: (email, password) => ipcRenderer.invoke("moss:sign-in", { email, password }),
  signOut: () => ipcRenderer.invoke("moss:sign-out"),
  updateSettings: (patch) => ipcRenderer.invoke("moss:update-settings", patch),
  refreshReminders: () => ipcRenderer.invoke("moss:refresh-reminders"),
  onStateUpdate: (callback) => {
    const handler = (_event, state) => callback(state);
    ipcRenderer.on("moss:state-updated", handler);
    return () => ipcRenderer.removeListener("moss:state-updated", handler);
  },
  onReminderPopup: (callback) => {
    const handler = (_event, reminder) => callback(reminder);
    ipcRenderer.on("moss:reminder-popup", handler);
    return () => ipcRenderer.removeListener("moss:reminder-popup", handler);
  },
  onSwitchTab: (callback) => {
    const handler = (_event, tab) => callback(tab);
    ipcRenderer.on("moss:switch-tab", handler);
    return () => ipcRenderer.removeListener("moss:switch-tab", handler);
  },
});
