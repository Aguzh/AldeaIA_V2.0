import type { Agent } from '../types/simulation';
import { drawSpriteFrame, getCutoutSprite, type SpriteRect } from './spriteLoader';

type ChildSkinToneBand = 'light' | 'medium' | 'dark';

function classifyChildSkinToneBand(hex: string): ChildSkinToneBand {
  const clean = hex.trim().replace('#', '');
  if (clean.length === 6) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) {
      const luma = 0.299 * r + 0.587 * g + 0.114 * b;
      if (luma >= 190) return 'light';
      if (luma >= 125) return 'medium';
      return 'dark';
    }
  }
  return 'medium';
}

interface ChildDirectionalSet {
  skinBand: ChildSkinToneBand;
  front: SpriteRect;
  back?: SpriteRect;
  side?: SpriteRect;
  sideFacesLeft?: boolean;
}

const CHILD_SPRITES = {
  boy: {
    idle: {
      front: { sx: 71, sy: 56, sw: 89, sh: 170 },
      back: { sx: 230, sy: 56, sw: 93, sh: 170 },
      left: { sx: 542, sy: 56, sw: 94, sh: 170 },
      right: { sx: 860, sy: 56, sw: 98, sh: 170 },
    },
    walk: {
      front: { sx: 394, sy: 302, sw: 88, sh: 169 },
      back: { sx: 230, sy: 302, sw: 93, sh: 170 },
      left: { sx: 542, sy: 302, sw: 94, sh: 170 },
      right: { sx: 860, sy: 302, sw: 93, sh: 169 },
    },
  },
  girl: {
    idle: {
      front: { sx: 66, sy: 552, sw: 98, sh: 176 },
      back: { sx: 225, sy: 552, sw: 103, sh: 175 },
      left: { sx: 844, sy: 552, sw: 99, sh: 176 },
      right: { sx: 547, sy: 552, sw: 104, sh: 176 },
    },
    walk: {
      front: { sx: 66, sy: 793, sw: 98, sh: 175 },
      back: { sx: 225, sy: 793, sw: 103, sh: 175 },
      left: { sx: 849, sy: 793, sw: 99, sh: 175 },
      right: { sx: 552, sy: 793, sw: 99, sh: 175 },
    },
  },
} as const;

const CHILD_VARIETY_SPRITES = {
  boys: [
    { sx: 44, sy: 576, sw: 82, sh: 125 },
    { sx: 293, sy: 576, sw: 95, sh: 126 },
    { sx: 440, sy: 585, sw: 66, sh: 117 },
  ],
  girls: [
    { sx: 739, sy: 577, sw: 76, sh: 125 },
    { sx: 876, sy: 568, sw: 72, sh: 133 },
    { sx: 1004, sy: 568, sw: 84, sh: 134 },
    { sx: 1134, sy: 577, sw: 89, sh: 125 },
  ],
} as const;

const CHILDREN_SHEET_VARIETY_BOYS: readonly ChildDirectionalSet[] = [
  {
    skinBand: 'light',
    front: { sx: 27, sy: 9, sw: 67, sh: 127 },
    back: { sx: 257, sy: 9, sw: 67, sh: 126 },
    side: { sx: 614, sy: 12, sw: 58, sh: 124 },
  },
  {
    skinBand: 'light',
    front: { sx: 21, sy: 297, sw: 79, sh: 144 },
    back: { sx: 252, sy: 297, sw: 79, sh: 144 },
  },
  {
    skinBand: 'light',
    front: { sx: 378, sy: 297, sw: 61, sh: 144 },
    back: { sx: 617, sy: 288, sw: 58, sh: 153 },
  },
  {
    skinBand: 'light',
    front: { sx: 375, sy: 472, sw: 68, sh: 126 },
    back: { sx: 613, sy: 472, sw: 65, sh: 124 },
  },
  {
    skinBand: 'medium',
    front: { sx: 852, sy: 472, sw: 62, sh: 126 },
    back: { sx: 1319, sy: 488, sw: 60, sh: 104 },
    side: { sx: 1092, sy: 487, sw: 54, sh: 109 },
  },
  {
    skinBand: 'medium',
    front: { sx: 21, sy: 605, sw: 79, sh: 113 },
    back: { sx: 252, sy: 606, sw: 79, sh: 113 },
  },
  {
    skinBand: 'dark',
    front: { sx: 847, sy: 9, sw: 68, sh: 126 },
    back: { sx: 967, sy: 9, sw: 67, sh: 128 },
    side: { sx: 1090, sy: 12, sw: 55, sh: 124 },
  },
  {
    skinBand: 'dark',
    front: { sx: 852, sy: 472, sw: 62, sh: 126 },
    side: { sx: 1092, sy: 487, sw: 54, sh: 109 },
  },
];

