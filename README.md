# Kikurin G4 — 3D Open-World City Driving Game

A complete, zero-build-step 3D browser driving game built with vanilla HTML5, CSS3, ES Modules, Web Audio API, and **Three.js**. Designed for instant deployment to **GitHub Pages** or packaging via **Capacitor / Cordova** into an Android APK.

## Features
- **Custom Kikurin G4 Supercar**: Procedural multi-part coupe body, carbon splitter, rear GT wing, tinted cockpit, active brake lights, dual headlights with optional volumetric-style spotlight beams, steering front wheels, and dynamic suspension pitch/roll.
- **Expansive Open-World City**: Grid avenues, crosswalks, sidewalks, streetlights, skyscraper blocks with procedural emissive window textures, a central roundabout monument, sweeping perimeter highway, and stunt ramps with jump physics.
- **Arcade-Sim Driving Physics**: Speed-sensitive steering, handbrake drift mechanics (`Space`), automatic 6-speed transmission simulation, ramp air-time & landing suspension compression, and building/boundary collision resolution.
- **Procedural Web Audio Engine**: Real-time dual-oscillator + filtered noise exhaust synthesizer that responds dynamically to RPM, throttle load, and tire screech during drifts—zero external `.mp3` files required.
- **Adaptive Landscape Controls**:
  - **Desktop**: `WASD` / `Arrow Keys` to drive, `Space` to handbrake/drift, `C` to cycle cameras (Chase, Hood, Far), `R` to reset position, `L` to toggle headlights, `Esc` for Settings.
  - **Mobile / Touch**: Multi-touch pedals (Gas, Brake/Rev, Drift) + Left/Right steering pads or Device Tilt steering, auto-hiding when keyboard input is detected.
- **Real-Time Settings Menu (`localStorage` persisted)**:
  - **Graphics**: Quality Presets (Low, Medium, High, Ultra), Shadow Quality (Off, Soft, Sharp), Render Scale (`0.5x`–`1.0x`), Draw Distance/Fog slider, Time of Day (Night, Sunset, Day).
  - **Performance**: Target FPS Cap (30, 60, Unlimited), UnrealBloom Post-Processing toggle, Headlight Beams toggle, Live FPS & JS Heap Memory monitor.
  - **Gameplay & Physics**: Handling Mode (Arcade, Drift, Grip/Sim), Top Speed Multiplier, Steering Sensitivity, Camera FOV, Control Scheme (Auto, Touch Buttons, Tilt, Keyboard Only), Speed Unit (KM/H, MPH).
  - **Audio**: Master Volume, Engine & Tire Synth toggle + Volume.

## Quick Start (GitHub Pages)
1. Upload all files in this folder to the root of a GitHub repository.
2. Go to **Settings → Pages**, select the `main` branch and `/ (root)` folder, and click **Save**.
3. Open your GitHub Pages URL on desktop or mobile!

## Packaging as an Android APK (Capacitor)
```bash
npm init -y
npm install @capacitor/core @capacitor/cli @capacitor/android
npx cap init "Kikurin G4" "com.kikurin.g4" --web-dir=.
npx cap add android
npx cap sync
npx cap open android
```
Set `android:screenOrientation="landscape"` in `AndroidManifest.xml` to lock landscape orientation natively.
