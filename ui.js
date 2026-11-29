const STORAGE_KEY = 'kikurin_g4_settings_v1';

export const DEFAULT_SETTINGS = {
  // Graphics
  quality: 'high',
  shadows: 'soft',
  resScale: 1.0,
  fogDistance: 460,
  timeOfDay: 'night',
  // Performance
  fpsCap: 60,
  bloom: true,
  headlightBeams: true,
  showStats: true,
  // Gameplay & Physics
  handlingMode: 'arcade',
  topSpeedMultiplier: 1.0,
  steerSensitivity: 1.0,
  fov: 65,
  controlScheme: 'auto',
  speedUnit: 'kmh',
  // Audio
  masterVolume: 0.7,
  engineSound: true,
  engineVolume: 0.65,
};

export class GameUI {
  constructor(callbacks) {
    this.callbacks = callbacks;
    this.settings = this._loadSettings();

    // Input state aggregated from Keyboard, Touch, and Device Tilt
    this.keys = {};
    this.touch = { left: false, right: false, gas: false, brake: false, drift: false };
    this.tiltSteer = 0;
    this.usingKeyboard = false;
    this.isSettingsOpen = false;
    this.isPaused = false;
    this._returnToPauseOnSettingsClose = false;

    this._cacheElements();
    this._bindEvents();
    this._syncUIWithSettings();
    this._updateTouchVisibility();
  }

