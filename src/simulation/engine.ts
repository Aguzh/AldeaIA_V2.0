import {
  addLog,
  addRoadTile,
  advanceDayAging,
  advanceJobMastery,
  AGE_PARTNER_MIN_YEARS,
  applyQwenActions,
  assignBalancedJob,
  assignQwenAppearanceSetup,
  BRIDGE_HALF_WIDTH,
  buildQwenVillageTelemetry,
  canAgentRest,
  canAgentsReproduce,
  cancelActiveConstruction,
  canGatherOrTradeMineral,
  canGatherOrTradeWood,
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  clamp,
  completeActiveConstruction,
  computeAgentHappiness,
  computeAgentImportance,
  computeEra,
  computeSeason,
  computeUnlockedSkills,
  consumeConstructionResources,
  contractDiseaseForAgent,
  craftToolsForAgent,
  createAnimal,
  createDefaultLaws,
  createVillagePetition,
  CURRENT_SCHEMA_VERSION,
  DAY_GAME_MINUTES,
  DAY_START_MINUTE,
  decideVillagerMajorAction,
  defendAgainstWildAnimal,
  depositMaterialsToBuilding,
  depositResourcesToHouse,
  deriveAgentEmotion,
  electRepresentative,
  enforceLawViolation,
  ensureGraveyardZone,
  ensureQwenControlledRepresentative,
  ERA_METADATA,
  extinguishFire,
  findNearestClearGroundSpot,
  findNearestClearResourceSpot,
  findNextUsefulRoadSegment,
  FISH_VARIANTS,
  FOREST_MAX_X,
  generateEmergentDialogue,
  getAgentSurplusConstructionMaterials,
  getCompetingBuildingCount,
  getConciseTaskLabel,
  getEmotionWorkMultiplier,
  getFarmObstacleBounds,
  getHouseObstacleBounds,
  getInsideBuildingAgentIds,
  getOperationalDepots,
  getRoadTileCost,
  getSpecialBuildingObstacleBounds,
  grantBankLoan,
  handleAgentDeath,
  interpretQwenDirective,
  isBridgePassable,
  isBuildingOperational,
  isLawActive,
  isNearRoad,
  isNightMinute,
  isPointBlockedForAnimal,
  isPointInGraveyard,
  isPointInRiverWater,
  mintBackedCoins,
  MOUNTAIN_MIN_X,
  NIGHT_GAME_MINUTES,
  NIGHT_START_MINUTE,
  NORTH_CENTER_Y,
  NORTH_LAND_MAX_Y,
  NORTH_LAND_MIN_Y,
  PETITION_INTERVAL_SECONDS,
  pickBestPartnerForAgent,
  pickQwenBabyName,
  planBestConstructionProject,
  PREGNANCY_DAYS,
  PRODUCTION_INPUT_COSTS,
  pushSoundCue,
  queryVillageData,
  recalculateEconomyReserve,
  rebalanceFamilyHousing,
  recordDailySnapshot,
  recordResourceOperation,
  repairDamagedStructures,
  resolveAnimalObstacleStep,
  resolvePetitionWithQwen,
  RIVER_BOTTOM_Y,
  RIVER_FISH_RESTOCK_DAYS,
  RIVER_TOP_Y,
  runQwenRepresentativeAutonomousTurn,
  SAFE_LAND_MIN_Y,
  sanitizeQwenActions,
  sanitizeQwenReply,
  shouldBuildHouse,
  SOUTH_CENTER_Y,
  spawnFire,
  SPEED_TIMINGS,
  startConstructionProject,
  switchPartnerForAgent,
  syncAgentSkills,
  syncSpecialBuildingStaff,
  tameWildAnimal,
  transferMaterialsToConstructor,
  triggerLightningStorm,
  withdrawResourceFromHouse,
  WOOD_GRADE_CONFIG,
  WORLD_CENTER_X,
} from './rules';
import type {
  Agent,
  FarmPlot,
  QwenAction,
  ResourceCostMap,
  ResourceInventory,
  ResourceNode,
  SimulationState,
  TaskType,
} from '../types/simulation';
import {
  assignInitialTraits,
  ensureCivilizationDefaults,
  getTraitLearningMultiplier,
  getTraitWorkMultiplier,
  trackDivineIntervention,
  trackNaturalProgress,
} from './civilizationSystems';
import {
  DEFAULT_LOCAL_MODEL,
  createDefaultAIConfig,
  ensureAIConfig,
  isExternalAIActive,
  parseStructuredAIJson,
  queryAIProvider,
} from './aiProviders';
import {
  ensureAllExpansionDefaults,
  onAgentDeathExpansionHook,
  onNewbornExpansionHook,
  runDailyCivilizationPipeline,
  updateEnginePerfMetrics,
} from './civilizationPipeline';
import { emitSimEvent } from './eventBus';

import { renderWorldScene, type CameraView } from '../render/worldRenderer';

export type { CameraView };

export function pushFloatingEffect(
  state: SimulationState,
  x: number,
  y: number,
  text: string,
  color = '#f8fafc',
  durationSec = 2.2
): void {
  if (!Array.isArray(state.floatingEffects)) state.floatingEffects = [];
  state.floatingEffects.push({
    id: state.nextId++,
    x: x + (Math.random() - 0.5) * 10,
    y: y - 12,
    text,
    color,
    ttl: durationSec,
    maxTtl: durationSec,
  });
  if (state.floatingEffects.length > 24) {
    state.floatingEffects = state.floatingEffects.slice(-24);
  }
}


