import * as THREE from 'three';
import {
  createArchSignTexture,
  createMudSurfaceTexture,
  createRCoinTexture,
  createTrackSurfaceTexture,
  createWaterSurfaceTexture,
} from './textures';

export interface CheckpointDef {
  z: number;
  title: string;
  badge: string;
}

export interface PendulumObstacle {
  type: 'pendulum';
  pivot: THREE.Group;
  bob: THREE.Mesh;
  speed: number;
  phase: number;
  radius: number;
}

export interface SweeperObstacle {
  type: 'sweeper';
  pivot: THREE.Group;
  speed: number;
  height: number;
  length: number;
}

export interface RollingLogObstacle {
  type: 'rolling_log';
  mesh: THREE.Mesh;
  baseZ: number;
  dirX: number;
  speed: number;
}

export interface PoolTileData {
  mesh: THREE.Mesh;
  isFragile: boolean;
  isMoving: boolean;
  origY: number;
  origX: number;
  origZ: number;
  phaseOffset: number;
  wobbleTime: number;
  stepped: boolean;
  sunk: boolean;
  respawnTimer: number;
}

export interface PoolTilesObstacle {
  type: 'pool_tiles';
  list: PoolTileData[];
  waterMesh: THREE.Mesh;
  waterTexture: THREE.CanvasTexture;
}

export interface TurntableObstacle {
  type: 'turntable';
  mesh: THREE.Mesh;
  speed: number;
  radius: number;
}

export interface CoinItem {
  group: THREE.Group;
  mesh: THREE.Mesh;
  z: number;
  collected: boolean;
}

export interface CoinsObstacle {
  type: 'coins';
  list: CoinItem[];
}

export type CourseObstacle =
  | PendulumObstacle
  | SweeperObstacle
  | RollingLogObstacle
  | PoolTilesObstacle
  | TurntableObstacle
  | CoinsObstacle;

export interface CourseBuildResult {
  obstacles: CourseObstacle[];
  checkpoints: CheckpointDef[];
  poolTiles: PoolTileData[];
}

export const COURSE_CHECKPOINTS: CheckpointDef[] = [
  { z: 0, title: 'Pendulum Sweepers', badge: 'ZONE 1' },
  { z: -80, title: 'Slippery Mud Mountain', badge: 'ZONE 2' },
  { z: -170, title: 'Floating Pool Sunken Tiles', badge: 'ZONE 3' },
  { z: -255, title: 'Final Gauntlet & Sprint', badge: 'ZONE 4' },
  { z: -340, title: 'FINISH LINE!', badge: 'PODIUM' },
];

/**
 * Evaluates the exact walkable surface height at (x, z) across all 4 gauntlet zones.
 * Returns null if the position is over open water in Zone 3 without a tile underneath.
 */
export function getTrackHeightAt(
  x: number,
  z: number,
  poolTiles: PoolTileData[]
): { groundY: number; inWaterHazard: boolean; onTile: PoolTileData | null } {
  // Start platform & Zone 1 (z: +20 to -80)
  if (z > -80) {
    return { groundY: 0, inWaterHazard: false, onTile: null };
  }

  // Zone 2: Mud Mountain Up (-80 to -120) and Down (-120 to -160)
  if (z <= -80 && z > -120) {
    const t = (-80 - z) / 40; // 0..1
    return { groundY: t * 6.4, inWaterHazard: false, onTile: null };
  }
  if (z <= -120 && z > -160) {
    const t = (-120 - z) / 40; // 0..1
    return { groundY: (1 - t) * 6.4, inWaterHazard: false, onTile: null };
  }

  // Transition deck between Mud Mountain and Pool (-160 to -175)
  if (z <= -160 && z > -175) {
    return { groundY: 0, inWaterHazard: false, onTile: null };
  }

  // Zone 3: Floating Pool (-175 to -246)
  if (z <= -175 && z >= -246) {
    for (let i = 0; i < poolTiles.length; i++) {
      const tile = poolTiles[i];
      if (tile.sunk) continue;
      const dx = Math.abs(x - tile.mesh.position.x);
      const dz = Math.abs(z - tile.mesh.position.z);
      if (dx <= 1.95 && dz <= 2.45) {
        return {
          groundY: tile.mesh.position.y + 0.3,
          inWaterHazard: false,
          onTile: tile,
        };
      }
    }
    return { groundY: -1.2, inWaterHazard: true, onTile: null };
  }

  // Zone 4: Final Sprint & Turntables (-246 to -370)
  return { groundY: 0, inWaterHazard: false, onTile: null };
}

