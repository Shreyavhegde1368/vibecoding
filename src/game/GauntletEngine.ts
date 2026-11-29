import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { AudioEngine } from '../audio/AudioEngine';
import {
  GamePhase,
  HudState,
  PlayerConfig,
  TouchInputState,
  VarietyBannerData,
  VictoryData,
} from '../types/game';
import { AthleteRig, createAthlete } from './CharacterBuilder';
import {
  buildGauntletCourse,
  CheckpointDef,
  CourseObstacle,
  getTrackHeightAt,
  PoolTileData,
} from './CourseBuilder';

export interface GauntletCallbacks {
  onHudUpdate: (hud: HudState) => void;
  onBanner: (banner: VarietyBannerData) => void;
  onFinish: (victory: VictoryData) => void;
  onContextLost: (lost: boolean) => void;
}

const RIVAL_ROSTER = [
  { name: 'Kim Jong-kook', colorHex: '#ef4444', number: '01', x: -3.6, speed: 11.1 },
  { name: 'Song Ji-hyo', colorHex: '#3b82f6', number: '02', x: -1.8, speed: 10.7 },
  { name: 'Haha', colorHex: '#f59e0b', number: '03', x: 1.8, speed: 10.3 },
  { name: 'Lee Kwang-soo', colorHex: '#8b5cf6', number: '04', x: 3.6, speed: 10.0 },
  { name: 'Jeon So-min', colorHex: '#ec4899', number: '05', x: -5.4, speed: 9.8 },
  { name: 'Yang Se-chan', colorHex: '#14b8a6', number: '06', x: 5.4, speed: 9.6 },
] as const;

// Pre-allocated scratch math helpers (zero GC inside animation loop)
const _vecTargetPos = new THREE.Vector3();
const _vecCamLook = new THREE.Vector3();
const _vecBobWorld = new THREE.Vector3();

