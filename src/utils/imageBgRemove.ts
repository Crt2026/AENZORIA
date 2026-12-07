/**
 * Client-side sprite processor for user-uploaded custom mascot images/GIFs.
 * - Supports static PNG/JPG/WebP: automatically detects exterior white, black/dark,
 *   or uniform corner backgrounds via edge-connected flood fill + perceptual color
 *   tolerance + 3px anti-aliased alpha feathering & color decontamination.
 * - Preserves animated GIFs natively and detects corner background luminance
 *   (`dark` | `light` | `transparent`) so CSS masking/blending removes square borders
 *   without breaking GIF animation.
 */

export interface ProcessedMascotResult {
  src: string;
  isGif: boolean;
  bgRemoved: boolean;
  bgMode: 'transparent' | 'dark' | 'light';
}

function detectCornerBg(
  data: Uint8ClampedArray,
  w: number,
  h: number
): { r: number; g: number; b: number; transparentRatio: number; luma: number } {
  const sampleCoords: Array<[number, number]> = [];
  const inset = 1;
  const maxX = Math.max(0, w - 1 - inset);
  const maxY = Math.max(0, h - 1 - inset);
  const stepX = Math.max(1, Math.floor(w / 10));
  const stepY = Math.max(1, Math.floor(h / 10));

  for (let x = inset; x <= maxX; x += stepX) {
    sampleCoords.push([x, inset]);
    sampleCoords.push([x, maxY]);
  }
  for (let y = inset; y <= maxY; y += stepY) {
    sampleCoords.push([inset, y]);
    sampleCoords.push([maxX, y]);
  }

  let rSum = 0;
  let gSum = 0;
  let bSum = 0;
  let opaqueCount = 0;
  let transCount = 0;

  for (const [x, y] of sampleCoords) {
    const i = (y * w + x) * 4;
    if (data[i + 3] < 32) {
      transCount += 1;
    } else {
      rSum += data[i];
      gSum += data[i + 1];
      bSum += data[i + 2];
      opaqueCount += 1;
    }
  }

  const total = Math.max(1, sampleCoords.length);
  const transparentRatio = transCount / total;
  if (opaqueCount === 0) {
    return { r: 0, g: 0, b: 0, transparentRatio: 1, luma: 0 };
  }
  const r = Math.round(rSum / opaqueCount);
  const g = Math.round(gSum / opaqueCount);
  const b = Math.round(bSum / opaqueCount);
  const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return { r, g, b, transparentRatio, luma };
}