const CHILDREN_SHEET_VARIETY_GIRLS: readonly ChildDirectionalSet[] = [
  {
    skinBand: 'light',
    front: { sx: 14, sy: 150, sw: 93, sh: 126 },
    back: { sx: 245, sy: 150, sw: 92, sh: 126 },
    side: { sx: 615, sy: 150, sw: 62, sh: 126 },
  },
  {
    skinBand: 'light',
    front: { sx: 21, sy: 486, sw: 79, sh: 110 },
    back: { sx: 252, sy: 486, sw: 79, sh: 110 },
  },
  {
    skinBand: 'medium',
    front: { sx: 21, sy: 486, sw: 79, sh: 110 },
    back: { sx: 252, sy: 486, sw: 79, sh: 110 },
  },
  {
    skinBand: 'medium',
    front: { sx: 845, sy: 149, sw: 71, sh: 126 },
    back: { sx: 966, sy: 150, sw: 70, sh: 126 },
    side: { sx: 1085, sy: 150, sw: 63, sh: 126 },
  },
  {
    skinBand: 'dark',
    front: { sx: 845, sy: 149, sw: 71, sh: 126 },
    back: { sx: 966, sy: 150, sw: 70, sh: 126 },
    side: { sx: 1085, sy: 150, sw: 63, sh: 126 },
  },
  {
    skinBand: 'dark',
    front: { sx: 376, sy: 608, sw: 66, sh: 136 },
    back: { sx: 612, sy: 600, sw: 68, sh: 144 },
  },
  {
    skinBand: 'dark',
    front: { sx: 493, sy: 599, sw: 70, sh: 145 },
    back: { sx: 612, sy: 600, sw: 68, sh: 144 },
  },
  {
    skinBand: 'dark',
    front: { sx: 850, sy: 603, sw: 68, sh: 140 },
    back: { sx: 1318, sy: 610, sw: 63, sh: 107 },
    side: { sx: 1086, sy: 609, sw: 59, sh: 135 },
  },
];

export type SelectedChildVisual =
  | { kind: 'children'; frameSet: { front: SpriteRect; back: SpriteRect; left: SpriteRect; right: SpriteRect } }
  | { kind: 'villagersVariety'; rect: SpriteRect }
  | { kind: 'childrenVariety'; set: ChildDirectionalSet };

export function selectChildSpriteVisual(agent: Agent): SelectedChildVisual {
  const nameChar = agent.name.length > 0 ? agent.name.charCodeAt(0) : 0;
  const seed = Math.abs(agent.id * 31 + nameChar * 11 + agent.hairStyle.length * 5);
  const skinBand = classifyChildSkinToneBand(agent.skin);
  const slot = seed % 8;

  if (skinBand !== 'dark' && slot === 0) {
    const bank = agent.sex === 'F' ? CHILD_SPRITES.girl : CHILD_SPRITES.boy;
    return { kind: 'children', frameSet: bank.idle };
  }

  if (skinBand !== 'dark' && slot === 1) {
    const varietyPool = agent.sex === 'F' ? CHILD_VARIETY_SPRITES.girls : CHILD_VARIETY_SPRITES.boys;
    return { kind: 'villagersVariety', rect: varietyPool[seed % varietyPool.length] };
  }

  const sheetPool = agent.sex === 'F' ? CHILDREN_SHEET_VARIETY_GIRLS : CHILDREN_SHEET_VARIETY_BOYS;
  const matched = sheetPool.filter((entry) => entry.skinBand === skinBand);
  const candidates = matched.length > 0 ? matched : sheetPool;
  return {
    kind: 'childrenVariety',
    set: candidates[seed % candidates.length],
  };
}

