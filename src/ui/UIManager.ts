import {
  ArchetypeId,
  ArenaId,
  Difficulty,
  GameMode,
  GoreLevel,
  Language,
  Stance,
  TrainingDummyConfig,
  WeaponId,
} from '../types';
import { SaveSystem } from '../modes/SaveSystem';
import { AudioEngine } from '../audio/AudioEngine';
import {
  ARMOR_UNLOCK_COSTS,
  MAX_STAT_LEVEL,
  buyArmorSlot,
  buyOrEquipSkin,
  buyOrEquipWeapon,
  buyStatUpgrade,
  getStatUpgradeCost,
} from '../modes/DojoMeta';
import { WEAPONS, WEAPON_LIST } from '../combat/Weapons';
import { HAORI_SKINS, SAYA_SKINS, SLASH_SKINS } from '../render/Palette';
import { MasteryScroll } from '../modes/Scrolls';
import { RunSummary, SessionStartOptions } from '../modes/GameSession';
import { t } from '../i18n/translations';

export type ScreenState =
  | 'main_menu'
  | 'mode_setup'
  | 'dojo'
  | 'settings'
  | 'playing'
  | 'paused'
  | 'scroll_picker'
  | 'run_summary';

export interface UIActions {
  onStartSession: (opts: SessionStartOptions) => void;
  onResume: () => void;
  onRestart: () => void;
  onReturnToMenu: () => void;
  onPickScroll: (scroll: MasteryScroll) => void;
  onSettingsChanged: () => void;
  onAppearanceChanged: () => void;
  onTrainingChanged: (cfg: TrainingDummyConfig) => void;
  onTrainingWeaponChanged?: (weapon: WeaponId) => void;
}

const DIFFICULTIES: Difficulty[] = ['ronin', 'samurai', 'master', 'kensei'];
const ARENAS: ArenaId[] = [
  'bamboo_sunset',
  'moonlit_bridge',
  'snowy_torii',
  'burning_dojo',
  'crimson_pagoda',
];
const DUEL_OPPONENTS: ArchetypeId[] = [
  'ashigaru',
  'ronin',
  'shinobi',
  'armored_samurai',
  'boss_kurogane',
  'boss_yukime',
  'boss_kagero',
  'boss_raijin',
  'boss_shuten',
];

export class UIManager {
  public screen: ScreenState = 'main_menu';
  private returnFromSettings: ScreenState = 'main_menu';

  // Mode Setup draft state
  private setupMode: GameMode = 'pagoda';
  private selectedDiff: Difficulty = 'samurai';
  private selectedArena: ArenaId = 'bamboo_sunset';
  private selectedDuelFormat: 'duel_ai' | 'duel_pvp' = 'duel_ai';
  private selectedOpponent: ArchetypeId = 'ronin';
  private selectedP2Weapon: WeaponId = 'katana';

  // Dojo tab state
  private dojoTab: 'stats' | 'weapons' | 'skins' = 'stats';

  // Scroll picker & summary state
  private scrollChoices: MasteryScroll[] = [];
  private clearedFloor = 1;
  private lastSummary: RunSummary | null = null;
  private trainingWeapon: WeaponId = 'katana';
  private trainingConfig: TrainingDummyConfig = {
    behavior: 'block',
    stance: 1,
    infiniteArmor: false,
    autoRefillKi: true,
    showFrameData: true,
  };

  private screenLayer: HTMLElement;
  private bannerLayer: HTMLElement;
  private bossBannerEl: HTMLElement | null = null;

  constructor(
    private readonly root: HTMLElement,
    private readonly saveSystem: SaveSystem,
    private readonly audio: AudioEngine,
    private readonly actions: UIActions
  ) {
    this.root.innerHTML = '';
    this.screenLayer = document.createElement('div');
    this.screenLayer.style.cssText = 'position:absolute;inset:0;pointer-events:none;';
    this.bannerLayer = document.createElement('div');
    this.bannerLayer.style.cssText = 'position:absolute;inset:0;pointer-events:none;z-index:20;';
    this.root.appendChild(this.screenLayer);
    this.root.appendChild(this.bannerLayer);
    this.render();
  }

  public handleEscape(): void {
    if (this.screen === 'mode_setup' || this.screen === 'dojo') {
      this.audio.play('ui_click');
      this.setScreen('main_menu');
    } else if (this.screen === 'settings') {
      this.audio.play('ui_click');
      this.setScreen(this.returnFromSettings);
    }
  }

  private get lang(): Language {
    return this.saveSystem.data.settings.language;
  }

  public setScreen(screen: ScreenState): void {
    this.screen = screen;
    this.render();
  }

  public showScrollPicker(choices: MasteryScroll[], floor: number): void {
    this.scrollChoices = choices;
    this.clearedFloor = floor;
    this.screen = 'scroll_picker';
    this.render();
  }

  public showRunSummary(summary: RunSummary): void {
    this.lastSummary = summary;
    this.screen = 'run_summary';
    this.render();
  }

