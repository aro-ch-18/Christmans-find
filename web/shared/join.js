(function () {
  const $ = (id) => document.getElementById(id);
  const key = new URLSearchParams(location.hash.slice(1)).get('k');
  if (!NorthPoleNet.isRoomKey(key)) { $('nokey').hidden = false; return; }
  $('join').hidden = false;

  // ---- install commands ----
  const origin = location.origin;
  const cmds = {
    mac: `curl -fsSL ${origin}/install.sh | sh -s -- ${key}`,
    win: `$env:NP_ROOM='${key}'; irm ${origin}/install.ps1 | iex`,
  };
  let os = /Win/i.test(navigator.userAgent) ? 'win' : 'mac';
  function showOs(o) {
    os = o;
    document.querySelectorAll('.tabs button').forEach((b) => b.setAttribute('aria-selected', b.dataset.os === o));
    document.querySelectorAll('.steps').forEach((s) => (s.hidden = s.dataset.for !== o));
    $('cmd').textContent = cmds[o];
    $('readme').href = o === 'mac' ? 'install.sh' : 'install.ps1';
  }
  document.querySelectorAll('.tabs button').forEach((b) => b.addEventListener('click', () => showOs(b.dataset.os)));
  $('copy').addEventListener('click', async () => {
    await navigator.clipboard.writeText(cmds[os]);
    $('copy').textContent = 'Copied';
    setTimeout(() => ($('copy').textContent = 'Copy'), 1500);
  });
  showOs(os);

  // ---- browser-tab fallback ----
  const saved = localStorage.getItem('np-name');
  if (saved) $('name').value = saved;
  $('tabform').addEventListener('submit', (e) => {
    e.preventDefault();
    const name = NorthPoleNet.cleanName($('name').value);
    if (!name) return;
    localStorage.setItem('np-name', name);
    NorthPoleSound.unlock(); // this click lets the browser play sound later
    startTab(name);
  });
  if (saved && sessionStorage.getItem('np-tab') === '1') startTab(saved);

  async function startTab(name) {
    sessionStorage.setItem('np-tab', '1');
    $('join').hidden = true; $('tabmode').hidden = false;
    $('who').textContent = name;
    const soundOn = localStorage.getItem('np-sound') !== 'off';
    NorthPoleSound.setEnabled(soundOn);
    const label = () => ($('soundbtn').textContent = NorthPoleSound.isEnabled() ? '🔔 Sound on' : '🔕 Sound off');
    label();
    $('soundbtn').onclick = () => {
      NorthPoleSound.setEnabled(!NorthPoleSound.isEnabled());
      NorthPoleSound.unlock();
      localStorage.setItem('np-sound', NorthPoleSound.isEnabled() ? 'on' : 'off');
      label();
    };
    // After a page reload the browser needs one click before it can play sound.
    document.addEventListener('pointerdown', () => NorthPoleSound.unlock(), { once: true });
    let desk = localStorage.getItem('np-desk');
    if (!desk) { desk = 'tab-' + NorthPoleNet.msgId(); localStorage.setItem('np-desk', desk); }
    const scene = NorthPoleScene.create();
    let cancel = null;
    const net = await NorthPoleNet.connect({
      roomKey: key,
      onStatus: (up) => ($('status').textContent = up ? 'Connected to the North Pole.' : 'Connecting…'),
      onMessage: (m) => {
        if (m.t !== 'run') return;
        if (cancel) cancel();
        cancel = NorthPoleScene.schedule(scene, m, desk, {});
      },
    });
    const hello = () => net.send({ t: 'hello', id: NorthPoleNet.msgId(), desk, name, kind: 'tab' });
    setTimeout(hello, 1500);
    setInterval(hello, 15000);
  }
})();
