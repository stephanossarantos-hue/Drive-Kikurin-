// Procedural Web Audio API Engine & Tire Screech Synthesizer

export class EngineAudio {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.engineGain = null;
    this.osc1 = null;
    this.osc2 = null;
    this.subOsc = null;
    this.filter = null;
    this.screechGain = null;
    this.screechFilter = null;
    this.isInitialized = false;
    this.enabled = true;
    this.masterVolume = 0.7;
    this.engineVolume = 0.65;
  }

  init() {
    if (this.isInitialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }

    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();

    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = this.masterVolume;
    this.masterGain.connect(this.ctx.destination);

    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = this.enabled ? this.engineVolume * 0.25 : 0;

    this.filter = this.ctx.createBiquadFilter();
    this.filter.type = 'lowpass';
    this.filter.frequency.value = 260;
    this.filter.Q.value = 3.2;

    this.osc1 = this.ctx.createOscillator();
    this.osc1.type = 'sawtooth';
    this.osc1.frequency.value = 55;

    this.osc2 = this.ctx.createOscillator();
    this.osc2.type = 'triangle';
    this.osc2.frequency.value = 110;

    this.subOsc = this.ctx.createOscillator();
    this.subOsc.type = 'sine';
    this.subOsc.frequency.value = 27.5;

    this.osc1.connect(this.filter);
    this.osc2.connect(this.filter);
    this.subOsc.connect(this.filter);
    this.filter.connect(this.engineGain);
    this.engineGain.connect(this.masterGain);

    this.osc1.start();
    this.osc2.start();
    this.subOsc.start();

    // Procedural White Noise for Tire Drift Screech
    const bufferSize = this.ctx.sampleRate * 2;
    const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const noiseSource = this.ctx.createBufferSource();
    noiseSource.buffer = noiseBuffer;
    noiseSource.loop = true;

    this.screechFilter = this.ctx.createBiquadFilter();
    this.screechFilter.type = 'bandpass';
    this.screechFilter.frequency.value = 1450;
    this.screechFilter.Q.value = 9.5;

    this.screechGain = this.ctx.createGain();
    this.screechGain.gain.value = 0;

    noiseSource.connect(this.screechFilter);
    this.screechFilter.connect(this.screechGain);
    this.screechGain.connect(this.masterGain);
    noiseSource.start();

    this.isInitialized = true;
  }

  setSettings({ masterVolume, engineSound, engineVolume }) {
    if (masterVolume !== undefined) this.masterVolume = masterVolume;
    if (engineSound !== undefined) this.enabled = engineSound;
    if (engineVolume !== undefined) this.engineVolume = engineVolume;

    if (!this.isInitialized) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(this.masterVolume, now, 0.05);
    if (!this.enabled) {
      this.engineGain.gain.setTargetAtTime(0, now, 0.05);
      this.screechGain.gain.setTargetAtTime(0, now, 0.05);
    }
  }

  update(rpmNormalized, throttle, driftIntensity, isPaused) {
    if (!this.isInitialized) return;
    const now = this.ctx.currentTime;

    if (!this.enabled || isPaused) {
      this.engineGain.gain.setTargetAtTime(0, now, 0.06);
      this.screechGain.gain.setTargetAtTime(0, now, 0.06);
      return;
    }

    const baseFreq = 42 + rpmNormalized * 168;
    this.osc1.frequency.setTargetAtTime(baseFreq, now, 0.04);
    this.osc2.frequency.setTargetAtTime(baseFreq * 1.98, now, 0.04);
    this.subOsc.frequency.setTargetAtTime(baseFreq * 0.5, now, 0.04);

    const cutoff = 180 + rpmNormalized * 950 + Math.abs(throttle) * 320;
    this.filter.frequency.setTargetAtTime(cutoff, now, 0.05);

    const targetEngineGain = this.engineVolume * (0.16 + Math.abs(throttle) * 0.14 + rpmNormalized * 0.1);
    this.engineGain.gain.setTargetAtTime(targetEngineGain, now, 0.05);

    const targetScreech = driftIntensity > 0.25
      ? Math.min(0.18, (driftIntensity - 0.25) * 0.22) * this.engineVolume
      : 0;
    this.screechGain.gain.setTargetAtTime(targetScreech, now, 0.04);
    this.screechFilter.frequency.setTargetAtTime(1250 + driftIntensity * 450, now, 0.05);
  }
}