const HAIR_STYLES: Agent['hairStyle'][] = ['short', 'long', 'mohawk', 'curly', 'ponytail', 'bald'];
const HAIR_COLORS = ['#1e1b18', '#5c3a21', '#d4a359', '#9e3b24', '#cbd5e1', '#3b82f6'];
const SKIN_TONES = ['#fde2c4', '#f5cba7', '#e0ac69', '#c68642', '#9f6334', '#784421'];
const SHIRT_COLORS = ['#3b82f6', '#ef4444', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899', '#06b6d4'];

const MALE_NAMES = ['Mateo', 'Lucas', 'Thiago', 'Bruno', 'Gael', 'Dante', 'Leo', 'Simón', 'Ian', 'Hugo'];
const FEMALE_NAMES = ['Luna', 'Sofía', 'Alma', 'Mía', 'Vera', 'Nina', 'Clara', 'Zoe', 'Elena', 'Sara'];

let ollamaDecisionInFlight = false;

// Rastrea el progreso real de desplazamiento de cada aldeano para detectar atascos sin expulsar a quienes esperan o trabajan dentro de edificios.
const agentLastPositions = new Map<
  number,
  { anchorX: number; anchorY: number; windowTicks: number; stuckTicks: number }
>();
// Evita bucles infinitos de atención médica repetida tick tras tick sobre el mismo paciente.
const agentHealCooldownUntil = new Map<number, number>();

export function createAgent(
  id: number,
  name: string,
  sex: 'M' | 'F',
  x: number,
  y: number,
  parents: string | null = null,
  ageYears = 20
): Agent {
  const isChild = ageYears <= 5;
  const isElder = ageYears >= 60;
  const education = isChild ? 4 : isElder ? 52 : 10;
  const carpentryKnowledge = isChild ? 0 : isElder ? 25 : 8;
  const constructionKnowledge = isChild ? 0 : isElder ? 25 : 12;

  return {
    id,
    name,
    sex,
    x,
    y: y < RIVER_TOP_Y ? clamp(y, NORTH_LAND_MIN_Y, NORTH_LAND_MAX_Y) : Math.max(SAFE_LAND_MIN_Y, y),
    ageYears,
    generation: 1,
    traits: assignInitialTraits(id),
    memories: [],
    isRetired: ageYears >= 65,
    aptitudeBonus: {},
    isChild,
    isElder,
    hunger: 15,
    energy: 92,
    health: 96,
    isSick: false,
    illnessName: null,
    illness: null,
    happiness: 72,
    education,
    carpentryKnowledge,
    constructionKnowledge,
    jobMastery: {},
    skills: computeUnlockedSkills(education).map((s) => s.id),
    mentorId: null,
    loanDebt: 0,
    jailedDays: 0,
    isRepresentative: false,
    isSterile: false,
    wantsChildren: Math.random() < 0.78,
    pregnancy: null,
    coins: 12,
    inv: {
      food: 2,
      wood: 1,
      pineWood: 0,
      mapleWood: 0,
      oakWood: 0,
      stone: 0,
      copper: 0,
      iron: 0,
      gold: 0,
      silver: 0,
    },
    milkCount: 0,
    breadCount: 0,
    toolsCount: 0,
    medicineCount: 0,
    job: ageYears < 10 ? 'Aprendiz' : 'Recolector',
    houseId: null,
    assignedBuildingId: null,
    mountedHorseId: null,
    skin: SKIN_TONES[Math.floor(Math.random() * SKIN_TONES.length)],
    shirt: SHIRT_COLORS[Math.floor(Math.random() * SHIRT_COLORS.length)],
    hairStyle:
      sex === 'F'
        ? (['long', 'ponytail', 'curly'] as const)[id % 3]
        : HAIR_STYLES[Math.floor(Math.random() * HAIR_STYLES.length)],
    hairColor: HAIR_COLORS[Math.floor(Math.random() * HAIR_COLORS.length)],
    partnerId: null,
    exPartnerIds: [],
    parents,
    childrenCount: 0,
    emotion: 'happy',
    talkingTimer: 0,
    lastDialogue: null,
    lastQwenDecision: null,
    qwenPlan: 'Iniciar labores en la aldea',
    taskType: 'idle',
    taskTimer: 0,
    taskTargetId: null,
    activity: 'Vigilando aldea',
    thought: 'Listo para trabajar y hacer evolucionar nuestra aldea.',
    importance: 15,
    walkFrame: 0,
    reproductionCooldown: 0,
    moodModifier: 0,
    activeConstruction: null,
    birthDay: 1,
    expectedLifespan: 74 + ((id * 13 + (sex === 'F' ? 3 : 0)) % 13),
    jobsHeld: [ageYears < 10 ? 'Aprendiz' : 'Recolector'],
    discoveriesAuthored: [],
    knownDiscoveries: [],
  };
}

export function spawnSettlers(state: SimulationState, count: number, preferredName?: string): number {
  const safeCount = Number.isFinite(count) ? clamp(Math.round(count), 0, 12) : 0;
  let spawned = 0;
  const cleanName = typeof preferredName === 'string' ? preferredName.trim().slice(0, 24) : '';
  for (let i = 0; i < safeCount; i++) {
    const id = state.nextId++;
    const sex: 'M' | 'F' = id % 2 === 0 ? 'M' : 'F';
    const pool = sex === 'M' ? MALE_NAMES : FEMALE_NAMES;
    const name = i === 0 && cleanName ? cleanName : `${pool[id % pool.length]} ${String.fromCharCode(65 + (id % 26))}.`;
    const settler = createAgent(
      id,
      name,
      sex,
      WORLD_CENTER_X + (Math.random() - 0.5) * 440,
      SOUTH_CENTER_Y + (Math.random() - 0.5) * 320,
      'Colono recién llegado',
      19 + (id % 8)
    );
    settler.coins = mintBackedCoins(state, 12);
    decideVillagerMajorAction(state, settler, 'adult_job');
    assignQwenAppearanceSetup(state, settler, { reason: 'llegada de colono' });
    const openHouse =
      state.houses.find(
        (h) =>
          (isBridgePassable(state) || (h.y < RIVER_TOP_Y) === (settler.y < RIVER_TOP_Y)) &&
          state.agents.filter((a) => a.houseId === h.id).length < h.capacity
      ) ??
      state.houses.find(
        (h) => state.agents.filter((a) => a.houseId === h.id).length < h.capacity
      );
    if (openHouse) settler.houseId = openHouse.id;
    state.agents.push(settler);
    spawned++;
  }
  rebalanceFamilyHousing(state);
  syncSpecialBuildingStaff(state);
  recalculateEconomyReserve(state);
  electRepresentative(state);
  return spawned;
}

export function spawnResource(
  state: SimulationState,
  type: ResourceNode['type'],
  x: number,
  y: number,
  bypassPause = false
): boolean {
  if (state.resourcesPaused && !bypassPause) return false;
  const clampedX = clamp(x, 60, CANVAS_WIDTH - 60);
  let clampedY = clamp(y, NORTH_LAND_MIN_Y + 12, CANVAS_HEIGHT - 60);
  if (isPointInRiverWater(clampedX, clampedY, null)) {
    clampedY = clampedY < (RIVER_TOP_Y + RIVER_BOTTOM_Y) / 2 ? NORTH_LAND_MAX_Y - 24 : SAFE_LAND_MIN_Y + 28;
  }
  const clearSpot = findNearestClearResourceSpot(state, type, clampedX, clampedY, 20, true);
  const maxAmt = 8;
  state.resources.push({
    id: state.nextId++,
    type,
    x: clearSpot.x,
    y: clearSpot.y,
    amount: maxAmt,
    maxAmount: maxAmt,
    depleted: false,
    restTimer: 0,
  });
  return true;
}

function pickBiasedResourceX(type: ResourceNode['type']): number {
  if (
    type === 'wood' ||
    type === 'pine_wood' ||
    type === 'maple_wood' ||
    type === 'oak_wood' ||
    type === 'food'
  ) {
    return 60 + Math.random() * (FOREST_MAX_X - 96);
  }
  if (type === 'stone' || type === 'copper' || type === 'iron' || type === 'silver' || type === 'gold') {
    return MOUNTAIN_MIN_X + 40 + Math.random() * (CANVAS_WIDTH - MOUNTAIN_MIN_X - 100);
  }
  return FOREST_MAX_X + 72 + Math.random() * (MOUNTAIN_MIN_X - FOREST_MAX_X - 144);
}

export function createInitialState(): SimulationState {
  agentLastPositions.clear();
  agentHealCooldownUntil.clear();
  const state: SimulationState = {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    pendingSounds: [],
    day: 1,
    minute: 420,
    speed: 1,
    resourcesPaused: false,
    season: computeSeason(1),
    layoutMode: 'auto',
    biome: 'grassland',
    weather: 'sunny',
    tool: 'inspect',
    selectedRoadType: 'dirt',
    selectedRoadLamp: false,
    roadMaintenanceLastDay: 1,
    roadUnpaidMaintenanceDays: 0,
    selectedAgentId: null,
    selectedEntity: null,
    highlightFamilyAgentId: null,
    knowledge: 10,
    era: 'primitive',
    nextId: 100,
    agents: [],
    houses: [],
    specialBuildings: [],
    plaza: null,
    bridge: null,
    farms: [],
    roads: [],
    graveyard: {
      x: 1970,
      y: 1104,
      width: 240,
      height: 184,
      graves: [],
    },
    pendingBabyNames: [],
    resources: [],
    animals: [],
    rainDrops: [],
    history: [],
    riverFishStock: 18,
    riverFishMaxStock: 18,
    riverFishRestTimer: 0,
    laws: createDefaultLaws(),
    fires: [],
    loans: [],
    representativeAgentId: null,
    representativeLastActedMinute: 0,
    representativeGoal: 'Garantizar viviendas, alimento y progreso continuo',
    petitionTimerSec: PETITION_INTERVAL_SECONDS,
    pendingPetition: null,
    qwenAutoRespondPetitions: false,
    autoPausedByPetition: false,
    previousSpeedBeforePetition: 1,
    lightningFlashTimer: 0,
    lastCouncilDay: 0,
    economyReserve: {
      goldReserve: 4,
      silverReserve: 2,
      backedCoinsCapacity: 120,
      mintedCoins: 120,
      bankLoanPool: 40,
      taxRatePct: 5,
      lastTaxCollectedDay: 1,
    },
    policies: {
      buildPriority: true,
      workFocus: true,
      evolutionFocus: true,
      economyFocus: false,
      farmingFocus: false,
      reproductionRestraint: false,
      healthPriority: false,
      allowPartnerSwitch: true,
      moodDirective: 'neutral',
    },
    ollama: {
      enabled: false,
      url: 'http://localhost:11434/api/generate',
      model: DEFAULT_LOCAL_MODEL,
    },
    aiConfig: createDefaultAIConfig(),
    interventionMode: 'intervention',
    logs: [],
    resourceLedger: [],
    floatingEffects: [],
    qwenMessages: [
      {
        id: 1,
        role: 'qwen',
        source: 'local',
        text: 'Comenzamos desde cero con 5 mujeres y 5 hombres, sin casas ni obras construidas. Sin vivienda no pueden descansar. Todos los recursos son finitos y requieren reposo para renovarse.',
      },
    ],
  };

  for (let i = 0; i < 5; i++) {
    state.agents.push(
      createAgent(
        i + 1,
        MALE_NAMES[i],
        'M',
        WORLD_CENTER_X - 380 + Math.random() * 760,
        SAFE_LAND_MIN_Y + 180 + Math.random() * 400,
        null,
        20 + (i % 6)
      )
    );
  }
  for (let i = 0; i < 5; i++) {
    state.agents.push(
      createAgent(
        i + 6,
        FEMALE_NAMES[i],
        'F',
        WORLD_CENTER_X - 380 + Math.random() * 760,
        SAFE_LAND_MIN_Y + 180 + Math.random() * 400,
        null,
        20 + ((i + 2) % 6)
      )
    );
  }

  for (const agent of state.agents) {
    agent.job = assignBalancedJob(agent, state.agents, state.houses, state.policies, state.specialBuildings);
    agent.jobsHeld = [agent.job];
    assignQwenAppearanceSetup(state, agent, { reason: 'vestimenta y estilo inicial' });
    agent.qwenPlan = `Juntar recursos como ${agent.job} para levantar las primeras casas`;
    agent.lastQwenDecision = `Qwen 2.5 asignó misión inicial ${agent.job} y definió su estilo visual.`;
  }

  const forestTypes: ResourceNode['type'][] = ['wood', 'wood', 'pine_wood', 'maple_wood', 'oak_wood', 'food', 'food'];
  for (let i = 0; i < 36; i++) {
    const t = forestTypes[i % forestTypes.length];
    const inNorth = i % 4 === 0;
    spawnResource(
      state,
      t,
      64 + Math.random() * (FOREST_MAX_X - 100),
      inNorth
        ? NORTH_LAND_MIN_Y + 52 + Math.random() * (NORTH_LAND_MAX_Y - NORTH_LAND_MIN_Y - 104)
        : SAFE_LAND_MIN_Y + 48 + Math.random() * (CANVAS_HEIGHT - SAFE_LAND_MIN_Y - 144),
      true
    );
  }

  const mountainTypes: ResourceNode['type'][] = ['stone', 'copper', 'iron', 'copper', 'silver', 'gold'];
  for (let i = 0; i < 34; i++) {
    const t = mountainTypes[i % mountainTypes.length];
    const inNorth = i % 4 === 0;
    spawnResource(
      state,
      t,
      MOUNTAIN_MIN_X + 40 + Math.random() * (CANVAS_WIDTH - MOUNTAIN_MIN_X - 100),
      inNorth
        ? NORTH_LAND_MIN_Y + 52 + Math.random() * (NORTH_LAND_MAX_Y - NORTH_LAND_MIN_Y - 104)
        : SAFE_LAND_MIN_Y + 48 + Math.random() * (CANVAS_HEIGHT - SAFE_LAND_MIN_Y - 144),
      true
    );
  }

  // Monedas perdidas puntuales en el valle (maderas/comida SOLO en bosque y minerales SOLO en montañas)
  for (let i = 0; i < 4; i++) {
    const inNorth = i === 0;
    spawnResource(
      state,
      'coins',
      FOREST_MAX_X + 110 + Math.random() * (MOUNTAIN_MIN_X - FOREST_MAX_X - 220),
      inNorth
        ? NORTH_LAND_MIN_Y + 64 + Math.random() * (NORTH_LAND_MAX_Y - NORTH_LAND_MIN_Y - 128)
        : SAFE_LAND_MIN_Y + 52 + Math.random() * (CANVAS_HEIGHT - SAFE_LAND_MIN_Y - 156),
      true
    );
  }

  recalculateEconomyReserve(state);
  electRepresentative(state);
  ensureQwenControlledRepresentative(state);
  runQwenRepresentativeAutonomousTurn(state);

  for (let i = 0; i < 14; i++) {
    createAnimal(
      state,
      'fish',
      160 + i * 185,
      RIVER_TOP_Y + 24 + (i % 3) * 32,
      FISH_VARIANTS[i % FISH_VARIANTS.length]
    );
  }
  createAnimal(state, 'cat', WORLD_CENTER_X - 150, SOUTH_CENTER_Y - 30);
  createAnimal(state, 'cat', WORLD_CENTER_X + 180, SOUTH_CENTER_Y - 140);
  createAnimal(state, 'dog', WORLD_CENTER_X + 150, SOUTH_CENTER_Y + 30);
  createAnimal(state, 'dog', WORLD_CENTER_X - 210, SOUTH_CENTER_Y + 110);
  createAnimal(state, 'chicken', 840, SOUTH_CENTER_Y - 80);
  createAnimal(state, 'chicken', 900, SOUTH_CENTER_Y - 20);
  createAnimal(state, 'chicken', 1180, SOUTH_CENTER_Y - 110);
  createAnimal(state, 'cow', 980, SOUTH_CENTER_Y + 100);
  createAnimal(state, 'cow', 1110, SOUTH_CENTER_Y + 160);
  createAnimal(state, 'cow', 1260, SOUTH_CENTER_Y + 140);
  createAnimal(state, 'horse', 1920, NORTH_CENTER_Y);
  createAnimal(state, 'horse', 2020, SOUTH_CENTER_Y + 20);
  createAnimal(state, 'horse', 920, SOUTH_CENTER_Y + 190);
  createAnimal(state, 'sheep', 1960, SOUTH_CENTER_Y - 120);
  createAnimal(state, 'sheep', 1840, SOUTH_CENTER_Y + 90);
  createAnimal(state, 'sheep', 1040, NORTH_CENTER_Y + 60);
  createAnimal(state, 'wildcat', 280, 360);
  createAnimal(state, 'wildcat', 310, 1480);
  createAnimal(state, 'wildcat', 420, 1280);
  createAnimal(state, 'bear', 2540, 380);
  createAnimal(state, 'bear', 2580, 1460);
  createAnimal(state, 'bird', 420, 380);
  createAnimal(state, 'bird', 1160, 520);
  createAnimal(state, 'bird', 1600, 1680);
  createAnimal(state, 'bird', 2040, 860);
  createAnimal(state, 'bird', 620, 1240);
  createAnimal(state, 'bird', 1340, 1380);
  createAnimal(state, 'bird', 1760, 420);
  createAnimal(state, 'bird', 520, 1620);
  createAnimal(state, 'bird', 2220, 620);
  createAnimal(state, 'bird', 880, 320);

  for (let i = 0; i < 120; i++) {
    state.rainDrops.push({
      x: Math.random() * CANVAS_WIDTH,
      y: Math.random() * CANVAS_HEIGHT,
      s: 4 + Math.random() * 4,
    });
  }

  ensureCivilizationDefaults(state);
  ensureAllExpansionDefaults(state);
  recordDailySnapshot(state);
  addLog(
    state,
    'Aldea IA inicia con 5 mujeres y 5 hombres, recursos finitos renovables tras reposo y calendario de 120 días/año.',
    'emerald'
  );
  return state;
}

function setAgentTask(agent: Agent, taskType: TaskType, duration: number, targetId: number | null = null): void {
  agent.taskType = taskType;
  agent.taskTimer = duration;
  agent.taskTargetId = targetId;
  agent.taskCommitTicks = 0;
  agent.activity = getConciseTaskLabel(taskType);
}

function isSameBankOrBridge(state: Pick<SimulationState, 'bridge'>, agent: Pick<Agent, 'y'>, targetY: number): boolean {
  if (isBridgePassable(state)) return true;
  return (agent.y < RIVER_TOP_Y) === (targetY < RIVER_TOP_Y);
}

// Una parcela es alcanzable si está en la misma orilla del río que el aldeano, o si hay puente.
function isFarmReachable(state: SimulationState, agent: Agent, farm: FarmPlot): boolean {
  return isSameBankOrBridge(state, agent, farm.y);
}

function findReachableRepairTarget(
  state: SimulationState,
  agent: Pick<Agent, 'x' | 'y'>
): { x: number; y: number } | null {
  const special = state.specialBuildings.find(
    (b) => (b.durability < 72 || b.maintenanceStatus !== 'ok') && isSameBankOrBridge(state, agent, b.y)
  );
  if (special) return { x: special.x, y: special.y };
  const house = state.houses.find(
    (h) => (h.durability < 72 || h.maintenanceStatus !== 'ok') && isSameBankOrBridge(state, agent, h.y)
  );
  if (house) return { x: house.x, y: house.y };
  if (
    state.plaza &&
    ((state.plaza.durability ?? 100) < 72 || state.plaza.maintenanceStatus !== 'ok') &&
    isSameBankOrBridge(state, agent, state.plaza.y)
  ) {
    return { x: state.plaza.x, y: state.plaza.y };
  }
  if (
    state.bridge &&
    (state.bridge.durability < 72 || state.bridge.maintenanceStatus !== 'ok')
  ) {
    return {
      x: state.bridge.x,
      y: agent.y < RIVER_TOP_Y ? RIVER_TOP_Y - 20 : RIVER_BOTTOM_Y + 20,
    };
  }
  return null;
}

function findReachableTradeShop(state: SimulationState, agent: Agent) {
  const assigned =
    agent.assignedBuildingId !== null
      ? state.specialBuildings.find(
          (b) => b.id === agent.assignedBuildingId && b.isOperational && isSameBankOrBridge(state, agent, b.y)
        )
      : null;
  if (assigned) return assigned;

  const operationalOnBank = (type: SimulationState['specialBuildings'][number]['type']) =>
    state.specialBuildings.find(
      (b) => b.type === type && b.isOperational && isSameBankOrBridge(state, agent, b.y)
    );

  if (agent.job === 'Banquero') {
    const b = operationalOnBank('bank');
    if (b) return b;
  } else if (agent.job === 'Panadero') {
    const b = operationalOnBank('bakery');
    if (b) return b;
  } else if (agent.job === 'Herrero') {
    const b = operationalOnBank('forge');
    if (b) return b;
  } else if (agent.job === 'Boticario') {
    const b = operationalOnBank('apothecary');
    if (b) return b;
  } else if (agent.job === 'Carpintero') {
    const b = operationalOnBank('carpentry');
    if (b) return b;
  }

  return (
    operationalOnBank('market') ??
    operationalOnBank('bank') ??
    operationalOnBank('bakery') ??
    operationalOnBank('carpentry') ??
    operationalOnBank('forge') ??
    operationalOnBank('apothecary') ??
    null
  );
}

function getTaskDestination(
  state: SimulationState,
  agent: Agent
): { x: number; y: number; arrivalRadius: number } | null {
  switch (agent.taskType) {
    case 'sleep': {
      const house = state.houses.find((h) => h.id === agent.houseId);
      return house && isSameBankOrBridge(state, agent, house.y + 12)
        ? { x: house.x, y: house.y + 12, arrivalRadius: 22 }
        : null;
    }
    case 'extinguish_fire': {
      const fire =
        state.fires.find((f) => f.id === agent.taskTargetId && isSameBankOrBridge(state, agent, f.y)) ??
        state.fires.find((f) => isSameBankOrBridge(state, agent, f.y));
      return fire ? { x: fire.x, y: fire.y, arrivalRadius: 24 } : null;
    }
    case 'repair_building': {
      const target = findReachableRepairTarget(state, agent);
      return target ? { x: target.x, y: target.y, arrivalRadius: 26 } : null;
    }
    case 'caravan': {
      const candidates = ['market', 'forge', 'general_depot'] as const;
      for (const kind of candidates) {
        const b = state.specialBuildings.find(
          (item) => item.type === kind && item.isOperational && isSameBankOrBridge(state, agent, item.y + 10)
        );
        if (b) return { x: b.x, y: b.y + 10, arrivalRadius: 26 };
      }
      return null;
    }
    case 'deliver_materials': {
      const builder =
        (agent.taskTargetId !== null
          ? state.agents.find((b) => b.id === agent.taskTargetId && b.job === 'Constructor' && !b.isChild)
          : null) ?? state.agents.find((b) => b.id !== agent.id && b.job === 'Constructor' && !b.isChild);
      return builder && isSameBankOrBridge(state, agent, builder.y)
        ? { x: builder.x, y: builder.y, arrivalRadius: 26 }
        : null;
    }
    case 'store_home': {
      const rawHouse = state.houses.find((h) => h.id === agent.houseId);
      const house = rawHouse && isSameBankOrBridge(state, agent, rawHouse.y + 10) ? rawHouse : null;
      const depot =
        state.specialBuildings.find(
          (b) => b.type === 'general_depot' && b.isOperational && isSameBankOrBridge(state, agent, b.y + 10)
        ) ?? null;
      const goDepotFirst =
        Boolean(depot) &&
        getAgentSurplusConstructionMaterials(agent) >= 2 &&
        agent.inv.food <= 2;
      if (goDepotFirst && depot) return { x: depot.x, y: depot.y + 10, arrivalRadius: 24 };
      if (house) return { x: house.x, y: house.y + 10, arrivalRadius: 24 };
      if (depot) return { x: depot.x, y: depot.y + 10, arrivalRadius: 24 };
      return null;
    }
    case 'craft_tools': {
      const workshop =
        state.specialBuildings.find(
          (b) => b.type === 'forge' && b.isOperational && isSameBankOrBridge(state, agent, b.y + 10)
        ) ??
        state.specialBuildings.find(
          (b) => b.type === 'carpentry' && b.isOperational && isSameBankOrBridge(state, agent, b.y + 10)
        ) ??
        null;
      return workshop
        ? { x: workshop.x, y: workshop.y + 10, arrivalRadius: 24 }
        : { x: agent.x, y: agent.y, arrivalRadius: 24 };
    }
    case 'manage_building': {
      const b = state.specialBuildings.find((item) => item.id === agent.assignedBuildingId);
      if (!b || !b.isOperational || !isSameBankOrBridge(state, agent, b.y)) return null;
      return b.type === 'dock'
        ? { x: b.x + 14, y: b.y - 10, arrivalRadius: 26 }
        : { x: b.x, y: b.y + 12, arrivalRadius: 26 };
    }
    case 'fish_river': {
      const myDock =
        state.specialBuildings.find(
          (b) => b.type === 'dock' && b.isOperational && b.ownerId === agent.id && isSameBankOrBridge(state, agent, b.y)
        ) ??
        state.specialBuildings.find(
          (b) => b.type === 'dock' && b.isOperational && b.ownerId === null && isSameBankOrBridge(state, agent, b.y)
        );
      if (myDock) return { x: myDock.x + 14, y: myDock.y - 10, arrivalRadius: 22 };
      const bridgeX = isBridgePassable(state) ? state.bridge!.x : null;
      const rawBankX = bridgeX ? bridgeX + 76 : clamp(agent.x, FOREST_MAX_X + 40, MOUNTAIN_MIN_X - 40);
      const blockedByOtherDock = state.specialBuildings.some((b) => b.type === 'dock' && Math.abs(b.x - rawBankX) < 55);
      const tx = blockedByOtherDock ? clamp(rawBankX + 120, FOREST_MAX_X + 40, MOUNTAIN_MIN_X - 40) : rawBankX;
      const ty = agent.y < RIVER_TOP_Y ? RIVER_TOP_Y - 14 : RIVER_BOTTOM_Y + 14;
      return { x: tx, y: ty, arrivalRadius: 22 };
    }
    case 'tend_livestock': {
      const target = state.animals.find((a) => a.id === agent.taskTargetId);
      return target && isSameBankOrBridge(state, agent, target.y)
        ? { x: target.x, y: target.y, arrivalRadius: 22 }
        : null;
    }
    case 'gather_food':
    case 'gather_wood':
    case 'gather_stone':
    case 'gather_copper':
    case 'gather_iron':
    case 'gather_gold':
    case 'gather_silver': {
      const target = state.resources.find((r) => r.id === agent.taskTargetId);
      return target && isResourceAccessibleForAgent(agent, target) && isSameBankOrBridge(state, agent, target.y)
        ? { x: target.x, y: target.y, arrivalRadius: 14 }
        : null;
    }
    case 'farm_crops': {
      const farm = state.farms.find((f) => f.id === agent.taskTargetId) ?? state.farms[0];
      return farm && isFarmReachable(state, agent, farm)
        ? { x: farm.x, y: farm.y, arrivalRadius: 18 }
        : null;
    }
    case 'build_house':
    case 'upgrade_house':
    case 'build_plaza':
    case 'build_bridge':
    case 'plant_farm':
    case 'build_special': {
      const ac = agent.activeConstruction;
      if (!ac) return null;
      if (ac.kind === 'bridge' && !isBridgePassable(state) && agent.y < RIVER_TOP_Y) {
        return { x: ac.x, y: RIVER_TOP_Y - 26, arrivalRadius: 44 };
      }
      return { x: ac.x, y: ac.y, arrivalRadius: 44 };
    }
    case 'heal_other': {
      const patient = state.agents.find((other) => other.id === agent.taskTargetId);
      return patient && isSameBankOrBridge(state, agent, patient.y)
        ? { x: patient.x, y: patient.y, arrivalRadius: 18 }
        : null;
    }
    case 'research': {
      const mentor = agent.mentorId !== null ? state.agents.find((m) => m.id === agent.mentorId) : null;
      if (mentor && isSameBankOrBridge(state, agent, mentor.y)) {
        return { x: mentor.x, y: mentor.y, arrivalRadius: 75 };
      }
      const uni = state.specialBuildings.find((b) => b.type === 'university' && b.isOperational);
      const school = state.specialBuildings.find((b) => b.type === 'school' && b.isOperational);
      const studyHall =
        (uni && isSameBankOrBridge(state, agent, uni.y) ? uni : null) ??
        (school && isSameBankOrBridge(state, agent, school.y) ? school : null);
      if (studyHall) return { x: studyHall.x, y: studyHall.y, arrivalRadius: 75 };
      if (state.plaza && isSameBankOrBridge(state, agent, state.plaza.y)) {
        return { x: state.plaza.x, y: state.plaza.y, arrivalRadius: 75 };
      }
      return { x: agent.x, y: agent.y, arrivalRadius: 75 };
    }
    case 'trade': {
      const coinNode =
        agent.taskTargetId !== null
          ? state.resources.find((r) => r.id === agent.taskTargetId && r.type === 'coins' && !r.depleted)
          : null;
      if (coinNode && isSameBankOrBridge(state, agent, coinNode.y)) {
        return { x: coinNode.x, y: coinNode.y, arrivalRadius: 14 };
      }
      const shop = findReachableTradeShop(state, agent);
      if (shop) return { x: shop.x, y: shop.y, arrivalRadius: 32 };
      if (state.plaza && isSameBankOrBridge(state, agent, state.plaza.y)) {
        return { x: state.plaza.x, y: state.plaza.y, arrivalRadius: 32 };
      }
      return null;
    }
    case 'socialize': {
      if (agent.taskTargetId === null) return null;
      const partner = state.agents.find((o) => o.id === agent.taskTargetId && o.id !== agent.id);
      return partner && isSameBankOrBridge(state, agent, partner.y)
        ? { x: partner.x, y: partner.y, arrivalRadius: 26 }
        : null;
    }
    default:
      return null;
  }
}

function isTaskStillPursuable(state: SimulationState, agent: Agent, isNight = false): boolean {
  switch (agent.taskType) {
    case 'gather_food':
    case 'gather_wood':
    case 'gather_stone':
    case 'gather_copper':
    case 'gather_iron':
    case 'gather_gold':
    case 'gather_silver': {
      const target = state.resources.find((r) => r.id === agent.taskTargetId);
      return Boolean(target && isResourceAccessibleForAgent(agent, target) && isSameBankOrBridge(state, agent, target.y));
    }
    case 'farm_crops': {
      const farm = state.farms.find((f) => f.id === agent.taskTargetId);
      return Boolean(farm && isFarmReachable(state, agent, farm));
    }
    case 'fish_river':
      return state.riverFishStock > 0 && !isLawActive(state, 'ban_fishing');
    case 'build_house':
    case 'upgrade_house':
    case 'build_plaza':
    case 'build_bridge':
    case 'plant_farm':
    case 'build_special':
      return Boolean(agent.activeConstruction);
    case 'research': {
      const dest = getTaskDestination(state, agent);
      return Boolean(dest && Math.hypot(dest.x - agent.x, dest.y - agent.y) > 70);
    }
    case 'sleep': {
      const house = state.houses.find((h) => h.id === agent.houseId);
      if (!house || !canAgentRest(agent) || !isSameBankOrBridge(state, agent, house.y + 12)) {
        return false;
      }
      return isNight || agent.energy < 75 || (agent.isSick && agent.health < 70);
    }
    case 'extinguish_fire':
      return state.fires.some((f) => isSameBankOrBridge(state, agent, f.y));
    case 'repair_building':
      return findReachableRepairTarget(state, agent) !== null;
    case 'caravan':
      return state.specialBuildings.some(
        (b) =>
          b.isOperational &&
          (b.type === 'market' || b.type === 'forge' || b.type === 'general_depot') &&
          isSameBankOrBridge(state, agent, b.y + 10)
      );
    case 'deliver_materials':
      return (
        getAgentSurplusConstructionMaterials(agent) > 0 &&
        state.agents.some(
          (b) =>
            b.id !== agent.id &&
            !b.isChild &&
            b.jailedDays <= 0 &&
            b.job === 'Constructor' &&
            isSameBankOrBridge(state, agent, b.y)
        )
      );
    case 'store_home':
      return getTaskDestination(state, agent) !== null;
    case 'craft_tools':
      return !agent.isChild && agent.toolsCount < 2;
    case 'manage_building':
      return getTaskDestination(state, agent) !== null;
    case 'tend_livestock': {
      const animal = state.animals.find((a) => a.id === agent.taskTargetId);
      return Boolean(animal && isSameBankOrBridge(state, agent, animal.y));
    }
    case 'heal_other': {
      const patient = state.agents.find((other) => other.id === agent.taskTargetId);
      if (!patient || !isSameBankOrBridge(state, agent, patient.y)) return false;
      const totalMin = state.day * 1440 + state.minute;
      if ((agentHealCooldownUntil.get(patient.id) ?? 0) > totalMin) return false;
      return patient.isSick
        ? !patient.illness?.incurable || patient.health < 70 || patient.happiness < 80
        : patient.health < 65;
    }
    case 'trade':
    case 'socialize':
      return getTaskDestination(state, agent) !== null;
    default:
      return false;
  }
}

// Necesidades críticas que deben interrumpir el compromiso de la tarea actual.
function shouldInterruptTask(state: SimulationState, agent: Agent, isNight: boolean): boolean {
  if (agent.jailedDays > 0) return true;
  if (
    !agent.isChild &&
    (agent.education >= 24 || agent.job === 'Guardián' || agent.job === 'Comisario' || agent.job === 'Constructor') &&
    state.fires.some((f) => isSameBankOrBridge(state, agent, f.y))
  ) {
    return true;
  }
  const house = agent.houseId !== null ? state.houses.find((h) => h.id === agent.houseId) : null;
  const hasFoodAvailable =
    agent.inv.food > 0 || agent.breadCount > 0 || agent.milkCount > 0 || (house ? house.storage.food > 0 : false);
  if (agent.taskType === 'sleep') {
    // Mientras duerme en casa, no salir a vagar por comida; solo interrumpir si pasa hambre crítica sin reservas
    if (agent.hunger >= 82 && !hasFoodAvailable) return true;
    return false;
  }
  if (agent.hunger >= 58 && hasFoodAvailable) {
    return true;
  }
  if (
    house &&
    canAgentRest(agent) &&
    isSameBankOrBridge(state, agent, house.y + 12) &&
    (isNight || agent.energy < 28 || (agent.isSick && agent.health < 55))
  ) {
    return true;
  }
  return false;
}

function isResourceAccessibleForAgent(agent: Agent, r: ResourceNode): boolean {
  if (r.depleted || r.amount <= 0) return false;
  if (r.type === 'pine_wood') return canGatherOrTradeWood(agent, 'pine');
  if (r.type === 'maple_wood') return canGatherOrTradeWood(agent, 'maple');
  if (r.type === 'oak_wood') return canGatherOrTradeWood(agent, 'oak');
  if (r.type === 'copper') return canGatherOrTradeMineral(agent, 'copper');
  if (r.type === 'iron') return canGatherOrTradeMineral(agent, 'iron');
  if (r.type === 'silver') return canGatherOrTradeMineral(agent, 'silver');
  if (r.type === 'gold') return canGatherOrTradeMineral(agent, 'gold');
  return true;
}

function findClosestResource(
  state: SimulationState,
  agent: Agent,
  type: ResourceNode['type'] | null
): ResourceNode | null {
  const hasBridge = isBridgePassable(state);
  const agentNorth = agent.y < RIVER_TOP_Y;
  let closest: ResourceNode | null = null;
  let minDist = Infinity;
  for (const r of state.resources) {
    if (type && r.type !== type) continue;
    if (!isResourceAccessibleForAgent(agent, r)) continue;
    if (!hasBridge && (r.y < RIVER_TOP_Y) !== agentNorth) continue;
    const d = Math.hypot(r.x - agent.x, r.y - agent.y);
    if (d < minDist) {
      minDist = d;
      closest = r;
    }
  }
  return closest;
}

function getTaskForResource(type: ResourceNode['type']): TaskType {
  switch (type) {
    case 'food':
      return 'gather_food';
    case 'wood':
    case 'pine_wood':
    case 'maple_wood':
    case 'oak_wood':
      return 'gather_wood';
    case 'stone':
      return 'gather_stone';
    case 'copper':
      return 'gather_copper';
    case 'iron':
      return 'gather_iron';
    case 'gold':
      return 'gather_gold';
    case 'silver':
      return 'gather_silver';
    case 'coins':
      return 'trade';
  }
}

function hasEnoughBuilderOrDepotResources(
  state: SimulationState,
  builder: Agent,
  reqs: ResourceCostMap
): boolean {
  const depots = getOperationalDepots(state);
  for (const [rawKey, rawNeed] of Object.entries(reqs)) {
    const key = rawKey as keyof ResourceInventory;
    const need = rawNeed ?? 0;
    if (need <= 0) continue;
    const avail = builder.inv[key] + depots.reduce((acc, d) => acc + d.storage[key], 0);
    if (avail < need) return false;
  }
  return true;
}

function findMissingMaterialNodeType(
  state: SimulationState,
  builder: Agent,
  reqs: ResourceCostMap
): ResourceNode['type'] | null {
  const depots = getOperationalDepots(state);
  const mapToNode: Partial<Record<keyof ResourceInventory, ResourceNode['type']>> = {
    wood: 'wood',
    pineWood: 'pine_wood',
    mapleWood: 'maple_wood',
    oakWood: 'oak_wood',
    stone: 'stone',
    copper: 'copper',
    iron: 'iron',
  };
  for (const [rawKey, rawNeed] of Object.entries(reqs)) {
    const key = rawKey as keyof ResourceInventory;
    const need = rawNeed ?? 0;
    if (need <= 0) continue;
    const avail = builder.inv[key] + depots.reduce((acc, d) => acc + d.storage[key], 0);
    if (avail < need && mapToNode[key]) {
      return mapToNode[key]!;
    }
  }
  return null;
}

function tryAutonomousRoadUpgrade(state: SimulationState, agent: Agent): boolean {
  if (agent.isChild || agent.job !== 'Constructor' || state.roads.length === 0) return false;
  const targetType: 'stone' | 'reinforced' | null =
    state.era === 'civilization' || state.era === 'iron'
      ? 'reinforced'
      : state.era === 'wood'
        ? 'stone'
        : null;
  if (!targetType) return false;

  const candidates = state.roads.filter(
    (r) =>
      (targetType === 'reinforced' && r.roadType !== 'reinforced') ||
      (targetType === 'stone' && r.roadType === 'dirt') ||
      ((state.era === 'iron' || state.era === 'civilization') && !r.hasLamp)
  );
  if (candidates.length === 0) return false;

  let upgraded = 0;
  for (const tile of candidates.slice(0, 2)) {
    const nextType: 'stone' | 'reinforced' =
      tile.roadType === 'dirt' ? 'stone' : targetType;
    const addLamp = !tile.hasLamp && (state.era === 'iron' || state.era === 'civilization') && upgraded === 0;
    const cost = getRoadTileCost(nextType, addLamp);
    if (consumeConstructionResources(state, agent, cost, true, `Mejora camino ${nextType}`, 'mejora')) {
      tile.roadType = nextType;
      if (addLamp) {
        tile.hasLamp = true;
        tile.lit = true;
      }
      tile.durability = 100;
      upgraded++;
    }
  }
  if (upgraded > 0) {
    agent.constructionKnowledge = clamp(agent.constructionKnowledge + 1, 0, 100);
    return true;
  }
  return false;
}

function tryOrganicRoadConstruction(state: SimulationState, agent: Agent): boolean {
  if (state.knowledge < 14 || agent.isChild || agent.job !== 'Constructor') return false;
  if (state.roads.length < 160) {
    const route = findNextUsefulRoadSegment(state);
    if (route && route.length >= 2) {
      const roadType =
        state.era === 'civilization' || state.era === 'iron'
          ? 'reinforced'
          : state.era === 'wood'
            ? 'stone'
            : state.selectedRoadType ?? 'dirt';
      const withLamp =
        state.selectedRoadLamp || ((state.era === 'iron' || state.era === 'civilization') && state.roads.length % 4 === 0);
      let placed = 0;
      for (const pt of route) {
        const tile = addRoadTile(state, pt.x, pt.y, roadType, withLamp, agent);
        if (tile) {
          placed++;
          if (placed >= 4) break;
        }
      }
      if (placed > 0) {
        agent.constructionKnowledge = clamp(agent.constructionKnowledge + 1, 0, 100);
        return true;
      }
    }
  }
  return tryAutonomousRoadUpgrade(state, agent);
}

function chooseNextTask(state: SimulationState, agent: Agent, isNight = false): void {
  if (agent.jailedDays > 0) {
    setAgentTask(agent, 'idle', 36);
    agent.activity = 'Cumpliendo sanción en Cárcel';
    return;
  }

  const rawHouse = agent.houseId !== null ? state.houses.find((h) => h.id === agent.houseId) : null;
  const house = rawHouse && isSameBankOrBridge(state, agent, rawHouse.y + 12) ? rawHouse : null;

  const totalMin = state.day * 1440 + state.minute;
  if (
    (agent.aiDirectiveUntilMinute ?? 0) > totalMin &&
    !(isNight && house && canAgentRest(agent)) &&
    agent.hunger < 90 &&
    state.fires.length === 0 &&
    agent.taskType !== 'idle' &&
    agent.taskType !== 'sleep'
  ) {
    agent.taskTimer = 24;
    return;
  }

  const depot =
    state.specialBuildings.find(
      (b) => b.type === 'general_depot' && b.isOperational && isSameBankOrBridge(state, agent, b.y + 10)
    ) ?? null;

  // 0. Prioridad absoluta: combatir incendios alcanzables si tiene criterio (Saber >= 25 o Guardián/Constructor)
  const reachableFire = state.fires.find((f) => isSameBankOrBridge(state, agent, f.y));
  if (
    reachableFire &&
    !agent.isChild &&
    (agent.education >= 24 || agent.job === 'Guardián' || agent.job === 'Comisario' || agent.job === 'Constructor')
  ) {
    setAgentTask(agent, 'extinguish_fire', 34, reachableFire.id);
    return;
  }

  // 1. Alimentación (de noche con casa: come y pasa directo a dormir sin deambular afuera)
  if (agent.hunger >= 58) {
    let ateNow = false;
    let eatDuration = 6;
    if (agent.breadCount > 0) {
      agent.breadCount -= 1;
      agent.hunger = Math.max(0, agent.hunger - 52);
      agent.health = clamp(agent.health + 6, 0, 100);
      ateNow = true;
    } else if (agent.milkCount > 0) {
      agent.milkCount -= 1;
      agent.hunger = Math.max(0, agent.hunger - 34);
      agent.health = clamp(agent.health + 5, 0, 100);
      ateNow = true;
    } else if (agent.inv.food > 0) {
      agent.inv.food -= 1;
      agent.hunger = Math.max(0, agent.hunger - 42);
      agent.health = clamp(agent.health + 4, 0, 100);
      ateNow = true;
    } else if (rawHouse && withdrawResourceFromHouse(agent, rawHouse, 'food', 1) > 0) {
      agent.inv.food -= 1;
      agent.hunger = Math.max(0, agent.hunger - 40);
      ateNow = true;
    }
    if (ateNow && !(isNight && house && canAgentRest(agent))) {
      setAgentTask(agent, 'eat', eatDuration);
      return;
    }
  }

  // 2. Medicina curativa (no cura enfermedades incurables como Cáncer)
  if (agent.isSick && !agent.illness?.incurable && agent.medicineCount > 0) {
    agent.medicineCount -= 1;
    agent.isSick = false;
    agent.illness = null;
    agent.illnessName = null;
    agent.health = clamp(agent.health + 45, 0, 100);
    agent.thought = 'Tomé medicina de la Botica y me recuperé.';
  }

  // 3. Descanso Nocturno / recuperación en casa: ESTRICTAMENTE prohibido descansar sin casa alcanzable
  const continueDayRest =
    !isNight && agent.taskType === 'sleep' && (agent.energy < 75 || (agent.isSick && agent.health < 70));
  if (house && canAgentRest(agent) && (isNight || agent.energy < 28 || (agent.isSick && agent.health < 55) || continueDayRest)) {
    setAgentTask(agent, 'sleep', isNight ? 46 : 42, house.id);
    if (Math.hypot(agent.x - house.x, agent.y - (house.y + 12)) > 22) {
      agent.activity = 'Yendo a dormir a casa';
    }
    return;
  }

  // 3.5. Constructor con obra en curso: reanudar inmediatamente antes de almacenar materiales
  if (agent.job === 'Constructor' && !agent.isChild && agent.activeConstruction) {
    const acKind = agent.activeConstruction.kind;
    const resumeTask: TaskType =
      acKind === 'house'
        ? 'build_house'
        : acKind === 'upgrade_house'
          ? 'upgrade_house'
          : acKind === 'plaza'
            ? 'build_plaza'
            : acKind === 'bridge'
              ? 'build_bridge'
              : acKind === 'farm'
                ? 'plant_farm'
                : 'build_special';
    setAgentTask(agent, resumeTask, 42);
    return;
  }

  // 4. Entrega cooperativa de materiales al Constructor (si aún no hay Depósito) o resguardo en casa/Depósito
  const surplusConstruction = getAgentSurplusConstructionMaterials(agent);
  const bridgePassableNow = isBridgePassable(state);
  if (!depot && !agent.isChild && agent.job !== 'Constructor' && surplusConstruction >= 2) {
    const builderTarget = state.agents.find(
      (b) =>
        b.id !== agent.id &&
        !b.isChild &&
        b.jailedDays <= 0 &&
        b.job === 'Constructor' &&
        (bridgePassableNow || (b.y < RIVER_TOP_Y) === (agent.y < RIVER_TOP_Y))
    );
    if (builderTarget) {
      agent.qwenPlan = `Llevar ${surplusConstruction} materiales a ${builderTarget.name}`;
      setAgentTask(agent, 'deliver_materials', 34, builderTarget.id);
      return;
    }
  }

  const totalCarry =
    agent.inv.food +
    agent.inv.wood +
    agent.inv.pineWood +
    agent.inv.mapleWood +
    agent.inv.oakWood +
    agent.inv.stone +
    agent.inv.copper +
    agent.inv.iron +
    agent.inv.gold +
    agent.inv.silver;
  const shouldStoreForBuilderWithoutDepot =
    agent.job === 'Constructor' && !depot
      ? agent.inv.food >= 3 || agent.coins >= 28 || agent.milkCount >= 2
      : agent.job === 'Constructor' && depot
        ? totalCarry >= 12 || agent.inv.food >= 3 || agent.coins >= 28 || agent.milkCount >= 2
        : totalCarry >= (depot ? 4 : 7) || agent.coins >= 28 || agent.milkCount >= 2;
  if ((house || depot) && shouldStoreForBuilderWithoutDepot) {
    agent.qwenPlan = depot && surplusConstruction >= 2
      ? `Depositar materiales en ${depot.name}`
      : house
        ? `Resguardar alimento/monedas en ${house.name}`
        : 'Depositar en Depósito General';
    setAgentTask(agent, 'store_home', 32, house?.id ?? depot?.id ?? null);
    return;
  }

  // 5. Reparación de edificios alcanzables con desgaste o deuda de mantenimiento
  const repairTarget = findReachableRepairTarget(state, agent);
  if (
    repairTarget &&
    !agent.isChild &&
    (agent.job === 'Carpintero' || agent.job === 'Constructor') &&
    hasEnoughBuilderOrDepotResources(state, agent, { wood: 1 })
  ) {
    setAgentTask(agent, 'repair_building', 34);
    return;
  }

  // 6. Fabricar herramientas (36%+ Saber · 1 Cobre + 1 Hierro estricto)
  const forgesOp = state.specialBuildings.filter((b) => b.type === 'forge' && b.isOperational);
  const depotsOp = getOperationalDepots(state);
  const availCopper =
    agent.inv.copper +
    forgesOp.reduce((acc, f) => acc + f.storage.copper, 0) +
    depotsOp.reduce((acc, d) => acc + d.storage.copper, 0);
  const availIron =
    agent.inv.iron +
    forgesOp.reduce((acc, f) => acc + f.storage.iron, 0) +
    depotsOp.reduce((acc, d) => acc + d.storage.iron, 0);
  const hasBlockedWorkshop =
    state.specialBuildings.some(
      (b) => (b.type === 'forge' || b.type === 'carpentry') && b.isOperational && !isSameBankOrBridge(state, agent, b.y)
    ) &&
    !state.specialBuildings.some(
      (b) => (b.type === 'forge' || b.type === 'carpentry') && b.isOperational && isSameBankOrBridge(state, agent, b.y)
    );
  if (
    !agent.isChild &&
    !hasBlockedWorkshop &&
    agent.education >= 36 &&
    agent.toolsCount < 2 &&
    availCopper >= (PRODUCTION_INPUT_COSTS.forgeTool.copper ?? 1) &&
    availIron >= (PRODUCTION_INPUT_COSTS.forgeTool.iron ?? 1) &&
    Math.random() < 0.48
  ) {
    setAgentTask(agent, 'craft_tools', 28);
    return;
  }

  // 7. Administrar el edificio propio/asignado SOLO si está operativo y alcanzable
  if (agent.assignedBuildingId !== null) {
    const assignedB = state.specialBuildings.find((b) => b.id === agent.assignedBuildingId);
    if (assignedB && assignedB.isOperational && isSameBankOrBridge(state, agent, assignedB.y) && Math.random() < 0.55) {
      setAgentTask(agent, 'manage_building', 32, agent.assignedBuildingId);
      return;
    }
  }

  // 8. Caravana a caballo si hay caballo libre y destino alcanzable
  const hasHorse = state.animals.some((a) => a.type === 'horse' && a.riderId === null);
  const hasMarketOrForge = state.specialBuildings.some(
    (b) =>
      b.isOperational &&
      (b.type === 'market' || b.type === 'forge' || b.type === 'general_depot') &&
      isSameBankOrBridge(state, agent, b.y)
  );
  if (
    hasHorse &&
    hasMarketOrForge &&
    !agent.isChild &&
    (agent.job === 'Comerciante' || agent.inv.mapleWood > 0 || agent.inv.oakWood > 0 || agent.inv.iron > 0 || agent.inv.copper > 0) &&
    Math.random() < 0.28
  ) {
    setAgentTask(agent, 'caravan', 36);
    return;
  }

  // 9. Hambre media o reserva alimentaria baja -> pescar, cultivar o recolectar alimento
  const villageFoodTotal =
    state.agents.reduce((acc, a) => acc + a.inv.food + a.breadCount, 0) +
    state.houses.reduce((acc, h) => acc + h.storage.food, 0);
  const lowVillageFood = villageFoodTotal < Math.max(4, Math.ceil(state.agents.length * 1.2));
  if (
    agent.hunger >= 44 ||
    (lowVillageFood && !agent.isChild && agent.job !== 'Constructor' && agent.job !== 'Curandero' && agent.inv.food < 2)
  ) {
    const canUseAnyDock = state.specialBuildings.some(
      (b) =>
        b.type === 'dock' &&
        b.isOperational &&
        (b.ownerId === agent.id || b.ownerId === null) &&
        isSameBankOrBridge(state, agent, b.y)
    );
    if (
      (canUseAnyDock || agent.job === 'Pescador') &&
      !isLawActive(state, 'ban_fishing') &&
      state.riverFishStock > 0 &&
      state.animals.some((a) => a.type === 'fish')
    ) {
      setAgentTask(agent, 'fish_river', 30);
      return;
    }
    const ripePlot = state.farms.find((f) => isFarmReachable(state, agent, f) && f.growth >= 80);
    if (ripePlot) {
      setAgentTask(agent, 'farm_crops', 30, ripePlot.id);
      return;
    }
    const foodNode = findClosestResource(state, agent, 'food');
    if (foodNode) {
      setAgentTask(agent, 'gather_food', 32, foodNode.id);
      return;
    }
  }

  if (agent.job === 'Pescador' && !isLawActive(state, 'ban_fishing') && state.riverFishStock > 0) {
    setAgentTask(agent, 'fish_river', 34);
    return;
  }

  if (agent.job === 'Curandero' || agent.job === 'Boticario') {
    const sickTarget = state.agents.find((other) => {
      if (other.id === agent.id || !isSameBankOrBridge(state, agent, other.y)) return false;
      if ((agentHealCooldownUntil.get(other.id) ?? 0) > totalMin) return false;
      return other.isSick
        ? !other.illness?.incurable || other.health < 70 || other.happiness < 80
        : other.health < 65;
    });
    if (sickTarget) {
      setAgentTask(agent, 'heal_other', 30, sickTarget.id);
      return;
    }
  }

  if (agent.job === 'Agricultor') {
    const livestock = state.animals.find(
      (a) =>
        isSameBankOrBridge(state, agent, a.y) &&
        ((a.type === 'cow' && a.milkReady >= 70) ||
          (a.type === 'sheep' && a.woolReady >= 70) ||
          (a.type === 'chicken' && Math.random() < 0.4))
    );
    if (livestock) {
      setAgentTask(agent, 'tend_livestock', 30, livestock.id);
      return;
    }
    const reachableFarms = state.farms.filter((f) => isFarmReachable(state, agent, f));
    if (reachableFarms.length > 0) {
      const plot = reachableFarms.find((f) => f.growth >= 75) ?? reachableFarms[0];
      setAgentTask(agent, 'farm_crops', 32, plot.id);
      return;
    }
  }

  if (agent.job === 'Carpintero') {
    const preferredWood: ResourceNode['type'] = canGatherOrTradeWood(agent, 'oak')
      ? 'oak_wood'
      : canGatherOrTradeWood(agent, 'maple')
        ? 'maple_wood'
        : canGatherOrTradeWood(agent, 'pine')
          ? 'pine_wood'
          : 'wood';
    const node =
      findClosestResource(state, agent, preferredWood) ??
      findClosestResource(state, agent, 'pine_wood') ??
      findClosestResource(state, agent, 'wood');
    if (node && Math.random() < 0.72) {
      setAgentTask(agent, 'gather_wood', 34, node.id);
      return;
    }
    if (
      !isLawActive(state, 'ban_trade_wood') &&
      (agent.inv.pineWood > 0 || agent.inv.mapleWood > 0 || agent.inv.oakWood > 0) &&
      (findReachableTradeShop(state, agent) !== null || (state.plaza !== null && isSameBankOrBridge(state, agent, state.plaza.y)))
    ) {
      setAgentTask(agent, 'trade', 30);
      return;
    }
  }

  if (
    (agent.job === 'Comerciante' ||
      agent.job === 'Banquero' ||
      agent.job === 'Panadero' ||
      agent.job === 'Herrero' ||
      agent.job === 'Artesano' ||
      (state.policies.economyFocus && Math.random() < 0.32)) &&
    (findReachableTradeShop(state, agent) !== null || (state.plaza !== null && isSameBankOrBridge(state, agent, state.plaza.y)))
  ) {
    setAgentTask(agent, 'trade', 30);
    return;
  }

  // 10. Construcción autónoma inteligente: SOLO rol Constructor y con materiales reales exactos
  if (agent.job === 'Constructor' && !agent.isChild) {
    // Si tiene obra iniciada pendiente (ej. pausada durante la noche), reanudarla primero
    if (agent.activeConstruction) {
      const acKind = agent.activeConstruction.kind;
      const resumeTask: TaskType =
        acKind === 'house'
          ? 'build_house'
          : acKind === 'upgrade_house'
            ? 'upgrade_house'
            : acKind === 'plaza'
              ? 'build_plaza'
              : acKind === 'bridge'
                ? 'build_bridge'
                : acKind === 'farm'
                  ? 'plant_farm'
                  : 'build_special';
      setAgentTask(agent, resumeTask, 40);
      return;
    }

    const { topGoal, bestBuildable } = planBestConstructionProject(state, agent);
    if (bestBuildable) {
      const { candidate } = bestBuildable;
      const started = startConstructionProject(state, agent, candidate.kind, {
        zone: candidate.zone,
        farmSize: candidate.farmSize,
        specialType: candidate.specialType,
        duration: candidate.duration,
      });
      if (started.ok) {
        const chosenBuilding =
          candidate.kind === 'special' || candidate.kind === 'upgrade_special'
            ? candidate.specialType
            : candidate.kind === 'upgrade_house'
              ? 'upgrade'
              : candidate.kind === 'road'
                ? undefined
                : candidate.kind;
        decideVillagerMajorAction(state, agent, 'construction', { chosenBuilding });
        const taskType: Agent['taskType'] =
          candidate.kind === 'house'
            ? 'build_house'
            : candidate.kind === 'upgrade_house'
              ? 'upgrade_house'
              : candidate.kind === 'plaza'
                ? 'build_plaza'
                : candidate.kind === 'bridge'
                  ? 'build_bridge'
                  : candidate.kind === 'farm'
                    ? 'plant_farm'
                    : 'build_special';
        setAgentTask(agent, taskType, candidate.duration + 6);
        return;
      }
    }

    // Si faltan materiales para la obra más urgente según las necesidades vivas de la aldea, ir a recolectarlos
    const missingNode = topGoal ? findMissingMaterialNodeType(state, agent, topGoal.plan.cost) : 'wood';
    const res =
      (missingNode ? findClosestResource(state, agent, missingNode) : null) ??
      findClosestResource(state, agent, 'wood') ??
      findClosestResource(state, agent, 'stone') ??
      findClosestResource(state, agent, null);
    if (missingNode && !findClosestResource(state, agent, missingNode) && agent.education < 55 && Math.random() < 0.45) {
      // Si el material faltante aún requiere mayor Saber, investigar brevemente para desbloquearlo
      setAgentTask(agent, 'research', 26);
      return;
    }
    if (res) {
      setAgentTask(agent, getTaskForResource(res.type), 34, res.id);
      return;
    }
  }

  // Búsqueda activa de pareja para adultos solteros (≥15 años) con refugio y alimento
  if (
    !agent.isChild &&
    agent.ageYears >= AGE_PARTNER_MIN_YEARS &&
    agent.partnerId === null &&
    agent.jailedDays <= 0 &&
    agent.hunger < 55 &&
    agent.energy >= 35 &&
    state.houses.length > 0 &&
    Math.random() < 0.22
  ) {
    const candidate = pickBestPartnerForAgent(state, agent);
    if (
      candidate &&
      (bridgePassableNow || (candidate.y < RIVER_TOP_Y) === (agent.y < RIVER_TOP_Y))
    ) {
      agent.thought = `Busco formar pareja y futuro con ${candidate.name}.`;
      setAgentTask(agent, 'socialize', 30, candidate.id);
      return;
    }
  }

  if (
    agent.job === 'Erudito' ||
    agent.job === 'Maestro' ||
    (state.policies.evolutionFocus &&
      !shouldBuildHouse(state) &&
      !lowVillageFood &&
      Math.random() < 0.14)
  ) {
    setAgentTask(agent, 'research', 34);
    return;
  }

  let preferredType: ResourceNode['type'] | undefined;
  if (agent.job === 'Recolector') preferredType = Math.random() < 0.55 ? 'food' : 'wood';
  else if (agent.job === 'Leñador') {
    if (canGatherOrTradeWood(agent, 'oak') && Math.random() < 0.35) {
      preferredType = 'oak_wood';
    } else if (canGatherOrTradeWood(agent, 'maple') && Math.random() < 0.25) {
      preferredType = 'maple_wood';
    } else if (canGatherOrTradeWood(agent, 'pine') && Math.random() < 0.35) {
      preferredType = 'pine_wood';
    } else {
      preferredType = 'wood';
    }
  } else if (agent.job === 'Minero') {
    if (canGatherOrTradeMineral(agent, 'gold') && !isLawActive(state, 'ban_mine_gold') && Math.random() < 0.25) {
      preferredType = 'gold';
    } else if (canGatherOrTradeMineral(agent, 'silver') && Math.random() < 0.35) {
      preferredType = 'silver';
    } else if (canGatherOrTradeMineral(agent, 'iron') && Math.random() < 0.45) {
      preferredType = 'iron';
    } else if (canGatherOrTradeMineral(agent, 'copper') && Math.random() < 0.5) {
      preferredType = 'copper';
    } else {
      preferredType = 'stone';
    }
  } else if (agent.job === 'Carpintero') {
    if (canGatherOrTradeWood(agent, 'oak')) preferredType = 'oak_wood';
    else if (canGatherOrTradeWood(agent, 'maple')) preferredType = 'maple_wood';
    else if (canGatherOrTradeWood(agent, 'pine')) preferredType = 'pine_wood';
    else preferredType = 'wood';
  }

  if (preferredType) {
    const res = findClosestResource(state, agent, preferredType) ?? findClosestResource(state, agent, null);
    if (res) {
      setAgentTask(agent, getTaskForResource(res.type), 34, res.id);
      return;
    }
  }

  const anyRes = findClosestResource(state, agent, null);
  if (anyRes) {
    setAgentTask(agent, getTaskForResource(anyRes.type), 30, anyRes.id);
    return;
  }

  const reachableFallbackFarm = state.farms.find((f) => isFarmReachable(state, agent, f));
  if (reachableFallbackFarm) {
    setAgentTask(agent, 'farm_crops', 28, reachableFallbackFarm.id);
    return;
  }

  // Buscar progreso por sobre todas las cosas: estudiar/investigar en lugar de quedar inactivo
  if (!agent.isChild) {
    setAgentTask(agent, 'research', 28);
    return;
  }

  setAgentTask(agent, 'idle', 20);
}

interface BlockingRect {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

function isInsideBlockingRect(x: number, y: number, b: BlockingRect): boolean {
  return x >= b.minX && x <= b.maxX && y >= b.minY && y <= b.maxY;
}

function findBlockingRectForVillagerMove(
  state: SimulationState | undefined,
  x: number,
  y: number,
  tx: number,
  ty: number,
  curX?: number,
  curY?: number
): BlockingRect | null {
  if (!state) return null;
  if (isPointInGraveyard(state, x, y, 4)) {
    const gy = ensureGraveyardZone(state);
    const gyRect: BlockingRect = {
      minX: gy.x - 4,
      maxX: gy.x + gy.width + 4,
      minY: gy.y - 4,
      maxY: gy.y + gy.height + 4,
    };
    if (curX !== undefined && curY !== undefined && isInsideBlockingRect(curX, curY, gyRect)) {
      const curEdge = Math.min(curX - gyRect.minX, gyRect.maxX - curX, curY - gyRect.minY, gyRect.maxY - curY);
      const nextEdge = Math.min(x - gyRect.minX, gyRect.maxX - x, y - gyRect.minY, gyRect.maxY - y);
      if (nextEdge < curEdge) return null;
    }
    return gyRect;
  }

  // Evitar chocar contra edificios/granjas ajenos al destino actual, eximiendo el destino y el edificio del que está saliendo
  const pad = 2;
  for (const h of state.houses) {
    if (Math.hypot(h.x - tx, h.y - ty) <= 52) continue;
    const b = getHouseObstacleBounds(h, pad);
    if (curX !== undefined && curY !== undefined && isInsideBlockingRect(curX, curY, b)) continue;
    if (isInsideBlockingRect(x, y, b)) return b;
  }
  for (const f of state.farms) {
    if (Math.hypot(f.x - tx, f.y - ty) <= 52) continue;
    const b = getFarmObstacleBounds(f, pad);
    if (curX !== undefined && curY !== undefined && isInsideBlockingRect(curX, curY, b)) continue;
    if (isInsideBlockingRect(x, y, b)) return b;
  }
  for (const sb of state.specialBuildings) {
    if (Math.hypot(sb.x - tx, sb.y - ty) <= 56) continue;
    const b = getSpecialBuildingObstacleBounds(sb, pad);
    if (curX !== undefined && curY !== undefined && isInsideBlockingRect(curX, curY, b)) continue;
    if (isInsideBlockingRect(x, y, b)) return b;
  }
  return null;
}

function isBlockedForVillagerMove(
  state: SimulationState | undefined,
  x: number,
  y: number,
  tx: number,
  ty: number,
  bridgeX: number | null,
  curX?: number,
  curY?: number
): boolean {
  if (isPointInRiverWater(x, y, bridgeX)) return true;
  return findBlockingRectForVillagerMove(state, x, y, tx, ty, curX, curY) !== null;
}

function moveTowards(
  agent: Agent,
  tx: number,
  ty: number,
  speed: number,
  dt: number,
  bridgeX: number | null,
  state?: SimulationState
): number {
  const finalDist = Math.hypot(tx - agent.x, ty - agent.y);
  if (finalDist <= 4) {
    return finalDist;
  }

  let targetX = tx;
  let targetY = ty;

  const safeNorthY = RIVER_TOP_Y - 12;
  const safeSouthY = RIVER_BOTTOM_Y + 12;
  const inRiverBand = (y: number) => y >= RIVER_TOP_Y - 8 && y <= RIVER_BOTTOM_Y + 8;
  const agentNorth = agent.y < RIVER_TOP_Y;
  const agentSouth = agent.y > RIVER_BOTTOM_Y;
  const destNorth = ty < RIVER_TOP_Y;
  const destSouth = ty > RIVER_BOTTOM_Y;
  const crossingRiver =
    (agentNorth && destSouth) ||
    (agentSouth && destNorth) ||
    (inRiverBand(agent.y) && !inRiverBand(ty));

  if (crossingRiver) {
    if (bridgeX !== null) {
      const alignHalf = Math.max(12, BRIDGE_HALF_WIDTH - 16);
      if (Math.abs(agent.x - bridgeX) > alignHalf && !inRiverBand(agent.y)) {
        targetX = bridgeX;
        targetY = agent.y < (RIVER_TOP_Y + RIVER_BOTTOM_Y) / 2 ? safeNorthY : safeSouthY;
      } else {
        targetX = bridgeX;
        targetY = ty >= (RIVER_TOP_Y + RIVER_BOTTOM_Y) / 2 ? safeSouthY : safeNorthY;
      }
    } else {
      targetY = agent.y < (RIVER_TOP_Y + RIVER_BOTTOM_Y) / 2 ? Math.min(ty, safeNorthY) : Math.max(ty, safeSouthY);
    }
  }

  const dx = targetX - agent.x;
  const dy = targetY - agent.y;
  const stepDist = Math.hypot(dx, dy);
  if (stepDist > 1.5) {
    const moveStep = Math.min(stepDist, speed * dt);
    const baseAngle = Math.atan2(dy, dx);
    const nx = clamp(agent.x + Math.cos(baseAngle) * moveStep, 24, CANVAS_WIDTH - 24);
    const ny = clamp(agent.y + Math.sin(baseAngle) * moveStep, NORTH_LAND_MIN_Y, CANVAS_HEIGHT - 24);

    if (!isBlockedForVillagerMove(state, nx, ny, tx, ty, bridgeX, agent.x, agent.y)) {
      agent.x = nx;
      agent.y = ny;
    } else {
      const blockingRect = findBlockingRectForVillagerMove(state, nx, ny, tx, ty, agent.x, agent.y);
      let detourX = targetX;
      let detourY = targetY;
      if (blockingRect) {
        const margin = 6;
        const leftX = Math.max(24, blockingRect.minX - margin);
        const rightX = Math.min(CANVAS_WIDTH - 24, blockingRect.maxX + margin);
        const topY = Math.max(
          agent.y < RIVER_TOP_Y ? NORTH_LAND_MIN_Y : SAFE_LAND_MIN_Y,
          blockingRect.minY - margin
        );
        const bottomY = Math.min(
          agent.y < RIVER_TOP_Y ? NORTH_LAND_MAX_Y : CANVAS_HEIGHT - 24,
          blockingRect.maxY + margin
        );

        if (agent.x <= blockingRect.minX || agent.x >= blockingRect.maxX) {
          const topCost = Math.abs(agent.y - topY) + Math.abs(targetY - topY);
          const bottomCost = Math.abs(agent.y - bottomY) + Math.abs(targetY - bottomY);
          const goTop = topCost < bottomCost || (Math.abs(topCost - bottomCost) < 1 && agent.id % 2 === 0);
          detourX = agent.x <= blockingRect.minX ? leftX : rightX;
          detourY = goTop ? topY : bottomY;
        } else {
          const leftCost = Math.abs(agent.x - leftX) + Math.abs(targetX - leftX);
          const rightCost = Math.abs(agent.x - rightX) + Math.abs(targetX - rightX);
          const goLeft = leftCost < rightCost || (Math.abs(leftCost - rightCost) < 1 && agent.id % 2 === 0);
          detourX = goLeft ? leftX : rightX;
          detourY = agent.y <= blockingRect.minY ? topY : bottomY;
        }
      }

      const ddx = detourX - agent.x;
      const ddy = detourY - agent.y;
      const dLen = Math.hypot(ddx, ddy);
      const detourAngle = dLen > 0.5 ? Math.atan2(ddy, ddx) : baseAngle;

      const tryAngles = [
        detourAngle,
        baseAngle + Math.PI / 4,
        baseAngle - Math.PI / 4,
        baseAngle + Math.PI / 2,
        baseAngle - Math.PI / 2,
        baseAngle + (Math.PI * 3) / 4,
        baseAngle - (Math.PI * 3) / 4,
      ];

      let stepped = false;
      for (const ang of tryAngles) {
        const cx = clamp(agent.x + Math.cos(ang) * moveStep, 24, CANVAS_WIDTH - 24);
        const cy = clamp(agent.y + Math.sin(ang) * moveStep, NORTH_LAND_MIN_Y, CANVAS_HEIGHT - 24);
        if (!isBlockedForVillagerMove(state, cx, cy, tx, ty, bridgeX, agent.x, agent.y)) {
          agent.x = cx;
          agent.y = cy;
          stepped = true;
          break;
        }
      }

      if (!stepped && bridgeX !== null && inRiverBand(agent.y)) {
        const towardCenterX = clamp(agent.x + Math.sign(bridgeX - agent.x) * moveStep, 24, CANVAS_WIDTH - 24);
        if (!isPointInRiverWater(towardCenterX, agent.y, bridgeX)) {
          agent.x = towardCenterX;
        }
      }
    }
    agent.walkFrame += 0.16 * dt;
  }
  return Math.hypot(tx - agent.x, ty - agent.y);
}

function resolveAgentHitboxSeparation(
  state: SimulationState,
  bridgeX: number | null
): void {
  const agents = state.agents;
  if (agents.length < 2) return;
  const insideIds = getInsideBuildingAgentIds(state);

  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < agents.length; i++) {
      const a = agents[i];
      if (insideIds.has(a.id)) continue;
      const rA = a.isChild ? 5.5 : 7.5;

      for (let j = i + 1; j < agents.length; j++) {
        const b = agents[j];
        if (insideIds.has(b.id)) continue;
        const rB = b.isChild ? 5.5 : 7.5;
        const minDist = rA + rB;

        let dx = b.x - a.x;
        let dy = b.y - a.y;
        if (Math.abs(dx) >= minDist || Math.abs(dy) >= minDist) continue;
        let dist = Math.hypot(dx, dy);
        if (dist >= minDist) continue;

        if (dist < 0.001) {
          const angle = ((a.id * 2654435761 + b.id * 1597334677) % 360) * (Math.PI / 180);
          dx = Math.cos(angle);
          dy = Math.sin(angle);
          dist = 1;
        }

        const overlap = (minDist - dist) * 0.52;
        const nx = dx / dist;
        const ny = dy / dist;

        const nextAx = clamp(a.x - nx * overlap, 24, CANVAS_WIDTH - 24);
        const nextAy = clamp(a.y - ny * overlap, NORTH_LAND_MIN_Y, CANVAS_HEIGHT - 24);
        const nextBx = clamp(b.x + nx * overlap, 24, CANVAS_WIDTH - 24);
        const nextBy = clamp(b.y + ny * overlap, NORTH_LAND_MIN_Y, CANVAS_HEIGHT - 24);

        if (!isPointInRiverWater(nextAx, nextAy, bridgeX)) {
          a.x = nextAx;
          a.y = nextAy;
        }
        if (!isPointInRiverWater(nextBx, nextBy, bridgeX)) {
          b.x = nextBx;
          b.y = nextBy;
        }
      }
    }
  }
}

