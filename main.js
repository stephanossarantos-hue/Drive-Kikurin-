import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { KikurinG4 } from './car.js';
import { CityWorld } from './world.js';
import { GameUI } from './ui.js';
import { EngineAudio } from './audio.js';
import { installInputEnhancements } from './input-enhancements.js';

class KikurinGame {
  constructor() {
    this.container = document.getElementById('canvas-container');
    this.isStarted = false;
    this.cameraMode = 0;
    this.cameraNames = ['CHASE CAM', 'HOOD CAM', 'FAR CAM'];
    this.freeCamera = { enabled: false, yaw: 0, pitch: 0.42, distance: 9 };
    this.camPos = new THREE.Vector3(0, 5, 28);
    this.camLook = new THREE.Vector3(0, 1, 10);
    this.lastFrameTime = performance.now();
    this.lastRenderTime = performance.now();
    this.frameCount = 0;
    this.fpsAccumTime = 0;
    this.currentFps = 0;
    this.audio = new EngineAudio();

    this._initScene();
    this._initLighting();
    this._initPostProcessing();
    this.world = new CityWorld(this.scene);
    this.car = new KikurinG4(this.scene);

    this.ui = new GameUI({
      onStartGame: () => {
        this.isStarted = true;
        this.audio.init();
        this.audio.setSettings(this.ui.settings);
      },
      onReturnToMenu: () => {
        this.isStarted = false;
        this.car.reset();
      },
      onSettingsChanged: (settings) => this.applySettings(settings),
      onCycleCamera: () => this.cycleCamera(),
      onResetCar: () => this.car.reset(),
      onToggleLights: () => this.toggleHeadlights(),
    });

    installInputEnhancements(this);
    this.applySettings(this.ui.settings);
    window.addEventListener('resize', () => this._onResize());
    requestAnimationFrame((t) => this._loop(t));
  }

