(function () {
  const $ = (id) => document.getElementById(id);
  const N = NorthPoleNet;
  let key = localStorage.getItem('np-admin-key');

  if (!N.isRoomKey(key)) {
    $('setup').hidden = false;
    $('create').onclick = () => { localStorage.setItem('np-admin-key', N.newRoomKey()); location.reload(); };
    $('importform').onsubmit = (e) => {
      e.preventDefault();
      const k = new URLSearchParams(($('importlink').value.split('#')[1] || '')).get('k');
      if (N.isRoomKey(k)) { localStorage.setItem('np-admin-key', k); location.reload(); }
    };
    return;
  }

  $('panel').hidden = false;
  const link = `${location.origin}/#k=${key}`;
  $('link').textContent = link;
  $('copylink').onclick = async () => { await navigator.clipboard.writeText(link); $('copylink').textContent = 'Copied'; setTimeout(() => ($('copylink').textContent = 'Copy'), 1500); };
  $('forget').onclick = () => {
    if (prompt('Type FORGET to remove this room from this browser. Laptops that joined will need a new link.') === 'FORGET') {
      ['np-admin-key', 'np-desks', 'np-order', 'np-hidden'].forEach((k) => localStorage.removeItem(k));
      location.reload();
    }
  };

  // desks: {desk: {name, kind, seen}} ; order: [desk] ; hidden: [desk]
  const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (_) { return d; } };
  const desks = load('np-desks', {});
  let order = load('np-order', []);
  let hidden = load('np-hidden', []);
  const save = () => {
    localStorage.setItem('np-desks', JSON.stringify(desks));
    localStorage.setItem('np-order', JSON.stringify(order));
    localStorage.setItem('np-hidden', JSON.stringify(hidden));
  };

  function row(desk, i, isHidden) {
    const d = desks[desk];
    const li = document.createElement('li');
    li.dataset.desk = desk;
    const n = document.createElement('span'); n.className = 'n'; n.textContent = isHidden ? '' : i + 1;
    const dot = document.createElement('span'); dot.className = 'dot' + (Date.now() - d.seen < 45000 ? ' on' : '');
    const nm = document.createElement('span'); nm.className = 'nm'; nm.textContent = d.name;
    const kind = document.createElement('span'); kind.className = 'kind';
    kind.textContent = (d.kind === 'app' ? 'app' : 'browser tab') + ((d.screens || 1) > 1 ? ` · ${d.screens} screens` : '');
    li.append(n, dot, nm, kind);
    const btn = (label, fn) => { const b = document.createElement('button'); b.className = 'ghost'; b.textContent = label; b.onclick = fn; li.append(b); };
    if (isHidden) {
      btn('Show', () => { hidden = hidden.filter((x) => x !== desk); order.push(desk); save(); render(); });
    } else {
      btn('Test', () => sendRun([desk], 3000));
      btn('Hide', () => { order = order.filter((x) => x !== desk); hidden.push(desk); save(); render(); });
      li.draggable = true;
      li.ondragstart = () => { li.classList.add('drag'); dragging = desk; };
      li.ondragend = () => { li.classList.remove('drag'); dragging = null; render(); };
      li.ondragover = (e) => {
        e.preventDefault();
        if (!dragging || dragging === desk) return;
        const from = order.indexOf(dragging), to = order.indexOf(desk);
        order.splice(from, 1); order.splice(to, 0, dragging); save(); render();
      };
    }
    return li;
  }
  let dragging = null;

  function render() {
    if (dragging) { // keep DOM stable while dragging, just reorder
      const ol = $('order');
      order.forEach((desk, i) => { const li = ol.querySelector(`[data-desk="${CSS.escape(desk)}"]`); if (li) { li.querySelector('.n').textContent = i + 1; ol.appendChild(li); } });
      return;
    }
    $('order').replaceChildren(...order.map((d, i) => row(d, i, false)));
    $('hidden-list').replaceChildren(...hidden.map((d) => row(d, 0, true)));
    const online = order.filter((d) => Date.now() - desks[d].seen < 45000).length;
    $('count').textContent = `${online} of ${order.length} online now.`;
    const slot = +$('slot').value || 7;
    const secs = screenCount(order) * slot;
    $('eta').textContent = order.length ? `The full route takes about ${Math.floor(secs / 60)} min ${secs % 60} s.` : 'No laptops yet. Share the link above.';
  }
  // Each display gets its own slot, so a laptop with two displays takes two slots.
  function screenCount(list) { return list.reduce((n, d) => n + ((desks[d] && desks[d].screens) || 1), 0); }

  // The gift message is kept in this browser so it survives a reload.
  $('msg').value = localStorage.getItem('np-msg') || '';
  const msgCount = () => ($('msgcount').textContent = `${$('msg').value.length}/${N.MAX_MSG}`);
  $('msg').oninput = () => { localStorage.setItem('np-msg', $('msg').value); msgCount(); };
  msgCount();

  render();
  setInterval(render, 5000);
  $('slot').oninput = render;

  let net;
  N.connect({
    roomKey: key,
    onStatus: (up, all) => ($('net').textContent = up ? `connected (${up}/${all} servers)` : 'connecting…'),
    onMessage: (m) => {
      if (m.t !== 'hello') return;
      const known = desks[m.desk];
      desks[m.desk] = { name: m.name, kind: m.kind, screens: m.screens, seen: Date.now() };
      if (!known && !order.includes(m.desk) && !hidden.includes(m.desk)) order.push(m.desk);
      save();
      if (!dragging) render();
    },
  }).then((n) => (net = n));

  function sendRun(deskList, leadMs) {
    if (!net) return alert('Not connected yet. Wait a few seconds.');
    const slot = Math.round((+$('slot').value || 7) * 1000);
    const order = deskList.map((d) => ({ desk: d, name: desks[d].name, screens: desks[d].screens || 1 }));
    const run = { t: 'run', id: N.msgId(), start: Date.now() + leadMs, slot, order, msg: N.cleanMsg($('msg').value) };
    // QoS 0 on public brokers: send a few times, receivers ignore duplicates.
    [0, 700, 1500].forEach((ms) => setTimeout(() => net.send(run), ms));
    return run;
  }

  $('start').onclick = () => {
    if (!order.length) return;
    const lead = Math.max(5, +$('lead').value || 15) * 1000;
    sendRun(order, lead);
    $('start').disabled = true;
    $('start').textContent = 'Santa is on his way…';
    setTimeout(() => { $('start').disabled = false; $('start').textContent = 'Start Santa 🎅'; }, lead + screenCount(order) * (+$('slot').value || 7) * 1000);
  };

  let scene;
  $('preview').onclick = () => {
    NorthPoleSound.unlock();
    scene = scene || NorthPoleScene.create();
    const slot = Math.round((+$('slot').value || 7) * 1000);
    NorthPoleScene.schedule(scene, { start: Date.now() + 1500, slot, order: [{ desk: 'preview', name: 'Preview' }], msg: N.cleanMsg($('msg').value) }, 'preview', {});
  };
})();