  public showBossBanner(name: string, title: string): void {
    this.bossBannerEl?.remove();
    const banner = document.createElement('div');
    banner.className = 'boss-banner';
    banner.innerHTML = `
      <div class="hanko-seal">鬼</div>
      <div>
        <div class="boss-banner-name">${escapeHtml(name)}</div>
        <div class="boss-banner-title">${escapeHtml(title)}</div>
      </div>
    `;
    this.bannerLayer.appendChild(banner);
    this.bossBannerEl = banner;
    window.setTimeout(() => {
      banner.remove();
      if (this.bossBannerEl === banner) this.bossBannerEl = null;
    }, 2700);
  }

  public render(): void {
    this.screenLayer.innerHTML = '';

    if (this.screen === 'main_menu') {
      this.renderMainMenu();
    } else if (this.screen === 'mode_setup') {
      this.renderModeSetup();
    } else if (this.screen === 'dojo') {
      this.renderDojo();
    } else if (this.screen === 'settings') {
      this.renderSettings();
    } else if (this.screen === 'playing') {
      this.renderInGameControls();
    } else if (this.screen === 'paused') {
      this.renderPauseModal();
    } else if (this.screen === 'scroll_picker') {
      this.renderScrollPicker();
    } else if (this.screen === 'run_summary') {
      this.renderRunSummary();
    }
  }

  private renderMainMenu(): void {
    const save = this.saveSystem.data;
    const L = this.lang;
    const el = document.createElement('div');
    el.className = 'main-menu-screen';

    el.innerHTML = `
      <div class="menu-header">
        <div class="brand-lockup">
          <div class="hanko-seal">斬</div>
          <div class="brand-titles">
            <h1>${t(L, 'game.title')}</h1>
            <div class="brand-sub">${t(L, 'game.subtitle')}</div>
            <div class="brand-tagline">${t(L, 'game.tagline')}</div>
          </div>
        </div>
        <div class="menu-stats-bar">
          <div class="stat-chip"><span class="dot-crimson"></span><span>${t(L, 'hud.seals')}:</span><span class="val">${save.bloodSeals}</span></div>
          <div class="stat-sep"></div>
          <div class="stat-chip"><span>${t(L, 'hud.best_floor')}:</span><span class="val">${save.bestPagodaFloor}</span></div>
          <div class="stat-sep"></div>
          <div class="stat-chip"><span>${t(L, 'hud.best_kills')}:</span><span class="val">${save.bestHordeKills}</span></div>
        </div>
      </div>

      <div class="menu-nav-column">
        ${this.menuBtnHtml('pagoda', t(L, 'menu.pagoda'), t(L, 'menu.pagoda.sub'), '塔')}
        ${this.menuBtnHtml('duel', t(L, 'menu.duel'), t(L, 'menu.duel.sub'), '決')}
        ${this.menuBtnHtml('horde', t(L, 'menu.horde'), t(L, 'menu.horde.sub'), '斬')}
        ${this.menuBtnHtml('boss_rush', t(L, 'menu.boss_rush'), t(L, 'menu.boss_rush.sub'), '鬼')}
        ${this.menuBtnHtml('training', t(L, 'menu.training'), t(L, 'menu.training.sub'), '練')}
        ${this.menuBtnHtml('dojo', t(L, 'menu.dojo'), t(L, 'menu.dojo.sub'), '道')}
      </div>

      <div class="menu-footer">
        <div>${t(L, `weapon.${save.equippedWeapon}.name`).toUpperCase()} • ${t(L, `diff.${this.selectedDiff}`).toUpperCase()}</div>
        <div class="menu-footer-actions">
          <button class="ghost-btn" data-action="toggle-lang">${L === 'ru' ? 'EN' : 'RU'}</button>
          <button class="gold-btn" data-action="settings">${t(L, 'menu.settings')}</button>
        </div>
      </div>
    `;

    el.querySelectorAll('.menu-btn').forEach((btn) => {
      btn.addEventListener('mouseenter', () => this.audio.play('ui_hover'));
      btn.addEventListener('click', () => {
        this.audio.unlock();
        this.audio.play('ui_click');
        const id = (btn as HTMLElement).dataset.id!;
        if (id === 'dojo') {
          this.setScreen('dojo');
        } else if (id === 'training') {
          this.trainingWeapon = this.saveSystem.data.equippedWeapon;
          this.actions.onStartSession({
            mode: 'training',
            difficulty: this.selectedDiff,
            arena: 'bamboo_sunset',
          });
        } else {
          this.setupMode = id === 'duel' ? this.selectedDuelFormat : (id as GameMode);
          this.setScreen('mode_setup');
        }
      });
    });

    el.querySelector('[data-action="settings"]')?.addEventListener('click', () => {
      this.audio.unlock();
      this.audio.play('ui_click');
      this.returnFromSettings = 'main_menu';
      this.setScreen('settings');
    });

    el.querySelector('[data-action="toggle-lang"]')?.addEventListener('click', () => {
      this.audio.unlock();
      this.audio.play('ui_click');
      this.saveSystem.data.settings.language = this.lang === 'ru' ? 'en' : 'ru';
      this.saveSystem.save();
      this.actions.onSettingsChanged();
      this.render();
    });

    this.screenLayer.appendChild(el);
  }

