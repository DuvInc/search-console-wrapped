/* The site's icon, ready for the film: cropped to what is really drawn and centred, whatever margins or shadow the file has.
   An icon that would vanish (dark on the dark film, white on the cream card) gets a tile. Same file in, same picture out. */
async function tidyIcon(src) {
  const img = new Image();
  try { await new Promise((ok, ko) => { img.onload = ok; img.onerror = ko; img.src = src; }); } catch { return null; }
  const N = 512, canvas = () => { const c = document.createElement('canvas'); c.width = c.height = N; return [c, c.getContext('2d', { willReadFrequently: true })]; };
  const [from, a] = canvas(), [to, b] = canvas();
  const w = img.naturalWidth || N, h = img.naturalHeight || N, k = N / Math.max(w, h);
  a.drawImage(img, (N - w * k) / 2, (N - h * k) / 2, w * k, h * k);
  const px = a.getImageData(0, 0, N, N).data, at = (x, y) => px.subarray((y * N + x) * 4, (y * N + x) * 4 + 4);
  const x0 = Math.ceil((N - w * k) / 2) + 2, y0 = Math.ceil((N - h * k) / 2) + 2;
  const corners = [at(x0, y0), at(N - 1 - x0, y0), at(x0, N - 1 - y0), at(N - 1 - x0, N - 1 - y0)];
  const far = (p, q) => Math.max(Math.abs(p[0] - q[0]), Math.abs(p[1] - q[1]), Math.abs(p[2] - q[2]));
  const clear = corners.some((c) => c[3] < 128), flat = !clear && corners.every((c) => far(c, corners[0]) < 12);
  b.fillStyle = '#fff';
  const tile = (color) => { b.beginPath(); b.roundRect(0, 0, N, N, N * 0.2); b.clip(); if (color) { b.fillStyle = color; b.fillRect(0, 0, N, N); } };
  // a photo or a full-bleed app icon: nothing to crop, only the rounded corners a phone gives it
  if (!clear && !flat) { tile(); b.drawImage(from, 0, 0); return to.toDataURL('image/png'); }
  // the drawing: opaque enough (a soft shadow is not the drawing), or different from the flat background
  let l = N, t = N, r = -1, d = -1, light = 0, n = 0;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const p = at(x, y);
    if (p[3] < 128 || (flat && far(p, corners[0]) < 24)) continue;
    l = Math.min(l, x); r = Math.max(r, x); t = Math.min(t, y); d = Math.max(d, y);
    light += 0.2126 * p[0] + 0.7152 * p[1] + 0.0722 * p[2]; n++;
  }
  if (!n) return null;
  const tone = light / n, back = flat ? `rgb(${corners[0][0]},${corners[0][1]},${corners[0][2]})` : tone < 60 ? '#fff' : tone > 215 ? '#121211' : null;
  if (back) tile(back);
  const room = back ? N * 0.74 : N, cw = r - l + 1, ch = d - t + 1, z = room / Math.max(cw, ch);
  b.imageSmoothingQuality = 'high';
  b.drawImage(from, l, t, cw, ch, (N - cw * z) / 2, (N - ch * z) / 2, cw * z, ch * z);
  return to.toDataURL('image/png');
}
