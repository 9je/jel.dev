import * as THREE from 'three';
import type { Stage, StageContext, StageDef } from './types';
import { surface, prepareAO, disposeObject } from '../materials';
import { merged } from '../merge';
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
const STOOL: [number, number] = [0.62, 23.7];
/** The desk lamp: Poly Haven's pipe lamp, a cast iron base flat at the model's origin and a shade
 *  that opens along the model's +z. The arm lamp before it was a clamp lamp with no base, which
 *  sank into the desk or hung off its corner. It stands at the back of the desk toward the shutter
 *  end, its shade turned to the stool where somebody would sit to work, not to the camera. */
const LAMP_AT: [number, number] = [1.8, 23.3];
const LAMP_TURN = Math.atan2(STOOL[0] - LAMP_AT[0], STOOL[1] - LAMP_AT[1]), LAMP_SCALE = 1.35;
/** A point in the lamp's own frame, in world space. */
const fromLamp = (x: number, y: number, z: number): [number, number, number] => [
  LAMP_AT[0] + LAMP_SCALE * (x * Math.cos(LAMP_TURN) + z * Math.sin(LAMP_TURN)),
  DESK.top + LAMP_SCALE * y,
  LAMP_AT[1] + LAMP_SCALE * (-x * Math.sin(LAMP_TURN) + z * Math.cos(LAMP_TURN)),
];
export const LAMP_STAND = {
  model: 'pipe_lamp', seat: STOOL,
  position: [LAMP_AT[0], DESK.top, LAMP_AT[1]] as [number, number, number],
  rotationY: LAMP_TURN,
  /** 0.364 m as modelled read as a toy beside the desk. Scaled it stands about half a metre. */
  scale: LAMP_SCALE,
  /** The base's radius as it stands: 0.0915 in the model. */
  baseRadius: 0.0915 * LAMP_SCALE,
  /** The warm pool's light: out in front of the shade's mouth and low over the desk, where the pool
   *  lands. At the bulb it sat inside the lamp and lit the whole fitting from within. */
  light: fromLamp(0, 0.12, 0.35),
};

/** The room's placements. Pure, and exported, so the lighting can be checked against the rig's room
 *  budget without standing a scene up. The door's standby lamp and the neon sign's wash are the
 *  door's own placements, passed in rather than declared here, because the lamp's colour follows
 *  the shutter and the wash follows the tube's flicker. */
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
  const lamp = store.model(LAMP_STAND.model); lamp.position.set(...LAMP_STAND.position); lamp.rotation.y = LAMP_STAND.rotationY; lamp.scale.setScalar(LAMP_STAND.scale); root.add(lamp);
  // The filament glows: the warm point under the shade lights the desk, and the bulb is what it is
  // seen to come from.
  lamp.traverse((o) => {
    if (o instanceof THREE.Mesh && o.name.endsWith('_bulb') && o.material instanceof THREE.MeshStandardMaterial) {
      o.material = o.material.clone(); o.material.emissive.set(0xffb060); o.material.emissiveIntensity = 1.2;
    }
  });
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
