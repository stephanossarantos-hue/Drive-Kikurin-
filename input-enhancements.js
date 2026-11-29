const STORAGE_KEY = 'kikurin_g4_touch_layout_v1';
const SENSITIVITY_KEY = 'kikurin_g4_touch_sensitivity_v1';

export function installInputEnhancements(game) {
  const ui = game.ui;
  const controls = document.getElementById('set-controls');
  const gameplay = document.getElementById('tab-gameplay');
  const layer = document.getElementById('touch-controls');
  const canvas = game.renderer?.domElement;
  if (!ui || !layer || !canvas) return;

  // Keep the gamepad option supported in browsers which expose the Gamepad API.
  if (controls && !controls.querySelector('option[value="gamepad"]')) {
    const option = document.createElement('option');
    option.value = 'gamepad';
    option.textContent = 'Gamepad / Console Controller';
    controls.appendChild(option);
  }
  if (controls && !controls.querySelector('option[value="wheel"]')) {
    const option = document.createElement('option');
    option.value = 'wheel';
    option.textContent = 'Touch Steering Wheel';
    controls.appendChild(option);
  }

  const isTouch = () => ('ontouchstart' in window) || (navigator.maxTouchPoints > 0) || window.innerWidth <= 900;
  let sensitivity = 1;
  let layout = {};
  try {
    const savedSensitivity = Number(localStorage.getItem(SENSITIVITY_KEY));
    if (Number.isFinite(savedSensitivity) && savedSensitivity >= 0.4 && savedSensitivity <= 3) sensitivity = savedSensitivity;
    layout = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}') || {};
  } catch (_) { layout = {}; }
  ui.settings.touchSensitivity = sensitivity;
  ui.touch.rocket = false;

  // Sensitivity and touch HUD controls are inserted after the gameplay controls row.
  const addRange = (id, label, description, min, max, step, value, suffix, onChange) => {
    if (!gameplay || document.getElementById(id)) return;
    const row = document.createElement('div');
    row.className = 'setting-row';
    row.innerHTML = `<div class="setting-info"><label for="${id}">${label}</label><span>${description}</span></div><div class="range-wrap"><input type="range" id="${id}" min="${min}" max="${max}" step="${step}" value="${value}"><span class="range-val" id="${id}-value"></span></div>`;
    const controlRow = controls?.closest('.setting-row');
    gameplay.insertBefore(row, controlRow || null);
    const slider = row.querySelector(`#${id}`);
    const readout = row.querySelector(`#${id}-value`);
    const setValue = () => {
      const val = Number(slider.value);
      readout.textContent = `${val}${suffix}`;
      onChange(val);
    };
    slider.addEventListener('input', setValue);
    setValue();
  };

  addRange('set-touch-sensitivity', 'Screen sensitivity', 'Swipe up/down and left/right to orbit the camera.', 0.4, 3, 0.1, sensitivity, 'x', (value) => {
    sensitivity = value;
    ui.settings.touchSensitivity = value;
    try { localStorage.setItem(SENSITIVITY_KEY, String(value)); } catch (_) {}
  });

  const readNumber = (key, fallback, min, max) => {
    const value = Number(layout[key]);
    return Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback;
  };
  const saveLayout = () => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(layout)); } catch (_) {}
  };
  const applyLayout = (button, key) => {
    const saved = layout[key] || {};
    button.style.left = `${readNumber(`${key}X`, saved.x ?? 0, -45, 45)}%`;
    button.style.top = `${readNumber(`${key}Y`, saved.y ?? 0, -45, 45)}%`;
    button.style.setProperty('--touch-scale', String(readNumber(`${key}Size`, saved.size ?? 1, 0.65, 1.8)));
    button.style.setProperty('--touch-opacity', String(readNumber(`${key}Opacity`, saved.opacity ?? 0.72, 0.2, 1)));
    button.classList.add('touch-custom-position');
  };

  const editButton = document.createElement('button');
  editButton.type = 'button';
  editButton.id = 'btn-edit-screen';
  editButton.className = 'hud-icon-btn';
  editButton.textContent = 'EDIT SCREEN';
  editButton.setAttribute('aria-label', 'Edit touch controls');
  editButton.style.display = isTouch() ? 'inline-flex' : 'none';
  document.querySelector('.hud-top-right')?.insertBefore(editButton, document.getElementById('btn-open-settings'));

  const rocketButton = document.createElement('button');
  rocketButton.type = 'button';
  rocketButton.id = 'touch-rocket';
  rocketButton.className = 'touch-btn rocket-btn';
  rocketButton.textContent = 'ROCKET';
  rocketButton.setAttribute('aria-label', 'Hold for rocket lift');
  document.querySelector('.touch-right')?.appendChild(rocketButton);
  applyLayout(rocketButton, 'rocket');

  const wheel = document.createElement('div');
  wheel.id = 'touch-wheel';
  wheel.className = 'touch-wheel hidden';
  wheel.setAttribute('role', 'slider');
  wheel.setAttribute('aria-label', 'Touch steering wheel');
  wheel.innerHTML = '<span>↻</span>';
  layer.appendChild(wheel);
  applyLayout(wheel, 'wheel');

  const buttons = ['touch-left', 'touch-right', 'touch-gas', 'touch-brake', 'touch-drift', 'touch-rocket'];
  buttons.forEach((id) => {
    const element = document.getElementById(id);
    if (element) applyLayout(element, id.replace('touch-', ''));
  });

  const editPanel = document.createElement('section');
  editPanel.id = 'touch-edit-panel';
  editPanel.className = 'touch-edit-panel hidden';
  editPanel.innerHTML = '<strong>EDIT TOUCH SCREEN</strong><span>Drag a control to move it. Use these sliders for size and opacity.</span><label>Control size <input id="touch-size" type="range" min="0.65" max="1.8" step="0.05" value="1"></label><label>Transparency <input id="touch-opacity" type="range" min="0.2" max="1" step="0.05" value="0.72"></label><button id="touch-edit-done" type="button">DONE</button>';
  document.body.appendChild(editPanel);
  let editing = false;
  let selected = null;
  let activeDrag = null;
  const selectControl = (element, key) => {
    selected = { element, key };
    document.getElementById('touch-size').value = String(readNumber(`${key}Size`, layout[key]?.size ?? 1, 0.65, 1.8));
    document.getElementById('touch-opacity').value = String(readNumber(`${key}Opacity`, layout[key]?.opacity ?? 0.72, 0.2, 1));
  };
  const movableControls = [...buttons.map((id) => document.getElementById(id)), wheel].filter(Boolean);
  movableControls.forEach((element) => {
    const key = element.id === 'touch-wheel' ? 'wheel' : element.id.replace('touch-', '');
    element.addEventListener('pointerdown', (event) => {
      if (!editing) return;
      event.preventDefault();
      event.stopPropagation();
      selectControl(element, key);
      activeDrag = { pointerId: event.pointerId, key, element, x: event.clientX, y: event.clientY };
      element.setPointerCapture?.(event.pointerId);
    });
  });
  window.addEventListener('pointermove', (event) => {
    if (!editing || !activeDrag || event.pointerId !== activeDrag.pointerId) return;
    const dx = (event.clientX - activeDrag.x) / Math.max(1, window.innerWidth) * 100;
    const dy = (event.clientY - activeDrag.y) / Math.max(1, window.innerHeight) * 100;
    activeDrag.x = event.clientX;
    activeDrag.y = event.clientY;
    const { key, element } = activeDrag;
    const x = Math.min(45, Math.max(-45, readNumber(`${key}X`, layout[key]?.x ?? 0, -45, 45) + dx));
    const y = Math.min(45, Math.max(-45, readNumber(`${key}Y`, layout[key]?.y ?? 0, -45, 45) + dy));
    layout[key] = { ...(layout[key] || {}), x, y };
    applyLayout(element, key);
    saveLayout();
  });
  const endDrag = () => { activeDrag = null; };
  window.addEventListener('pointerup', endDrag);
  window.addEventListener('pointercancel', endDrag);
  document.getElementById('touch-size').addEventListener('input', (event) => {
    if (!selected) return;
    const size = Number(event.target.value);
    layout[selected.key] = { ...(layout[selected.key] || {}), size };
    applyLayout(selected.element, selected.key);
    saveLayout();
  });
  document.getElementById('touch-opacity').addEventListener('input', (event) => {
    if (!selected) return;
    const opacity = Number(event.target.value);
    layout[selected.key] = { ...(layout[selected.key] || {}), opacity };
    applyLayout(selected.element, selected.key);
    saveLayout();
  });
  const finishEdit = () => {
    editing = false;
    editPanel.classList.add('hidden');
    layer.classList.remove('editing');
    editButton.classList.remove('active');
  };
  editButton.addEventListener('click', () => {
    if (!isTouch()) return;
    editing = !editing;
    editPanel.classList.toggle('hidden', !editing);
    layer.classList.toggle('editing', editing);
    editButton.classList.toggle('active', editing);
  });
  document.getElementById('touch-edit-done').addEventListener('click', finishEdit);

  const bindHold = (element, key) => {
    const press = (event) => {
      if (editing) return;
      event.preventDefault();
      event.stopPropagation();
      ui.touch[key] = true;
      element.classList.add('pressed');
      element.setPointerCapture?.(event.pointerId);
    };
    const release = (event) => {
      event.preventDefault();
      ui.touch[key] = false;
      element.classList.remove('pressed');
    };
    element.addEventListener('pointerdown', press);
    element.addEventListener('pointerup', release);
    element.addEventListener('pointercancel', release);
    element.addEventListener('lostpointercapture', release);
  };
  bindHold(rocketButton, 'rocket');

  const updateTouchVisibility = ui._updateTouchVisibility.bind(ui);
  ui._updateTouchVisibility = () => {
    const scheme = ui.settings.controlScheme;
    const show = scheme === 'buttons' || scheme === 'tilt' || scheme === 'wheel' || (scheme === 'auto' && isTouch() && !ui.usingKeyboard);
    layer.classList.toggle('hidden', scheme === 'keyboard' || !show);
    wheel.classList.toggle('hidden', scheme !== 'wheel' || !show);
    layer.querySelector('.touch-left')?.classList.toggle('hidden', scheme === 'wheel');
    if (editButton) editButton.style.display = isTouch() ? 'inline-flex' : 'none';
    if (!isTouch() && editing) finishEdit();
  };
  ui._updateTouchVisibility();

  const status = document.createElement('div');
  status.id = 'controller-status';
  status.className = 'glass-pill';
  status.textContent = 'CONTROLLER: SEARCHING';
  status.setAttribute('aria-live', 'polite');
  document.querySelector('.hud-top-left')?.appendChild(status);

  let wheelSteer = 0;
  const wheelMove = (event) => {
    if (ui.settings.controlScheme !== 'wheel' || editing) return;
    const rect = wheel.getBoundingClientRect();
    const dx = (event.clientX - (rect.left + rect.width / 2)) / (rect.width / 2);
    wheelSteer = Math.max(-1, Math.min(1, dx * 1.35));
  };
  wheel.addEventListener('pointerdown', (event) => {
    if (editing) return;
    event.preventDefault();
    wheel.setPointerCapture?.(event.pointerId);
    wheelMove(event);
  });
  wheel.addEventListener('pointermove', (event) => { if (event.buttons || event.pressure) wheelMove(event); });
  const releaseWheel = () => { wheelSteer = 0; };
  wheel.addEventListener('pointerup', releaseWheel);
  wheel.addEventListener('pointercancel', releaseWheel);

  const originalGetInput = ui.getDrivingInput.bind(ui);
  ui.getDrivingInput = () => {
    const input = originalGetInput();
    const pads = typeof navigator.getGamepads === 'function' ? navigator.getGamepads() : [];
    const pad = Array.from(pads || []).find((item) => item?.connected);
    status.textContent = pad ? `PAD: ${pad.id.slice(0, 24)}` : 'CONTROLLER: NOT CONNECTED';
    if (ui.settings.controlScheme === 'wheel') input.steer = wheelSteer || input.steer;
    input.rocket = !!ui.touch.rocket;
    if (!pad || (ui.settings.controlScheme !== 'gamepad' && ui.settings.controlScheme !== 'auto')) return input;
    const axis = Number(pad.axes?.[0]) || 0;
    const deadzone = 0.16;
    const steer = Math.abs(axis) < deadzone ? 0 : Math.sign(axis) * ((Math.abs(axis) - deadzone) / (1 - deadzone));
    const value = (index) => {
      const button = pad.buttons?.[index];
      return Math.max(Number(button?.value) || 0, button?.pressed ? 1 : 0);
    };
    if (Math.abs(steer) > Math.abs(input.steer)) input.steer = steer;
    input.throttle = Math.max(input.throttle, value(7));
    input.brake = Math.max(input.brake, value(6));
    input.handbrake = input.handbrake || value(0) > 0.5;
    input.rocket = input.rocket || value(2) > 0.5;
    return input;
  };

  // Pointer swipes orbit the camera in every driving camera mode. Positive screen-up
  // increases elevation, so the view follows the swipe rather than inverting it.
  let dragging = false;
  let lastX = 0;
  let lastY = 0;
  canvas.style.touchAction = 'none';
  canvas.addEventListener('pointerdown', (event) => {
    if (editing || event.button > 0 || !game.isStarted || ui.isPaused || ui.isSettingsOpen) return;
    if (event.target.closest('button, input, select, .touch-btn, .touch-wheel, .modal-backdrop')) return;
    dragging = true;
    lastX = event.clientX;
    lastY = event.clientY;
    try { canvas.setPointerCapture(event.pointerId); } catch (_) {}
    event.preventDefault();
  });
  canvas.addEventListener('pointermove', (event) => {
    if (!dragging) return;
    const dx = event.clientX - lastX;
    const dy = event.clientY - lastY;
    lastX = event.clientX;
    lastY = event.clientY;
    const scale = Number(ui.settings.touchSensitivity) || 1;
    game.freeCamera.enabled = true;
    game.cameraMode = 2;
    game.freeCamera.yaw -= dx * 0.005 * scale;
    game.freeCamera.pitch = Math.max(-0.15, Math.min(1.05, game.freeCamera.pitch + dy * 0.005 * scale));
    event.preventDefault();
  });
  const stopCameraDrag = () => { dragging = false; };
  canvas.addEventListener('pointerup', stopCameraDrag);
  canvas.addEventListener('pointercancel', stopCameraDrag);
  canvas.addEventListener('lostpointercapture', stopCameraDrag);
  canvas.addEventListener('wheel', (event) => {
    if (!game.freeCamera.enabled) return;
    event.preventDefault();
    game.freeCamera.distance = Math.max(4, Math.min(28, game.freeCamera.distance + event.deltaY * 0.012));
  }, { passive: false });

  window.addEventListener('gamepadconnected', (event) => { status.textContent = `PAD: ${event.gamepad.id.slice(0, 24)}`; });
  window.addEventListener('gamepaddisconnected', () => { status.textContent = 'CONTROLLER: NOT CONNECTED'; });
}