function detectSoftwareWebGL(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

function formatOrdinal(rank: number): string {
  const mod100 = rank % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${rank}th`;
  switch (rank % 10) {
    case 1:
      return `${rank}st`;
    case 2:
      return `${rank}nd`;
    case 3:
      return `${rank}rd`;
    default:
      return `${rank}th`;
  }
}

function formatRaceTime(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = (seconds % 60).toFixed(1);
  return `${mins.toString().padStart(2, '0')}:${secs.padStart(4, '0')}`;
}

export class GauntletEngine {
  private container: HTMLElement;
  private callbacks: GauntletCallbacks;
  public readonly audio: AudioEngine;

  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private renderer: THREE.WebGLRenderer;
  private pmremTarget: THREE.WebGLRenderTarget | null = null;
  private isSoftwareGl: boolean;
  private maxAnisotropy: number;

  private state: GamePhase = 'MENU';
  private clock = new THREE.Clock();
  private elapsed = 0;
  private coinsCollected = 0;
  private tagsRipped = 0;
  private bannerSeq = 0;
  private lastHudPushTime = 0;
  private hitCooldown = 0;
  private frameId = 0;
  private isDisposed = false;
  private isContextLost = false;

  private player: AthleteRig | null = null;
  private aiContestants: AthleteRig[] = [];
  private playerConfig: PlayerConfig;

  private obstacles: CourseObstacle[] = [];
  private checkpoints: CheckpointDef[] = [];
  private poolTiles: PoolTileData[] = [];
  private currentCheckpointIdx = 0;

  private keys: Record<string, boolean> = {};
  private touchInput: TouchInputState = {
    dx: 0,
    dy: 0,
    active: false,
    jumpRequested: false,
    slideRequested: false,
  };

  private camOffset = new THREE.Vector3(0, 4.1, 7.2);
  private camTarget = new THREE.Vector3();
  private confettiMesh: THREE.InstancedMesh | null = null;
  private confettiData: { pos: THREE.Vector3; vel: THREE.Vector3; rot: THREE.Euler }[] = [];

  private handleResizeBound: () => void;
  private handleKeyDownBound: (e: KeyboardEvent) => void;
  private handleKeyUpBound: (e: KeyboardEvent) => void;
  private handleContextLostBound: (e: Event) => void;
  private handleContextRestoredBound: () => void;

  constructor(
    container: HTMLElement,
    initialConfig: PlayerConfig,
    callbacks: GauntletCallbacks
  ) {
    this.container = container;
    this.playerConfig = { ...initialConfig };
    this.callbacks = callbacks;
    this.audio = new AudioEngine();
    this.isSoftwareGl = detectSoftwareWebGL();

    // Scene setup with sky-blue atmosphere and horizon-matched exponential fog
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x70c5ff);
    this.scene.fog = new THREE.FogExp2(0x70c5ff, 0.0055);

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(62, width / height, 0.1, 600);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.touchAction = 'none';

    this.maxAnisotropy = this.renderer.capabilities.getMaxAnisotropy();
    container.appendChild(this.renderer.domElement);

    // Studio RoomEnvironment reflection map on every device
    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.pmremTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.pmremTarget.texture;
    pmremGenerator.dispose();

    // Warm/cool 3-point stadium lighting (1 shadow-casting key light)
    const hemiLight = new THREE.HemisphereLight(0xe0f2fe, 0x334155, 0.9);
    hemiLight.position.set(0, 60, 0);
    this.scene.add(hemiLight);

    const dirLight = new THREE.DirectionalLight(0xfff7ed, 1.35);
    dirLight.position.set(28, 46, 26);
    dirLight.castShadow = !this.isSoftwareGl;
    dirLight.shadow.mapSize.width = 2048;
    dirLight.shadow.mapSize.height = 2048;
    dirLight.shadow.camera.near = 1;
    dirLight.shadow.camera.far = 160;
    dirLight.shadow.bias = -0.0005;
    dirLight.shadow.normalBias = 0.02;
    const d = 45;
    dirLight.shadow.camera.left = -d;
    dirLight.shadow.camera.right = d;
    dirLight.shadow.camera.top = d;
    dirLight.shadow.camera.bottom = -d;
    this.scene.add(dirLight);

    const rimLight = new THREE.DirectionalLight(0xbae6fd, 0.45);
    rimLight.position.set(-24, 18, -60);
    this.scene.add(rimLight);

    // Build 4-zone course & spawn preview lineup
    const course = buildGauntletCourse(this.scene, this.maxAnisotropy);
    this.obstacles = course.obstacles;
    this.checkpoints = course.checkpoints;
    this.poolTiles = course.poolTiles;

    this.spawnPlayerAndAI();
    this.camera.position.set(0, 6.5, 15);
    this.camera.lookAt(0, 1.8, -6);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // Bind events
    this.handleResizeBound = this.onResize.bind(this);
    this.handleKeyDownBound = this.onKeyDown.bind(this);
    this.handleKeyUpBound = this.onKeyUp.bind(this);
    this.handleContextLostBound = this.onContextLost.bind(this);
    this.handleContextRestoredBound = this.onContextRestored.bind(this);

    window.addEventListener('resize', this.handleResizeBound);
    window.addEventListener('keydown', this.handleKeyDownBound);
    window.addEventListener('keyup', this.handleKeyUpBound);
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLostBound);
    this.renderer.domElement.addEventListener(
      'webglcontextrestored',
      this.handleContextRestoredBound
    );

    this.scheduleNextTick();
  }

  public updatePlayerPreview(config: PlayerConfig): void {
    this.playerConfig = { ...config };
    if (this.state === 'MENU') {
      this.spawnPlayerOnly();
    }
  }

  public startGame(config: PlayerConfig): void {
    this.playerConfig = { ...config };
    this.audio.init();
    this.resetCourseObjects();
    this.spawnPlayerAndAI();
    this.state = 'PLAYING';
    this.elapsed = 0;
    this.coinsCollected = 0;
    this.tagsRipped = 0;
    this.currentCheckpointIdx = 0;
    this.hitCooldown = 0;
    this.lastHudPushTime = -1;
    this.clearConfetti();
    this.pushHudState(true);
    this.emitBanner('RUNNING MAN START! 🏃💨', 'The 4-Zone Gauntlet has officially begun!');
  }

  public returnToMenu(): void {
    this.state = 'MENU';
    this.resetCourseObjects();
    this.clearConfetti();
    this.spawnPlayerAndAI();
  }

  public respawnPlayer(): void {
    if (!this.player || this.state !== 'PLAYING') return;
    this.audio.playSplash();
    const cp = this.checkpoints[this.currentCheckpointIdx] || this.checkpoints[0];
    const spawnZ = cp.z + 2;
    const h = getTrackHeightAt(0, spawnZ, this.poolTiles);
    this.player.position.set(0, Math.max(0, h.groundY) + 0.5, spawnZ);
    this.player.vel.set(0, 0, 0);
    this.player.stumbleTimer = 0.45;
    this.player.isSliding = false;
    this.player.scale.set(1, 1, 1);
    this.emitBanner('WATER HAZARD! 🌊', 'Respawned safely at the last checkpoint!');
  }

  public setTouchDirectional(dx: number, dy: number, active: boolean): void {
    this.touchInput.dx = dx;
    this.touchInput.dy = dy;
    this.touchInput.active = active;
  }

  public triggerTouchJump(): void {
    this.touchInput.jumpRequested = true;
  }

  public triggerTouchSlide(): void {
    this.touchInput.slideRequested = true;
  }

  public attemptRipNameTag(): void {
    if (!this.player || this.state !== 'PLAYING' || !this.player.userData.hasTag) return;

    for (let i = 0; i < this.aiContestants.length; i++) {
      const ai = this.aiContestants[i];
      if (!ai.userData.hasTag) continue;
      const dist = this.player.position.distanceTo(ai.position);
      if (dist < 2.65) {
        ai.userData.hasTag = false;
        if (ai.nameTag) {
          ai.torso.remove(ai.nameTag);
          ai.nameTag = null;
        }
        this.tagsRipped++;
        this.audio.playRipTag();
        ai.stumbleTimer = 2.0;
        ai.currentSpeed *= 0.48;

        this.emitBanner(
          `💥 ${ai.userData.name} NAME-TAG OUT!`,
          `${this.player.userData.name} ripped the name-tag!`
        );
        this.pushHudState(true);
        break;
      }
    }
  }

  private emitBanner(title: string, subtitle: string): void {
    this.bannerSeq++;
    this.callbacks.onBanner({ id: this.bannerSeq, title, subtitle });
  }

  private spawnPlayerOnly(): void {
    if (this.player) {
      this.scene.remove(this.player);
    }
    this.player = createAthlete({
      colorHex: this.playerConfig.colorHex,
      number: this.playerConfig.number,
      name: this.playerConfig.name,
      isAI: false,
      maxAnisotropy: this.maxAnisotropy,
    });
    this.player.position.set(0, 0, 5);
    this.scene.add(this.player);
  }

  private spawnPlayerAndAI(): void {
    this.spawnPlayerOnly();

    this.aiContestants.forEach((ai) => this.scene.remove(ai));
    this.aiContestants = [];

    RIVAL_ROSTER.forEach((cfg, idx) => {
      const ai = createAthlete({
        colorHex: cfg.colorHex,
        number: cfg.number,
        name: cfg.name,
        isAI: true,
        maxAnisotropy: this.maxAnisotropy,
      });
      ai.position.set(cfg.x, 0, 4.2 + (idx % 2) * 1.1);
      ai.baseSpeed = cfg.speed;
      ai.currentSpeed = cfg.speed;
      ai.preferredLaneX = [-6, 0, 6][idx % 3];
      this.scene.add(ai);
      this.aiContestants.push(ai);
    });
  }

  private resetCourseObjects(): void {
    for (const obs of this.obstacles) {
      if (obs.type === 'coins') {
        for (const c of obs.list) {
          c.collected = false;
          c.group.visible = true;
        }
      } else if (obs.type === 'pool_tiles') {
        for (const tile of obs.list) {
          tile.stepped = false;
          tile.sunk = false;
          tile.wobbleTime = 0;
          tile.respawnTimer = 0;
          tile.mesh.position.set(tile.origX, tile.origY, tile.origZ);
          tile.mesh.rotation.z = 0;
        }
      }
    }
  }

  private updatePlayer(dt: number): void {
    if (!this.player || this.state !== 'PLAYING') return;

    const moveSpeed = 12.2;
    const jumpForce = 10.8;
    const gravity = -26.5;

    if (this.hitCooldown > 0) this.hitCooldown -= dt;

    if (this.player.stumbleTimer > 0) {
      this.player.stumbleTimer -= dt;
      this.player.rotation.z = Math.sin(this.player.stumbleTimer * 20) * 0.28;
    } else {
      this.player.rotation.z = 0;
    }

    let inputX = 0;
    let inputZ = 0;

    if (this.keys['KeyA'] || this.keys['ArrowLeft']) inputX -= 1;
    if (this.keys['KeyD'] || this.keys['ArrowRight']) inputX += 1;
    if (this.keys['KeyW'] || this.keys['ArrowUp']) inputZ -= 1;
    if (this.keys['KeyS'] || this.keys['ArrowDown']) inputZ += 1;

    if (this.touchInput.active) {
      inputX += this.touchInput.dx;
      inputZ += this.touchInput.dy;
    }

    const mag = Math.hypot(inputX, inputZ);
    if (mag > 1) {
      inputX /= mag;
      inputZ /= mag;
    }

    const wantsSlide =
      this.keys['ShiftLeft'] ||
      this.keys['ShiftRight'] ||
      this.keys['KeyC'] ||
      this.touchInput.slideRequested;
    if (wantsSlide && !this.player.isSliding && this.player.isGrounded) {
      this.player.isSliding = true;
      this.player.slideTimer = 0.62;
      this.audio.playSlide();
    }
    this.touchInput.slideRequested = false;

    if (this.player.isSliding) {
      this.player.slideTimer -= dt;
      this.player.scale.set(1.18, 0.52, 1.18);
      inputZ = -1.35;
      if (this.player.slideTimer <= 0) {
        this.player.isSliding = false;
        this.player.scale.set(1, 1, 1);
      }
    }

    const targetVelX = inputX * moveSpeed;
    const targetVelZ = inputZ * moveSpeed;
    const accelFactor = 1 - Math.exp(-10 * dt);
    this.player.vel.x += (targetVelX - this.player.vel.x) * accelFactor;
    this.player.vel.z += (targetVelZ - this.player.vel.z) * accelFactor;

    const wantsJump = this.keys['Space'] || this.touchInput.jumpRequested;
    if (wantsJump && this.player.isGrounded && !this.player.isSliding) {
      this.player.vel.y = jumpForce;
      this.player.isGrounded = false;
      this.audio.playJump();
    }
    this.touchInput.jumpRequested = false;

    this.player.vel.y += gravity * dt;

    this.player.position.x += this.player.vel.x * dt;
    this.player.position.y += this.player.vel.y * dt;
    this.player.position.z += this.player.vel.z * dt;

    // Ground & pool tile collision
    const groundInfo = getTrackHeightAt(
      this.player.position.x,
      this.player.position.z,
      this.poolTiles
    );

    if (
      !groundInfo.inWaterHazard &&
      this.player.position.y <= groundInfo.groundY &&
      this.player.vel.y <= 0.5 &&
      this.player.position.y >= groundInfo.groundY - 1.2
    ) {
      this.player.position.y = groundInfo.groundY;
      this.player.vel.y = 0;
      this.player.isGrounded = true;

      if (groundInfo.onTile && groundInfo.onTile.isFragile && !groundInfo.onTile.sunk) {
        groundInfo.onTile.stepped = true;
      }
    } else if (this.player.position.y > groundInfo.groundY + 0.05) {
      this.player.isGrounded = false;
    }

    // Track lane boundaries
    this.player.position.x = Math.max(-11.5, Math.min(11.5, this.player.position.x));

    // Articulated limb animation
    const speedHoriz = Math.hypot(this.player.vel.x, this.player.vel.z);
    if (speedHoriz > 0.45 && this.player.isGrounded && !this.player.isSliding) {
      const runPhase = this.elapsed * 14;
      this.player.leftLegPivot.rotation.x = Math.sin(runPhase) * 0.72;
      this.player.rightLegPivot.rotation.x = -Math.sin(runPhase) * 0.72;
      this.player.leftArmPivot.rotation.x = -Math.sin(runPhase) * 0.62;
      this.player.rightArmPivot.rotation.x = Math.sin(runPhase) * 0.62;
      const angle = Math.atan2(this.player.vel.x, this.player.vel.z);
      this.player.rotation.y = angle + Math.PI;
    } else if (!this.player.isGrounded) {
      this.player.leftLegPivot.rotation.x = 0.35;
      this.player.rightLegPivot.rotation.x = -0.35;
      this.player.leftArmPivot.rotation.x = -0.7;
      this.player.rightArmPivot.rotation.x = -0.7;
    } else {
      this.player.leftLegPivot.rotation.x = 0;
      this.player.rightLegPivot.rotation.x = 0;
      this.player.leftArmPivot.rotation.x = 0;
      this.player.rightArmPivot.rotation.x = 0;
    }

    // Water hazard fall check in Zone 3
    if (
      this.player.position.z <= -175 &&
      this.player.position.z >= -246 &&
      this.player.position.y < -0.55
    ) {
      this.respawnPlayer();
    }

    // Finish line trigger
    if (this.player.position.z <= -340 && this.state === 'PLAYING') {
      this.finishGame();
    }
  }

  private updateAI(dt: number): string | null {
    let nearbyRipCandidate: string | null = null;
    const gravity = -26.5;

    for (let i = 0; i < this.aiContestants.length; i++) {
      const ai = this.aiContestants[i];
      if (ai.jumpCoolDown > 0) ai.jumpCoolDown -= dt;

      if (ai.stumbleTimer > 0) {
        ai.stumbleTimer -= dt;
        ai.rotation.z = Math.sin(ai.stumbleTimer * 16) * 0.22;
      } else {
        ai.rotation.z = 0;
        // Stop AI gently past the finish line podium
        const activeSpeed = ai.position.z <= -346 ? 0 : ai.currentSpeed;
        ai.position.z -= activeSpeed * dt;

        // Smart lane steering across Zone 3 pool tiles
        if (ai.position.z <= -172 && ai.position.z >= -247) {
          const targetX = ai.preferredLaneX;
          ai.position.x += (targetX - ai.position.x) * Math.min(1, 3.5 * dt);

          // Hop across gaps between pool rows
          const groundAhead = getTrackHeightAt(ai.position.x, ai.position.z - 1.4, this.poolTiles);
          if (groundAhead.inWaterHazard && ai.isGrounded && ai.jumpCoolDown <= 0) {
            ai.vel.y = 9.4;
            ai.isGrounded = false;
            ai.jumpCoolDown = 0.75;
          }
        } else if (Math.abs(ai.position.x) > 9) {
          ai.position.x += (0 - ai.position.x) * dt;
        }

        // Recover speed slowly after tag rip
        ai.currentSpeed += (ai.baseSpeed - ai.currentSpeed) * 0.25 * dt;

        const runPhase = this.elapsed * 12 + i * 1.1;
        ai.leftLegPivot.rotation.x = activeSpeed > 0.1 ? Math.sin(runPhase) * 0.65 : 0;
        ai.rightLegPivot.rotation.x = activeSpeed > 0.1 ? -Math.sin(runPhase) * 0.65 : 0;
        ai.leftArmPivot.rotation.x = activeSpeed > 0.1 ? -Math.sin(runPhase) * 0.5 : 0;
        ai.rightArmPivot.rotation.x = activeSpeed > 0.1 ? Math.sin(runPhase) * 0.5 : 0;
      }

      // Vertical physics for AI so they climb Mud Mountain & jump pool tiles accurately
      ai.vel.y += gravity * dt;
      ai.position.y += ai.vel.y * dt;

      const groundInfo = getTrackHeightAt(ai.position.x, ai.position.z, this.poolTiles);
      if (!groundInfo.inWaterHazard && ai.position.y <= groundInfo.groundY && ai.vel.y <= 0.5) {
        ai.position.y = groundInfo.groundY;
        ai.vel.y = 0;
        ai.isGrounded = true;
      } else if (ai.position.y > groundInfo.groundY + 0.05) {
        ai.isGrounded = false;
      }

      // AI splash respawn if falling in pool
      if (ai.position.z <= -175 && ai.position.z >= -246 && ai.position.y < -0.7) {
        ai.position.set(ai.preferredLaneX, 0.5, -172);
        ai.vel.set(0, 0, 0);
        ai.stumbleTimer = 0.4;
      }

      if (this.player && ai.userData.hasTag && !nearbyRipCandidate) {
        if (this.player.position.distanceTo(ai.position) < 2.65) {
          nearbyRipCandidate = ai.userData.name;
        }
      }
    }

    return nearbyRipCandidate;
  }

  private updateObstacles(dt: number): void {
    for (let i = 0; i < this.obstacles.length; i++) {
      const obs = this.obstacles[i];

      if (obs.type === 'pendulum') {
        const angle = Math.sin(this.elapsed * obs.speed + obs.phase) * 0.86;
        obs.pivot.rotation.z = angle;

        if (this.player && this.hitCooldown <= 0) {
          obs.bob.getWorldPosition(_vecBobWorld);
          const dist = this.player.position.distanceTo(_vecBobWorld);
          if (dist < obs.radius + 0.65) {
            this.player.vel.x += Math.sign(Math.cos(this.elapsed * obs.speed + obs.phase) || 1) * 14;
            this.player.vel.z += 8;
            this.player.stumbleTimer = 0.75;
            this.hitCooldown = 0.7;
            this.audio.playBonk();
            this.emitBanner('BONK! 💥', 'Swept away by the giant foam pendulum!');
          }
        }
      } else if (obs.type === 'sweeper') {
        obs.pivot.rotation.y += obs.speed * dt;

        if (this.player && this.hitCooldown <= 0) {
          const dx = this.player.position.x - obs.pivot.position.x;
          const dz = this.player.position.z - obs.pivot.position.z;
          const cosA = Math.cos(-obs.pivot.rotation.y);
          const sinA = Math.sin(-obs.pivot.rotation.y);
          // Transform player offset into bar local frame (bar extends along local X)
          const localX = dx * cosA - dz * sinA;
          const localZ = dx * sinA + dz * cosA;

          if (Math.abs(localX) < obs.length && Math.abs(localZ) < 0.75) {
            const playerFootY = this.player.position.y;
            const playerHeadY = playerFootY + (this.player.isSliding ? 0.85 : 1.85);
            const barBottom = obs.height - 0.36;
            const barTop = obs.height + 0.36;

            const overlapsVertically = playerFootY < barTop && playerHeadY > barBottom;
            if (overlapsVertically) {
              this.player.vel.z += 11;
              this.player.vel.y = Math.max(this.player.vel.y, 4.2);
              this.player.stumbleTimer = 0.55;
              this.hitCooldown = 0.65;
              this.audio.playBonk();
              this.emitBanner('SWEEPER HIT! 🌀', 'Jump over yellow bars, slide under pink bars!');
            }
          }
        }
      } else if (obs.type === 'rolling_log') {
        obs.mesh.position.x += obs.dirX * obs.speed * dt;
        obs.mesh.rotation.y += 4 * dt;
        if (obs.mesh.position.x > 8.2) {
          obs.mesh.position.x = 8.2;
          obs.dirX = -1;
        } else if (obs.mesh.position.x < -8.2) {
          obs.mesh.position.x = -8.2;
          obs.dirX = 1;
        }

        if (this.player && this.hitCooldown <= 0) {
          const dx = Math.abs(this.player.position.x - obs.mesh.position.x);
          const dz = Math.abs(this.player.position.z - obs.mesh.position.z);
          const dy = this.player.position.y - obs.mesh.position.y;
          if (dx < 4.9 && dz < 1.15 && dy < 1.0 && dy > -1.2) {
            this.player.vel.z += 13;
            this.player.vel.y = 5.5;
            this.player.stumbleTimer = 0.75;
            this.hitCooldown = 0.7;
            this.audio.playBonk();
            this.emitBanner('MUD LOG KNOCKOUT! 🪵', 'Caught by the rolling foam hazard!');
          }
        }
      } else if (obs.type === 'pool_tiles') {
        obs.waterTexture.offset.y -= dt * 0.14;
        for (let t = 0; t < obs.list.length; t++) {
          const tile = obs.list[t];
          if (tile.isMoving) {
            tile.mesh.position.x = tile.origX + Math.sin(this.elapsed * 2.1 + tile.phaseOffset) * 3.2;
          }

          if (tile.stepped && !tile.sunk) {
            tile.wobbleTime += dt;
            tile.mesh.rotation.z = Math.sin(tile.wobbleTime * 26) * 0.12;
            if (tile.wobbleTime > 1.05) {
              tile.mesh.position.y -= dt * 4.5;
              if (tile.mesh.position.y < -2.4) {
                tile.sunk = true;
                tile.respawnTimer = 4.0;
              }
            }
          } else if (tile.sunk) {
            tile.respawnTimer -= dt;
            if (tile.respawnTimer <= 0) {
              tile.sunk = false;
              tile.stepped = false;
              tile.wobbleTime = 0;
              tile.mesh.position.y = tile.origY;
              tile.mesh.rotation.z = 0;
            }
          }
        }
      } else if (obs.type === 'turntable') {
        obs.mesh.rotation.y += obs.speed * dt;
        if (this.player && this.player.isGrounded) {
          const dx = this.player.position.x - obs.mesh.position.x;
          const dz = this.player.position.z - obs.mesh.position.z;
          const dist = Math.hypot(dx, dz);
          if (dist < obs.radius) {
            // Tangential spin drift
            this.player.vel.x += -dz * obs.speed * 0.65 * dt;
            this.player.vel.z += dx * obs.speed * 0.45 * dt;
          }
        }
      } else if (obs.type === 'coins') {
        for (let c = 0; c < obs.list.length; c++) {
          const coin = obs.list[c];
          coin.mesh.rotation.z += 3.2 * dt;
          coin.group.position.y += Math.sin(this.elapsed * 4 + c) * 0.004;
          if (!coin.collected && this.player) {
            if (this.player.position.distanceTo(coin.group.position) < 2.0) {
              coin.collected = true;
              coin.group.visible = false;
              this.coinsCollected++;
              this.audio.playCoin();
              this.pushHudState(true);
            }
          }
        }
      }
    }
  }

  private updateCheckpoints(): void {
    if (!this.player) return;
    const pz = this.player.position.z;
    for (let i = 0; i < this.checkpoints.length - 1; i++) {
      if (pz <= this.checkpoints[i].z && pz > this.checkpoints[i + 1].z) {
        if (this.currentCheckpointIdx !== i) {
          this.currentCheckpointIdx = i;
          const cp = this.checkpoints[i];
          this.audio.playCheckpoint();
          this.emitBanner(`${cp.badge} UNLOCKED!`, cp.title);
          this.pushHudState(true);
        }
        break;
      }
    }
  }

  private computePlayerRank(): { rank: number; total: number } {
    if (!this.player) return { rank: 1, total: 7 };
    let aheadCount = 0;
    const pz = this.player.position.z;
    for (let i = 0; i < this.aiContestants.length; i++) {
      if (this.aiContestants[i].position.z < pz) {
        aheadCount++;
      }
    }
    return { rank: aheadCount + 1, total: this.aiContestants.length + 1 };
  }

  private pushHudState(force: boolean, nearbyRipTarget: string | null = null): void {
    if (!this.player) return;
    if (!force && this.elapsed - this.lastHudPushTime < 0.08) return;
    this.lastHudPushTime = this.elapsed;

    const { rank, total } = this.computePlayerRank();
    const totalDist = 345;
    const currentDist = Math.max(0, 5 - this.player.position.z);
    const progressPct = Math.min(100, Math.max(2, (currentDist / totalDist) * 100));
    const cp = this.checkpoints[this.currentCheckpointIdx] || this.checkpoints[0];

    this.callbacks.onHudUpdate({
      rank,
      rankFormatted: formatOrdinal(rank),
      totalContestants: total,
      tagsRipped: this.tagsRipped,
      coinsCollected: this.coinsCollected,
      formattedTime: formatRaceTime(this.elapsed),
      progressPct,
      zoneLabel: `${cp.badge}: ${cp.title.toUpperCase()}`,
      checkpointIndex: this.currentCheckpointIdx + 1,
      nearbyRipTarget,
    });
  }

  private spawnConfetti(): void {
    this.clearConfetti();
    const count = 90;
    const geo = new THREE.PlaneGeometry(0.28, 0.18);
    const mat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
    const mesh = new THREE.InstancedMesh(geo, mat, count);
    const palette = [0xfacc15, 0xef4444, 0x10b981, 0x3b82f6, 0xec4899];
    const col = new THREE.Color();
    const dummy = new THREE.Object3D();

    this.confettiData = [];
    for (let i = 0; i < count; i++) {
      const pos = new THREE.Vector3(
        (Math.random() - 0.5) * 16,
        6 + Math.random() * 6,
        -340 + (Math.random() - 0.5) * 8
      );
      const vel = new THREE.Vector3(
        (Math.random() - 0.5) * 4,
        -2 - Math.random() * 2.5,
        (Math.random() - 0.5) * 4
      );
      const rot = new THREE.Euler(Math.random() * 3, Math.random() * 3, Math.random() * 3);
      this.confettiData.push({ pos, vel, rot });
      dummy.position.copy(pos);
      dummy.rotation.copy(rot);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      col.setHex(palette[i % palette.length]);
      mesh.setColorAt(i, col);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.frustumCulled = false;
    this.confettiMesh = mesh;
    this.scene.add(mesh);
  }

  private updateConfetti(dt: number): void {
    if (!this.confettiMesh || this.confettiData.length === 0) return;
    const dummy = new THREE.Object3D();
    for (let i = 0; i < this.confettiData.length; i++) {
      const item = this.confettiData[i];
      item.pos.addScaledVector(item.vel, dt);
      item.rot.x += dt * 3;
      item.rot.y += dt * 2.5;
      if (item.pos.y < 0.2) {
        item.pos.y = 10;
      }
      dummy.position.copy(item.pos);
      dummy.rotation.copy(item.rot);
      dummy.updateMatrix();
      this.confettiMesh.setMatrixAt(i, dummy.matrix);
    }
    this.confettiMesh.instanceMatrix.needsUpdate = true;
  }

  private clearConfetti(): void {
    if (this.confettiMesh) {
      this.scene.remove(this.confettiMesh);
      this.confettiMesh.geometry.dispose();
      (this.confettiMesh.material as THREE.Material).dispose();
      this.confettiMesh = null;
      this.confettiData = [];
    }
  }

  private finishGame(): void {
    this.state = 'FINISHED';
    this.audio.playFanfare();
    this.spawnConfetti();

    const { rank } = this.computePlayerRank();
    this.callbacks.onFinish({
      finalRank: rank,
      finalRankFormatted: formatOrdinal(rank),
      clearTime: formatRaceTime(this.elapsed),
      tagsRipped: this.tagsRipped,
      coinsCollected: this.coinsCollected,
      playerName: this.playerConfig.name,
    });
  }

  private updateCamera(dt: number): void {
    if (!this.player) return;
    const posLerp = 1 - Math.exp(-8.5 * dt);
    const lookLerp = 1 - Math.exp(-10 * dt);

    _vecTargetPos.copy(this.player.position).add(this.camOffset);
    this.camera.position.lerp(_vecTargetPos, posLerp);

    _vecCamLook.copy(this.player.position).setY(this.player.position.y + 1.4).setZ(this.player.position.z - 2.5);
    this.camTarget.lerp(_vecCamLook, lookLerp);
    this.camera.lookAt(this.camTarget);
  }

  private tick = (): void => {
    if (this.isDisposed || this.isContextLost) return;

    const dt = Math.min(this.clock.getDelta(), 0.1);

    if (this.state === 'PLAYING') {
      this.elapsed += dt;
      this.updatePlayer(dt);
      const nearbyTarget = this.updateAI(dt);
      this.updateObstacles(dt);
      this.updateCheckpoints();
      this.pushHudState(false, nearbyTarget);
      this.updateCamera(dt);
    } else if (this.state === 'MENU') {
      const t = performance.now() * 0.00045;
      this.camera.position.set(Math.sin(t) * 11, 5.8, 12 + Math.cos(t) * 3.5);
      this.camera.lookAt(0, 1.6, -4);
    } else if (this.state === 'FINISHED') {
      this.updateConfetti(dt);
      const t = performance.now() * 0.0007;
      if (this.player) {
        this.camera.position.set(
          this.player.position.x + Math.sin(t) * 6,
          this.player.position.y + 3.2,
          this.player.position.z + Math.cos(t) * 6
        );
        this.camera.lookAt(this.player.position.x, this.player.position.y + 1.4, this.player.position.z);
      }
    }

    this.renderer.render(this.scene, this.camera);
    this.scheduleNextTick();
  };

  private scheduleNextTick(): void {
    if (this.isDisposed || this.isContextLost) return;
    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (typeof gl.fenceSync === 'function') {
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (this.isDisposed) return;
        const status = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
        if (status === gl.UNSIGNALED) {
          this.frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          this.frameId = window.setTimeout(cb, 80);
        }
      };
      this.frameId = window.setTimeout(poll, 5);
    } else {
      this.frameId = window.setTimeout(cb, 80);
    }
  }

  private onResize(): void {
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
  }

  private onKeyDown(e: KeyboardEvent): void {
    this.keys[e.code] = true;
    if (e.code === 'KeyE' && this.state === 'PLAYING') {
      this.attemptRipNameTag();
    }
  }

  private onKeyUp(e: KeyboardEvent): void {
    this.keys[e.code] = false;
  }

  private onContextLost(e: Event): void {
    e.preventDefault();
    this.isContextLost = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    this.callbacks.onContextLost(true);
  }

  private onContextRestored(): void {
    this.isContextLost = false;
    this.callbacks.onContextLost(false);
    this.scheduleNextTick();
  }

  public dispose(): void {
    this.isDisposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);

    window.removeEventListener('resize', this.handleResizeBound);
    window.removeEventListener('keydown', this.handleKeyDownBound);
    window.removeEventListener('keyup', this.handleKeyUpBound);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLostBound);
    this.renderer.domElement.removeEventListener(
      'webglcontextrestored',
      this.handleContextRestoredBound
    );

    this.clearConfetti();
    this.audio.dispose();

    this.scene.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.geometry?.dispose();
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        mats.forEach((m) => {
          if (!m) return;
          const std = m as THREE.MeshStandardMaterial;
          std.map?.dispose();
          m.dispose();
        });
      }
    });

    this.pmremTarget?.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