  private menuBtnHtml(id: string, title: string, sub: string, kanji: string): string {
    return `
      <button class="menu-btn" data-id="${id}">
        <div class="menu-btn-text">
          <div class="menu-btn-title">${escapeHtml(title)}</div>
          <div class="menu-btn-sub">${escapeHtml(sub)}</div>
        </div>
        <div class="menu-btn-hanko">${kanji}</div>
      </button>
    `;
  }

  private renderModeSetup(): void {
    const L = this.lang;
    const isDuel = this.setupMode === 'duel_ai' || this.setupMode === 'duel_pvp';
    const showArena = isDuel || this.setupMode === 'horde';
    const showDiff = this.setupMode !== 'duel_pvp';

    const titleKey = isDuel
      ? 'menu.duel'
      : this.setupMode === 'pagoda'
        ? 'menu.pagoda'
        : this.setupMode === 'horde'
          ? 'menu.horde'
          : 'menu.boss_rush';

    const wrap = document.createElement('div');
    wrap.className = 'modal-backdrop';
    wrap.innerHTML = `
      <div class="ukiyo-panel modal-card">
        <div class="modal-header">
          <div class="modal-title">${t(L, titleKey).toUpperCase()}</div>
          <button class="icon-close-btn" data-action="back" aria-label="Close">✕</button>
        </div>

        <div class="modal-body">
        ${
          isDuel
            ? `
          <div class="section-label">${t(L, 'duel.type')}</div>
          <div class="pill-grid">
            <button class="choice-pill ${this.selectedDuelFormat === 'duel_ai' ? 'active' : ''}" data-format="duel_ai">
              <div class="choice-pill-name">${t(L, 'duel.vs_ai')}</div>
            </button>
            <button class="choice-pill ${this.selectedDuelFormat === 'duel_pvp' ? 'active' : ''}" data-format="duel_pvp">
              <div class="choice-pill-name">${t(L, 'duel.local_pvp')}</div>
            </button>
          </div>
        `
            : ''
        }

        ${
          showDiff
            ? `
          <div class="section-label">${t(L, 'diff.label')}</div>
          <div class="pill-grid">
            ${DIFFICULTIES.map(
              (d) => `
              <button class="choice-pill ${this.selectedDiff === d ? 'active' : ''}" data-diff="${d}">
                <div class="choice-pill-name">${t(L, `diff.${d}`)}</div>
                <div class="choice-pill-desc">${t(L, `diff.${d}.desc`)}</div>
              </button>`
            ).join('')}
          </div>
        `
            : ''
        }

        ${
          isDuel && this.selectedDuelFormat === 'duel_ai'
            ? `
          <div class="section-label">${t(L, 'duel.opponent')}</div>
          <div class="pill-grid">
            ${DUEL_OPPONENTS.map(
              (arch) => `
              <button class="choice-pill ${this.selectedOpponent === arch ? 'active' : ''}" data-opp="${arch}">
                <div class="choice-pill-name">${t(L, `arch.${arch}`)}</div>
              </button>`
            ).join('')}
          </div>
        `
            : ''
        }

        ${
          isDuel && this.selectedDuelFormat === 'duel_pvp'
            ? `
          <div class="section-label">${t(L, 'duel.p2_weapon')}</div>
          <div class="pill-grid">
            ${WEAPON_LIST.map(
              (w) => `
              <button class="choice-pill ${this.selectedP2Weapon === w ? 'active' : ''}" data-p2w="${w}">
                <div class="choice-pill-name">${t(L, `weapon.${w}.name`)}</div>
              </button>`
            ).join('')}
          </div>
        `
            : ''
        }

        ${
          showArena
            ? `
          <div class="section-label">${t(L, 'arena.label')}</div>
          <div class="pill-grid">
            ${ARENAS.map(
              (a) => `
              <button class="choice-pill ${this.selectedArena === a ? 'active' : ''}" data-arena="${a}">
                <div class="choice-pill-name">${t(L, `arena.${a}`)}</div>
              </button>`
            ).join('')}
          </div>
        `
            : ''
        }
        </div>

        <div class="modal-actions">
          <button class="ghost-btn" data-action="back">${t(L, 'menu.back')}</button>
          <button class="crimson-btn" data-action="start">${t(L, 'menu.start')}</button>
        </div>
      </div>
    `;

    wrap.querySelectorAll('[data-format]').forEach((b) =>
      b.addEventListener('click', () => {
        this.audio.play('ui_hover');
        this.selectedDuelFormat = (b as HTMLElement).dataset.format as 'duel_ai' | 'duel_pvp';
        this.setupMode = this.selectedDuelFormat;
        this.render();
      })
    );
    wrap.querySelectorAll('[data-diff]').forEach((b) =>
      b.addEventListener('click', () => {
        this.audio.play('ui_hover');
        this.selectedDiff = (b as HTMLElement).dataset.diff as Difficulty;
        this.render();
      })
    );
    wrap.querySelectorAll('[data-opp]').forEach((b) =>
      b.addEventListener('click', () => {
        this.audio.play('ui_hover');
        this.selectedOpponent = (b as HTMLElement).dataset.opp as ArchetypeId;
        this.render();
      })
    );
    wrap.querySelectorAll('[data-p2w]').forEach((b) =>
      b.addEventListener('click', () => {
        this.audio.play('ui_hover');
        this.selectedP2Weapon = (b as HTMLElement).dataset.p2w as WeaponId;
        this.render();
      })
    );
    wrap.querySelectorAll('[data-arena]').forEach((b) =>
      b.addEventListener('click', () => {
        this.audio.play('ui_hover');
        this.selectedArena = (b as HTMLElement).dataset.arena as ArenaId;
        this.render();
      })
    );
    wrap.querySelectorAll('[data-action="back"]').forEach((b) =>
      b.addEventListener('click', () => {
        this.audio.play('ui_click');
        this.setScreen('main_menu');
      })
    );
    wrap.querySelector('[data-action="start"]')?.addEventListener('click', () => {
      this.audio.unlock();
      this.audio.play('taiko');
      this.actions.onStartSession({
        mode: this.setupMode,
        difficulty: this.selectedDiff,
        arena: this.selectedArena,
        duelOpponent: this.selectedOpponent,
        p2Weapon: this.selectedP2Weapon,
      });
    });

    this.screenLayer.appendChild(wrap);
  }

