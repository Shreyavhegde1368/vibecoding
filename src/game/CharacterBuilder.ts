import * as THREE from 'three';
import {
  createChestNumberTexture,
  createContactShadowTexture,
  createNameBillboardTexture,
  createVelcroTagTexture,
} from './textures';

export interface AthleteRig extends THREE.Group {
  torso: THREE.Group;
  nameTag: THREE.Mesh | null;
  leftArmPivot: THREE.Group;
  rightArmPivot: THREE.Group;
  leftLegPivot: THREE.Group;
  rightLegPivot: THREE.Group;
  headGroup: THREE.Group;
  labelSprite: THREE.Sprite;
  vel: THREE.Vector3;
  isGrounded: boolean;
  isSliding: boolean;
  slideTimer: number;
  stumbleTimer: number;
  baseSpeed: number;
  currentSpeed: number;
  jumpCoolDown: number;
  preferredLaneX: number;
  userData: {
    name: string;
    number: string;
    isAI: boolean;
    hasTag: boolean;
    colorHex: number;
  };
}

let sharedContactShadowTex: THREE.CanvasTexture | null = null;

export interface CreateAthleteOptions {
  colorHex: string;
  number: string;
  name: string;
  isAI: boolean;
  maxAnisotropy: number;
}

/**
 * Builds a composite 10-part stylized athletic runner grounded at y = 0 (bottom-center pivot).
 */
