import test from 'node:test';
import assert from 'node:assert/strict';
import { createInitialState, renderWorld } from '../simulation/engine';
import {
  BRIDGE_HALF_WIDTH,
  RIVER_BOTTOM_Y,
  RIVER_TOP_Y,
  createAnimal,
  createBridge,
} from '../simulation/rules';
import { drawAdultVillager } from './adultVillagers';
import { drawBuildingsAndFarms } from './buildingsAndFarms';
import { drawChildVillager } from './childVillagers';
import {
  drawFires,
  drawForestAndMountains,
  drawResourceNodes,
  getSunShadowOffset,
} from './natureAndProps';
import {
  drawBiomeTerrain,
  drawBridge,
  drawRiverWater,
  drawRoads,
} from './terrainAndWater';
import { renderWorldScene } from './worldRenderer';

interface DrawOp {
  op: 'fillRect' | 'strokeRect' | 'scale' | 'translate' | 'fillText' | 'ellipse';
  fillStyle?: string | CanvasGradient | CanvasPattern;
  args: number[];
}

function createMockCanvasContext() {
  const ops: DrawOp[] = [];
  const ctx: Record<string, unknown> = {
    imageSmoothingEnabled: true,
    fillStyle: '#000000',
    strokeStyle: '#000000',
    lineWidth: 1,
    globalAlpha: 1,
    globalCompositeOperation: 'source-over',
    font: '10px sans-serif',
    textAlign: 'left',
    save() {},
    restore() {},
    beginPath() {},
    closePath() {},
    rect() {},
    clip() {},
    arc() {},
    fill() {},
    stroke() {},
    moveTo() {},
    lineTo() {},
    setLineDash() {},
    createRadialGradient() {
      return { addColorStop() {} };
    },
    translate(x: number, y: number) {
      ops.push({ op: 'translate', args: [x, y] });
    },
    scale(x: number, y: number) {
      ops.push({ op: 'scale', args: [x, y] });
    },
    fillRect(x: number, y: number, w: number, h: number) {
      ops.push({
        op: 'fillRect',
        fillStyle: ctx.fillStyle as string,
        args: [x, y, w, h],
      });
    },
    strokeRect(x: number, y: number, w: number, h: number) {
      ops.push({ op: 'strokeRect', args: [x, y, w, h] });
    },
    ellipse(x: number, y: number, rx: number, ry: number) {
      ops.push({ op: 'ellipse', args: [x, y, rx, ry] });
    },
    fillText(_text: string, x: number, y: number) {
      ops.push({ op: 'fillText', args: [x, y] });
    },
  };
  return {
    ctx: ctx as unknown as CanvasRenderingContext2D,
    ops,
  };
}

test('renderWorldScene enforces crisp pixel-art imageSmoothingEnabled = false and delegates from engine.renderWorld', () => {
  const origNow = performance.now;
  performance.now = () => 1000;
  try {
    const state = createInitialState();
    const { ctx: ctxScene, ops: opsScene } = createMockCanvasContext();
    ctxScene.imageSmoothingEnabled = true;
    renderWorldScene(ctxScene, state);
    assert.equal(ctxScene.imageSmoothingEnabled, false);
    assert.ok(opsScene.length > 50);

    const { ctx: ctxEngine, ops: opsEngine } = createMockCanvasContext();
    ctxEngine.imageSmoothingEnabled = true;
    renderWorld(ctxEngine, state);
    assert.equal(ctxEngine.imageSmoothingEnabled, false);
    assert.equal(opsEngine.length, opsScene.length);
  } finally {
    performance.now = origNow;
  }
});

test('renderWorldScene draws river water -> river fish -> bridge in strict back-to-front order so fish always swim under the bridge', () => {
  const state = createInitialState();
  if (!state.bridge) {
    state.bridge = createBridge(state, 'Tester');
  }
  const bridgeX = state.bridge.x;
  const riverMidY = Math.round((RIVER_TOP_Y + RIVER_BOTTOM_Y) / 2);

  // Coloca un pez dorado exactamente debajo del puente para verificar el orden de capas
  state.animals = state.animals.filter((a) => a.type !== 'fish');
  const fishUnderBridge = createAnimal(state, 'fish', bridgeX, riverMidY, 'goldfish');
  state.animals.push(fishUnderBridge);

  const { ctx, ops } = createMockCanvasContext();
  renderWorldScene(ctx, state);

  const riverWaterIdx = ops.findIndex(
    (entry) =>
      entry.op === 'fillRect' &&
      (entry.fillStyle === '#1d4ed8' || entry.fillStyle === '#7dd3fc') &&
      entry.args[1] === RIVER_TOP_Y
  );
  const fishTranslateIdx = ops.findIndex(
    (entry) =>
      entry.op === 'translate' &&
      entry.args[0] === bridgeX &&
      entry.args[1] === riverMidY
  );
  const bridgeDeckIdx = ops.findIndex(
    (entry) =>
      entry.op === 'fillRect' &&
      (entry.fillStyle === '#78350f' || entry.fillStyle === '#450a0a') &&
      entry.args[0] === bridgeX - BRIDGE_HALF_WIDTH &&
      entry.args[1] === RIVER_TOP_Y - 6
  );

  assert.ok(riverWaterIdx >= 0, 'Expected river water fillRect to be emitted');
  assert.ok(fishTranslateIdx > riverWaterIdx, 'Fish must be drawn after river water');
  assert.ok(bridgeDeckIdx > fishTranslateIdx, 'Bridge deck must be drawn after river fish');
});