  private renderDojo(): void {
    const L = this.lang;
    const save = this.saveSystem.data;
    const wrap = document.createElement('div');
    wrap.className = 'modal-backdrop';

    let tabHtml = '';
    if (this.dojoTab === 'stats') {
      const stats: Array<{
        key: 'staminaLevel' | 'kiRegenLevel' | 'shoveLevel' | 'footworkLevel';
        title: string;
        desc: string;
      }> = [
        { key: 'staminaLevel', title: t(L, 'dojo.upgrade.stamina'), desc: t(L, 'dojo.upgrade.stamina.desc') },
        { key: 'kiRegenLevel', title: t(L, 'dojo.upgrade.ki'), desc: t(L, 'dojo.upgrade.ki.desc') },
        { key: 'shoveLevel', title: t(L, 'dojo.upgrade.shove'), desc: t(L, 'dojo.upgrade.shove.desc') },
        { key: 'footworkLevel', title: t(L, 'dojo.upgrade.footwork'), desc: t(L, 'dojo.upgrade.footwork.desc') },
      ];

      const armorItems: Array<{ slot: 'helmet' | 'cuirass' | 'kote'; owned: boolean; title: string; desc: string }> = [
        { slot: 'helmet', owned: save.upgrades.startHelmet, title: t(L, 'dojo.upgrade.helmet'), desc: t(L, 'dojo.upgrade.helmet.desc') },
        { slot: 'cuirass', owned: save.upgrades.startCuirass, title: t(L, 'dojo.upgrade.cuirass'), desc: t(L, 'dojo.upgrade.cuirass.desc') },
        { slot: 'kote', owned: save.upgrades.startKote, title: t(L, 'dojo.upgrade.kote'), desc: t(L, 'dojo.upgrade.kote.desc') },
      ];

      tabHtml = `<div class="dojo-grid">
        ${stats
          .map((s) => {
            const lvl = save.upgrades[s.key];
            const cost = getStatUpgradeCost(lvl);
            const maxed = lvl >= MAX_STAT_LEVEL;
            return `
            <div class="dojo-item">
              <div>
                <div class="dojo-item-head">
                  <div class="dojo-item-title">${s.title}</div>
                  <div class="level-pips">
                    ${Array.from({ length: MAX_STAT_LEVEL }, (_, i) => `<span class="level-pip ${i < lvl ? 'filled' : ''}"></span>`).join('')}
                  </div>
                </div>
                <div class="dojo-item-desc">${s.desc}</div>
              </div>
              <button class="gold-btn" data-buy-stat="${s.key}" ${maxed || save.bloodSeals < cost ? 'disabled' : ''}>
                ${maxed ? t(L, 'dojo.max') : `${t(L, 'dojo.buy')} • ${cost}`}
              </button>
            </div>`;
          })
          .join('')}
        ${armorItems
          .map((a) => {
            const cost = ARMOR_UNLOCK_COSTS[a.slot];
            return `
            <div class="dojo-item">
              <div>
                <div class="dojo-item-title">${a.title}</div>
                <div class="dojo-item-desc">${a.desc}</div>
              </div>
              <button class="${a.owned ? 'ghost-btn' : 'gold-btn'}" data-buy-armor="${a.slot}" ${a.owned || save.bloodSeals < cost ? 'disabled' : ''}>
                ${a.owned ? t(L, 'dojo.unlocked') : `${t(L, 'dojo.buy')} • ${cost}`}
              </button>
            </div>`;
          })
          .join('')}
      </div>`;
    } else if (this.dojoTab === 'weapons') {
      tabHtml = `<div class="dojo-grid">
        ${WEAPON_LIST.map((wId) => {
          const spec = WEAPONS[wId];
          const owned = save.unlockedWeapons.includes(wId);
          const equipped = save.equippedWeapon === wId;
          return `
            <div class="dojo-item">
              <div>
                <div class="dojo-item-head">
                  <div class="dojo-item-title">${t(L, spec.nameKey)}</div>
                  <span style="font-family:var(--font-mono);font-size:9px;color:var(--gold-mid)">REACH ${spec.reach}</span>
                </div>
                <div class="dojo-item-desc">${t(L, spec.descKey)}</div>
              </div>
              <button class="${equipped ? 'crimson-btn' : 'gold-btn'}" data-weapon="${wId}" ${!owned && save.bloodSeals < spec.unlockCost ? 'disabled' : ''}>
                ${equipped ? t(L, 'dojo.equipped') : owned ? t(L, 'dojo.equip') : `${t(L, 'dojo.buy')} • ${spec.unlockCost}`}
              </button>
            </div>`;
        }).join('')}
      </div>`;
    } else {
      const renderSkinGroup = (titleKey: string, list: typeof HAORI_SKINS, equippedId: string) => `
        <div class="section-label">${t(L, titleKey)}</div>
        <div class="dojo-grid">
          ${list
            .map((sk) => {
              const owned = save.unlockedSkins.includes(sk.id);
              const eq = equippedId === sk.id;
              return `
              <div class="dojo-item">
                <div class="dojo-item-head">
                  <div style="display:flex;align-items:center;gap:8px;">
                    <span class="skin-swatch" style="background:${sk.color};border-color:${sk.secondary}"></span>
                    <div class="dojo-item-title">${t(L, sk.nameKey)}</div>
                  </div>
                  <button class="${eq ? 'crimson-btn' : 'gold-btn'}" data-skin="${sk.id}" ${!owned && save.bloodSeals < sk.cost ? 'disabled' : ''}>
                    ${eq ? t(L, 'dojo.equipped') : owned ? t(L, 'dojo.equip') : `${sk.cost}`}
                  </button>
                </div>
              </div>`;
            })
            .join('')}
        </div>`;

      tabHtml =
        renderSkinGroup('skin.section_haori', HAORI_SKINS, save.equippedHaori) +
        renderSkinGroup('skin.section_saya', SAYA_SKINS, save.equippedSaya) +
        renderSkinGroup('skin.section_slash', SLASH_SKINS, save.equippedSlash);
    }

    wrap.innerHTML = `
      <div class="ukiyo-panel modal-card">
        <div class="modal-header">
          <div class="modal-title">${t(L, 'dojo.title')}</div>
          <div class="menu-stats-bar">
            <div class="stat-chip"><span class="dot-crimson"></span><span>${t(L, 'hud.seals')}:</span><span class="val">${save.bloodSeals}</span></div>
          </div>
        </div>

        <div class="dojo-tabs">
          <button class="dojo-tab ${this.dojoTab === 'stats' ? 'active' : ''}" data-tab="stats">${t(L, 'dojo.tab_stats')}</button>
          <button class="dojo-tab ${this.dojoTab === 'weapons' ? 'active' : ''}" data-tab="weapons">${t(L, 'dojo.tab_weapons')}</button>
          <button class="dojo-tab ${this.dojoTab === 'skins' ? 'active' : ''}" data-tab="skins">${t(L, 'dojo.tab_skins')}</button>
        </div>

        <div class="modal-body">
          ${tabHtml}
        </div>

        <div class="modal-actions">
          <button class="gold-btn" data-action="back">${t(L, 'menu.back')}</button>
        </div>
      </div>
    `;

    wrap.querySelectorAll('[data-tab]').forEach((b) =>
      b.addEventListener('click', () => {
        this.audio.play('ui_hover');
        this.dojoTab = (b as HTMLElement).dataset.tab as 'stats' | 'weapons' | 'skins';
        this.render();
      })
    );
    wrap.querySelectorAll('[data-buy-stat]').forEach((b) =>
      b.addEventListener('click', () => {
        const key = (b as HTMLElement).dataset.buyStat as
          | 'staminaLevel'
          | 'kiRegenLevel'
          | 'shoveLevel'
          | 'footworkLevel';
        if (buyStatUpgrade(save, key)) {
          this.saveSystem.save();
          this.audio.play('deflect');
          this.actions.onAppearanceChanged();
          this.render();
        }
      })
    );
    wrap.querySelectorAll('[data-buy-armor]').forEach((b) =>
      b.addEventListener('click', () => {
        const slot = (b as HTMLElement).dataset.buyArmor as 'helmet' | 'cuirass' | 'kote';
        if (buyArmorSlot(save, slot)) {
          this.saveSystem.save();
          this.audio.play('deflect');
          this.actions.onAppearanceChanged();
          this.render();
        }
      })
    );
    wrap.querySelectorAll('[data-weapon]').forEach((b) =>
      b.addEventListener('click', () => {
        const w = (b as HTMLElement).dataset.weapon as WeaponId;
        if (buyOrEquipWeapon(save, w)) {
          this.saveSystem.save();
          this.audio.play('unsheathe');
          this.actions.onAppearanceChanged();
          this.render();
        }
      })
    );
    wrap.querySelectorAll('[data-skin]').forEach((b) =>
      b.addEventListener('click', () => {
        const id = (b as HTMLElement).dataset.skin!;
        if (buyOrEquipSkin(save, id)) {
          this.saveSystem.save();
          this.audio.play('ui_click');
          this.actions.onAppearanceChanged();
          this.render();
        }
      })
    );
    wrap.querySelector('[data-action="back"]')?.addEventListener('click', () => {
      this.audio.play('ui_click');
      this.setScreen('main_menu');
    });

    this.screenLayer.appendChild(wrap);
  }