function tickAnimals(state: SimulationState, dt: number): void {
  const guardians = state.animals.filter((a) => a.type === 'dog' || a.tamed);
  const horses = state.animals.filter((a) => a.type === 'horse');
  const fishCount = state.animals.filter((a) => a.type === 'fish').length;
  const hasOperationalSchool = isBuildingOperational(state, 'school');

  // La renovación del cardumen tarda exactamente 3 días de juego (gestionada en tickSimulation)
  const desiredVisualFish = Math.min(14, Math.ceil(state.riverFishStock / 1.3));
  if (fishCount < desiredVisualFish && state.riverFishStock > 0 && Math.random() < 0.03 * state.speed) {
    createAnimal(state, 'fish');
  }

  for (const animal of state.animals) {
    if (animal.cooldown > 0) animal.cooldown = Math.max(0, animal.cooldown - dt);
    if (animal.type === 'cow') animal.milkReady = clamp(animal.milkReady + 0.06 * dt, 0, 100);
    if (animal.type === 'sheep') animal.woolReady = clamp(animal.woolReady + 0.05 * dt, 0, 100);

    if (animal.type === 'fish') {
      if (Math.abs(animal.vx) < 0.2) animal.vx = 0.38;
      animal.x += animal.vx * dt;
      animal.y += Math.sin(state.minute * 0.06 + animal.id) * 0.06 * dt;
      if (animal.x < 24 || animal.x > CANVAS_WIDTH - 24) {
        animal.vx = -animal.vx;
        animal.x = clamp(animal.x, 24, CANVAS_WIDTH - 24);
      }
      animal.y = clamp(animal.y, RIVER_TOP_Y + 10, RIVER_BOTTOM_Y - 10);
      continue;
    }

    if (animal.type === 'horse' && animal.riderId !== null) {
      const rider = state.agents.find((a) => a.id === animal.riderId);
      if (!rider) {
        animal.riderId = null;
      } else {
        animal.x = rider.x;
        animal.y = rider.y + 4;
        animal.walkFrame = rider.walkFrame;
        continue;
      }
    }

    if (isPointBlockedForAnimal(state, animal.x, animal.y, 8)) {
      const safeSpot = findNearestClearGroundSpot(state, animal.x, animal.y, 10, true);
      animal.x = safeSpot.x;
      animal.y = safeSpot.y;
    }

    if (animal.type === 'dog' || animal.tamed) {
      const predator = state.animals.find(
        (other) => other.hostile && !other.tamed && Math.hypot(other.x - animal.x, other.y - animal.y) < 130
      );
      if (predator) {
        const dx = predator.x - animal.x;
        const dy = predator.y - animal.y;
        const d = Math.hypot(dx, dy) || 1;
        const nx = animal.x + (dx / d) * 1.2 * dt;
        const ny = animal.y + (dy / d) * 1.2 * dt;
        const stepPos = resolveAnimalObstacleStep(state, animal.x, animal.y, nx, ny, 8);
        animal.x = stepPos.x;
        animal.y = stepPos.y;
        if (d < 24 && predator.cooldown <= 0) {
          predator.cooldown = 55;
          predator.vx = Math.sign(predator.x - WORLD_CENTER_X || 1) * 1.4;
          predator.vy = Math.sign(predator.y - SOUTH_CENTER_Y || -1) * 1.2;
          addLog(state, `${animal.name} ahuyentó a ${predator.name} lejos de los aldeanos.`, 'sky');
        }
        animal.walkFrame += 0.2 * dt;
        continue;
      }
    }

    if (animal.hostile && !animal.tamed) {
      const targetAgent = state.agents.find((a) => Math.hypot(a.x - animal.x, a.y - animal.y) < 110);
      if (targetAgent && animal.cooldown <= 0) {
        const guarded = guardians.some((g) => Math.hypot(g.x - targetAgent.x, g.y - targetAgent.y) < 62);
        const dx = targetAgent.x - animal.x;
        const dy = targetAgent.y - animal.y;
        const d = Math.hypot(dx, dy) || 1;
        if (!guarded) {
          const chaseSpeed = animal.type === 'wildcat' ? 0.95 : 0.72;
          const nx = animal.x + (dx / d) * chaseSpeed * dt;
          const ny = animal.y + (dy / d) * chaseSpeed * dt;
          const stepPos = resolveAnimalObstacleStep(state, animal.x, animal.y, nx, ny, 8);
          animal.x = stepPos.x;
          animal.y = stepPos.y;
          if (d < 20) {
            const canTame =
              !targetAgent.isChild &&
              targetAgent.education >= (hasOperationalSchool ? 40 : 52) &&
              Math.random() < (targetAgent.education >= 65 ? 0.85 : 0.55);

            if (canTame) {
              tameWildAnimal(state, animal, targetAgent);
            } else {
              const hasTools = targetAgent.toolsCount > 0;
              const dmg = (animal.type === 'bear' ? 18 : 11) * (hasTools ? 0.45 : 1);
              targetAgent.health = clamp(targetAgent.health - dmg, 0, 100);
              targetAgent.moodModifier = clamp(targetAgent.moodModifier - 10, -45, 45);
              const threatLabel = animal.type === 'bear' ? 'Oso pardo' : 'Gato salvaje';
              decideVillagerMajorAction(state, targetAgent, 'crisis', { threatName: threatLabel });
              addLog(
                state,
                `¡Alerta! ${animal.name} atacó a ${targetAgent.name} (-${Math.round(dmg)} salud).`,
                'rose'
              );
              if (!targetAgent.isChild && targetAgent.health > 0) {
                defendAgainstWildAnimal(state, targetAgent, animal);
              } else {
                animal.cooldown = 70;
              }
            }
          }
        }
      }
    }

    if (Math.random() < 0.02 * state.speed) {
      animal.vx = (Math.random() - 0.5) * (animal.type === 'horse' ? 1.1 : 0.65);
      animal.vy = (Math.random() - 0.5) * 0.55;
    }
    const prevX = animal.x;
    const prevY = animal.y;
    const nx = clamp(prevX + animal.vx * dt, 24, CANVAS_WIDTH - 24);
    const ny = clamp(prevY + animal.vy * dt, NORTH_LAND_MIN_Y + 4, CANVAS_HEIGHT - 24);
    const stepPos = resolveAnimalObstacleStep(state, prevX, prevY, nx, ny, 8);
    animal.x = stepPos.x;
    animal.y = stepPos.y;
    if (stepPos.blocked) {
      if (Math.abs(stepPos.x - prevX) < 0.05) animal.vx = -animal.vx;
      if (Math.abs(stepPos.y - prevY) < 0.05) animal.vy = -animal.vy;
    }
    animal.walkFrame += 0.12 * dt;
  }

  for (const agent of state.agents) {
    if (agent.isChild || agent.mountedHorseId !== null) continue;
    if (
      agent.taskType === 'caravan' ||
      agent.taskType === 'trade' ||
      agent.taskType === 'gather_iron' ||
      agent.taskType === 'gather_copper' ||
      agent.taskType === 'gather_stone' ||
      agent.taskType === 'gather_gold' ||
      agent.taskType === 'gather_silver' ||
      agent.taskType === 'store_home' ||
      agent.taskType === 'sleep'
    ) {
      const freeHorse = horses.find(
        (h) => h.riderId === null && Math.hypot(h.x - agent.x, h.y - agent.y) < 42
      );
      if (freeHorse) {
        freeHorse.riderId = agent.id;
        agent.mountedHorseId = freeHorse.id;
        agent.thought = 'Monto a caballo para trasladarme mucho más rápido.';
      }
    }
  }
}

