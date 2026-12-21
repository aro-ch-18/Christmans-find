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
let overlays = []; // one transparent window per display, left to right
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

// Displays Santa flies across, sorted left to right. Displays stacked above or below
// another one are skipped: Santa only flies across displays that sit side by side.
// The main display always takes part.
function flightDisplays() {
  const primary = screen.getPrimaryDisplay();
  const picked = [primary];
  const overlapsX = (a, b) => a.bounds.x < b.bounds.x + b.bounds.width && b.bounds.x < a.bounds.x + a.bounds.width;
  for (const d of screen.getAllDisplays()) {
    if (picked.length >= 4) break;
    if (!picked.some((p) => p.id === d.id || overlapsX(p, d))) picked.push(d);
  }
  return picked.sort((a, b) => a.bounds.x - b.bounds.x);
}

function createOverlay(display, i, n) {
  const win = new BrowserWindow({
    ...display.bounds,
    transparent: true,
    frame: false,
    hasShadow: false,
    enableLargerThanScreen: true,
    resizable: false,
    movable: false,
    focusable: false,
    acceptFirstMouse: true, // a gift can be clicked without first focusing the app (macOS)
    skipTaskbar: true,
    show: false,
    alwaysOnTop: true,
    type: process.platform === 'darwin' ? 'panel' : undefined,
    webPreferences: SECURE_PREFS,
  });
  win.displayId = display.id;
  win.setAlwaysOnTop(true, 'screen-saver');
  win.setIgnoreMouseEvents(true, { forward: true }); // clicks pass through; moves reach the page
  win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true, skipTransformProcessType: true });
  makeStationary(win); // stays put when the user swipes between desktops
  lockDown(win);
  win.loadFile(path.join(__dirname, 'renderer', 'overlay.html'), { query: { screen: String(i), screens: String(n) } });
  return win;
}

function displayBounds(win) {
  const d = screen.getAllDisplays().find((x) => x.id === win.displayId);
  return d ? d.bounds : screen.getPrimaryDisplay().bounds;
}

// (Re)build the overlays when displays are added, removed or moved.
// Only a real layout change rebuilds them, so a flight in progress is not cut off.
let rebuildTimer = null;
let layoutKey = '';
function buildOverlays() {
  const list = flightDisplays();
  const key = JSON.stringify(list.map((d) => [d.id, d.bounds]));
  if (key === layoutKey) return;
  layoutKey = key;
  overlays.forEach((w) => w.destroy());
  overlays = list.map((d, i) => createOverlay(d, i, list.length));
}
function scheduleRebuild() {
  clearTimeout(rebuildTimer);
  rebuildTimer = setTimeout(buildOverlays, 1500); // wait until macOS/Windows settle the new layout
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
  overlays.forEach((w) => { w.webContents.send('np:mode', mode); if (mode !== 'overlay') w.hide(); });
  if (mode === 'window') openSantaWindow();
  buildMenu();
}

function setSound(on) {
  cfg.sound = on;
  saveConfig();
  [...overlays, santaWin].forEach((w) => w && w.webContents.send('np:sound', on));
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
      if (cfg.mode === 'overlay') overlays.forEach((w) => w.webContents.send('np:test'));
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
// Each overlay page shows and hides its own window.
const overlayOf = (e) => overlays.find((w) => !w.isDestroyed() && w.webContents === e.sender);
ipcMain.on('np:active', (e, on) => {
  const win = overlayOf(e);
  if (!win) return;
  if (on && cfg.mode === 'overlay') {
    win.setBounds(displayBounds(win)); // macOS may shift the window on create
    win.showInactive();
    win.setBounds(displayBounds(win));
    makeStationary(win); // re-apply: showing the window can reset it
  } else {
    win.setIgnoreMouseEvents(true, { forward: true });
    win.hide();
  }
});
// The page asks for clicks only while the pointer is over a gift with a message, or its card.
ipcMain.on('np:clickable', (e, on) => {
  const win = overlayOf(e);
  if (win) win.setIgnoreMouseEvents(!on, { forward: true });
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
  buildOverlays();
  ['display-added', 'display-removed', 'display-metrics-changed'].forEach((ev) => screen.on(ev, scheduleRebuild));
  if (cfg.mode === 'window') openSantaWindow();
});
