export type WeaponId = 'unarmed' | 'katana' | 'tonfa' | 'sai' | 'guandao';
export type ElementId = 'flame' | 'lightning' | 'frost';
export type BossId = 'duelist' | 'colossus' | 'formation';
export type StyleRank = 'D' | 'C' | 'B' | 'A' | 'S' | 'SS' | 'SSS';
export type CoreSkillId = 'blood_rain' | 'buddha_lotus' | 'bagua_seal';

export interface WeaponSpec {
  id: WeaponId;
  name: string;
  shortName: string;
  baseDamage: number;
  staggerDamage: number;
  range: number;
  arcRad: number;
  cooldown: number;
  hitstop: number;
  styleGain: number;
  color: number;
  trailRadius: number;
}

export const WEAPONS: Record<WeaponId, WeaponSpec> = {
  unarmed: {
    id: 'unarmed',
    name: 'Кулак Небесного Лотоса (Рукопашный)',
    shortName: 'Рукопашный',
    baseDamage: 92,
    staggerDamage: 26,
    range: 3.1,
    arcRad: 2.1,
    cooldown: 0.22,
    hitstop: 0.036,
    styleGain: 22,
    color: 0xf43f5e,
    trailRadius: 1.9,
  },
  katana: {
    id: 'katana',
    name: 'Нефритовая Катана Иайдо',
    shortName: 'Катана',
    baseDamage: 128,
    staggerDamage: 20,
    range: 4.2,
    arcRad: 2.35,
    cooldown: 0.30,
    hitstop: 0.052,
    styleGain: 24,
    color: 0xf59e0b,
    trailRadius: 2.9,
  },
  tonfa: {
    id: 'tonfa',
    name: 'Парные Тонфу Вихря',
    shortName: 'Тонфу',
    baseDamage: 78,
    staggerDamage: 32,
    range: 3.3,
    arcRad: 2.65,
    cooldown: 0.18,
    hitstop: 0.028,
    styleGain: 20,
    color: 0x38bdf8,
    trailRadius: 2.2,
  },
  sai: {
    id: 'sai',
    name: 'Парные Кинжалы Сай',
    shortName: 'Сай',
    baseDamage: 96,
    staggerDamage: 24,
    range: 3.5,
    arcRad: 2.45,
    cooldown: 0.19,
    hitstop: 0.032,
    styleGain: 24,
    color: 0xa855f7,
    trailRadius: 2.3,
  },
  guandao: {
    id: 'guandao',
    name: 'Алебарда-Копьё Гуаньдао',
    shortName: 'Гуаньдао',
    baseDamage: 152,
    staggerDamage: 28,
    range: 5.6,
    arcRad: 1.85,
    cooldown: 0.40,
    hitstop: 0.068,
    styleGain: 28,
    color: 0x34d399,
    trailRadius: 3.8,
  },
};

export interface ElementSpec {
  id: ElementId;
  name: string;
  color: number;
  hex: string;
  bonusMult: number;
  staggerMult: number;
  effectLabel: string;
}

export const ELEMENTS: Record<ElementId, ElementSpec> = {
  flame: {
    id: 'flame',
    name: 'Багровое Лотосовое Пламя',
    color: 0xff4d2e,
    hex: '#ff5a36',
    bonusMult: 1.18,
    staggerMult: 1.05,
    effectLabel: 'Горение и Взрыв',
  },
  lightning: {
    id: 'lightning',
    name: 'Молния Девяти Небес',
    color: 0x60a5fa,
    hex: '#60a5fa',
    bonusMult: 1.08,
    staggerMult: 1.38,
    effectLabel: 'Пробой Ци-Щита',
  },
  frost: {
    id: 'frost',
    name: 'Нефритовый Лёд Пустоты',
    color: 0x2dd4bf,
    hex: '#2dd4bf',
    bonusMult: 1.12,
    staggerMult: 1.15,
    effectLabel: 'Замедление и Раскол',
  },
};

export interface RealmSpec {
  index: number;
  name: string;
  requiredXp: number;
  atkMult: number;
  maxHpBonus: number;
  maxQiBonus: number;
  auraHex: string;
  auraColor: number;
}

export const REALMS: RealmSpec[] = [
  { index: 0, name: 'Закалка Тела', requiredXp: 100, atkMult: 1.0, maxHpBonus: 0, maxQiBonus: 0, auraHex: '#94a3b8', auraColor: 0x94a3b8 },
  { index: 1, name: 'Конденсация Ци', requiredXp: 160, atkMult: 1.22, maxHpBonus: 200, maxQiBonus: 30, auraHex: '#34d399', auraColor: 0x34d399 },
  { index: 2, name: 'Мастер Меридианов', requiredXp: 240, atkMult: 1.48, maxHpBonus: 450, maxQiBonus: 60, auraHex: '#38bdf8', auraColor: 0x38bdf8 },
  { index: 3, name: 'Золотое Ядро', requiredXp: 350, atkMult: 1.82, maxHpBonus: 750, maxQiBonus: 100, auraHex: '#fbbf24', auraColor: 0xfbbf24 },
  { index: 4, name: 'Духовный Император', requiredXp: 500, atkMult: 2.25, maxHpBonus: 1100, maxQiBonus: 150, auraHex: '#fb7185', auraColor: 0xfb7185 },
  { index: 5, name: 'Небесный Владыка', requiredXp: 9999, atkMult: 2.8, maxHpBonus: 1600, maxQiBonus: 220, auraHex: '#fef08a', auraColor: 0xfef08a },
];

