import {
  BOSSES,
  CORE_SKILLS,
  ELEMENTS,
  type BossId,
  type CoreSkillId,
  type ElementId,
  type FloatingDamageEvent,
  type HudSnapshot,
  type WeaponId,
} from '../types.ts';

function formatHitCount(n: number): string {
  const mod100 = n % 100;
  const mod10 = n % 10;
  if (mod100 >= 11 && mod100 <= 14) return `${n} УДАРОВ`;
  if (mod10 === 1) return `${n} УДАР`;
  if (mod10 >= 2 && mod10 <= 4) return `${n} УДАРА`;
  return `${n} УДАРОВ`;
}

export interface HudActions {
  onSelectBoss: (id: BossId) => void;
  onSelectWeapon: (id: WeaponId) => void;
  onSelectElement: (id: ElementId) => void;
  onCastSkill: (id: CoreSkillId) => void;
  onBreakthrough: () => void;
  onToggleDomain: () => void;
}

export class HudController {
  private readonly root: HTMLElement;
  private readonly damageLayer: HTMLElement;
  private readonly actions: HudActions;

  private bossNameEl!: HTMLElement;
  private bossHpFillEl!: HTMLElement;
  private bossShieldFillEl!: HTMLElement;
  private bossHpTextEl!: HTMLElement;
  private bossBtns!: NodeListOf<HTMLButtonElement>;

  private styleRankEl!: HTMLElement;
  private styleMeterFillEl!: HTMLElement;
  private comboCountEl!: HTMLElement;
  private multBadgeEl!: HTMLElement;

  private hpFillEl!: HTMLElement;
  private qiFillEl!: HTMLElement;
  private domainFillEl!: HTMLElement;
  private domainBtn!: HTMLButtonElement;
  private realmBadgeEl!: HTMLElement;
  private breakthroughBtn!: HTMLButtonElement;
  private elemDotEl!: HTMLElement;

  private weaponBtns!: NodeListOf<HTMLButtonElement>;
  private skillBtns!: NodeListOf<HTMLButtonElement>;

  private bannerEl!: HTMLElement;
  private executePromptEl!: HTMLElement;
  private arenaDrawerEl!: HTMLElement;
  private controlsModalEl!: HTMLElement;
  private lastRank = 'D';
  private activeElement: ElementId = 'flame';

  constructor(root: HTMLElement, damageLayer: HTMLElement, actions: HudActions) {
    this.root = root;
    this.damageLayer = damageLayer;
    this.actions = actions;
    this.renderShell();
    this.cacheRefs();
    this.bindEvents();
  }