const lastChildPos = new Map<
  number,
  { x: number; y: number; walkFrame: number; dx: number; dy: number; moving: boolean }
>();

function getChildFacing(agent: Agent): { moving: boolean; dx: number; dy: number } {
  // Acota la caché por agente: las entradas de aldeanos fallecidos nunca se reutilizan.
  if (lastChildPos.size > 1000) lastChildPos.clear();
  const prev = lastChildPos.get(agent.id);
  if (!prev) {
    lastChildPos.set(agent.id, {
      x: agent.x,
      y: agent.y,
      walkFrame: agent.walkFrame,
      dx: 0,
      dy: 0,
      moving: false,
    });
    return { moving: false, dx: 0, dy: 0 };
  }
  const ddx = agent.x - prev.x;
  const ddy = agent.y - prev.y;
  const dist = Math.hypot(ddx, ddy);
  const frameChanged = Math.abs(agent.walkFrame - prev.walkFrame) > 0.01;
  if (dist > 0.15) {
    prev.dx = ddx;
    prev.dy = ddy;
    prev.moving = true;
  } else if (!frameChanged) {
    prev.moving = false;
  }
  prev.x = agent.x;
  prev.y = agent.y;
  prev.walkFrame = agent.walkFrame;
  return { moving: prev.moving, dx: prev.dx, dy: prev.dy };
}

/**
 * Renderizado pixel-art 16-bit aislado exclusivamente para aldeanos niños (agent.isChild)
 * combinando villagers-children-variety.jpg, villagers-children.png y villagers-variety.jpg
 * con escala 0.68 y fallback procedural automático.
 */
