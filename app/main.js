// North Pole desktop app: a menu bar / tray app that shows Santa and snow
// over the screen when it is this desk's turn. Clicks always pass through.
const { app, BrowserWindow, Tray, Menu, ipcMain, screen, nativeImage, dialog, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');
const { spawn } = require('child_process');
const { makeStationary } = require('./mac-stationary');

// The app retires itself after Christmas.
const RETIRE_AT = new Date(2026, 11, 27, 0, 0, 0); // 27 Dec 2026, local time
const CFG_DIR = path.join(os.homedir(), '.northpole');
const CFG_FILE = path.join(CFG_DIR, 'config.json');
const ROOM_RE = /^[A-Za-z0-9_-]{43}$/;

if (!app.requestSingleInstanceLock()) app.exit(0);

// Keep drawing while macOS switches desktops. During the swipe macOS briefly reports the
// window as hidden, and Chromium then pauses the animation until the swipe ends.
app.commandLine.appendSwitch('disable-backgrounding-occluded-windows');
app.commandLine.appendSwitch('disable-renderer-backgrounding');
app.commandLine.appendSwitch('disable-features', 'MacWebContentsOcclusion');

let cfg = null;
let tray = null;
let overlay = null;
let santaWin = null;

function readConfig() {
  try {
    const c = JSON.parse(fs.readFileSync(CFG_FILE, 'utf8'));
    if (!ROOM_RE.test(c.room) || typeof c.name !== 'string' || typeof c.desk !== 'string') return null;
    c.name = c.name.slice(0, 40);
    if (!['overlay', 'window', 'pause'].includes(c.mode)) c.mode = 'overlay';
    if (typeof c.sound !== 'boolean') c.sound = true;
    return c;
  } catch (_) { return null; }
}

function saveConfig() {
  fs.mkdirSync(CFG_DIR, { recursive: true });
  fs.writeFileSync(CFG_FILE, JSON.stringify(cfg, null, 2), { mode: 0o600 });
}

const SECURE_PREFS = {
  preload: path.join(__dirname, 'preload.js'),
  contextIsolation: true,
  sandbox: true,
  nodeIntegration: false,
  webSecurity: true,
  backgroundThrottling: false,
  autoplayPolicy: 'no-user-gesture-required', // bells play without a click
};

function lockDown(win) {
  // Only our own local files are ever loaded. No navigation, no popups.
  win.webContents.on('will-navigate', (e) => e.preventDefault());
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
}

function createOverlay() {
  const { bounds } = screen.getPrimaryDisplay();
  overlay = new BrowserWindow({
    ...bounds,
    transparent: true,
    frame: false,
    hasShadow: false,
    enableLargerThanScreen: true,
    resizable: false,
    movable: false,
    focusable: false,
    skipTaskbar: true,
    show: false,
    alwaysOnTop: true,
    type: process.platform === 'darwin' ? 'panel' : undefined,
    webPreferences: SECURE_PREFS,
  });
  overlay.setAlwaysOnTop(true, 'screen-saver');
  overlay.setIgnoreMouseEvents(true);
  overlay.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true, skipTransformProcessType: true });
  makeStationary(overlay); // stays put when the user swipes between desktops
  lockDown(overlay);
  overlay.loadFile(path.join(__dirname, 'renderer', 'overlay.html'));
  screen.on('display-metrics-changed', () => overlay && overlay.setBounds(screen.getPrimaryDisplay().bounds));
}

function openSantaWindow() {
  if (santaWin) { santaWin.show(); santaWin.focus(); return; }
  santaWin = new BrowserWindow({
    width: 1000, height: 620, title: 'North Pole', backgroundColor: '#0d1b2e',
    autoHideMenuBar: true, webPreferences: SECURE_PREFS,
  });
  lockDown(santaWin);
  santaWin.loadFile(path.join(__dirname, 'renderer', 'overlay.html'), { query: { win: '1' } });
  santaWin.on('closed', () => (santaWin = null));
}

function setMode(mode) {
  cfg.mode = mode;
  saveConfig();
  if (overlay) overlay.webContents.send('np:mode', mode);
  if (mode !== 'overlay' && overlay) overlay.hide();
  if (mode === 'window') openSantaWindow();
  buildMenu();
}

function setSound(on) {
  cfg.sound = on;
  saveConfig();
  [overlay, santaWin].forEach((w) => w && w.webContents.send('np:sound', on));
}

