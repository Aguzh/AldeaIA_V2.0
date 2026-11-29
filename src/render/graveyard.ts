import type { GraveRecord, SimulationState } from '../types/simulation';
import { drawSpriteFrame, getCutoutSprite, type SpriteRect } from './spriteLoader';

const GRAVEYARD_SPRITES = {
  mausoleum: { sx: 843, sy: 3, sw: 140, sh: 210 } satisfies SpriteRect,
  gate: { sx: 1020, sy: 52, sw: 243, sh: 128 } satisfies SpriteRect,
  headstones: [
    { sx: 55, sy: 237, sw: 65, sh: 109 },
    { sx: 160, sy: 240, sw: 76, sh: 107 },
    { sx: 270, sy: 242, sw: 79, sh: 106 },
    { sx: 382, sy: 240, sw: 77, sh: 105 },
    { sx: 488, sy: 246, sw: 79, sh: 99 },
    { sx: 599, sy: 240, sw: 79, sh: 105 },
    { sx: 711, sy: 238, sw: 80, sh: 107 },
  ] satisfies readonly SpriteRect[],
  crypts: [
    { sx: 1041, sy: 228, sw: 117, sh: 148 },
    { sx: 1212, sy: 228, sw: 119, sh: 147 },
  ] satisfies readonly SpriteRect[],
  mound: { sx: 441, sy: 443, sw: 154, sh: 80 } satisfies SpriteRect,
  deadTreeA: { sx: 654, sy: 368, sw: 125, sh: 197 } satisfies SpriteRect,
  deadTreeB: { sx: 846, sy: 360, sw: 130, sh: 203 } satisfies SpriteRect,
  lamp: { sx: 1061, sy: 383, sw: 44, sh: 164 } satisfies SpriteRect,
  wall: { sx: 1196, sy: 439, sw: 159, sh: 86 } satisfies SpriteRect,
  // Trimmed just above the painted floor oval shadow so dynamic shadow tracks float bobbing
  ghost: { sx: 61, sy: 570, sw: 113, sh: 108 } satisfies SpriteRect,
  bones: { sx: 255, sy: 629, sw: 98, sh: 69 } satisfies SpriteRect,
  flowers: { sx: 445, sy: 626, sw: 76, sh: 68 } satisfies SpriteRect,
} as const;

export function shouldShowGraveyardGhost(
  state: SimulationState,
  isNight: boolean
): boolean {
  const gy = state.graveyard;
  if (!gy || gy.graves.length === 0) return false;
  if (isNight) return true;
  if (state.weather === 'storm' || state.weather === 'thunderstorm') return true;
  if (state.lightningFlashTimer > 0) return true;
  if (typeof gy.lastGhostTriggerDay === 'number' && state.day - gy.lastGhostTriggerDay <= 1) {
    return true;
  }
  return false;
}

function drawSingleGrave(
  ctx: CanvasRenderingContext2D,
  zone: NonNullable<SimulationState['graveyard']>,
  grave: GraveRecord,
  isWinter: boolean
): void {
  const slot = grave.slotIndex % 18;
  const col = slot % 6;
  const row = Math.floor(slot / 6);
  const offsetCol = col >= 3 ? col * 17 + 12 : col * 17;
  const gx = Math.round(zone.x + 14 + offsetCol);
  const gy = Math.round(zone.y + 26 + row * 21);

  const moundSprite = getCutoutSprite(
    'graveyard',
    GRAVEYARD_SPRITES.mound.sx,
    GRAVEYARD_SPRITES.mound.sy,
    GRAVEYARD_SPRITES.mound.sw,
    GRAVEYARD_SPRITES.mound.sh,
    { mode: 'flood', tolerance: 24 }
  );

  if (grave.variant === 'crypt') {
    const rect = GRAVEYARD_SPRITES.crypts[grave.id % GRAVEYARD_SPRITES.crypts.length];
    const cryptSprite = getCutoutSprite('graveyard', rect.sx, rect.sy, rect.sw, rect.sh, {
      mode: 'flood',
      tolerance: 24,
    });
    if (cryptSprite) {
      drawSpriteFrame(ctx, cryptSprite, gx - 9, gy - 11, 18, 22);
    } else {
      ctx.fillStyle = '#334155';
      ctx.fillRect(gx - 7, gy - 6, 14, 15);
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(gx - 6, gy - 5, 12, 12);
    }
  } else {
    if (moundSprite) {
      drawSpriteFrame(ctx, moundSprite, gx - 9, gy + 1, 18, 9);
    } else {
      ctx.fillStyle = '#451a03';
      ctx.fillRect(gx - 6, gy + 2, 12, 6);
    }

    if (grave.variant === 'tomb') {
      const rect = GRAVEYARD_SPRITES.headstones[grave.id % GRAVEYARD_SPRITES.headstones.length];
      const stoneSprite = getCutoutSprite('graveyard', rect.sx, rect.sy, rect.sw, rect.sh, {
        mode: 'flood',
        tolerance: 22,
      });
      if (stoneSprite) {
        drawSpriteFrame(ctx, stoneSprite, gx - 6, gy - 13, 12, 17);
      } else {
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(gx - 5, gy - 10, 10, 12);
        ctx.fillStyle = '#94a3b8';
        ctx.fillRect(gx - 4, gy - 9, 8, 10);
        ctx.fillStyle = '#475569';
        ctx.fillRect(gx - 1, gy - 7, 2, 6);
        ctx.fillRect(gx - 3, gy - 5, 6, 2);
      }
    }
  }

  if (grave.wasImportant) {
    const flowerSprite = getCutoutSprite(
      'graveyard',
      GRAVEYARD_SPRITES.flowers.sx,
      GRAVEYARD_SPRITES.flowers.sy,
      GRAVEYARD_SPRITES.flowers.sw,
      GRAVEYARD_SPRITES.flowers.sh,
      { mode: 'flood', tolerance: 22 }
    );
    if (flowerSprite) {
      drawSpriteFrame(ctx, flowerSprite, gx + 2, gy + 2, 8, 7);
    } else {
      ctx.fillStyle = '#f43f5e';
      ctx.fillRect(gx + 3, gy + 3, 2, 2);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(gx + 5, gy + 4, 2, 2);
    }
  }

  if (isWinter) {
    ctx.fillStyle = 'rgba(248, 250, 252, 0.72)';
    ctx.fillRect(gx - 4, gy - 11, 8, 2);
  }
}

