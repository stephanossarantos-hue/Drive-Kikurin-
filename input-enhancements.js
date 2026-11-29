const TOUCH_SENSITIVITY_KEY = 'kikurin_g4_touch_sensitivity_v1';

export function installInputEnhancements(game) {
  const ui = game.ui;
  const controlsSelect = document.getElementById('set-controls');
  const gameplayPanel = document.getElementById('tab-gameplay');
  const touchControls = document.getElementById('touch-controls');

  if (controlsSelect && !controlsSelect.querySelector('option[value="gamepad"]')) {
    const option = document.createElement('option');
    option.value = 'gamepad';
    option.textContent = 'Gamepad / Console Controller';
    controlsSelect.appendChild(option);
  }

  let touchSensitivity = 1;
  try {
    const saved = Number(localStorage.getItem(TOUCH_SENSITIVITY_KEY));
    if (Number.isFinite(saved) && saved >= 0.5 && saved <= 2) touchSensitivity = saved;
  } catch (_) {}
  ui.settings.touchSensitivity = touchSensitivity;

  if (gameplayPanel && !document.getElementById('set-touch-sensitivity')) {
    const row = document.createElement('div');
    row.className = 'setting-row';
    row.innerHTML = '<div class="setting-info"><label for="set-touch-sensitivity">Screen / Camera Sensitivity</label><span>Swipe up, down, left or right to look around</span></div><div class="range-wrap"><input type="range" id="set-touch-sensitivity" min="0.5" max="2" step="0.1" value="1"><span id="val-touch-sensitivity" class="range-val">1.0x</span></div>';
    const controlsRow = document.getElementById('set-controls')?.closest('.setting-row');
    gameplayPanel.insertBefore(row, controlsRow || null);
    const slider = row.querySelector('#set-touch-sensitivity');
    const value = row.querySelector('#val-touch-sensitivity');
    slider.value = String(touchSensitivity);
    value.textContent = `${touchSensitivity.toFixed(1)}x`;
    slider.addEventListener('input', () => {
      touchSensitivity = Number(slider.value);
      ui.settings.touchSensitivity = touchSensitivity;
      value.textContent = `${touchSensitivity.toFixed(1)}x`;
      try { localStorage.setItem(TOUCH_SENSITIVITY_KEY, String(touchSensitivity)); } catch (_) {}
    });
  }

  const updateTouchVisibility = ui._updateTouchVisibility.bind(ui);
  ui._updateTouchVisibility = () => {
    if (ui.settings.controlScheme === 'gamepad') {
      touchControls?.classList.add('hidden');
      return;
    }
    updateTouchVisibility();
  };
  ui._updateTouchVisibility();

  const controlsStatus = document.createElement('div');
  controlsStatus.id = 'controller-status';
  controlsStatus.className = 'glass-pill';
  controlsStatus.textContent = 'CONTROLLER: SEARCHING';
  controlsStatus.setAttribute('aria-live', 'polite');
  document.querySelector('.hud-top-left')?.appendChild(controlsStatus);

  const originalGetInput = ui.getDrivingInput.bind(ui);
  ui.getDrivingInput = () => {
    const input = originalGetInput();
    const pads = typeof navigator.getGamepads === 'function' ? navigator.getGamepads() : [];
    const pad = Array.from(pads || []).find((item) => item?.connected);
    controlsStatus.textContent = pad ? `PAD: ${pad.id.slice(0, 24)}` : 'CONTROLLER: NOT CONNECTED';
    if (!pad || (ui.settings.controlScheme !== 'gamepad' && ui.settings.controlScheme !== 'auto')) return input;

    const axis = Number(pad.axes?.[0]) || 0;
    const deadzone = 0.16;
    const steer = Math.abs(axis) < deadzone ? 0 : Math.sign(axis) * ((Math.abs(axis) - deadzone) / (1 - deadzone));
    const buttonValue = (index) => {
      const button = pad.buttons?.[index];
      return Math.max(Number(button?.value) || 0, button?.pressed ? 1 : 0);
    };
    input.steer = Math.abs(steer) > Math.abs(input.steer) ? steer : input.steer;
    input.throttle = Math.max(input.throttle, buttonValue(7));
    input.brake = Math.max(input.brake, buttonValue(6));
    input.handbrake = input.handbrake || buttonValue(0) > 0.5;
    return input;
  };

  // Dragging the visible game canvas orbits the camera around the car on touch and mouse.
  const canvas = game.renderer.domElement;
  canvas.style.touchAction = 'none';
  let dragging = false;
  let lastX = 0;
  let lastY = 0;
  canvas.addEventListener('pointerdown', (event) => {
    if (event.button > 0 || event.target.closest('button, input, select, .modal-backdrop')) return;
    if (!game.isStarted || ui.isPaused || ui.isSettingsOpen) return;
    dragging = true;
    lastX = event.clientX;
    lastY = event.clientY;
    if (canvas.setPointerCapture) {
      try { canvas.setPointerCapture(event.pointerId); } catch (_) {}
    }
    event.preventDefault();
  });
  canvas.addEventListener('pointermove', (event) => {
    if (!dragging) return;
    const dx = event.clientX - lastX;
    const dy = event.clientY - lastY;
    lastX = event.clientX;
    lastY = event.clientY;
    const sensitivity = Number(ui.settings.touchSensitivity) || 1;
    game.freeCamera.enabled = true;
    game.cameraMode = 2;
    game.freeCamera.yaw -= dx * 0.005 * sensitivity;
    game.freeCamera.pitch = Math.max(-0.15, Math.min(1.05, game.freeCamera.pitch - dy * 0.005 * sensitivity));
    event.preventDefault();
  });
  const stopDrag = (event) => {
    dragging = false;
    if (event?.pointerId !== undefined && canvas.hasPointerCapture?.(event.pointerId)) {
      try { canvas.releasePointerCapture(event.pointerId); } catch (_) {}
    }
  };
  canvas.addEventListener('pointerup', stopDrag);
  canvas.addEventListener('pointercancel', stopDrag);
  canvas.addEventListener('lostpointercapture', () => { dragging = false; });
  canvas.addEventListener('wheel', (event) => {
    if (!game.freeCamera.enabled) return;
    event.preventDefault();
    game.freeCamera.distance = Math.max(4, Math.min(28, game.freeCamera.distance + event.deltaY * 0.012));
  }, { passive: false });

  window.addEventListener('gamepadconnected', (event) => {
    controlsStatus.textContent = `PAD: ${event.gamepad.id.slice(0, 24)}`;
  });
  window.addEventListener('gamepaddisconnected', () => {
    controlsStatus.textContent = 'CONTROLLER: NOT CONNECTED';
  });
}
