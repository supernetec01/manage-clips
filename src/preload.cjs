const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('cachVuManage', {
  load: () => ipcRenderer.invoke('state:load'),
  chooseFolder: () => ipcRenderer.invoke('folder:choose'),
  openFolder: () => ipcRenderer.invoke('folder:open'),
  chooseFile: (key, folder) => ipcRenderer.invoke('file:choose', key, folder),
  revealFile: (id, key) => ipcRenderer.invoke('file:reveal', id, key),
  saveProject: project => ipcRenderer.invoke('project:save', project),
});
