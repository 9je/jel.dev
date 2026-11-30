import { describe, it, expect, beforeAll } from 'vitest';
import { readFileSync } from 'node:fs';

// The door draws its hazard rail to a canvas and vitest has no DOM: a stub that accepts the 2d calls.
beforeAll(() => {
  const context = () => new Proxy({} as Record<string | symbol, unknown>, {
    get: (t, k) => (k in t ? t[k] : () => ({ width: 100, addColorStop() {} })),
    set: (t, k, v) => { t[k] = v; return true; },
  });
  (globalThis as unknown as { document: unknown }).document = { createElement: () => ({ width: 0, height: 0, getContext: () => context() }) };
});

describe('booth lighting', () => {
  it('never cuts the ceiling wash, so the shutter is never dropped to black', async () => {
    const THREE = await import('three');
    const { FontLoader } = await import('three/addons/loaders/FontLoader.js');
    const { BOOTH_DEF } = await import('../../src/scenes/walk/stages/booth');
    const typeface = new FontLoader().parse(JSON.parse(readFileSync('public/fonts/michroma.typeface.json', 'utf8')));
    const store = {
      texture: () => ({ map: new THREE.Texture(), normalMap: new THREE.Texture(), arm: new THREE.Texture(), repeat: [1, 1] }),
      model: () => new THREE.Group(),
    } as unknown as import('../../src/scenes/walk/assets').AssetStore;
    const stage = await BOOTH_DEF.build({ scene: new THREE.Scene(), store, anchors: new Map(), tier: 'high', typeface } as never);
    const wash = stage.lights![0]!; const full = wash.intensity;
    // Two minutes at 60 fps covers several of the old stutters, which came every 10 to 17 seconds.
    for (let i = 0; i < 7200; i++) { stage.update(0, 1 / 60); expect(wash.intensity).toBe(full); }
    stage.dispose();
  });
});

describe('booth props', () => {
  it('stands the desk lamp on its own base on the desktop, turned to the seat and not to the camera', async () => {
    const { LAMP_STAND, DESK } = await import('../../src/scenes/walk/stages/booth');
    // The pipe lamp's base is flat at the model's origin. The clamp lamp it replaced had no base:
    // stood in the desk its clamp sank into the wood, and clamped to an edge it hung off the corner.
    expect(LAMP_STAND.model).toBe('pipe_lamp');
    expect(LAMP_STAND.position[1]).toBeCloseTo(DESK.top, 3);
    // On the desk, its base clear of every edge.
    const [x, , z] = LAMP_STAND.position, r = LAMP_STAND.baseRadius;
    expect(x - r).toBeGreaterThan(DESK.x[0]); expect(x + r).toBeLessThan(DESK.x[1]);
    expect(z - r).toBeGreaterThan(DESK.z[0]); expect(z + r).toBeLessThan(DESK.z[1]);
    // The warm light sits out in front of the shade, over the desk and not inside the fitting.
    const [lx, ly, lz] = LAMP_STAND.light;
    expect(Math.hypot(lx - x, lz - z)).toBeGreaterThan(0.3);
    expect(ly).toBeGreaterThan(DESK.top); expect(lx).toBeGreaterThan(DESK.x[0]);
    // The shade opens along the model's +z. Turned, it looks at the stool, where somebody would sit
    // to work, and not along the line to the camera (natural, not posed).
    const face = [Math.sin(LAMP_STAND.rotationY), Math.cos(LAMP_STAND.rotationY)];
    const unit = (dx: number, dz: number) => { const l = Math.hypot(dx, dz); return [dx / l, dz / l]; };
    const toSeat = unit(LAMP_STAND.seat[0] - x, LAMP_STAND.seat[1] - z), toCamera = unit(0 - x, 26 - z);
    expect(face[0]! * toSeat[0]! + face[1]! * toSeat[1]!).toBeGreaterThan(0.95);
    expect(face[0]! * toCamera[0]! + face[1]! * toCamera[1]!).toBeLessThan(0.85);
  });
});