function createArch(
  scene: THREE.Scene,
  x: number,
  z: number,
  text: string,
  maxAnisotropy: number,
  isFinish = false
): void {
  const archMat = new THREE.MeshStandardMaterial({
    color: isFinish ? 0xfacc15 : 0xef4444,
    roughness: 0.4,
    metalness: 0.15,
  });
  const baseMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.7,
    metalness: 0.2,
  });

  // Grounded pillar bases + uprights
  [-9.2, 9.2].forEach((offsetX) => {
    const base = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.7, 2.1), baseMat);
    base.position.set(x + offsetX, 0.35, z);
    base.castShadow = true;
    base.receiveShadow = true;
    scene.add(base);

    const pillar = new THREE.Mesh(new THREE.BoxGeometry(1.35, 7.2, 1.35), archMat);
    pillar.position.set(x + offsetX, 3.6, z);
    pillar.castShadow = true;
    scene.add(pillar);
  });

  const beam = new THREE.Mesh(new THREE.BoxGeometry(20.6, 2.2, 1.6), archMat);
  beam.position.set(x, 7.6, z);
  beam.castShadow = true;
  scene.add(beam);

  const tex = createArchSignTexture(text, isFinish, maxAnisotropy);
  const signMat = new THREE.MeshBasicMaterial({ map: tex });
  const signFront = new THREE.Mesh(new THREE.PlaneGeometry(16.8, 2.3), signMat);
  signFront.position.set(x, 7.6, z + 0.85);
  scene.add(signFront);

  const signBack = new THREE.Mesh(new THREE.PlaneGeometry(16.8, 2.3), signMat);
  signBack.rotation.y = Math.PI;
  signBack.position.set(x, 7.6, z - 0.85);
  scene.add(signBack);
}