export async function processCustomMascotFile(
  file: File,
  removeBg: boolean
): Promise<ProcessedMascotResult> {
  const isGif =
    file.type === 'image/gif' || file.name.toLowerCase().endsWith('.gif');

  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('No se pudo leer el archivo'));
    reader.readAsDataURL(file);
  });

  if (isGif) {
    if (!removeBg) {
      return {
        src: rawDataUrl,
        isGif: true,
        bgRemoved: false,
        bgMode: 'transparent',
      };
    }

    const bgMode = await new Promise<'transparent' | 'dark' | 'light'>((resolve) => {
      const img = new Image();
      img.onload = () => {
        try {
          const w = Math.max(1, Math.min(96, img.width || 64));
          const h = Math.max(1, Math.min(96, img.height || 64));
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve('transparent');
            return;
          }
          ctx.drawImage(img, 0, 0, w, h);
          const { data } = ctx.getImageData(0, 0, w, h);
          const corner = detectCornerBg(data, w, h);
          if (corner.transparentRatio >= 0.45) {
            resolve('transparent');
          } else if (corner.luma <= 72) {
            resolve('dark');
          } else {
            resolve('light');
          }
        } catch {
          resolve('transparent');
        }
      };
      img.onerror = () => resolve('transparent');
      img.src = rawDataUrl;
    });

    return {
      src: rawDataUrl,
      isGif: true,
      bgRemoved: bgMode !== 'transparent',
      bgMode,
    };
  }

  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const maxDim = 360;
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
      const w = Math.max(1, Math.round(img.width * scale));
      const h = Math.max(1, Math.round(img.height * scale));

      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve({
          src: rawDataUrl,
          isGif: false,
          bgRemoved: false,
          bgMode: 'transparent',
        });
        return;
      }

      ctx.drawImage(img, 0, 0, w, h);
      if (!removeBg) {
        resolve({
          src: canvas.toDataURL('image/png'),
          isGif: false,
          bgRemoved: false,
          bgMode: 'transparent',
        });
        return;
      }

      const imageData = ctx.getImageData(0, 0, w, h);
      const data = imageData.data;
      const n = w * h;
      const corner = detectCornerBg(data, w, h);

      // Determine background detection mode from exterior borders
      const isDarkBg = corner.transparentRatio < 0.85 && corner.luma <= 78;
      const isWhiteBg = corner.transparentRatio < 0.85 && corner.luma >= 190;
      const bgR = isWhiteBg ? 255 : isDarkBg ? 0 : corner.r;
      const bgG = isWhiteBg ? 255 : isDarkBg ? 0 : corner.g;
      const bgB = isWhiteBg ? 255 : isDarkBg ? 0 : corner.b;

      const colorDist = (r: number, g: number, b: number, tr: number, tg: number, tb: number) =>
        Math.hypot(r - tr, g - tg, b - tb);

      const isBgSeed = (idx: number): boolean => {
        const i = idx * 4;
        if (data[i + 3] < 24) return true;
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        const mn = Math.min(r, g, b);
        const mx = Math.max(r, g, b);
        if (isWhiteBg) {
          return mn >= 214 && mx - mn <= 32;
        }
        if (isDarkBg) {
          return (
            (mx <= 56 && mx - mn <= 34) ||
            colorDist(r, g, b, corner.r, corner.g, corner.b) <= 40
          );
        }
        return colorDist(r, g, b, corner.r, corner.g, corner.b) <= 46;
      };

      const bg = new Uint8Array(n);
      const queue = new Int32Array(n);
      let head = 0;
      let tail = 0;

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

      // Smooth 3px anti-aliased edge feathering + color decontamination
      const distMap = new Int8Array(n).fill(-1);
      const fq = new Int32Array(n);
      let fh = 0;
      let ft = 0;
      for (let idx = 0; idx < n; idx++) {
        if (bg[idx]) {
          data[idx * 4 + 3] = 0;
          distMap[idx] = 0;
          fq[ft++] = idx;
        }
      }

      const dirs = [-1, 1, -w, w, -w - 1, -w + 1, w - 1, w + 1];
      while (fh < ft) {
        const idx = fq[fh++];
        const d = distMap[idx];
        if (d >= 3) continue;
        const x = idx % w;
        for (const delta of dirs) {
          const nidx = idx + delta;
          if (nidx < 0 || nidx >= n) continue;
          const nx = nidx % w;
          if (Math.abs(nx - x) > 1) continue;
          if (distMap[nidx] !== -1) continue;

          const ni = nidx * 4;
          const origAlpha = data[ni + 3];
          if (origAlpha < 12) {
            data[ni + 3] = 0;
            distMap[nidx] = d + 1;
            fq[ft++] = nidx;
            continue;
          }

          const r = data[ni];
          const g = data[ni + 1];
          const b = data[ni + 2];
          const distFromBg = colorDist(r, g, b, bgR, bgG, bgB);
          const mn = Math.min(r, g, b);
          const mx = Math.max(r, g, b);

          let matchBorder = false;
          let t = 1;
          if (isWhiteBg) {
            matchBorder = mn >= 196 && mx - mn <= 42;
            t = Math.max(0, Math.min(1, (244 - mn) / 48));
          } else if (isDarkBg) {
            matchBorder = (mx <= 80 && mx - mn <= 42) || distFromBg <= 70;
            t = Math.max(0, Math.min(1, (Math.max(mx, distFromBg) - 20) / 56));
          } else {
            matchBorder = distFromBg <= 74;
            t = Math.max(0, Math.min(1, (distFromBg - 22) / 52));
          }

          if (matchBorder) {
            distMap[nidx] = d + 1;
            const ringScale = d === 0 ? 0.45 : d === 1 ? 0.78 : 0.94;
            const alpha = Math.round(Math.min(origAlpha, t * ringScale * 255));
            if (alpha < 14) {
              data[ni + 3] = 0;
              fq[ft++] = nidx;
            } else {
              const af = Math.max(0.2, alpha / 255);
              data[ni] = Math.max(
                0,
                Math.min(255, Math.round((r - (1 - af) * bgR) / af))
              );
              data[ni + 1] = Math.max(
                0,
                Math.min(255, Math.round((g - (1 - af) * bgG) / af))
              );
              data[ni + 2] = Math.max(
                0,
                Math.min(255, Math.round((b - (1 - af) * bgB) / af))
              );
              data[ni + 3] = alpha;
            }
          }
        }
      }

      ctx.putImageData(imageData, 0, 0);

      // Trim transparent bounds & center inside a 360x360 canvas with ~10% transparent safe padding
      let minX = w;
      let minY = h;
      let maxX = -1;
      let maxY = -1;
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          if (data[(y * w + x) * 4 + 3] > 18) {
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
          }
        }
      }

      let outDataUrl = canvas.toDataURL('image/png');
      if (maxX >= minX && maxY >= minY) {
        const cropW = maxX - minX + 1;
        const cropH = maxY - minY + 1;
        const outCanvas = document.createElement('canvas');
        outCanvas.width = 360;
        outCanvas.height = 360;
        const octx = outCanvas.getContext('2d');
        if (octx) {
          const fitScale = 286 / Math.max(cropW, cropH);
          const drawW = Math.round(cropW * fitScale);
          const drawH = Math.round(cropH * fitScale);
          const dx = Math.round((360 - drawW) / 2);
          const dy = Math.round((360 - drawH) / 2);
          octx.drawImage(canvas, minX, minY, cropW, cropH, dx, dy, drawW, drawH);
          outDataUrl = outCanvas.toDataURL('image/png');
        }
      }

      resolve({
        src: outDataUrl,
        isGif: false,
        bgRemoved: true,
        bgMode: 'transparent',
      });
    };
    img.onerror = () => reject(new Error('Imagen no válida'));
    img.src = rawDataUrl;
  });
}
