import * as THREE from 'three';

function finalizeColorTexture(
  canvas: HTMLCanvasElement,
  maxAnisotropy: number,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(maxAnisotropy, 8);
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  tex.needsUpdate = true;
  return tex;
}

export function createNameBillboardTexture(name: string, maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 320;
  canvas.height = 80;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 320, 80);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.roundRect(10, 12, 300, 56, 16);
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#0f172a';
    ctx.stroke();

    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 26px "Fredoka", "Black Han Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(name, 160, 41, 272);
  }
  return finalizeColorTexture(canvas, maxAnisotropy);
}

export function createVelcroTagTexture(name: string, maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, 256, 128);
    ctx.lineWidth = 10;
    ctx.strokeStyle = '#0f172a';
    ctx.strokeRect(5, 5, 246, 118);
    ctx.fillStyle = '#111827';
    ctx.font = '900 34px "Black Han Sans", "Fredoka", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(name.slice(0, 10), 128, 66, 224);
  }
  return finalizeColorTexture(canvas, maxAnisotropy);
}

export function createChestNumberTexture(
  jerseyColorHex: string,
  numberText: string,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = jerseyColorHex;
    ctx.fillRect(0, 0, 128, 128);

    // Subtle athletic stripe
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(0, 14, 128, 10);

    // Number badge
    ctx.fillStyle = '#fef08a';
    ctx.font = '900 44px "Bungee", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#0f172a';
    ctx.strokeText(`#${numberText}`, 64, 72);
    ctx.fillText(`#${numberText}`, 64, 72);
  }
  return finalizeColorTexture(canvas, maxAnisotropy);
}

export function createArchSignTexture(
  text: string,
  isFinish: boolean,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = isFinish ? '#0f172a' : '#ffffff';
    ctx.fillRect(0, 0, 512, 128);

    if (isFinish) {
      // Checkered side accents
      const sq = 16;
      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 3; c++) {
          ctx.fillStyle = (r + c) % 2 === 0 ? '#ffffff' : '#0f172a';
          ctx.fillRect(c * sq, r * sq, sq, sq);
          ctx.fillRect(512 - (c + 1) * sq, r * sq, sq, sq);
        }
      }
    }

    ctx.lineWidth = 8;
    ctx.strokeStyle = isFinish ? '#facc15' : '#0f172a';
    ctx.strokeRect(4, 4, 504, 120);

    ctx.fillStyle = isFinish ? '#facc15' : '#ef4444';
    ctx.font = '900 36px "Bungee", "Fredoka", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 256, 66, 420);
  }
  return finalizeColorTexture(canvas, maxAnisotropy);
}

export function createTrackSurfaceTexture(
  baseColor: string,
  stripeColor: string,
  chevronColor: string,
  maxAnisotropy: number,
  repeatY = 8
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = baseColor;
    ctx.fillRect(0, 0, 256, 256);

    // Side lane borders
    ctx.fillStyle = stripeColor;
    ctx.fillRect(8, 0, 12, 256);
    ctx.fillRect(236, 0, 12, 256);

    // Dashed lane dividers
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.fillRect(84, 24, 6, 80);
    ctx.fillRect(84, 152, 6, 80);
    ctx.fillRect(166, 24, 6, 80);
    ctx.fillRect(166, 152, 6, 80);

    // Forward chevron arrow
    ctx.strokeStyle = chevronColor;
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(96, 150);
    ctx.lineTo(128, 112);
    ctx.lineTo(160, 150);
    ctx.stroke();
  }
  return finalizeColorTexture(canvas, maxAnisotropy, 1, repeatY);
}

export function createMudSurfaceTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#854d0e';
    ctx.fillRect(0, 0, 256, 256);

    const splotches = [
      [42, 48, 36, '#713f12'],
      [175, 82, 42, '#78350f'],
      [115, 195, 48, '#713f12'],
      [215, 210, 30, '#a16207'],
      [60, 140, 26, '#a16207'],
    ] as const;

    for (const [x, y, r, col] of splotches) {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  return finalizeColorTexture(canvas, maxAnisotropy, 2, 4);
}

export function createWaterSurfaceTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#0284c7';
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.45)';
    ctx.lineWidth = 4;
    for (let y = 20; y < 256; y += 44) {
      ctx.beginPath();
      for (let x = 0; x <= 256; x += 16) {
        const wy = y + Math.sin((x / 256) * Math.PI * 4) * 7;
        if (x === 0) ctx.moveTo(x, wy);
        else ctx.lineTo(x, wy);
      }
      ctx.stroke();
    }
  }
  return finalizeColorTexture(canvas, maxAnisotropy, 2, 6);
}

export function createRCoinTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#facc15';
    ctx.fillRect(0, 0, 128, 128);
    ctx.strokeStyle = '#ca8a04';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(64, 64, 52, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#78350f';
    ctx.font = '900 66px "Bungee", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('R', 64, 68);
  }
  return finalizeColorTexture(canvas, maxAnisotropy);
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 60);
    grad.addColorStop(0, 'rgba(15, 23, 42, 0.52)');
    grad.addColorStop(0.6, 'rgba(15, 23, 42, 0.22)');
    grad.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