function buildStadiumEnvironment(scene: THREE.Scene): void {
  // Lush stadium outer field (sunken slightly below tracks so no Z-fighting)
  const floorGeo = new THREE.PlaneGeometry(160, 560);
  const floorMat = new THREE.MeshStandardMaterial({
    color: 0x4ade80,
    roughness: 0.92,
    metalness: 0.0,
  });
  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, -0.55, -170);
  floor.receiveShadow = true;
  scene.add(floor);

  // Inflatable white & red stadium boundary rails
  const railMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.42,
    metalness: 0.05,
  });
  const stripeMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    roughness: 0.48,
    metalness: 0.05,
  });

  [-13.2, 13.2].forEach((railX) => {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.8, 430), railMat);
    rail.position.set(railX, 0.35, -170);
    rail.castShadow = true;
    rail.receiveShadow = true;
    scene.add(rail);

    const topTrim = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.35, 430), stripeMat);
    topTrim.position.set(railX, 1.35, -170);
    scene.add(topTrim);
  });

  // Grandstand Bleachers along both flanks (InstancedMesh for crisp performance)
  const standMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.8,
    metalness: 0.1,
  });
  [-23, 23].forEach((standX) => {
    const tier1 = new THREE.Mesh(new THREE.BoxGeometry(8, 3, 410), standMat);
    tier1.position.set(standX, 0.95, -170);
    scene.add(tier1);

    const tier2 = new THREE.Mesh(new THREE.BoxGeometry(6, 5.5, 410), standMat);
    tier2.position.set(standX + Math.sign(standX) * 4, 2.2, -170);
    scene.add(tier2);
  });

  // Colorful spectator blocks using InstancedMesh
  const specGeo = new THREE.BoxGeometry(0.9, 1.2, 0.9);
  const specMat = new THREE.MeshStandardMaterial({ roughness: 0.75, metalness: 0.05 });
  const specCount = 160;
  const spectators = new THREE.InstancedMesh(specGeo, specMat, specCount);
  const dummy = new THREE.Object3D();
  const col = new THREE.Color();
  const palette = [0xef4444, 0xfacc15, 0x3b82f6, 0x10b981, 0xec4899, 0xf97316, 0xffffff];

  for (let i = 0; i < specCount; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const tier = i % 4 < 2 ? 0 : 1;
    const z = 15 - (Math.floor(i / 2) / (specCount / 2)) * 375;
    const jitterX = Math.sin(i * 12.9898) * 1.2;
    dummy.position.set(side * (21 + tier * 5) + jitterX, 2.9 + tier * 2.4, z);
    const s = 0.85 + ((i * 37) % 30) / 100;
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    spectators.setMatrixAt(i, dummy.matrix);
    col.setHex(palette[i % palette.length]);
    spectators.setColorAt(i, col);
  }
  spectators.instanceMatrix.needsUpdate = true;
  if (spectators.instanceColor) spectators.instanceColor.needsUpdate = true;
  spectators.computeBoundingSphere();
  scene.add(spectators);

  // Stadium floodlight towers along course
  const poleGeo = new THREE.CylinderGeometry(0.35, 0.45, 22, 10);
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.4, metalness: 0.75 });
  const lampMat = new THREE.MeshStandardMaterial({
    color: 0xfef9c3,
    emissive: 0xfef08a,
    emissiveIntensity: 0.8,
    roughness: 0.2,
  });

  [-30, -120, -210, -300].forEach((z) => {
    [-16.5, 16.5].forEach((x) => {
      const pole = new THREE.Mesh(poleGeo, poleMat);
      pole.position.set(x, 10.5, z);
      scene.add(pole);

      const head = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.4, 1.2), lampMat);
      head.position.set(x, 21.5, z);
      head.lookAt(0, 0, z);
      scene.add(head);
    });
  });
}

