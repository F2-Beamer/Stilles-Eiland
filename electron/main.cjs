const { app, BrowserWindow, ipcMain, Menu } = require('electron');
const path = require('node:path');
const saves = require('./saves.cjs');

if (process.env.EILAND_DATEN) app.setPath('userData', process.env.EILAND_DATEN);
app.commandLine.appendSwitch('force_high_performance_gpu');
if (!app.requestSingleInstanceLock()) app.quit();
else {
  let win = null, done = false;
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
  app.whenReady().then(() => {
    Menu.setApplicationMenu(null);
    const store = saves(path.join(app.getPath('userData'), 'spielstaende'));
    ipcMain.handle('read', (_, s) => store.read(s));
    ipcMain.handle('write', (_, s, j) => store.write(s, j));
    ipcMain.handle('remove', (_, s) => store.remove(s));
    ipcMain.on('fullscreen', (_, on) => win?.setFullScreen(on));
    const end = () => { done = true; win?.close(); };
    ipcMain.on('quit', end); ipcMain.on('closed', end);
    win = new BrowserWindow({
      width: 1600, height: 900, minWidth: 1024, minHeight: 640, backgroundColor: '#12302f', title: 'Stilles Eiland', icon: path.join(__dirname, 'icon.png'), show: false,
      webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, nodeIntegration: false, sandbox: true, backgroundThrottling: false },
    });
    win.once('ready-to-show', () => { win.maximize(); win.show(); });
    win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    win.webContents.on('will-navigate', (e) => e.preventDefault());
    // Vor dem Schließen speichert das Spiel; hängt es, schließt das Fenster nach vier Sekunden trotzdem.
    win.on('close', (e) => { if (done) return; e.preventDefault(); win.webContents.send('closing'); setTimeout(end, 4000); });
    win.webContents.on('render-process-gone', () => { done = true; app.quit(); });
    win.on('closed', () => { win = null; });
    win.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  });
  app.on('window-all-closed', () => app.quit());
}