  private renderSettings(): void {
    const L = this.lang;
    const s = this.saveSystem.data.settings;
    const wrap = document.createElement('div');
    wrap.className = 'modal-backdrop';
    wrap.innerHTML = `
      <div class="ukiyo-panel modal-card compact">
        <div class="modal-header">
          <div class="modal-title">${t(L, 'settings.title')}</div>
          <button class="icon-close-btn" data-action="back" aria-label="Close">✕</button>
        </div>

        <div class="modal-body">
        <div class="setting-row">
          <span class="setting-label">${t(L, 'settings.language')}</span>
          <div class="setting-controls">
            <button class="mini-btn ${s.language === 'ru' ? 'active' : ''}" data-lang="ru">Русский</button>
            <button class="mini-btn ${s.language === 'en' ? 'active' : ''}" data-lang="en">English</button>
          </div>
        </div>

        <div class="setting-row">
          <span class="setting-label">${t(L, 'settings.gore')}</span>
          <div class="setting-controls">
            <button class="mini-btn ${s.gore === 'high' ? 'active' : ''}" data-gore="high">${L === 'ru' ? 'Макс' : 'High'}</button>
            <button class="mini-btn ${s.gore === 'low' ? 'active' : ''}" data-gore="low">${L === 'ru' ? 'Кровь' : 'Low'}</button>
            <button class="mini-btn ${s.gore === 'off' ? 'active' : ''}" data-gore="off">${L === 'ru' ? 'Выкл' : 'Off'}</button>
          </div>
        </div>

        <div class="setting-row">
          <span class="setting-label">${t(L, 'settings.cinema')}</span>
          <button class="mini-btn ${s.cinemaMode ? 'active' : ''}" data-toggle="cinemaMode">${s.cinemaMode ? 'ON' : 'OFF'}</button>
        </div>

        <div class="setting-row">
          <span class="setting-label">${t(L, 'settings.shake')}</span>
          <button class="mini-btn ${s.screenShake ? 'active' : ''}" data-toggle="screenShake">${s.screenShake ? 'ON' : 'OFF'}</button>
        </div>

        <div class="setting-row">
          <span class="setting-label">${t(L, 'settings.mouse_stance')}</span>
          <button class="mini-btn ${s.useMouseStance ? 'active' : ''}" data-toggle="useMouseStance">${s.useMouseStance ? 'ON' : 'OFF'}</button>
        </div>

        <div class="setting-row">
          <span class="setting-label">${t(L, 'settings.sfx')}</span>
          <input type="range" min="0" max="1" step="0.05" value="${s.sfxVolume}" data-slider="sfxVolume" />
        </div>

        <div class="setting-row">
          <span class="setting-label">${t(L, 'settings.music')}</span>
          <input type="range" min="0" max="1" step="0.05" value="${s.musicVolume}" data-slider="musicVolume" />
        </div>

        <div class="controls-box">
          <div>${t(L, 'settings.controls_p1')}</div>
          <div style="margin-top:4px">${t(L, 'settings.controls_p2')}</div>
        </div>
        </div>

        <div class="modal-actions">
          <button class="gold-btn" data-action="back">${t(L, 'menu.back')}</button>
        </div>
      </div>
    `;

    wrap.querySelectorAll('[data-lang]').forEach((b) =>
      b.addEventListener('click', () => {
        s.language = (b as HTMLElement).dataset.lang as Language;
        this.saveSystem.save();
        this.actions.onSettingsChanged();
        this.render();
      })
    );
    wrap.querySelectorAll('[data-gore]').forEach((b) =>
      b.addEventListener('click', () => {
        s.gore = (b as HTMLElement).dataset.gore as GoreLevel;
        this.saveSystem.save();
        this.actions.onSettingsChanged();
        this.render();
      })
    );
    wrap.querySelectorAll('[data-toggle]').forEach((b) =>
      b.addEventListener('click', () => {
        const key = (b as HTMLElement).dataset.toggle as 'cinemaMode' | 'screenShake' | 'useMouseStance';
        s[key] = !s[key];
        this.saveSystem.save();
        this.actions.onSettingsChanged();
        this.render();
      })
    );
    wrap.querySelectorAll('[data-slider]').forEach((inp) =>
      inp.addEventListener('input', () => {
        const el = inp as HTMLInputElement;
        const key = el.dataset.slider as 'sfxVolume' | 'musicVolume';
        s[key] = parseFloat(el.value);
        this.saveSystem.save();
        this.actions.onSettingsChanged();
      })
    );
    wrap.querySelectorAll('[data-action="back"]').forEach((b) =>
      b.addEventListener('click', () => {
        this.audio.play('ui_click');
        this.setScreen(this.returnFromSettings);
      })
    );

    this.screenLayer.appendChild(wrap);
  }

