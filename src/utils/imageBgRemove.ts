/**
 * Client-side sprite processor for user-uploaded custom mascot images/GIFs.
 * - Preserves animated GIFs untouched so their animation plays natively.
 * - For static PNG/JPG/WebP, optionally removes near-white exterior backgrounds
 *   via edge-connected flood-fill + anti-aliased fringe decontamination without
 *   piercing internal white highlights.
 */

export async function processCustomMascotFile(
  file: File,
  removeWhiteBg: boolean
): Promise<{ src: string; isGif: boolean; bgRemoved: boolean }> {
  const isGif =
    file.type === 'image/gif' || file.name.toLowerCase().endsWith('.gif');

  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('No se pudo leer el archivo'));
    reader.readAsDataURL(file);
  });

  if (isGif) {
    return { src: rawDataUrl, isGif: true, bgRemoved: false };
  }

  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const maxDim = 320;
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
      const w = Math.max(1, Math.round(img.width * scale));
      const h = Math.max(1, Math.round(img.height * scale));

      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve({ src: rawDataUrl, isGif: false, bgRemoved: false });
        return;
      }

      ctx.drawImage(img, 0, 0, w, h);
      if (!removeWhiteBg) {
        resolve({
          src: canvas.toDataURL('image/png'),
          isGif: false,
          bgRemoved: false,
        });
        return;
      }

      const imageData = ctx.getImageData(0, 0, w, h);
      const data = imageData.data;
      const n = w * h;
      const bg = new Uint8Array(n);
      const queue = new Int32Array(n);
      let head = 0;
      let tail = 0;

      const isBgSeed = (idx: number): boolean => {
        const i = idx * 4;
        if (data[i + 3] < 24) return true;
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        const mn = Math.min(r, g, b);
        const mx = Math.max(r, g, b);
        return mn >= 234 && mx - mn <= 24;
      };

      const trySeed = (idx: number) => {
        if (!bg[idx] && isBgSeed(idx)) {
          bg[idx] = 1;
          queue[tail++] = idx;
        }
      };

      for (let x = 0; x < w; x++) {
        trySeed(x);
        trySeed((h - 1) * w + x);
      }
      for (let y = 0; y < h; y++) {
        trySeed(y * w);
        trySeed(y * w + (w - 1));
      }

      while (head < tail) {
        const idx = queue[head++];
        const x = idx % w;
        const y = Math.floor(idx / w);
        if (x > 0) trySeed(idx - 1);
        if (x < w - 1) trySeed(idx + 1);
        if (y > 0) trySeed(idx - w);
        if (y < h - 1) trySeed(idx + w);
      }

      // Soft 2px anti-aliased edge smoothing along exterior boundary
      const dist = new Int8Array(n).fill(-1);
      const fq = new Int32Array(n);
      let fh = 0;
      let ft = 0;
      for (let idx = 0; idx < n; idx++) {
        if (bg[idx]) {
          data[idx * 4 + 3] = 0;
          dist[idx] = 0;
          fq[ft++] = idx;
        }
      }

      const dirs = [-1, 1, -w, w, -w - 1, -w + 1, w - 1, w + 1];
      while (fh < ft) {
        const idx = fq[fh++];
        const d = dist[idx];
        if (d >= 2) continue;
        const x = idx % w;
        for (const delta of dirs) {
          const nidx = idx + delta;
          if (nidx < 0 || nidx >= n) continue;
          const nx = nidx % w;
          if (Math.abs(nx - x) > 1) continue;
          if (dist[nidx] !== -1) continue;

          const ni = nidx * 4;
          const r = data[ni];
          const g = data[ni + 1];
          const b = data[ni + 2];
          const mn = Math.min(r, g, b);
          const mx = Math.max(r, g, b);
          if (mn >= 216 && mx - mn <= 28) {
            dist[nidx] = d + 1;
            let t = Math.max(0, Math.min(1, (242 - mn) / 28));
            if (d === 0) t *= 0.55;
            const alpha = Math.round(t * 255);
            if (alpha < 12) {
              data[ni + 3] = 0;
              fq[ft++] = nidx;
            } else {
              const af = Math.max(0.22, alpha / 255);
              data[ni] = Math.max(0, Math.min(255, Math.round((r - (1 - af) * 255) / af)));
              data[ni + 1] = Math.max(0, Math.min(255, Math.round((g - (1 - af) * 255) / af)));
              data[ni + 2] = Math.max(0, Math.min(255, Math.round((b - (1 - af) * 255) / af)));
              data[ni + 3] = alpha;
            }
          }
        }
      }

      ctx.putImageData(imageData, 0, 0);
      resolve({
        src: canvas.toDataURL('image/png'),
        isGif: false,
        bgRemoved: true,
      });
    };
    img.onerror = () => reject(new Error('Imagen no válida'));
    img.src = rawDataUrl;
  });
}
