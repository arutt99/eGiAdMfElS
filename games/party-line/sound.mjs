// Short synthesized sounds. Nothing plays until the player has touched the page, as browsers require.
let context = null;

export function unlock() {
  try {
    context ??= new (window.AudioContext || window.webkitAudioContext)();
    if (context.state !== 'running') context.resume().catch(() => {});
  } catch { /* No sound on this device. */ }
}

function tone(from, { to = from, at = 0, length = .12, volume = .08, type = 'sine' }) {
  const start = context.currentTime + at, wave = context.createOscillator(), gain = context.createGain();
  wave.type = type;
  wave.frequency.setValueAtTime(from, start);
  wave.frequency.exponentialRampToValueAtTime(to, start + length);
  gain.gain.setValueAtTime(.0001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + .008);
  gain.gain.exponentialRampToValueAtTime(.0001, start + length);
  wave.connect(gain).connect(context.destination);
  wave.start(start);
  wave.stop(start + length + .02);
}

const SOUNDS = {
  pick: () => tone(520, { to: 620, length: .06, volume: .04, type: 'triangle' }),
  aim: () => tone(390, { to: 440, length: .07, volume: .05, type: 'triangle' }),
  land: () => { tone(210, { to: 95, length: .09, volume: .13 }); tone(1500, { to: 500, length: .03, volume: .018, type: 'square' }); },
  // One rising note for each card collected, and a brighter one for a double link.
  collect: (cards, double) => {
    for (let i = 0; i < cards; i++) tone([523, 659, 784][i], { at: i * .07, length: .2, volume: .055, type: 'triangle' });
    if (double) tone(1047, { at: .21, length: .34, volume: .06, type: 'triangle' });
  },
  deal: () => { for (let i = 0; i < 7; i++) tone(300 + i * 18, { to: 170, at: i * .045, length: .045, volume: .05, type: 'triangle' }); },
  win: () => [523, 659, 784, 1047, 1319].forEach((note, i) => tone(note, { at: i * .1, length: .4, volume: .07, type: 'triangle' })),
  done: () => [523, 440, 392].forEach((note, i) => tone(note, { at: i * .13, length: .3, volume: .055, type: 'triangle' })),
};

export function sound(name, ...args) {
  if (context?.state === 'running') SOUNDS[name](...args);
}
