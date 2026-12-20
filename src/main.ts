import './ui/styles.css';
import { PixelCanvas } from './render/PixelCanvas';
import { GameLoop } from './engine/Loop';
import { InputManager } from './engine/Input';
import { SaveSystem } from './modes/SaveSystem';
import { AudioEngine } from './audio/AudioEngine';
import { GameSession, SessionStartOptions } from './modes/GameSession';
import { MenuBackdrop } from './modes/MenuBackdrop';
import { UIManager } from './ui/UIManager';
import { PALETTE } from './render/Palette';

const canvasEl = document.getElementById('game-canvas') as HTMLCanvasElement;
const uiRoot = document.getElementById('ui-root') as HTMLElement;

const pixelCanvas = new PixelCanvas(canvasEl);
const input = new InputManager(canvasEl);
const saveSystem = new SaveSystem();
const audio = new AudioEngine();
const menuBackdrop = new MenuBackdrop(saveSystem.data);

let lastStartOpts: SessionStartOptions = {
  mode: 'pagoda',
  difficulty: 'samurai',
};

const syncAllSettings = (): void => {
  const s = saveSystem.data.settings;
  audio.setVolumes(s.sfxVolume, s.musicVolume);
  input.useMouseStance = s.useMouseStance;
  session.syncSettings();
};

const session = new GameSession(saveSystem, {
  onSound: (sound) => audio.play(sound),
  onArenaChanged: (arena) => audio.setArenaAmbience(arena),
  onIntensityChanged: (intensity) => audio.setMusicIntensity(intensity),
  onBossIntro: (name, title) => ui.showBossBanner(name, title),
  onShowScrollPicker: (choices, floor) => {
    input.enabled = false;
    ui.showScrollPicker(choices, floor);
  },
  onRunEnded: (summary) => {
    input.enabled = false;
    ui.isTrainingActive = false;
    audio.setMusicIntensity('menu');
    ui.showRunSummary(summary);
  },
});

const ui = new UIManager(uiRoot, saveSystem, audio, {
  onStartSession: (opts) => {
    lastStartOpts = opts;
    ui.isTrainingActive = opts.mode === 'training';
    ui.setScreen('playing');
    session.start(opts);
    input.enabled = true;
  },
  onResume: () => {
    session.paused = false;
    input.enabled = true;
    ui.setScreen('playing');
  },
  onRestart: () => {
    ui.isTrainingActive = lastStartOpts.mode === 'training';
    ui.setScreen('playing');
    session.start(lastStartOpts);
    input.enabled = true;
  },
  onReturnToMenu: () => {
    session.stop();
    input.enabled = false;
    ui.isTrainingActive = false;
    audio.setArenaAmbience('moonlit_bridge');
    audio.setMusicIntensity('menu');
    menuBackdrop.syncAppearance(saveSystem.data);
    ui.setScreen('main_menu');
  },
  onPickScroll: (scroll) => {
    ui.setScreen('playing');
    session.pickScroll(scroll);
    input.enabled = true;
  },
  onSettingsChanged: () => syncAllSettings(),
  onAppearanceChanged: () => menuBackdrop.syncAppearance(saveSystem.data),
  onTrainingChanged: (cfg) => {
    session.trainingConfig = cfg;
  },
  onTrainingWeaponChanged: (weapon) => {
    session.setTrainingWeapon(weapon);
  },
});

// Wire Escape pause & menu back toggle
input.onPausePressed = () => {
  if (session.active && !session.awaitingScroll) {
    if (ui.screen === 'settings') {
      ui.handleEscape();
      return;
    }
    if (session.paused) {
      session.paused = false;
      input.enabled = true;
      ui.setScreen('playing');
    } else {
      session.paused = true;
      input.enabled = false;
      ui.setScreen('paused');
    }
  } else if (!session.active) {
    ui.handleEscape();
  }
};

// Unlock Web Audio gracefully on first user interaction
const unlockOnce = () => {
  audio.unlock();
  syncAllSettings();
  window.removeEventListener('pointerdown', unlockOnce);
  window.removeEventListener('keydown', unlockOnce);
};
window.addEventListener('pointerdown', unlockOnce);
window.addEventListener('keydown', unlockOnce);

syncAllSettings();

const loop = new GameLoop(
  (dt) => {
    if (session.active) {
      session.update(dt, input);
    } else {
      menuBackdrop.update(dt);
    }
    input.endFrame();
  },
  () => {
    const ctx = pixelCanvas.ctx;
    pixelCanvas.clear(PALETTE.voidInk);

    if (session.active) {
      session.renderWorld(ctx);
      pixelCanvas.present(
        session.camera.renderX,
        session.camera.renderY,
        session.camera.zoom,
        session.camera.kurosawaFlash,
        session.camera.crimsonFlash,
        (hudCtx) => session.renderHUD(hudCtx, loop.fps)
      );
    } else {
      menuBackdrop.render(ctx);
      pixelCanvas.present(0, 0, 1, 0, 0);
    }
  }
);

loop.start();
