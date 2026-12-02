import * as THREE from 'three';
import { merged } from '../../merge';
import { LABS } from '../../labs/materials';
import { canvas, own, rng } from '../../labs/textures';
import { scannedSet } from '../../labs/furniture';

/**
 * The three products on the dispatch office plinths. Each is built at exhibition scale, four to
 * six times life size, because the plinths are a metre across and the camera holds three metres
 * off: at life size all three were thumbnails, and Jordan could not tell what any of them were.
 *
 * Every builder returns a group with its origin at the plinth top, its face up before any rake,
 * and +z toward the camera. The office rotates the group into the room. Nothing in here touches
 * the asset store, so the shapes can be measured in a unit test.
 */

const shell = (color: number, roughness = 0.5, metalness = 0.3) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
const acrylic = () => new THREE.MeshPhysicalMaterial({ color: LABS.glassTint, transparent: true, opacity: 0.26, roughness: 0.08, metalness: 0 });

/** How far a raked product face leans toward the camera, from vertical. Steep, because the camera
 *  stands only a little above the plinths and a shallow rake showed each face edge on. */
const RAKE = 0.95;

/**
 * A clear acrylic display stand for a product that leans back at RAKE. `tilt` is the raked group
 * with the product's face on its y 0 plane and its pivot `pivot` above the cap. The rail goes into
 * that group, `back` below the face so it sits flush behind the product, and runs from `from` to
 * where the raked plane meets the cap, so its foot rests on the base plate rather than floating.
 */
function stand(g: THREE.Group, tilt: THREE.Group, pivot: number, opts: { w: number; back: number; from: number }, rake = RAKE): void {
  const foot = (pivot - opts.back * Math.cos(rake)) / Math.sin(rake);
  // The rail stops a centimetre and a half short of the foot, or its lower corner cuts the cap.
  const end = foot - 0.015;
  const rail = new THREE.Mesh(new THREE.BoxGeometry(opts.w, 0.012, end - opts.from), acrylic());
  rail.position.set(0, -opts.back - 0.006, (end + opts.from) / 2); tilt.add(rail);
  const base = new THREE.Mesh(new THREE.BoxGeometry(opts.w + 0.1, 0.012, foot * Math.cos(rake) + 0.16), acrylic());
  base.position.set(0, 0.006, (foot * Math.cos(rake)) / 2 - 0.02); g.add(base);
}

/**
 * conch.gg: a GameCube controller, the Sketchfab model conch.gg itself ships (CoryRichards,
 * CC BY 4.0, credited on the page and in assets/CREDITS.md). `model` is the store's clone. It
 * arrives at the author's scale, so it is fitted to WIDTH across, its face laid on the raked
 * group's y 0 plane, then leaned back toward the camera. A real controller rests on its grip ends
 * and its shoulder humps, both about as deep, so the shell cannot lean on a rail the way the key
 * does: leaned back it stands on its grips with a matte riser under the shoulders, the way a shop
 * props one.
 */
export function controller(model: THREE.Object3D): THREE.Group {
  const WIDTH = 0.66, LEAN = 0.8;
  const g = new THREE.Group();
  model.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(model);
  const s = WIDTH / (box.max.x - box.min.x);
  model.scale.multiplyScalar(s);
  model.position.set(-(box.min.x + box.max.x) / 2 * s, -box.max.y * s, -(box.min.z + box.max.z) / 2 * s);
  const thick = (box.max.y - box.min.y) * s, half = (box.max.z - box.min.z) / 2 * s;
  // The lowest point after the lean is the front bottom corner of the box, so the pivot lifts it
  // to the cap. The real grips sit a touch inside that corner, which is a millimetre or two of air.
  const pivot = thick * Math.cos(LEAN) + half * Math.sin(LEAN) + 0.002;
  const tilt = new THREE.Group(); tilt.rotation.x = LEAN; tilt.position.y = pivot; tilt.add(model); g.add(tilt);
  // The riser is cut to the shell rather than fixed at 0.14: the lean sets where the back underside
  // of the controller ends up, so a block of a fixed height either holds it off the cap or stands
  // clear of it under a bigger lean. This one reaches from the cap to that corner exactly.
  const backY = 2 * half * Math.sin(LEAN) + 0.002;
  const backZ = -thick * Math.sin(LEAN) - half * Math.cos(LEAN);
  const riser = new THREE.Mesh(new THREE.BoxGeometry(0.34, backY, 0.14), shell(0x1b2129, 0.7, 0.2));
  riser.position.set(0, backY / 2, backZ); g.add(riser);
  // The cable, off the top of the shell and away across the cap short of the label plate. It used
  // to run to -0.36, which is where the plate's standoffs stand now the product sits on the
  // plinth's own centre line.
  const top = new THREE.Vector3(0, 0, -half).applyAxisAngle(new THREE.Vector3(1, 0, 0), LEAN).add(new THREE.Vector3(0, pivot, 0));
  const end = new THREE.Vector3(0, 0.012, -0.26);
  const run = end.clone().sub(top), len = run.length();
  const lead = new THREE.CylinderGeometry(0.009, 0.009, len, 8);
  lead.rotateX(Math.atan2(run.z, run.y));
  const cable = new THREE.Mesh(lead, shell(0x9aa4ac, 0.7, 0.1)); cable.position.copy(top.clone().add(end).multiplyScalar(0.5)); g.add(cable);
  const curl = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.009, 6, 18, Math.PI * 1.45).rotateX(Math.PI / 2), shell(0x9aa4ac, 0.7, 0.1));
  curl.position.set(0.06, 0.012, -0.3); g.add(curl);
  return g;
}

