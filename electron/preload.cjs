const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('mealTrackerDesktop', {
  platform: process.platform,
  isDesktop: true,
  notifications: {
    checkPermission: () => ipcRenderer.invoke('notifications:check-permission'),
    schedule: (items) => ipcRenderer.invoke('notifications:schedule', items),
    cancel: (ids) => ipcRenderer.invoke('notifications:cancel', ids),
    cancelAll: () => ipcRenderer.invoke('notifications:cancel-all'),
    show: (payload) => ipcRenderer.invoke('notifications:show', payload),
  },
  files: {
    save: (payload) => ipcRenderer.invoke('file:save', payload),
  },
});
