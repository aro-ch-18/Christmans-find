// North Pole sound: "Jingle Bells" (J. L. Pierpont, 1857, public domain) played as a
// music box, plus sleigh bells. Everything is synthesized with Web Audio: no audio files.
// Each desk plays one line of the song, so the tune travels around the office.
(function () {
  const N = { C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392.0, C5: 523.25 };
  // Four lines of the chorus, each 16 beats: [note, beats]
  const A = [['E4', 1], ['E4', 1], ['E4', 2], ['E4', 1], ['E4', 1], ['E4', 2], ['E4', 1], ['G4', 1], ['C4', 1.5], ['D4', 0.5], ['E4', 4]];
  const LINES = [
    A,
    [['F4', 1], ['F4', 1], ['F4', 1.5], ['F4', 0.5], ['F4', 1], ['E4', 1], ['E4', 1], ['E4', 0.5], ['E4', 0.5], ['E4', 1], ['D4', 1], ['D4', 1], ['E4', 1], ['D4', 2], ['G4', 2]],
    A,
    [['F4', 1], ['F4', 1], ['F4', 1], ['F4', 1], ['F4', 1], ['E4', 1], ['E4', 1], ['E4', 0.5], ['E4', 0.5], ['G4', 1], ['G4', 1], ['F4', 1], ['D4', 1], ['C4', 4]],
  ];

  let ctx = null;
  let enabled = true;
  let noise = null;

  function ac() {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function noiseBuffer(c) {
    if (noise) return noise;
    noise = c.createBuffer(1, c.sampleRate * 0.5, c.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return noise;
  }

  // One music-box note, an octave up, with a soft bell-like overtone.
  function note(c, out, freq, t, len) {
    [[1, 0.5, 'sine'], [2, 0.18, 'sine'], [3.01, 0.06, 'triangle']].forEach(([mul, vol, type]) => {
      const o = c.createOscillator();
      const g = c.createGain();
      o.type = type;
      o.frequency.value = freq * 2 * mul;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(vol, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0005, t + Math.max(0.35, len * 1.6));
      o.connect(g).connect(out);
      o.start(t);
      o.stop(t + Math.max(0.4, len * 1.7));
    });
  }

  // One shake of sleigh bells: a hiss of noise plus a few random high pings.
  function jingle(c, out, t, vol) {
    const src = c.createBufferSource();
    src.buffer = noiseBuffer(c);
    const bp = c.createBiquadFilter();
    bp.type = 'bandpass'; bp.frequency.value = 7500; bp.Q.value = 1.2;
    const g = c.createGain();
    g.gain.setValueAtTime(vol * 0.35, t);
    g.gain.exponentialRampToValueAtTime(0.0005, t + 0.12);
    src.connect(bp).connect(g).connect(out);
    src.start(t, Math.random() * 0.3, 0.15);
    for (let i = 0; i < 4; i++) {
      const o = c.createOscillator();
      const og = c.createGain();
      const tt = t + Math.random() * 0.03;
      o.type = 'sine';
      o.frequency.value = 2600 + Math.random() * 3200;
      og.gain.setValueAtTime(vol * 0.08, tt);
      og.gain.exponentialRampToValueAtTime(0.0003, tt + 0.18);
      o.connect(og).connect(out);
      o.start(tt); o.stop(tt + 0.2);
    }
  }

  // Play while the sleigh crosses: `dur` ms, song line `line` (0..3).
  // The sound pans left to right with the sleigh and fades in and out.
  function flight(dur, line) {
    if (!enabled) return;
    const c = ac();
    const t0 = c.currentTime + 0.05;
    const secs = dur / 1000;
    const pan = c.createStereoPanner();
    pan.pan.setValueAtTime(-0.9, t0);
    pan.pan.linearRampToValueAtTime(0.9, t0 + secs);
    const master = c.createGain();
    master.gain.setValueAtTime(0, t0);
    master.gain.linearRampToValueAtTime(0.32, t0 + secs * 0.15);
    master.gain.setValueAtTime(0.32, t0 + secs * 0.8);
    master.gain.linearRampToValueAtTime(0, t0 + secs);
    master.connect(pan).connect(c.destination);

    // Song line spread over the middle of the flight.
    const beat = (secs * 0.82) / 16;
    let t = t0 + secs * 0.06;
    LINES[((line % 4) + 4) % 4].forEach(([n, b]) => { note(c, master, N[n], t, b * beat); t += b * beat; });

    // Bells shake twice per beat, in time with the gallop.
    for (let tb = t0; tb < t0 + secs; tb += beat / 2) jingle(c, master, tb, 0.9 + Math.random() * 0.2);
  }

  // A small "ding" when the gift lands.
  function gift() {
    if (!enabled) return;
    const c = ac();
    const g = c.createGain();
    g.gain.value = 0.25;
    g.connect(c.destination);
    const t = c.currentTime + 0.02;
    note(c, g, N.G4, t, 0.25);
    note(c, g, N.C5, t + 0.12, 0.6);
  }

  window.NorthPoleSound = {
    flight,
    gift,
    unlock: () => { ac(); }, // call from a click so browsers allow sound
    setEnabled: (on) => { enabled = !!on; },
    isEnabled: () => enabled,
  };
})();