export function drawGraveyardZone(
  ctx: CanvasRenderingContext2D,
  state: SimulationState,
  isNight: boolean,
  isSelected: boolean
): void {
  const gy = state.graveyard;
  if (!gy) return;

  ctx.imageSmoothingEnabled = false;
  const x = Math.round(gy.x);
  const y = Math.round(gy.y);
  const w = Math.round(gy.width);
  const h = Math.round(gy.height);
  const isWinter = state.season === 'Invierno';

  ctx.save();

  // Suelo consagrado más sobrio y oscuro
  ctx.fillStyle = isWinter ? '#64748b' : '#2f4538';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = isWinter ? '#475569' : '#24362c';
  ctx.fillRect(x + 4, y + 4, w - 8, h - 8);

  // Sendero central de piedra dentro del cementerio
  ctx.fillStyle = '#475569';
  ctx.fillRect(Math.round(x + w / 2 - 7), y + 18, 14, h - 18);
  ctx.fillStyle = '#64748b';
  for (let py = y + 20; py < y + h - 4; py += 6) {
    ctx.fillRect(Math.round(x + w / 2 - 5), py, 10, 4);
  }

  // Muro de piedra superior y bordes laterales
  const wallSprite = getCutoutSprite(
    'graveyard',
    GRAVEYARD_SPRITES.wall.sx,
    GRAVEYARD_SPRITES.wall.sy,
    GRAVEYARD_SPRITES.wall.sw,
    GRAVEYARD_SPRITES.wall.sh,
    { mode: 'flood', tolerance: 24 }
  );
  if (wallSprite) {
    drawSpriteFrame(ctx, wallSprite, x + 2, y - 10, 32, 18);
    drawSpriteFrame(ctx, wallSprite, x + w - 34, y - 10, 32, 18);
  } else {
    ctx.fillStyle = '#334155';
    ctx.fillRect(x, y - 3, w, 5);
  }

  // Cerca perimetral de hierro forjado
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y, w, h);
  ctx.fillStyle = '#334155';
  for (let px = x + 6; px < x + w - 4; px += 10) {
    ctx.fillRect(px, y - 4, 2, 5);
    if (Math.abs(px - (x + w / 2)) > 16) {
      ctx.fillRect(px, y + h - 3, 2, 5);
    }
  }

  // Mausoleo superior central
  const mausoleumSprite = getCutoutSprite(
    'graveyard',
    GRAVEYARD_SPRITES.mausoleum.sx,
    GRAVEYARD_SPRITES.mausoleum.sy,
    GRAVEYARD_SPRITES.mausoleum.sw,
    GRAVEYARD_SPRITES.mausoleum.sh,
    { mode: 'flood', tolerance: 22 }
  );
  if (mausoleumSprite) {
    drawSpriteFrame(ctx, mausoleumSprite, Math.round(x + w / 2 - 14), y - 20, 28, 38);
  } else {
    ctx.fillStyle = '#334155';
    ctx.fillRect(Math.round(x + w / 2 - 10), y - 12, 20, 22);
    ctx.fillStyle = '#475569';
    ctx.fillRect(Math.round(x + w / 2 - 8), y - 10, 16, 18);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(Math.round(x + w / 2 - 1), y - 17, 2, 5);
    ctx.fillRect(Math.round(x + w / 2 - 3), y - 15, 6, 2);
  }

  // Árbol seco en esquina izquierda y farol en la derecha
  const treeSprite = getCutoutSprite(
    'graveyard',
    GRAVEYARD_SPRITES.deadTreeA.sx,
    GRAVEYARD_SPRITES.deadTreeA.sy,
    GRAVEYARD_SPRITES.deadTreeA.sw,
    GRAVEYARD_SPRITES.deadTreeA.sh,
    { mode: 'flood', tolerance: 22 }
  );
  if (treeSprite) {
    drawSpriteFrame(ctx, treeSprite, x - 4, y - 16, 24, 34);
  }

  const lampSprite = getCutoutSprite(
    'graveyard',
    GRAVEYARD_SPRITES.lamp.sx,
    GRAVEYARD_SPRITES.lamp.sy,
    GRAVEYARD_SPRITES.lamp.sw,
    GRAVEYARD_SPRITES.lamp.sh,
    { mode: 'flood', tolerance: 22 }
  );
  if (lampSprite) {
    drawSpriteFrame(ctx, lampSprite, x + w - 16, y + 6, 10, 30);
  }
  if (isNight) {
    ctx.fillStyle = 'rgba(253, 224, 71, 0.35)';
    ctx.fillRect(x + w - 16, y + 4, 10, 10);
  }

  // Tumbas registradas por muertes en la aldea
  const visibleGraves = gy.graves.slice(-18);
  for (const grave of visibleGraves) {
    drawSingleGrave(ctx, gy, grave, isWinter);
  }

  // Portón de hierro en la entrada sur
  const gateSprite = getCutoutSprite(
    'graveyard',
    GRAVEYARD_SPRITES.gate.sx,
    GRAVEYARD_SPRITES.gate.sy,
    GRAVEYARD_SPRITES.gate.sw,
    GRAVEYARD_SPRITES.gate.sh,
    { mode: 'flood', tolerance: 22 }
  );
  if (gateSprite) {
    drawSpriteFrame(ctx, gateSprite, Math.round(x + w / 2 - 20), y + h - 14, 40, 20);
  } else {
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(Math.round(x + w / 2 - 14), y + h - 8, 28, 10);
  }

  if (isSelected) {
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 2;
    ctx.strokeRect(x - 4, y - 14, w + 8, h + 22);
  }

  // Etiqueta discreta
  ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
  ctx.fillRect(Math.round(x + w / 2 - 28), y - 28, 56, 9);
  ctx.fillStyle = '#cbd5e1';
  ctx.font = 'bold 7px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(`CEMENTERIO (${gy.graves.length})`, Math.round(x + w / 2), y - 21);

  ctx.restore();
}

