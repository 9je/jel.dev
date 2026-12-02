import * as THREE from 'three';
import type { Stage, StageContext, StageDef } from './types';
import { surface, prepareAO, disposeObject } from '../materials';
import { grounded, merged, place } from '../merge';
import { LABS } from '../labs/materials';
import { batten } from '../labs/fixtures';
import { buildDoor } from '../door';
import { doorOpenAmount } from '../path';
import type { Placement, PointPlacement, RectPlacement } from '../rig';
import { STAGE_META } from './registry';

// The booth is the room the walk opens in. The camera stands at z 26 on the path and looks at the
// shutter at z 22, so only the front half of the room is ever in frame and everything that has to
// read sits inside a 3 m cone in front of the door.
const W = 8, D = 8, H = 4.4, Z0 = 22, Z1 = 30;
const DOOR_W = 6, DOOR_H = 3.6;
/** The desk as it stands: its top's height, measured off the model, and the top's extent in world
 *  x and z. The model's top runs -1 to 1 along its own x and -0.469 to 0.448 along its z, which the
 *  quarter turn lays along world z and x. */
export const DESK = { position: [1.55, 0, 23.9] as const, top: 0.7875, x: [1.55 - 0.448, 1.55 + 0.469] as const, z: [23.9 - 1, 23.9 + 1] as const };
/** The desk lamp: Poly Haven's arm lamp, which is a clamp lamp with no base. Its clamp's top jaw is
 *  the model's origin, and stood on the desk with nothing under it the arm grew out of the wood. It
 *  stands on a flat weighted disc of the kind such lamps are sold with, painted to match: the jaw
 *  sits on the disc and the clamp below it runs down through the disc into the solid desktop, out of
 *  sight from anywhere the camera goes. It stands back in the far corner, out of the working area,
 *  with its shade reaching over to light the clipboard in front of the seat. */
const LAMP_AT: [number, number] = [1.88, 23.05];
/** Where somebody on the stool works: the clipboard, in front of the seat. */
const WORK: [number, number] = [1.35, 23.6];
const BASE = { radius: 0.1, height: 0.025 };
// The shade reaches along the model's -z. Turned so that points from the corner to the work.
const LAMP_TURN = Math.atan2(-(WORK[0] - LAMP_AT[0]), -(WORK[1] - LAMP_AT[1]));
/** A point in the lamp's own frame, at desk level, in world x and z. */
const fromLamp = (x: number, z: number): [number, number] => [
  LAMP_AT[0] + x * Math.cos(LAMP_TURN) + z * Math.sin(LAMP_TURN),
  LAMP_AT[1] - x * Math.sin(LAMP_TURN) + z * Math.cos(LAMP_TURN),
];
const LIGHT = fromLamp(-0.123, -0.443);
export const LAMP_STAND = {
  model: 'desk_lamp', base: BASE, work: WORK,
  basePosition: [LAMP_AT[0], DESK.top, LAMP_AT[1]] as [number, number, number],
  position: [LAMP_AT[0], DESK.top + BASE.height, LAMP_AT[1]] as [number, number, number],
  rotationY: LAMP_TURN,
  /** The warm pool's light, where it sat under the shade when the lamp stood mid desk: the same
   *  point in the lamp's own frame, so it moves and turns with it. */
  light: [LIGHT[0], 1.0 + (DESK.top + BASE.height - 0.76), LIGHT[1]] as [number, number, number],
};

/** What else is on the desk, all on the half of it the camera sees: the booth's sign-in clipboard
 *  in front of the lamp, turned to the seat; a stapler across from it; a mug of coffee on the stool's
 *  side, within reach of whoever sits there. Each faces the seat, a little askew, never the camera.
 *  `reach` is half the prop's footprint diagonal. */
export const DESK_PROPS = [
  { model: 'clipboard', at: [1.32, 23.66] as [number, number], ry: -Math.PI / 2 + 0.18, reach: 0.21 },
  { model: 'stapler', at: [1.82, 23.5] as [number, number], ry: 0.45, reach: 0.11 },
  { model: 'mug', at: [1.24, 23.22] as [number, number], ry: 2.2, reach: 0.07 },
];