  private renderInGameControls(): void {
    // Only render Training Dojo floating dummy controller when in Training Mode
    if (this.setupMode !== 'training' && !this.isTrainingActive) return;

    const L = this.lang;
    const cfg = this.trainingConfig;
    const bar = document.createElement('div');
    bar.className = 'ukiyo-panel training-bar';
    bar.innerHTML = `
      <div style="color:var(--gold-mid);font-weight:700">${t(L, 'training.behavior')}</div>
      <div class="training-row">
        ${(['stand', 'block', 'deflect', 'attack'] as const)
          .map(
            (b) =>
              `<button class="mini-btn ${cfg.behavior === b ? 'active' : ''}" data-beh="${b}">${t(L, `training.${b}`)}</button>`
          )
          .join('')}
      </div>
      <div style="color:var(--gold-mid);font-weight:700">${t(L, 'training.stance')}</div>
      <div class="training-row">
        ${([0, 1, 2] as Stance[])
          .map(
            (st) =>
              `<button class="mini-btn ${cfg.stance === st ? 'active' : ''}" data-st="${st}">${t(L, `training.stance_${st}`)}</button>`
          )
          .join('')}
      </div>
      <div style="color:var(--gold-mid);font-weight:700">${L === 'ru' ? 'Оружие (тест)' : 'Weapon (Test)'}</div>
      <div class="training-row">
        ${WEAPON_LIST.map(
          (w) =>
            `<button class="mini-btn ${this.trainingWeapon === w ? 'active' : ''}" data-tw="${w}">${t(L, `weapon.${w}.name`).split(' ')[0]}</button>`
        ).join('')}
      </div>
      <div class="training-row" style="margin-top:2px">
        <button class="mini-btn ${cfg.showFrameData ? 'active' : ''}" data-tr="showFrameData">${t(L, 'training.hitboxes')}</button>
        <button class="mini-btn ${cfg.infiniteArmor ? 'active' : ''}" data-tr="infiniteArmor">${t(L, 'training.armor')}</button>
        <button class="mini-btn ${cfg.autoRefillKi ? 'active' : ''}" data-tr="autoRefillKi">${t(L, 'training.refill_ki')}</button>
      </div>
    `;

    bar.querySelectorAll('[data-tw]').forEach((b) =>
      b.addEventListener('click', () => {
        const w = (b as HTMLElement).dataset.tw as WeaponId;
        this.trainingWeapon = w;
        this.audio.play('unsheathe');
        this.actions.onTrainingWeaponChanged?.(w);
        this.render();
      })
    );

    bar.querySelectorAll('[data-beh]').forEach((b) =>
      b.addEventListener('click', () => {
        cfg.behavior = (b as HTMLElement).dataset.beh as TrainingDummyConfig['behavior'];
        this.actions.onTrainingChanged({ ...cfg });
        this.render();
      })
    );
    bar.querySelectorAll('[data-st]').forEach((b) =>
      b.addEventListener('click', () => {
        cfg.stance = parseInt((b as HTMLElement).dataset.st!, 10) as Stance;
        this.actions.onTrainingChanged({ ...cfg });
        this.render();
      })
    );
    bar.querySelectorAll('[data-tr]').forEach((b) =>
      b.addEventListener('click', () => {
        const k = (b as HTMLElement).dataset.tr as 'showFrameData' | 'infiniteArmor' | 'autoRefillKi';
        cfg[k] = !cfg[k];
        this.actions.onTrainingChanged({ ...cfg });
        this.render();
      })
    );

    this.screenLayer.appendChild(bar);
  }

