/* The film's clock: 45 s on the score's grid (120 BPM, a beat is 0.5 s, a bar is 2 s). The score
   (assets/audio/score.mp3) was written on these times: move a scene and the cuts fall off the music. */
window.TIMING = {
  beat: 0.5,
  bar: 2.0,
  total: 45.0,
  scenes: [
    { name: 'open', start: 0, end: 6 },
    { name: 'first', start: 6, end: 10 },
    { name: 'months', start: 10, end: 16 },
    { name: 'month', start: 16, end: 20 },
    { name: 'day', start: 20, end: 24 },
    { name: 'searches', start: 24, end: 28 },
    { name: 'pages', start: 28, end: 32 },
    { name: 'shipped', start: 32, end: 40 },
    { name: 'end', start: 40, end: 45 },
  ],
  hits: { year: 2.0, wrapped: 4.0, total: 13.75, best: 16.0, bestday: 22.0, top1: 26.0, card1: 30.0, sticker: 38.25, end: 40.0, url: 42.5 },
};
