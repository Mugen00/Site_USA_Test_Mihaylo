import './style.css';
import { GameEngine } from './engine/GameEngine.ts';
import { HudController } from './ui/HudController.ts';

const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
const damageLayer = document.getElementById('damage-layer') as HTMLElement;
const hudRoot = document.getElementById('hud-root') as HTMLElement;

let engine!: GameEngine;

const hud = new HudController(hudRoot, damageLayer, {
  onSelectBoss: (id) => engine.switchBoss(id),
  onSelectWeapon: (id) => engine.switchWeapon(id),
  onSelectElement: (id) => engine.selectElement(id),
  onCastSkill: (id) => engine.castCoreSkill(id),
  onBreakthrough: () => engine.triggerBreakthrough(),
  onToggleDomain: () => engine.toggleDomainAwakening(),
});

engine = new GameEngine(canvas, {
  onHudUpdate: (snapshot) => hud.update(snapshot),
  onFloatingDamage: (evt, sx, sy) => hud.spawnFloatingDamage(evt, sx, sy),
});

engine.start();
