import * as THREE from 'three';

export class CityWorld {
  constructor(scene) {
    this.scene = scene;
    this.worldHalfSize = 440;
    this.blockSpacing = 80;
    this.roadWidth = 22;

    this.colliders = []; // { minX, maxX, minZ, maxZ }
    this.ramps = [];     // { x, z, width, length, height, dirX, dirZ }
    this.streetLightBulbs = [];
    this.buildingWindowMaterials = [];

    this._buildTextures();
    this._buildGroundAndRoads();
    this._buildCentralRoundabout();
    this._buildCityBlocksAndStreetlights();
    this._buildStuntRamps();
    this._buildPerimeterWalls();
  }

  _buildTextures() {
    // 1. Procedural Asphalt Road & Dashed Markings Texture
    const roadCanvas = document.createElement('canvas');
    roadCanvas.width = 512;
    roadCanvas.height = 512;
    const rCtx = roadCanvas.getContext('2d');

    rCtx.fillStyle = '#191d26';
    rCtx.fillRect(0, 0, 512, 512);

    // Subtle aggregate noise
    for (let i = 0; i < 6000; i++) {
      const shade = 20 + Math.floor(Math.random() * 18);
      rCtx.fillStyle = `rgb(${shade},${shade + 3},${shade + 9})`;
      rCtx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
    }

    // Side edge lines
    rCtx.fillStyle = '#d4dce8';
    rCtx.fillRect(18, 0, 6, 512);
    rCtx.fillRect(488, 0, 6, 512);

    // Center dashed divider
    rCtx.fillStyle = '#ffb800';
    for (let y = 16; y < 512; y += 64) {
      rCtx.fillRect(252, y, 8, 34);
    }

    this.roadTexture = new THREE.CanvasTexture(roadCanvas);
    this.roadTexture.wrapS = THREE.RepeatWrapping;
    this.roadTexture.wrapT = THREE.RepeatWrapping;
    this.roadTexture.anisotropy = 8;

    // 2. Procedural Skyscraper Window Grid Texture
    const winCanvas = document.createElement('canvas');
    winCanvas.width = 256;
    winCanvas.height = 512;
    const wCtx = winCanvas.getContext('2d');

    wCtx.fillStyle = '#0c111d';
    wCtx.fillRect(0, 0, 256, 512);

    const cols = 8;
    const rows = 20;
    const padX = 6;
    const padY = 6;
    const cellW = 256 / cols;
    const cellH = 512 / rows;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const lit = Math.random() > 0.36;
        if (lit) {
          const palette = ['#00f0ff', '#ffe6a3', '#a8d8ff', '#ffffff'];
          wCtx.fillStyle = palette[Math.floor(Math.random() * palette.length)];
        } else {
          wCtx.fillStyle = '#151e30';
        }
        wCtx.fillRect(c * cellW + padX, r * cellH + padY, cellW - padX * 2, cellH - padY * 2);
      }
    }

    this.windowTexture = new THREE.CanvasTexture(winCanvas);
    this.windowTexture.wrapS = THREE.RepeatWrapping;
    this.windowTexture.wrapT = THREE.RepeatWrapping;
  }

  _buildGroundAndRoads() {
    // Base urban ground plane
    const groundGeo = new THREE.PlaneGeometry(this.worldHalfSize * 2.4, this.worldHalfSize * 2.4);
    groundGeo.rotateX(-Math.PI / 2);
    const groundMat = new THREE.MeshStandardMaterial({
      color: 0x11151f,
      roughness: 0.92,
      metalness: 0.05,
    });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.receiveShadow = true;
    this.scene.add(ground);

    // Avenue grid coordinates: -320, -240, -160, -80, 0, 80, 160, 240, 320
    const roadCoords = [];
    for (let c = -320; c <= 320; c += this.blockSpacing) {
      roadCoords.push(c);
    }

    const totalRoadLen = 720;
    const nsTex = this.roadTexture.clone();
    nsTex.needsUpdate = true;
    nsTex.repeat.set(1, totalRoadLen / 24);

    const ewTex = this.roadTexture.clone();
    ewTex.needsUpdate = true;
    ewTex.repeat.set(1, totalRoadLen / 24);

    const nsRoadMat = new THREE.MeshStandardMaterial({ map: nsTex, roughness: 0.85 });
    const ewRoadMat = new THREE.MeshStandardMaterial({ map: ewTex, roughness: 0.85 });

    const nsGeo = new THREE.PlaneGeometry(this.roadWidth, totalRoadLen);
    nsGeo.rotateX(-Math.PI / 2);

    const ewGeo = new THREE.PlaneGeometry(this.roadWidth, totalRoadLen);
    ewGeo.rotateX(-Math.PI / 2);
    ewGeo.rotateY(Math.PI / 2);

    roadCoords.forEach((coord) => {
      // North-South Avenue
      const nsMesh = new THREE.Mesh(nsGeo, nsRoadMat);
      nsMesh.position.set(coord, 0.02, 0);
      nsMesh.receiveShadow = true;
      this.scene.add(nsMesh);

      // East-West Avenue
      const ewMesh = new THREE.Mesh(ewGeo, ewRoadMat);
      ewMesh.position.set(0, 0.025, coord);
      ewMesh.receiveShadow = true;
      this.scene.add(ewMesh);
    });

    // Intersection Asphalt Pads & Crosswalks (Instanced for high FPS)
    const padGeo = new THREE.PlaneGeometry(this.roadWidth + 0.4, this.roadWidth + 0.4);
    padGeo.rotateX(-Math.PI / 2);
    const padMat = new THREE.MeshStandardMaterial({ color: 0x1b202b, roughness: 0.85 });

    const stripeGeo = new THREE.PlaneGeometry(1.1, 3.4);
    stripeGeo.rotateX(-Math.PI / 2);
    const stripeMat = new THREE.MeshBasicMaterial({ color: 0xdbe4f0 });

    const count = roadCoords.length * roadCoords.length;
    const padInst = new THREE.InstancedMesh(padGeo, padMat, count);
    const stripeInst = new THREE.InstancedMesh(stripeGeo, stripeMat, count * 24);

    const dummy = new THREE.Object3D();
    let pIdx = 0;
    let sIdx = 0;

    roadCoords.forEach((x) => {
      roadCoords.forEach((z) => {
        dummy.position.set(x, 0.032, z);
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        padInst.setMatrixAt(pIdx++, dummy.matrix);

        // Crosswalk bars on North & South sides
        for (let s = -7; s <= 7; s += 2.8) {
          dummy.position.set(x + s, 0.04, z - 12.8);
          dummy.rotation.y = 0;
          dummy.updateMatrix();
          stripeInst.setMatrixAt(sIdx++, dummy.matrix);

          dummy.position.set(x + s, 0.04, z + 12.8);
          dummy.updateMatrix();
          stripeInst.setMatrixAt(sIdx++, dummy.matrix);
        }
      });
    });

    padInst.receiveShadow = true;
    this.scene.add(padInst);
    this.scene.add(stripeInst);

    // Outer Sweeping Perimeter Highway Ring
    const ringGeo = new THREE.RingGeometry(365, 395, 72);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshStandardMaterial({ color: 0x1c222e, roughness: 0.82 });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.y = 0.015;
    ring.receiveShadow = true;
    this.scene.add(ring);
  }

  _buildCentralRoundabout() {
    // Central Plaza at (0, 0)
    const islandGeo = new THREE.CylinderGeometry(16, 17, 0.45, 36);
    const islandMat = new THREE.MeshStandardMaterial({ color: 0x242c3d, roughness: 0.7 });
    const island = new THREE.Mesh(islandGeo, islandMat);
    island.position.set(0, 0.22, 0);
    island.receiveShadow = true;
    this.scene.add(island);

    // Glowing Kikurin Spire Monument in Center
    const spireGeo = new THREE.ConeGeometry(3.2, 22, 6);
    const spireMat = new THREE.MeshStandardMaterial({
      color: 0x0f1829,
      metalness: 0.85,
      roughness: 0.2,
    });
    const spire = new THREE.Mesh(spireGeo, spireMat);
    spire.position.set(0, 11.2, 0);
    spire.castShadow = true;
    this.scene.add(spire);

    const haloGeo = new THREE.TorusGeometry(5.5, 0.24, 12, 36);
    haloGeo.rotateX(Math.PI / 2.4);
    const haloMat = new THREE.MeshStandardMaterial({
      color: 0x00f0ff,
      emissive: 0x00f0ff,
      emissiveIntensity: 2.2,
    });
    const halo = new THREE.Mesh(haloGeo, haloMat);
    halo.position.set(0, 9.5, 0);
    this.scene.add(halo);

    // Collider for central roundabout island
    this.colliders.push({ minX: -15.5, maxX: 15.5, minZ: -15.5, maxZ: 15.5 });
  }

  _buildCityBlocksAndStreetlights() {
    // Shared materials for skyscrapers
    const wallMatLit = new THREE.MeshStandardMaterial({
      color: 0x1a2336,
      map: this.windowTexture,
      emissive: 0x8beeff,
      emissiveMap: this.windowTexture,
      emissiveIntensity: 0.95,
      roughness: 0.35,
      metalness: 0.5,
    });

    const wallMatWarm = new THREE.MeshStandardMaterial({
      color: 0x1f2433,
      map: this.windowTexture,
      emissive: 0xffd28a,
      emissiveMap: this.windowTexture,
      emissiveIntensity: 0.85,
      roughness: 0.4,
      metalness: 0.4,
    });

    this.buildingWindowMaterials.push(wallMatLit, wallMatWarm);

    const sidewalkMat = new THREE.MeshStandardMaterial({ color: 0x2a3242, roughness: 0.85 });
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x3b4559, metalness: 0.7, roughness: 0.3 });
    const lampMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0x99f3ff,
      emissiveIntensity: 2.5,
    });

    const poleGeo = new THREE.CylinderGeometry(0.14, 0.18, 7.5, 6);
    const armGeo = new THREE.BoxGeometry(2.2, 0.14, 0.14);
    const bulbGeo = new THREE.BoxGeometry(0.9, 0.12, 0.32);

    const blockCenters = [-280, -200, -120, -40, 40, 120, 200, 280];
    const blockFootprint = this.blockSpacing - this.roadWidth; // 58m

    // Deterministic pseudo-random helper so map layout is consistent
    let seed = 42;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };

    blockCenters.forEach((bx) => {
      blockCenters.forEach((bz) => {
        // Sidewalk curb base
        const curbGeo = new THREE.BoxGeometry(blockFootprint, 0.28, blockFootprint);
        const curb = new THREE.Mesh(curbGeo, sidewalkMat);
        curb.position.set(bx, 0.14, bz);
        curb.receiveShadow = true;
        this.scene.add(curb);

        // Leave 4 open plazas around central roundabout for sweeping turns & stunt ramps
        const isCentralPlaza = Math.abs(bx) === 40 && Math.abs(bz) === 40;
        if (!isCentralPlaza) {
          // Place 2 to 4 stylized towers per city block
          const subOffsets = [
            [-13, -13],
            [13, -13],
            [-13, 13],
            [13, 13],
          ];

          subOffsets.forEach(([ox, oz]) => {
            if (rand() < 0.18) return; // Occasional open courtyard
            const w = 16 + rand() * 7;
            const d = 16 + rand() * 7;
            const h = 22 + Math.pow(rand(), 1.6) * 78;

            const bGeo = new THREE.BoxGeometry(w, h, d);
            const mat = rand() > 0.45 ? wallMatLit : wallMatWarm;
            const building = new THREE.Mesh(bGeo, mat);
            const worldX = bx + ox;
            const worldZ = bz + oz;
            building.position.set(worldX, h / 2 + 0.28, worldZ);
            building.castShadow = h < 65;
            building.receiveShadow = true;
            this.scene.add(building);

            // Rooftop neon accent crown on tall skyscrapers
            if (h > 62) {
              const crownGeo = new THREE.BoxGeometry(w + 0.4, 0.7, d + 0.4);
              const crownMat = new THREE.MeshBasicMaterial({
                color: rand() > 0.5 ? 0x00f0ff : 0xff2a5f,
              });
              const crown = new THREE.Mesh(crownGeo, crownMat);
              crown.position.set(worldX, h + 0.6, worldZ);
              this.scene.add(crown);
            }

            this.colliders.push({
              minX: worldX - w / 2,
              maxX: worldX + w / 2,
              minZ: worldZ - d / 2,
              maxZ: worldZ + d / 2,
            });
          });
        }

        // Corner Streetlights
        const cornerDist = blockFootprint / 2 - 1.2;
        [
          [-cornerDist, -cornerDist, 1],
          [cornerDist, cornerDist, -1],
        ].forEach(([cx, cz, dir]) => {
          const lx = bx + cx;
          const lz = bz + cz;
          const pole = new THREE.Mesh(poleGeo, poleMat);
          pole.position.set(lx, 3.85, lz);
          this.scene.add(pole);

          const arm = new THREE.Mesh(armGeo, poleMat);
          arm.position.set(lx - dir * 0.9, 7.5, lz);
          this.scene.add(arm);

          const bulb = new THREE.Mesh(bulbGeo, lampMat);
          bulb.position.set(lx - dir * 1.7, 7.42, lz);
          this.scene.add(bulb);
        });
      });
    });
  }

  _buildStuntRamps() {
    const rampConfigs = [
      { x: 0, z: -120, width: 10, length: 18, height: 3.4, rotY: 0 },
      { x: 0, z: 120, width: 10, length: 18, height: 3.4, rotY: Math.PI },
      { x: -120, z: 0, width: 10, length: 18, height: 3.4, rotY: Math.PI / 2 },
      { x: 120, z: 0, width: 10, length: 18, height: 3.4, rotY: -Math.PI / 2 },
      { x: -240, z: -240, width: 12, length: 22, height: 4.5, rotY: 0 },
      { x: 240, z: 240, width: 12, length: 22, height: 4.5, rotY: Math.PI },
    ];

    const rampMat = new THREE.MeshStandardMaterial({
      color: 0x1e283b,
      metalness: 0.6,
      roughness: 0.35,
    });

    const chevronMat = new THREE.MeshBasicMaterial({ color: 0x00f0ff });

    rampConfigs.forEach((cfg) => {
      // Wedge geometry using ExtrudeGeometry
      const shape = new THREE.Shape();
      shape.moveTo(0, 0);
      shape.lineTo(cfg.length, 0);
      shape.lineTo(cfg.length, cfg.height);
      shape.closePath();

      const extrudeGeo = new THREE.ExtrudeGeometry(shape, {
        depth: cfg.width,
        bevelEnabled: false,
      });
      // Center wedge on local origin
      extrudeGeo.translate(-cfg.length / 2, 0, -cfg.width / 2);
      // Align slope so +Z is low end and -Z is high launch lip when rotY = 0
      extrudeGeo.rotateY(Math.PI / 2);

      const mesh = new THREE.Mesh(extrudeGeo, rampMat);
      mesh.position.set(cfg.x, 0.03, cfg.z);
      mesh.rotation.y = cfg.rotY;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.scene.add(mesh);

      // Glowing launch edge strip
      const lipGeo = new THREE.BoxGeometry(cfg.width, 0.16, 0.45);
      const lip = new THREE.Mesh(lipGeo, chevronMat);
      const forwardX = -Math.sin(cfg.rotY);
      const forwardZ = -Math.cos(cfg.rotY);
      lip.position.set(
        cfg.x + forwardX * (cfg.length / 2 - 0.25),
        cfg.height,
        cfg.z + forwardZ * (cfg.length / 2 - 0.25)
      );
      lip.rotation.y = cfg.rotY;
      this.scene.add(lip);

      this.ramps.push({
        x: cfg.x,
        z: cfg.z,
        width: cfg.width,
        length: cfg.length,
        height: cfg.height,
        rotY: cfg.rotY,
      });
    });
  }

  _buildPerimeterWalls() {
    const limit = this.worldHalfSize;
    const wallMat = new THREE.MeshStandardMaterial({
      color: 0x161d2b,
      metalness: 0.6,
      roughness: 0.4,
    });
    const neonStripMat = new THREE.MeshBasicMaterial({ color: 0x00f0ff });

    const walls = [
      { x: 0, z: -limit, w: limit * 2, d: 4 },
      { x: 0, z: limit, w: limit * 2, d: 4 },
      { x: -limit, z: 0, w: 4, d: limit * 2 },
      { x: limit, z: 0, w: 4, d: limit * 2 },
    ];

    walls.forEach((w) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w.w, 6, w.d), wallMat);
      mesh.position.set(w.x, 3, w.z);
      this.scene.add(mesh);

      const strip = new THREE.Mesh(new THREE.BoxGeometry(w.w, 0.35, w.d + 0.2), neonStripMat);
      strip.position.set(w.x, 4.5, w.z);
      this.scene.add(strip);
    });
  }

  getGroundHeight(x, z) {
    let maxH = 0;
    for (let i = 0; i < this.ramps.length; i++) {
      const r = this.ramps[i];
      const dx = x - r.x;
      const dz = z - r.z;
      const cos = Math.cos(-r.rotY);
      const sin = Math.sin(-r.rotY);
      const localX = dx * cos - dz * sin;
      const localZ = dx * sin + dz * cos;

      if (Math.abs(localX) <= r.width / 2 && Math.abs(localZ) <= r.length / 2) {
        // localZ goes from +length/2 (bottom, 0m) to -length/2 (top lip, r.height)
        const progress = (r.length / 2 - localZ) / r.length;
        const h = THREE.MathUtils.clamp(progress * r.height, 0, r.height);
        if (h > maxH) maxH = h;
      }
    }
    return maxH;
  }

  resolveCollisions(car) {
    const carRadius = 1.65;
    const limit = this.worldHalfSize - 3.5;

    // Outer world bounds
    if (car.position.x < -limit) {
      car.position.x = -limit;
      car.velocity.x *= -0.35;
    } else if (car.position.x > limit) {
      car.position.x = limit;
      car.velocity.x *= -0.35;
    }

    if (car.position.z < -limit) {
      car.position.z = -limit;
      car.velocity.z *= -0.35;
    } else if (car.position.z > limit) {
      car.position.z = limit;
      car.velocity.z *= -0.35;
    }

    // Building & monument AABB vs Circle resolution
    for (let i = 0; i < this.colliders.length; i++) {
      const box = this.colliders[i];
      const closestX = THREE.MathUtils.clamp(car.position.x, box.minX, box.maxX);
      const closestZ = THREE.MathUtils.clamp(car.position.z, box.minZ, box.maxZ);

      const dx = car.position.x - closestX;
      const dz = car.position.z - closestZ;
      const distSq = dx * dx + dz * dz;

      if (distSq < carRadius * carRadius) {
        const dist = Math.sqrt(distSq) || 0.001;
        const nx = dx / dist;
        const nz = dz / dist;
        const penetration = carRadius - dist;

        car.position.x += nx * penetration;
        car.position.z += nz * penetration;

        // Dampen velocity along collision normal
        const vn = car.velocity.x * nx + car.velocity.z * nz;
        if (vn < 0) {
          car.velocity.x -= 1.35 * vn * nx;
          car.velocity.z -= 1.35 * vn * nz;
          car.forwardSpeed *= 0.72;
        }
      }
    }
  }

  setWindowGlow(intensity) {
    this.buildingWindowMaterials.forEach((mat) => {
      mat.emissiveIntensity = intensity;
    });
  }
}