test('drawChildVillager and drawAdultVillager are cleanly isolated', () => {
  const state = createInitialState();
  const baseAgent = state.agents[0];
  assert.ok(baseAgent);

  const childAgent = { ...baseAgent, id: 901, isChild: true, x: 300, y: 200 };
  const adultAgent = { ...baseAgent, id: 902, isChild: false, job: 'Minero' as const, x: 360, y: 200 };

  const childMock = createMockCanvasContext();
  drawChildVillager(childMock.ctx, childAgent, null, 0.5);
  assert.ok(
    childMock.ops.some((entry) => entry.op === 'scale' && entry.args[0] === 0.68 && entry.args[1] === 0.68),
    'Child villager should use isolated 0.68 sprite scale'
  );

  const adultMock = createMockCanvasContext();
  drawAdultVillager(adultMock.ctx, adultAgent, null, 0.5);
  assert.ok(
    !adultMock.ops.some((entry) => entry.op === 'scale' && entry.args[0] === 0.68),
    'Adult villager should render at full adult scale'
  );
  assert.ok(
    adultMock.ops.some((entry) => entry.op === 'fillRect' && entry.fillStyle === '#fef08a'),
    'Adult miner should draw miner helmet headlamp'
  );
});

test('scenery pixel art modules round fillRect and strokeRect coordinates to integers', () => {
  const state = createInitialState();
  // Introduce fractional positions to verify Math.round pixel snapping
  state.houses.forEach((h, idx) => {
    h.x += 0.37 + idx * 0.11;
    h.y += 0.63;
  });
  state.farms.forEach((f) => {
    f.x += 0.49;
    f.y += 0.51;
  });
  state.resources.forEach((r) => {
    r.x += 0.25;
    r.y += 0.75;
  });
  state.fires.push({ id: 999, x: 312.42, y: 214.68, intensity: 1, targetKind: 'forest', cause: 'test' });

  const { ctx, ops } = createMockCanvasContext();
  const shadow = getSunShadowOffset(state.minute, false);
  const occupied = new Set(state.agents.map((a) => a.houseId).filter((id): id is number => id !== null));

  drawBiomeTerrain(ctx, state.biome, state.season);
  drawRoads(ctx, state.roads);
  drawRiverWater(ctx, state.minute, state.season, 1.37);
  drawBridge(ctx, state.bridge, false);
  drawBuildingsAndFarms(ctx, state, false, occupied, shadow, 1.37, null);
  drawForestAndMountains(ctx, state.season, 1.37, shadow);
  drawResourceNodes(ctx, state.resources, 1.37);
  drawFires(ctx, state.fires, state.minute);

  const rectOps = ops.filter((o) => o.op === 'fillRect' || o.op === 'strokeRect');
  assert.ok(rectOps.length > 100, 'Expected substantial scenery draw ops');
  const nonIntegerRects = rectOps.filter((o) => o.args.some((v) => !Number.isInteger(v)));
  assert.equal(
    nonIntegerRects.length,
    0,
    `Expected all scenery fillRect/strokeRect coords & sizes to be integers, found: ${JSON.stringify(nonIntegerRects.slice(0, 3))}`
  );
});