/**
 * ezkey.io: a key store, so a key. Brushed steel, a round bow with the product's cyan lit through
 * it, a long shaft and three bits along its top edge, stood on a clear easel and leaned back the
 * way a shop shows one.
 *
 * It is drawn face up on the y 0 plane like the other two, with its bits toward -z, the edge that
 * ends up on top once the group is raked. It used to be drawn standing in the xy plane and then
 * raked as if it lay flat, so the rake laid it on its back instead of standing it up: from the hold
 * the bow was a disc seen edge on and the bits pointed at the lens.
 */
export function key(): THREE.Group {
  const LEAN = 1.15, BOW = 0.135, T = 0.03;
  const g = new THREE.Group();
  // The low edge is the bow's rim toward +z, so the pivot sets that rim on the easel's base plate.
  const pivot = BOW * Math.sin(LEAN) + (T / 2) * Math.cos(LEAN) + 0.014;
  const tilt = new THREE.Group(); tilt.rotation.x = LEAN; tilt.position.y = pivot; g.add(tilt);
  const steel = [
    new THREE.TorusGeometry(0.105, T, 10, 28).rotateX(-Math.PI / 2).translate(-0.22, 0, 0),
    new THREE.BoxGeometry(0.5, T, 0.06).translate(0.11, 0, 0),
    new THREE.BoxGeometry(0.06, T, 0.04).translate(0.38, 0, 0),
    new THREE.BoxGeometry(0.045, T, 0.075).translate(0.13, 0, -0.06),
    new THREE.BoxGeometry(0.045, T, 0.09).translate(0.215, 0, -0.068),
    new THREE.BoxGeometry(0.045, T, 0.065).translate(0.3, 0, -0.055),
  ];
  tilt.add(merged(steel, shell(0xd6dde2, 0.3, 0.8)));
  const inlay = new THREE.Mesh(new THREE.CircleGeometry(0.08, 24).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x06131a, emissive: 0x6ec1d6, emissiveIntensity: 1.8, side: THREE.DoubleSide }));
  inlay.position.set(-0.22, 0, 0); tilt.add(inlay);
  // The easel: a clear back behind the key and a lip under the bow that it rests on.
  stand(g, tilt, pivot, { w: 0.8, back: T / 2 + 0.008, from: -0.19 }, LEAN);
  const lip = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.05, 0.012), acrylic());
  lip.position.set(0, 0.025 - T / 2, BOW + 0.008); tilt.add(lip);
  return g;
}

/**
 * earworm.games: a cassette, five times life size.
 *
 * Two things were wrong with the first build and both came from the same place. It stood on the
 * shared RAKE, 54 degrees up from flat, which is right for a controller resting on its grips and
 * wrong for a flat object whose whole content is on one face: at three metres the face was so
 * foreshortened that the tape read as a wedge, which is Jordan's "idek what that object is". And
 * the label was a separate plate floating a centimetre above the shell, so the one part that did
 * read looked stuck on rather than printed. It stands near upright now, and everything on the face
 * is printed into one texture.
 *
 * That texture carries the shell, the label, the window, the tape packs behind it, the hub teeth,
 * the screw wells and the capstan openings along the bottom edge. Drawing the spools as geometry
 * was the other half of the problem: real cylinders cannot be cropped by the window the way a tape
 * pack is, so they stood proud of it as two grey discs. A cassette's window shows a slice of a pack
 * that is taller than the opening, and a canvas can draw exactly that. Three draw calls.
 */
const CASSETTE_RAKE = 1.32;

export function cassette(): THREE.Group {
  const W = 0.9, D = 0.56, T = 0.09;
  const g = new THREE.Group();
  const pivot = T * Math.cos(CASSETTE_RAKE) + (D / 2) * Math.sin(CASSETTE_RAKE) + 0.002;
  const tilt = new THREE.Group(); tilt.rotation.x = CASSETTE_RAKE; tilt.position.y = pivot; g.add(tilt);

  // The shell: one box, its face carrying the print. The edges are the moulded seam a cassette has
  // all the way round, so the body is a touch proud of the face plate on every side.
  const body = new THREE.Mesh(new THREE.BoxGeometry(W, T, D), shell(0x1b2128, 0.62, 0.12));
  body.position.y = -T / 2; tilt.add(body);

  const map = cassetteFace();
  const face = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.016, D - 0.016).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({
    map, roughness: 0.82, metalness: 0.04, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.16,
  }));
  face.position.y = 0.002; tilt.add(face);

  // The five screws, in relief. The only thing left as geometry: a screw head is 3 mm proud and it
  // is the grazing highlight off those heads that says the shell is plastic rather than printed.
  const screws: THREE.BufferGeometry[] = [];
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 1]] as [number, number][]) {
    screws.push(new THREE.CylinderGeometry(0.015, 0.015, 0.008, 10).translate(sx * 0.4, 0.005, sz * 0.245));
  }
  tilt.add(merged(screws, shell(0x8f979d, 0.45, 0.6)));

  stand(g, tilt, pivot, { w: W + 0.06, back: T + 0.01, from: -D / 2 }, CASSETTE_RAKE);
  return g;
}

