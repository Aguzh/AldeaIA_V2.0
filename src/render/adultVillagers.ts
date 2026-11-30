import {
  RIVER_BOTTOM_Y,
  getBuildingOccupantHeadBadges,
} from '../simulation/rules';
import type { Agent, BuildingOccupantBadge, SimulationState } from '../types/simulation';
import { drawSpriteFrame, getCutoutSprite, type SpriteRect } from './spriteLoader';

export type SkinToneBand = 'light' | 'medium' | 'dark';

export function classifySkinToneBand(hex: string): SkinToneBand {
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

function getAgentAppearanceSeed(agent: Agent): number {
  const nameChar = agent.name.length > 0 ? agent.name.charCodeAt(0) : 0;
  return Math.abs(agent.id * 37 + nameChar * 13 + agent.hairStyle.length * 7);
}

interface VillagerSpriteSet {
  front: SpriteRect;
  back?: SpriteRect;
  side?: SpriteRect;
  /** True when the side sprite naturally faces left instead of right. */
  sideFacesLeft?: boolean;
  skinBand?: SkinToneBand;
}

const ADULT_SPRITES = {
  farmer: {
    front: { sx: 35, sy: 15, sw: 65, sh: 122 },
    back: { sx: 155, sy: 15, sw: 64, sh: 118 },
    side: { sx: 159, sy: 151, sw: 57, sh: 89 },
    skinBand: 'light' as SkinToneBand,
  },
  lumberjack: {
    front: { sx: 293, sy: 16, sw: 95, sh: 121 },
    back: { sx: 296, sy: 152, sw: 65, sh: 88 },
    side: { sx: 418, sy: 152, sw: 72, sh: 88 },
    skinBand: 'light' as SkinToneBand,
  },
  blacksmith: {
    front: { sx: 522, sy: 19, sw: 96, sh: 118 },
    back: { sx: 537, sy: 158, sw: 76, sh: 77 },
    side: { sx: 648, sy: 19, sw: 92, sh: 118 },
    sideFacesLeft: true,
    skinBand: 'medium' as SkinToneBand,
  },
  merchant: {
    front: { sx: 806, sy: 21, sw: 69, sh: 117 },
    back: { sx: 928, sy: 18, sw: 65, sh: 111 },
    side: { sx: 931, sy: 152, sw: 68, sh: 88 },
    skinBand: 'light' as SkinToneBand,
  },
  fisher: {
    front: { sx: 41, sy: 280, sw: 78, sh: 113 },
    back: { sx: 42, sy: 413, sw: 59, sh: 83 },
    side: { sx: 144, sy: 274, sw: 73, sh: 111 },
    sideFacesLeft: true,
    skinBand: 'light' as SkinToneBand,
  },
  apothecary: {
    front: { sx: 304, sy: 278, sw: 80, sh: 114 },
    back: { sx: 417, sy: 410, sw: 70, sh: 83 },
    side: { sx: 293, sy: 410, sw: 71, sh: 83 },
    skinBand: 'light' as SkinToneBand,
  },
  baker: {
    front: { sx: 550, sy: 274, sw: 77, sh: 122 },
    back: { sx: 541, sy: 411, sw: 71, sh: 83 },
    side: { sx: 660, sy: 274, sw: 70, sh: 122 },
    sideFacesLeft: true,
    skinBand: 'light' as SkinToneBand,
  },
  gathererF: {
    front: { sx: 810, sy: 278, sw: 74, sh: 116 },
    back: { sx: 916, sy: 276, sw: 72, sh: 114 },
    side: { sx: 930, sy: 412, sw: 69, sh: 81 },
    skinBand: 'light' as SkinToneBand,
  },
  elderM: {
    front: { sx: 40, sy: 555, sw: 64, sh: 115 },
    back: { sx: 802, sy: 546, sw: 68, sh: 116 },
    side: { sx: 162, sy: 549, sw: 55, sh: 115 },
    sideFacesLeft: true,
    skinBand: 'light' as SkinToneBand,
  },
  elderF: {
    front: { sx: 40, sy: 800, sw: 65, sh: 120 },
    back: { sx: 806, sy: 800, sw: 56, sh: 106 },
    side: { sx: 424, sy: 800, sw: 56, sh: 108 },
    sideFacesLeft: true,
    skinBand: 'light' as SkinToneBand,
  },
} satisfies Record<string, VillagerSpriteSet>;

const ADULT_VARIETY_SPRITES = {
  fisher2: { sx: 37, sy: 23, sw: 84, sh: 125 },
  lumberjack2: { sx: 164, sy: 20, sw: 96, sh: 128 },
  baker2: { sx: 294, sy: 12, sw: 86, sh: 136 },
  baker3: { sx: 401, sy: 12, sw: 89, sh: 139 },
  baker4: { sx: 280, sy: 162, sw: 87, sh: 139 },
  blacksmith2: { sx: 488, sy: 18, sw: 113, sh: 130 },
  mayor: { sx: 617, sy: 18, sw: 98, sh: 130 },
  gathererF2: { sx: 743, sy: 24, sw: 83, sh: 124 },
  weaverF: { sx: 881, sy: 24, sw: 71, sh: 124 },
  apothecary2: { sx: 1007, sy: 23, sw: 90, sh: 125 },
  curandero: { sx: 1145, sy: 24, sw: 64, sh: 124 },
  farmer2: { sx: 1260, sy: 20, sw: 95, sh: 128 },
  elderGathererF: { sx: 26, sy: 173, sw: 80, sh: 127 },
  elderWeaverF: { sx: 156, sy: 173, sw: 78, sh: 127 },
  carpenterApron: { sx: 413, sy: 181, sw: 65, sh: 120 },
  carpenter2: { sx: 502, sy: 173, sw: 90, sh: 128 },
  farmer3: { sx: 623, sy: 167, sw: 78, sh: 133 },
  apothecary3: { sx: 752, sy: 173, sw: 73, sh: 127 },
  gathererBag: { sx: 878, sy: 173, sw: 70, sh: 127 },
  miner: { sx: 994, sy: 170, sw: 114, sh: 130 },
  scholar: { sx: 1145, sy: 173, sw: 66, sh: 127 },
  guard: { sx: 1267, sy: 164, sw: 78, sh: 136 },
  elderWalkerM: { sx: 35, sy: 348, sw: 77, sh: 145 },
  elderPipeM: { sx: 443, sy: 354, sw: 92, sh: 133 },
  elderCaneF: { sx: 752, sy: 348, sw: 79, sh: 145 },
  elderBroomF: { sx: 1137, sy: 348, sw: 100, sh: 153 },
} satisfies Record<string, SpriteRect>;

const MEN_VARIETY_SETS: readonly VillagerSpriteSet[] = [
  // Light skin
  {
    skinBand: 'light',
    front: { sx: 40, sy: 19, sw: 67, sh: 123 },
    back: { sx: 499, sy: 16, sw: 65, sh: 121 },
    side: { sx: 1099, sy: 19, sw: 54, sh: 123 },
  },
  {
    skinBand: 'light',
    front: { sx: 39, sy: 315, sw: 70, sh: 124 },
    side: { sx: 1098, sy: 315, sw: 52, sh: 126 },
  },
  {
    skinBand: 'light',
    front: { sx: 343, sy: 307, sw: 68, sh: 133 },
    side: { sx: 629, sy: 307, sw: 69, sh: 134 },
  },
  {
    skinBand: 'light',
    front: { sx: 40, sy: 455, sw: 69, sh: 128 },
  },
  {
    skinBand: 'light',
    front: { sx: 342, sy: 757, sw: 69, sh: 124 },
  },
  // Medium / Tan skin
  {
    skinBand: 'medium',
    front: { sx: 344, sy: 169, sw: 63, sh: 123 },
    back: { sx: 499, sy: 169, sw: 64, sh: 119 },
    side: { sx: 642, sy: 170, sw: 56, sh: 119 },
  },
  {
    skinBand: 'medium',
    front: { sx: 342, sy: 605, sw: 69, sh: 127 },
    side: { sx: 630, sy: 605, sw: 67, sh: 127 },
  },
  {
    skinBand: 'medium',
    front: { sx: 791, sy: 755, sw: 68, sh: 126 },
    side: { sx: 940, sy: 758, sw: 60, sh: 124 },
  },
  {
    skinBand: 'medium',
    front: { sx: 795, sy: 167, sw: 61, sh: 126 },
    side: { sx: 949, sy: 170, sw: 53, sh: 123 },
  },
  // Dark skin
  {
    skinBand: 'dark',
    front: { sx: 639, sy: 20, sw: 63, sh: 122 },
    side: { sx: 949, sy: 20, sw: 53, sh: 122 },
  },
  {
    skinBand: 'dark',
    front: { sx: 40, sy: 162, sw: 68, sh: 130 },
    side: { sx: 642, sy: 170, sw: 56, sh: 119 },
  },
  {
    skinBand: 'dark',
    front: { sx: 344, sy: 457, sw: 67, sh: 129 },
    side: { sx: 1096, sy: 461, sw: 54, sh: 125 },
  },
  {
    skinBand: 'dark',
    front: { sx: 790, sy: 603, sw: 71, sh: 129 },
    side: { sx: 940, sy: 607, sw: 62, sh: 125 },
  },
  {
    skinBand: 'dark',
    front: { sx: 630, sy: 758, sw: 68, sh: 123 },
    side: { sx: 949, sy: 314, sw: 53, sh: 127 },
  },
];

const WOMEN_VARIETY_SETS: readonly VillagerSpriteSet[] = [
  // Light skin
  {
    skinBand: 'light',
    front: { sx: 30, sy: 23, sw: 68, sh: 129 },
    back: { sx: 269, sy: 23, sw: 69, sh: 129 },
    side: { sx: 415, sy: 24, sw: 62, sh: 128 },
  },
  {
    skinBand: 'light',
    front: { sx: 25, sy: 178, sw: 77, sh: 130 },
    back: { sx: 266, sy: 178, sw: 77, sh: 129 },
    side: { sx: 1315, sy: 185, sw: 62, sh: 123 },
  },
  {
    skinBand: 'light',
    front: { sx: 28, sy: 326, sw: 70, sh: 136 },
    back: { sx: 269, sy: 326, sw: 69, sh: 136 },
  },
  {
    skinBand: 'light',
    front: { sx: 28, sy: 483, sw: 70, sh: 125 },
    back: { sx: 268, sy: 481, sw: 70, sh: 125 },
  },
  {
    skinBand: 'light',
    front: { sx: 634, sy: 183, sw: 67, sh: 125 },
    side: { sx: 413, sy: 182, sw: 69, sh: 126 },
    sideFacesLeft: true,
  },
  // Medium / Tan skin
  {
    skinBand: 'medium',
    front: { sx: 420, sy: 330, sw: 68, sh: 132 },
    side: { sx: 516, sy: 330, sw: 64, sh: 128 },
  },
  {
    skinBand: 'medium',
    front: { sx: 625, sy: 329, sw: 68, sh: 133 },
    side: { sx: 516, sy: 330, sw: 64, sh: 128 },
  },
  {
    skinBand: 'medium',
    front: { sx: 422, sy: 475, sw: 67, sh: 127 },
  },
  {
    skinBand: 'medium',
    front: { sx: 926, sy: 613, sw: 71, sh: 131 },
    back: { sx: 1311, sy: 610, sw: 70, sh: 131 },
    side: { sx: 1194, sy: 613, sw: 62, sh: 128 },
  },
  // Dark skin
  {
    skinBand: 'dark',
    front: { sx: 943, sy: 15, sw: 66, sh: 140 },
    side: { sx: 1315, sy: 24, sw: 60, sh: 130 },
  },
  {
    skinBand: 'dark',
    front: { sx: 943, sy: 183, sw: 66, sh: 125 },
    side: { sx: 1073, sy: 185, sw: 61, sh: 123 },
  },
  {
    skinBand: 'dark',
    front: { sx: 928, sy: 333, sw: 73, sh: 131 },
    back: { sx: 1067, sy: 335, sw: 69, sh: 129 },
    side: { sx: 1063, sy: 476, sw: 62, sh: 129 },
  },
  {
    skinBand: 'dark',
    front: { sx: 432, sy: 607, sw: 67, sh: 139 },
    back: { sx: 752, sy: 607, sw: 69, sh: 139 },
  },
];

const ELDER_MEN_VARIETY_SETS: readonly VillagerSpriteSet[] = [
  {
    skinBand: 'light',
    front: { sx: 29, sy: 20, sw: 73, sh: 108 },
    back: { sx: 310, sy: 19, sw: 70, sh: 109 },
    side: { sx: 739, sy: 24, sw: 57, sh: 104 },
  },
  {
    skinBand: 'light',
    front: { sx: 479, sy: 25, sw: 62, sh: 103 },
    side: { sx: 739, sy: 24, sw: 57, sh: 104 },
  },
  {
    skinBand: 'light',
    front: { sx: 1030, sy: 18, sw: 84, sh: 110 },
    side: { sx: 1183, sy: 24, sw: 58, sh: 104 },
  },
  {
    skinBand: 'light',
    front: { sx: 29, sy: 387, sw: 73, sh: 113 },
    back: { sx: 311, sy: 388, sw: 70, sh: 112 },
  },
  {
    skinBand: 'medium',
    front: { sx: 29, sy: 147, sw: 73, sh: 110 },
    back: { sx: 310, sy: 147, sw: 71, sh: 110 },
  },
  {
    skinBand: 'medium',
    front: { sx: 1038, sy: 388, sw: 75, sh: 117 },
    side: { sx: 1308, sy: 391, sw: 60, sh: 112 },
  },
  {
    skinBand: 'dark',
    front: { sx: 29, sy: 147, sw: 73, sh: 110 },
    back: { sx: 310, sy: 147, sw: 71, sh: 110 },
  },
  {
    skinBand: 'dark',
    front: { sx: 1038, sy: 388, sw: 75, sh: 117 },
    side: { sx: 1172, sy: 386, sw: 67, sh: 115 },
    sideFacesLeft: true,
  },
];

const ELDER_WOMEN_VARIETY_SETS: readonly VillagerSpriteSet[] = [
  {
    skinBand: 'light',
    front: { sx: 1045, sy: 154, sw: 76, sh: 103 },
    side: { sx: 1183, sy: 156, sw: 56, sh: 101 },
  },
  {
    skinBand: 'light',
    front: { sx: 485, sy: 264, sw: 61, sh: 117 },
    side: { sx: 743, sy: 264, sw: 56, sh: 117 },
  },
  {
    skinBand: 'light',
    front: { sx: 478, sy: 637, sw: 72, sh: 120 },
  },
  {
    skinBand: 'medium',
    front: { sx: 482, sy: 511, sw: 64, sh: 118 },
    side: { sx: 738, sy: 512, sw: 60, sh: 119 },
  },
  {
    skinBand: 'medium',
    front: { sx: 1037, sy: 640, sw: 66, sh: 120 },
    side: { sx: 1179, sy: 640, sw: 59, sh: 120 },
  },
  {
    skinBand: 'dark',
    front: { sx: 479, sy: 154, sw: 63, sh: 103 },
    side: { sx: 739, sy: 154, sw: 57, sh: 103 },
  },
  {
    skinBand: 'dark',
    front: { sx: 485, sy: 386, sw: 60, sh: 119 },
    side: { sx: 738, sy: 386, sw: 56, sh: 119 },
  },
  {
    skinBand: 'dark',
    front: { sx: 29, sy: 513, sw: 73, sh: 118 },
    back: { sx: 311, sy: 511, sw: 69, sh: 120 },
  },
];

export type SelectedAdultVisual =
  | { kind: 'sheet'; sheet: 'adults'; set: VillagerSpriteSet; needsJobOverlay?: boolean }
  | { kind: 'variety'; rect: SpriteRect; isDedicatedJob: boolean; needsJobOverlay?: boolean }
  | {
      kind: 'directionalVariety';
      sheet: 'menVariety' | 'womenVariety' | 'eldersVariety';
      set: VillagerSpriteSet;
      needsJobOverlay?: boolean;
    };

function pickBySkinAndSeed(
  pool: readonly VillagerSpriteSet[],
  skinBand: SkinToneBand,
  seed: number
): VillagerSpriteSet {
  const matched = pool.filter((entry) => entry.skinBand === skinBand);
  const candidates = matched.length > 0 ? matched : pool;
  return candidates[seed % candidates.length];
}

export function selectAdultSpriteVisual(agent: Agent): SelectedAdultVisual {
  const seed = getAgentAppearanceSeed(agent);
  const variant = seed % 6;
  const skinBand = classifySkinToneBand(agent.skin);

  if (agent.isElder) {
    if (agent.sex === 'F') {
      if (skinBand === 'light' && variant === 4) {
        return { kind: 'variety', rect: ADULT_VARIETY_SPRITES.elderCaneF, isDedicatedJob: true };
      }
      if (skinBand === 'light' && variant === 5) {
        return { kind: 'sheet', sheet: 'adults', set: ADULT_SPRITES.elderF };
      }
      if (skinBand === 'medium' && variant === 5) {
        return { kind: 'variety', rect: ADULT_VARIETY_SPRITES.elderGathererF, isDedicatedJob: true };
      }
      return {
        kind: 'directionalVariety',
        sheet: 'eldersVariety',
        set: pickBySkinAndSeed(ELDER_WOMEN_VARIETY_SETS, skinBand, seed),
      };
    }

    if (skinBand === 'light' && variant === 4) {
      return { kind: 'variety', rect: ADULT_VARIETY_SPRITES.elderWalkerM, isDedicatedJob: true };
    }
    if (skinBand === 'light' && variant === 5) {
      return { kind: 'sheet', sheet: 'adults', set: ADULT_SPRITES.elderM };
    }
    if (skinBand === 'medium' && variant === 5) {
      return { kind: 'variety', rect: ADULT_VARIETY_SPRITES.elderPipeM, isDedicatedJob: true };
    }
    return {
      kind: 'directionalVariety',
      sheet: 'eldersVariety',
      set: pickBySkinAndSeed(ELDER_MEN_VARIETY_SETS, skinBand, seed),
    };
  }

  // Aldeanas adultas y adolescentes (womenVariety + sets clásicos de oficio femenino)
  if (agent.sex === 'F') {
    if (agent.job === 'Curandero' && variant < 2 && skinBand !== 'dark') {
      return { kind: 'variety', rect: ADULT_VARIETY_SPRITES.curandero, isDedicatedJob: true };
    }
    if (agent.job === 'Boticario' && variant < 2 && skinBand !== 'dark') {
      return {
        kind: 'variety',
        rect: variant === 0 ? ADULT_VARIETY_SPRITES.apothecary2 : ADULT_VARIETY_SPRITES.apothecary3,
        isDedicatedJob: true,
      };
    }
    if (agent.job === 'Artesano' && variant < 2 && skinBand === 'light') {
      return { kind: 'variety', rect: ADULT_VARIETY_SPRITES.weaverF, isDedicatedJob: true };
    }
    if (agent.job === 'Erudito' && variant === 0 && skinBand !== 'dark') {
      return { kind: 'variety', rect: ADULT_VARIETY_SPRITES.scholar, isDedicatedJob: true };
    }
    if (skinBand === 'light' && variant === 5) {
      return { kind: 'sheet', sheet: 'adults', set: ADULT_SPRITES.gathererF, needsJobOverlay: true };
    }
    if (skinBand === 'medium' && variant === 5) {
      return { kind: 'variety', rect: ADULT_VARIETY_SPRITES.gathererBag, isDedicatedJob: false, needsJobOverlay: true };
    }
    return {
      kind: 'directionalVariety',
      sheet: 'womenVariety',
      set: pickBySkinAndSeed(WOMEN_VARIETY_SETS, skinBand, seed),
      needsJobOverlay: true,
    };
  }

  // Hombres adultos y adolescentes: mezclar oficios dedicados (piel clara/trigueña) + menVariety (todos los tonos)
  if (skinBand === 'dark' || variant >= 3) {
    return {
      kind: 'directionalVariety',
      sheet: 'menVariety',
      set: pickBySkinAndSeed(MEN_VARIETY_SETS, skinBand, seed),
      needsJobOverlay: true,
    };
  }

  switch (agent.job) {
    case 'Minero':
      return { kind: 'variety', rect: ADULT_VARIETY_SPRITES.miner, isDedicatedJob: true };
    case 'Erudito':
      return { kind: 'variety', rect: ADULT_VARIETY_SPRITES.scholar, isDedicatedJob: true };
    case 'Guardián':
    case 'Comisario':
      return { kind: 'variety', rect: ADULT_VARIETY_SPRITES.guard, isDedicatedJob: true };
    case 'Alcalde':
      return { kind: 'variety', rect: ADULT_VARIETY_SPRITES.mayor, isDedicatedJob: true };
    case 'Carpintero':
    case 'Constructor':
      return {
        kind: 'variety',
        rect: variant % 2 === 0 ? ADULT_VARIETY_SPRITES.carpenter2 : ADULT_VARIETY_SPRITES.carpenterApron,
        isDedicatedJob: true,
      };
    case 'Artesano':
      return { kind: 'variety', rect: ADULT_VARIETY_SPRITES.carpenterApron, isDedicatedJob: true };
    case 'Curandero':
      return { kind: 'variety', rect: ADULT_VARIETY_SPRITES.curandero, isDedicatedJob: true };
    case 'Agricultor':
      if (variant === 1) return { kind: 'variety', rect: ADULT_VARIETY_SPRITES.farmer2, isDedicatedJob: true };
      if (variant === 2) return { kind: 'variety', rect: ADULT_VARIETY_SPRITES.farmer3, isDedicatedJob: true };
      return { kind: 'sheet', sheet: 'adults', set: ADULT_SPRITES.farmer };
    case 'Leñador':
      if (variant === 1) return { kind: 'variety', rect: ADULT_VARIETY_SPRITES.lumberjack2, isDedicatedJob: true };
      return { kind: 'sheet', sheet: 'adults', set: ADULT_SPRITES.lumberjack };
    case 'Herrero':
      if (variant === 1) return { kind: 'variety', rect: ADULT_VARIETY_SPRITES.blacksmith2, isDedicatedJob: true };
      return { kind: 'sheet', sheet: 'adults', set: ADULT_SPRITES.blacksmith };
    case 'Pescador':
      if (variant === 1) return { kind: 'variety', rect: ADULT_VARIETY_SPRITES.fisher2, isDedicatedJob: true };
      return { kind: 'sheet', sheet: 'adults', set: ADULT_SPRITES.fisher };
    case 'Boticario':
      if (variant === 1) return { kind: 'variety', rect: ADULT_VARIETY_SPRITES.apothecary2, isDedicatedJob: true };
      return { kind: 'sheet', sheet: 'adults', set: ADULT_SPRITES.apothecary };
    case 'Panadero':
      if (variant === 1) return { kind: 'variety', rect: ADULT_VARIETY_SPRITES.baker2, isDedicatedJob: true };
      if (variant === 2) return { kind: 'variety', rect: ADULT_VARIETY_SPRITES.baker3, isDedicatedJob: true };
      return { kind: 'sheet', sheet: 'adults', set: ADULT_SPRITES.baker };
    case 'Comerciante':
    case 'Banquero':
    case 'Almacenero':
      if (variant === 1) return { kind: 'variety', rect: ADULT_VARIETY_SPRITES.mayor, isDedicatedJob: false };
      return { kind: 'sheet', sheet: 'adults', set: ADULT_SPRITES.merchant };
    default:
      return {
        kind: 'directionalVariety',
        sheet: 'menVariety',
        set: pickBySkinAndSeed(MEN_VARIETY_SETS, skinBand, seed),
        needsJobOverlay: true,
      };
  }
}

function drawPixelOutlinedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  fill: string,
  outline = '#181412'
): void {
  const rx = Math.round(x);
  const ry = Math.round(y);
  const rw = Math.round(w);
  const rh = Math.round(h);
  ctx.fillStyle = outline;
  ctx.fillRect(rx - 1, ry - 1, rw + 2, rh + 2);
  ctx.fillStyle = fill;
  ctx.fillRect(rx, ry, rw, rh);
}