test('16-bit sprite modules (adultVillagers, childVillagers, wildlife, occupant heads) snap all rects to integer pixel grid without gradients', async () => {
  const { drawBuildingOccupantHeads, drawFishingRipple } = await import('./adultVillagers');
  const { drawWildlifeAnimals } = await import('./wildlife');
  const { createHouseNearCenter, createSpecialBuilding } = await import('../simulation/rules');

  const state = createInitialState();
  const house = createHouseNearCenter(state, 'Tester', 'south', 'small', 600, 380);
  const bank = createSpecialBuilding(state, 'bank', 'Banquero', 720, 380);
  const dock = createSpecialBuilding(state, 'dock', 'Pescador', 640, 194);
  assert.ok(bank && dock);

  state.agents[0].x += 0.33;
  state.agents[0].y += 0.67;
  state.agents[0].walkFrame = 1.25;
  state.agents[1].isChild = true;
  state.agents[1].x += 0.41;
  state.agents[1].y += 0.59;
  state.agents[1].walkFrame = 2.1;

  state.agents[2].houseId = house.id;
  state.agents[2].taskType = 'sleep';
  state.agents[2].x = house.x;
  state.agents[2].y = house.y + 12;

  state.agents[3].job = 'Pescador';
  state.agents[3].taskType = 'fish_river';
  state.agents[3].x = dock.x + 14;
  state.agents[3].y = dock.y - 10;

  state.animals.forEach((an, idx) => {
    an.x += 0.27;
    an.y += 0.73;
    an.walkFrame = idx * 0.7;
  });

  const { ctx, ops } = createMockCanvasContext();
  drawAdultVillager(ctx, state.agents[0], state.agents[0].id, 1.2);
  drawAdultVillager(ctx, state.agents[3], null, 1.2);
  drawFishingRipple(ctx, state.agents[3], 1.2);
  drawChildVillager(ctx, state.agents[1], state.agents[1].id, 1.2);
  drawWildlifeAnimals(ctx, state.animals, state.selectedEntity, 1.2);
  drawBuildingOccupantHeads(ctx, state);

  const rectOps = ops.filter((o) => o.op === 'fillRect' || o.op === 'strokeRect');
  assert.ok(rectOps.length > 80);
  const nonIntegerRects = rectOps.filter((o) => o.args.some((v) => !Number.isInteger(v)));
  assert.equal(
    nonIntegerRects.length,
    0,
    `Expected all character/wildlife/badge fillRect/strokeRect coords to be integers, found: ${JSON.stringify(nonIntegerRects.slice(0, 3))}`
  );
  assert.equal(
    ops.filter((o) => o.op === 'ellipse').length,
    0,
    '16-bit fishing ripple and sprites should use crisp pixel rects rather than smooth ellipses'
  );
});

test('spriteLoader gracefully falls back to null in Node without Image/DOM and connected roads snap to integer grid', async () => {
  const { getCutoutSprite, getSpriteSheetCanvas, resetSpriteLoaderCachesForTest } = await import('./spriteLoader');
  const { ROAD_GRID_SIZE } = await import('../simulation/rules');

  resetSpriteLoaderCachesForTest();
  assert.equal(getSpriteSheetCanvas('terrain'), null);
  assert.equal(getCutoutSprite('buildings', 20, 8, 83, 109), null);
  assert.equal(getCutoutSprite('adults', 37, 17, 61, 105), null);
  assert.equal(getCutoutSprite('children', 71, 56, 89, 170), null);

  const { ctx, ops } = createMockCanvasContext();
  drawRoads(ctx, [
    { id: 1, x: 400.2, y: 300.4, roadType: 'dirt', lit: true, hasLamp: true, durability: 100 },
    { id: 2, x: 400.2 + ROAD_GRID_SIZE, y: 300.4, roadType: 'dirt', lit: false, hasLamp: false, durability: 100 },
    { id: 3, x: 400.2, y: 300.4 + ROAD_GRID_SIZE, roadType: 'stone', lit: false, hasLamp: false, durability: 100 },
    { id: 4, x: 400.2 + ROAD_GRID_SIZE, y: 300.4 + ROAD_GRID_SIZE, roadType: 'reinforced', lit: true, hasLamp: true, durability: 100 },
  ]);

  const rectOps = ops.filter((o) => o.op === 'fillRect' || o.op === 'strokeRect');
  assert.ok(rectOps.length > 10);
  const nonIntegerRects = rectOps.filter((o) => o.args.some((v) => !Number.isInteger(v)));
  assert.equal(nonIntegerRects.length, 0);
});

