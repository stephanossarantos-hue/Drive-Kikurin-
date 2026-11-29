import * as THREE from 'three';

export class KikurinG4 {
  constructor(scene) {
    this.scene = scene;

    // Root transform (world position & heading)
    this.root = new THREE.Group();
    this.scene.add(this.root);

    // Suspended chassis (tilts/pitches independently of wheel contact)
    this.chassis = new THREE.Group();
    this.root.add(this.chassis);

    // Physics state
    this.position = new THREE.Vector3(0, 0, 12);
    this.velocity = new THREE.Vector3(0, 0, 0);
    this.heading = 0; // Radians, 0 = facing -Z
    this.angularVelocity = 0;
    this.verticalVelocity = 0;
    this.isGrounded = true;

    // Telemetry
    this.speed = 0; // m/s
    this.forwardSpeed = 0;
    this.lateralSpeed = 0;
    this.steerAngle = 0;
    this.wheelSpin = 0;
    this.rpm = 0.12;
    this.gear = 'N';
    this.driftIntensity = 0;
    this.headlightsOn = true;

    // Suspension visual spring states
    this.pitch = 0;
    this.roll = 0;
    this.heave = 0;

    // Handling config
    this.handlingMode = 'arcade';
    this.topSpeedMultiplier = 1.0;
    this.steerSensitivity = 1.0;

    this.wheels = [];
    this.frontPivots = [];
    this.headlightSpots = [];
    this.headlightCones = [];

    this._buildModel();
    this.reset();
  }

