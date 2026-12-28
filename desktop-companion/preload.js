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
  getTasks: () => ipcRenderer.invoke("moss:get-tasks"),
  toggleTask: (taskId, done) => ipcRenderer.invoke("moss:toggle-task", { taskId, done }),
  refreshTasks: () => ipcRenderer.invoke("moss:refresh-tasks"),
  moveWidget: (dx, dy) => ipcRenderer.send("moss:move-widget", { dx, dy }),
  saveWidgetPosition: () => ipcRenderer.send("moss:save-widget-position"),
  setWidgetCollapsed: (collapsed) => ipcRenderer.send("moss:set-widget-collapsed", collapsed),
  hideWidget: () => ipcRenderer.send("moss:hide-widget"),
  onTasksUpdated: (callback) => {
    const handler = (_event, payload) => callback(payload);
    ipcRenderer.on("moss:tasks-updated", handler);
    return () => ipcRenderer.removeListener("moss:tasks-updated", handler);
  },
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
