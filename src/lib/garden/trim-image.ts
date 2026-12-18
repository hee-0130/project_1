export interface TrimmedImageResult {
  url: string;
  width: number;
  height: number;
}

const trimCache = new Map<string, TrimmedImageResult>();

/** CORS/Canvas taint 폴백용 종별/단계별 바닥 오프셋 보정(px) */
export const FORCE_GROUND_OFFSET_PX: Record<string, number> = {
  default: 0,
};

export function trimTransparentMargins(
  src: string
): Promise<TrimmedImageResult | null> {
  const cached = trimCache.get(src);
  if (cached) {
    return Promise.resolve(cached);
  }

  if (typeof window === "undefined") {
    return Promise.resolve(null);
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";

    img.onload = () => {
      try {
        const w = img.naturalWidth;
        const h = img.naturalHeight;
        if (!w || !h) {
          resolve(null);
          return;
        }

        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(null);
          return;
        }

        ctx.drawImage(img, 0, 0);
        const { data } = ctx.getImageData(0, 0, w, h);

        let minX = w;
        let minY = h;
        let maxX = -1;
        let maxY = -1;

        for (let y = 0; y < h; y += 1) {
          for (let x = 0; x < w; x += 1) {
            const alpha = data[(y * w + x) * 4 + 3];
            if (alpha > 20) {
              if (x < minX) minX = x;
              if (x > maxX) maxX = x;
              if (y < minY) minY = y;
              if (y > maxY) maxY = y;
            }
          }
        }

        if (maxX < minX || maxY < minY) {
          resolve(null);
          return;
        }

        const cropW = maxX - minX + 1;
        const cropH = maxY - minY + 1;
        const outCanvas = document.createElement("canvas");
        outCanvas.width = cropW;
        outCanvas.height = cropH;
        const outCtx = outCanvas.getContext("2d");
        if (!outCtx) {
          resolve(null);
          return;
        }

        outCtx.drawImage(canvas, minX, minY, cropW, cropH, 0, 0, cropW, cropH);
        const result: TrimmedImageResult = {
          url: outCanvas.toDataURL("image/png"),
          width: cropW,
          height: cropH,
        };
        trimCache.set(src, result);
        resolve(result);
      } catch {
        resolve(null);
      }
    };

    img.onerror = () => resolve(null);
    img.src = src;
  });
}