  public isTrainingActive = false;

  private renderPauseModal(): void {
    const L = this.lang;
    const wrap = document.createElement('div');
    wrap.className = 'modal-backdrop';
    wrap.innerHTML = `
      <div class="ukiyo-panel modal-card compact" style="text-align:center">
        <div class="modal-title" style="margin-bottom:14px">${t(L, 'menu.paused')}</div>
        <div style="display:flex;flex-direction:column;gap:8px">
          <button class="crimson-btn" data-action="resume">${t(L, 'menu.resume')}</button>
          <button class="gold-btn" data-action="restart">${t(L, 'menu.restart')}</button>
          <button class="ghost-btn" data-action="settings">${t(L, 'menu.settings')}</button>
          <button class="ghost-btn" data-action="menu">${t(L, 'menu.to_menu')}</button>
        </div>
      </div>
    `;
    wrap.querySelector('[data-action="resume"]')?.addEventListener('click', () => {
      this.audio.play('ui_click');
      this.actions.onResume();
    });
    wrap.querySelector('[data-action="restart"]')?.addEventListener('click', () => {
      this.audio.play('ui_click');
      this.actions.onRestart();
    });
    wrap.querySelector('[data-action="settings"]')?.addEventListener('click', () => {
      this.audio.play('ui_click');
      this.returnFromSettings = 'paused';
      this.setScreen('settings');
    });
    wrap.querySelector('[data-action="menu"]')?.addEventListener('click', () => {
      this.audio.play('ui_click');
      this.actions.onReturnToMenu();
    });
    this.screenLayer.appendChild(wrap);
  }