  private renderShell(): void {
    this.root.innerHTML = `
      <div class="hud-top-row">
        <div class="top-left-actions">
          <button class="mini-pill" id="toggle-arena-btn">Арена [M]</button>
          <button class="mini-pill" id="toggle-controls-btn">? [H]</button>
        </div>

        <div class="boss-minimal">
          <div class="boss-header">
            <span class="boss-name" id="boss-name">Шэнь Уцзи • Фаза 1</span>
            <span class="boss-hp-num" id="boss-hp-text">3400</span>
          </div>
          <div class="boss-hp-bar"><div class="boss-hp-fill" id="boss-hp-fill"></div></div>
          <div class="boss-shield-bar" title="Концентрация (Sha-Chi Guard)">
            <div class="boss-shield-fill" id="boss-shield-fill"></div>
          </div>
        </div>

        <div class="style-float">
          <div class="style-rank-letter rank-D" id="style-rank">D</div>
          <div class="style-details">
            <div class="style-bar"><div class="style-bar-fill" id="style-meter-fill"></div></div>
            <div class="style-sub">
              <span id="combo-count">0 УДАРОВ</span>
              <span id="style-mult">×1.0</span>
            </div>
          </div>
        </div>
      </div>

      <div class="drawer-panel" id="arena-drawer" hidden>
        <div class="drawer-title">ПРОТИВНИК</div>
        <div class="drawer-list">
          ${(Object.keys(BOSSES) as BossId[])
            .map(
              (id, idx) =>
                `<button class="mini-pill" data-boss="${id}">[F${idx + 1}] ${BOSSES[id].name}</button>`
            )
            .join('')}
        </div>
      </div>

      <div class="center-stack">
        <div class="center-banner" id="center-banner" hidden></div>
        <div class="execute-prompt" id="execute-prompt" hidden>[G] КАЗНЬ</div>
      </div>

      <div class="hud-bottom-row">
        <div class="vitals-minimal">
          <div class="realm-row">
            <span class="realm-badge" id="realm-badge">Закалка Тела</span>
            <button class="mini-pill breakthrough-btn" id="breakthrough-btn" style="display:none">[B] Прорыв</button>
          </div>
          <div class="vital-track slim-hp"><div class="hp-fill" id="hp-fill"></div></div>
          <div class="vital-track slim-qi"><div class="qi-fill" id="qi-fill"></div></div>
          <div class="domain-row">
            <div class="vital-track slim-domain"><div class="domain-fill" id="domain-fill"></div></div>
            <button class="mini-pill" id="domain-btn" disabled>[V] Ша-Ци</button>
          </div>
        </div>

        <div class="arsenal-minimal">
          <button class="slot-mini" data-weapon="unarmed"><span class="slot-key">1</span>Кулак</button>
          <button class="slot-mini active" data-weapon="katana"><span class="slot-key">2</span>Катана</button>
          <button class="slot-mini" data-weapon="tonfa"><span class="slot-key">3</span>Тонфу</button>
          <button class="slot-mini" data-weapon="sai"><span class="slot-key">4</span>Сай</button>
          <button class="slot-mini" data-weapon="guandao"><span class="slot-key">5</span>Гуаньдао</button>
          <button class="slot-mini" id="cycle-elem-btn" title="Стихия [Z]">
            <span class="elem-dot" id="elem-dot" style="background:#ff5a36"></span>Z
          </button>
          ${(Object.keys(CORE_SKILLS) as CoreSkillId[])
            .map(
              (sId) =>
                `<button class="slot-mini skill-btn" data-skill="${sId}" title="${CORE_SKILLS[sId].description}">
                  <span class="slot-key">${CORE_SKILLS[sId].keyLabel}</span>
                  <span data-cd="${sId}">${CORE_SKILLS[sId].name.split(' ')[0]}</span>
                </button>`
            )
            .join('')}
        </div>
      </div>

      <div class="controls-modal" id="controls-modal" hidden>
        <div class="controls-modal-inner">
          <h2>Управление — Нефритовый Раскол</h2>
          <ul>
            <li><strong>WASD</strong> — Движение • <strong>Пробел ×2</strong> — Цингун</li>
            <li><strong>Shift</strong> — Призрачный шаг (идеальный сдвиг замедляет время)</li>
            <li><strong>F</strong> — Парирование (ломает концентрацию босса)</li>
            <li><strong>ЛКМ / J</strong> — Быстрая серия (и Air-Juggle в воздухе)</li>
            <li><strong>ПКМ / K</strong> — Тяжёлый удар / Подброс</li>
            <li><strong>1–5 / Q</strong> — Кулак / Катана / Тонфу / Сай / Гуаньдао</li>
            <li><strong>Z</strong> — Стихия • <strong>E / R / T</strong> — Ядра боссов</li>
            <li><strong>V</strong> — Домен • <strong>B</strong> — Прорыв • <strong>G</strong> — Казнь • <strong>M</strong> — Боссы</li>
          </ul>
          <button class="mini-pill" id="close-controls-btn">Закрыть [H]</button>
        </div>
      </div>
    `;
  }

  private cacheRefs(): void {
    this.bossNameEl = this.root.querySelector('#boss-name')!;
    this.bossHpFillEl = this.root.querySelector('#boss-hp-fill')!;
    this.bossShieldFillEl = this.root.querySelector('#boss-shield-fill')!;
    this.bossHpTextEl = this.root.querySelector('#boss-hp-text')!;
    this.bossBtns = this.root.querySelectorAll('[data-boss]');

    this.styleRankEl = this.root.querySelector('#style-rank')!;
    this.styleMeterFillEl = this.root.querySelector('#style-meter-fill')!;
    this.comboCountEl = this.root.querySelector('#combo-count')!;
    this.multBadgeEl = this.root.querySelector('#style-mult')!;

    this.hpFillEl = this.root.querySelector('#hp-fill')!;
    this.qiFillEl = this.root.querySelector('#qi-fill')!;
    this.domainFillEl = this.root.querySelector('#domain-fill')!;
    this.domainBtn = this.root.querySelector('#domain-btn')!;
    this.realmBadgeEl = this.root.querySelector('#realm-badge')!;
    this.breakthroughBtn = this.root.querySelector('#breakthrough-btn')!;
    this.elemDotEl = this.root.querySelector('#elem-dot')!;

    this.weaponBtns = this.root.querySelectorAll('[data-weapon]');
    this.skillBtns = this.root.querySelectorAll('[data-skill]');

    this.bannerEl = this.root.querySelector('#center-banner')!;
    this.executePromptEl = this.root.querySelector('#execute-prompt')!;
    this.arenaDrawerEl = this.root.querySelector('#arena-drawer')!;
    this.controlsModalEl = this.root.querySelector('#controls-modal')!;
  }