export interface BossSpec {
  id: BossId;
  name: string;
  title: string;
  archetypeLabel: string;
  maxHp: number;
  maxQiShield: number;
  moveSpeed: number;
  accentColor: number;
  coreReward: CoreSkillId;
  coreName: string;
}

export const BOSSES: Record<BossId, BossSpec> = {
  duelist: {
    id: 'duelist',
    name: 'Шэнь Уцзи',
    title: 'Мечник Кровавой Луны',
    archetypeLabel: 'Архетип: Ловкий Дуэлянт',
    maxHp: 3400,
    maxQiShield: 120,
    moveSpeed: 9.8,
    accentColor: 0xef4444,
    coreReward: 'blood_rain',
    coreName: 'Ядро Кровавой Луны',
  },
  colossus: {
    id: 'colossus',
    name: 'Игнис-Кан',
    title: 'Титан Пепельного Пламени',
    archetypeLabel: 'Архетип: Колоссальный Зверь',
    maxHp: 5200,
    maxQiShield: 170,
    moveSpeed: 6.4,
    accentColor: 0xf97316,
    coreReward: 'buddha_lotus',
    coreName: 'Ядро Пепельного Титана',
  },
  formation: {
    id: 'formation',
    name: 'Су Лань',
    title: 'Хранитель Восьми Триграмм',
    archetypeLabel: 'Архетип: Мастер Формаций',
    maxHp: 4100,
    maxQiShield: 135,
    moveSpeed: 7.5,
    accentColor: 0x10b981,
    coreReward: 'bagua_seal',
    coreName: 'Ядро Восьми Триграмм',
  },
};

export interface CoreSkillSpec {
  id: CoreSkillId;
  keyLabel: string;
  name: string;
  qiCost: number;
  cooldown: number;
  description: string;
  color: number;
}

export const CORE_SKILLS: Record<CoreSkillId, CoreSkillSpec> = {
  blood_rain: {
    id: 'blood_rain',
    keyLabel: 'E',
    name: 'Дождь Кровавых Клинков',
    qiCost: 30,
    cooldown: 6,
    description: 'Веер из 7 духовных мечей пронзает цель и набивает стиль.',
    color: 0xf43f5e,
  },
  buddha_lotus: {
    id: 'buddha_lotus',
    keyLabel: 'R',
    name: 'Огненный Лотос Будды',
    qiCost: 45,
    cooldown: 9,
    description: 'Взрыв Небесного Пламени вокруг героя с мощным подбросом.',
    color: 0xf97316,
  },
  bagua_seal: {
    id: 'bagua_seal',
    keyLabel: 'T',
    name: 'Печать Восьми Триграмм',
    qiCost: 35,
    cooldown: 10,
    description: 'Купол формации замедляет босса и ломает его Ци-Щит.',
    color: 0x10b981,
  },
};

export interface FloatingDamageEvent {
  id: number;
  worldX: number;
  worldY: number;
  worldZ: number;
  text: string;
  kind: 'normal' | 'crit' | 'element' | 'parry' | 'stagger' | 'heal';
  colorHex?: string;
}

export interface HudSnapshot {
  playerHp: number;
  playerMaxHp: number;
  qi: number;
  maxQi: number;
  domainGauge: number;
  isDomainAwakened: boolean;
  realmIndex: number;
  realmName: string;
  cultivationXp: number;
  cultivationRequiredXp: number;
  canBreakthrough: boolean;
  activeWeapon: WeaponId;
  activeElement: ElementId;
  styleRank: StyleRank;
  styleProgress: number; // 0..1 within current rank
  comboHits: number;
  styleMultiplier: number;
  bossId: BossId;
  bossName: string;
  bossTitle: string;
  bossArchetype: string;
  bossHp: number;
  bossMaxHp: number;
  bossQiShield: number;
  bossMaxQiShield: number;
  bossPhase: number;
  bossStaggered: boolean;
  bossDefeated: boolean;
  canExecuteBoss: boolean;
  lockedOn: boolean;
  unlockedCores: CoreSkillId[];
  skillCooldowns: Record<CoreSkillId, number>;
  bannerText: string | null;
  pointerLocked: boolean;
}
