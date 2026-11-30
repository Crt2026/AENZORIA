export interface DominantColors {
  primary: string;
  secondary: string;
}

const DEFAULT_COLORS: DominantColors = {
  primary: '#ff4d6d',
  secondary: '#7c5cff',
};

const cache = new Map<string, DominantColors>();

function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (n: number) =>
    Math.max(0, Math.min(255, Math.round(n)))
      .toString(16)
      .padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

export async function extractDominantColors(
  imageUrl?: string
): Promise<DominantColors> {
  if (!imageUrl) return DEFAULT_COLORS;
  const cached = cache.get(imageUrl);
  if (cached) return cached;

  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        const size = 16;
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) {
          resolve(DEFAULT_COLORS);
          return;
        }
        ctx.drawImage(img, 0, 0, size, size);
        const { data } = ctx.getImageData(0, 0, size, size);

        const buckets = new Map<
          string,
          { r: number; g: number; b: number; score: number; count: number }
        >();

        for (let i = 0; i < data.length; i += 4) {
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          const a = data[i + 3];
          if (a < 140) continue;

          const max = Math.max(r, g, b);
          const min = Math.min(r, g, b);
          const lum = (max + min) / 2;
          const sat = max === min ? 0 : (max - min) / (255 - Math.abs(max + min - 255));

          // Skip near-black / near-white unless no vibrant colors exist
          if (lum < 26 || lum > 235) continue;

          const qr = Math.round(r / 32) * 32;
          const qg = Math.round(g / 32) * 32;
          const qb = Math.round(b / 32) * 32;
          const key = `${qr},${qg},${qb}`;
          const weight = 1 + sat * 4;
          const prev = buckets.get(key);
          if (prev) {
            prev.r += r;
            prev.g += g;
            prev.b += b;
            prev.score += weight;
            prev.count += 1;
          } else {
            buckets.set(key, { r, g, b, score: weight, count: 1 });
          }
        }

        const sorted = Array.from(buckets.values()).sort(
          (a, b) => b.score - a.score
        );

        if (sorted.length === 0) {
          resolve(DEFAULT_COLORS);
          return;
        }

        const p = sorted[0];
        const primary = rgbToHex(p.r / p.count, p.g / p.count, p.b / p.count);
        const s = sorted[1] || sorted[0];
        const secondary = rgbToHex(s.r / s.count, s.g / s.count, s.b / s.count);
        const out = { primary, secondary };

        if (cache.size >= 10) {
          const first = cache.keys().next().value;
          if (first) cache.delete(first);
        }
        cache.set(imageUrl, out);
        img.onload = null;
        img.onerror = null;
        resolve(out);
      } catch {
        img.onload = null;
        img.onerror = null;
        resolve(DEFAULT_COLORS);
      }
    };
    img.onerror = () => {
      img.onload = null;
      img.onerror = null;
      resolve(DEFAULT_COLORS);
    };
    img.src = imageUrl;
  });
}