/** A plain glazed mug. Poly Haven has none, so it is turned here: a lathe of the wall with a lip
 *  and a foot ring, a handle off one side, and coffee standing a centimetre below the rim. */
export const MUG = { height: 0.096, radius: 0.042, wall: 0.004 };
export function mug(): THREE.Group {
  const g = new THREE.Group(); g.name = 'mug';
  const { height: h, radius: r, wall: w } = MUG;
  // Slate glaze: a white mug vanished into the white desktop.
  const glaze = new THREE.MeshStandardMaterial({ color: 0x2f4152, roughness: 0.36, metalness: 0 });
  // Outside up from the foot ring, over the rounded lip, and back down the inside to the floor.
  const profile = [
    [0, 0.003], [r - 0.006, 0.003], [r - 0.004, 0], [r - 0.001, 0.002], [r, 0.012], [r, h - 0.003], [r - 0.001, h],
    [r - w + 0.001, h], [r - w, h - 0.003], [r - w, 0.01], [r - w - 0.004, 0.007], [0, 0.007],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  const body = new THREE.Mesh(new THREE.LatheGeometry(profile, 40), glaze); body.name = 'body'; g.add(body);
  const coffee = new THREE.Mesh(new THREE.CircleGeometry(r - w, 32), new THREE.MeshStandardMaterial({ color: 0x1a0c05, roughness: 0.45, metalness: 0, envMapIntensity: 0.3 }));
  coffee.rotation.x = -Math.PI / 2; coffee.position.y = h - 0.012; coffee.name = 'coffee'; g.add(coffee);
  // A D handle: most of a flattened ring standing off the side, its ends buried in the wall.
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.0055, 10, 24, Math.PI * 1.15), glaze);
  handle.rotation.z = -Math.PI * 0.575; handle.scale.set(0.9, 1.15, 1); handle.position.set(r - 0.004, h * 0.52, 0); handle.name = 'handle'; g.add(handle);
  g.traverse((o) => { if (o instanceof THREE.Mesh) { o.castShadow = true; o.receiveShadow = true; } });
  return g;
}

/** The sign-in sheet on the clipboard: a printed form, a ruled table under a header with the JEL
 *  mark, and the first rows filled in. Ink, not letters: at the size it is seen a hand would be
 *  unreadable text, so the entries are strokes and the one mark is a logo. */
function signInSheet(): THREE.Mesh {
  const W = 400, H = 560, c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d')!;
  g.fillStyle = '#f2efe6'; g.fillRect(0, 0, W, H);
  // The JEL mark: a hexagon in the sign's cyan, and the header band beside it.
  g.strokeStyle = '#2b8fa8'; g.lineWidth = 5; g.beginPath();
  for (let i = 0; i < 6; i++) { const a = Math.PI / 6 + (i * Math.PI) / 3; g.lineTo(46 + 22 * Math.cos(a), 52 + 22 * Math.sin(a)); }
  g.closePath(); g.stroke();
  g.fillStyle = '#3a4650'; g.fillRect(86, 40, 220, 10); g.fillRect(86, 58, 140, 7);
  // The table: a heavy rule under the column heads, then light rules, three columns.
  const top = 110, row = 26, rows = 16, cols = [24, 150, 300, 376];
  g.fillStyle = '#3a4650'; for (const [x0, x1] of [[34, 110], [160, 240], [310, 352]]) g.fillRect(x0, top - 16, x1 - x0, 6);
  g.strokeStyle = '#2a333b'; g.lineWidth = 5; g.beginPath(); g.moveTo(cols[0]!, top); g.lineTo(cols[3]!, top); g.stroke();
  g.strokeStyle = '#6c7780'; g.lineWidth = 3;
  for (let r = 1; r <= rows; r++) { g.beginPath(); g.moveTo(cols[0]!, top + r * row); g.lineTo(cols[3]!, top + r * row); g.stroke(); }
  for (const x of cols) { g.beginPath(); g.moveTo(x, top); g.lineTo(x, top + rows * row); g.stroke(); }
  // Five visitors in blue ballpoint: a name, a time, a signature.
  let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  g.strokeStyle = '#1a3a9a'; g.lineWidth = 3.4; g.lineCap = 'round';
  const scrawl = (x0: number, x1: number, y: number, amp: number) => {
    g.beginPath(); g.moveTo(x0, y);
    for (let x = x0; x < x1; x += 4) g.lineTo(x, y - amp * Math.abs(Math.sin(x * 0.45 + rnd() * 2)) + rnd() * 2);
    g.stroke();
  };
  for (let r = 0; r < 5; r++) {
    const y = top + (r + 1) * row - 7;
    scrawl(34, 34 + 70 + rnd() * 40, y, 9);
    scrawl(162, 162 + 40 + rnd() * 20, y, 7);
    scrawl(312, 312 + 30 + rnd() * 25, y, 11);
  }
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.28), new THREE.MeshStandardMaterial({ map, roughness: 0.9, metalness: 0, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }));
  sheet.rotation.x = -Math.PI / 2; sheet.name = 'sign-in-sheet'; sheet.receiveShadow = true;
  return sheet;
}