/**
 * The whole front of the cassette on one canvas, 1024 by 640 for a face 0.884 by 0.544. The canvas
 * top is the tape's top: the plane is laid flat with `rotateX(-PI/2)`, which sends v 1 to -z, and
 * -z is the high edge once the group is raked back.
 */
function cassetteFace(): THREE.CanvasTexture {
  const W = 1024, H = 640;
  const [c, ctx] = canvas(W, H);
  const round = (x: number, y: number, w: number, h: number, r: number) => {
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  };

  // The shell, lit from the top edge the way a raked object in a lit case is.
  const ground = ctx.createLinearGradient(0, 0, 0, H);
  ground.addColorStop(0, '#2b333c'); ground.addColorStop(0.5, '#222931'); ground.addColorStop(1, '#161b21');
  ctx.fillStyle = ground; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(190,206,220,0.16)'; ctx.fillRect(0, 0, W, 5);
  ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillRect(0, H - 6, W, 6);

  // The label, printed on. Its shadow goes down and right, which is where the shell's own shading
  // puts the light, so the card sits in the tape rather than over it.
  ctx.fillStyle = 'rgba(0,0,0,0.4)'; round(46, 42, 940, 262, 5); ctx.fill();
  ctx.fillStyle = '#e9e4d6'; round(40, 36, 940, 262, 5); ctx.fill();
  ctx.fillStyle = '#8b5fc4'; ctx.fillRect(40, 36, 940, 38);
  ctx.fillStyle = '#1b2530'; ctx.textBaseline = 'middle'; ctx.textAlign = 'center';
  ctx.font = '600 84px Michroma, system-ui, sans-serif';
  ctx.fillText('earworm', W / 2, 146);
  ctx.font = '600 34px Michroma, system-ui, sans-serif'; ctx.fillStyle = '#5b6770';
  ctx.fillText('.GAMES', W / 2, 198);
  ctx.strokeStyle = 'rgba(27,37,48,0.3)'; ctx.lineWidth = 2;
  for (const y of [240, 272]) { ctx.beginPath(); ctx.moveTo(78, y); ctx.lineTo(W - 78, y); ctx.stroke(); }
  ctx.fillStyle = '#1b2530'; ctx.font = '600 24px Michroma, system-ui, sans-serif';
  ctx.textAlign = 'left'; ctx.fillText('SIDE A', 84, 228);
  ctx.textAlign = 'right'; ctx.fillText('0.1 SEC', W - 84, 228);

  // The window, and the tape behind it. The packs are drawn full size and clipped to the opening,
  // which is the whole reason this is a canvas: the left one is wound fuller than the right, and a
  // cassette that has been played is the only kind anybody owns.
  const win = { x: 188, y: 320, w: 648, h: 196, r: 14 };
  ctx.save();
  round(win.x, win.y, win.w, win.h, win.r); ctx.clip();
  ctx.fillStyle = '#0a0e12'; ctx.fillRect(win.x, win.y, win.w, win.h);
  for (const [cx, rad] of [[286, 152], [738, 104]] as [number, number][]) {
    const pack = ctx.createRadialGradient(cx - rad * 0.3, 418 - rad * 0.3, rad * 0.1, cx, 418, rad);
    pack.addColorStop(0, '#4a4036'); pack.addColorStop(0.7, '#2a241d'); pack.addColorStop(1, '#151210');
    ctx.fillStyle = pack; ctx.beginPath(); ctx.arc(cx, 418, rad, 0, Math.PI * 2); ctx.fill();
    // The wind, as rings. A pack of tape is a spiral and at this size the spiral is rings.
    ctx.strokeStyle = 'rgba(180,160,130,0.10)'; ctx.lineWidth = 2;
    for (let t = rad; t > 62; t -= 7) { ctx.beginPath(); ctx.arc(cx, 418, t, 0, Math.PI * 2); ctx.stroke(); }
    // The hub through the middle: a pale ring with six teeth.
    ctx.fillStyle = '#b8c0c6'; ctx.beginPath(); ctx.arc(cx, 418, 58, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#0a0e12'; ctx.beginPath(); ctx.arc(cx, 418, 40, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#8f979d';
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.4;
      ctx.beginPath(); ctx.arc(cx + Math.cos(a) * 49, 418 + Math.sin(a) * 49, 9, 0, Math.PI * 2); ctx.fill();
    }
  }
  // The span of tape between the two packs, and the glass over the lot.
  ctx.fillStyle = '#1d1913'; ctx.fillRect(286, 404, 452, 5);
  const sheen = ctx.createLinearGradient(win.x, win.y, win.x + win.w * 0.7, win.y + win.h);
  sheen.addColorStop(0, 'rgba(226,240,248,0.18)'); sheen.addColorStop(0.45, 'rgba(226,240,248,0.03)'); sheen.addColorStop(1, 'rgba(226,240,248,0)');
  ctx.fillStyle = sheen; ctx.fillRect(win.x, win.y, win.w, win.h);
  ctx.restore();
  // The moulded lip around the opening: light on the top edge, dark on the bottom.
  ctx.strokeStyle = 'rgba(8,11,14,0.9)'; ctx.lineWidth = 6; round(win.x, win.y, win.w, win.h, win.r); ctx.stroke();
  ctx.strokeStyle = 'rgba(190,206,220,0.18)'; ctx.lineWidth = 2; round(win.x - 3, win.y - 3, win.w + 6, win.h + 6, win.r + 3); ctx.stroke();

  // The openings along the bottom edge: two capstan holes with the pressure pad slot between them.
  // This row is the single most recognisable thing about the object and the first build had none
  // of it.
  ctx.fillStyle = '#080b0e';
  round(246, 556, 74, 58, 6); ctx.fill();
  round(704, 556, 74, 58, 6); ctx.fill();
  round(430, 548, 164, 66, 8); ctx.fill();
  ctx.fillStyle = '#3a3128'; ctx.fillRect(448, 566, 128, 30);
  ctx.fillStyle = 'rgba(190,206,220,0.1)'; ctx.fillRect(430, 546, 164, 2);

  // The screw wells the five heads sit in, and the moulded name along the bottom.
  ctx.fillStyle = '#0d1116';
  for (const [x, y] of [[46, 46], [978, 46], [46, 594], [978, 594], [512, 620]] as [number, number][]) {
    ctx.beginPath(); ctx.arc(x, y, 22, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = 'rgba(190,206,220,0.22)'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.font = '600 18px Michroma, system-ui, sans-serif';
  ctx.fillText('EARWORM.GAMES', 96, 588);
  ctx.textAlign = 'right'; ctx.fillText('TYPE I  NORMAL', W - 96, 588);

  const t = own(c); t.anisotropy = 8; return t;
}

/**
 * phob-screen: the display module, about twenty times life size. The real thing is a 1.3 inch panel
 * set in the face of a controller, and at life size, or even on a controller built to this row's
 * scale, it is a lit thumbnail from the hold. So the exhibit is the module itself: the panel on its
 * carrier board, the flex folded under its foot, the header along the top edge. The screen is most
 * of what stands on the cap, and it shows the firmware's own frames.
 *
 * Drawn face up on the y 0 plane with the header toward -z, the high edge once it is raked, and
 * stood as upright as the cassette, for the same reason: everything it has to say is on one face.
 * `screen` is a reel of frames the office steps. Six draw calls.
 */
export function lcdModule(screen: THREE.Texture): THREE.Group {
  const W = 0.62, D = 0.68, T = 0.028, GLASS = 0.5, GZ = 0.055;
  const g = new THREE.Group();
  const pivot = T * Math.cos(CASSETTE_RAKE) + (D / 2) * Math.sin(CASSETTE_RAKE) + 0.002;
  const tilt = new THREE.Group(); tilt.rotation.x = CASSETTE_RAKE; tilt.position.y = pivot; g.add(tilt);

  // The carrier board, in the deep blue solder mask the breakout it is based on wears.
  const board = new THREE.Mesh(new THREE.BoxGeometry(W, T, D), shell(0x12305e, 0.45, 0.25));
  board.position.y = -T / 2; tilt.add(board);
  // The panel: a black frame standing a little proud of the board, and the lit glass in it.
  const frame = new THREE.Mesh(new THREE.BoxGeometry(GLASS + 0.05, 0.018, GLASS + 0.07), shell(0x07090c, 0.35, 0.1));
  frame.position.set(0, 0.009, GZ + 0.01); tilt.add(frame);
  const lit = new THREE.Mesh(new THREE.PlaneGeometry(GLASS, GLASS).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({
    color: 0x000000, emissive: 0xffffff, emissiveMap: screen, emissiveIntensity: 1.15, roughness: 0.25, metalness: 0,
  }));
  lit.position.set(0, 0.0185, GZ); lit.name = 'screen'; tilt.add(lit);
  // The flex, folded out from under the panel's foot toward the low edge.
  const flex = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.006, 0.05), shell(0xc8782a, 0.5, 0.1));
  flex.position.set(0, 0.003, D / 2 - 0.028); tilt.add(flex);
  // The header along the top edge: a black strip and seven gilt pins standing out of it.
  const hz = -D / 2 + 0.045;
  const strip = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.02, 0.04), shell(0x0b0d10, 0.6, 0.1));
  strip.position.set(0, 0.01, hz); tilt.add(strip);
  const pins: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 7; i++) pins.push(new THREE.CylinderGeometry(0.009, 0.009, 0.05, 6).translate(-0.18 + i * 0.06, 0.035, hz));
  // The gilt pads at the board's four corners, where it screws down.
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) pins.push(new THREE.CylinderGeometry(0.022, 0.022, 0.003, 14).translate(sx * (W / 2 - 0.04), 0.0015, sz * (D / 2 - 0.04)));
  tilt.add(merged(pins, shell(0xd9b45a, 0.3, 0.9)));

  // The easel stays behind the board: the module is the exhibit, edge to edge.
  stand(g, tilt, pivot, { w: W - 0.1, back: T + 0.01, from: -D / 2 }, CASSETTE_RAKE);
  return g;
}