export function tickSimulation(state: SimulationState, elapsedSeconds = 1 / 60): void {
  if (state.speed === 0) return;

  const tickStart = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const dt = 16.8 * elapsedSeconds * state.speed;
  const timing = SPEED_TIMINGS[state.speed];
  const dayRate = DAY_GAME_MINUTES / timing.daySeconds;
  const nightRate = NIGHT_GAME_MINUTES / timing.nightSeconds;

  // Temporizador real de 30 minutos para petición del Representante a la Intervención Divina
  if (!state.pendingPetition) {
    state.petitionTimerSec = Math.max(0, state.petitionTimerSec - elapsedSeconds);
    if (state.petitionTimerSec <= 0) {
      const petition = createVillagePetition(state);
      if (petition && state.qwenAutoRespondPetitions) {
        resolvePetitionWithQwen(state);
      } else {
        return;
      }
    }
  }

  if (state.lightningFlashTimer > 0) {
    state.lightningFlashTimer = Math.max(0, state.lightningFlashTimer - dt * 0.25);
  }

  if (Array.isArray(state.floatingEffects) && state.floatingEffects.length > 0) {
    for (const fx of state.floatingEffects) {
      fx.ttl -= elapsedSeconds;
      fx.y -= elapsedSeconds * 11;
    }
    state.floatingEffects = state.floatingEffects.filter((fx) => fx.ttl > 0);
  }

  // Regeneración de nodos finitos tras descansar sin sobreexplotación
  for (const r of state.resources) {
    if (r.depleted) {
      r.restTimer = Math.max(0, r.restTimer - 0.04 * dt);
      if (r.restTimer <= 0) {
        r.depleted = false;
        r.amount = r.maxAmount;
      }
    }
  }

  let remainingRealSec = elapsedSeconds;
  while (remainingRealSec > 1e-9) {
    const currentlyNight = isNightMinute(state.minute);
    const rate = currentlyNight ? nightRate : dayRate;
    const nextBoundary = currentlyNight
      ? state.minute >= NIGHT_START_MINUTE
        ? 1440
        : DAY_START_MINUTE
      : NIGHT_START_MINUTE;
    const secToBoundary = (nextBoundary - state.minute) / rate;
    const prevMinute = state.minute;
    if (remainingRealSec >= secToBoundary - 1e-9) {
      const gameMinutesPassed = Math.max(0, nextBoundary - prevMinute);
      if (state.riverFishRestTimer > 0) {
        state.riverFishRestTimer = Math.max(0, state.riverFishRestTimer - gameMinutesPassed / 1440);
        if (state.riverFishRestTimer <= 0) {
          state.riverFishStock = state.riverFishMaxStock;
          addLog(state, `El río reposó ${RIVER_FISH_RESTOCK_DAYS} días y renovó su cardumen de peces.`, 'sky');
        }
      }
      state.minute = nextBoundary;
      remainingRealSec = Math.max(0, remainingRealSec - secToBoundary);
      if (state.minute >= 1440) {
        state.minute = 0;
        state.day += 1;
        const prevAgentsById = new Map(state.agents.map((a) => [a.id, a]));
        advanceDayAging(state, (st, mother, father) => {
          const childSex: 'M' | 'F' = Math.random() < 0.5 ? 'M' : 'F';
          const childName = pickQwenBabyName(childSex, st);
          const child = createAgent(
            st.nextId++,
            childName,
            childSex,
            clamp(mother.x + 10, 30, CANVAS_WIDTH - 30),
            mother.y < RIVER_TOP_Y
              ? clamp(mother.y + 10, NORTH_LAND_MIN_Y + 6, NORTH_LAND_MAX_Y - 6)
              : clamp(mother.y + 10, SAFE_LAND_MIN_Y + 6, CANVAS_HEIGHT - 30),
            father ? `${mother.name} & ${father.name}` : mother.name,
            0
          );
          child.coins = 0;
          child.birthDay = st.day;
          child.motherId = mother.id;
          child.fatherId = father?.id ?? null;
          child.familyId = mother.familyId ?? father?.familyId;
          child.houseId = mother.houseId ?? father?.houseId ?? null;
          child.lastQwenDecision = `Qwen 2.5 eligió el nombre ${childName} al concluir embarazo de 3 días.`;
          return child;
        });

        const currentIds = new Set(state.agents.map((a) => a.id));
        for (const [prevId, prevAgent] of prevAgentsById.entries()) {
          if (!currentIds.has(prevId)) {
            const cause = prevAgent.illness ? `por ${prevAgent.illness.name}` : `a los ${prevAgent.ageYears} años`;
            onAgentDeathExpansionHook(state, prevAgent, cause);
          }
        }
        for (const agent of state.agents) {
          if (!prevAgentsById.has(agent.id)) {
            const mother = (agent.motherId ? prevAgentsById.get(agent.motherId) : undefined) ?? agent;
            const father = agent.fatherId ? (prevAgentsById.get(agent.fatherId) ?? null) : null;
            onNewbornExpansionHook(state, agent, mother, father);
          }
        }
        runDailyCivilizationPipeline(state);

        // Tormenta eléctrica espontánea si el clima es thunderstorm
        if (state.weather === 'thunderstorm' && Math.random() < 0.55) {
          triggerLightningStorm(state);
        }

        if (!state.resourcesPaused && state.resources.length < 75) {
          const spawnCount = state.season === 'Invierno' ? 3 : 5;
          const types: ResourceNode['type'][] = [
            'food',
            'wood',
            'pine_wood',
            'maple_wood',
            'oak_wood',
            'stone',
            'copper',
            'iron',
            'silver',
            'gold',
            'coins',
          ];
          for (let i = 0; i < spawnCount; i++) {
            const t =
              (state.weather === 'drought' || state.season === 'Invierno') && i % 3 === 0
                ? 'stone'
                : types[(state.day + i) % types.length];
            spawnResource(
              state,
              t,
              pickBiasedResourceX(t),
              i % 3 === 0
                ? NORTH_LAND_MIN_Y + 26 + Math.random() * (NORTH_LAND_MAX_Y - NORTH_LAND_MIN_Y - 52)
                : SAFE_LAND_MIN_Y + 20 + Math.random() * (CANVAS_HEIGHT - SAFE_LAND_MIN_Y - 64)
            );
          }
        }
      }
    } else {
      const gameMinutesPassed = Math.max(0, rate * remainingRealSec);
      if (state.riverFishRestTimer > 0) {
        state.riverFishRestTimer = Math.max(0, state.riverFishRestTimer - gameMinutesPassed / 1440);
        if (state.riverFishRestTimer <= 0) {
          state.riverFishStock = state.riverFishMaxStock;
          addLog(state, `El río reposó ${RIVER_FISH_RESTOCK_DAYS} días y renovó su cardumen de peces.`, 'sky');
        }
      }
      state.minute += gameMinutesPassed;
      remainingRealSec = 0;
    }
  }
  const isNight = isNightMinute(state.minute);

  // Impacto de incendios activos sobre estructuras cercanas
  if (state.fires.length > 0) {
    for (const f of state.fires) {
      f.intensity = clamp(f.intensity + 0.02 * dt, 20, 100);
      for (const h of state.houses) {
        if (Math.hypot(h.x - f.x, h.y - f.y) < 38) {
          h.durability = clamp(h.durability - 0.03 * dt, 5, 100);
        }
      }
      for (const b of state.specialBuildings) {
        if (Math.hypot(b.x - f.x, b.y - f.y) < 42) {
          b.durability = clamp(b.durability - 0.03 * dt, 5, 100);
        }
      }
    }
  }

  // Tormenta eléctrica en tiempo real: ocasionales rayos + fuego
  if (
    state.weather === 'thunderstorm' &&
    state.fires.length < 3 &&
    Math.random() < 0.035 * elapsedSeconds * state.speed
  ) {
    triggerLightningStorm(state);
  }

  if (
    !state.resourcesPaused &&
    state.weather === 'rain' &&
    Math.random() < 0.25 * elapsedSeconds * state.speed &&
    state.resources.length < 70
  ) {
    const rainNorth = Math.random() < 0.25;
    spawnResource(
      state,
      'food',
      30 + Math.random() * (FOREST_MAX_X - 50),
      rainNorth
        ? NORTH_LAND_MIN_Y + 22 + Math.random() * (NORTH_LAND_MAX_Y - NORTH_LAND_MIN_Y - 44)
        : SAFE_LAND_MIN_Y + 18 + Math.random() * (CANVAS_HEIGHT - SAFE_LAND_MIN_Y - 64)
    );
  }

  syncSpecialBuildingStaff(state);
  ensureQwenControlledRepresentative(state);
  const totalElapsedGameMinutes = state.day * 1440 + state.minute;
  const lastRepMin = state.representativeLastActedMinute ?? 0;
  const aiCfg = ensureAIConfig(state);
  const aiExternalActive = isExternalAIActive(aiCfg, state.ollama);
  if (totalElapsedGameMinutes - lastRepMin >= 60 || totalElapsedGameMinutes < lastRepMin) {
    state.representativeLastActedMinute = totalElapsedGameMinutes;
    runQwenRepresentativeAutonomousTurn(state);
    if (aiExternalActive) {
      void runOllamaRepresentativeGovernance(state);
    }
  }
  tickAnimals(state, dt);

  const seasonGrowthMult =
    state.season === 'Primavera'
      ? 1.35
      : state.season === 'Verano'
        ? 1.1
        : state.season === 'Otoño'
          ? 0.9
          : 0.35;
  const weatherGrowthMult = state.weather === 'rain' || state.weather === 'thunderstorm' ? 1.25 : state.weather === 'drought' ? 0.5 : 1;
  for (const plot of state.farms) {
    plot.growth = clamp(plot.growth + 0.045 * seasonGrowthMult * weatherGrowthMult * dt, 0, 100);
  }

  const hasInfirmary = isBuildingOperational(state, 'infirmary');
  const hasSchool = isBuildingOperational(state, 'school');
  const hasBank = isBuildingOperational(state, 'bank');
  const market = state.specialBuildings.find((b) => b.type === 'market' && b.isOperational);
  const bakery = state.specialBuildings.find((b) => b.type === 'bakery' && b.isOperational);
  const forge = state.specialBuildings.find((b) => b.type === 'forge' && b.isOperational);
  const apothecary = state.specialBuildings.find((b) => b.type === 'apothecary' && b.isOperational);
  const carpentry = state.specialBuildings.find((b) => b.type === 'carpentry' && b.isOperational);
  const depot = state.specialBuildings.find((b) => b.type === 'general_depot' && b.isOperational) ?? null;
  const bankBuilding = state.specialBuildings.find((b) => b.type === 'bank' && b.isOperational);
  const schoolBuilding = state.specialBuildings.find((b) => b.type === 'school' && b.isOperational);
  const universityBuilding = state.specialBuildings.find((b) => b.type === 'university' && b.isOperational);
  const hasUniversity = Boolean(universityBuilding);
  const hasSheepWool = state.animals.some((a) => a.type === 'sheep');

  const deadIds: number[] = [];
  const currentBridgeX = isBridgePassable(state) ? state.bridge!.x : null;

  for (const agent of state.agents) {
    // Desatasco por ventana de desplazamiento: ignora agentes en reposo o ya dentro del radio del edificio/objetivo.
    const activeDest = getTaskDestination(state, agent);
    const atDestination =
      activeDest !== null &&
      Math.hypot(activeDest.x - agent.x, activeDest.y - agent.y) <= activeDest.arrivalRadius;
    const prevPos = agentLastPositions.get(agent.id);
    if (prevPos) {
      if ((agent.taskType === 'sleep' && atDestination) || agent.taskType === 'idle' || agent.taskType === 'eat' || atDestination) {
        prevPos.anchorX = agent.x;
        prevPos.anchorY = agent.y;
        prevPos.windowTicks = 0;
        prevPos.stuckTicks = 0;
      } else {
        prevPos.windowTicks += 1;
        const netMoved = Math.hypot(agent.x - prevPos.anchorX, agent.y - prevPos.anchorY);
        if (netMoved >= 6) {
          prevPos.anchorX = agent.x;
          prevPos.anchorY = agent.y;
          prevPos.windowTicks = 0;
          prevPos.stuckTicks = 0;
        } else if (prevPos.windowTicks >= 30) {
          prevPos.windowTicks = 0;
          prevPos.anchorX = agent.x;
          prevPos.anchorY = agent.y;
          prevPos.stuckTicks += 1;
          if (prevPos.stuckTicks === 1) {
            const spot = findNearestClearGroundSpot(state, agent.x, agent.y, 12, true);
            const distSpot = Math.hypot(spot.x - agent.x, spot.y - agent.y);
            if (distSpot > 2 && distSpot < 36 && !isPointInRiverWater(spot.x, spot.y, currentBridgeX)) {
              agent.x = spot.x;
              agent.y = spot.y;
              prevPos.anchorX = spot.x;
              prevPos.anchorY = spot.y;
            }
          } else if (prevPos.stuckTicks >= 2) {
            prevPos.stuckTicks = 0;
            if (agent.taskType === 'sleep') {
              const spot = findNearestClearGroundSpot(state, agent.x, agent.y, 18, true);
              if (!isPointInRiverWater(spot.x, spot.y, currentBridgeX)) {
                agent.x = spot.x;
                agent.y = spot.y;
                prevPos.anchorX = spot.x;
                prevPos.anchorY = spot.y;
              }
              agent.taskTimer = 0;
            } else {
              agent.taskTimer = 0;
              agent.taskTargetId = null;
              agent.thought = 'No avanzo; buscaré otra tarea o camino.';
            }
          }
        }
      }
    } else {
      agentLastPositions.set(agent.id, { anchorX: agent.x, anchorY: agent.y, windowTicks: 0, stuckTicks: 0 });
    }

    const onLitRoad = isNearRoad(state.roads, agent.x, agent.y);
    const nightLightingShield = isNight && onLitRoad ? 0.6 : 1;
    const hungerRate =
      (state.weather === 'drought' ? 0.0046 : 0.0028) *
      (state.season === 'Invierno' ? 1.15 : 1) *
      (isLawActive(state, 'winter_rationing') ? 0.8 : 1);
    const homelessEnergyPenalty = agent.houseId === null ? 1.55 : 1;
    const energyRate =
      (state.weather === 'storm' || state.weather === 'thunderstorm' ? 0.0045 : 0.0028) *
      nightLightingShield *
      homelessEnergyPenalty;

    agent.hunger = clamp(agent.hunger + hungerRate * dt, 0, 100);
    agent.energy = clamp(agent.energy - energyRate * dt, 0, 100);

    // Sin casa no pueden descansar: salud y energía bajan continuamente de noche
    if (agent.houseId === null && isNight) {
      agent.energy = clamp(agent.energy - 0.014 * dt, 0, 100);
      agent.health = clamp(agent.health - 0.012 * dt, 0, 100);
    }

    if (agent.talkingTimer > 0) agent.talkingTimer = Math.max(0, agent.talkingTimer - dt);
    if (agent.reproductionCooldown > 0) agent.reproductionCooldown = Math.max(0, agent.reproductionCooldown - dt);
    if (agent.moodModifier !== 0) {
      const decay = 0.004 * dt;
      agent.moodModifier =
        Math.abs(agent.moodModifier) <= decay ? 0 : agent.moodModifier - Math.sign(agent.moodModifier) * decay;
    }

    if (agent.isSick) {
      const house = state.houses.find((h) => h.id === agent.houseId);
      const dangerFactor = (agent.illness?.dangerPct ?? 30) / 40;
      const decay =
        (house ? 0.014 : 0.036) *
        dangerFactor *
        (hasInfirmary && !agent.illness?.incurable ? 0.5 : 1) *
        (apothecary && !agent.illness?.incurable ? 0.8 : 1);
      agent.health = clamp(agent.health - decay * dt, 0, 100);
    } else {
      if (agent.hunger < 50 && agent.houseId !== null) {
        agent.health = clamp(agent.health + (hasInfirmary ? 0.02 : 0.012) * dt, 0, 100);
      }
      const stormExposure =
        (state.weather === 'storm' || state.weather === 'thunderstorm') && agent.houseId === null ? 0.015 : 0;
      const winterExposure =
        state.season === 'Invierno' && agent.houseId === null ? (hasSheepWool ? 0.005 : 0.012) : 0;
      const hungerExposure = agent.hunger > 85 ? 0.015 : 0;
      const homelessExposure = agent.houseId === null ? (isNight ? 0.004 : 0.0003) : 0;
      if (
        Math.random() <
        (stormExposure + winterExposure + hungerExposure + homelessExposure) *
          nightLightingShield *
          elapsedSeconds *
          state.speed
      ) {
        const disease = contractDiseaseForAgent(state, agent);
        decideVillagerMajorAction(state, agent, 'crisis');
        addLog(state, `${agent.name} contrajo ${disease.name}.`, 'amber');
      }
    }

    if (agent.hunger > 92) {
      agent.health = clamp(agent.health - 0.04 * dt, 0, 100);
    }

    if (agent.health <= 0) {
      deadIds.push(agent.id);
      addLog(state, `${agent.name} (${agent.ageYears} años) no resistió y falleció.`, 'rose');
      pushSoundCue(state, 'sadness');
      continue;
    }

    if (agent.hunger > 65 && agent.inv.food > 0) {
      agent.inv.food -= 1;
      agent.hunger = Math.max(0, agent.hunger - 40);
    }

    const prodMult = clamp(state.divineMultipliers?.production ?? 1, 0.25, 25);
    const learnMult = clamp(state.divineMultipliers?.learning ?? 1, 0.25, 25);
    const workMult = getEmotionWorkMultiplier(agent.emotion) * getTraitWorkMultiplier(agent);
    agent.taskTimer -= dt * workMult;
    const sleepHouse = agent.houseId !== null ? state.houses.find((h) => h.id === agent.houseId) : null;
    if (
      isNight &&
      agent.taskType !== 'sleep' &&
      sleepHouse &&
      canAgentRest(agent) &&
      isSameBankOrBridge(state, agent, sleepHouse.y + 12)
    ) {
      agent.taskTimer = 0;
    }
    if (agent.taskTimer <= 0) {
      const commitTicks = agent.taskCommitTicks ?? 0;
      const destNow = getTaskDestination(state, agent);
      const stillTraveling =
        destNow !== null && Math.hypot(destNow.x - agent.x, destNow.y - agent.y) > destNow.arrivalRadius;
      const maxCommitTicks = stillTraveling ? 30 : 6;
      if (
        !shouldInterruptTask(state, agent, isNight) &&
        isTaskStillPursuable(state, agent, isNight) &&
        commitTicks < maxCommitTicks
      ) {
        agent.taskCommitTicks = commitTicks + 1;
        agent.taskTimer = 28;
      } else {
        chooseNextTask(state, agent, isNight);
      }
    }

    const roadBoost = onLitRoad ? 1.35 : 1;
    const horseBoost = agent.mountedHorseId !== null ? 1.85 : 1;
    const toolBoost = agent.toolsCount > 0 ? 1.15 : 1;
    const moveSpeed =
      (agent.isSick ? 0.5 : agent.isElder ? 0.65 : 1.0) *
      (state.policies.workFocus ? 1.12 : 1) *
      workMult *
      roadBoost *
      horseBoost *
      toolBoost;

    // Caminos creados orgánicamente SOLO si los aldeanos lo ven necesario
    if (Math.random() < 0.012 * state.speed && agent.taskType !== 'idle' && agent.taskType !== 'sleep') {
      tryOrganicRoadConstruction(state, agent);
    }

    switch (agent.taskType) {
      case 'sleep': {
        const house = state.houses.find((h) => h.id === agent.houseId);
        if (!house || !canAgentRest(agent) || !isSameBankOrBridge(state, agent, house.y + 12)) {
          // Sin casa alcanzable NO puede descansar
          agent.taskTimer = 0;
          break;
        }
        const dist = moveTowards(agent, house.x, house.y + 12, moveSpeed, dt, currentBridgeX, state);
        agent.activity = dist <= 22 ? getConciseTaskLabel('sleep') : 'Yendo a dormir a casa';
        if (dist <= 22) {
          if (agent.mountedHorseId !== null) {
            const horse = state.animals.find((a) => a.id === agent.mountedHorseId);
            if (horse) horse.riderId = null;
            agent.mountedHorseId = null;
          }
          if (agent.hunger >= 62) {
            if (agent.breadCount > 0) {
              agent.breadCount -= 1;
              agent.hunger = Math.max(0, agent.hunger - 52);
            } else if (agent.milkCount > 0) {
              agent.milkCount -= 1;
              agent.hunger = Math.max(0, agent.hunger - 34);
            } else if (agent.inv.food > 0) {
              agent.inv.food -= 1;
              agent.hunger = Math.max(0, agent.hunger - 42);
            } else if (withdrawResourceFromHouse(agent, house, 'food', 1) > 0) {
              agent.inv.food -= 1;
              agent.hunger = Math.max(0, agent.hunger - 40);
            }
          }
          const regen = 0.24 + house.level * 0.05 + (house.size === 'large' ? 0.06 : 0);
          agent.energy = clamp(agent.energy + regen * dt, 0, 100);
          const elderCap =
            agent.ageYears >= 92 ? 48 : agent.ageYears >= 85 ? 72 : 100;
          if (agent.health < elderCap) {
            agent.health = clamp(agent.health + (isNight ? 0.08 : 0.04) * dt, 0, elderCap);
          }
          depositResourcesToHouse(agent, house, 'surplus', depot);
          if (
            agent.isSick &&
            !agent.illness?.incurable &&
            Math.random() < (hasInfirmary ? 0.022 : isNight ? 0.012 : 0.005) * state.speed
          ) {
            agent.isSick = false;
            agent.illness = null;
            agent.illnessName = null;
            agent.health = clamp(agent.health + 28, 0, 100);
            agent.thought = 'Descansar en mi vivienda me ayudó a recuperarme.';
          }
        }
        break;
      }
      case 'extinguish_fire': {
        const fire =
          state.fires.find((f) => f.id === agent.taskTargetId && isSameBankOrBridge(state, agent, f.y)) ??
          state.fires.find((f) => isSameBankOrBridge(state, agent, f.y));
        if (!fire) {
          agent.taskTimer = 0;
          break;
        }
        const dist = moveTowards(agent, fire.x, fire.y, moveSpeed * 1.15, dt, currentBridgeX, state);
        if (dist <= 24) {
          extinguishFire(state, fire.id, agent);
          agent.taskTimer = 0;
        }
        break;
      }
      case 'repair_building': {
        const repairSpot = findReachableRepairTarget(state, agent);
        if (!repairSpot) {
          agent.taskTimer = 0;
          break;
        }
        const dist = moveTowards(agent, repairSpot.x, repairSpot.y, moveSpeed, dt, currentBridgeX, state);
        if (dist <= 26 && agent.taskTimer <= 6) {
          const repCount = repairDamagedStructures(state, agent);
          if (repCount > 0) {
            pushFloatingEffect(state, agent.x, agent.y - 10, '🔧 Reparado', '#38bdf8');
          }
          agent.taskTimer = 0;
        }
        break;
      }
      case 'caravan': {
        const targetDest = [market, forge, depot].find((b) => b && isSameBankOrBridge(state, agent, b.y + 10));
        if (!targetDest) {
          agent.taskTimer = 0;
          break;
        }
        const dist = moveTowards(agent, targetDest.x, targetDest.y + 10, moveSpeed * 1.1, dt, currentBridgeX, state);
        if (dist <= 26 && agent.taskTimer <= 6) {
          if (depot) depositMaterialsToBuilding(agent, depot, 'surplus');
          const gain = mintBackedCoins(state, 5);
          agent.coins += gain;
          advanceJobMastery(agent, 'Comerciante', 3);
          agent.thought = 'Completé una caravana de transporte entre zonas.';
          agent.taskTimer = 0;
        }
        break;
      }
      case 'deliver_materials': {
        const builder =
          (agent.taskTargetId !== null
            ? state.agents.find((b) => b.id === agent.taskTargetId && b.job === 'Constructor' && !b.isChild)
            : null) ??
          state.agents.find((b) => b.id !== agent.id && b.job === 'Constructor' && !b.isChild);
        if (!builder || !isSameBankOrBridge(state, agent, builder.y)) {
          agent.taskTimer = 0;
          break;
        }
        const dist = moveTowards(agent, builder.x, builder.y, moveSpeed * 1.05, dt, currentBridgeX, state);
        if (dist <= 26) {
          const moved = transferMaterialsToConstructor(state, agent, builder);
          if (moved > 0) {
            agent.education = clamp(agent.education + 0.4, 0, 100);
            syncAgentSkills(agent);
            pushFloatingEffect(state, builder.x, builder.y - 12, `+${moved} 📦`, '#38bdf8');
          }
          agent.taskTimer = 0;
        }
        break;
      }
      case 'store_home': {
        const rawHouse = state.houses.find((h) => h.id === agent.houseId);
        const house = rawHouse && isSameBankOrBridge(state, agent, rawHouse.y + 10) ? rawHouse : null;
        const reachDepot = depot && isSameBankOrBridge(state, agent, depot.y + 10) ? depot : null;
        const goDepotFirst =
          Boolean(reachDepot) &&
          getAgentSurplusConstructionMaterials(agent) >= 2 &&
          agent.inv.food <= 2;
        const destX = goDepotFirst && reachDepot ? reachDepot.x : house ? house.x : reachDepot ? reachDepot.x : agent.x;
        const destY = goDepotFirst && reachDepot ? reachDepot.y + 10 : house ? house.y + 10 : reachDepot ? reachDepot.y + 10 : agent.y;
        if (!house && !reachDepot) {
          agent.taskTimer = 0;
          break;
        }
        const dist = moveTowards(agent, destX, destY, moveSpeed, dt, currentBridgeX, state);
        if (dist <= 24) {
          let moved = 0;
          if (house) moved += depositResourcesToHouse(agent, house, 'surplus', reachDepot);
          else if (reachDepot) moved += depositMaterialsToBuilding(agent, reachDepot, 'surplus');
          if (moved > 0) {
            agent.thought = `Resguardé ${moved} bienes en mi hogar y el Depósito.`;
          }
          agent.taskTimer = 0;
        }
        break;
      }
      case 'craft_tools': {
        const candidateWorkshop = forge ?? carpentry;
        const targetWorkshop =
          candidateWorkshop && isSameBankOrBridge(state, agent, candidateWorkshop.y + 10) ? candidateWorkshop : null;
        const tx = targetWorkshop ? targetWorkshop.x : agent.x;
        const ty = targetWorkshop ? targetWorkshop.y + 10 : agent.y;
        const dist = targetWorkshop ? moveTowards(agent, tx, ty, moveSpeed, dt, currentBridgeX, state) : 0;
        if (dist <= 24 && agent.taskTimer <= 5) {
          if ((agent.energy < 38 || agent.education < 35) && state.fires.length < 3 && Math.random() < 0.04) {
            spawnFire(state, agent.x, agent.y, `Error accidental de ${agent.name} en la forja`, targetWorkshop ? 'special' : 'forest', targetWorkshop?.id);
          } else {
            craftToolsForAgent(state, agent);
          }
          agent.taskTimer = 0;
        }
        break;
      }
      case 'manage_building': {
        const b = state.specialBuildings.find((item) => item.id === agent.assignedBuildingId);
        if (!b || !isSameBankOrBridge(state, agent, b.y)) {
          agent.taskTimer = 0;
          break;
        }
        // Dueño exclusivo en comercios/muelle/banco/taller: si no es dueño y ya tiene dueño otro, buscar otro local
        if (b.ownerId !== null && b.ownerId !== agent.id && (b.category === 'commerce' || b.type === 'dock')) {
          agent.assignedBuildingId = null;
          agent.taskTimer = 0;
          break;
        }
        const targetX = b.type === 'dock' ? b.x + 14 : b.x;
        const targetY = b.type === 'dock' ? b.y - 10 : b.y + 12;
        const dist = moveTowards(agent, targetX, targetY, moveSpeed, dt, currentBridgeX, state);
        if (dist <= 26 && agent.taskTimer <= 5) {
          const eff = b.efficiencyMultiplier ?? 1;
          if (!b.isOperational || eff <= 0) {
            agent.thought = `${b.name} está inoperativo por deuda de mantenimiento o deterioro.`;
            agent.taskTimer = 0;
            break;
          }
          if ((b.type === 'forge' || b.type === 'bakery') && (agent.energy < 35 || agent.education < 28) && state.fires.length < 3 && Math.random() < 0.025) {
            spawnFire(state, b.x, b.y, `Error accidental de ${agent.name} en ${b.name}`, 'special', b.id);
          }
          advanceJobMastery(agent, agent.job, 2);
          const competitors = getCompetingBuildingCount(state, b.type);
          const competitionFactor = (1 / (1 + 0.35 * (competitors - 1))) * eff;
          if (b.type === 'bank') {
            if (agent.inv.gold > 0) {
              b.storage.gold += agent.inv.gold;
              agent.inv.gold = 0;
            }
            if (agent.inv.silver > 0) {
              b.storage.silver += agent.inv.silver;
              agent.inv.silver = 0;
            }
            const earned = mintBackedCoins(state, Math.max(0, Math.round(5 * competitionFactor)));
            agent.coins += earned;
            b.storage.coins += mintBackedCoins(state, Math.round(3 * eff));
            if (state.loans.length < 3 && Math.random() < 0.25) {
              const needyBuilder = state.agents.find(
                (x) => !x.isChild && (x.job === 'Constructor' || x.job === 'Carpintero') && x.coins < 20
              );
              if (needyBuilder) grantBankLoan(state, needyBuilder, 12, 'obras civiles');
            }
          } else {
            const reward = Math.max(0, Math.round(4 * competitionFactor));
            agent.coins += mintBackedCoins(state, reward);
            const kBase = b.type === 'university' ? 3.5 : b.type === 'school' ? 2 : 1;
            state.knowledge += kBase * eff;
            if (b.type === 'school' || b.type === 'university') {
              agent.education = clamp(agent.education + (b.type === 'university' ? 3 : 2) * eff, 0, 100);
              syncAgentSkills(agent);
            }
            if (b.type === 'general_depot') {
              depositMaterialsToBuilding(agent, b, 'surplus');
            }
          }
          agent.taskTimer = 0;
        }
        break;
      }
      case 'fish_river': {
        if (isLawActive(state, 'ban_fishing')) {
          enforceLawViolation(state, agent, 'ban_fishing');
          agent.taskTimer = 0;
          break;
        }
        // Respetar dueño exclusivo: si existe un muelle alcanzable libre/propio úsalo, si no pesca en su propia ribera
        const myDock =
          state.specialBuildings.find(
            (b) => b.type === 'dock' && b.isOperational && b.ownerId === agent.id && isSameBankOrBridge(state, agent, b.y)
          ) ??
          state.specialBuildings.find(
            (b) => b.type === 'dock' && b.isOperational && b.ownerId === null && isSameBankOrBridge(state, agent, b.y)
          );
        const rawBankX = currentBridgeX ? currentBridgeX + 76 : clamp(agent.x, FOREST_MAX_X + 40, MOUNTAIN_MIN_X - 40);
        const blockedByOtherDock =
          !myDock && state.specialBuildings.some((b) => b.type === 'dock' && Math.abs(b.x - rawBankX) < 55);
        const tx = myDock ? myDock.x + 14 : blockedByOtherDock ? clamp(rawBankX + 120, FOREST_MAX_X + 40, MOUNTAIN_MIN_X - 40) : rawBankX;
        const ty = myDock ? myDock.y - 10 : agent.y < RIVER_TOP_Y ? RIVER_TOP_Y - 14 : RIVER_BOTTOM_Y + 14;
        const dist = moveTowards(agent, tx, ty, moveSpeed, dt, currentBridgeX, state);
        if (dist <= 22 && agent.taskTimer <= 6) {
          if (state.riverFishStock <= 0) {
            agent.thought = 'El río quedó sin peces; hay que dejar descansar el cauce.';
            agent.taskTimer = 0;
            break;
          }
          const fish = state.animals.find((a) => a.type === 'fish');
          if (fish) {
            state.animals = state.animals.filter((a) => a.id !== fish.id);
          }
          state.riverFishStock = Math.max(0, state.riverFishStock - 1);
          if (state.riverFishStock === 0) {
            state.riverFishRestTimer = RIVER_FISH_RESTOCK_DAYS;
            addLog(
              state,
              `Pesca sobreexplotada: el río entró en reposo de ${RIVER_FISH_RESTOCK_DAYS} días para renovar peces.`,
              'amber'
            );
          }
          agent.inv.food += myDock ? 2 : 1;
          pushFloatingEffect(state, agent.x, agent.y - 10, myDock ? '+2 🐟' : '+1 🐟', '#38bdf8');
          const dockBonus = myDock ? Math.max(2, Math.round(4 / getCompetingBuildingCount(state, 'dock'))) : 1;
          agent.coins += mintBackedCoins(state, dockBonus);
          advanceJobMastery(agent, 'Pescador', 3);
          agent.education = clamp(agent.education + 0.5, 0, 100);
          syncAgentSkills(agent);
          state.knowledge += 1;
          addLog(state, `${agent.name} pescó en el río (+${myDock ? 2 : 1} comida · stock río: ${state.riverFishStock}/${state.riverFishMaxStock}).`, 'sky');
          agent.taskTimer = 0;
        }
        break;
      }
      case 'tend_livestock': {
        const target = state.animals.find((a) => a.id === agent.taskTargetId);
        if (!target || !isSameBankOrBridge(state, agent, target.y)) {
          agent.taskTimer = 0;
          break;
        }
        const dist = moveTowards(agent, target.x, target.y, moveSpeed, dt, currentBridgeX, state);
        if (dist <= 22) {
          if (target.type === 'cow' && target.milkReady >= 50) {
            target.milkReady = 0;
            agent.milkCount += 2;
            agent.coins += mintBackedCoins(state, 3);
            pushFloatingEffect(state, agent.x, agent.y - 10, '+2 🥛', '#f8fafc');
            addLog(state, `${agent.name} ordeñó a ${target.name} (+2 leche).`, 'emerald');
          } else if (target.type === 'sheep' && target.woolReady >= 50) {
            target.woolReady = 0;
            agent.coins += mintBackedCoins(state, 4);
            agent.moodModifier = clamp(agent.moodModifier + 4, -45, 45);
            pushFloatingEffect(state, agent.x, agent.y - 10, '+4 💰', '#facc15');
          } else if (target.type === 'chicken') {
            agent.inv.food += 1;
            agent.coins += mintBackedCoins(state, 1);
            pushFloatingEffect(state, agent.x, agent.y - 10, '+1 🥚', '#fde68a');
          }
          advanceJobMastery(agent, 'Agricultor', 2);
          agent.education = clamp(agent.education + 0.4, 0, 100);
          syncAgentSkills(agent);
          agent.taskTimer = 0;
        }
        break;
      }
      case 'gather_food':
      case 'gather_wood':
      case 'gather_stone':
      case 'gather_copper':
      case 'gather_iron':
      case 'gather_gold':
      case 'gather_silver': {
        const target = state.resources.find((r) => r.id === agent.taskTargetId);
        if (!target || !isResourceAccessibleForAgent(agent, target) || !isSameBankOrBridge(state, agent, target.y)) {
          agent.taskTimer = 0;
          break;
        }
        if (target.type === 'gold' && isLawActive(state, 'ban_mine_gold')) {
          enforceLawViolation(state, agent, 'ban_mine_gold');
          agent.taskTimer = 0;
          break;
        }
        const dist = moveTowards(agent, target.x, target.y, moveSpeed, dt, currentBridgeX, state);
        if (dist <= 14) {
          const bonusYield = Math.max(1, Math.round((agent.toolsCount > 0 ? 2 : 1) * prodMult));
          target.amount = Math.max(0, target.amount - 1);
          trackNaturalProgress(state, 'resourcesGathered', bonusYield);
          if (target.type === 'coins') {
            agent.coins += mintBackedCoins(state, 5 * bonusYield);
            pushFloatingEffect(state, agent.x, agent.y - 10, `+${5 * bonusYield} 💰`, '#facc15');
          } else if (target.type === 'pine_wood') {
            agent.inv.pineWood += bonusYield;
            agent.carpentryKnowledge = clamp(agent.carpentryKnowledge + 2, 0, 100);
            pushFloatingEffect(state, agent.x, agent.y - 10, `+${bonusYield} 🌲`, '#86efac');
          } else if (target.type === 'maple_wood') {
            agent.inv.mapleWood += bonusYield;
            agent.carpentryKnowledge = clamp(agent.carpentryKnowledge + 3, 0, 100);
            pushFloatingEffect(state, agent.x, agent.y - 10, `+${bonusYield} 🪵`, '#fdba74');
          } else if (target.type === 'oak_wood') {
            agent.inv.oakWood += bonusYield;
            agent.carpentryKnowledge = clamp(agent.carpentryKnowledge + 4, 0, 100);
            pushFloatingEffect(state, agent.x, agent.y - 10, `+${bonusYield} 🌳`, '#fbbf24');
          } else if (target.type === 'copper') {
            agent.inv.copper += bonusYield;
            agent.coins += mintBackedCoins(state, forge ? 4 : 2);
            pushFloatingEffect(state, agent.x, agent.y - 10, `+${bonusYield} 🟠`, '#fb923c');
          } else if (target.type === 'gold') {
            agent.inv.gold += bonusYield;
            recalculateEconomyReserve(state);
            agent.coins += mintBackedCoins(state, hasBank ? 8 : 5);
            pushFloatingEffect(state, agent.x, agent.y - 10, `+${bonusYield} 🥇`, '#facc15');
            addLog(state, `${agent.name} extrajo Oro 🥇 de la montaña (+${bonusYield}).`, 'amber');
          } else if (target.type === 'silver') {
            agent.inv.silver += bonusYield;
            recalculateEconomyReserve(state);
            agent.coins += mintBackedCoins(state, hasBank ? 5 : 3);
            pushFloatingEffect(state, agent.x, agent.y - 10, `+${bonusYield} 🥈`, '#e2e8f0');
          } else {
            agent.inv[target.type] += bonusYield;
            agent.coins += mintBackedCoins(state, target.type === 'iron' ? (forge ? 5 : 3) : 1);
            const icon = target.type === 'food' ? '🍎' : target.type === 'wood' ? '🪵' : '🪨';
            pushFloatingEffect(state, agent.x, agent.y - 10, `+${bonusYield} ${icon}`, '#cbd5e1');
          }

          if (target.type === 'wood' && agent.job === 'Carpintero') {
            agent.carpentryKnowledge = clamp(agent.carpentryKnowledge + 2, 0, 100);
          }
          const eduGain =
            target.type === 'gold' || target.type === 'silver' || target.type === 'iron'
              ? 0.85
              : target.type === 'stone' || target.type === 'copper' || target.type === 'pine_wood'
                ? 0.65
                : 0.45;
          agent.education = clamp(agent.education + eduGain, 0, 100);
          syncAgentSkills(agent);
          advanceJobMastery(agent, agent.job, 2);
          state.knowledge +=
            target.type === 'gold' || target.type === 'silver' || target.type === 'iron'
              ? 3
              : target.type === 'stone' || target.type === 'copper'
                ? 2
                : 1;
          if (target.amount <= 0) {
            // Recurso finito sobreexplotado: entra en reposo para renovarse luego
            target.depleted = true;
            target.restTimer = 28;
          }
          agent.taskTimer = Math.min(agent.taskTimer, 6);
        }
        break;
      }
      case 'farm_crops': {
        const plot = state.farms.find((f) => f.id === agent.taskTargetId) ?? state.farms[0];
        if (!plot || !isFarmReachable(state, agent, plot)) {
          agent.taskTimer = 0;
          break;
        }
        const dist = moveTowards(agent, plot.x, plot.y, moveSpeed, dt, currentBridgeX, state);
        if (dist <= 18) {
          if (plot.growth >= 90) {
            plot.growth = 15;
            const harvestBonus = plot.size === 'large' ? 5 : plot.size === 'medium' ? 4 : 3;
            agent.inv.food += harvestBonus;
            agent.coins += mintBackedCoins(state, 2);
            advanceJobMastery(agent, 'Agricultor', 3);
            agent.education = clamp(agent.education + 0.7, 0, 100);
            syncAgentSkills(agent);
            state.knowledge += 2;
            pushFloatingEffect(state, plot.x, plot.y - 10, `+${harvestBonus} 🌾`, '#facc15');
            addLog(state, `${agent.name} cosechó ${plot.cropName} (+${harvestBonus} raciones).`, 'emerald');
            pushSoundCue(state, 'celebration');
            agent.taskTimer = 0;
          } else {
            plot.growth = clamp(plot.growth + 0.14 * dt, 0, 100);
          }
        }
        break;
      }
      case 'build_house':
      case 'upgrade_house':
      case 'build_plaza':
      case 'build_bridge':
      case 'plant_farm':
      case 'build_special': {
        if (agent.job !== 'Constructor') {
          if (agent.activeConstruction) {
            cancelActiveConstruction(state, agent, `oficio ${agent.job} no constructor`);
          }
          agent.taskTimer = 0;
          break;
        }
        const ac = agent.activeConstruction;
        if (!ac) {
          agent.taskTimer = 0;
          break;
        }
        const workX = ac.x;
        const workY = ac.kind === 'bridge' && currentBridgeX === null && agent.y < RIVER_TOP_Y ? RIVER_TOP_Y - 26 : ac.y;
        const dist = moveTowards(agent, workX, workY, moveSpeed, dt, currentBridgeX, state);
        if (dist <= 44) {
          const cMode = state.divineMultipliers?.constructionMode ?? 'normal';
          const buildRate = cMode === 'instant' ? ac.totalDuration : cMode === 'accelerated' ? 2.8 : 1;
          ac.elapsed = clamp(ac.elapsed + dt * workMult * buildRate, 0, ac.totalDuration);
          if (ac.elapsed >= ac.totalDuration) {
            const doneX = ac.x;
            const doneY = ac.y;
            if (completeActiveConstruction(state, agent)) {
              if (cMode === 'instant') {
                trackDivineIntervention(state, 'instantBuildings', 1);
              }
              agent.education = clamp(agent.education + 1.2 * learnMult, 0, 100);
              syncAgentSkills(agent);
              pushFloatingEffect(state, doneX, doneY - 14, '🏠 Obra lista', '#4ade80');
            }
            agent.taskTimer = 0;
          }
        }
        break;
      }
      case 'heal_other': {
        const patient = state.agents.find((other) => other.id === agent.taskTargetId);
        if (!patient || !isSameBankOrBridge(state, agent, patient.y)) {
          agent.taskTimer = 0;
          break;
        }
        const dist = moveTowards(agent, patient.x, patient.y, moveSpeed, dt, currentBridgeX, state);
        if (dist <= 18) {
          if (patient.illness?.incurable) {
            patient.happiness = clamp(patient.happiness + 6, 0, 100);
            patient.health = clamp(patient.health + 4, 1, 100);
          } else {
            const inf = state.specialBuildings.find((b) => b.type === 'infirmary' && b.isOperational);
            let usedMedicine = false;
            if (agent.medicineCount > 0) {
              agent.medicineCount -= 1;
              usedMedicine = true;
            } else if (inf && inf.storage.medicine > 0) {
              inf.storage.medicine -= 1;
              usedMedicine = true;
            }
            const seriousDisease = (patient.illness?.dangerPct ?? 0) >= 40;
            if (usedMedicine || !seriousDisease) {
              patient.isSick = false;
              patient.illness = null;
              patient.illnessName = null;
              patient.health = clamp(patient.health + (usedMedicine ? 48 : 28), 0, 100);
              patient.happiness = clamp(patient.happiness + 10, 0, 100);
            } else {
              // Sin medicina en cuadro serio: alivio parcial sin cura mágica
              patient.health = clamp(patient.health + 12, 0, 100);
              patient.thought = 'Necesito medicina de la Botica para curarme completamente.';
            }
          }
          agentHealCooldownUntil.set(patient.id, totalElapsedGameMinutes + 180);
          agent.coins += mintBackedCoins(state, 5);
          advanceJobMastery(agent, 'Curandero', 4);
          agent.education = clamp(agent.education + 0.8, 0, 100);
          syncAgentSkills(agent);
          state.knowledge += 3;
          addLog(state, `${agent.name} atendió a ${patient.name}.`, 'emerald');
          agent.taskType = 'idle';
          agent.taskTargetId = null;
          agent.taskCommitTicks = 0;
          agent.taskTimer = 0;
        }
        break;
      }
      case 'research': {
        const rawMentor = agent.mentorId !== null ? state.agents.find((m) => m.id === agent.mentorId) : null;
        const mentor = rawMentor && isSameBankOrBridge(state, agent, rawMentor.y) ? rawMentor : null;
        const studyHall =
          (universityBuilding && isSameBankOrBridge(state, agent, universityBuilding.y) ? universityBuilding : null) ??
          (schoolBuilding && isSameBankOrBridge(state, agent, schoolBuilding.y) ? schoolBuilding : null);
        const reachablePlaza = state.plaza && isSameBankOrBridge(state, agent, state.plaza.y) ? state.plaza : null;
        const tx = mentor ? mentor.x : studyHall ? studyHall.x : reachablePlaza ? reachablePlaza.x : agent.x;
        const ty = mentor ? mentor.y : studyHall ? studyHall.y : reachablePlaza ? reachablePlaza.y : agent.y;
        const dist = moveTowards(agent, tx, ty, moveSpeed * 0.85, dt, currentBridgeX, state);
        if (dist <= 75) {
          const mentorBoost = mentor ? 1.5 : 1;
          const hallEff = studyHall ? studyHall.efficiencyMultiplier ?? 1 : 1;
          const uniMult = hasUniversity ? 1.85 : 1;
          const traitLearn = getTraitLearningMultiplier(agent);
          const kGain = (hasSchool || hasUniversity ? 0.24 * hallEff : 0.14) * dt * mentorBoost * learnMult * traitLearn * uniMult;
          state.knowledge += kGain;
          trackNaturalProgress(state, 'knowledgeGained', kGain);
          agent.education = clamp(agent.education + (hasSchool || hasUniversity ? 0.30 * hallEff : 0.20) * dt * mentorBoost * learnMult * traitLearn * uniMult, 0, 100);
          agent.constructionKnowledge = clamp(agent.constructionKnowledge + (hasSchool || hasUniversity ? 0.15 * hallEff : 0.08) * dt * mentorBoost * learnMult, 0, 100);
          if (mentor && mentor.job === 'Carpintero') {
            agent.carpentryKnowledge = clamp(agent.carpentryKnowledge + 0.16 * dt * learnMult, 0, 100);
          }
          advanceJobMastery(agent, agent.job, 0.06 * dt * learnMult * uniMult);
          syncAgentSkills(agent);
        }
        break;
      }
      case 'trade': {
        const coinNode =
          agent.taskTargetId !== null
            ? state.resources.find((r) => r.id === agent.taskTargetId && r.type === 'coins' && !r.depleted)
            : null;
        if (coinNode && isSameBankOrBridge(state, agent, coinNode.y)) {
          const cdist = moveTowards(agent, coinNode.x, coinNode.y, moveSpeed, dt, currentBridgeX, state);
          if (cdist <= 14) {
            coinNode.amount = Math.max(0, coinNode.amount - 1);
            const gained = mintBackedCoins(state, 5);
            agent.coins += gained;
            if (coinNode.amount <= 0) {
              coinNode.depleted = true;
              coinNode.restTimer = 28;
            }
            agent.taskTimer = 0;
          }
          break;
        }
        const preferredShop = findReachableTradeShop(state, agent);
        const reachablePlaza = state.plaza && isSameBankOrBridge(state, agent, state.plaza.y) ? state.plaza : null;
        if (!preferredShop && !reachablePlaza) {
          agent.taskTimer = 0;
          break;
        }
        const tx = preferredShop ? preferredShop.x : reachablePlaza!.x;
        const ty = preferredShop ? preferredShop.y : reachablePlaza!.y;
        const dist = moveTowards(agent, tx, ty, moveSpeed * 0.9, dt, currentBridgeX, state);
        if (dist <= 32 && agent.taskTimer <= 6) {
          const eff = preferredShop ? preferredShop.efficiencyMultiplier ?? 1 : 1;
          const competitors = preferredShop ? getCompetingBuildingCount(state, preferredShop.type) : 1;
          const compMult = (1 / (1 + 0.35 * (competitors - 1))) * eff;

          if (agent.job === 'Panadero' && bakery) {
            if (isLawActive(state, 'ban_trade_bread')) {
              enforceLawViolation(state, agent, 'ban_trade_bread');
            } else if ((bakery.efficiencyMultiplier ?? 1) > 0) {
              // Sección 6.B: Panadería necesita alimento real para producir pan
              const hasFood = agent.inv.food > 0 || bakery.storage.food > 0 || (depot?.storage.food ?? 0) > 0;
              if (hasFood) {
                let src = '';
                if (agent.inv.food > 0) {
                  agent.inv.food -= 1;
                  src = `Inventario (${agent.name})`;
                } else if (bakery.storage.food > 0) {
                  bakery.storage.food -= 1;
                  src = bakery.name;
                } else if (depot) {
                  depot.storage.food -= 1;
                  src = depot.name;
                }
                agent.breadCount += 2;
                agent.coins += mintBackedCoins(state, Math.max(1, Math.round(5 * compMult)));
                pushFloatingEffect(state, bakery.x, bakery.y - 16, '+2 🍞', '#fde68a');
                recordResourceOperation(state, {
                  actorName: agent.name,
                  targetName: bakery.name,
                  operationType: 'produccion',
                  materials: { food: 1 },
                  source: src,
                  result: '+2 Panes horneados',
                });
              } else {
                agent.thought = 'La Panadería necesita 1 Alimento para hornear pan.';
              }
            }
          } else if ((agent.job === 'Herrero' || agent.job === 'Artesano') && forge) {
            if ((forge.efficiencyMultiplier ?? 1) > 0) {
              // Sección 6.B: Herrería requiere 1 Cobre + 1 Hierro reales
              const hasCopper = agent.inv.copper > 0 || forge.storage.copper > 0 || (depot?.storage.copper ?? 0) > 0;
              const hasIron = agent.inv.iron > 0 || forge.storage.iron > 0 || (depot?.storage.iron ?? 0) > 0;
              if (hasCopper && hasIron) {
                if (agent.inv.copper > 0) agent.inv.copper -= 1;
                else if (forge.storage.copper > 0) forge.storage.copper -= 1;
                else if (depot) depot.storage.copper -= 1;

                if (agent.inv.iron > 0) agent.inv.iron -= 1;
                else if (forge.storage.iron > 0) forge.storage.iron -= 1;
                else if (depot) depot.storage.iron -= 1;

                agent.toolsCount += 1;
                agent.coins += mintBackedCoins(state, Math.max(2, Math.round(9 * compMult)));
                pushFloatingEffect(state, forge.x, forge.y - 16, '+1 ⚒️', '#fdba74');
                recordResourceOperation(state, {
                  actorName: agent.name,
                  targetName: forge.name,
                  operationType: 'produccion',
                  materials: { copper: 1, iron: 1 },
                  source: 'Forja / Depósito',
                  result: '+1 Herramienta forjada',
                });
                addLog(state, `${agent.name} forjó herramientas (1 Cobre + 1 Hierro) en la Herrería.`, 'amber');
              } else {
                agent.thought = 'La Herrería necesita 1 Cobre y 1 Hierro para forjar herramientas.';
              }
            }
          } else if (agent.job === 'Boticario' && apothecary) {
            if ((apothecary.efficiencyMultiplier ?? 1) > 0) {
              // Sección 6.B: Botica requiere 1 Alimento + 1 Madera para preparar medicina
              const hasFood = agent.inv.food > 0 || apothecary.storage.food > 0 || (depot?.storage.food ?? 0) > 0;
              const hasWood = agent.inv.wood > 0 || apothecary.storage.wood > 0 || (depot?.storage.wood ?? 0) > 0;
              if (hasFood && hasWood) {
                if (agent.inv.food > 0) agent.inv.food -= 1;
                else if (apothecary.storage.food > 0) apothecary.storage.food -= 1;
                else if (depot) depot.storage.food -= 1;

                if (agent.inv.wood > 0) agent.inv.wood -= 1;
                else if (apothecary.storage.wood > 0) apothecary.storage.wood -= 1;
                else if (depot) depot.storage.wood -= 1;

                agent.medicineCount += 1;
                agent.coins += mintBackedCoins(state, Math.max(2, Math.round(6 * compMult)));
                pushFloatingEffect(state, apothecary.x, apothecary.y - 16, '+1 💊', '#5eead4');
                recordResourceOperation(state, {
                  actorName: agent.name,
                  targetName: apothecary.name,
                  operationType: 'produccion',
                  materials: { food: 1, wood: 1 },
                  source: 'Botica / Depósito',
                  result: '+1 Medicina elaborada',
                });
              } else {
                agent.thought = 'La Botica necesita 1 Alimento y 1 Madera para elaborar medicina.';
              }
            }
          } else if (agent.job === 'Carpintero') {
            if (isLawActive(state, 'ban_trade_wood')) {
              enforceLawViolation(state, agent, 'ban_trade_wood');
            } else if (agent.inv.oakWood > 0 && canGatherOrTradeWood(agent, 'oak')) {
              agent.inv.oakWood -= 1;
              agent.coins += mintBackedCoins(state, Math.max(2, Math.round(WOOD_GRADE_CONFIG.oak.price * compMult)));
            } else if (agent.inv.mapleWood > 0 && canGatherOrTradeWood(agent, 'maple')) {
              agent.inv.mapleWood -= 1;
              agent.coins += mintBackedCoins(state, Math.max(2, Math.round(WOOD_GRADE_CONFIG.maple.price * compMult)));
            } else if (agent.inv.pineWood > 0 && canGatherOrTradeWood(agent, 'pine')) {
              agent.inv.pineWood -= 1;
              agent.coins += mintBackedCoins(state, Math.max(1, Math.round(WOOD_GRADE_CONFIG.pine.price * compMult)));
            } else if (agent.inv.wood > 1) {
              agent.inv.wood -= 1;
              agent.coins += mintBackedCoins(state, 3);
            }
          } else if (agent.inv.gold > 0 && bankBuilding && canGatherOrTradeMineral(agent, 'gold')) {
            agent.inv.gold -= 1;
            bankBuilding.storage.gold += 1;
            recalculateEconomyReserve(state);
            agent.coins += mintBackedCoins(state, 18);
          } else if (agent.inv.silver > 0 && bankBuilding && canGatherOrTradeMineral(agent, 'silver')) {
            agent.inv.silver -= 1;
            bankBuilding.storage.silver += 1;
            recalculateEconomyReserve(state);
            agent.coins += mintBackedCoins(state, 8);
          } else if (agent.inv.iron > 0 && canGatherOrTradeMineral(agent, 'iron')) {
            agent.inv.iron -= 1;
            agent.coins += mintBackedCoins(state, forge ? 8 : 6);
          } else if (agent.inv.copper > 0 && canGatherOrTradeMineral(agent, 'copper')) {
            agent.inv.copper -= 1;
            agent.coins += mintBackedCoins(state, forge ? 5 : 4);
          } else if (agent.inv.wood > 1 && !isLawActive(state, 'ban_trade_wood')) {
            agent.inv.wood -= 1;
            agent.coins += mintBackedCoins(state, carpentry ? 5 : 3);
          } else if (agent.inv.stone > 1) {
            agent.inv.stone -= 1;
            agent.coins += mintBackedCoins(state, 4);
          } else if (agent.coins >= 4 && agent.inv.food === 0) {
            agent.coins -= 4;
            agent.inv.food += 1;
          } else if (preferredShop && eff > 0) {
            agent.coins += mintBackedCoins(state, Math.max(1, Math.round(2 * eff)));
          }
          advanceJobMastery(agent, agent.job, 2);
          agent.taskTimer = 0;
        }
        break;
      }
      case 'socialize': {
        const targetPartner =
          agent.taskTargetId !== null
            ? state.agents.find((o) => o.id === agent.taskTargetId && o.id !== agent.id)
            : null;
        if (targetPartner) {
          if (!isSameBankOrBridge(state, agent, targetPartner.y)) {
            agent.taskTimer = 0;
            break;
          }
          const sdist = moveTowards(agent, targetPartner.x, targetPartner.y, moveSpeed * 0.95, dt, currentBridgeX, state);
          if (sdist <= 26) {
            if (
              !agent.isChild &&
              !targetPartner.isChild &&
              agent.ageYears >= AGE_PARTNER_MIN_YEARS &&
              targetPartner.ageYears >= AGE_PARTNER_MIN_YEARS &&
              agent.partnerId === null &&
              targetPartner.partnerId === null
            ) {
              const decision = decideVillagerMajorAction(state, agent, 'partnership', { partner: targetPartner });
              if (decision.approved) {
                agent.partnerId = targetPartner.id;
                targetPartner.partnerId = agent.id;
                pushFloatingEffect(state, agent.x, agent.y - 12, '💕 Pareja', '#f472b6');
                addLog(state, `${agent.name} y ${targetPartner.name} formaron pareja.`, 'violet');
                pushSoundCue(state, 'celebration');
              }
            }
            agent.taskTimer = 0;
          }
          break;
        }
        const stayNorthS = agent.y < RIVER_TOP_Y && currentBridgeX === null;
        const homeAnchorS = agent.houseId !== null ? state.houses.find((h) => h.id === agent.houseId) : null;
        const anchorXS = stayNorthS
          ? WORLD_CENTER_X
          : homeAnchorS && agent.id % 2 === 0 && isSameBankOrBridge(state, agent, homeAnchorS.y)
            ? homeAnchorS.x
            : state.plaza && isSameBankOrBridge(state, agent, state.plaza.y)
              ? state.plaza.x
              : WORLD_CENTER_X;
        const anchorYS = stayNorthS
          ? NORTH_CENTER_Y
          : homeAnchorS && agent.id % 2 === 0 && isSameBankOrBridge(state, agent, homeAnchorS.y)
            ? homeAnchorS.y + 18
            : state.plaza && isSameBankOrBridge(state, agent, state.plaza.y)
              ? state.plaza.y
              : SOUTH_CENTER_Y;
        const angleS = (agent.id * 2.39996 + state.minute * 0.008) % (Math.PI * 2);
        const radiusS = 80 + (agent.id % 5) * 32;
        const txS = clamp(anchorXS + Math.cos(angleS) * radiusS, FOREST_MAX_X + 20, MOUNTAIN_MIN_X - 20);
        const tyS = stayNorthS
          ? clamp(anchorYS + Math.sin(angleS) * 75, NORTH_LAND_MIN_Y + 18, NORTH_LAND_MAX_Y - 18)
          : clamp(anchorYS + Math.sin(angleS) * (radiusS * 0.65), SAFE_LAND_MIN_Y + 18, CANVAS_HEIGHT - 44);
        moveTowards(agent, txS, tyS, moveSpeed * 0.55, dt, currentBridgeX, state);
        break;
      }
      case 'eat': {
        if (isNight && sleepHouse && canAgentRest(agent) && isSameBankOrBridge(state, agent, sleepHouse.y + 12)) {
          agent.taskTimer = 0;
        }
        break;
      }
      case 'idle': {
        if (agent.jailedDays > 0) {
          const prison = state.specialBuildings.find((b) => b.type === 'prison');
          if (prison) {
            agent.x = prison.x;
            agent.y = prison.y + 8;
          }
          break;
        }
        const stayNorth = agent.y < RIVER_TOP_Y && currentBridgeX === null;
        const homeAnchor = agent.houseId !== null ? state.houses.find((h) => h.id === agent.houseId) : null;
        const anchorX = stayNorth
          ? WORLD_CENTER_X
          : homeAnchor && isSameBankOrBridge(state, agent, homeAnchor.y)
            ? homeAnchor.x
            : state.plaza && isSameBankOrBridge(state, agent, state.plaza.y)
              ? state.plaza.x
              : WORLD_CENTER_X;
        const anchorY = stayNorth
          ? NORTH_CENTER_Y
          : homeAnchor && isSameBankOrBridge(state, agent, homeAnchor.y)
            ? homeAnchor.y + 24
            : state.plaza && isSameBankOrBridge(state, agent, state.plaza.y)
              ? state.plaza.y
              : SOUTH_CENTER_Y;
        const angle = (agent.id * 2.39996 + state.minute * 0.008) % (Math.PI * 2);
        const radius = 32 + (agent.id % 4) * 10;
        const tx = clamp(anchorX + Math.cos(angle) * radius, FOREST_MAX_X + 20, MOUNTAIN_MIN_X - 20);
        const ty = stayNorth
          ? clamp(anchorY + Math.sin(angle) * 32, NORTH_LAND_MIN_Y + 18, NORTH_LAND_MAX_Y - 18)
          : clamp(anchorY + Math.sin(angle) * (radius * 0.75), SAFE_LAND_MIN_Y + 18, CANVAS_HEIGHT - 44);
        moveTowards(agent, tx, ty, moveSpeed * 0.55, dt, currentBridgeX, state);
        break;
      }
    }

    if ((hasSchool || hasUniversity) && !agent.isChild && Math.random() < 0.015 * state.speed) {
      agent.education = clamp(agent.education + (hasUniversity ? 0.55 : 0.35), 0, 100);
      syncAgentSkills(agent);
    }

    agent.x = clamp(agent.x, 24, CANVAS_WIDTH - 24);
    if (isPointInRiverWater(agent.x, agent.y, currentBridgeX)) {
      agent.y = agent.y < (RIVER_TOP_Y + RIVER_BOTTOM_Y) / 2 ? RIVER_TOP_Y - 8 : RIVER_BOTTOM_Y + 8;
    } else {
      agent.y = clamp(agent.y, NORTH_LAND_MIN_Y, CANVAS_HEIGHT - 24);
    }
    if (isPointInGraveyard(state, agent.x, agent.y, 2)) {
      const gy = ensureGraveyardZone(state);
      const dLeft = Math.abs(agent.x - gy.x);
      const dRight = Math.abs(gy.x + gy.width - agent.x);
      const dTop = Math.abs(agent.y - gy.y);
      const dBottom = Math.abs(gy.y + gy.height - agent.y);
      const minD = Math.min(dLeft, dRight, dTop, dBottom);
      if (minD === dLeft) agent.x = Math.max(24, gy.x - 4);
      else if (minD === dRight) agent.x = Math.min(CANVAS_WIDTH - 24, gy.x + gy.width + 4);
      else if (minD === dTop) agent.y = Math.max(SAFE_LAND_MIN_Y, gy.y - 4);
      else agent.y = Math.min(CANVAS_HEIGHT - 24, gy.y + gy.height + 4);
    }

    const hasNearbyPet = state.animals.some(
      (an) => (an.type === 'cat' || an.type === 'dog') && Math.hypot(an.x - agent.x, an.y - agent.y) < 48
    );
    const activeCrisisSeverity = (state.crisisMonitor?.activeCrises ?? []).reduce((s, c) => s + c.severity, 0);
    agent.happiness = computeAgentHappiness(
      agent,
      state.weather,
      state.policies,
      state.season,
      hasNearbyPet,
      isNight && onLitRoad,
      activeCrisisSeverity
    );
    agent.emotion = deriveAgentEmotion(agent, state.weather);
    agent.importance = computeAgentImportance(agent);
  }

  // Hitboxes sólidas entre aldeanos visibles (adultos, ancianos y niños) para evitar encimamiento
  resolveAgentHitboxSeparation(state, currentBridgeX);
  for (const horse of state.animals) {
    if (horse.type === 'horse' && horse.riderId !== null) {
      const rider = state.agents.find((a) => a.id === horse.riderId);
      if (rider) {
        horse.x = rider.x;
        horse.y = rider.y + 4;
      }
    }
  }

  if (deadIds.length > 0) {
    const deadSet = new Set(deadIds);
    const deadAgents = state.agents.filter((a) => deadSet.has(a.id));
    state.agents = state.agents.filter((a) => !deadSet.has(a.id));
    for (const d of deadAgents) {
      agentLastPositions.delete(d.id);
      const cause = d.illness ? `por ${d.illness.name}` : `a los ${d.ageYears} años`;
      handleAgentDeath(state, d, cause, { skipRemoveFromAgents: true, skipPostSync: true });
      emitSimEvent(state, 'death', `${d.name} falleció ${cause}`, d.id);
      onAgentDeathExpansionHook(state, d, cause);
    }
    syncSpecialBuildingStaff(state);
    recalculateEconomyReserve(state);
    ensureQwenControlledRepresentative(state);
  }

  // Interacciones sociales emergentes con LOD determinista para poblaciones altas (50-100+ aldeanos)
  const popCount = state.agents.length;
  const pairStride = popCount >= 90 ? 4 : popCount >= 45 ? 2 : 1;
  const pairPhase = Math.floor(state.minute) % pairStride;
  const talkChance = Math.min(0.45, 0.032 * state.speed * pairStride);

  for (let i = 0; i < popCount; i++) {
    const a = state.agents[i];
    for (let j = i + 1; j < popCount; j++) {
      if (pairStride > 1 && (i + j) % pairStride !== pairPhase) continue;
      const b = state.agents[j];
      if (Math.abs(b.x - a.x) >= 28 || Math.abs(b.y - a.y) >= 28) continue;
      const d = Math.hypot(b.x - a.x, b.y - a.y);
      if (d < 28 && Math.random() < talkChance) {
        const activeTalkersNear = state.agents.reduce(
          (acc, other) =>
            other.talkingTimer > 0 && Math.hypot(other.x - a.x, other.y - a.y) < 38 ? acc + 1 : acc,
          0
        );
        if (activeTalkersNear < 2) {
          a.talkingTimer = 14;
          b.talkingTimer = 14;
        }
        const dialogue = generateEmergentDialogue(a, b, state);
        a.lastDialogue = dialogue;
        b.lastDialogue = dialogue;
        pushSoundCue(state, 'chatter');

        if (a.hunger > 48 && b.inv.food > 1 && a.coins >= 3) {
          b.inv.food -= 1;
          a.inv.food += 1;
          a.coins -= 3;
          b.coins += 3;
        } else if (
          state.policies.economyFocus &&
          !isLawActive(state, 'ban_trade_wood') &&
          a.inv.wood > 1 &&
          b.coins >= 3 &&
          Math.random() < 0.15
        ) {
          a.inv.wood -= 1;
          b.inv.wood += 1;
          b.coins -= 3;
          a.coins += 3;
        }

        if (
          state.policies.allowPartnerSwitch &&
          a.partnerId !== null &&
          a.partnerId !== b.id &&
          !b.isChild &&
          b.ageYears >= AGE_PARTNER_MIN_YEARS &&
          b.partnerId === null &&
          a.happiness < 42 &&
          Math.random() < 0.06
        ) {
          switchPartnerForAgent(state, a.id, 'búsqueda de nueva afinidad');
        }

        if (
          !a.isChild &&
          !b.isChild &&
          a.ageYears >= AGE_PARTNER_MIN_YEARS &&
          b.ageYears >= AGE_PARTNER_MIN_YEARS &&
          a.partnerId === null &&
          b.partnerId === null &&
          Math.random() < 0.34
        ) {
          const decision = decideVillagerMajorAction(state, a, 'partnership', { partner: b });
          if (decision.approved) {
            a.partnerId = b.id;
            b.partnerId = a.id;
            addLog(state, `${a.name} y ${b.name} formaron pareja.`, 'violet');
            emitSimEvent(state, 'marriage', `${a.name} y ${b.name} formaron pareja`, a.id);
            pushSoundCue(state, 'celebration');
          }
        }

        const fertilityMult = clamp(state.divineMultipliers?.fertility ?? 1, 0, 10);
        const birthChance = (state.policies.reproductionRestraint ? 0.06 : 0.22) * fertilityMult;
        if (
          a.partnerId === b.id &&
          canAgentsReproduce(a, b, state.houses, state.agents, state.policies) &&
          Math.random() < birthChance
        ) {
          const reproDecision = decideVillagerMajorAction(state, a, 'reproduction', { partner: b });
          if (reproDecision.approved) {
            const mother = a.sex === 'F' ? a : b;
            const father = a.sex === 'M' ? a : b;
            mother.pregnancy = {
              partnerId: father.id,
              daysRemaining: PREGNANCY_DAYS,
              conceptionDay: state.day,
            };
            mother.reproductionCooldown = 180;
            father.reproductionCooldown = 180;
            addLog(
              state,
              `${mother.name} y ${father.name} esperan un bebé (${PREGNANCY_DAYS} días de gestación).`,
              'violet'
            );
          }
        }
      }
    }
  }

  const nextEra = computeEra(state.knowledge, state.houses, state);
  if (nextEra !== state.era) {
    state.era = nextEra;
    addLog(state, `¡Hito histórico! La aldea evolucionó a ${ERA_METADATA[nextEra].label}.`, 'emerald');
    emitSimEvent(state, 'era_change', `Evolución a ${ERA_METADATA[nextEra].label}`);
    pushSoundCue(state, 'celebration');
  }
  recalculateEconomyReserve(state);
  const tickEnd = typeof performance !== 'undefined' ? performance.now() : Date.now();
  updateEnginePerfMetrics(state, Math.max(0, tickEnd - tickStart));
}

