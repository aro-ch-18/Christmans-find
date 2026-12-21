(async function () {
  const q = new URLSearchParams(location.search);
  const isWindow = q.get('win') === '1';
  // Each display has its own overlay page. Screen 0 is the leftmost one.
  const screenIdx = Math.max(0, +q.get('screen') || 0);
  const screens = Math.max(1, +q.get('screens') || 1);
  if (isWindow) document.body.classList.add('win');
  const announces = !isWindow && screenIdx === 0;
  const cfg = await window.northpole.config();
  let mode = cfg.mode;
  NorthPoleSound.setEnabled(cfg.sound);
  window.northpole.onSound((on) => NorthPoleSound.setEnabled(on));
  const scene = NorthPoleScene.create();
  let cancel = null;

  // The overlay shows itself only while a run is active (and only in overlay mode).
  const draws = () => isWindow || mode === 'overlay';
  const onActive = (on) => { if (!isWindow) window.northpole.setActive(on); };

  function play(run) {
    if (!draws()) return;
    if (cancel) cancel();
    cancel = NorthPoleScene.schedule(scene, run, cfg.desk, { onActive, screen: isWindow ? 0 : screenIdx });
  }

  // Clicks pass through the overlay, except over a gift with a message or its card.
  // The app forwards mouse moves to this page so it can tell when the pointer is over one.
  if (!isWindow) {
    let clickable = false;
    const setClickable = (on) => { if (on !== clickable) { clickable = on; window.northpole.setClickable(on); } };
    document.addEventListener('mousemove', (e) => setClickable(!!(e.target.closest && e.target.closest('.np-click'))));
    document.addEventListener('click', () => setTimeout(() => {
      // The card may have just closed under the pointer; let clicks through again.
      if (!document.querySelector('.np-card')) setClickable(false);
    }, 0));
  }

  window.northpole.onMode((m) => { mode = m; if (!draws() && cancel) { cancel(); cancel = null; scene.setSnow(0); onActive(false); } });
  window.northpole.onTest(() => play({ start: Date.now() + 1200, slot: 7000, order: [{ desk: cfg.desk, name: cfg.name, screens: isWindow ? 1 : screens }], msg: 'This is a test gift. Your office will write the real message. 🎄' }));

  const net = await NorthPoleNet.connect({
    roomKey: cfg.room,
    onMessage: (m) => { if (m.t === 'run') play(m); },
    onStatus: (up) => { if (up && announces) hello(); },
  });

  // Only the first overlay announces this desk; other displays and the Santa window just listen.
  function hello() { net.send({ t: 'hello', id: NorthPoleNet.msgId(), desk: cfg.desk, name: cfg.name, kind: 'app', screens }); }
  if (announces) setInterval(hello, 15000);
})();