export function drawChildVillager(
  ctx: CanvasRenderingContext2D,
  agent: Agent,
  selectedId: number | null,
  animPhase: number,
  shadow?: { dx: number; dy: number; alpha: number }
): void {
  ctx.imageSmoothingEnabled = false;
  const x = Math.round(agent.x);
  const y = Math.round(agent.y);
  const scale = 0.68;
  const outline = '#181412';
  const step = Math.round(Math.sin(agent.walkFrame) * 2);
  const skinBase = agent.isSick ? '#cfd8cf' : agent.skin;

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  // Sombra nítida en píxeles: dos capas que siguen la posición del sol.
  const shDx = Math.round(shadow?.dx ?? 0);
  const shDy = Math.round(Math.min(4, shadow?.dy ?? 0));
  const shAlpha = shadow?.alpha ?? 0.34;
  ctx.fillStyle = `rgba(15, 23, 42, ${(shAlpha * 0.5).toFixed(2)})`;
  ctx.fillRect(-6 + shDx, 10 + shDy, 12, 3);
  ctx.fillStyle = `rgba(15, 23, 42, ${shAlpha.toFixed(2)})`;
  ctx.fillRect(-4 + shDx, 10 + shDy, 8, 2);

  const motion = getChildFacing(agent);
  const moving = motion.moving;
  const isBack = moving && motion.dy < -0.15 && Math.abs(motion.dy) > Math.abs(motion.dx) * 1.1;
  const isSide = moving && !isBack && Math.abs(motion.dx) > Math.abs(motion.dy) * 0.85;
  const visual = selectChildSpriteVisual(agent);

  let poseRect: SpriteRect;
  let sprite: HTMLCanvasElement | null = null;
  let flipX = false;

  if (visual.kind === 'childrenVariety') {
    const s = visual.set;
    if (isBack && s.back) {
      poseRect = s.back;
    } else if (isSide && s.side) {
      poseRect = s.side;
      flipX = s.sideFacesLeft ? motion.dx > 0 : motion.dx < 0;
    } else {
      poseRect = s.front;
      flipX = moving && motion.dx < -0.15;
    }
    sprite = getCutoutSprite('childrenVariety', poseRect.sx, poseRect.sy, poseRect.sw, poseRect.sh, {
      mode: 'flood',
      tolerance: 22,
      autoCornerBg: true,
    });
  } else if (visual.kind === 'villagersVariety') {
    poseRect = visual.rect;
    flipX = moving && motion.dx < -0.15;
    sprite = getCutoutSprite('villagersVariety', poseRect.sx, poseRect.sy, poseRect.sw, poseRect.sh, {
      mode: 'flood',
      tolerance: 22,
      autoCornerBg: true,
    });
  } else {
    const bank = agent.sex === 'F' ? CHILD_SPRITES.girl : CHILD_SPRITES.boy;
    const walkStride = moving && Math.floor(agent.walkFrame) % 2 === 1;
    const frameSet = walkStride ? bank.walk : bank.idle;

    poseRect = frameSet.front;
    if (isBack) {
      poseRect = frameSet.back;
    } else if (isSide) {
      poseRect = motion.dx < 0 ? frameSet.left : frameSet.right;
    }

    sprite = getCutoutSprite(
      'children',
      poseRect.sx,
      poseRect.sy,
      poseRect.sw,
      poseRect.sh,
      { mode: 'flood', tolerance: 34 }
    );
  }

  if (sprite) {
    const bob = moving ? Math.abs(step) : 0;
    const targetH = 34;
    const targetW = Math.round((poseRect.sw / poseRect.sh) * targetH);
    const dx = Math.round(-targetW / 2);
    const dy = Math.round(10 - targetH - bob);
    drawSpriteFrame(ctx, sprite, dx, dy, targetW, targetH, flipX);
  } else {
    ctx.fillStyle = outline;
    ctx.fillRect(-5, 3 + step, 5, 6);
    ctx.fillRect(0, 3 - step, 5, 6);
    ctx.fillStyle = '#334155';
    ctx.fillRect(-4, 3 + step, 3, 3);
    ctx.fillRect(1, 3 - step, 3, 3);
    ctx.fillStyle = '#78350f';
    ctx.fillRect(-4, 6 + step, 3, 2);
    ctx.fillRect(1, 6 - step, 3, 2);

    ctx.fillStyle = outline;
    ctx.fillRect(-5, -4, 10, 8);
    ctx.fillStyle = agent.shirt;
    ctx.fillRect(-4, -3, 8, 6);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.2)';
    ctx.fillRect(2, -3, 2, 6);
    ctx.fillStyle = '#fef3c7';
    ctx.fillRect(-2, -3, 4, 2);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-4, 1, 8, 2);

    ctx.fillStyle = outline;
    ctx.fillRect(-7, -3, 3, 6);
    ctx.fillRect(4, -3, 3, 6);
    ctx.fillStyle = agent.shirt;
    ctx.fillRect(-6, -2, 2, 2);
    ctx.fillRect(4, -2, 2, 2);
    ctx.fillStyle = skinBase;
    ctx.fillRect(-6, 0, 2, 2);
    ctx.fillRect(4, 0, 2, 2);

    ctx.fillStyle = outline;
    ctx.fillRect(-6, -15, 12, 11);
    ctx.fillStyle = skinBase;
    ctx.fillRect(-5, -14, 10, 9);
    ctx.fillStyle = 'rgba(69, 26, 3, 0.16)';
    ctx.fillRect(-5, -7, 10, 2);

    ctx.fillStyle = '#181412';
    ctx.fillRect(-3, -11, 2, 3);
    ctx.fillRect(1, -11, 2, 3);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-3, -11, 1, 1);
    ctx.fillRect(1, -11, 1, 1);
    ctx.fillStyle = '#fda4af';
    ctx.fillRect(-4, -8, 2, 1);
    ctx.fillRect(2, -8, 2, 1);

    ctx.fillStyle = outline;
    if (agent.id % 2 === 0) {
      ctx.fillRect(-6, -17, 12, 4);
      ctx.fillRect(-3, -19, 6, 3);
      ctx.fillStyle = agent.sex === 'F' ? '#f472b6' : '#38bdf8';
      ctx.fillRect(-5, -16, 10, 3);
      ctx.fillRect(-2, -18, 4, 2);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-1, -18, 2, 1);
    } else {
      if (agent.hairStyle === 'short') {
        ctx.fillRect(-6, -17, 12, 4);
        ctx.fillStyle = agent.hairColor;
        ctx.fillRect(-5, -16, 10, 3);
      } else if (agent.hairStyle === 'long') {
        ctx.fillRect(-6, -17, 12, 4);
        ctx.fillRect(-7, -14, 3, 8);
        ctx.fillRect(4, -14, 3, 8);
        ctx.fillStyle = agent.hairColor;
        ctx.fillRect(-5, -16, 10, 3);
        ctx.fillRect(-6, -13, 2, 6);
        ctx.fillRect(4, -13, 2, 6);
      } else if (agent.hairStyle === 'mohawk') {
        ctx.fillRect(-2, -19, 4, 5);
        ctx.fillStyle = agent.hairColor;
        ctx.fillRect(-1, -18, 2, 4);
      } else if (agent.hairStyle === 'curly') {
        ctx.fillRect(-6, -18, 12, 5);
        ctx.fillStyle = agent.hairColor;
        ctx.fillRect(-5, -17, 10, 4);
      } else if (agent.hairStyle === 'ponytail') {
        ctx.fillRect(-6, -17, 12, 4);
        ctx.fillRect(4, -15, 4, 6);
        ctx.fillStyle = agent.hairColor;
        ctx.fillRect(-5, -16, 10, 3);
        ctx.fillRect(5, -14, 2, 4);
      }
    }
  }

  if (agent.jailedDays > 0) {
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(-6, -14, 1, 22);
    ctx.fillRect(5, -14, 1, 22);
  }

  if (selectedId === agent.id) {
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 2;
    ctx.strokeRect(-10, -21, 20, 33);
  }

  if (agent.isSick) {
    ctx.fillStyle = outline;
    ctx.fillRect(-5, -27, 10, 8);
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(-4, -26, 8, 6);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-1, -25, 2, 4);
    ctx.fillRect(-2, -24, 4, 2);
  } else if (agent.talkingTimer > 0) {
    ctx.fillStyle = outline;
    ctx.fillRect(-8, -28, 16, 9);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-7, -27, 14, 7);
    ctx.fillStyle = '#181412';
    ctx.fillRect(-4, -24, 2, 2);
    ctx.fillRect(-1, -24, 2, 2);
    ctx.fillRect(2, -24, 2, 2);
  } else {
    const emoColors: Record<Agent['emotion'], string> = {
      excited: '#f59e0b',
      happy: '#10b981',
      content: '#22c55e',
      neutral: '#94a3b8',
      sad: '#38bdf8',
      depressed: '#475569',
      love: '#ec4899',
      scared: '#a855f7',
      sick: '#ef4444',
    };
    ctx.fillStyle = outline;
    ctx.fillRect(-4, -26, 8, 6);
    ctx.fillStyle = emoColors[agent.emotion];
    ctx.fillRect(-3, -25, 6, 4);
  }

  if (agent.taskType === 'sleep') {
    const zFloat = Math.round(((animPhase * 1.4 + agent.id * 0.4) % 1) * 6);
    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 8px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('Z', 8, -17 - zFloat);
    ctx.font = 'bold 6px monospace';
    ctx.fillText('z', 13, -22 - zFloat);
  }

  ctx.restore();
}