function buildMenu() {
  const m = cfg.mode;
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: `🎅 North Pole · ${cfg.name}`, enabled: false },
    { type: 'separator' },
    { label: 'Show over my screen', type: 'radio', checked: m === 'overlay', click: () => setMode('overlay') },
    { label: 'Only in the Santa window', type: 'radio', checked: m === 'window', click: () => setMode('window') },
    { label: 'Pause (meetings, screen sharing)', type: 'radio', checked: m === 'pause', click: () => setMode('pause') },
    { type: 'separator' },
    { label: 'Sound (bells and song)', type: 'checkbox', checked: cfg.sound, click: (item) => setSound(item.checked) },
    { label: 'Open Santa window', click: openSantaWindow },
    { label: 'Test Santa on my screen', click: () => {
      if (cfg.mode === 'overlay') overlay.webContents.send('np:test');
      else { openSantaWindow(); setTimeout(() => santaWin && santaWin.webContents.send('np:test'), 800); }
    } },
    { type: 'separator' },
    { label: 'Uninstall North Pole…', click: confirmUninstall },
    { label: 'Quit for today', click: () => app.quit() },
  ]));
  tray.setToolTip(`North Pole · ${m === 'pause' ? 'paused' : 'Santa is on the way'}`);
}

function trayIcon() {
  if (process.platform === 'darwin') {
    const img = nativeImage.createFromPath(path.join(__dirname, 'build', 'trayTemplate.png'));
    img.setTemplateImage(true);
    return img;
  }
  return nativeImage.createFromPath(path.join(__dirname, 'build', 'tray-win.png'));
}

async function confirmUninstall() {
  const { response } = await dialog.showMessageBox({
    type: 'question', buttons: ['Uninstall', 'Cancel'], defaultId: 1, cancelId: 1,
    message: 'Remove North Pole from this computer?',
    detail: 'This deletes the app and its settings. You can join again later with the office link.',
  });
  if (response === 0) removeSelf();
}

// Deletes the app folder and settings after the app quits.
// Only for the installed (packaged) app, so it can never delete a dev checkout.
function removeSelf() {
  app.setLoginItemSettings({ openAtLogin: false });
  if (!app.isPackaged) { app.quit(); return; }
  if (process.platform === 'darwin') {
    const appPath = path.resolve(process.execPath, '..', '..', '..');
    if (!appPath.endsWith('.app')) { app.quit(); return; }
    spawn('/bin/sh', ['-c', 'sleep 2; rm -rf "$1" "$2"', 'sh', appPath, CFG_DIR], { detached: true, stdio: 'ignore' }).unref();
  } else if (process.platform === 'win32') {
    const dir = path.dirname(process.execPath);
    if (!/NorthPole$/i.test(dir)) { app.quit(); return; }
    spawn('cmd.exe', ['/d', '/c', `timeout /t 3 /nobreak >nul & rmdir /s /q "${dir}" & rmdir /s /q "${CFG_DIR}"`],
      { detached: true, stdio: 'ignore', windowsHide: true }).unref();
  }
  app.quit();
}

ipcMain.handle('np:config', () => ({ room: cfg.room, name: cfg.name, desk: cfg.desk, mode: cfg.mode, sound: cfg.sound }));
ipcMain.on('np:active', (_e, on) => {
  if (!overlay) return;
  if (on && cfg.mode === 'overlay') {
    overlay.setBounds(screen.getPrimaryDisplay().bounds); // macOS may shift the window on create
    overlay.showInactive();
    overlay.setBounds(screen.getPrimaryDisplay().bounds);
    const cb = makeStationary(overlay); // re-apply: showing the window can reset it
    if (!app.isPackaged) console.log('overlay collectionBehavior', cb);
  }
  else overlay.hide();
});

app.on('window-all-closed', (e) => e.preventDefault()); // keep running in the tray

app.whenReady().then(() => {
  if (process.platform === 'darwin' && app.dock) app.dock.hide();

  if (new Date() >= RETIRE_AT) { removeSelf(); return; }
  setInterval(() => { if (new Date() >= RETIRE_AT) removeSelf(); }, 60 * 60 * 1000);

  cfg = readConfig();
  if (!cfg) {
    dialog.showMessageBoxSync({
      type: 'info', message: 'North Pole is not set up yet.',
      detail: 'Open your office link and run the install command shown there.',
    });
    app.quit();
    return;
  }
  if (app.isPackaged) app.setLoginItemSettings({ openAtLogin: true });

  tray = new Tray(trayIcon());
  buildMenu();
  createOverlay();
  if (cfg.mode === 'window') openSantaWindow();
});