export function boothLights(lamp: PointPlacement, glow: RectPlacement): Placement[] {
  return [
    // Cool ceiling strip washing down the shutter, warm pool at the desk.
    { kind: 'spot', position: [0, H - 0.3, 25.4], target: [0, 0.1, 23.3], color: 0x8fd0e0, intensity: 16, distance: 12, angle: Math.PI / 4.2, penumbra: 0.9, decay: 1.7, shadow: true },
    glow,
    { kind: 'point', position: LAMP_STAND.light, color: 0xffc98a, intensity: 2.6, distance: 3.2, decay: 2 },
    lamp,
  ];
}

export function build({ scene, store, anchors, tier, typeface }: StageContext): Stage {
  const root = new THREE.Group(); root.name = 'booth'; scene.add(root);
  const plate = store.texture('metal_plate'), rubber = store.texture('rubber_floor');
  const zc = (Z0 + Z1) / 2;
  const shell = (m: THREE.Mesh) => { prepareAO(m.geometry); m.receiveShadow = true; root.add(m); return m; };

  const floor = shell(new THREE.Mesh(new THREE.PlaneGeometry(W, D), surface(rubber, W, D, 1)));
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, zc);
  const ceil = shell(new THREE.Mesh(new THREE.PlaneGeometry(W, D), surface(plate, W, D, 2)));
  ceil.rotation.x = Math.PI / 2; ceil.position.set(0, H, zc);
  const wallMat = surface(plate, D, H, 2);
  for (const x of [-W / 2, W / 2]) { const w = shell(new THREE.Mesh(new THREE.PlaneGeometry(D, H), wallMat)); w.rotation.y = x < 0 ? Math.PI / 2 : -Math.PI / 2; w.position.set(x, H / 2, zc); }
  const back = shell(new THREE.Mesh(new THREE.PlaneGeometry(W, H), surface(plate, W, H, 2))); back.rotation.y = Math.PI; back.position.set(0, H / 2, Z1);
  // Front wall around the door opening: a jamb each side and a header above it.
  const frontMat = surface(plate, W, H, 2);
  const jamb = (W - DOOR_W) / 2;
  for (const x of [-(DOOR_W + jamb) / 2, (DOOR_W + jamb) / 2]) { const m = shell(new THREE.Mesh(new THREE.PlaneGeometry(jamb, H), frontMat)); m.position.set(x, H / 2, Z0 + 0.01); }
  const header = shell(new THREE.Mesh(new THREE.PlaneGeometry(DOOR_W, H - DOOR_H), frontMat)); header.position.set(0, DOOR_H + (H - DOOR_H) / 2, Z0 + 0.01);

  const door = buildDoor(store, { width: DOOR_W, height: DOOR_H, position: [0, 0, Z0], typeface }); root.add(door.root);

  // Props sit in the right third of frame, clear of the copy that overlays the left half.
  const desk = store.model('desk'); desk.position.set(...DESK.position); desk.rotation.y = -Math.PI / 2; root.add(desk);
  const stool = store.model('stool'); stool.position.set(0.62, 0, 23.7); root.add(stool);
  const lamp = store.model(LAMP_STAND.model); lamp.position.set(...LAMP_STAND.position); lamp.rotation.y = LAMP_STAND.rotationY; root.add(lamp);
  // The lamp is a warm prop beside the light, not a second light. Left on the shared PBR setup its
  // chrome arm mirrored the warm point back at the camera and the whole armature read as lit from
  // inside. Dulling the reflection and holding the roughness up puts the glow back in the shade.
  lamp.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
      if (m instanceof THREE.MeshStandardMaterial) { m.envMapIntensity = 0.25; m.roughness = Math.max(m.roughness, 0.5); m.metalness = Math.min(m.metalness, 0.4); }
    }
  });
  // Its base: a flat disc with a rounded edge and a faint crown, the paint of the arm.
  const paint = new THREE.MeshStandardMaterial({ color: 0xc75a26, roughness: 0.55, metalness: 0.2 });
  const br = BASE.radius, bh = BASE.height;
  const profile = [
    [0, 0], [br - 0.004, 0], [br, 0.004], [br, bh * 0.55], [br - 0.006, bh * 0.9], [br - 0.016, bh], [0.03, bh + 0.002], [0, bh + 0.002],
  ].map(([r, y]) => new THREE.Vector2(r, y));
  const base = new THREE.Mesh(new THREE.LatheGeometry(profile, 48), paint);
  base.position.set(...LAMP_STAND.basePosition); base.castShadow = true; base.receiveShadow = true; base.name = 'lamp-base'; root.add(base);
  for (const p of DESK_PROPS) {
    const prop = p.model === 'mug' ? mug() : grounded(store.model(p.model));
    // The clipboard's board is 5.5 mm up once grounded and its clip is at the model's -z end: the
    // sheet lies just on the board, under the clip's plate, pulled forward in depth so it never
    // fights the board.
    if (p.model === 'clipboard') {
      const sheet = signInSheet(); sheet.position.set(0, 0.0057, -0.0005); prop.add(sheet);
    }
    root.add(place(prop, p.at[0], DESK.top, p.at[1], p.ry));
  }
  // Bolted to the side wall behind the camera's shoulder. On the front wall it stood in the door's
  // own frame, clipping the jamb post and the hazard rail with it.
  const box = store.model('utility_box'); box.position.set(W / 2 - 0.06, 1.75, 24.6); box.rotation.y = -Math.PI / 2; root.add(box);
  // Painted hexes on the floor between the door and the desk, the one piece of colour down there.
  // Spaced so no two overlap: coplanar at the same height, an overlap is a z fight, not a patch.
  const hexes = ([[-1.8, 23], [-0.3, 24.05], [-1.9, 25.1]] as [number, number][])
    .map(([x, z]) => new THREE.CylinderGeometry(0.9, 0.9, 0.01, 6).translate(x, 0.008, z));
  root.add(merged(hexes, new THREE.MeshStandardMaterial({ color: LABS.dado, roughness: 0.9, transparent: true, opacity: 0.5 })));
  root.traverse((o) => { if (o instanceof THREE.Mesh) { o.castShadow = tier === 'high'; o.receiveShadow = true; } });

  // Cool ceiling batten washing down the shutter, warm pool at the desk. A real fitting, with a
  // housing and a lens: the opening's phone pose looks up past the sign at it, and a bare emissive
  // box there was a flat white bar across the top of the frame for the first second.
  const strip = batten({ len: 2.4, intensity: 2.2, color: 0xcfe6ee }); strip.position.set(0, H - 0.05, 25.2); root.add(strip);

  anchors.set('booth', new THREE.Vector3(-2.5, 1.6, 23));

  // The ceiling strip burns steady. It used to stutter every ten to seventeen seconds, cutting the
  // wash down the shutter to a fifth two or three times in half a second, and with the shutter being
  // most of the first frame that read as the whole room going black. The sign's own sag is the
  // room's only flicker now (door.ts).
  const placements = boothLights(door.lamp, door.glow);
  let clock = 0;
  return {
    id: 'booth', root, lights: placements,
    update(t, dt) { clock += dt; door.update(doorOpenAmount(t), clock); },
    dispose() { door.dispose(); disposeObject(root); scene.remove(root); },
  };
}

export const BOOTH_DEF: StageDef = { ...STAGE_META.booth, build };