test('villager variety selectors assign deterministic skin-tone-matched visuals across adults, elders, and isolated children', async () => {
  const { classifySkinToneBand, selectAdultSpriteVisual } = await import('./adultVillagers');
  const { selectChildSpriteVisual } = await import('./childVillagers');

  assert.equal(classifySkinToneBand('#fde2c4'), 'light');
  assert.equal(classifySkinToneBand('#f5cba7'), 'light');
  assert.equal(classifySkinToneBand('#e0ac69'), 'medium');
  assert.equal(classifySkinToneBand('#c68642'), 'medium');
  assert.equal(classifySkinToneBand('#9f6334'), 'dark');
  assert.equal(classifySkinToneBand('#784421'), 'dark');

  const state = createInitialState();
  const base = state.agents[0];
  assert.ok(base);

  const skins = ['#fde2c4', '#e0ac69', '#784421'] as const;

  // Hombres y mujeres adultos producen múltiples variantes determinísticas y emparejadas por tono de piel
  const menSignatures = new Set<string>();
  const womenSignatures = new Set<string>();
  const elderSignatures = new Set<string>();
  const childSignatures = new Set<string>();

  for (let i = 0; i < 18; i++) {
    const skin = skins[i % skins.length];
    const man = { ...base, id: 500 + i, sex: 'M' as const, isChild: false, isElder: false, job: 'Recolector' as const, skin };
    const manPick1 = selectAdultSpriteVisual(man);
    const manPick2 = selectAdultSpriteVisual(man);
    assert.deepEqual(manPick1, manPick2, 'Adult male sprite selection must be deterministic');
    menSignatures.add(JSON.stringify(manPick1));
    if (skin === '#784421') {
      assert.equal(manPick1.kind, 'directionalVariety');
      assert.equal(manPick1.sheet, 'menVariety');
      assert.equal(manPick1.set.skinBand, 'dark');
    }

    const woman = { ...base, id: 600 + i, sex: 'F' as const, isChild: false, isElder: false, job: 'Recolector' as const, skin };
    const womanPick1 = selectAdultSpriteVisual(woman);
    const womanPick2 = selectAdultSpriteVisual(woman);
    assert.deepEqual(womanPick1, womanPick2, 'Adult female sprite selection must be deterministic');
    womenSignatures.add(JSON.stringify(womanPick1));
    if (skin === '#784421') {
      assert.equal(womanPick1.kind, 'directionalVariety');
      assert.equal(womanPick1.sheet, 'womenVariety');
      assert.equal(womanPick1.set.skinBand, 'dark');
    }

    const elder = {
      ...base,
      id: 700 + i,
      sex: (i % 2 === 0 ? 'M' : 'F') as 'M' | 'F',
      isChild: false,
      isElder: true,
      skin,
    };
    const elderPick = selectAdultSpriteVisual(elder);
    assert.deepEqual(elderPick, selectAdultSpriteVisual(elder));
    elderSignatures.add(JSON.stringify(elderPick));

    const child = {
      ...base,
      id: 800 + i,
      sex: (i % 2 === 0 ? 'M' : 'F') as 'M' | 'F',
      isChild: true,
      isElder: false,
      skin,
    };
    const childPick1 = selectChildSpriteVisual(child);
    const childPick2 = selectChildSpriteVisual(child);
    assert.deepEqual(childPick1, childPick2, 'Child sprite selection must be deterministic');
    childSignatures.add(JSON.stringify(childPick1));
    if (skin === '#784421') {
      assert.equal(childPick1.kind, 'childrenVariety');
      assert.equal(childPick1.set.skinBand, 'dark');
    }
  }

  assert.ok(menSignatures.size >= 6, `Expected >= 6 distinct male visuals, got ${menSignatures.size}`);
  assert.ok(womenSignatures.size >= 6, `Expected >= 6 distinct female visuals, got ${womenSignatures.size}`);
  assert.ok(elderSignatures.size >= 6, `Expected >= 6 distinct elder visuals, got ${elderSignatures.size}`);
  assert.ok(childSignatures.size >= 6, `Expected >= 6 distinct child visuals, got ${childSignatures.size}`);
});

test('renderWorldScene renders Level 5 University, graveyard burials, and night/storm ghost with crisp integer coords', async () => {
  const { createSpecialBuilding, ensureGraveyardZone, handleAgentDeath } = await import('../simulation/rules');
  const { shouldShowGraveyardGhost } = await import('./graveyard');

  const state = createInitialState();
  state.era = 'civilization';
  state.knowledge = 500;
  state.minute = 1320; // Noche
  const uni = createSpecialBuilding(state, 'university', state.agents[0].name, 620, 620)!;
  assert.ok(uni);

  const gy = ensureGraveyardZone(state);
  handleAgentDeath(state, state.agents[0], 'Vejez natural');
  assert.ok(gy.graves.length >= 1);
  assert.equal(shouldShowGraveyardGhost(state, true), true);

  const { ctx, ops } = createMockCanvasContext();
  renderWorldScene(ctx, state);
  assert.ok(ops.length > 100);
  const nonIntegerRects = ops
    .filter((o) => o.op === 'fillRect' || o.op === 'strokeRect')
    .filter((o) => o.args.some((v) => !Number.isInteger(v)));
  assert.equal(nonIntegerRects.length, 0);
});