export function renderWorld(
  ctx: CanvasRenderingContext2D,
  state: SimulationState,
  camera: CameraView = { zoom: 1, panX: 0, panY: 0 }
): void {
  renderWorldScene(ctx, state, camera);
}

export async function runOllamaRepresentativeGovernance(state: SimulationState): Promise<void> {
  const aiCfg = ensureAIConfig(state);
  const canQueryExternal = isExternalAIActive(aiCfg, state.ollama);
  if (!canQueryExternal || ollamaDecisionInFlight) return;
  const rep = ensureQwenControlledRepresentative(state);
  if (!rep) return;

  ollamaDecisionInFlight = true;
  try {
    const villageSummary = buildQwenVillageTelemetry(state);
    const systemPrompt = `Sos ${rep.name}, el aldeano Representante de "Aldea IA" con poder de decisión real sobre la aldea.
REGLA DE SEGURIDAD ESTRICTA (SANDBOX):
- SOLO podés emitir acciones válidas sobre el mapa/aldea usando el esquema JSON exacto. NUNCA toques archivos, código ni sistema.
- Una acción malformada será descartada por el motor de simulación sin romper nada.`;
    const userPrompt = `Estado actual de la aldea: ${JSON.stringify(villageSummary)}.
Decidí metas de corto, mediano y largo plazo y las acciones concretas para que la aldea crezca, construya, junte recursos, eduque y no se extinga.
Respondé EXCLUSIVAMENTE un JSON válido:
{
  "goal": "frase corta objetivo actual (máx 70 caracteres)",
  "mediumGoal": "objetivo mediano plazo (máx 80 caracteres)",
  "longGoal": "objetivo largo plazo (máx 80 caracteres)",
  "actions": [
    { "type": "BUILD_HOUSES", "count": 2, "zone": "south" },
    { "type": "ASSIGN_ACTIVE_JOBS", "preferredJob": "Constructor", "count": 3 },
    { "type": "ADD_ROADS", "roadType": "dirt", "withLamp": false },
    { "type": "ADD_VILLAGE_RESOURCES", "resource": "wood", "count": 20 },
    { "type": "SET_POLICIES", "patch": { "farmingFocus": true } }
  ]
}
Tipos de acción disponibles: BUILD_HOUSES, UPGRADE_HOUSES, BUILD_PLAZA, BUILD_BRIDGE, BUILD_SPECIAL, UPGRADE_SPECIAL, PLANT_CROPS, ADD_ROADS, ASSIGN_ACTIVE_JOBS, DIRECT_VILLAGER, ADD_VILLAGE_RESOURCES, GRANT_VILLAGER_ITEMS, SPAWN_ANIMAL, BOOST_EVOLUTION, SET_POLICIES, SET_WEATHER_BIOME, HEAL_VILLAGERS, TOGGLE_LAW, RELEASE_PRISONERS, ISSUE_BANK_LOANS, FORM_MENTORSHIPS, REPAIR_BUILDINGS, RUN_CARAVANS, GENERATE_ECONOMY, DECLARE_FESTIVAL, DIPLOMATIC_TRADE, MITIGATE_CRISIS, ELECT_REPRESENTATIVE, STYLE_VILLAGERS.
Usá "actions": [] solo si no hace falta intervenir.`;
    const res = await queryAIProvider(aiCfg, { systemPrompt, userPrompt, jsonMode: true });
    if (!res.ok) return;
    const parsed = parseStructuredAIJson<{
      goal?: unknown;
      mediumGoal?: unknown;
      longGoal?: unknown;
      actions?: unknown;
    }>(res.text);
    if (parsed && typeof parsed === 'object') {
      if (typeof parsed.goal === 'string' && parsed.goal.trim()) {
        const cleanGoal = parsed.goal.trim().slice(0, 90);
        state.representativeGoal = cleanGoal;
        if (!state.representativeGoals) {
          state.representativeGoals = {
            shortTerm: cleanGoal,
            mediumTerm: 'Consolidar talleres, cultivos y comercio.',
            longTerm: 'Crecer con nuevas generaciones e instituciones.',
            lastUpdatedDay: state.day,
          };
        } else {
          state.representativeGoals.shortTerm = cleanGoal;
          if (typeof parsed.mediumGoal === 'string' && parsed.mediumGoal.trim()) {
            state.representativeGoals.mediumTerm = parsed.mediumGoal.trim().slice(0, 95);
          }
          if (typeof parsed.longGoal === 'string' && parsed.longGoal.trim()) {
            state.representativeGoals.longTerm = parsed.longGoal.trim().slice(0, 95);
          }
          state.representativeGoals.lastUpdatedDay = state.day;
        }
        rep.qwenPlan = `Representante (${res.providerLabel}): ${cleanGoal}`;
        rep.thought = `Como Representante (${res.providerLabel}), impulso: ${cleanGoal}.`;
        rep.lastQwenDecision = `${res.providerLabel} (Representante): ${cleanGoal}`;
      }
      const safeActions = sanitizeQwenActions(parsed.actions).filter(
        (a) => a.type !== 'TRIGGER_FIRE' && a.type !== 'TRIGGER_LIGHTNING_STORM' && a.type !== 'KILL_CROPS'
      );
      if (safeActions.length > 0) {
        applyQwenActions(state, safeActions, spawnSettlers);
      }
    }
  } catch {
    // Mantiene el turno autónomo local del Representante
  } finally {
    ollamaDecisionInFlight = false;
  }
}

