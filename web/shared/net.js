// North Pole network layer: public MQTT brokers + AES-256-GCM end-to-end encryption.
// The brokers only ever see random-looking topic names and ciphertext.
// Every incoming message is decrypted, then strictly validated. Nothing in a
// message is ever executed or inserted as HTML: it can only start the animation.
(function () {
  const BROKERS = [
    'wss://broker.hivemq.com:8884/mqtt',
    'wss://broker.emqx.io:8084/mqtt',
  ];
  const MAX_NAME = 40;
  const MAX_DESKS = 100;
  const MAX_MSG = 300;
  const MAX_SCREENS = 4;
  const enc = new TextEncoder();
  const dec = new TextDecoder();

  const b64u = {
    enc: (bytes) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''),
    dec: (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)),
  };

  function newRoomKey() {
    return b64u.enc(crypto.getRandomValues(new Uint8Array(32)));
  }

  function isRoomKey(k) {
    return typeof k === 'string' && /^[A-Za-z0-9_-]{43}$/.test(k);
  }

  function cleanName(s) {
    // Plain text only, short, no control characters.
    return String(s || '').replace(/[\u0000-\u001f\u007f<>]/g, '').trim().slice(0, MAX_NAME);
  }

  function cleanMsg(s) {
    // Plain text only. Line breaks are kept; other control characters are removed.
    return String(s || '').replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, '').trim().slice(0, MAX_MSG);
  }

  // Number of side-by-side displays a laptop flies across (1 to MAX_SCREENS).
  const cleanScreens = (n) => Math.max(1, Math.min(MAX_SCREENS, Math.floor(+n) || 1));

  // Validate a decrypted message. Returns a clean copy, or null to drop it.
  function validate(m) {
    if (!m || typeof m !== 'object' || typeof m.id !== 'string' || m.id.length > 40) return null;
    if (m.t === 'hello') {
      const name = cleanName(m.name);
      if (!name || typeof m.desk !== 'string' || m.desk.length > 40) return null;
      return { t: 'hello', id: m.id, desk: m.desk, name, kind: m.kind === 'app' ? 'app' : 'tab', screens: cleanScreens(m.screens) };
    }
    if (m.t === 'run') {
      if (!Array.isArray(m.order) || m.order.length < 1 || m.order.length > MAX_DESKS) return null;
      if (!Number.isFinite(m.start) || !Number.isFinite(m.slot)) return null;
      if (m.slot < 3000 || m.slot > 30000) return null;
      const order = m.order.map((o) => ({ desk: String(o && o.desk).slice(0, 40), name: cleanName(o && o.name), screens: cleanScreens(o && o.screens) }));
      const end = m.start + order.reduce((n, o) => n + o.screens, 0) * m.slot;
      // Ignore old/replayed runs and runs scheduled too far ahead.
      if (end < Date.now() || m.start > Date.now() + 10 * 60 * 1000) return null;
      return { t: 'run', id: m.id, start: m.start, slot: m.slot, order, msg: cleanMsg(m.msg) };
    }
    return null;
  }

  async function connect({ roomKey, onMessage, onStatus }) {
    if (!isRoomKey(roomKey)) throw new Error('Bad room key');
    const raw = b64u.dec(roomKey);
    const key = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);
    const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode('northpole-topic:' + roomKey)));
    const topic = 'np/' + Array.from(hash.slice(0, 16), (b) => b.toString(16).padStart(2, '0')).join('');

    const seen = new Set(); // dedupe: we publish to every broker
    const clients = BROKERS.map((url) => {
      const c = mqtt.connect(url, { reconnectPeriod: 4000, connectTimeout: 8000, clean: true });
      c.on('connect', () => { c.subscribe(topic, { qos: 0 }); report(); });
      c.on('close', report);
      c.on('error', () => {});
      c.on('message', async (_t, payload) => {
        try {
          const bytes = new Uint8Array(payload);
          if (bytes.length < 13 || bytes.length > 16384) return;
          const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes.slice(0, 12) }, key, bytes.slice(12));
          const msg = validate(JSON.parse(dec.decode(plain)));
          if (!msg || seen.has(msg.id + msg.t + (msg.start || ''))) return;
          seen.add(msg.id + msg.t + (msg.start || ''));
          if (seen.size > 2000) seen.clear();
          onMessage(msg);
        } catch (_) { /* wrong key, tampered or junk: drop */ }
      });
      return c;
    });

    function report() {
      if (onStatus) onStatus(clients.filter((c) => c.connected).length, clients.length);
    }

    async function send(msg) {
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(JSON.stringify(msg))));
      const out = new Uint8Array(12 + ct.length);
      out.set(iv); out.set(ct, 12);
      clients.forEach((c) => c.connected && c.publish(topic, out, { qos: 0, retain: false }));
    }

    return { send, close: () => clients.forEach((c) => c.end(true)) };
  }

  function msgId() {
    return b64u.enc(crypto.getRandomValues(new Uint8Array(9)));
  }

  window.NorthPoleNet = { connect, newRoomKey, isRoomKey, cleanName, cleanMsg, msgId, MAX_MSG };
})();