  private renderScrollPicker(): void {
    const L = this.lang;
    const wrap = document.createElement('div');
    wrap.className = 'modal-backdrop';
    wrap.innerHTML = `
      <div class="scroll-picker-wrap">
        <div class="brand-sub" style="margin-bottom:4px">${t(L, 'hud.floor')} ${this.clearedFloor} — ${t(L, 'hud.floor_clear')}</div>
        <div class="modal-title">${t(L, 'hud.choose_scroll')}</div>
        <div class="scroll-cards-row">
          ${this.scrollChoices
            .map(
              (sc, idx) => `
            <button class="scroll-card rarity-${sc.rarity}" data-idx="${idx}">
              <div class="scroll-kanji">${sc.kanji}</div>
              <div class="scroll-rarity">${t(L, `hud.scroll_rarity_${sc.rarity}`)}</div>
              <div class="scroll-name">${t(L, sc.nameKey)}</div>
              <div class="scroll-desc">${t(L, sc.descKey)}</div>
            </button>`
            )
            .join('')}
        </div>
      </div>
    `;

    wrap.querySelectorAll('.scroll-card').forEach((card) => {
      card.addEventListener('mouseenter', () => this.audio.play('ui_hover'));
      card.addEventListener('click', () => {
        const idx = parseInt((card as HTMLElement).dataset.idx!, 10);
        const picked = this.scrollChoices[idx];
        if (picked) {
          this.audio.play('taiko');
          this.actions.onPickScroll(picked);
        }
      });
    });

    this.screenLayer.appendChild(wrap);
  }

  private renderRunSummary(): void {
    const L = this.lang;
    const sum = this.lastSummary;
    if (!sum) return;

    const wrap = document.createElement('div');
    wrap.className = 'modal-backdrop';
    wrap.innerHTML = `
      <div class="ukiyo-panel modal-card compact" style="text-align:center">
        <div class="hanko-seal" style="margin:0 auto 10px">${sum.victory ? '勝' : '敗'}</div>
        <div class="modal-title" style="color:${sum.victory ? 'var(--gold-bright)' : 'var(--crimson-bright)'}">
          ${sum.victory ? t(L, 'hud.victory') : t(L, 'hud.defeat')}
        </div>

        <div class="summary-stats">
          <div class="summary-cell"><span>${t(L, 'hud.kills')}</span><strong>${sum.kills}</strong></div>
          <div class="summary-cell"><span>${t(L, 'hud.deflects')}</span><strong>${sum.deflects}</strong></div>
          <div class="summary-cell"><span>${t(L, 'hud.seals_earned')}</span><strong>+${sum.sealsEarned}</strong></div>
          <div class="summary-cell">
            <span>${sum.mode === 'pagoda' ? t(L, 'hud.floor') : t(L, 'hud.combo')}</span>
            <strong>${sum.mode === 'pagoda' ? sum.floor : sum.maxCombo}</strong>
          </div>
        </div>

        <div class="modal-actions" style="justify-content:center">
          <button class="crimson-btn" data-action="restart">${t(L, 'menu.restart')}</button>
          <button class="gold-btn" data-action="dojo">${t(L, 'menu.dojo')}</button>
          <button class="ghost-btn" data-action="menu">${t(L, 'menu.to_menu')}</button>
        </div>
      </div>
    `;

    wrap.querySelector('[data-action="restart"]')?.addEventListener('click', () => {
      this.audio.play('taiko');
      this.actions.onRestart();
    });
    wrap.querySelector('[data-action="dojo"]')?.addEventListener('click', () => {
      this.audio.play('ui_click');
      this.actions.onReturnToMenu();
      this.setScreen('dojo');
    });
    wrap.querySelector('[data-action="menu"]')?.addEventListener('click', () => {
      this.audio.play('ui_click');
      this.actions.onReturnToMenu();
    });

    this.screenLayer.appendChild(wrap);
  }
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