/**
 * Hollow Knight: Melee: a television with the game on it. What the project is cannot be built as
 * an object, it is a game played on a screen, so the exhibit is the screen. The set is a scanned
 * one (Poly Haven's Television 02), because the one built out of boxes that stood here first read
 * as exactly that. It stands square on the cap the way a set does, not raked: a television leaned
 * back on an easel is a thing nobody has ever seen. `screen` is a reel of frames the office steps.
 */
export function crtStation(screen: THREE.Texture, model: THREE.Object3D): THREE.Group {
  const g = new THREE.Group();
  const set = scannedSet(model, 'crt_tv', screen);
  // A portable set is 40 cm across. At the row's scale it is 70.
  set.scale.setScalar(1.75);
  set.position.z = 0.06;
  g.add(set);
  return g;
}


/**
 * earworm.games: a record player, the upright kind that stands on a shelf with the record turning
 * in front of you. earworm plays a slice of a song off a turning record and asks what it is, so the
 * thing on the plinth is that record, turning.
 *
 * Upright because a deck lying flat shows a lens at eye height the edge of a platter and nothing
 * on it. These are made to stand, and standing one puts the whole record and its label square to
 * the row. The grooves are a still disc and only the label and the clamp turn: a record's sheen
 * stays where the light is while the label goes round, and it is the label that shows the turning.
 * `userData.spin` is the part to rotate about its own z. Origin on the cap, facing +z.
 */