  private bindEvents(): void {
    this.bossBtns.forEach((btn) =>
      btn.addEventListener('click', () => {
        this.arenaDrawerEl.hidden = true;
        this.actions.onSelectBoss(btn.dataset.boss as BossId);
      })
    );
    this.weaponBtns.forEach((btn) =>
      btn.addEventListener('click', () => this.actions.onSelectWeapon(btn.dataset.weapon as WeaponId))
    );
    this.skillBtns.forEach((btn) =>
      btn.addEventListener('click', () => this.actions.onCastSkill(btn.dataset.skill as CoreSkillId))
    );
    this.root.querySelector('#cycle-elem-btn')?.addEventListener('click', () => {
      const order: ElementId[] = ['flame', 'lightning', 'frost'];
      const next = order[(order.indexOf(this.activeElement) + 1) % order.length];
      this.actions.onSelectElement(next);
    });
    this.breakthroughBtn.addEventListener('click', () => this.actions.onBreakthrough());
    this.domainBtn.addEventListener('click', () => this.actions.onToggleDomain());
    this.root.querySelector('#toggle-arena-btn')?.addEventListener('click', () => {
      this.arenaDrawerEl.hidden = !this.arenaDrawerEl.hidden;
    });

    const toggleHelp = () => {
      this.controlsModalEl.hidden = !this.controlsModalEl.hidden;
    };
    this.root.querySelector('#toggle-controls-btn')?.addEventListener('click', toggleHelp);
    this.root.querySelector('#close-controls-btn')?.addEventListener('click', toggleHelp);
    window.addEventListener('keydown', (e) => {
      if (e.code === 'KeyH') toggleHelp();
      else if (e.code === 'KeyM') this.arenaDrawerEl.hidden = !this.arenaDrawerEl.hidden;
    });
  }

  update(snap: HudSnapshot): void {
    this.activeElement = snap.activeElement;
    this.bossNameEl.textContent = snap.bossDefeated
      ? `${snap.bossName} • ПОВЕРЖЕН`
      : `${snap.bossName} • Фаза ${snap.bossPhase}`;
    this.bossHpFillEl.style.width = `${(snap.bossHp / snap.bossMaxHp) * 100}%`;
    this.bossShieldFillEl.style.width = `${(snap.bossQiShield / snap.bossMaxQiShield) * 100}%`;
    this.bossHpTextEl.textContent = `${snap.bossHp}`;
    this.bossBtns.forEach((b) => b.classList.toggle('active', b.dataset.boss === snap.bossId));

    if (this.lastRank !== snap.styleRank) {
      this.lastRank = snap.styleRank;
      this.styleRankEl.className = `style-rank-letter rank-${snap.styleRank} pulse`;
      setTimeout(() => this.styleRankEl.classList.remove('pulse'), 220);
    }
    this.styleRankEl.textContent = snap.styleRank;
    this.styleMeterFillEl.style.width = `${snap.styleProgress * 100}%`;
    this.comboCountEl.textContent = formatHitCount(snap.comboHits);
    this.multBadgeEl.textContent = `×${snap.styleMultiplier.toFixed(1)}`;

    this.hpFillEl.style.width = `${(snap.playerHp / snap.playerMaxHp) * 100}%`;
    this.qiFillEl.style.width = `${(snap.qi / snap.maxQi) * 100}%`;
    this.domainFillEl.style.width = `${snap.domainGauge}%`;
    this.domainBtn.classList.toggle('active', snap.isDomainAwakened);
    this.domainBtn.disabled = !snap.isDomainAwakened && snap.domainGauge < 50;

    this.realmBadgeEl.textContent = snap.realmName;
    this.breakthroughBtn.style.display = snap.canBreakthrough ? 'inline-block' : 'none';
    this.elemDotEl.style.background = ELEMENTS[snap.activeElement].hex;

    this.weaponBtns.forEach((b) => b.classList.toggle('active', b.dataset.weapon === snap.activeWeapon));
    this.skillBtns.forEach((b) => {
      const sId = b.dataset.skill as CoreSkillId;
      const unlocked = snap.unlockedCores.includes(sId);
      const cd = snap.skillCooldowns[sId];
      b.classList.toggle('locked', !unlocked);
      const cdEl = b.querySelector(`[data-cd="${sId}"]`) as HTMLElement;
      cdEl.textContent = !unlocked ? '✕' : cd > 0 ? `${cd.toFixed(0)}с` : CORE_SKILLS[sId].name.split(' ')[0];
    });

    if (snap.bannerText) {
      this.bannerEl.hidden = false;
      this.bannerEl.textContent = snap.bannerText;
    } else {
      this.bannerEl.hidden = true;
    }
    this.executePromptEl.hidden = !snap.canExecuteBoss;
  }

  spawnFloatingDamage(evt: FloatingDamageEvent, x: number, y: number): void {
    const el = document.createElement('div');
    el.className = `dmg-float dmg-${evt.kind}`;
    el.textContent = evt.text;
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    if (evt.colorHex) el.style.color = evt.colorHex;
    this.damageLayer.appendChild(el);
    setTimeout(() => el.remove(), 820);
  }
}
