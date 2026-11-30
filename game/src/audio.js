// Small synthesised sounds, WebAudio only, no audio files: a short
// oscillator blip with a gain envelope for each event, plus filtered noise
// for fire and chopping. Silent when the browser has no AudioContext (or
// when the player muted with M), and never throws.

export function createAudio() {
  let ctx = null;
  let muted = false;
  let noiseBuf = null;

  function ensure() {
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    return ctx;
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (muted) return;
    const ac = ensure();
    if (!ac) return;
    try {
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(freq, ac.currentTime);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + dur);
      gain.gain.setValueAtTime(vol || 0.12, ac.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
      osc.connect(gain).connect(ac.destination);
      osc.start();
      osc.stop(ac.currentTime + dur);
    } catch {
      // Audio is decoration; a failure here must never stop the game.
    }
  }

  function noise(dur, vol, freq) {
    if (muted) return;
    const ac = ensure();
    if (!ac) return;
    try {
      if (!noiseBuf) {
        noiseBuf = ac.createBuffer(1, ac.sampleRate * 0.5, ac.sampleRate);
        const data = noiseBuf.getChannelData(0);
        for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
      }
      const src = ac.createBufferSource();
      src.buffer = noiseBuf;
      const filter = ac.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = freq || 1200;
      const gain = ac.createGain();
      gain.gain.setValueAtTime(vol || 0.1, ac.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
      src.connect(filter).connect(gain).connect(ac.destination);
      src.start();
      src.stop(ac.currentTime + dur);
    } catch {
      // As above: never let sound break play.
    }
  }

  return {
    get muted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    chop() {
      noise(0.09, 0.16, 900);
      tone(140, 0.08, 'triangle', 0.1, 90);
    },
    chip() {
      noise(0.07, 0.12, 2400);
      tone(320, 0.06, 'square', 0.05, 200);
    },
    pick() {
      tone(660, 0.09, 'sine', 0.1, 880);
    },
    swing() {
      noise(0.12, 0.06, 500);
    },
    hit() {
      noise(0.1, 0.14, 700);
      tone(180, 0.1, 'square', 0.08, 90);
    },
    hurt() {
      tone(220, 0.25, 'sawtooth', 0.12, 90);
    },
    build() {
      tone(330, 0.12, 'triangle', 0.12, 440);
      tone(494, 0.14, 'triangle', 0.1, 660);
    },
    eat() {
      tone(520, 0.08, 'sine', 0.1, 700);
      tone(780, 0.1, 'sine', 0.08, 980);
    },
    cook() {
      noise(0.4, 0.08, 600);
      tone(440, 0.3, 'sine', 0.06, 660);
    },
    night() {
      tone(196, 0.5, 'sine', 0.1, 147);
      tone(147, 0.7, 'sine', 0.08, 98);
    },
    dawn() {
      tone(392, 0.2, 'sine', 0.08, 523);
      tone(523, 0.3, 'sine', 0.08, 659);
    },
    over() {
      tone(330, 0.4, 'sawtooth', 0.1, 110);
      tone(220, 0.8, 'sawtooth', 0.08, 55);
    },
    click() {
      tone(880, 0.05, 'sine', 0.06);
    },
  };
}
