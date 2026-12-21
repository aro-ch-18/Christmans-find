// macOS only: keep the overlay fixed on screen while the user swipes between
// desktops (Spaces). Electron has no option for this, so we set the native
// NSWindow collection behavior directly through the Objective-C runtime.
const CAN_JOIN_ALL_SPACES = 1 << 0;
const STATIONARY = 1 << 4; // does not slide with the Space animation
const IGNORES_CYCLE = 1 << 6;
const FULLSCREEN_AUXILIARY = 1 << 8; // also shows over full-screen apps

let msg = null;

function load() {
  if (msg) return msg;
  const koffi = require('koffi');
  const objc = koffi.load('/usr/lib/libobjc.A.dylib');
  // Pointers are passed as uint64: same registers on arm64 and x64.
  msg = {
    sel: objc.func('uint64 sel_registerName(const char *name)'),
    id: objc.func('objc_msgSend', 'uint64', ['uint64', 'uint64']),
    getU: objc.func('objc_msgSend', 'uint64', ['uint64', 'uint64']),
    setU: objc.func('objc_msgSend', 'void', ['uint64', 'uint64', 'uint64']),
  };
  return msg;
}

// Returns the new behavior value, or null if not on macOS or it failed.
function makeStationary(win) {
  if (process.platform !== 'darwin') return null;
  try {
    const m = load();
    const view = win.getNativeWindowHandle().readBigUInt64LE(0); // NSView*
    if (!view) return null;
    const nswin = m.id(view, m.sel('window'));
    if (!nswin) return null;
    const cur = Number(m.getU(nswin, m.sel('collectionBehavior')));
    const want = (cur | CAN_JOIN_ALL_SPACES | STATIONARY | IGNORES_CYCLE | FULLSCREEN_AUXILIARY) >>> 0;
    m.setU(nswin, m.sel('setCollectionBehavior:'), BigInt(want));
    return Number(m.getU(nswin, m.sel('collectionBehavior')));
  } catch (_) {
    return null; // never break the app over this
  }
}

module.exports = { makeStationary, STATIONARY };
