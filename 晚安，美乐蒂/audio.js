/* Local Foley, room acoustics, music and the two recorded doll lines. */
(() => {
  'use strict';

  const clamp = (n, low, high) => Math.min(high, Math.max(low, Number(n) || 0));
  const random = (low, high) => low + Math.random() * (high - low);
  const tune = [659.25, 783.99, 698.46, 493.88, 698.46, 659.25, 466.16];
  const tuneRhythm = [0.62, 0.33, 1.04, 1.31, 0.69, 0.99, 4.1];
  const keys = [392.00, 493.88, 622.25, 783.99];
  const recordingDuration = 9.2;

  let ctx, outside, room, close, ambience, mains, muffle, gate, userGain, noise;
  let hunterFilter, hunterLevel, hunterPanner, acoustic = null;
  let lastAcousticUpdate = -1, lastCutoff = -1, lastLevel = -1, lastPan = -2;
  let volume = 0.78, muted = false, paused = false, hidden = false;
  let playbackRequested = false, sleepTimer = 0, suspendPending = null;
  let power = true;
  let threat = 0, direction = 0, foot = 1, lastStep = -1;
  let landingSignal = false, lastLanding = -10;
  let nextFoot, nextPulse, nextTune, nextTimber, nextBreath, noteIndex = 0;
  let quietUntil = 0, nextLine = 0, lastBreath = -10, finishing = false;
  let motifPitch = 1;
  const lastRoomSound = new Map();
  const words = Object.create(null);
  const transients = new Map();

  function gain(value) {
    const node = ctx.createGain();
    node.gain.value = value;
    return node;
  }

  function filter(type, hz, q = 0.7) {
    const node = ctx.createBiquadFilter();
    node.type = type;
    node.frequency.value = hz;
    node.Q.value = q;
    return node;
  }

  // Anchor the current value before replacing an unfinished ramp.
  function anchor(param, t) {
    if (typeof param.cancelAndHoldAtTime === 'function') param.cancelAndHoldAtTime(t);
    else {
      const value = param.value;
      param.cancelScheduledValues(t);
      param.setValueAtTime(value, t);
    }
  }

  function glide(param, value, duration = 0.07) {
    const t = ctx.currentTime;
    anchor(param, t);
    param.linearRampToValueAtTime(value, t + duration);
  }

  function noiseBuffer(seconds, channels, decay = 0) {
    const length = Math.ceil(ctx.sampleRate * seconds);
    const buffer = ctx.createBuffer(channels, length, ctx.sampleRate);
    for (let c = 0; c < channels; c++) {
      const data = buffer.getChannelData(c);
      let previous = 0;
      for (let i = 0; i < length; i++) {
        const white = random(-1, 1);
        if (!decay) data[i] = white;
        else {
          previous = previous * 0.52 + white * 0.48;
          const time = i / ctx.sampleRate;
          const tapTime = time - c * 0.0017;
          const distanceFromTap = Math.min(Math.abs(tapTime - 0.019), Math.abs(tapTime - 0.042), Math.abs(tapTime - 0.069));
          const reflection = Math.max(0, 1 - distanceFromTap / 0.002) * 0.8;
          data[i] = (time < 0.018 ? 0 : previous * (0.44 + reflection)) * Math.exp(-time * decay);
        }
      }
    }
    return buffer;
  }

  function sustainedOscillator(hz, amplitude, tremolo) {
    const osc = ctx.createOscillator(), level = gain(amplitude);
    osc.frequency.value = hz;
    osc.connect(level).connect(mains);
    osc.start();
    const lfo = ctx.createOscillator(), amount = gain(amplitude * 0.36);
    lfo.frequency.value = tremolo;
    lfo.connect(amount).connect(level.gain);
    lfo.start();
  }

  function airLoop(kind, hz, q, amplitude, rate) {
    const source = ctx.createBufferSource(), shape = filter(kind, hz, q);
    source.buffer = noise;
    source.loop = true;
    source.playbackRate.value = rate;
    source.connect(shape).connect(gain(amplitude)).connect(ambience);
    source.start(0, random(0, noise.duration));
  }

  function reschedule() {
    const now = ctx.currentTime;
    nextFoot = now + 0.6;
    nextPulse = now + 0.28;
    nextTune = now + 2.4;
    nextTimber = now + random(4.2, 7.3);
    nextBreath = now + 1.6;
  }

  const audible = () => !muted && volume > 0;

  function sleepWhenSilent() {
    clearTimeout(sleepTimer);
    if (!ctx || (!paused && audible()) || typeof ctx.suspend !== 'function') return;
    // Let the gain envelope finish before parking the hardware. Short menu transitions
    // only cancel this timer and never interrupt the audio device.
    sleepTimer = setTimeout(() => {
      sleepTimer = 0;
      if ((!paused && audible()) || ctx.state !== 'running' || suspendPending) return;
      let pending;
      try { pending = ctx.suspend().catch(() => {}); }
      catch { return; }
      suspendPending = pending;
      pending.then(() => {
        if (suspendPending === pending) suspendPending = null;
        if (!paused && audible() && ctx.state === 'suspended') init();
      });
    }, 180);
  }

  function init() {
    playbackRequested = true;
    if (!audible()) return Promise.resolve(false);
    clearTimeout(sleepTimer);
    if (!ctx) {
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (!Audio) return Promise.resolve(false);
      try { ctx = new Audio({latencyHint: 'interactive'}); }
      catch { return Promise.resolve(false); }
      const limiter = ctx.createDynamicsCompressor();
      limiter.threshold.value = -12;
      limiter.knee.value = 10;
      limiter.ratio.value = 12;
      limiter.attack.value = 0.003;
      limiter.release.value = 0.15;
      gate = gain(0);
      userGain = gain(muted ? 0 : volume);
      outside = gain(1);
      room = gain(0.20);
      close = gain(0.84);
      ambience = gain(0.82);
      mains = gain(power ? 1 : 0);
      mains.connect(ambience);
      muffle = filter('lowpass', hidden ? 780 : 15000, 0.55);
      outside.connect(muffle).connect(limiter);
      close.connect(limiter);
      // One moving source for every part of the doll's footsteps and voice.
      // A spoken syllable already in flight continues to follow a turn or a doorway.
      hunterFilter = filter('lowpass', 12000, 0.65);
      hunterFilter.channelCountMode = 'explicit';
      hunterFilter.channelCount = 1;
      hunterLevel = gain(1);
      hunterPanner = ctx.createStereoPanner?.();
      hunterFilter.connect(hunterLevel);
      if (hunterPanner) hunterLevel.connect(hunterPanner).connect(outside);
      else hunterLevel.connect(outside);
      const reverb = ctx.createConvolver();
      reverb.buffer = noiseBuffer(1.63, 2, 3.75);
      muffle.connect(reverb).connect(room).connect(limiter);
      ambience.connect(gain(0.62)).connect(outside);
      limiter.connect(gate).connect(userGain).connect(ctx.destination);
      noise = noiseBuffer(3.7, 1);
      for (const [key, encoded] of Object.entries(window.MelodyDollVoice || {})) {
        const bytes = atob(encoded);
        const clip = ctx.createBuffer(1, bytes.length, 16000);
        const data = clip.getChannelData(0);
        for (let i = 0; i < bytes.length; i++) {
          const v = bytes.charCodeAt(i);
          data[i] = (v & 128 ? -1 : 1) * (Math.pow(256, (v & 127) / 127) - 1) / 255;
        }
        words[key] = clip;
      }
      airLoop('lowpass', 340, 0.6, 0.095, 0.71);
      airLoop('bandpass', 1130, 1.15, 0.035, 1.07);
      sustainedOscillator(54.99, 0.040, 0.079);
      sustainedOscillator(82.72, 0.017, 0.13);
      sustainedOscillator(110.43, 0.012, 0.067);
      reschedule();
      updateHunterSound(true);
      window.setInterval(tick, 100);
      glide(gate.gain, paused ? 0 : 1, 0.4);
    }
    if (paused) sleepWhenSilent();
    if (ctx.state !== 'running' || suspendPending) {
      // Call resume inside the original gesture even if an earlier suspend is settling.
      const waking = ctx.resume();
      updateHunterSound(true);
      return waking.then(() => true, () => false);
    }
    return Promise.resolve(true);
  }

  // Each voice owns its nodes and releases them even when stopped mid-scene.
  function voice(source, nodes, at, length, peak, pan, bus, attack, offset, sustain = false) {
    const envelope = gain(0.00001);
    const owned = [source, ...nodes, envelope];
    let last = source;
    for (const node of nodes) { last.connect(node); last = node; }
    last.connect(envelope);
    envelope.gain.setValueAtTime(0.00001, at);
    envelope.gain.exponentialRampToValueAtTime(Math.max(0.00002, peak), at + Math.min(attack, length * 0.6));
    if (sustain) envelope.gain.setValueAtTime(peak, at + length - 0.035);
    envelope.gain.exponentialRampToValueAtTime(0.00001, at + length);
    if (ctx.createStereoPanner && bus !== hunterFilter) {
      const panner = ctx.createStereoPanner();
      panner.pan.value = clamp(pan, -1, 1);
      envelope.connect(panner).connect(bus);
      owned.push(panner);
    } else envelope.connect(bus);
    transients.set(source, envelope);
    source.onended = () => {
      transients.delete(source);
      owned.forEach(node => node.disconnect());
    };
    if (offset === undefined) source.start(at);
    else source.start(at, offset);
    source.stop(at + length + 0.025);
  }

  function tone(at, hz, to, length, peak, pan, wave = 'sine', attack = 0.005, bus = outside) {
    const source = ctx.createOscillator();
    source.type = wave;
    source.frequency.setValueAtTime(hz, at);
    if (hz !== to) source.frequency.exponentialRampToValueAtTime(to, at + length);
    voice(source, [], at, length, peak, pan, bus, attack);
  }

  function hiss(at, hz, to, q, length, peak, pan, attack = 0.012, bus = outside, kind = 'bandpass') {
    const source = ctx.createBufferSource();
    source.buffer = noise;
    source.loop = true;
    const shape = filter(kind, hz, q);
    shape.frequency.setValueAtTime(hz, at);
    if (hz !== to) shape.frequency.exponentialRampToValueAtTime(to, at + length);
    voice(source, [shape], at, length, peak, pan, bus, attack, random(0, noise.duration));
  }

  function bell(at, hz, peak, pan) {
    const detune = random(0.997, 1.003);
    tone(at, hz * detune, hz * 0.994, 1.5, peak, pan);
    tone(at, hz * 2.003, hz * 1.998, 0.78, peak * 0.38, pan);
    tone(at, hz * 4.11, hz * 4.06, 0.17, peak * 0.27, pan);
    hiss(at, 2900, 1800, 0.65, 0.021, peak * 0.37, pan, 0.002);
  }

  function note(index, pan = 0) {
    if (!ctx || paused || !audible() || !Number.isInteger(index) || index < 0 || index >= keys.length) return;
    const at = ctx.currentTime + 0.012;
    nextTune = at + 7.5;
    bell(at, keys[index], 0.20, clamp(pan, -1, 1));
  }

  function wood(at, pan, strength = 1, bus = outside) {
    tone(at, random(102, 124), 47, 0.16, 0.21 * strength, pan, 'sine', 0.009, bus);
    hiss(at, 540, 184, 0.7, 0.19, 0.6 * strength, pan, 0.005, bus);
    tone(at + 0.017, 177, 128, 0.14, 0.055 * strength, pan, 'triangle', 0.005, bus);
    hiss(at + 0.06, 1750, 640, 1.2, 0.17, 0.10 * strength, pan, 0.017, bus);
  }

  function knock(at, pan, strength) {
    tone(at, 173, 89, 0.18, 0.24 * strength, pan, 'triangle', 0.003);
    tone(at, 393, 279, 0.095, 0.090 * strength, pan);
    hiss(at, 1440, 340, 0.83, 0.082, 0.64 * strength, pan, 0.002);
  }

  function hinge(at, pan, strength = 1) {
    tone(at, 338, 493, 0.66, 0.086 * strength, pan, 'triangle', 0.18);
    tone(at + 0.12, 588, 358, 0.55, 0.056 * strength, pan, 'triangle', 0.09);
    hiss(at, 1020, 2270, 2.4, 0.83, 0.27 * strength, pan, 0.16);
  }

  function whisper(at, pan, strength, bus = close) {
    // Three overlapping breath formants: a short inhale followed by sh / ah.
    hiss(at, 1760, 3270, 1.0, 0.32, 0.22 * strength, pan * 0.84, 0.12, bus);
    hiss(at + 0.29, 4900, 2350, 1.0, 0.7, 0.36 * strength, pan, 0.11, bus);
    hiss(at + 0.41, 1160, 690, 2.3, 0.71, 0.49 * strength, pan, 0.096, bus);
    hiss(at + 0.5, 670, 440, 1.9, 0.62, 0.28 * strength, pan, 0.1, bus);
  }

  function line(key, at, pan, strength, spatial = false) {
    const clip = words[key];
    if (!clip) return;
    function play(delay, rate, level, position, bus) {
      const source = ctx.createBufferSource();
      source.buffer = clip;
      source.playbackRate.value = rate;
      const eq = [filter('highpass', 270, 0.56), filter('lowpass', 4600, 0.65)];
      voice(source, eq, at + delay, clip.duration / rate, level * strength, position, bus, 0.014, 0, true);
    }
    play(0, key === 'found' ? 0.89 : 0.95, spatial ? 0.71 : 0.66, pan, spatial ? hunterFilter : close);
    play(0.071, 0.9, 0.14, -pan * 0.33, spatial ? hunterFilter : outside);
    nextLine = at + random(16, 21);
  }

  function dollWhisper(at, pan, breathLevel, voiceLevel) {
    if ((acoustic && !Number.isFinite(acoustic.distance)) || at - lastBreath < 2.3) return;
    lastBreath = at;
    whisper(at, pan, breathLevel, acoustic ? hunterFilter : close);
    if (at >= nextLine) line('hide', at + 0.22, pan, voiceLevel, Boolean(acoustic));
  }

  function pulse(at, strength) {
    tone(at, 84, 43, 0.19, 0.21 * strength, 0, 'sine', 0.016, close);
    tone(at + 0.17, 71, 44, 0.14, 0.13 * strength, 0, 'sine', 0.01, close);
  }

  function clockBell(at, hz, pan, strength = 1) {
    // The hum, strike tone, minor third and two stretched partials of a tower bell.
    for (const [ratio, seconds, level] of [[0.5,4.3,0.11],[1,4.6,0.23],[1.194,3.9,0.13],[2.017,2.7,0.094],[2.72,1.47,0.061],[4.14,0.65,0.027]]) {
      const pitch = hz * ratio;
      tone(at, pitch * 1.009, pitch, seconds, level * strength, pan, 'sine', ratio < 1 ? 0.028 : 0.011);
    }
    hiss(at, 1460, 390, 1.9, 0.20, 0.18 * strength, pan, 0.006);
  }

  function porcelain(t, hz, p, level) {
    tone(t, hz, hz * 0.998, 1.02, level, p);
    tone(t, hz * 1.571, hz * 1.565, 0.59, level * 0.52, p);
    hiss(t, 4100, 1950, 1.1, 0.038, level * 1.1, p, 0.002);
  }

  function feltString(t, hz, p) {
    tone(t, hz, hz * 0.994, 2.2, 0.10, p, 'triangle', 0.013);
    tone(t, hz * 1.006, hz * 1.003, 1.84, 0.055, p);
    tone(t, hz * 2.009, hz * 2.003, 1.21, 0.044, p);
    hiss(t, 710, 270, 1.3, 0.13, 0.17, p, 0.008);
  }

  function houseSound(roomName, t, directionHint) {
    // Each room has three acoustic objects. A room never repeats its previous gesture.
    const previous = lastRoomSound.get(roomName);
    const choice = previous === undefined ? Math.floor(random(0, 3)) : (previous + 1 + Math.floor(random(0, 2))) % 3;
    lastRoomSound.set(roomName, choice);
    const p = clamp(directionHint * 0.32 + (Math.random() < 0.5 ? -1 : 1) * random(0.43, 0.69), -1, 1);
    if (roomName === '玫瑰茶室') {
      if (choice === 0) {
        const cup = random(1320, 1640);
        porcelain(t, cup, p, 0.085);
        porcelain(t + random(0.33, 0.54), cup * 1.21, p - 0.06, 0.048);
      } else if (choice === 1) {
        // A teapot tipped into an almost-empty china cup.
        hiss(t, 2100, 3680, 2.3, 1.36, 0.25, p, 0.32);
        [0, 0.17, 0.44].forEach((d, i) => tone(t + 0.95 + d, 890 + i * 230, 520 + i * 120, 0.063, 0.062 - i * 0.008, p));
      } else {
        hiss(t, 1130, 1920, 3.8, 0.52, 0.37, p, 0.10);
        tone(t + 0.09, 1180, 1410, 0.42, 0.050, p, 'sine', 0.06);
        porcelain(t + 0.56, random(1580, 1870), p, 0.06);
      }
    } else if (roomName === '月影琴房') {
      const hz = [164.81, 207.65, 246.94][choice];
      if (choice === 0) feltString(t, hz, p);
      else if (choice === 1) {
        hiss(t, 290, 660, 2.5, 0.53, 0.31, p, 0.13);
        tone(t + 0.18, hz, hz * 0.994, 2.26, 0.081, p, 'sine', 0.31);
        tone(t + 0.18, hz * 2.002, hz * 1.996, 1.88, 0.061, p, 'sine', 0.25);
      } else {
        feltString(t, hz, p);
        feltString(t + random(0.8, 1.4), hz * 0.84, p * 0.85);
      }
    } else if (roomName === '星星育婴室') {
      if (choice === 0) {
        hinge(t, p, 0.47);
        hinge(t + random(1.1, 1.6), p * 0.86, 0.29);
      } else if (choice === 1) {
        hiss(t, 1280, 740, 1.1, 0.65, 0.29, p, 0.11);
        hiss(t + 0.48, 1740, 1410, 1.4, 0.91, 0.25, p * 0.72, 0.24);
      } else {
        const hz = random(900, 1080);
        porcelain(t, hz, p, 0.052);
        porcelain(t + 0.46, hz * 1.26, p * 0.7, 0.063);
        porcelain(t + 1.58, hz * 1.51, p * 0.54, 0.048);
      }
    } else if (choice === 0) {
      // A draught through the window casing, with a thin pitched leak above it.
      hiss(t, 490, 1030, 1.3, 1.9, 0.36, p, 0.42);
      tone(t + 0.16, 425, 477, 1.47, 0.047, p, 'sine', 0.51);
    } else if (choice === 1) {
      for (const [i,dt] of [0, 0.88, 1.76, 2.64].entries()) {
        hiss(t + dt, i % 2 ? 3860 : 3270, 1290, 1.9, 0.055, 0.28, p, 0.002);
        tone(t + dt, i % 2 ? 897 : 1170, 620, 0.029, 0.048, p);
      }
    } else {
      hinge(t, p, 0.62);
      hiss(t + 0.76, 524, 312, 2.6, 0.37, 0.24, p, 0.046);
    }
  }

  function step(surface = 'wood') {
    if (!ctx || paused || !audible() || hidden || finishing) return;
    const at = ctx.currentTime + 0.005;
    if (at - lastStep < 0.17) return;
    foot *= -1;
    lastStep = at;
    const pan = foot * 0.16;
    if (/carpet|rug|soft|cloth/.test(surface)) {
      tone(at, 82, 48, 0.14, 0.12, pan, 'sine', 0.014, close);
      hiss(at + 0.018, 1350, 450, 0.65, 0.21, 0.19, pan, 0.022, close);
    } else if (/tile|stone|metal/.test(surface)) {
      tone(at, 159, 51, 0.13, 0.16, pan, 'sine', 0.005, close);
      hiss(at, 2600, 780, 0.65, 0.095, 0.38, pan, 0.003, close);
      hiss(at + 0.072, 1670, 741, 0.85, 0.1, 0.11, pan, 0.012, close);
    } else wood(at, pan, random(0.74, 0.95), close);
  }

  function stopShots() {
    const now = ctx.currentTime;
    for (const [source, envelope] of transients) {
      anchor(envelope.gain, now);
      envelope.gain.linearRampToValueAtTime(0, now + 0.012);
      try { source.stop(now + 0.014); } catch { /* already ended */ }
    }
  }

  function updateHunterSound(force = false) {
    if (!ctx) return;
    const now = ctx.currentTime;
    if (!force && now - lastAcousticUpdate < 0.05) return;
    lastAcousticUpdate = now;
    const inScene = !acoustic || Number.isFinite(acoustic.distance);
    const distance = acoustic && inScene ? Math.max(0, acoustic.distance - 0.8) : 0;
    const wall = acoustic ? Math.max(clamp(acoustic.occlusion, 0, 1), acoustic.hidden ? 0.50 : 0) : 0;
    const level = inScene ? (1 - 0.52 * wall) / (1 + distance * 0.17) : 0;
    const clearCutoff = Math.max(4800, 12200 / (1 + distance * 0.047));
    const cutoff = clearCutoff * Math.pow(480 / clearCutoff, wall);
    const pan = direction * (1 - 0.18 * wall);
    if (force || Math.abs(level - lastLevel) > 0.008) {
      hunterLevel.gain.setTargetAtTime(level, now, 0.047);
      lastLevel = level;
    }
    if (force || Math.abs(cutoff - lastCutoff) > Math.max(12, cutoff * 0.028)) {
      hunterFilter.frequency.setTargetAtTime(cutoff, now, 0.053);
      lastCutoff = cutoff;
    }
    if (hunterPanner && (force || Math.abs(pan - lastPan) > 0.013)) {
      hunterPanner.pan.setTargetAtTime(pan, now, 0.032);
      lastPan = pan;
    }
  }

  function setThreat(value, pan = 0, space = null) {
    threat = clamp(value, 0, 1);
    direction = clamp(pan, -1, 1);
    const next = space && typeof space.distance === 'number' ? space : null;
    const force = Boolean(acoustic) !== Boolean(next) ||
      Number.isFinite(acoustic?.distance) !== Number.isFinite(next?.distance);
    acoustic = next;
    updateHunterSound(force);
    const landed = next?.footfall === true;
    const firstSignal = landed && !landingSignal;
    landingSignal = landed;
    if (firstSignal && ctx && !paused && audible() && !finishing && ctx.state === 'running' &&
        Number.isFinite(next.distance) && ctx.currentTime >= quietUntil && ctx.currentTime - lastLanding > 0.16) {
      lastLanding = ctx.currentTime;
      wood(lastLanding + 0.005, direction, 0.71 + threat * 0.48, hunterFilter);
    }
  }

  function tick() {
    if (paused || !audible() || finishing || ctx.state !== 'running') return;
    const t = ctx.currentTime + 0.035;
    if (t < quietUntil) return;
    const audibleDoll = !acoustic || Number.isFinite(acoustic.distance);
    if (typeof acoustic?.footfall !== 'boolean' && audibleDoll && acoustic?.moving !== false &&
        (threat > 0.11 || acoustic?.searching) && t >= nextFoot) {
      const pan = clamp(direction + random(-0.08, 0.08), -1, 1);
      wood(t, pan, acoustic ? 0.71 + threat * 0.48 : 0.23 + 0.98 * threat, acoustic ? hunterFilter : outside);
      const searching = acoustic?.searching && !acoustic?.hasSight && !acoustic?.heard;
      nextFoot = t + (searching ? 1.12 : 1.24 - 0.66 * threat) + random(-0.08, 0.08);
    }
    if (threat > 0.24 && t >= nextPulse) {
      pulse(t, 0.27 + 0.79 * threat);
      nextPulse = t + 1.16 - 0.51 * threat;
    }
    if (audibleDoll && threat > 0.69 && !hidden && t >= nextBreath) {
      dollWhisper(t, direction, threat * 0.78, 0.87);
      nextBreath = t + random(3.0, 5.3);
    }
    if (t >= nextTune && threat < 0.57) {
      const pan = clamp(direction * 0.64 + 0.12, -1, 1);
      bell(t, tune[noteIndex] * motifPitch, (0.043 + 0.039 * threat) * (hidden ? 0.48 : 1), pan);
      nextTune = t + tuneRhythm[noteIndex] * random(0.97, 1.06);
      noteIndex = (noteIndex + 1) % tune.length;
      if (noteIndex === 0) {
        nextTune += random(6.0, 18.0);
        motifPitch = Math.random() < 0.34 ? 0.5 : 1;
      }
    }
    if (t >= nextTimber && threat < 0.42) {
      const pan = random(0.48, 0.88) * (Math.random() < 0.5 ? -1 : 1);
      hinge(t, pan, random(0.22, 0.36));
      nextTimber = t + random(7.1, 14.5);
    }
  }

  function duckRoom(at, silence, hold, restore, endLevel = 0.82) {
    anchor(ambience.gain, at);
    ambience.gain.linearRampToValueAtTime(silence, at + 0.05);
    ambience.gain.setValueAtTime(silence, at + hold);
    ambience.gain.linearRampToValueAtTime(endLevel, at + hold + restore);
  }

  function setShelter(value) {
    hidden = value;
    if (ctx) worldLevel(muffle.frequency, hidden ? 780 : 15000, hidden ? 0.26 : 0.48);
  }

  function setPower(value) {
    power = Boolean(value);
    if (ctx) worldLevel(mains.gain, power ? 1 : 0, power ? 1.35 : 0.055);
  }

  function worldLevel(param, value, fade) {
    if (ctx.state === 'running' && !paused && audible()) {
      glide(param, value, fade);
    } else {
      param.cancelScheduledValues(ctx.currentTime);
      param.setValueAtTime(value, ctx.currentTime);
    }
  }

  function cue(name, pan = 0) {
    // These conditions belong to the game world and can change during a silent run.
    if (name === 'hide') setShelter(true);
    if (name === 'unhide' || name === 'escape') setShelter(false);
    if (name === 'powerCut' || name === 'powerOn') setPower(name === 'powerOn');
    if (name === 'escape' || name === 'fail') finishing = true;
    if (name === 'start') finishing = false;
    if (!ctx || paused || !audible()) return;
    const p = clamp(pan, -1, 1), t = ctx.currentTime + 0.012;
    if (typeof name === 'string' && name.startsWith('ambient-')) {
      houseSound(name.slice(8), t, p);
      return;
    }
    switch (name) {
      case 'start':
        if (quietUntil > t) {
          stopShots();
          quietUntil = 0;
          glide(ambience.gain, 0.82, 0.3);
          reschedule();
        }
        hinge(t, p || -0.39, 0.88);
        knock(t + 0.74, p || -0.38, 0.83);
        bell(t + 1.2, tune[0] / 2, 0.075, 0.54);
        break;
      case 'door':
        hiss(t, 2310, 880, 1.15, 0.1, 0.3, p);
        hinge(t + 0.07, p);
        knock(t + 0.73, p, 0.68);
        break;
      case 'pickup':
        hiss(t, 2600, 1800, 0.73, 0.2, 0.22, p);
        bell(t + 0.04, 987.77, 0.10, p);
        bell(t + 0.16, 1318.51, 0.086, p);
        break;
      case 'knock':
        knock(t, p, 0.92);
        knock(t + 0.22, p, 0.67);
        knock(t + 0.84, p, 1.03);
        break;
      case 'echoStep':
        wood(t, p, 0.81, outside);
        tone(t + 0.007, 264, 192, 0.17, 0.082, p, 'triangle', 0.004);
        hiss(t + 0.058, 2160, 990, 1.5, 0.21, 0.14, p, 0.021);
        break;
      case 'heartbeat':
        pulse(t, 1.2);
        pulse(t + 0.79, 1.0);
        break;
      case 'chime':
        duckRoom(t, 0.33, 0.55, 1.5);
        clockBell(t, 196, p || -0.24);
        break;
      case 'midnight':
        duckRoom(t, 0.12, 2.3, 1.9);
        nextTune = t + 7.1;
        clockBell(t, 196, p || -0.30);
        clockBell(t + 1.34, 164.81, p || 0.21, 0.90);
        bell(t + 2.48, 493.88, 0.096, 0.14);
        bell(t + 3.04, 329.63, 0.12, 0);
        break;
      case 'powerCut':
        quietUntil = Math.max(quietUntil, t + 1.7);
        duckRoom(t, 0.018, 1.30, 1.65);
        hiss(t, 4100, 960, 0.75, 0.11, 0.50, p || 0.21, 0.003);
        tone(t + 0.01, 117, 64, 0.16, 0.25, p || 0.21, 'triangle', 0.003);
        hiss(t + 0.026, 5710, 1730, 1.6, 0.14, 0.47, p || 0.21, 0.007);
        tone(t + 0.075, 435, 49, 0.54, 0.12, p || -0.19, 'triangle', 0.012);
        break;
      case 'powerOn':
        hiss(t, 730, 1980, 2.4, 0.32, 0.28, p, 0.034);
        tone(t + 0.27, 960, 410, 0.07, 0.070, p, 'triangle', 0.002);
        hiss(t + 0.47, 2770, 830, 1.25, 0.12, 0.30, -0.61, 0.005);
        tone(t + 0.55, 44, 111, 1.42, 0.13, 0.42, 'sine', 0.33);
        tone(t + 0.82, 166, 221, 0.87, 0.040, 0.37, 'triangle', 0.19);
        break;
      case 'whisper':
        dollWhisper(t, p || -0.74, 1.1, 0.96);
        break;
      case 'hide':
        hiss(t, 1250, 410, 0.76, 0.30, 0.42, p, 0.013, close);
        tone(t + 0.15, 111, 42, 0.23, 0.24, p, 'sine', 0.007, close);
        break;
      case 'unhide':
        hiss(t, 665, 1980, 0.75, 0.29, 0.33, p);
        break;
      case 'locked':
        hiss(t, 1400, 510, 1.5, 0.13, 0.38, p, 0.008);
        tone(t + 0.082, 530, 305, 0.11, 0.083, p, 'triangle', 0.003);
        tone(t + 0.096, 1157, 1090, 0.15, 0.065, p);
        hiss(t + 0.125, 2240, 790, 1.2, 0.09, 0.34, p, 0.004);
        break;
      case 'unlock':
        [0, 0.14, 0.37].forEach((dt, i) => {
          hiss(t + dt, 3300 - 530 * i, 650, 0.9, 0.09 + i * 0.025, 0.45, p, 0.003);
          tone(t + dt, 770 - i * 190, 370 - i * 100, 0.085, 0.059, p, 'triangle');
        });
        break;
      case 'escape':
        stopShots();
        glide(ambience.gain, 0.14, 1.25);
        [329.63, 493.88, 587.33, 659.25].forEach((hz, i) => bell(t + i * 0.32, hz, 0.14, (i - 1.5) * 0.22));
        hiss(t + 0.26, 1080, 3220, 0.8, 2.2, 0.2, 0.18, 0.61);
        break;
      case 'lullaby': {
        stopShots();
        quietUntil = nextTune = t + recordingDuration;
        duckRoom(t, 0.025, recordingDuration - 0.45, 0.45, finishing ? 0.14 : 0.82);
        // The child outside owns the missing last note. The second pass gives her a voice.
        const rhythm = [0, 0.57, 0.91, 1.65];
        rhythm.forEach((dt, i) => bell(t + dt, tune[i], 0.097, -0.36));
        hiss(t + 2.48, 2020, 1190, 1.6, 0.048, 0.12, -0.36, 0.003);
        rhythm.forEach((dt, i) => bell(t + 4.05 + dt, tune[i], 0.115, -0.24));
        bell(t + 4.96, 392.00, 0.075, 0.33);
        bell(t + 5.70, 369.99, 0.082, 0.28);
        bell(t + 6.54, tune[0], 0.16, 0.36);
        bell(t + 6.58, 329.63, 0.092, -0.24);
        tone(t + 6.64, 493.88, 493.54, 1.65, 0.037, -0.05, 'sine', 0.17);
        return recordingDuration;
      }
      case 'scare':
        stopShots();
        quietUntil = t + 1.64;
        duckRoom(t, 0.035, 1.1, 1.4);
        tone(t + 0.10, 148, 40, 0.58, 0.56, 0, 'sine', 0.006, close);
        tone(t + 0.12, 975, 413, 0.59, 0.23, p - 0.22, 'triangle', 0.018, close);
        tone(t + 0.13, 1013, 362, 0.63, 0.18, p + 0.24, 'triangle', 0.022, close);
        hiss(t + 0.10, 2100, 690, 0.72, 0.74, 1.05, p, 0.013, close);
        hiss(t + 0.16, 3780, 1300, 1.0, 0.5, 0.53, -p, 0.044, close);
        break;
      case 'fail':
        glide(ambience.gain, 0.13, 0.64);
        bell(t + 0.35, tune[2] / 2, 0.13, 0.34);
        bell(t + 0.91, tune[6] / 2, 0.13, -0.19);
        whisper(t + 1.34, -0.75, 0.78);
        line('found', t + 1.50, -0.62, 1);
        break;
      case 'light':
        hiss(t, 3600, 1020, 0.8, 0.038, 0.32, p, 0.001, close);
        tone(t + 0.014, 470, 175, 0.047, 0.067, p, 'triangle', 0.002, close);
        break;
      case 'box':
        nextTune = t + 3.1;
        [0, 0.40, 0.69, 1.24].forEach((dt, i) => bell(t + dt, tune[i], 0.18 - 0.015 * i, p));
        break;
    }
  }

  function reset() {
    setThreat(0, 0);
    hidden = finishing = false;
    noteIndex = 0;
    motifPitch = 1;
    lastRoomSound.clear();
    lastStep = -1;
    lastLanding = -10;
    landingSignal = false;
    quietUntil = nextLine = 0;
    lastBreath = -10;
    setPower(true);
    if (!ctx) return;
    stopShots();
    setShelter(false);
    glide(ambience.gain, 0.82, 0.5);
    reschedule();
  }

  function setPaused(value) {
    const next = Boolean(value);
    if (paused === next) return;
    paused = next;
    if (!paused && playbackRequested && audible()) init();
    if (!ctx) return;
    glide(gate.gain, paused ? 0 : 1, paused ? 0.06 : 0.2);
    if (paused) {
      stopShots();
      sleepWhenSilent();
    }
    else reschedule();
  }

  function mixChanged(wasAudible) {
    if (wasAudible !== audible()) {
      if (audible() && !paused && playbackRequested) {
        init();
        if (ctx) reschedule();
      } else if (!audible() && ctx) {
        stopShots();
        sleepWhenSilent();
      }
    }
    if (ctx) glide(userGain.gain, muted ? 0 : volume);
  }

  window.MelodyAudio = {
    init, reset, cue, step, note, setPaused, setPower, setThreat, recordingDuration,
    setVolume(value) { const previous = audible(); volume = clamp(value, 0, 1); mixChanged(previous); },
    setMuted(value) { const previous = audible(); muted = Boolean(value); mixChanged(previous); }
  };
})();