export function turntable(): THREE.Group {
  const g = new THREE.Group();
  const W = 0.74, H = 0.68, T = 0.07, R = 0.285, CY = 0.385;
  // The plinth it stands in: a slab of dark stained ply, leaning back four degrees on a steel foot.
  const lean = new THREE.Group(); lean.rotation.x = -0.07; lean.position.y = 0.016; g.add(lean);
  const slab = new THREE.Mesh(new THREE.BoxGeometry(W, H, T), new THREE.MeshStandardMaterial({ map: plyFace(), roughness: 0.62, metalness: 0.05 }));
  slab.position.set(0, H / 2 + 0.03, 0); lean.add(slab);
  const steel: THREE.BufferGeometry[] = [new THREE.BoxGeometry(W * 0.8, 0.03, 0.3).translate(0, 0.015, -0.03)];
  // The platter, proud of the slab, with the strobe dots round its rim.
  const platter = new THREE.Mesh(new THREE.CylinderGeometry(R + 0.016, R + 0.016, 0.03, 48).rotateX(Math.PI / 2), shell(0xaab2b7, 0.35, 0.85));
  platter.position.set(0, CY, T / 2 + 0.015); lean.add(platter);
  const record = new THREE.Mesh(new THREE.CircleGeometry(R, 64), new THREE.MeshStandardMaterial({ map: grooveFace(), roughness: 0.32, metalness: 0.25 }));
  record.position.set(0, CY, T / 2 + 0.034); lean.add(record);
  // What turns: the label and the clamp that holds the record on an upright spindle.
  const spin = new THREE.Group(); spin.position.set(0, CY, T / 2 + 0.036); lean.add(spin);
  const label = new THREE.Mesh(new THREE.CircleGeometry(R * 0.42, 40), new THREE.MeshStandardMaterial({ map: labelFace(), roughness: 0.7 }));
  spin.add(label);
  const clamp = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.036, 0.03, 20).rotateX(Math.PI / 2), shell(0xb9c1c6, 0.3, 0.85));
  clamp.position.z = 0.016; spin.add(clamp);
  // The arm: a pivot on the slab's upper right, a straight tube down across the record to the
  // head, a counterweight behind the pivot, and the rest it parks on.
  const px = W / 2 - 0.075, py = CY + 0.235, z = T / 2 + 0.05;
  steel.push(new THREE.CylinderGeometry(0.035, 0.035, 0.05, 20).rotateX(Math.PI / 2).translate(px, py, T / 2 + 0.025));
  const hx = R * 0.56, hy = CY - R * 0.42;
  const len = Math.hypot(px - hx, py - hy), ang = Math.atan2(hy - py, hx - px);
  steel.push(new THREE.CylinderGeometry(0.007, 0.007, len, 8).rotateZ(Math.PI / 2).translate(-len / 2, 0, 0).rotateZ(ang + Math.PI).translate(px, py, z));
  steel.push(new THREE.CylinderGeometry(0.022, 0.022, 0.07, 14).rotateZ(Math.PI / 2).translate(0.06, 0, 0).rotateZ(ang + Math.PI).translate(px, py, z));
  lean.add(merged(steel, shell(0xaeb6bb, 0.32, 0.85)));
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.03, 0.022).rotateZ(ang), shell(0x15191d, 0.5, 0.2));
  head.position.set(hx, hy, z - 0.008); lean.add(head);
  // The speed switch and its lamp, lower left.
  const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.025, 20).rotateX(Math.PI / 2), shell(0x1b2025, 0.45, 0.5));
  knob.position.set(-W / 2 + 0.085, 0.115, T / 2 + 0.012); lean.add(knob);
  const lamp = new THREE.Mesh(new THREE.CircleGeometry(0.009, 12), new THREE.MeshStandardMaterial({ color: 0x1a0a04, emissive: 0xe0813a, emissiveIntensity: 2.4 }));
  lamp.position.set(-W / 2 + 0.15, 0.115, T / 2 + 0.002); lean.add(lamp);
  g.userData.spin = spin;
  return g;
}

/** Dark stained ply: long grain along the slab, a few darker bands, worn pale at the edges. */
function plyFace(): THREE.CanvasTexture {
  const [c, ctx] = canvas(512, 512); const r = rng(41);
  ctx.fillStyle = '#6f4a2c'; ctx.fillRect(0, 0, 512, 512);
  for (let k = 0; k < 900; k++) {
    const y = r() * 512, x = r() * 512, len = 60 + r() * 380;
    ctx.fillStyle = r() > 0.5 ? `rgba(168,120,78,${(0.06 + r() * 0.14).toFixed(3)})` : `rgba(38,22,12,${(0.08 + r() * 0.18).toFixed(3)})`;
    ctx.fillRect(x, y, len, 1 + r() * 1.5);
  }
  for (let k = 0; k < 5; k++) { ctx.fillStyle = 'rgba(40,22,10,0.25)'; ctx.fillRect(0, r() * 512, 512, 6 + r() * 26); }
  return own(c);
}

