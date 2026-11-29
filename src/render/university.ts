import type { SimulationState, SpecialBuilding } from '../types/simulation';
import { drawSpriteFrame, getCutoutSprite, type SpriteRect } from './spriteLoader';

const UNIVERSITY_SPRITES = {
  mainHall: { sx: 515, sy: 39, sw: 379, sh: 323 } satisfies SpriteRect,
  observatoryWing: { sx: 73, sy: 215, sw: 166, sh: 175 } satisfies SpriteRect,
  libraryWing: { sx: 300, sy: 206, sw: 174, sh: 182 } satisfies SpriteRect,
  annexWing: { sx: 967, sy: 224, sw: 179, sh: 165 } satisfies SpriteRect,
  courtyard: { sx: 244, sy: 408, sw: 274, sh: 269 } satisfies SpriteRect,
  lamp: { sx: 1222, sy: 441, sw: 42, sh: 134 } satisfies SpriteRect,
  sign: { sx: 1077, sy: 491, sw: 74, sh: 77 } satisfies SpriteRect,
} as const;

export function drawUniversityCampus(
  ctx: CanvasRenderingContext2D,
  b: SpecialBuilding,
  isNight: boolean,
  season: SimulationState['season'],
  animPhase: number
): void {
  ctx.imageSmoothingEnabled = false;
  const isWinter = season === 'Invierno';

  const mainSprite = getCutoutSprite(
    'university',
    UNIVERSITY_SPRITES.mainHall.sx,
    UNIVERSITY_SPRITES.mainHall.sy,
    UNIVERSITY_SPRITES.mainHall.sw,
    UNIVERSITY_SPRITES.mainHall.sh,
    { mode: 'flood', tolerance: 24 }
  );

  if (mainSprite) {
    // Patio adoquinado base cuando alcanza N2+
    if (b.level >= 2) {
      const courtSprite = getCutoutSprite(
        'university',
        UNIVERSITY_SPRITES.courtyard.sx,
        UNIVERSITY_SPRITES.courtyard.sy,
        UNIVERSITY_SPRITES.courtyard.sw,
        UNIVERSITY_SPRITES.courtyard.sh,
        { mode: 'flood', tolerance: 24 }
      );
      if (courtSprite) {
        ctx.save();
        ctx.globalAlpha = 0.85;
        drawSpriteFrame(ctx, courtSprite, -42, -6, 84, 34);
        ctx.restore();
      }
    }

    // Ala lateral de observatorio o biblioteca en niveles superiores
    if (b.level >= 2) {
      const leftSprite = getCutoutSprite(
        'university',
        UNIVERSITY_SPRITES.observatoryWing.sx,
        UNIVERSITY_SPRITES.observatoryWing.sy,
        UNIVERSITY_SPRITES.observatoryWing.sw,
        UNIVERSITY_SPRITES.observatoryWing.sh,
        { mode: 'flood', tolerance: 24 }
      );
      if (leftSprite) {
        drawSpriteFrame(ctx, leftSprite, -54, -30, 32, 34);
      }
    }
    if (b.level >= 3) {
      const rightSprite = getCutoutSprite(
        'university',
        UNIVERSITY_SPRITES.libraryWing.sx,
        UNIVERSITY_SPRITES.libraryWing.sy,
        UNIVERSITY_SPRITES.libraryWing.sw,
        UNIVERSITY_SPRITES.libraryWing.sh,
        { mode: 'flood', tolerance: 24 }
      );
      if (rightSprite) {
        drawSpriteFrame(ctx, rightSprite, 22, -31, 32, 35);
      }
    }

    // Pabellón central con torre del reloj
    drawSpriteFrame(ctx, mainSprite, -42, -64, 84, 78);

    // Farol académico
    const lampSprite = getCutoutSprite(
      'university',
      UNIVERSITY_SPRITES.lamp.sx,
      UNIVERSITY_SPRITES.lamp.sy,
      UNIVERSITY_SPRITES.lamp.sw,
      UNIVERSITY_SPRITES.lamp.sh,
      { mode: 'flood', tolerance: 22 }
    );
    if (lampSprite) {
      drawSpriteFrame(ctx, lampSprite, 36, -12, 10, 28);
    }

    if (isWinter) {
      ctx.fillStyle = 'rgba(248, 250, 252, 0.78)';
      ctx.fillRect(-34, -44, 68, 3);
      ctx.fillRect(-8, -62, 16, 2);
    }

    if (isNight && b.isOperational) {
      ctx.fillStyle = 'rgba(253, 224, 71, 0.72)';
      ctx.fillRect(-26, -24, 5, 6);
      ctx.fillRect(-16, -24, 5, 6);
      ctx.fillRect(11, -24, 5, 6);
      ctx.fillRect(21, -24, 5, 6);
      ctx.fillRect(-4, -52, 8, 8);
      if (Math.floor(animPhase * 2) % 2 === 0) {
        ctx.fillStyle = 'rgba(253, 224, 71, 0.35)';
        ctx.fillRect(34, -14, 12, 12);
      }
    }
    return;
  }

  // Fallback pixel-art procedural cuando la hoja aún no cargó
  ctx.fillStyle = '#475569';
  ctx.fillRect(-42, 12, 84, 6);
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(-39, -30, 78, 44);
  ctx.fillStyle = '#991b1b';
  ctx.fillRect(-38, -29, 76, 42);
  ctx.fillStyle = '#b91c1c';
  for (let py = -26; py < 10; py += 5) {
    ctx.fillRect(-37, py, 74, 3);
  }

  // Techo apizarrado y frontón neoclásico
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(-41, -42, 82, 14);
  ctx.fillStyle = '#334155';
  ctx.fillRect(-39, -40, 78, 10);
  // Torre del reloj
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(-10, -60, 20, 22);
  ctx.fillStyle = '#334155';
  ctx.fillRect(-8, -58, 16, 18);
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(-5, -54, 10, 10);
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(-1, -52, 2, 4);
  ctx.fillRect(-1, -49, 4, 2);

  // Columnas blancas de la entrada
  ctx.fillStyle = '#e2e8f0';
  for (const cx of [-13, -7, 5, 11]) {
    ctx.fillRect(cx, -24, 3, 35);
  }
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(-15, -28, 30, 5);
  ctx.fillStyle = '#451a03';
  ctx.fillRect(-5, -4, 10, 16);

  // Ventanas académicas
  const winColor = isNight && b.isOperational ? '#fde047' : '#38bdf8';
  for (const wx of [-32, -23, 18, 27]) {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(wx - 1, -24, 6, 9);
    ctx.fillStyle = winColor;
    ctx.fillRect(wx, -23, 4, 7);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(wx - 1, -8, 6, 9);
    ctx.fillStyle = winColor;
    ctx.fillRect(wx, -7, 4, 7);
  }

  if (isWinter) {
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(-40, -43, 80, 3);
    ctx.fillRect(-10, -61, 20, 3);
  }
}
