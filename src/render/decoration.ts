import {
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  FOREST_MAX_X,
  MOUNTAIN_MIN_X,
  RIVER_BOTTOM_Y,
  RIVER_TOP_Y,
} from '../simulation/rules';
import type { SimulationState } from '../types/simulation';

// Hash determinista 2D: produce la misma decoración en cada frame y por zona/bioma,
// sin almacenar estado y sin interferir con hitboxes (es detalle visual de suelo).
function decorationHash(x: number, y: number): number {
  let h = (Math.imul(x, 374761393) ^ Math.imul(y, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return (h ^ (h >>> 16)) >>> 0;
}

/**
 * Detalles de paisaje coherentes por bioma/zona (arbustos, flores, rocas, juncos de río
 * y borde decorativo de la plaza). Se dibuja en la capa de terreno, por lo que nunca
 * tapa caminos, nodos de recursos ni edificios (todos se dibujan por encima).
 */
export function drawEnvironmentalDecoration(
  ctx: CanvasRenderingContext2D,
  state: SimulationState
): void {
  ctx.imageSmoothingEnabled = false;
  const biome = state.biome;
  const isWinter = state.season === 'Invierno';
  const isAutumn = state.season === 'Otoño';
  const isArid = biome === 'arid';
  const isTundra = biome === 'tundra';

  const cell = 96;
  const cols = Math.ceil(CANVAS_WIDTH / cell);
  const rows = Math.ceil(CANVAS_HEIGHT / cell);

  for (let gy = 0; gy < rows; gy++) {
    for (let gx = 0; gx < cols; gx++) {
      const cx = gx * cell;
      const cy = gy * cell;
      if (cy >= RIVER_TOP_Y - 14 && cy <= RIVER_BOTTOM_Y + 14) continue;

      const h = decorationHash(gx * 31 + 7, gy * 17 + 3);
      if (h % 100 >= 14) continue; // ~14 % de celdas decoradas

      const px = cx + (h % 73);
      const py = cy + ((h >> 3) % 73);
      const kind = h % 6;
      const inForest = px < FOREST_MAX_X;
      const inMountain = px >= MOUNTAIN_MIN_X;

      if (kind <= 2) {
        // Arbusto
        const tone = isWinter ? '#475569' : inForest ? '#166534' : isArid ? '#78716c' : '#3f6212';
        const hi = isWinter ? '#64748b' : inForest ? '#22c55e' : isArid ? '#a8a29e' : '#65a30d';
        ctx.fillStyle = tone;
        ctx.fillRect(px - 3, py - 2, 7, 4);
        ctx.fillRect(px - 1, py - 3, 4, 2);
        ctx.fillStyle = hi;
        ctx.fillRect(px - 2, py - 2, 2, 1);
        ctx.fillRect(px + 1, py - 3, 1, 1);
      } else if (kind === 3 || kind === 4) {
        if (!isWinter && !isTundra) {
          // Flor (primavera/verano/otoño)
          const color =
            isAutumn ? '#f59e0b' : h % 3 === 0 ? '#f472b6' : h % 3 === 1 ? '#facc15' : '#f8fafc';
          ctx.fillStyle = color;
          ctx.fillRect(px, py - 1, 1, 1);
          ctx.fillRect(px - 1, py, 1, 1);
          ctx.fillRect(px + 1, py, 1, 1);
          ctx.fillRect(px, py + 1, 1, 1);
          ctx.fillStyle = '#16a34a';
          ctx.fillRect(px, py + 2, 1, 1);
        } else {
          // Invierno/tundra: roca nevada pequeña
          ctx.fillStyle = isWinter ? '#94a3b8' : '#78716c';
          ctx.fillRect(px - 2, py - 1, 4, 3);
          ctx.fillStyle = '#e2e8f0';
          ctx.fillRect(px - 1, py - 1, 2, 1);
        }
      } else {
        // Roca
        const tone = isWinter ? '#94a3b8' : inMountain ? '#64748b' : '#a8a29e';
        const hi = isWinter ? '#cbd5e1' : inMountain ? '#94a3b8' : '#d6d3d1';
        ctx.fillStyle = tone;
        ctx.fillRect(px - 2, py - 2, 5, 4);
        ctx.fillRect(px - 3, py - 1, 2, 2);
        ctx.fillStyle = hi;
        ctx.fillRect(px - 2, py - 2, 2, 1);
      }
    }
  }

  // Juncos en las orillas del río (sin tapar el cauce ni el puente)
  const reedColor = isWinter ? '#64748b' : '#166534';
  for (let rx = 24; rx < CANVAS_WIDTH - 24; rx += 34) {
    const h = decorationHash(rx, 1);
    if (h % 4 === 0) continue;
    const topReed = rx + (h % 16);
    const bottomReed = rx + ((h >> 4) % 16);
    ctx.fillStyle = reedColor;
    ctx.fillRect(topReed, RIVER_TOP_Y - 6, 1, 6);
    ctx.fillRect(topReed - 1, RIVER_TOP_Y - 9, 1, 4);
    ctx.fillRect(bottomReed, RIVER_BOTTOM_Y + 1, 1, 6);
    ctx.fillRect(bottomReed + 1, RIVER_BOTTOM_Y + 4, 1, 4);
  }

  // Borde decorativo de la Plaza Central (adoquines y matojos)
  if (state.plaza) {
    const px = Math.round(state.plaza.x);
    const py = Math.round(state.plaza.y);
    for (let i = 0; i < 14; i++) {
      const h = decorationHash(px + i * 13, py - 5);
      const ang = (i / 14) * Math.PI * 2;
      const ox = Math.round(Math.cos(ang) * 40);
      const oy = Math.round(Math.sin(ang) * 32);
      const jx = (h % 7) - 3;
      const jy = ((h >> 4) % 7) - 3;
      ctx.fillStyle = i % 2 === 0 ? '#94a3b8' : '#65a30d';
      ctx.fillRect(px + ox + jx, py + oy + jy, 2, 2);
    }
  }
}