/** The playing surface: black vinyl, the grooves as fine rings, the bands between tracks a little
 *  smoother, and the two soft wedges of light a record throws across itself. Drawn still. */
function grooveFace(): THREE.CanvasTexture {
  const S = 1024, [c, ctx] = canvas(S, S); const r = rng(17);
  const m = S / 2;
  ctx.fillStyle = '#050607'; ctx.fillRect(0, 0, S, S);
  for (let rad = m * 0.4; rad < m * 0.985; rad += 2.2) {
    ctx.strokeStyle = `rgba(170,180,190,${(0.1 + r() * 0.16).toFixed(3)})`; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(m, m, rad, 0, Math.PI * 2); ctx.stroke();
  }
  for (const f of [0.55, 0.68, 0.79, 0.9]) { ctx.strokeStyle = 'rgba(4,5,6,0.95)'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(m, m, m * f, 0, Math.PI * 2); ctx.stroke(); }
  // The sheen: two wedges opposite each other, from the label out to the rim.
  for (const a of [-0.55, Math.PI - 0.55]) {
    for (let k = 0; k < 26; k++) {
      const da = (k - 13) * 0.012, alpha = 0.16 * (1 - Math.abs(k - 13) / 13);
      ctx.strokeStyle = `rgba(215,225,235,${alpha.toFixed(3)})`; ctx.lineWidth = 7;
      ctx.beginPath(); ctx.moveTo(m + Math.cos(a + da) * m * 0.4, m + Math.sin(a + da) * m * 0.4); ctx.lineTo(m + Math.cos(a + da) * m * 0.98, m + Math.sin(a + da) * m * 0.98); ctx.stroke();
    }
  }
  return own(c);
}

/** The label: earworm's purple, its name across the top half, a rule, small print round the foot
 *  and a pale wedge off to one side, so the eye can see it go round. */
function labelFace(): THREE.CanvasTexture {
  const S = 512, [c, ctx] = canvas(S, S); const m = S / 2;
  ctx.fillStyle = '#6a3fb0'; ctx.fillRect(0, 0, S, S);
  ctx.fillStyle = '#e9e2f5'; ctx.beginPath(); ctx.moveTo(m, m); ctx.arc(m, m, m, 0.5, 1.15); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#4c2a86'; ctx.beginPath(); ctx.arc(m, m, m * 0.99, Math.PI, Math.PI * 2); ctx.closePath(); ctx.fill();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f3eefb'; ctx.font = '600 76px Michroma, system-ui, sans-serif'; ctx.fillText('earworm', m, m - 96);
  ctx.fillStyle = 'rgba(243,238,251,0.8)'; ctx.fillRect(m - 150, m - 40, 300, 3);
  ctx.font = '600 26px "Saira Variable", "Saira", system-ui, sans-serif'; ctx.fillStyle = '#e9e2f5';
  ctx.fillText('SIDE A', m - 120, m + 60); ctx.fillText('33 RPM', m - 108, m + 100);
  return own(c);
}

const TAGS = [0xc8322b, 0x2f6fd0, 0xe0a51e, 0x3f9c5a, 0xd9652a, 0xd7dbdc];

/**
 * ezkey.io: a key cabinet, the steel box on an office wall that the keys are kept in, standing
 * open. ezkey is a store of keys, and this is the one physical thing everybody knows that is a
 * store of keys: rows of hooks, a key on most of them, each on a coloured tag, and a few hooks
 * empty where one is out.
 *
 * It replaces a single large key on an easel, which said "key" and nothing about keeping them, and
 * was a torus and five boxes beside scanned props. Origin on the cap, the open cabinet facing +z,
 * its door swung out on the left.
 */