export async function askQwenAssistant(
  state: SimulationState,
  userPrompt: string
): Promise<{
  reply: string;
  appliedRules: string[];
  source: 'ollama' | 'local' | 'cloud' | 'none';
  providerLabel?: string;
}> {
  const rep = ensureQwenControlledRepresentative(state);
  const agentNames = state.agents.map((a) => a.name);
  const aiCfg = ensureAIConfig(state);

  const localResult = interpretQwenDirective(userPrompt, agentNames, state);
  const queryCheck = queryVillageData(state, userPrompt);

  const shouldUseExternalAI = isExternalAIActive(aiCfg, state.ollama);
  let externalError: string | null = null;

  if (shouldUseExternalAI) {
    try {
      const villageSummary = buildQwenVillageTelemetry(state);
      const systemPrompt = `Sos el asistente de gobierno controlando al aldeano Representante "${rep?.name ?? 'Representante'}" (${rep?.job ?? 'Aldeano'}, objetivo: "${state.representativeGoal ?? 'Progreso continuo'}") dentro de "Aldea IA".
El jugador está hablando directamente con vos a través del Representante.
REGLA DE SEGURIDAD ESTRICTA (SANDBOX):
- SOLO puedes consultar datos de la aldea o ejecutar acciones permitidas SOBRE EL MAPA DE LA ALDEA usando el esquema JSON exacto de abajo.
- NUNCA modifiques archivos, código fuente, configuración del sistema ni ejecutes comandos de sistema.

Datos completos en tiempo real de la aldea: ${JSON.stringify(villageSummary)}.
Responde EXCLUSIVAMENTE un JSON válido con:
{
  "reply": "Texto corto en español hablando como el Representante confirmando los datos reales o lo ejecutado en el mapa",
  "actions": [
    { "type": "ALLOW_MORE_VILLAGERS", "spawnCount": 0, "encouragePregnancies": true },
    { "type": "ASSIGN_ACTIVE_JOBS", "preferredJob": "Panadero|Minero|Constructor|Carpintero|...", "fraction": 0.5, "count": 5, "fromJob": "...", "forceChange": true },
    { "type": "DIRECT_VILLAGER", "agentName": "Nombre", "job": "...", "action": "heal|build|trade|research|switch_partner|fish|store_home" },
    { "type": "GRANT_VILLAGER_ITEMS", "resource": "gold|silver|coins|food|wood|stone|iron|copper|medicine|tools", "amount": 5, "targetName": "opcional" },
    { "type": "ADJUST_STAT", "stat": "knowledge|health|energy|happiness", "delta": 20, "targetName": "opcional" },
    { "type": "SET_WEATHER_BIOME", "weather": "sunny|rain|drought|storm|thunderstorm", "biome": "grassland|arid|forest|tundra", "season": "Primavera|Verano|Otoño|Invierno" },
    { "type": "RELEASE_PRISONERS" },
    { "type": "GENERATE_ECONOMY" },
    { "type": "ISSUE_BANK_LOANS" },
    { "type": "FORM_MENTORSHIPS" },
    { "type": "REPAIR_BUILDINGS" },
    { "type": "RUN_CARAVANS" },
    { "type": "STYLE_VILLAGERS", "targetName": "opcional", "shirt": "#colorHex", "hairStyle": "short|long|mohawk|curly|ponytail|bald", "hairColor": "#colorHex", "skin": "#colorHex" },
    { "type": "BUILD_HOUSES", "count": 2, "zone": "south|north" },
    { "type": "BUILD_PLAZA" },
    { "type": "BUILD_BRIDGE" },
    { "type": "BUILD_SPECIAL", "buildingType": "dock|bank|market|bakery|carpentry|forge|apothecary|infirmary|school|university|general_depot|town_hall|police_station|prison" },
    { "type": "TOGGLE_LAW", "lawId": "ban_trade_wood|ban_fishing|ban_trade_bread|ban_mine_gold|winter_rationing|night_watch|mining_priority", "active": true },
    { "type": "BOOST_EVOLUTION", "knowledgeGain": 45 },
    { "type": "HEAL_VILLAGERS" },
    { "type": "DECLARE_FESTIVAL", "traditionName": "opcional" },
    { "type": "DIPLOMATIC_TRADE", "communityId": "valle_roble|puerto_bruma|risco_hierro|vega_clara", "kind": "import|export|knowledge", "good": "food|wood|stone|iron|tools|medicine", "amount": 4 },
    { "type": "MITIGATE_CRISIS" },
    { "type": "PURGE_VILLAGERS_BY_AGE", "minAge": 100, "exclusive": true },
    { "type": "SET_NEXT_BABY_NAME", "parentA": "Mateo", "parentB": "Vera", "childName": "Tatatata" },
    { "type": "REPORT_DATA", "answer": "si solo es pregunta/consulta sin modificar nada" }
  ]
}
Si es una pregunta de datos (ej. posibles trabajadores), usa los números exactos de posiblesTrabajadoresPorEdificio y retorna { "type": "REPORT_DATA", "answer": "..." }.`;

      const dataHint = queryCheck.matched
        ? `\n\nDatos que ya conocés para responder con precisión (usá estos números exactos): ${queryCheck.reply}`
        : '';
      const aiRes = await queryAIProvider(aiCfg, {
        systemPrompt,
        userPrompt: `Orden o pregunta del jugador al Representante: "${userPrompt}"${dataHint}`,
        jsonMode: true,
      });

      if (aiRes.ok) {
        const parsed = parseStructuredAIJson<{ reply?: unknown; actions?: unknown }>(aiRes.text);
        if (parsed && typeof parsed === 'object') {
          const sanitizedParsed = sanitizeQwenActions(parsed.actions);
          const sanitizedLocal = sanitizeQwenActions(localResult.actions);

          const localHasMassJob = sanitizedLocal.some(
            (a) => a.type === 'ASSIGN_ACTIVE_JOBS' && (a.fraction !== undefined || a.count !== undefined || a.forceChange)
          );
          const aiHasCompleteJob = sanitizedParsed.some(
            (a) => a.type === 'ASSIGN_ACTIVE_JOBS' && (a.fraction !== undefined || a.count !== undefined || a.forceChange)
          );
          const meaningfulParsed = sanitizedParsed.filter((a) => a.type !== 'REPORT_DATA');
          const parsedTypes = new Set(meaningfulParsed.map((a) => a.type));
          const missingLocalActions = sanitizedLocal.filter(
            (a) => a.type !== 'REPORT_DATA' && !parsedTypes.has(a.type)
          );

          let finalActions: QwenAction[];
          if (meaningfulParsed.length === 0) {
            finalActions = sanitizedLocal;
          } else if (localHasMassJob && !aiHasCompleteJob) {
            finalActions = [
              ...meaningfulParsed.filter((a) => a.type !== 'ASSIGN_ACTIVE_JOBS'),
              ...sanitizedLocal.filter((a) => a.type === 'ASSIGN_ACTIVE_JOBS' || a.type === 'SET_POLICIES'),
              ...missingLocalActions.filter((a) => a.type !== 'ASSIGN_ACTIVE_JOBS' && a.type !== 'SET_POLICIES'),
            ];
          } else {
            finalActions = [...meaningfulParsed, ...missingLocalActions];
          }

          const appliedRules = applyQwenActions(state, finalActions, spawnSettlers);
          const aiReply = typeof parsed.reply === 'string' ? parsed.reply.trim() : '';
          // Preferir la respuesta conversacional de la IA; si viene vacía, usar los datos locales.
          const safeReply = sanitizeQwenReply(aiReply, queryCheck.matched ? queryCheck.reply : localResult.reply);
          if (rep) {
            rep.lastQwenDecision = `Representante (${aiRes.providerLabel}) respondió: ${safeReply.slice(0, 120)}`;
          }
          return {
            reply: safeReply,
            appliedRules,
            source: aiRes.source,
            providerLabel: aiRes.providerLabel,
          };
        }
      } else {
        externalError = aiRes.error ?? 'Sin respuesta del proveedor de IA';
      }
    } catch (err) {
      externalError = err instanceof Error ? err.message : 'Error de conexión con la IA';
    }
  }

  const fallbackSource: 'local' | 'none' = aiCfg.modality === 'none' ? 'none' : 'local';
  const fallbackLabel =
    aiCfg.modality === 'none'
      ? 'Motor Convencional'
      : externalError
        ? `Respaldo Local · ${externalError}`
        : aiCfg.status === 'fallback'
          ? 'Respaldo Local'
          : 'Qwen 2.5';

  if (queryCheck.matched) {
    return {
      reply: queryCheck.reply,
      appliedRules: queryCheck.details,
      source: fallbackSource,
      providerLabel: fallbackLabel,
    };
  }

  try {
    const appliedRules = applyQwenActions(state, localResult.actions, spawnSettlers);
    const repPrefix = rep ? `[Representante ${rep.name} · ${fallbackLabel}] ` : '';
    if (rep) {
      rep.lastQwenDecision = `Representante (${fallbackLabel}) ejecutó orden del jugador.`;
    }
    return {
      reply: `${repPrefix}${localResult.reply}`,
      appliedRules,
      source: fallbackSource,
      providerLabel: fallbackLabel,
    };
  } catch {
    return {
      reply: 'Orden ignorada por seguridad para proteger la estabilidad de la aldea.',
      appliedRules: [],
      source: fallbackSource,
      providerLabel: fallbackLabel,
    };
  }
}

export async function queryOllamaThoughtForAgent(
  state: SimulationState,
  agent: Agent,
  eventContext: string
): Promise<void> {
  const aiCfg = ensureAIConfig(state);
  const canQueryExternal = isExternalAIActive(aiCfg, state.ollama);
  if (!canQueryExternal || ollamaDecisionInFlight) return;
  ollamaDecisionInFlight = true;
  try {
    const prompt = `Sos ${agent.name} (${agent.ageYears} años, oficio ${agent.job}, saber ${Math.round(agent.education)}%, salud ${Math.round(agent.health)}/100) en una aldea de supervivencia. Situación: ${eventContext}. Respondé en 1 frase corta en español en primera persona (máximo 14 palabras).`;
    const res = await queryAIProvider(aiCfg, {
      systemPrompt: 'Respondé como un aldeano en primera persona en máximo 14 palabras.',
      userPrompt: prompt,
      jsonMode: false,
    });
    if (res.ok && res.text.trim()) {
      agent.thought = res.text.trim();
      agent.lastQwenDecision = `${res.providerLabel}: ${agent.thought}`;
    }
  } catch {
    // Mantiene la decisión local
  } finally {
    ollamaDecisionInFlight = false;
  }
}
