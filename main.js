require('dotenv').config();
const { app, BrowserWindow, ipcMain, globalShortcut, screen } = require('electron');
const path = require('path');

// electron-store is ESM-only in v9+, use dynamic import
let store;
async function getStore() {
  if (!store) {
    const { default: Store } = await import('electron-store');
    store = new Store();
  }
  return store;
}

const { askClaude } = require('./src/claude');
const { getGameData } = require('./src/riotClient');

let mainWindow;

async function createWindow() {
  const s = await getStore();
  const savedBounds = s.get('windowBounds', { width: 380, height: 520, x: undefined, y: undefined });

  mainWindow = new BrowserWindow({
    width: savedBounds.width,
    height: savedBounds.height,
    x: savedBounds.x,
    y: savedBounds.y,
    minWidth: 320,
    minHeight: 400,
    frame: false,
    transparent: true,
    alwaysOnTop: true,
    type: 'toolbar',
    skipTaskbar: false,
    resizable: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  mainWindow.setAlwaysOnTop(true, 'screen-saver');
  mainWindow.loadFile(path.join(__dirname, 'renderer', 'index.html'));

  // Save window position/size on move or resize
  const saveBounds = async () => {
    const s = await getStore();
    s.set('windowBounds', mainWindow.getBounds());
  };
  mainWindow.on('moved', saveBounds);
  mainWindow.on('resized', saveBounds);

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.whenReady().then(async () => {
  await createWindow();

  // Global hotkey to toggle widget visibility
  globalShortcut.register('CommandOrControl+Shift+Space', () => {
    if (!mainWindow) return;
    if (mainWindow.isVisible()) {
      mainWindow.hide();
    } else {
      mainWindow.show();
      mainWindow.setAlwaysOnTop(true, 'screen-saver');
      mainWindow.focus();
    }
  });
});

app.on('will-quit', () => {
  globalShortcut.unregisterAll();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

// IPC: Ask a question (with optional live game context)
ipcMain.handle('ask-question', async (_event, question) => {
  const gameData = await getGameData();
  const answer = await askClaude(question, gameData);
  return { answer, hasGameData: gameData !== null };
});

// IPC: Get current game status
ipcMain.handle('get-game-status', async () => {
  const gameData = await getGameData();
  return { inGame: gameData !== null };
});

// IPC: Window controls
ipcMain.on('minimize-window', () => mainWindow?.minimize());
ipcMain.on('close-window', () => mainWindow?.hide());