export function keyCabinet(): THREE.Group {
  const g = new THREE.Group();
  const W = 0.54, H = 0.62, D = 0.11, WALL = 0.012;
  const r = rng(23);
  const paint = () => new THREE.MeshStandardMaterial({ color: 0x59646b, roughness: 0.5, metalness: 0.55 });
  // The carcass: a back and four walls, standing on a low steel foot.
  const box: THREE.BufferGeometry[] = [
    new THREE.BoxGeometry(W, H, WALL).translate(0, 0, -D / 2),
    new THREE.BoxGeometry(W, WALL, D).translate(0, H / 2, 0), new THREE.BoxGeometry(W, WALL, D).translate(0, -H / 2, 0),
    new THREE.BoxGeometry(WALL, H, D).translate(-W / 2, 0, 0), new THREE.BoxGeometry(WALL, H, D).translate(W / 2, 0, 0),
  ];
  const Y = H / 2 + 0.04;
  const carcass = merged(box, paint()); carcass.position.y = Y; g.add(carcass);
  g.add(new THREE.Mesh(new THREE.BoxGeometry(W * 0.7, 0.04, 0.26).translate(0, 0.02, 0), shell(0x39434b, 0.5, 0.6)));
  // Inside, pale, so the keys stand off it.
  const lining = new THREE.Mesh(new THREE.PlaneGeometry(W - WALL * 2, H - WALL * 2), new THREE.MeshStandardMaterial({ color: 0xb9c0c2, roughness: 0.8, metalness: 0.1 }));
  lining.position.set(0, Y, -D / 2 + WALL / 2 + 0.001); g.add(lining);
  // Five rails of hooks. A key hangs on most hooks: a bow with its hole, a blade with its cuts, and
  // the tag hanging in front of it. One batch for the steel and one for the tags.
  const steel: THREE.BufferGeometry[] = [], tags: THREE.BufferGeometry[] = [];
  const colour = new THREE.Color();
  const ROWS = 5, COLS = 7;
  for (let row = 0; row < ROWS; row++) {
    const ry = Y + H / 2 - 0.07 - row * 0.114, z = -D / 2 + 0.02;
    steel.push(new THREE.BoxGeometry(W - 0.07, 0.014, 0.008).translate(0, ry, z));
    for (let col = 0; col < COLS; col++) {
      const x = -W / 2 + 0.065 + col * ((W - 0.13) / (COLS - 1));
      steel.push(new THREE.CylinderGeometry(0.003, 0.003, 0.03, 6).rotateX(Math.PI / 2).translate(x, ry - 0.004, z + 0.015));
      if (r() < 0.22) continue;
      const swing = (r() - 0.5) * 0.25, kz = z + 0.022;
      const bow = new THREE.TorusGeometry(0.014, 0.0045, 6, 14).translate(0, -0.016, 0);
      const blade = new THREE.BoxGeometry(0.009, 0.05, 0.003).translate(0, -0.052, 0);
      const cut = new THREE.BoxGeometry(0.006, 0.008, 0.003).translate(0.006, -0.058 - r() * 0.012, 0);
      for (const part of [bow, blade, cut]) { part.rotateZ(swing).translate(x, ry, kz); steel.push(part); }
      const tag = new THREE.BoxGeometry(0.026, 0.04, 0.003).translate(0.004, -0.05, 0.007).rotateZ(swing * 1.6 + 0.12).translate(x, ry, kz);
      colour.setHex(TAGS[Math.floor(r() * TAGS.length)]!);
      const rgb = new Float32Array(tag.attributes.position!.count * 3);
      for (let v = 0; v < tag.attributes.position!.count; v++) colour.toArray(rgb, v * 3);
      tag.setAttribute('color', new THREE.BufferAttribute(rgb, 3));
      tags.push(tag);
    }
  }
  g.add(merged(steel, shell(0xc9cfd2, 0.3, 0.9)));
  g.add(merged(tags, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55 })));
  // The door, hung on the left wall and swung out past square, its lock and the key left in it.
  const hinge = new THREE.Group(); hinge.position.set(-W / 2, Y, D / 2); hinge.rotation.y = -1.95; g.add(hinge);
  const door = new THREE.Mesh(new THREE.BoxGeometry(W, H, WALL), paint()); door.position.x = W / 2; hinge.add(door);
  const lock = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.02, 14).rotateX(Math.PI / 2), shell(0xc9cfd2, 0.3, 0.9));
  lock.position.set(W - 0.06, 0, 0.012); hinge.add(lock);
  // Stood back on the cap, so the open door swings over the cap and not out past its front edge.
  const set = new THREE.Group(); set.position.z = -0.18; set.add(...g.children); g.add(set);
  return g;
}

/**
 * What ezkey's screen shows at `t` seconds: somebody adding a vendor's API key. The field fills a
 * character at a time, the key is saved, the toast says where it went and the field drops to its
 * last four, then it starts over. Pure, so the timeline can be read in a test. Jordan's ask: "a
 * monitor with a cool screen asking for an api key, and it being typed in".
 */
export function ezkeyScreen(t: number): { period: number; key: string; typed: number; pressed: boolean; stored: boolean; field: string; caret: boolean } {
  const key = '7f3a9c2e41b8d05f6e92a1c4', period = 9;
  const s = ((t % period) + period) % period;
  // Typed between 0.6 s and 3.6 s, a little unevenly, the way a person types a string they read off another screen.
  const typing = Math.min(1, Math.max(0, (s - 0.6) / 3));
  const typed = typing <= 0 ? 0 : Math.min(key.length, Math.ceil(key.length * (typing + 0.04 * Math.sin(typing * 23))));
  const pressed = s >= 4.2 && s < 4.5, stored = s >= 4.5 && s < 8.2;
  const field = stored ? '•'.repeat(12) + key.slice(-4) : key.slice(0, typed);
  const caret = !stored && (typed < key.length || Math.floor(s * 2) % 2 === 0);
  return { period, key, typed, pressed, stored, field, caret };
}

/**
 * ezkey on a flat panel on its stand: the app's own dark theme and amber key badge, adding an API key.
 * The key cabinet it replaces read as a box of coloured tags, and nobody could say what it was.
 * Origin on the cap, the panel facing +z. `userData.tick(dt)` steps the screen; it only redraws when
 * what it shows has changed, at most ten times a second.
 */