const lastAdultPos = new Map<
  number,
  { x: number; y: number; walkFrame: number; dx: number; dy: number; moving: boolean }
>();

function getAgentFacing(agent: Agent): { moving: boolean; dx: number; dy: number } {
  // Acota la caché por agente: las entradas de aldeanos fallecidos nunca se reutilizan.
  if (lastAdultPos.size > 1000) lastAdultPos.clear();
  const prev = lastAdultPos.get(agent.id);
  if (!prev) {
    lastAdultPos.set(agent.id, {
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
 * Renderizado pixel-art 16-bit para aldeanos adultos y ancianos usando villagers-adults.png,
 * villagers-variety.jpg, villagers-men-variety.jpg, villagers-women-variety.jpg y
 * villagers-elders-variety.jpg con fallback procedural automático y equipamiento/insignias nítidas.
 */
export function drawAdultVillager(
  ctx: CanvasRenderingContext2D,
  agent: Agent,
  selectedId: number | null,
  animPhase: number,
  shadow?: { dx: number; dy: number; alpha: number }
): void {
  ctx.imageSmoothingEnabled = false;
  const x = Math.round(agent.x);
  const y = Math.round(agent.y);
  const outline = '#181412';
  const step = Math.round(Math.sin(agent.walkFrame) * 2);
  const skinBase = agent.isSick ? '#cfd8cf' : agent.skin;
  const skinShadow = agent.isSick ? '#94a3b8' : 'rgba(69, 26, 3, 0.22)';
  const hairTone = agent.isElder ? '#e2e8f0' : agent.hairColor;

  ctx.save();
  ctx.translate(x, y);

  // Sombra proyectada en píxeles: dos capas para suavizar el borde y sigue la posición del sol.
  const shDx = Math.round(shadow?.dx ?? 0);
  const shDy = Math.round(Math.min(4, shadow?.dy ?? 0));
  const shAlpha = shadow?.alpha ?? 0.34;
  ctx.fillStyle = `rgba(15, 23, 42, ${(shAlpha * 0.5).toFixed(2)})`;
  ctx.fillRect(-7 + shDx, 11 + shDy, 14, 3);
  ctx.fillStyle = `rgba(15, 23, 42, ${shAlpha.toFixed(2)})`;
  ctx.fillRect(-5 + shDx, 11 + shDy, 10, 2);

  const visual = selectAdultSpriteVisual(agent);
  const motion = getAgentFacing(agent);
  const moving = motion.moving;
  const isBack = moving && motion.dy < -0.15 && Math.abs(motion.dy) > Math.abs(motion.dx) * 1.1;
  const isSide = moving && !isBack && Math.abs(motion.dx) > Math.abs(motion.dy) * 0.85;

  let activeRect: SpriteRect;
  let flipX = false;
  let sprite: HTMLCanvasElement | null = null;
  if (visual.kind === 'variety') {
    activeRect = visual.rect;
    flipX = moving && motion.dx < -0.15;
    sprite = getCutoutSprite('villagersVariety', activeRect.sx, activeRect.sy, activeRect.sw, activeRect.sh, {
      mode: 'flood',
      tolerance: 22,
      autoCornerBg: true,
    });
  } else if (visual.kind === 'directionalVariety') {
    const s = visual.set;
    if (isBack && s.back) {
      activeRect = s.back;
    } else if (isSide && s.side) {
      activeRect = s.side;
      flipX = s.sideFacesLeft ? motion.dx > 0 : motion.dx < 0;
    } else {
      activeRect = s.front;
      flipX = moving && motion.dx < -0.15;
    }
    sprite = getCutoutSprite(visual.sheet, activeRect.sx, activeRect.sy, activeRect.sw, activeRect.sh, {
      mode: 'flood',
      tolerance: 22,
      autoCornerBg: true,
    });
  } else {
    activeRect =
      isBack && visual.set.back
        ? visual.set.back
        : isSide && visual.set.side
          ? visual.set.side
          : visual.set.front;
    flipX = isSide ? (visual.set.sideFacesLeft ? motion.dx > 0 : motion.dx < 0) : false;
    sprite = getCutoutSprite(visual.sheet, activeRect.sx, activeRect.sy, activeRect.sw, activeRect.sh, {
      mode: 'flood',
      tolerance: 26,
      autoCornerBg: true,
    });
  }

  if (sprite) {
    const bob = moving ? Math.abs(step) : 0;
    const targetH = agent.isElder ? 26 : 29;
    const targetW = Math.round((activeRect.sw / activeRect.sh) * targetH);
    const dx = Math.round(-targetW / 2);
    const dy = Math.round(11 - targetH - bob);
    drawSpriteFrame(ctx, sprite, dx, dy, targetW, targetH, flipX);

    if (agent.job === 'Comisario') {
      ctx.fillStyle = '#1e3a8a';
      ctx.fillRect(-3, dy, 6, 3);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(-1, dy + 1, 2, 2);
    } else if (agent.job === 'Banquero') {
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(-5, dy - 1, 10, 2);
      ctx.fillRect(-3, dy - 4, 6, 3);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(-3, dy - 1, 6, 1);
    } else if (visual.needsJobOverlay && agent.job === 'Alcalde') {
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(-5, dy - 1, 10, 2);
      ctx.fillRect(-3, dy - 4, 6, 3);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(-3, dy - 1, 6, 1);
    } else if (visual.needsJobOverlay && agent.job === 'Minero') {
      ctx.fillStyle = '#facc15';
      ctx.fillRect(-4, dy, 8, 3);
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(-1, dy + 1, 2, 2);
    } else if (visual.needsJobOverlay && agent.job === 'Guardián') {
      ctx.fillStyle = '#78350f';
      ctx.fillRect(-8, dy + 4, 1, 16);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(-9, dy + 1, 3, 3);
    }

    const isDockFishing =
      agent.taskType === 'fish_river' ||
      (agent.taskType === 'manage_building' && agent.job === 'Pescador');
    if (isDockFishing) {
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(8, -19, 2, 2);
    }
  } else {
    // Fallback procedural 16-bit completo
    ctx.fillStyle = outline;
    ctx.fillRect(-5, 3 + step, 5, 8);
    ctx.fillRect(0, 3 - step, 5, 8);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-4, 4 + step, 3, 4);
    ctx.fillRect(1, 4 - step, 3, 4);
    ctx.fillStyle = '#5c3317';
    ctx.fillRect(-4, 8 + step, 3, 2);
    ctx.fillRect(1, 8 - step, 3, 2);

    if (agent.sex === 'F') {
      ctx.fillStyle = outline;
      ctx.fillRect(-5, -5, 10, 7);
      ctx.fillRect(-7, 0, 14, 7);
      ctx.fillStyle = agent.shirt;
      ctx.fillRect(-4, -4, 8, 6);
      ctx.fillRect(-6, 1, 12, 5);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
      ctx.fillRect(2, -4, 2, 10);
      ctx.fillRect(-6, 4, 12, 2);
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(-2, -4, 4, 2);
      ctx.fillStyle = '#f472b6';
      ctx.fillRect(-4, 0, 8, 1);
    } else {
      ctx.fillStyle = outline;
      ctx.fillRect(-6, -5, 12, 10);
      ctx.fillStyle = agent.shirt;
      ctx.fillRect(-5, -4, 10, 8);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.24)';
      ctx.fillRect(-5, -4, 2, 7);
      ctx.fillRect(3, -4, 2, 7);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
      ctx.fillRect(-2, -4, 4, 2);
      ctx.fillStyle = '#1e1b18';
      ctx.fillRect(-5, 2, 10, 2);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(-1, 2, 2, 2);
    }

    if (agent.job === 'Herrero' || agent.job === 'Artesano') {
      ctx.fillStyle = '#451a03';
      ctx.fillRect(-3, -2, 6, 7);
      ctx.fillStyle = '#78350f';
      ctx.fillRect(-2, -1, 4, 4);
    } else if (agent.job === 'Curandero' || agent.job === 'Boticario') {
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(-3, -3, 6, 7);
      ctx.fillStyle = agent.job === 'Curandero' ? '#ef4444' : '#14b8a6';
      ctx.fillRect(-1, -1, 2, 4);
      ctx.fillRect(-2, 0, 4, 2);
    } else if (agent.job === 'Comisario' || agent.job === 'Guardián') {
      ctx.fillStyle = agent.job === 'Comisario' ? '#1e3a8a' : '#7f1d1d';
      ctx.fillRect(-6, -4, 2, 8);
      ctx.fillRect(4, -4, 2, 8);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(1, -3, 2, 2);
    } else if (agent.job === 'Constructor') {
      ctx.fillStyle = '#d97706';
      ctx.fillRect(-4, -4, 2, 6);
      ctx.fillRect(2, -4, 2, 6);
    } else if (agent.job === 'Banquero' || agent.job === 'Alcalde') {
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(-4, -4, 8, 7);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(-1, -2, 2, 3);
    } else if (agent.job === 'Agricultor') {
      ctx.fillStyle = '#1d4ed8';
      ctx.fillRect(-3, -1, 6, 5);
      ctx.fillStyle = '#3b82f6';
      ctx.fillRect(-2, -3, 1, 3);
      ctx.fillRect(1, -3, 1, 3);
    }

    ctx.fillStyle = outline;
    ctx.fillRect(-8, -4, 3, 7);
    ctx.fillRect(5, -4, 3, 7);
    ctx.fillStyle = agent.shirt;
    ctx.fillRect(-7, -3, 2, 3);
    ctx.fillRect(5, -3, 2, 3);
    ctx.fillStyle = skinBase;
    ctx.fillRect(-7, 0, 2, 2);
    ctx.fillRect(5, 0, 2, 2);

    const isDockFishing =
      agent.taskType === 'fish_river' ||
      (agent.taskType === 'manage_building' && agent.job === 'Pescador');
    if (isDockFishing) {
      ctx.fillStyle = outline;
      ctx.fillRect(5, -15, 3, 12);
      ctx.fillStyle = '#92400e';
      ctx.fillRect(6, -14, 2, 10);
      ctx.fillStyle = '#e0f2fe';
      ctx.fillRect(8, -16, 1, 6);
      ctx.fillRect(9, -18, 1, 3);
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(8, -19, 2, 2);
    } else if (agent.job === 'Comisario' || agent.job === 'Guardián') {
      ctx.fillStyle = outline;
      ctx.fillRect(-9, -11, 2, 17);
      ctx.fillStyle = '#78350f';
      ctx.fillRect(-8, -10, 1, 15);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(-9, -14, 3, 3);
    } else if (agent.job === 'Herrero' || agent.job === 'Constructor') {
      ctx.fillStyle = '#78350f';
      ctx.fillRect(6, -4, 1, 6);
      ctx.fillStyle = outline;
      ctx.fillRect(4, -7, 6, 3);
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(5, -6, 4, 2);
    } else if (agent.job === 'Carpintero' || agent.job === 'Leñador') {
      ctx.fillStyle = '#78350f';
      ctx.fillRect(6, -5, 1, 7);
      ctx.fillStyle = outline;
      ctx.fillRect(6, -6, 5, 4);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(7, -5, 3, 2);
    } else if (agent.toolsCount > 0) {
      ctx.fillStyle = outline;
      ctx.fillRect(6, -3, 3, 6);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(7, -2, 2, 4);
    }

    ctx.fillStyle = outline;
    ctx.fillRect(-5, -13, 10, 9);
    ctx.fillStyle = skinBase;
    ctx.fillRect(-4, -12, 8, 8);
    ctx.fillStyle = skinShadow;
    ctx.fillRect(-4, -6, 8, 2);
    ctx.fillRect(3, -12, 1, 7);

    if (agent.sex === 'M' && agent.id % 3 === 0) {
      ctx.fillStyle = hairTone;
      ctx.fillRect(-3, -6, 6, 2);
    }

    ctx.fillStyle = '#181412';
    ctx.fillRect(-3, -9, 2, 2);
    ctx.fillRect(1, -9, 2, 2);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-3, -9, 1, 1);
    ctx.fillRect(1, -9, 1, 1);
    if (agent.sex === 'F') {
      ctx.fillStyle = '#fda4af';
      ctx.fillRect(-4, -7, 1, 1);
      ctx.fillRect(3, -7, 1, 1);
    }

    ctx.fillStyle = outline;
    if (agent.hairStyle === 'short') {
      ctx.fillRect(-5, -15, 10, 4);
    } else if (agent.hairStyle === 'long') {
      ctx.fillRect(-6, -15, 12, 4);
      ctx.fillRect(-6, -12, 3, 8);
      ctx.fillRect(3, -12, 3, 8);
    } else if (agent.hairStyle === 'mohawk') {
      ctx.fillRect(-2, -17, 4, 5);
    } else if (agent.hairStyle === 'curly') {
      ctx.fillRect(-6, -16, 12, 5);
    } else if (agent.hairStyle === 'ponytail') {
      ctx.fillRect(-5, -15, 10, 4);
      ctx.fillRect(3, -13, 5, 6);
    }

    ctx.fillStyle = hairTone;
    if (agent.hairStyle === 'short') {
      ctx.fillRect(-4, -14, 8, 3);
    } else if (agent.hairStyle === 'long') {
      ctx.fillRect(-5, -14, 10, 3);
      ctx.fillRect(-5, -11, 2, 6);
      ctx.fillRect(3, -11, 2, 6);
    } else if (agent.hairStyle === 'mohawk') {
      ctx.fillRect(-1, -16, 2, 4);
    } else if (agent.hairStyle === 'curly') {
      ctx.fillRect(-5, -15, 10, 4);
      ctx.fillRect(-5, -12, 2, 2);
      ctx.fillRect(3, -12, 2, 2);
    } else if (agent.hairStyle === 'ponytail') {
      ctx.fillRect(-4, -14, 8, 3);
      ctx.fillRect(4, -12, 3, 4);
    }
    if (agent.hairStyle !== 'bald') {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
      ctx.fillRect(-3, -14, 4, 1);
    }

    if (agent.job === 'Minero') {
      ctx.fillStyle = outline;
      ctx.fillRect(-5, -16, 10, 4);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(-4, -15, 8, 3);
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(-1, -15, 2, 2);
    } else if (agent.job === 'Panadero') {
      ctx.fillStyle = outline;
      ctx.fillRect(-5, -16, 10, 3);
      ctx.fillRect(-4, -19, 8, 4);
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(-4, -15, 8, 2);
      ctx.fillRect(-3, -18, 6, 3);
    } else if (agent.job === 'Pescador') {
      ctx.fillStyle = outline;
      ctx.fillRect(-7, -15, 14, 3);
      ctx.fillRect(-4, -17, 8, 3);
      ctx.fillStyle = '#eab308';
      ctx.fillRect(-6, -14, 12, 2);
      ctx.fillRect(-3, -16, 6, 2);
    } else if (agent.job === 'Alcalde' || agent.job === 'Banquero') {
      ctx.fillStyle = outline;
      ctx.fillRect(-6, -15, 12, 3);
      ctx.fillRect(-4, -19, 8, 5);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(-5, -14, 10, 2);
      ctx.fillRect(-3, -18, 6, 4);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(-3, -15, 6, 1);
    } else if (agent.job === 'Erudito') {
      ctx.fillStyle = outline;
      ctx.fillRect(-6, -16, 12, 3);
      ctx.fillStyle = '#312e81';
      ctx.fillRect(-5, -15, 10, 2);
    }
  }

  if (agent.isRepresentative) {
    ctx.fillStyle = outline;
    ctx.fillRect(-4, -20, 8, 3);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(-3, -19, 6, 2);
    ctx.fillRect(-2, -21, 1, 2);
    ctx.fillRect(1, -21, 1, 2);
  }

  if (agent.pregnancy) {
    ctx.fillStyle = '#ec4899';
    ctx.fillRect(-2, -2, 4, 3);
  }

  if (agent.jailedDays > 0) {
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(-6, -12, 1, 20);
    ctx.fillRect(5, -12, 1, 20);
  }

  if (selectedId === agent.id) {
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 2;
    ctx.strokeRect(-10, -18, 20, 31);
  }

  if (agent.isSick) {
    drawPixelOutlinedRect(ctx, -4, -24, 8, 6, '#ef4444', outline);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-1, -23, 2, 4);
    ctx.fillRect(-2, -22, 4, 2);
  } else if (agent.talkingTimer > 0) {
    drawPixelOutlinedRect(ctx, -7, -25, 14, 7, '#ffffff', outline);
    ctx.fillStyle = '#181412';
    ctx.fillRect(-4, -22, 2, 2);
    ctx.fillRect(-1, -22, 2, 2);
    ctx.fillRect(2, -22, 2, 2);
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
    drawPixelOutlinedRect(ctx, -3, -23, 6, 4, emoColors[agent.emotion], outline);
  }

  if (agent.taskType === 'sleep') {
    const zFloat = Math.round(((animPhase * 1.4 + agent.id * 0.4) % 1) * 6);
    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 8px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('Z', 8, -15 - zFloat);
    ctx.font = 'bold 6px monospace';
    ctx.fillText('z', 13, -20 - zFloat);
  }

  ctx.restore();
}