  _buildModel() {
    // Signature Kikurin G4 Electric Cyan Metallic Paint
    const bodyMat = new THREE.MeshStandardMaterial({
      color: 0x00d8f6,
      metalness: 0.78,
      roughness: 0.22,
    });

    const carbonMat = new THREE.MeshStandardMaterial({
      color: 0x12161f,
      metalness: 0.4,
      roughness: 0.55,
    });

    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x070b14,
      metalness: 0.9,
      roughness: 0.1,
    });

    this.headlightMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xd8f8ff,
      emissiveIntensity: 3.2,
      roughness: 0.1,
    });

    this.taillightMat = new THREE.MeshStandardMaterial({
      color: 0xff1e42,
      emissive: 0xff1133,
      emissiveIntensity: 1.4,
      roughness: 0.2,
    });

    const wheelRubberMat = new THREE.MeshStandardMaterial({
      color: 0x16181d,
      roughness: 0.85,
      metalness: 0.1,
    });

    const rimMat = new THREE.MeshStandardMaterial({
      color: 0xd8e2f0,
      metalness: 0.88,
      roughness: 0.2,
    });

    const brakeCaliperMat = new THREE.MeshStandardMaterial({
      color: 0x00f0ff,
      emissive: 0x005566,
      roughness: 0.3,
    });

    // 1. Lower Main Coupe Tub
    const lowerBodyGeo = new THREE.BoxGeometry(2.04, 0.52, 4.48);
    const lowerBody = new THREE.Mesh(lowerBodyGeo, bodyMat);
    lowerBody.position.set(0, 0.54, 0);
    lowerBody.castShadow = true;
    lowerBody.receiveShadow = true;
    this.chassis.add(lowerBody);

    // Sculpted Front Hood Slope
    const hoodGeo = new THREE.BoxGeometry(1.92, 0.24, 1.55);
    const hood = new THREE.Mesh(hoodGeo, bodyMat);
    hood.position.set(0, 0.76, -1.32);
    hood.rotation.x = 0.09;
    hood.castShadow = true;
    this.chassis.add(hood);

    // Front Carbon Splitter & Grille Intake
    const splitterGeo = new THREE.BoxGeometry(2.12, 0.1, 0.55);
    const splitter = new THREE.Mesh(splitterGeo, carbonMat);
    splitter.position.set(0, 0.3, -2.14);
    splitter.castShadow = true;
    this.chassis.add(splitter);

    const grilleGeo = new THREE.BoxGeometry(1.5, 0.24, 0.12);
    const grille = new THREE.Mesh(grilleGeo, carbonMat);
    grille.position.set(0, 0.48, -2.22);
    this.chassis.add(grille);

    // Side Skirts & Aero Vents
    const skirtGeo = new THREE.BoxGeometry(2.14, 0.12, 2.5);
    const skirts = new THREE.Mesh(skirtGeo, carbonMat);
    skirts.position.set(0, 0.32, 0.05);
    this.chassis.add(skirts);

    // Rear Diffuser & Quad Exhausts
    const diffuserGeo = new THREE.BoxGeometry(1.86, 0.22, 0.35);
    const diffuser = new THREE.Mesh(diffuserGeo, carbonMat);
    diffuser.position.set(0, 0.36, 2.16);
    this.chassis.add(diffuser);

    const pipeGeo = new THREE.CylinderGeometry(0.065, 0.065, 0.25, 10);
    pipeGeo.rotateX(Math.PI / 2);
    [-0.58, -0.42, 0.42, 0.58].forEach((xPos) => {
      const pipe = new THREE.Mesh(pipeGeo, rimMat);
      pipe.position.set(xPos, 0.34, 2.28);
      this.chassis.add(pipe);
    });

    // 2. Fastback Cabin & Tinted Canopy
    const cabinGeo = new THREE.BoxGeometry(1.64, 0.48, 2.05);
    const cabin = new THREE.Mesh(cabinGeo, glassMat);
    cabin.position.set(0, 0.98, 0.15);
    cabin.castShadow = true;
    this.chassis.add(cabin);

    // Roof Panel over Cabin
    const roofGeo = new THREE.BoxGeometry(1.48, 0.07, 1.35);
    const roof = new THREE.Mesh(roofGeo, bodyMat);
    roof.position.set(0, 1.23, 0.18);
    roof.castShadow = true;
    this.chassis.add(roof);

    // Rear Decklid / Haunches
    const rearDeckGeo = new THREE.BoxGeometry(1.98, 0.24, 1.15);
    const rearDeck = new THREE.Mesh(rearDeckGeo, bodyMat);
    rearDeck.position.set(0, 0.82, 1.58);
    rearDeck.rotation.x = -0.05;
    rearDeck.castShadow = true;
    this.chassis.add(rearDeck);

    // Side Mirrors
    const mirrorGeo = new THREE.BoxGeometry(0.22, 0.1, 0.14);
    [-1.06, 1.06].forEach((xPos) => {
      const mirror = new THREE.Mesh(mirrorGeo, carbonMat);
      mirror.position.set(xPos, 0.88, -0.58);
      this.chassis.add(mirror);
    });

    // 3. Signature Kikurin G4 Swan-Neck GT Rear Wing
    const wingBladeGeo = new THREE.BoxGeometry(2.06, 0.06, 0.34);
    const wingBlade = new THREE.Mesh(wingBladeGeo, carbonMat);
    wingBlade.position.set(0, 1.24, 2.02);
    wingBlade.rotation.x = 0.12;
    wingBlade.castShadow = true;
    this.chassis.add(wingBlade);

    const endplateGeo = new THREE.BoxGeometry(0.04, 0.24, 0.42);
    [-1.03, 1.03].forEach((xPos) => {
      const plate = new THREE.Mesh(endplateGeo, bodyMat);
      plate.position.set(xPos, 1.24, 2.02);
      this.chassis.add(plate);
    });

    const strutGeo = new THREE.BoxGeometry(0.05, 0.34, 0.16);
    [-0.52, 0.52].forEach((xPos) => {
      const strut = new THREE.Mesh(strutGeo, carbonMat);
      strut.position.set(xPos, 1.06, 1.98);
      strut.rotation.x = -0.18;
      this.chassis.add(strut);
    });

    // 4. Aggressive LED Headlights & Full-Width Taillight Bar
    const hlGeo = new THREE.BoxGeometry(0.46, 0.1, 0.14);
    [-0.72, 0.72].forEach((xPos) => {
      const hl = new THREE.Mesh(hlGeo, this.headlightMat);
      hl.position.set(xPos, 0.64, -2.21);
      hl.rotation.y = xPos < 0 ? 0.15 : -0.15;
      this.chassis.add(hl);
    });

    // Full-width G4 LED Taillight Bar
    const tailBarGeo = new THREE.BoxGeometry(1.86, 0.11, 0.1);
    const tailBar = new THREE.Mesh(tailBarGeo, this.taillightMat);
    tailBar.position.set(0, 0.74, 2.23);
    this.chassis.add(tailBar);

    // 5. Headlight Spotlights & Volumetric-style Light Cones
    const coneGeo = new THREE.ConeGeometry(2.2, 16, 16, 1, true);
    coneGeo.translate(0, -8, 0);
    coneGeo.rotateX(Math.PI / 2);
    const coneMat = new THREE.MeshBasicMaterial({
      color: 0xcff8ff,
      transparent: true,
      opacity: 0.08,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    [-0.72, 0.72].forEach((xPos) => {
      const spot = new THREE.SpotLight(0xe4faff, 45, 55, Math.PI * 0.22, 0.45, 1.2);
      spot.position.set(xPos, 0.68, -2.15);
      spot.target.position.set(xPos * 1.2, 0.0, -18);
      this.chassis.add(spot);
      this.chassis.add(spot.target);
      this.headlightSpots.push(spot);

      const cone = new THREE.Mesh(coneGeo, coneMat);
      cone.position.set(xPos, 0.64, -2.22);
      cone.rotation.x = -0.05;
      this.chassis.add(cone);
      this.headlightCones.push(cone);
    });

    // 6. 4 Wheels with Front Steering Pivots
    const wheelConfigs = [
      { x: -0.98, y: 0.38, z: -1.38, front: true },
      { x: 0.98, y: 0.38, z: -1.38, front: true },
      { x: -1.02, y: 0.40, z: 1.38, front: false },
      { x: 1.02, y: 0.40, z: 1.38, front: false },
    ];

    const tireGeo = new THREE.CylinderGeometry(0.38, 0.38, 0.3, 22);
    tireGeo.rotateZ(Math.PI / 2);
    const rimGeo = new THREE.CylinderGeometry(0.25, 0.25, 0.31, 14);
    rimGeo.rotateZ(Math.PI / 2);
    const spokeGeo = new THREE.BoxGeometry(0.32, 0.44, 0.05);

    wheelConfigs.forEach((cfg) => {
      const pivot = new THREE.Group();
      pivot.position.set(cfg.x, cfg.y, cfg.z);
      this.root.add(pivot);

      const wheelMesh = new THREE.Group();
      const tire = new THREE.Mesh(tireGeo, wheelRubberMat);
      tire.castShadow = true;
      wheelMesh.add(tire);

      const rim = new THREE.Mesh(rimGeo, rimMat);
      wheelMesh.add(rim);

      // 3-cross spokes so wheel rotation is visibly crisp
      for (let s = 0; s < 3; s++) {
        const spoke = new THREE.Mesh(spokeGeo, brakeCaliperMat);
        spoke.rotation.x = (s * Math.PI) / 3;
        wheelMesh.add(spoke);
      }

      pivot.add(wheelMesh);
      this.wheels.push(wheelMesh);
      if (cfg.front) {
        this.frontPivots.push(pivot);
      }
    });
  }

  reset() {
    this.position.set(0, 0, 18);
    this.velocity.set(0, 0, 0);
    this.heading = 0;
    this.angularVelocity = 0;
    this.verticalVelocity = 0;
    this.isGrounded = true;
    this.pitch = 0;
    this.roll = 0;
    this.heave = 0;
    this._syncTransform();
  }

  setHeadlights(enabled, beamsEnabled = true) {
    this.headlightsOn = enabled;
    this.headlightMat.emissiveIntensity = enabled ? 3.2 : 0.15;
    this.headlightSpots.forEach((spot) => {
      spot.visible = enabled && beamsEnabled;
    });
    this.headlightCones.forEach((cone) => {
      cone.visible = enabled && beamsEnabled;
    });
  }

  setPhysicsSettings({ handlingMode, topSpeedMultiplier, steerSensitivity }) {
    if (handlingMode) this.handlingMode = handlingMode;
    if (topSpeedMultiplier !== undefined) this.topSpeedMultiplier = topSpeedMultiplier;
    if (steerSensitivity !== undefined) this.steerSensitivity = steerSensitivity;
  }

  update(dt, input, world) {
    // Handling profile parameters
    const profiles = {
      arcade: { maxSpeed: 56, accel: 34, brake: 48, lateralGrip: 7.5, driftGrip: 2.1, turnRate: 2.35 },
      drift:  { maxSpeed: 58, accel: 36, brake: 46, lateralGrip: 4.2, driftGrip: 1.35, turnRate: 2.65 },
      grip:   { maxSpeed: 62, accel: 38, brake: 58, lateralGrip: 11.5, driftGrip: 3.4, turnRate: 2.15 },
    };
    const cfg = profiles[this.handlingMode] || profiles.arcade;
    const maxSpeed = cfg.maxSpeed * this.topSpeedMultiplier;
    const reverseMax = 20 * this.topSpeedMultiplier;

    // Local forward & right vectors (0 heading = -Z)
    const forward = new THREE.Vector3(-Math.sin(this.heading), 0, -Math.cos(this.heading));
    const right = new THREE.Vector3(Math.cos(this.heading), 0, -Math.sin(this.heading));

    this.forwardSpeed = this.velocity.dot(forward);
    this.lateralSpeed = this.velocity.dot(right);
    this.speed = Math.hypot(this.velocity.x, this.velocity.z);

    const throttle = input.throttle; // 0..1
    const brake = input.brake;       // 0..1
    const handbrake = input.handbrake;
    const steerInput = input.steer;  // -1 (left) .. +1 (right)

    // Acceleration & Braking / Reverse logic
    let longAccel = 0;
    let isBrakingLights = false;

    if (throttle > 0) {
      if (this.forwardSpeed < -1.0) {
        longAccel += cfg.brake * throttle;
        isBrakingLights = true;
      } else {
        // Torque curve tapers smoothly near top speed
        const speedRatio = Math.min(1, Math.max(0, this.forwardSpeed / maxSpeed));
        const torqueFactor = 1.0 - 0.45 * (speedRatio * speedRatio);
        longAccel += cfg.accel * throttle * torqueFactor;
      }
    }

    if (brake > 0) {
      if (this.forwardSpeed > 1.2) {
        longAccel -= cfg.brake * brake;
        isBrakingLights = true;
      } else {
        // Reverse gear
        const revRatio = Math.min(1, Math.max(0, -this.forwardSpeed / reverseMax));
        longAccel -= cfg.accel * 0.65 * brake * (1 - 0.5 * revRatio);
        isBrakingLights = true;
      }
    }

    if (handbrake) {
      isBrakingLights = true;
      if (this.isGrounded) {
        this.forwardSpeed *= Math.max(0, 1 - 1.6 * dt);
      }
    }

    // Update brake lights intensity
    this.taillightMat.emissiveIntensity = isBrakingLights ? 4.5 : (this.headlightsOn ? 1.4 : 0.4);

    // Speed-sensitive steering
    const speedFactor = Math.min(1, this.speed / 12);
    const highSpeedDamp = 1.0 - 0.35 * Math.min(1, this.speed / maxSpeed);
    const targetSteerAngle = -steerInput * 0.44 * this.steerSensitivity * highSpeedDamp;
    this.steerAngle = THREE.MathUtils.lerp(this.steerAngle, targetSteerAngle, Math.min(1, dt * 11));

    if (this.isGrounded) {
      this.forwardSpeed += longAccel * dt;
      this.forwardSpeed = THREE.MathUtils.clamp(this.forwardSpeed, -reverseMax, maxSpeed);

      // Rolling resistance & aerodynamic drag
      if (throttle === 0 && brake === 0) {
        this.forwardSpeed *= Math.max(0, 1 - 0.55 * dt);
      }
      this.forwardSpeed -= this.forwardSpeed * Math.abs(this.forwardSpeed) * 0.0022 * dt;

      // Angular turning
      const reverseSign = this.forwardSpeed >= -0.2 ? 1 : -1;
      const driftTurnBoost = handbrake ? 1.28 : 1.0;
      const targetAngVel =
        -steerInput *
        cfg.turnRate *
        this.steerSensitivity *
        speedFactor *
        highSpeedDamp *
        reverseSign *
        driftTurnBoost;

      this.angularVelocity = THREE.MathUtils.lerp(this.angularVelocity, targetAngVel, Math.min(1, dt * 9));
      this.heading += this.angularVelocity * dt;

      // Lateral tire grip (lower grip during handbrake = controllable drift slide)
      const activeGrip = handbrake ? cfg.driftGrip : cfg.lateralGrip;
      this.lateralSpeed *= Math.max(0, 1 - activeGrip * dt);

      // Reconstruct world XZ velocity
      const newForward = new THREE.Vector3(-Math.sin(this.heading), 0, -Math.cos(this.heading));
      const newRight = new THREE.Vector3(Math.cos(this.heading), 0, -Math.sin(this.heading));
      this.velocity.x = newForward.x * this.forwardSpeed + newRight.x * this.lateralSpeed;
      this.velocity.z = newForward.z * this.forwardSpeed + newRight.z * this.lateralSpeed;
    } else {
      // Airborne slight yaw control & air drag
      this.heading += -steerInput * 0.45 * dt;
      this.velocity.x *= Math.max(0, 1 - 0.12 * dt);
      this.velocity.z *= Math.max(0, 1 - 0.12 * dt);
    }

    // Advance XZ position
    this.position.x += this.velocity.x * dt;
    this.position.z += this.velocity.z * dt;

    // World collision resolution (buildings & outer perimeter wall)
    if (world) {
      world.resolveCollisions(this);
    }

    // Ground & Stunt Ramp elevation physics
    const groundHeight = world ? world.getGroundHeight(this.position.x, this.position.z) : 0;

    if (this.position.y <= groundHeight + 0.04 && this.verticalVelocity <= 0) {
      // Check if driving up a ramp slope to launch vertically
      const prevGround = groundHeight;
      this.position.y = groundHeight;
      if (!this.isGrounded && this.verticalVelocity < -4) {
        // Landing suspension compression
        this.heave = -0.14;
      }
      this.verticalVelocity = 0;
      this.isGrounded = true;

      // Estimate upward ramp launch velocity from forward slope
      if (world && this.forwardSpeed > 12) {
        const aheadX = this.position.x + forward.x * 1.2;
        const aheadZ = this.position.z + forward.z * 1.2;
        const aheadH = world.getGroundHeight(aheadX, aheadZ);
        const slope = (aheadH - prevGround) / 1.2;
        if (slope > 0.08) {
          this.verticalVelocity = Math.max(this.verticalVelocity, slope * this.forwardSpeed * 0.92);
        }
      }
    } else {
      this.isGrounded = false;
      this.verticalVelocity -= 24.0 * dt; // Gravity
      this.position.y += this.verticalVelocity * dt;
      if (this.position.y <= groundHeight) {
        this.position.y = groundHeight;
        if (this.verticalVelocity < -4) {
          this.heave = -0.14;
        }
        this.verticalVelocity = 0;
        this.isGrounded = true;
      }
    }

    // Drift intensity metric (0..1)
    const slipRatio = this.speed > 6 ? Math.min(1, Math.abs(this.lateralSpeed) / 11) : 0;
    this.driftIntensity = this.isGrounded
      ? Math.max(slipRatio, handbrake && this.speed > 8 ? 0.75 : 0)
      : 0;

    // Simulated 6-Speed Automatic Gearbox & RPM
    this._updateGearbox(throttle);

    // Visual Wheel Spin, Steering & Chassis Suspension Tilt
    this.wheelSpin -= (this.forwardSpeed / 0.38) * dt;
    this.frontPivots.forEach((pivot) => {
      pivot.rotation.y = this.steerAngle;
    });
    this.wheels.forEach((wheel) => {
      wheel.rotation.x = this.wheelSpin;
    });

    const targetPitch = this.isGrounded
      ? THREE.MathUtils.clamp(-longAccel * 0.0014, -0.055, 0.055)
      : THREE.MathUtils.clamp(this.verticalVelocity * 0.015, -0.25, 0.25);
    const targetRoll = this.isGrounded
      ? THREE.MathUtils.clamp(this.lateralSpeed * 0.009 + this.angularVelocity * 0.032, -0.09, 0.09)
      : 0;

    this.pitch = THREE.MathUtils.lerp(this.pitch, targetPitch, Math.min(1, dt * 10));
    this.roll = THREE.MathUtils.lerp(this.roll, targetRoll, Math.min(1, dt * 10));
    this.heave = THREE.MathUtils.lerp(this.heave, 0, Math.min(1, dt * 12));

    this._syncTransform();
  }

  _updateGearbox(throttle) {
    const absKmh = Math.abs(this.forwardSpeed) * 3.6;
    if (this.forwardSpeed < -0.8) {
      this.gear = 'R';
      this.rpm = Math.min(1, 0.18 + (absKmh / 72) * 0.78);
      return;
    }
    if (absKmh < 2 && throttle === 0) {
      this.gear = 'N';
      this.rpm = 0.12;
      return;
    }

    const gearThresholds = [0, 42, 78, 118, 160, 205, 280];
    let gearNum = 1;
    for (let i = 1; i <= 6; i++) {
      if (absKmh >= gearThresholds[i - 1]) {
        gearNum = i;
      }
    }
    this.gear = String(gearNum);
    const low = gearThresholds[gearNum - 1];
    const high = gearThresholds[gearNum];
    const ratio = THREE.MathUtils.clamp((absKmh - low) / (high - low), 0, 1);
    this.rpm = Math.min(1, 0.22 + ratio * 0.74 + throttle * 0.04);
  }

  _syncTransform() {
    this.root.position.copy(this.position);
    this.root.rotation.y = this.heading;
    this.chassis.rotation.x = this.pitch;
    this.chassis.rotation.z = this.roll;
    this.chassis.position.y = this.heave;
  }
}
