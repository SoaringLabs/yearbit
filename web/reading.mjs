// Soft steps in G major pentatonic. Each phrase has a low footfall and a
// plucked note. The second companion answers on the offbeat.
const melody = [
  392, 440, 494, 440, 392,
  494, 587, 440, 494, 587,
  494, 587, 659, 587, 494,
  587, 659, 784, 659, 587,
  494, 587, 659, 587, 784,
];
export const departure = [
  [0, 196, 0.034, 0.16, 1.3],
  [0.12, 392, 0.04, 0.26],
];

export function readingScore(duo, play, start) {
  let lastAt = start,
    lastPercent = 0;
  return (percent, now) => {
    const elapsed = now - lastAt;
    if (percent <= lastPercent || elapsed < 1400) return;
    if (percent - lastPercent < 4 && elapsed < 4000) return;
    lastAt = now;
    lastPercent = percent;
    const i = Math.min(melody.length - 1, Math.floor(percent / 4));
    const pitch = melody[i];
    const notes = [
      [0, 196, 0.029, 0.105, 1.32],
      [0.065, pitch, 0.039, 0.36, 0.97],
      [0.25, 247, 0.019, 0.085, 1.22],
    ];
    if (duo) notes.push([0.315, pitch === 784 ? 988 : pitch * 1.5, 0.021, 0.28]);
    play(notes);
  };
}

export const arrival = [
  [0, 392, 0.05, 0.36],
  [0.1, 494, 0.045, 0.36],
  [0.2, 587, 0.045, 0.36],
  [0.36, 784, 0.055, 0.68],
  [0.36, 392, 0.035, 0.55],
];