/**
 * Dibuja un icono pixel-art de la cabeza del aldeano (12x12 px) en la parte inferior de casas
 * o edificios ocupados (comercios, banco, comisaría, cárcel). Cliqueable para inspeccionar.
 */
export function drawVillagerHeadBadge(
  ctx: CanvasRenderingContext2D,
  agent: Agent,
  badgeX: number,
  badgeY: number,
  isSelected: boolean
): void {
  const bx = Math.round(badgeX);
  const by = Math.round(badgeY);
  const outline = '#181412';
  const skinBase = agent.isSick ? '#cfd8cf' : agent.skin;
  const hairTone = agent.isElder ? '#e2e8f0' : agent.hairColor;

  ctx.save();
  ctx.translate(bx, by);

  ctx.fillStyle = isSelected ? '#facc15' : outline;
  ctx.fillRect(-6, -6, 12, 12);
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(-5, -5, 10, 10);

  ctx.fillStyle = agent.shirt;
  ctx.fillRect(-4, 3, 8, 2);

  ctx.fillStyle = skinBase;
  ctx.fillRect(-4, -3, 8, 6);

  ctx.fillStyle = '#181412';
  ctx.fillRect(-2, -1, 1, 2);
  ctx.fillRect(1, -1, 1, 2);

  ctx.fillStyle = hairTone;
  if (agent.hairStyle === 'long' || agent.hairStyle === 'curly') {
    ctx.fillRect(-4, -5, 8, 3);
    ctx.fillRect(-4, -2, 1, 4);
    ctx.fillRect(3, -2, 1, 4);
  } else if (agent.hairStyle === 'mohawk') {
    ctx.fillRect(-1, -6, 2, 4);
  } else if (agent.hairStyle !== 'bald') {
    ctx.fillRect(-4, -5, 8, 2);
  }

  if (agent.job === 'Minero') {
    ctx.fillStyle = '#facc15';
    ctx.fillRect(-4, -5, 8, 2);
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(-1, -5, 2, 1);
  } else if (agent.isRepresentative) {
    ctx.fillStyle = '#facc15';
    ctx.fillRect(-3, -6, 6, 1);
  }

  if (agent.jailedDays > 0) {
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(-3, -5, 1, 10);
    ctx.fillRect(2, -5, 1, 10);
  }

  ctx.restore();
}