export function buildGauntletCourse(
  scene: THREE.Scene,
  maxAnisotropy: number
): CourseBuildResult {
  const obstacles: CourseObstacle[] = [];

  buildStadiumEnvironment(scene);

  // =====================================================
  // ZONE 1: PENDULUM SWEEPERS (z: +20 to -80)
  // =====================================================
  const z1Tex = createTrackSurfaceTexture('#38bdf8', '#facc15', 'rgba(255,255,255,0.65)', maxAnisotropy, 10);
  const z1Track = new THREE.Mesh(
    new THREE.BoxGeometry(22, 1.0, 100),
    new THREE.MeshStandardMaterial({ map: z1Tex, roughness: 0.65, metalness: 0.05 })
  );
  z1Track.position.set(0, -0.5, -30);
  z1Track.receiveShadow = true;
  scene.add(z1Track);

  createArch(scene, 0, 0, 'START RUN!', maxAnisotropy);

  // 3 Giant Foam Pendulums on Steel A-Frame Gantries
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.35, metalness: 0.78 });
  const foamRedMat = new THREE.MeshStandardMaterial({ color: 0xf43f5e, roughness: 0.55, metalness: 0.05 });
  const foamRingMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.55, metalness: 0.05 });

  [-20, -42, -64].forEach((zPos, idx) => {
    // Grounded gantry supports so pendulum pivots are structurally anchored
    const crossbar = new THREE.Mesh(new THREE.BoxGeometry(20, 0.7, 0.7), steelMat);
    crossbar.position.set(0, 9.2, zPos);
    crossbar.castShadow = true;
    scene.add(crossbar);

    [-9.5, 9.5].forEach((px) => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.35, 9.5, 10), steelMat);
      leg.position.set(px, 4.75, zPos);
      leg.castShadow = true;
      scene.add(leg);
    });

    const pivot = new THREE.Group();
    pivot.position.set(0, 9.0, zPos);
    scene.add(pivot);

    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 7.3, 12), steelMat);
    arm.position.y = -3.65;
    pivot.add(arm);

    const bob = new THREE.Mesh(new THREE.SphereGeometry(1.65, 20, 20), foamRedMat);
    bob.position.y = -7.2;
    bob.castShadow = true;
    pivot.add(bob);

    const belt = new THREE.Mesh(new THREE.TorusGeometry(1.62, 0.18, 10, 24), foamRingMat);
    belt.rotation.x = Math.PI / 2;
    bob.add(belt);

    obstacles.push({
      type: 'pendulum',
      pivot,
      bob,
      speed: 2.1 + idx * 0.35,
      phase: idx * 1.6,
      radius: 1.65,
    });
  });

  // 2 Rotating Sweeper Bars
  [-31, -53].forEach((zPos, idx) => {
    const isHighSlideBar = idx === 1;
    const barY = isHighSlideBar ? 1.25 : 0.48;

    // Central padded pedestal
    const pedestal = new THREE.Mesh(
      new THREE.CylinderGeometry(0.9, 1.05, 1.6, 16),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.5 })
    );
    pedestal.position.set(0, 0.8, zPos);
    pedestal.castShadow = true;
    scene.add(pedestal);

    const sweeperPivot = new THREE.Group();
    sweeperPivot.position.set(0, barY, zPos);
    scene.add(sweeperPivot);

    const barMat = new THREE.MeshStandardMaterial({
      color: isHighSlideBar ? 0xec4899 : 0xfacc15,
      roughness: 0.5,
      metalness: 0.08,
    });
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 18.5, 16), barMat);
    bar.rotation.z = Math.PI / 2;
    bar.castShadow = true;
    sweeperPivot.add(bar);

    obstacles.push({
      type: 'sweeper',
      pivot: sweeperPivot,
      speed: (idx % 2 === 0 ? 1 : -1) * (1.7 + idx * 0.45),
      height: barY,
      length: 9.2,
    });
  });

  // =====================================================
  // ZONE 2: SLIPPERY MUD MOUNTAIN (z: -80 to -170)
  // =====================================================
  createArch(scene, 0, -80, 'ZONE 2: MUD MOUNTAIN', maxAnisotropy);

  const mudTex = createMudSurfaceTexture(maxAnisotropy);
  const mudMat = new THREE.MeshStandardMaterial({
    map: mudTex,
    roughness: 0.32, // Wet glossy mud sheen
    metalness: 0.05,
  });

  const slopeAngle = Math.atan2(6.4, 40);
  const slopeLen = Math.hypot(40, 6.4);
  const rampThickness = 1.2;

  const hillUp = new THREE.Mesh(new THREE.BoxGeometry(22, rampThickness, slopeLen), mudMat);
  hillUp.rotation.x = slopeAngle;
  hillUp.position.set(0, 3.2 - (rampThickness / 2) * Math.cos(slopeAngle), -100);
  hillUp.receiveShadow = true;
  scene.add(hillUp);

  const hillDown = new THREE.Mesh(new THREE.BoxGeometry(22, rampThickness, slopeLen), mudMat);
  hillDown.rotation.x = -slopeAngle;
  hillDown.position.set(0, 3.2 - (rampThickness / 2) * Math.cos(slopeAngle), -140);
  hillDown.receiveShadow = true;
  scene.add(hillDown);

  // Mud mountain solid side skirt fill so hill isn't floating
  const hillCore = new THREE.Mesh(
    new THREE.CylinderGeometry(0.1, 16, 6.2, 4),
    new THREE.MeshStandardMaterial({ color: 0x713f12, roughness: 0.9 })
  );
  hillCore.rotation.y = Math.PI / 4;
  hillCore.scale.set(0.95, 1, 3.2);
  hillCore.position.set(0, 2.8, -120);
  scene.add(hillCore);

  // Transition deck (-160 to -175)
  const deckMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.6 });
  const mudExitDeck = new THREE.Mesh(new THREE.BoxGeometry(22, 1.0, 15.5), deckMat);
  mudExitDeck.position.set(0, -0.5, -167.5);
  mudExitDeck.receiveShadow = true;
  scene.add(mudExitDeck);

  // 4 Rolling Foam Logs positioned right on the mud slope surface
  const logMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.65, metalness: 0.05 });
  const logStripeMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.75 });
  [-95, -110, -128, -146].forEach((zPos, idx) => {
    const surfaceY = getTrackHeightAt(0, zPos, []).groundY;
    const log = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 9.2, 16), logMat);
    log.rotation.z = Math.PI / 2;
    log.position.set(idx % 2 === 0 ? -4 : 4, surfaceY + 0.85, zPos);
    log.castShadow = true;

    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.88, 0.88, 1.5, 16), logStripeMat);
    log.add(band);
    scene.add(log);

    obstacles.push({
      type: 'rolling_log',
      mesh: log,
      baseZ: zPos,
      dirX: idx % 2 === 0 ? 1 : -1,
      speed: 4.2 + idx * 0.7,
    });
  });

  // =====================================================
  // ZONE 3: FLOATING POOL SUNKEN TILES (z: -170 to -255)
  // =====================================================
  createArch(scene, 0, -170, 'ZONE 3: WATER POOL', maxAnisotropy);

  const waterTex = createWaterSurfaceTexture(maxAnisotropy);
  const waterMat = new THREE.MeshStandardMaterial({
    map: waterTex,
    color: 0x38bdf8,
    roughness: 0.15,
    metalness: 0.12,
    transparent: true,
    opacity: 0.86,
  });
  const poolWater = new THREE.Mesh(new THREE.PlaneGeometry(25, 72), waterMat);
  poolWater.rotation.x = -Math.PI / 2;
  poolWater.position.set(0, -0.35, -210.5);
  scene.add(poolWater);

  // Pool rim deck at exit (-246 to -255)
  const poolExitDeck = new THREE.Mesh(new THREE.BoxGeometry(22, 1.0, 9.5), deckMat);
  poolExitDeck.position.set(0, -0.5, -250.5);
  poolExitDeck.receiveShadow = true;
  scene.add(poolExitDeck);

  const poolTiles: PoolTileData[] = [];
  for (let row = 0; row < 8; row++) {
    const zTile = -179 - row * 8.5;
    const colX = [-6, 0, 6];
    colX.forEach((x, colIdx) => {
      // Ensure at least two safe/moving paths per row so players never get trapped
      const isFragile = (row + colIdx) % 3 === 0 && !(row % 3 === 0 && colIdx === 1);
      const isMoving = !isFragile && row % 2 === 1 && colIdx === 1;

      const tileMat = new THREE.MeshStandardMaterial({
        color: isFragile ? 0xf43f5e : isMoving ? 0xfacc15 : 0x10b981,
        roughness: 0.45,
        metalness: 0.08,
      });
      const tile = new THREE.Mesh(new THREE.BoxGeometry(3.7, 0.6, 4.7), tileMat);
      tile.position.set(x, -0.2, zTile);
      tile.castShadow = true;
      tile.receiveShadow = true;
      scene.add(tile);

      // White foam border on top of tile
      const topPad = new THREE.Mesh(
        new THREE.BoxGeometry(3.2, 0.06, 4.2),
        new THREE.MeshStandardMaterial({
          color: isFragile ? 0xfda4af : isMoving ? 0xfef08a : 0x6ee7b7,
          roughness: 0.55,
        })
      );
      topPad.position.y = 0.31;
      tile.add(topPad);

      poolTiles.push({
        mesh: tile,
        isFragile,
        isMoving,
        origY: -0.2,
        origX: x,
        origZ: zTile,
        phaseOffset: row * 0.9,
        wobbleTime: 0,
        stepped: false,
        sunk: false,
        respawnTimer: 0,
      });
    });
  }
  obstacles.push({
    type: 'pool_tiles',
    list: poolTiles,
    waterMesh: poolWater,
    waterTexture: waterTex,
  });

  // =====================================================
  // ZONE 4: FINAL GAUNTLET & SPEED DASH (z: -255 to -360)
  // =====================================================
  createArch(scene, 0, -255, 'ZONE 4: THE SPRINT', maxAnisotropy);

  const z4Tex = createTrackSurfaceTexture('#4f46e5', '#f43f5e', 'rgba(250,204,21,0.75)', maxAnisotropy, 11);
  const z4Track = new THREE.Mesh(
    new THREE.BoxGeometry(20, 1.0, 110),
    new THREE.MeshStandardMaterial({ map: z4Tex, roughness: 0.58, metalness: 0.08 })
  );
  z4Track.position.set(0, -0.5, -310);
  z4Track.receiveShadow = true;
  scene.add(z4Track);

  // Rotating Turntables
  [-272, -296, -320].forEach((zPos, idx) => {
    const discMat = new THREE.MeshStandardMaterial({
      color: idx % 2 === 0 ? 0xf59e0b : 0xec4899,
      roughness: 0.35,
      metalness: 0.12,
    });
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(5.2, 5.4, 0.24, 32), discMat);
    disc.position.set(0, 0.12, zPos);
    disc.receiveShadow = true;

    // Cross stripes to show spin clearly
    const stripeMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 });
    const stripe1 = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.04, 0.7), stripeMat);
    stripe1.position.y = 0.13;
    const stripe2 = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.04, 9.6), stripeMat);
    stripe2.position.y = 0.13;
    disc.add(stripe1, stripe2);

    scene.add(disc);
    obstacles.push({
      type: 'turntable',
      mesh: disc,
      speed: idx % 2 === 0 ? 2.4 : -2.4,
      radius: 5.2,
    });
  });

  // =====================================================
  // GOLDEN R-COINS ACROSS ALL 4 ZONES
  // =====================================================
  const coinFaceTex = createRCoinTexture(maxAnisotropy);
  const coinRimMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    roughness: 0.22,
    metalness: 0.85,
  });
  const coinFaceMat = new THREE.MeshStandardMaterial({
    map: coinFaceTex,
    roughness: 0.25,
    metalness: 0.65,
  });

  const coins: CoinItem[] = [];
  const coinZPositions = [-14, -36, -60, -98, -120, -142, -196, -221, -280, -310, -330];
  coinZPositions.forEach((zPos, idx) => {
    const xPos = idx % 2 === 0 ? -2.8 : 2.8;
    const groundInfo = getTrackHeightAt(xPos, zPos, poolTiles);
    const baseHeight = groundInfo.inWaterHazard ? 1.5 : groundInfo.groundY + 1.25;

    const coinGroup = new THREE.Group();
    coinGroup.position.set(xPos, baseHeight, zPos);

    const coinMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.68, 0.16, 20), [
      coinRimMat,
      coinFaceMat,
      coinFaceMat,
    ]);
    coinMesh.rotation.x = Math.PI / 2;
    coinMesh.castShadow = true;
    coinGroup.add(coinMesh);
    scene.add(coinGroup);

    coins.push({
      group: coinGroup,
      mesh: coinMesh,
      z: zPos,
      collected: false,
    });
  });
  obstacles.push({ type: 'coins', list: coins });

  // Finish Line Arch & Winner's Podium beyond finish
  createArch(scene, 0, -340, '★ FINISH LINE ★', maxAnisotropy, true);

  const podiumMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.35, metalness: 0.25 });
  const podium = new THREE.Mesh(new THREE.BoxGeometry(6, 0.7, 3.5), podiumMat);
  podium.position.set(0, 0.35, -352);
  podium.receiveShadow = true;
  scene.add(podium);

  return {
    obstacles,
    checkpoints: COURSE_CHECKPOINTS,
    poolTiles,
  };
}