  _initScene() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x070b14);
    this.scene.fog = new THREE.FogExp2(0x070b14, 0.0024);
    this.camera = new THREE.PerspectiveCamera(65, window.innerWidth / window.innerHeight, 0.2, 900);
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.container.appendChild(this.renderer.domElement);
  }

  _initLighting() {
    this.hemiLight = new THREE.HemisphereLight(0x6ea8ff, 0x161b26, 0.65);
    this.scene.add(this.hemiLight);
    this.sunLight = new THREE.DirectionalLight(0x9ec5ff, 1.35);
    this.sunLight.position.set(60, 110, 45);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 260;
    const d = 65;
    Object.assign(this.sunLight.shadow.camera, { left: -d, right: d, top: d, bottom: -d });
    this.sunLight.shadow.bias = -0.0005;
    this.scene.add(this.sunLight, this.sunLight.target);
  }

  _initPostProcessing() {
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloomPass = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.52, 0.45, 0.85);
    this.composer.addPass(this.bloomPass);
  }

  applySettings(s) {
    const baseDpr = Math.min(window.devicePixelRatio || 1, 2);
    const pixelRatio = baseDpr * s.resScale;
    this.renderer.setPixelRatio(pixelRatio);
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.composer.setPixelRatio(pixelRatio);
    this.composer.setSize(window.innerWidth, window.innerHeight);

    if (s.shadows === 'off') {
      this.renderer.shadowMap.enabled = false;
      this.sunLight.castShadow = false;
    } else {
      this.renderer.shadowMap.enabled = true;
      this.sunLight.castShadow = true;
      this.renderer.shadowMap.type = s.shadows === 'sharp' ? THREE.BasicShadowMap : THREE.PCFSoftShadowMap;
      const mapSize = s.shadows === 'sharp' ? 2048 : 1024;
      if (this.sunLight.shadow.mapSize.width !== mapSize) {
        this.sunLight.shadow.mapSize.set(mapSize, mapSize);
        this.sunLight.shadow.map?.dispose();
        this.sunLight.shadow.map = null;
      }
    }
    this.renderer.shadowMap.needsUpdate = true;

    const themes = {
      night: { sky: 0x070b14, hemiSky: 0x5c8aff, hemiGround: 0x101522, hemiInt: 0.65, sunColor: 0x8ab8ff, sunInt: 1.25, windowGlow: 1.05 },
      dawn: { sky: 0xffaa78, hemiSky: 0xffc28f, hemiGround: 0x3e3442, hemiInt: 1.05, sunColor: 0xff875c, sunInt: 2.0, windowGlow: 0.45 },
      sunset: { sky: 0x261429, hemiSky: 0xff7b54, hemiGround: 0x1d162b, hemiInt: 0.95, sunColor: 0xff9e5e, sunInt: 2.1, windowGlow: 0.75 },
      day: { sky: 0x6fb4f5, hemiSky: 0xdbeeff, hemiGround: 0x3b4252, hemiInt: 1.15, sunColor: 0xfff5e4, sunInt: 2.6, windowGlow: 0.12 },
    };
    const theme = themes[s.timeOfDay] || themes.night;
    this.scene.background.setHex(theme.sky);
    this.scene.fog = new THREE.Fog(theme.sky, s.fogDistance * 0.28, s.fogDistance);
    this.camera.far = s.fogDistance + 180;
    this.camera.fov = s.fov;
    this.camera.updateProjectionMatrix();
    this.hemiLight.color.setHex(theme.hemiSky);
    this.hemiLight.groundColor.setHex(theme.hemiGround);
    this.hemiLight.intensity = theme.hemiInt;
    this.sunLight.color.setHex(theme.sunColor);
    this.sunLight.intensity = theme.sunInt;
    this.world.setWindowGlow(theme.windowGlow);
    this.bloomPass.enabled = !!s.bloom;
    this.car.setHeadlights(this.car.headlightsOn, !!s.headlightBeams);
    this.car.setPhysicsSettings({ handlingMode: s.handlingMode, topSpeedMultiplier: s.topSpeedMultiplier, steerSensitivity: s.steerSensitivity });
    this.audio.setSettings({ masterVolume: s.masterVolume, engineSound: s.engineSound, engineVolume: s.engineVolume });
  }

  cycleCamera() {
    this.cameraMode = (this.cameraMode + 1) % this.cameraNames.length;
    if (this.cameraMode === 2) {
      this.freeCamera.enabled = true;
    } else {
      this.freeCamera.enabled = false;
    }
    this.ui.showCameraToast(this.freeCamera.enabled ? 'FREE CAMERA' : this.cameraNames[this.cameraMode]);
  }

  toggleHeadlights() {
    const next = !this.car.headlightsOn;
    this.car.setHeadlights(next, this.ui.settings.headlightBeams);
    return next;
  }

  _updateCamera(dt) {
    if (this.freeCamera?.enabled) {
      const target = this.car.position.clone().add(new THREE.Vector3(0, 0.9, 0));
      const { yaw, pitch, distance } = this.freeCamera;
      const horizontal = Math.cos(pitch) * distance;
      this.camera.position.set(target.x + Math.sin(yaw) * horizontal, target.y + Math.sin(pitch) * distance, target.z + Math.cos(yaw) * horizontal);
      this.camera.lookAt(target);
      return;
    }
    const forward = new THREE.Vector3(-Math.sin(this.car.heading), 0, -Math.cos(this.car.heading));
    const speedRatio = Math.min(1, this.car.speed / 55);
    this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, this.ui.settings.fov + speedRatio * 14, Math.min(1, dt * 6));
    this.camera.updateProjectionMatrix();
    if (this.cameraMode === 1) {
      const hoodPos = this.car.position.clone().add(new THREE.Vector3(0, 1.32, 0)).addScaledVector(forward, -0.35);
      const hoodLook = hoodPos.clone().addScaledVector(forward, 18);
      hoodLook.y -= 0.6;
      this.camera.position.copy(hoodPos);
      this.camera.lookAt(hoodLook);
      return;
    }
    const dist = this.cameraMode === 0 ? 6.6 + speedRatio * 1.4 : 11.5 + speedRatio * 2;
    const height = this.cameraMode === 0 ? 2.45 : 4.4;
    const desiredPos = this.car.position.clone().addScaledVector(forward, -dist).add(new THREE.Vector3(0, height, 0));
    const desiredLook = this.car.position.clone().addScaledVector(forward, 6.5).add(new THREE.Vector3(0, 1.15, 0));
    const smooth = 1 - Math.exp(-9.5 * dt);
    this.camPos.lerp(desiredPos, smooth);
    this.camLook.lerp(desiredLook, smooth * 1.25);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);
  }

  _onResize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const pixelRatio = Math.min(window.devicePixelRatio || 1, 2) * this.ui.settings.resScale;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(pixelRatio);
    this.renderer.setSize(w, h);
    this.composer.setPixelRatio(pixelRatio);
    this.composer.setSize(w, h);
    this.ui._updateTouchVisibility();
  }

  _loop(now) {
    requestAnimationFrame((t) => this._loop(t));
    const fpsCap = Number(this.ui.settings.fpsCap) || 0;
    if (fpsCap > 0) {
      const minInterval = 1000 / fpsCap;
      if (now - this.lastRenderTime < minInterval - 1.5) return;
    }
    this.lastRenderTime = now;
    const dt = Math.min(0.05, (now - this.lastFrameTime) / 1000);
    this.lastFrameTime = now;
    this.frameCount++;
    this.fpsAccumTime += dt;
    let publishedFps = null;
    if (this.fpsAccumTime >= 0.4) {
      this.currentFps = Math.round(this.frameCount / this.fpsAccumTime);
      publishedFps = this.currentFps;
      this.frameCount = 0;
      this.fpsAccumTime = 0;
    }

    const paused = !this.isStarted || this.ui.isPaused || this.ui.isSettingsOpen;
    if (!this.isStarted) {
      if (!this.freeCamera?.enabled) {
        const angle = now * 0.00035;
        this.camera.position.set(this.car.position.x + Math.sin(angle) * 6.8, this.car.position.y + 2.2, this.car.position.z + Math.cos(angle) * 6.8);
        this.camera.lookAt(this.car.position.x, this.car.position.y + 0.85, this.car.position.z);
      }
    } else if (!paused) {
      this.car.update(dt, this.ui.getDrivingInput(), this.world);
      this._updateCamera(dt);
      this.sunLight.position.set(this.car.position.x + 55, 105, this.car.position.z + 40);
      this.sunLight.target.position.copy(this.car.position);
      this.sunLight.target.updateMatrixWorld();
      this.ui.updateHUD(this.car, publishedFps);
    }
    this.audio.update(this.car.rpm, this.ui.getDrivingInput().throttle, this.car.driftIntensity, paused);
    if (this.ui.settings.bloom) this.composer.render();
    else this.renderer.render(this.scene, this.camera);
  }
}

window.addEventListener('DOMContentLoaded', () => {
  window.kikurinGame = new KikurinGame();
});
