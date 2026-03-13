const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
  askQuestion: (question) => ipcRenderer.invoke('ask-question', question),
  getGameStatus: () => ipcRenderer.invoke('get-game-status'),
  minimizeWindow: () => ipcRenderer.send('minimize-window'),
  closeWindow: () => ipcRenderer.send('close-window'),
});
