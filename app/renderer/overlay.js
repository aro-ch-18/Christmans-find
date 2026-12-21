(async function () {
  const isWindow = new URLSearchParams(location.search).get('win') === '1';
  if (isWindow) document.body.classList.add('win');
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
    cancel = NorthPoleScene.schedule(scene, run, cfg.desk, { onActive });
  }

  window.northpole.onMode((m) => { mode = m; if (!draws() && cancel) { cancel(); cancel = null; scene.setSnow(0); onActive(false); } });
  window.northpole.onTest(() => play({ start: Date.now() + 1200, slot: 7000, order: [{ desk: cfg.desk, name: cfg.name }] }));

  const net = await NorthPoleNet.connect({
    roomKey: cfg.room,
    onMessage: (m) => { if (m.t === 'run') play(m); },
    onStatus: (up) => { if (up && !isWindow) hello(); },
  });

  // Only the hidden overlay announces this desk; the Santa window just listens.
  function hello() { net.send({ t: 'hello', id: NorthPoleNet.msgId(), desk: cfg.desk, name: cfg.name, kind: 'app' }); }
  if (!isWindow) setInterval(hello, 15000);
})();
