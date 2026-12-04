const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('cachVuManage', {
  load: () => ipcRenderer.invoke('state:load'),
  chooseFolder: () => ipcRenderer.invoke('folder:choose'),
  openFolder: () => ipcRenderer.invoke('folder:open'),
  chooseFile: (key, projectId) => ipcRenderer.invoke('file:choose', key, projectId),
  revealFile: (id, key, filename) => ipcRenderer.invoke('file:reveal', id, key, filename),
  openStudio: id => ipcRenderer.invoke('project:open-studio', id),
  openPost: id => ipcRenderer.invoke('project:open-post', id),
  saveChannel: channel => ipcRenderer.invoke('channel:save', channel),
  archiveChannel: (id, archived) => ipcRenderer.invoke('channel:archive', id, archived),
  deleteChannel: id => ipcRenderer.invoke('channel:delete', id),
  saveSchedule: (id, schedule) => ipcRenderer.invoke('channel:schedule', id, schedule),
  scheduleProject: (id, channelId, slot) => ipcRenderer.invoke('project:schedule', id, channelId, slot),
  saveProject: project => ipcRenderer.invoke('project:save', project),
  changeStatus: (id, input) => ipcRenderer.invoke('project:status', id, input),
});