export function drawBuildingOccupantHeads(
  ctx: CanvasRenderingContext2D,
  state: SimulationState,
  badges: BuildingOccupantBadge[] = getBuildingOccupantHeadBadges(state)
): void {
  if (badges.length === 0) return;
  const agentMap = new Map<number, Agent>();
  for (const a of state.agents) agentMap.set(a.id, a);
  const selectedAgentId =
    state.selectedEntity?.kind === 'agent' ? state.selectedEntity.id : state.selectedAgentId;

  for (const badge of badges) {
    const ag = agentMap.get(badge.agentId);
    if (!ag) continue;
    drawVillagerHeadBadge(ctx, ag, badge.x, badge.y, selectedAgentId === ag.id);
  }
}

export function drawFishingRipple(
  ctx: CanvasRenderingContext2D,
  agent: Agent,
  animPhase: number
): void {
  const isFishing =
    agent.taskType === 'fish_river' ||
    (agent.taskType === 'manage_building' && agent.job === 'Pescador');
  if (isFishing && Math.abs(agent.y - RIVER_BOTTOM_Y) < 34) {
    const splashStep = Math.floor((animPhase * 4 + agent.id) % 3);
    const rx = Math.round(agent.x + 8);
    const ry = Math.round(RIVER_BOTTOM_Y - 5);
    ctx.fillStyle = '#e0f2fe';
    ctx.fillRect(rx - 3 - splashStep, ry, 2, 1);
    ctx.fillRect(rx + 2 + splashStep, ry, 2, 1);
    ctx.fillStyle = '#7dd3fc';
    ctx.fillRect(rx - 2, ry - 1 - (splashStep % 2), 5, 1);
    ctx.fillRect(rx - 2, ry + 1 + (splashStep % 2), 5, 1);
  }
}

export function drawFamilyHighlightOverlay(
  ctx: CanvasRenderingContext2D,
  state: SimulationState
): void {
  if (state.highlightFamilyAgentId === null) return;
  const target = state.agents.find((a) => a.id === state.highlightFamilyAgentId);
  if (!target) return;

  const partner = target.partnerId !== null ? state.agents.find((a) => a.id === target.partnerId) : null;
  const house = target.houseId !== null ? state.houses.find((h) => h.id === target.houseId) : null;

  ctx.save();
  ctx.lineWidth = 2;
  ctx.setLineDash([4, 3]);

  if (partner) {
    ctx.strokeStyle = '#ec4899';
    ctx.beginPath();
    ctx.moveTo(Math.round(target.x), Math.round(target.y));
    ctx.lineTo(Math.round(partner.x), Math.round(partner.y));
    ctx.stroke();
  }
  if (house) {
    ctx.strokeStyle = '#38bdf8';
    ctx.beginPath();
    ctx.moveTo(Math.round(target.x), Math.round(target.y));
    ctx.lineTo(Math.round(house.x), Math.round(house.y));
    ctx.stroke();
  }
  ctx.restore();
}