  _loadSettings() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
      }
    } catch (e) {
      console.warn('Could not read settings from localStorage:', e);
    }
    return { ...DEFAULT_SETTINGS };
  }

  saveSettings() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.settings));
    } catch (e) {
      console.warn('Could not save settings to localStorage:', e);
    }
  }

  _cacheElements() {
    this.startScreen = document.getElementById('start-screen');
    this.hud = document.getElementById('hud');
    this.pauseModal = document.getElementById('pause-modal');
    this.settingsModal = document.getElementById('settings-modal');
    this.touchControls = document.getElementById('touch-controls');

    // HUD Readouts
    this.fpsCounter = document.getElementById('fps-counter');
    this.memCounter = document.getElementById('mem-counter');
    this.perfBadge = document.getElementById('perf-badge');
    this.modeBadge = document.getElementById('mode-badge');
    this.driftBadge = document.getElementById('drift-badge');
    this.cameraToast = document.getElementById('camera-toast');
    this.rpmBarFill = document.getElementById('rpm-bar-fill');
    this.gearValue = document.getElementById('gear-value');
    this.speedValue = document.getElementById('speed-value');
    this.speedUnitLabel = document.getElementById('speed-unit');
    this.headingValue = document.getElementById('heading-value');
    this.btnLights = document.getElementById('btn-lights');
  }

  _clearDrivingInputs() {
    this.keys = {};
    this.touch = { left: false, right: false, gas: false, brake: false, drift: false };
    document.querySelectorAll('.touch-btn').forEach((btn) => btn.classList.remove('pressed'));
  }

  _bindEvents() {
    // Start Screen Buttons
    document.getElementById('btn-start-drive').addEventListener('click', () => {
      this._requestLandscapeFullscreen();
      this.startScreen.classList.add('hidden');
      this.hud.classList.remove('hidden');
      this.isPaused = false;
      this.isSettingsOpen = false;
      this.callbacks.onStartGame?.();
    });

    document.getElementById('btn-start-settings').addEventListener('click', () => {
      this.openSettings(false);
    });

    // HUD Action Buttons
    this.btnLights.addEventListener('click', () => {
      const active = this.callbacks.onToggleLights?.();
      this.btnLights.classList.toggle('active', !!active);
    });

    document.getElementById('btn-camera').addEventListener('click', () => {
      this.callbacks.onCycleCamera?.();
    });

    document.getElementById('btn-reset').addEventListener('click', () => {
      this.callbacks.onResetCar?.();
      this.showCameraToast('POSITION RESET');
    });

    document.getElementById('btn-pause').addEventListener('click', () => {
      this.openPauseMenu();
    });

    document.getElementById('btn-open-settings').addEventListener('click', () => {
      this.openSettings(false);
    });

    // Pause Modal Buttons
    document.getElementById('btn-pause-resume').addEventListener('click', () => {
      this.closePauseMenu();
    });

    document.getElementById('btn-pause-restart').addEventListener('click', () => {
      this.callbacks.onResetCar?.();
      this.closePauseMenu();
      this.showCameraToast('RESTARTED');
    });

    document.getElementById('btn-pause-settings').addEventListener('click', () => {
      this.pauseModal.classList.add('hidden');
      this.openSettings(true);
    });

    document.getElementById('btn-pause-home').addEventListener('click', () => {
      this.closePauseMenu();
      this.hud.classList.add('hidden');
      this.startScreen.classList.remove('hidden');
      this.callbacks.onReturnToMenu?.();
    });

    // Settings Modal Buttons
    document.getElementById('btn-close-settings').addEventListener('click', () => {
      this.closeSettings();
    });

    document.getElementById('btn-resume-game').addEventListener('click', () => {
      this.closeSettings();
    });

    document.getElementById('btn-reset-defaults').addEventListener('click', () => {
      this.settings = { ...DEFAULT_SETTINGS };
      this.saveSettings();
      this._syncUIWithSettings();
      this._updateTouchVisibility();
      this.callbacks.onSettingsChanged?.(this.settings);
    });

    // Settings Tabs
    document.querySelectorAll('.tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.tab-btn').forEach((b) => {
          b.classList.remove('active');
          b.setAttribute('aria-selected', 'false');
        });
        document.querySelectorAll('.tab-panel').forEach((p) => p.classList.remove('active'));
        btn.classList.add('active');
        btn.setAttribute('aria-selected', 'true');
        document.getElementById(`tab-${btn.dataset.tab}`)?.classList.add('active');
      });
    });

    // Keyboard Controls
    window.addEventListener('keydown', (e) => {
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
        e.preventDefault();
      }
      this.keys[e.code] = true;

      if (!this.usingKeyboard && ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
        this.usingKeyboard = true;
        this._updateTouchVisibility();
      }

      if (e.code === 'KeyC' && !this.isPaused && !this.isSettingsOpen) {
        this.callbacks.onCycleCamera?.();
      }
      if (e.code === 'KeyR' && !this.isPaused && !this.isSettingsOpen) {
        this.callbacks.onResetCar?.();
        this.showCameraToast('POSITION RESET');
      }
      if (e.code === 'KeyL' && !this.isPaused && !this.isSettingsOpen) {
        const active = this.callbacks.onToggleLights?.();
        this.btnLights.classList.toggle('active', !!active);
      }
      if (e.code === 'KeyP' || e.code === 'Escape') {
        if (this.isSettingsOpen) {
          this.closeSettings();
        } else if (this.isPaused) {
          this.closePauseMenu();
        } else if (this.startScreen.classList.contains('hidden')) {
          this.openPauseMenu();
        }
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keys[e.code] = false;
    });

    window.addEventListener('blur', () => {
      this._clearDrivingInputs();
    });

    // Multi-Touch Pedal & Steering Binding
    const bindTouchBtn = (id, key) => {
      const el = document.getElementById(id);
      if (!el) return;
      const press = (e) => {
        e.preventDefault();
        if (el.setPointerCapture && e.pointerId !== undefined) {
          try { el.setPointerCapture(e.pointerId); } catch (_) {}
        }
        this.touch[key] = true;
        el.classList.add('pressed');
      };
      const release = (e) => {
        e.preventDefault();
        this.touch[key] = false;
        el.classList.remove('pressed');
      };
      el.addEventListener('pointerdown', press);
      el.addEventListener('pointerup', release);
      el.addEventListener('pointercancel', release);
      el.addEventListener('lostpointercapture', release);
    };

    bindTouchBtn('touch-left', 'left');
    bindTouchBtn('touch-right', 'right');
    bindTouchBtn('touch-gas', 'gas');
    bindTouchBtn('touch-brake', 'brake');
    bindTouchBtn('touch-drift', 'drift');

    // Device Orientation (Tilt Steering in Portrait or Landscape)
    window.addEventListener('deviceorientation', (e) => {
      if (this.settings.controlScheme !== 'tilt') return;
      const isLandscape = window.innerWidth >= window.innerHeight;
      const rawTilt = isLandscape ? e.beta : e.gamma;
      if (rawTilt === null || rawTilt === undefined) return;
      const deadzone = 4;
      const maxTilt = 28;
      let val = rawTilt;
      if (Math.abs(val) < deadzone) val = 0;
      else val = (val - Math.sign(val) * deadzone) / (maxTilt - deadzone);
      this.tiltSteer = Math.max(-1, Math.min(1, val));
    });

    this._bindSettingControls();
  }

  _bindSettingControls() {
    const updateAndEmit = () => {
      this.saveSettings();
      this._updateTouchVisibility();
      this.callbacks.onSettingsChanged?.(this.settings);
    };

    // Graphics: Quality Preset
    document.getElementById('set-quality').addEventListener('change', (e) => {
      const q = e.target.value;
      this.settings.quality = q;
      const presets = {
        low:    { shadows: 'off',   resScale: 0.7,  fogDistance: 240, bloom: false, headlightBeams: false },
        medium: { shadows: 'soft',  resScale: 0.85, fogDistance: 360, bloom: false, headlightBeams: true },
        high:   { shadows: 'soft',  resScale: 1.0,  fogDistance: 460, bloom: true,  headlightBeams: true },
        ultra:  { shadows: 'sharp', resScale: 1.0,  fogDistance: 650, bloom: true,  headlightBeams: true },
      };
      Object.assign(this.settings, presets[q]);
      this._syncUIWithSettings();
      updateAndEmit();
    });

    document.getElementById('set-shadows').addEventListener('change', (e) => {
      this.settings.shadows = e.target.value;
      updateAndEmit();
    });

    document.getElementById('set-res-scale').addEventListener('input', (e) => {
      this.settings.resScale = parseFloat(e.target.value);
      document.getElementById('val-res-scale').textContent = `${this.settings.resScale.toFixed(2)}x`;
      updateAndEmit();
    });

    document.getElementById('set-fog-dist').addEventListener('input', (e) => {
      this.settings.fogDistance = parseInt(e.target.value, 10);
      document.getElementById('val-fog-dist').textContent = `${this.settings.fogDistance}m`;
      updateAndEmit();
    });

    document.querySelectorAll('#set-time-of-day .seg-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.settings.timeOfDay = btn.dataset.val;
        this._syncSegmented('set-time-of-day', this.settings.timeOfDay);
        updateAndEmit();
      });
    });

    // Performance
    document.getElementById('set-fps-cap').addEventListener('change', (e) => {
      this.settings.fpsCap = parseInt(e.target.value, 10);
      updateAndEmit();
    });

    document.getElementById('set-bloom').addEventListener('change', (e) => {
      this.settings.bloom = e.target.checked;
      updateAndEmit();
    });

    document.getElementById('set-beams').addEventListener('change', (e) => {
      this.settings.headlightBeams = e.target.checked;
      updateAndEmit();
    });

    document.getElementById('set-show-stats').addEventListener('change', (e) => {
      this.settings.showStats = e.target.checked;
      this.perfBadge.classList.toggle('hidden', !this.settings.showStats);
      updateAndEmit();
    });

    // Gameplay & Physics
    document.getElementById('set-handling').addEventListener('change', (e) => {
      this.settings.handlingMode = e.target.value;
      this.modeBadge.textContent = this.settings.handlingMode.toUpperCase();
      updateAndEmit();
    });

    document.getElementById('set-top-speed').addEventListener('input', (e) => {
      this.settings.topSpeedMultiplier = parseFloat(e.target.value);
      document.getElementById('val-top-speed').textContent = `${this.settings.topSpeedMultiplier.toFixed(2)}x`;
      updateAndEmit();
    });

    document.getElementById('set-steer-sens').addEventListener('input', (e) => {
      this.settings.steerSensitivity = parseFloat(e.target.value);
      document.getElementById('val-steer-sens').textContent = `${this.settings.steerSensitivity.toFixed(2)}x`;
      updateAndEmit();
    });

    document.getElementById('set-fov').addEventListener('input', (e) => {
      this.settings.fov = parseInt(e.target.value, 10);
      document.getElementById('val-fov').textContent = `${this.settings.fov}°`;
      updateAndEmit();
    });

    document.getElementById('set-controls').addEventListener('change', (e) => {
      this.settings.controlScheme = e.target.value;
      if (e.target.value === 'buttons' || e.target.value === 'tilt') {
        this.usingKeyboard = false;
      }
      if (e.target.value === 'tilt' && typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
        DeviceOrientationEvent.requestPermission().catch(() => {});
      }
      updateAndEmit();
    });

    document.querySelectorAll('#set-speed-unit .seg-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.settings.speedUnit = btn.dataset.val;
        this._syncSegmented('set-speed-unit', this.settings.speedUnit);
        this.speedUnitLabel.textContent = this.settings.speedUnit.toUpperCase();
        updateAndEmit();
      });
    });

    // Audio
    document.getElementById('set-master-vol').addEventListener('input', (e) => {
      this.settings.masterVolume = parseFloat(e.target.value);
      document.getElementById('val-master-vol').textContent = `${Math.round(this.settings.masterVolume * 100)}%`;
      updateAndEmit();
    });

    document.getElementById('set-engine-sound').addEventListener('change', (e) => {
      this.settings.engineSound = e.target.checked;
      updateAndEmit();
    });

    document.getElementById('set-engine-vol').addEventListener('input', (e) => {
      this.settings.engineVolume = parseFloat(e.target.value);
      document.getElementById('val-engine-vol').textContent = `${Math.round(this.settings.engineVolume * 100)}%`;
      updateAndEmit();
    });
  }

  _syncSegmented(containerId, activeVal) {
    document.querySelectorAll(`#${containerId} .seg-btn`).forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.val === activeVal);
    });
  }

  _syncUIWithSettings() {
    const s = this.settings;
    document.getElementById('set-quality').value = s.quality;
    document.getElementById('set-shadows').value = s.shadows;
    document.getElementById('set-res-scale').value = s.resScale;
    document.getElementById('val-res-scale').textContent = `${s.resScale.toFixed(2)}x`;
    document.getElementById('set-fog-dist').value = s.fogDistance;
    document.getElementById('val-fog-dist').textContent = `${s.fogDistance}m`;
    this._syncSegmented('set-time-of-day', s.timeOfDay);

    document.getElementById('set-fps-cap').value = String(s.fpsCap);
    document.getElementById('set-bloom').checked = s.bloom;
    document.getElementById('set-beams').checked = s.headlightBeams;
    document.getElementById('set-show-stats').checked = s.showStats;
    this.perfBadge.classList.toggle('hidden', !s.showStats);

    document.getElementById('set-handling').value = s.handlingMode;
    this.modeBadge.textContent = s.handlingMode.toUpperCase();
    document.getElementById('set-top-speed').value = s.topSpeedMultiplier;
    document.getElementById('val-top-speed').textContent = `${s.topSpeedMultiplier.toFixed(2)}x`;
    document.getElementById('set-steer-sens').value = s.steerSensitivity;
    document.getElementById('val-steer-sens').textContent = `${s.steerSensitivity.toFixed(2)}x`;
    document.getElementById('set-fov').value = s.fov;
    document.getElementById('val-fov').textContent = `${s.fov}°`;
    document.getElementById('set-controls').value = s.controlScheme;
    this._syncSegmented('set-speed-unit', s.speedUnit);
    this.speedUnitLabel.textContent = s.speedUnit.toUpperCase();

    document.getElementById('set-master-vol').value = s.masterVolume;
    document.getElementById('val-master-vol').textContent = `${Math.round(s.masterVolume * 100)}%`;
    document.getElementById('set-engine-sound').checked = s.engineSound;
    document.getElementById('set-engine-vol').value = s.engineVolume;
    document.getElementById('val-engine-vol').textContent = `${Math.round(s.engineVolume * 100)}%`;
  }

  _updateTouchVisibility() {
    const scheme = this.settings.controlScheme;
    const isTouchDevice = 'ontouchstart' in window || navigator.maxTouchPoints > 0 || window.innerWidth <= 900;
    const steerLeft = document.getElementById('touch-left');
    const steerRight = document.getElementById('touch-right');

    if (scheme === 'keyboard') {
      this.touchControls.classList.add('hidden');
      return;
    }

    if (scheme === 'auto') {
      const show = isTouchDevice && !this.usingKeyboard;
      this.touchControls.classList.toggle('hidden', !show);
      steerLeft.classList.remove('hidden');
      steerRight.classList.remove('hidden');
      return;
    }

    if (scheme === 'buttons') {
      this.touchControls.classList.remove('hidden');
      steerLeft.classList.remove('hidden');
      steerRight.classList.remove('hidden');
      return;
    }

    if (scheme === 'tilt') {
      this.touchControls.classList.remove('hidden');
      steerLeft.classList.add('hidden');
      steerRight.classList.add('hidden');
    }
  }

  _requestLandscapeFullscreen() {
    const el = document.documentElement;
    if (el.requestFullscreen) {
      el.requestFullscreen().catch(() => {});
    }
    if (screen.orientation && screen.orientation.lock) {
      screen.orientation.lock('landscape').catch(() => {});
    }
  }

  openPauseMenu() {
    this._clearDrivingInputs();
    this.isPaused = true;
    this.pauseModal.classList.remove('hidden');
  }

  closePauseMenu() {
    this.isPaused = false;
    this.pauseModal.classList.add('hidden');
  }

  openSettings(fromPause = false) {
    this._clearDrivingInputs();
    this._returnToPauseOnSettingsClose = fromPause;
    this.isSettingsOpen = true;
    this.settingsModal.classList.remove('hidden');
  }

  closeSettings() {
    this.isSettingsOpen = false;
    this.settingsModal.classList.add('hidden');
    if (this._returnToPauseOnSettingsClose) {
      this._returnToPauseOnSettingsClose = false;
      this.isPaused = true;
      this.pauseModal.classList.remove('hidden');
    } else {
      this.isPaused = false;
    }
  }

  showCameraToast(label) {
    this.cameraToast.textContent = label;
    this.cameraToast.classList.remove('hidden');
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => {
      this.cameraToast.classList.add('hidden');
    }, 1400);
  }

  getDrivingInput() {
    const k = this.keys;
    const t = this.touch;

    const throttle = (k['KeyW'] || k['ArrowUp'] || t.gas) ? 1 : 0;
    const brake = (k['KeyS'] || k['ArrowDown'] || t.brake) ? 1 : 0;
    const handbrake = !!(k['Space'] || t.drift);

    let steer = 0;
    if (k['KeyA'] || k['ArrowLeft'] || t.left) steer -= 1;
    if (k['KeyD'] || k['ArrowRight'] || t.right) steer += 1;
    if (this.settings.controlScheme === 'tilt' && steer === 0) {
      steer = this.tiltSteer;
    }

    return { throttle, brake, handbrake, steer };
  }

  updateHUD(car, fps) {
    const speedMps = Math.abs(car.forwardSpeed);
    const displaySpeed = this.settings.speedUnit === 'mph'
      ? Math.round(speedMps * 2.23694)
      : Math.round(speedMps * 3.6);

    this.speedValue.textContent = displaySpeed;
    this.gearValue.textContent = car.gear;
    this.rpmBarFill.style.width = `${Math.round(car.rpm * 100)}%`;

    // Compass heading
    const deg = (((-car.heading * 180) / Math.PI) % 360 + 360) % 360;
    const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
    const cardinal = dirs[Math.round(deg / 45) % 8];
    this.headingValue.textContent = `${cardinal} ${String(Math.round(deg)).padStart(3, '0')}°`;

    this.driftBadge.classList.toggle('hidden', car.driftIntensity < 0.35);

    if (this.settings.showStats && fps !== null) {
      this.fpsCounter.textContent = `${fps} FPS`;
      if (performance && performance.memory) {
        const mb = Math.round(performance.memory.usedJSHeapSize / (1024 * 1024));
        this.memCounter.textContent = ` | ${mb} MB`;
        this.memCounter.classList.remove('hidden');
      }
    }
  }
}
