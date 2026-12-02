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
  it('dresses the desk with props that stand on it, clear of its edges and of the lamp', async () => {
    const { DESK_PROPS, LAMP_STAND, DESK } = await import('../../src/scenes/walk/stages/booth');
    expect(DESK_PROPS.map((p) => p.model).sort()).toEqual(['clipboard', 'mug', 'stapler']);
    for (const p of DESK_PROPS) {
      const [x, z] = p.at;
      // Clear of the desk's edges by the prop's own reach.
      expect(x - p.reach).toBeGreaterThan(DESK.x[0]); expect(x + p.reach).toBeLessThan(DESK.x[1]);
      expect(z - p.reach).toBeGreaterThan(DESK.z[0]); expect(z + p.reach).toBeLessThan(DESK.z[1]);
      // Clear of the lamp's base and of each other.
      expect(Math.hypot(x - LAMP_STAND.basePosition[0], z - LAMP_STAND.basePosition[2])).toBeGreaterThan(p.reach + LAMP_STAND.base.radius);
      for (const q of DESK_PROPS) if (q !== p) expect(Math.hypot(x - q.at[0], z - q.at[1])).toBeGreaterThan(p.reach + q.reach);
    }
  });
  it('models the mug as a mug: a hollow body with coffee below the rim, and a handle', async () => {
    const THREE = await import('three');
    const { mug, MUG } = await import('../../src/scenes/walk/stages/booth');
    const m = mug(); m.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(m);
    // An ordinary mug: about 9.5 cm tall and 8.5 across, standing on the desk.
    expect(box.min.y).toBeCloseTo(0, 3); expect(box.max.y).toBeCloseTo(MUG.height, 2);
    expect(MUG.height).toBeGreaterThan(0.085); expect(MUG.height).toBeLessThan(0.11);
    const coffee = m.getObjectByName('coffee')!, handle = m.getObjectByName('handle')!;
    expect(coffee.position.y).toBeLessThan(MUG.height - 0.005); expect(coffee.position.y).toBeGreaterThan(MUG.height * 0.6);
    // The handle stands off the side of the body, not inside it.
    const hb = new THREE.Box3().setFromObject(handle);
    expect(hb.max.x).toBeGreaterThan(MUG.radius + 0.015);
  });
  it('clips a sign-in sheet to the clipboard, lying on the board with its top under the clip', async () => {
    const THREE = await import('three');
    const { FontLoader } = await import('three/addons/loaders/FontLoader.js');
    const { BOOTH_DEF, DESK, DESK_PROPS } = await import('../../src/scenes/walk/stages/booth');
    const typeface = new FontLoader().parse(JSON.parse(readFileSync('public/fonts/michroma.typeface.json', 'utf8')));
    const store = { texture: () => ({ map: new THREE.Texture(), normalMap: new THREE.Texture(), arm: new THREE.Texture(), repeat: [1, 1] }), model: () => new THREE.Group() } as unknown as import('../../src/scenes/walk/assets').AssetStore;
    const stage = await BOOTH_DEF.build({ scene: new THREE.Scene(), store, anchors: new Map(), tier: 'high', typeface } as never);
    stage.root.updateMatrixWorld(true);
    const sheet = stage.root.getObjectByName('sign-in-sheet') as import('three').Mesh;
    expect(sheet).toBeDefined();
    const box = new THREE.Box3().setFromObject(sheet), clip = DESK_PROPS.find((p) => p.model === 'clipboard')!;
    // On the board, a few millimetres above the desk, flat.
    expect(box.min.y).toBeGreaterThan(DESK.top + 0.004); expect(box.max.y - box.min.y).toBeLessThan(0.001);
    // Inside the board's footprint around the clipboard's spot.
    const c = box.getCenter(new THREE.Vector3());
    expect(Math.hypot(c.x - clip.at[0], c.z - clip.at[1])).toBeLessThan(0.03);
    stage.dispose();
  });
  it('keeps the lamp back in the far corner, out of the work, with its shade reaching over it', async () => {
    const { LAMP_STAND } = await import('../../src/scenes/walk/stages/booth');
    const stool = [0.62, 23.7], [x, , z] = LAMP_STAND.basePosition, [wx, wz] = LAMP_STAND.work;
    expect(Math.hypot(x - stool[0]!, z - stool[1]!)).toBeGreaterThan(Math.hypot(wx - stool[0]!, wz - stool[1]!) + 0.5);
    // The shade reaches along the model's -z: turned, that points at the work.
    const reach = [-Math.sin(LAMP_STAND.rotationY), -Math.cos(LAMP_STAND.rotationY)], to = [wx - x, wz - z], n = Math.hypot(to[0]!, to[1]!);
    expect((reach[0]! * to[0]! + reach[1]! * to[1]!) / n).toBeGreaterThan(0.99);
    // Its warm light lands between the lamp and the work, not behind the lamp.
    const [lx, , lz] = LAMP_STAND.light;
    expect(Math.hypot(lx - wx, lz - wz)).toBeLessThan(n);
  });
});