export function drawGraveyardGhost(
  ctx: CanvasRenderingContext2D,
  state: SimulationState,
  isNight: boolean,
  animPhase: number
): void {
  const gy = state.graveyard;
  if (!gy || !shouldShowGraveyardGhost(state, isNight)) return;

  ctx.imageSmoothingEnabled = false;
  const cx = Math.round(gy.x + gy.width / 2 + Math.sin(animPhase * 1.15) * 26);
  const cy = Math.round(gy.y + gy.height * 0.48 + Math.cos(animPhase * 1.8) * 9);
  const bob = Math.round(Math.sin(animPhase * 3.1) * 3);

  ctx.save();
  // Sombra tenue en el suelo del panteón
  ctx.fillStyle = 'rgba(15, 23, 42, 0.28)';
  ctx.fillRect(cx - 7, cy + 12, 14, 4);

  // Halo espectral cian
  ctx.globalAlpha = 0.26 + 0.12 * Math.sin(animPhase * 4);
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(cx - 12, cy - 16 + bob, 24, 24);

  ctx.globalAlpha = 0.84 + 0.1 * Math.sin(animPhase * 3.5);
  const ghostSprite = getCutoutSprite(
    'graveyard',
    GRAVEYARD_SPRITES.ghost.sx,
    GRAVEYARD_SPRITES.ghost.sy,
    GRAVEYARD_SPRITES.ghost.sw,
    GRAVEYARD_SPRITES.ghost.sh,
    { mode: 'flood', tolerance: 24 }
  );

  if (ghostSprite) {
    drawSpriteFrame(ctx, ghostSprite, cx - 12, cy - 16 + bob, 24, 24, Math.cos(animPhase * 1.15) < 0);
  } else {
    ctx.fillStyle = '#7dd3fc';
    ctx.fillRect(cx - 7, cy - 13 + bob, 14, 16);
    ctx.fillStyle = '#bae6fd';
    ctx.fillRect(cx - 5, cy - 15 + bob, 10, 4);
    ctx.fillRect(cx - 7, cy + 2 + bob, 4, 3);
    ctx.fillRect(cx - 1, cy + 3 + bob, 3, 3);
    ctx.fillRect(cx + 4, cy + 2 + bob, 3, 3);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(cx - 4, cy - 9 + bob, 2, 3);
    ctx.fillRect(cx + 2, cy - 9 + bob, 2, 3);
    ctx.fillRect(cx - 1, cy - 4 + bob, 3, 3);
  }

  ctx.restore();
}