export function keyMonitor(): THREE.Group {
  const g = new THREE.Group();
  const plastic = shell(0x15181c, 0.55, 0.1);
  // A 16 by 10 panel 0.64 across in a thin bezel, on a neck and an oval foot.
  const PW = 0.64, PH = 0.41, PD = 0.035, LIFT = 0.12;
  const panel = new THREE.Mesh(new THREE.BoxGeometry(PW, PH, PD), plastic);
  panel.position.set(0, LIFT + PH / 2, 0); g.add(panel);
  const back = new THREE.Mesh(new THREE.BoxGeometry(PW * 0.6, PH * 0.55, 0.03), plastic);
  back.position.set(0, LIFT + PH / 2, -PD / 2 - 0.015); g.add(back);
  const neck = new THREE.Mesh(new THREE.BoxGeometry(0.06, LIFT + PH * 0.35, 0.03), plastic);
  neck.position.set(0, (LIFT + PH * 0.35) / 2, -PD / 2 - 0.045); g.add(neck);
  const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.135, 0.014, 40), plastic);
  foot.scale.z = 0.75; foot.position.set(0, 0.007, -0.03); g.add(foot);

  const W = 1024, H = 640;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const ctx = c.getContext('2d')!;
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.375), new THREE.MeshStandardMaterial({
    color: 0x000000, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 1.1, roughness: 0.3, metalness: 0,
  }));
  screen.position.set(0, LIFT + PH / 2, PD / 2 + 0.001); screen.name = 'screen'; g.add(screen);

  // ezkey's dark theme, from its own stylesheet.
  const APP = '#0b1220', SURFACE = '#111a2c', SURFACE2 = '#18233a', LINE = '#243146', BODY = '#cbd5e1', MUTED = '#94a3b8', BRIGHT = '#f1f5f9', AMBER = '#f6b73c';
  const UI = '"Saira Variable", "Saira", system-ui, sans-serif', MONO = 'ui-monospace, "DejaVu Sans Mono", monospace';
  const round = (x: number, y: number, w: number, h: number, r: number) => { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); };
  const badge = (x: number, y: number, s: number) => {
    ctx.fillStyle = AMBER; round(x, y, s, s, s * 0.22); ctx.fill();
    // The key-round glyph: a ring and a shaft with one tooth, in the badge's dark ink.
    ctx.strokeStyle = '#0f172a'; ctx.lineWidth = s * 0.09; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(x + s * 0.38, y + s * 0.4, s * 0.15, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x + s * 0.48, y + s * 0.5); ctx.lineTo(x + s * 0.72, y + s * 0.74); ctx.moveTo(x + s * 0.63, y + s * 0.65); ctx.lineTo(x + s * 0.55, y + s * 0.73); ctx.stroke();
  };
  const draw = (st: ReturnType<typeof ezkeyScreen>) => {
    ctx.fillStyle = APP; ctx.fillRect(0, 0, W, H);
    // The top bar: the mark, the client this key is going to.
    ctx.fillStyle = SURFACE; ctx.fillRect(0, 0, W, 64); ctx.fillStyle = LINE; ctx.fillRect(0, 64, W, 2);
    badge(28, 14, 36);
    ctx.fillStyle = BRIGHT; ctx.font = `600 30px ${UI}`; ctx.textBaseline = 'middle'; ctx.fillText('EzKey', 76, 33);
    ctx.fillStyle = MUTED; ctx.font = `500 22px ${UI}`; ctx.textAlign = 'right'; ctx.fillText('Client 04', W - 28, 33); ctx.textAlign = 'left';
    // The card.
    const cx = 172, cy = 110, cw = 680, ch = 440;
    ctx.fillStyle = SURFACE; round(cx, cy, cw, ch, 14); ctx.fill(); ctx.strokeStyle = LINE; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = BRIGHT; ctx.font = `600 38px ${UI}`; ctx.fillText('Add an API key', cx + 40, cy + 58);
    const field = (label: string, y: number, value: string, focus: boolean, mono: boolean, caret: boolean) => {
      ctx.fillStyle = MUTED; ctx.font = `500 22px ${UI}`; ctx.fillText(label, cx + 40, y);
      ctx.fillStyle = SURFACE2; round(cx + 40, y + 18, cw - 80, 58, 10); ctx.fill();
      ctx.strokeStyle = focus ? AMBER : LINE; ctx.lineWidth = focus ? 3 : 2; ctx.stroke();
      ctx.fillStyle = BODY; ctx.font = mono ? `500 28px ${MONO}` : `500 26px ${UI}`; ctx.fillText(value, cx + 60, y + 48);
      if (caret) { const w = ctx.measureText(value).width; ctx.fillStyle = AMBER; ctx.fillRect(cx + 62 + w, y + 31, 3, 34); }
    };
    field('Vendor', cy + 120, 'Backup portal', false, false, false);
    field('API key', cy + 230, st.field, !st.stored, true, st.caret);
    // The button, pressed for a beat, and the toast once the key is in.
    ctx.fillStyle = st.pressed ? '#c98f22' : AMBER; round(cx + 40, cy + 350, 190, 58, 10); ctx.fill();
    ctx.fillStyle = '#0f172a'; ctx.font = `600 26px ${UI}`; ctx.fillText('Save key', cx + 82, cy + 380);
    if (st.stored) {
      ctx.fillStyle = '#34d399'; ctx.beginPath(); ctx.arc(cx + 272, cy + 379, 15, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#0b1220'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(cx + 264, cy + 379); ctx.lineTo(cx + 270, cy + 386); ctx.lineTo(cx + 281, cy + 372); ctx.stroke();
      ctx.fillStyle = BODY; ctx.font = `500 24px ${UI}`; ctx.fillText('Stored for Client 04', cx + 298, cy + 380);
    }
    tex.needsUpdate = true;
  };
  let clock = 0, since = 1, last = '';
  g.userData.tick = (dt: number) => {
    clock += dt; since += dt;
    if (since < 0.1) return;
    since = 0;
    const st = ezkeyScreen(clock);
    const k = `${st.field}|${st.caret}|${st.pressed}|${st.stored}`;
    if (k !== last) { last = k; draw(st); }
  };
  g.userData.tick(0);
  return g;
}