export function createAthlete({
  colorHex,
  number,
  name,
  isAI,
  maxAnisotropy,
}: CreateAthleteOptions): AthleteRig {
  const root = new THREE.Group() as AthleteRig;
  const numericColor = parseInt(colorHex.replace('#', ''), 16);

  root.userData = {
    name,
    number,
    isAI,
    hasTag: true,
    colorHex: numericColor,
  };
  root.vel = new THREE.Vector3();
  root.isGrounded = true;
  root.isSliding = false;
  root.slideTimer = 0;
  root.stumbleTimer = 0;
  root.baseSpeed = 10.5;
  root.currentSpeed = 10.5;
  root.jumpCoolDown = 0;
  root.preferredLaneX = 0;

  // Calibrated PBR materials with >= 0.25 roughness contrast between matte fabric, glossy cap, and rubber soles
  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xffdbac,
    roughness: 0.72,
    metalness: 0.02,
  });
  const jerseyMat = new THREE.MeshStandardMaterial({
    color: numericColor,
    roughness: 0.78,
    metalness: 0.04,
  });
  const chestTex = createChestNumberTexture(colorHex, number, maxAnisotropy);
  const chestFrontMat = new THREE.MeshStandardMaterial({
    map: chestTex,
    roughness: 0.76,
    metalness: 0.04,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.85,
    metalness: 0.05,
  });
  const shoeMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.35,
    metalness: 0.08,
  });
  const capMat = new THREE.MeshStandardMaterial({
    color: isAI ? 0x0f172a : numericColor,
    roughness: 0.42,
    metalness: 0.12,
  });
  const visorMat = new THREE.MeshStandardMaterial({
    color: 0x111827,
    roughness: 0.28,
    metalness: 0.15,
  });

  // 1. Grounded contact shadow disc
  if (!sharedContactShadowTex) {
    sharedContactShadowTex = createContactShadowTexture();
  }
  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(1.3, 1.3),
    new THREE.MeshBasicMaterial({
      map: sharedContactShadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.75,
    })
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.02;
  root.add(shadowPlane);

  // 2. Torso group (athletic jersey + collar + detachable Velcro name-tag)
  const torso = new THREE.Group();
  torso.position.y = 1.08;
  root.add(torso);
  root.torso = torso;

  const torsoBody = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.82, 0.44), [
    jerseyMat,
    jerseyMat,
    jerseyMat,
    jerseyMat,
    jerseyMat,
    chestFrontMat, // -Z faces forward along track direction (-Z)
  ]);
  torsoBody.castShadow = true;
  torsoBody.receiveShadow = true;
  torso.add(torsoBody);

  // Collar trim
  const collar = new THREE.Mesh(
    new THREE.TorusGeometry(0.18, 0.055, 8, 16),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6, metalness: 0.05 })
  );
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 0.41;
  torso.add(collar);

  // 3. Detachable Velcro Name-Tag on the back (+Z side, visible behind runner)
  const tagTex = createVelcroTagTexture(name, maxAnisotropy);
  const tagMat = new THREE.MeshStandardMaterial({
    map: tagTex,
    roughness: 0.55,
    metalness: 0.05,
  });
  const tagMesh = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.27, 0.05), tagMat);
  tagMesh.position.set(0, 0.05, 0.245);
  tagMesh.castShadow = true;
  torso.add(tagMesh);
  root.nameTag = tagMesh;

  // 4. Head + athletic cap & brim + eyes
  const headGroup = new THREE.Group();
  headGroup.position.y = 1.74;
  root.add(headGroup);
  root.headGroup = headGroup;

  const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.27, 18, 18), skinMat);
  headMesh.castShadow = true;
  headGroup.add(headMesh);

  // Eyes facing -Z (forward along track)
  const eyeGeo = new THREE.SphereGeometry(0.036, 8, 8);
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.2 });
  const leftEye = new THREE.Mesh(eyeGeo, eyeMat);
  leftEye.position.set(-0.09, 0.03, -0.24);
  const rightEye = new THREE.Mesh(eyeGeo, eyeMat);
  rightEye.position.set(0.09, 0.03, -0.24);
  headGroup.add(leftEye, rightEye);

  // Athletic cap crown + brim
  const capCrown = new THREE.Mesh(
    new THREE.SphereGeometry(0.285, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.52),
    capMat
  );
  capCrown.position.y = 0.03;
  capCrown.castShadow = true;
  headGroup.add(capCrown);

  const capBrim = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.04, 0.22), visorMat);
  capBrim.position.set(0, 0.07, -0.24);
  headGroup.add(capBrim);

  // 5. Articulated Arms (pivoted at shoulder y = 1.42)
  const buildArm = (xOffset: number): THREE.Group => {
    const pivot = new THREE.Group();
    pivot.position.set(xOffset, 1.42, 0);

    const sleeve = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.28, 0.2), jerseyMat);
    sleeve.position.y = -0.14;
    sleeve.castShadow = true;

    const forearm = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.34, 0.16), skinMat);
    forearm.position.y = -0.43;
    forearm.castShadow = true;

    const wristband = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.08, 0.18),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.5 })
    );
    wristband.position.y = -0.5;

    pivot.add(sleeve, forearm, wristband);
    return pivot;
  };

  root.leftArmPivot = buildArm(-0.48);
  root.rightArmPivot = buildArm(0.48);
  root.add(root.leftArmPivot, root.rightArmPivot);

  // 6. Articulated Legs (pivoted at hip y = 0.68, soles sit flush at y = 0)
  const buildLeg = (xOffset: number): THREE.Group => {
    const pivot = new THREE.Group();
    pivot.position.set(xOffset, 0.68, 0);

    const legUpper = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.52, 0.24), pantsMat);
    legUpper.position.y = -0.26;
    legUpper.castShadow = true;

    const sneaker = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.16, 0.36), shoeMat);
    sneaker.position.set(0, -0.6, -0.05);
    sneaker.castShadow = true;

    pivot.add(legUpper, sneaker);
    return pivot;
  };

  root.leftLegPivot = buildLeg(-0.19);
  root.rightLegPivot = buildLeg(0.19);
  root.add(root.leftLegPivot, root.rightLegPivot);

  // 7. Overhead Name Billboard
  const labelTex = createNameBillboardTexture(name, maxAnisotropy);
  const spriteMat = new THREE.SpriteMaterial({ map: labelTex, transparent: true });
  const sprite = new THREE.Sprite(spriteMat);
  sprite.position.y = 2.42;
  sprite.scale.set(1.85, 0.46, 1);
  root.add(sprite);
  root.labelSprite = sprite;

  return root;
}
