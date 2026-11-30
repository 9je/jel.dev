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
  it('stands the clamp lamp on a weighted disc on the desktop, its clamp running down into the desk', async () => {
    const { LAMP_STAND, DESK } = await import('../../src/scenes/walk/stages/booth');
    expect(LAMP_STAND.model).toBe('desk_lamp');
    expect(LAMP_STAND.basePosition[1]).toBeCloseTo(DESK.top, 3);
    // The clamp's top jaw, the model's origin, sits on the disc.
    expect(LAMP_STAND.position[1]).toBeCloseTo(DESK.top + LAMP_STAND.base.height, 3);
    // Its 0.088 of clamp is all inside the disc or below the desktop, where the camera never looks.
    expect(LAMP_STAND.position[1] - 0.088).toBeLessThan(DESK.top);
    // The disc covers the clamp's footprint, 0.052 from its post, and stands clear of every edge.
    expect(LAMP_STAND.base.radius).toBeGreaterThan(Math.hypot(0.027, 0.044) + 0.03);
    const [x, , z] = LAMP_STAND.basePosition, r = LAMP_STAND.base.radius;
    expect(x - r).toBeGreaterThan(DESK.x[0]); expect(x + r).toBeLessThan(DESK.x[1]);
    expect(z - r).toBeGreaterThan(DESK.z[0]); expect(z + r).toBeLessThan(DESK.z[1]);
  });
});
