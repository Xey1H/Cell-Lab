import {loftCell} from './loft';
import * as T from 'three';
import type { RenderOptions } from '../types';
import { batchLayer, taperedTube } from './geometry';
import { createCellTextures, film, tissue, type CellClock, type CellTextures } from './materials';
import { layerColor } from './stages';

const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const waistAt = (x: number) => .42 + .58 * (1 - Math.exp(-x * x / 1.1));
const cellRadius = 2.45;
const spindlePole = 1.96;
type Random = () => number;
type Cell = T.Group & { userData: {
  groups: Record<string, T.Group>;
  clock: CellClock;
  particles: T.Points<T.BufferGeometry, T.PointsMaterial>;
  texture: T.Texture;
  ownedTextures?: CellTextures;
  mitochondriaCount: number;
} };

function random(seed = 42) {
  return () => {
    seed = seed + 0x6D2B79F5 | 0;
    let value = Math.imul(seed ^ seed >>> 15, 1 | seed);
    value = Math.imul(value ^ value >>> 7, 61 | value) ^ value;
    return ((value ^ value >>> 14) >>> 0) / 4294967296;
  };
}

const direction = (rand: Random) => V(rand() - .5, rand() - .5, rand() - .5).normalize();
const rounded = (t: number) => Math.max(.001, Math.sin(Math.PI * t) ** .43);
const tone = (material: T.MeshStandardMaterial, tint: number, accent = 0) => {
  material.userData.tint = tint;
  material.userData.accent = accent;
  return material;
};

export function cellContains(point: T.Vector3, stage: string, margin = 0) {
  const x = stage === 'Telophase' ? point.x / 1.24 : point.x;
  const waist = stage === 'Telophase' ? waistAt(x) : 1;
  return x * x + (point.y / waist) ** 2 + (point.z / waist) ** 2 < (cellRadius - margin) ** 2;
}

function mesh(group: T.Group, geometry: T.BufferGeometry, material: T.Material, order = 0, position = V()) {
  const object = new T.Mesh(geometry, material);
  object.renderOrder = order;
  object.position.copy(position);
  group.add(object);
  return object;
}

function surface(radius: number, waist: boolean, roughness: number) {
  const geometry = new T.SphereGeometry(radius, waist ? 112 : 72, 48);
  const positions = geometry.attributes.position;
  for (let i = 0; i < positions.count; i++) {
    const a = positions.getX(i) / radius, b = positions.getY(i) / radius, c = positions.getZ(i) / radius;
    const noise = 1 + roughness * (Math.sin(a * 7 + b * 4) * Math.sin(c * 6 + a * 3) + .25 * Math.cos(b * 15 - c * 11));
    const x = a * radius * noise, y = b * radius * noise, z = c * radius * noise;
    positions.setXYZ(i, waist ? x * 1.24 : x, y * (waist ? waistAt(x) : 1), z * (waist ? waistAt(x) : 1));
  }
  geometry.computeVertexNormals();
  return geometry;
}

function envelope(group: T.Group, centers: T.Vector3[], late: boolean, clock: CellClock, texture: T.Texture) {
  const isCell = group.name === 'membrane';
  const kind = isCell ? 'cell' : 'nucleus';
  const front = film(kind, false, clock, texture), rear = film(kind, true, clock, texture);
  front.userData.shell = 1;
  rear.userData.shell = isCell ? .55 : .33;
  const geometry = surface(isCell ? cellRadius : late ? .77 : 1.31, isCell && late, isCell ? .013 : .025);
  for (const center of centers) {
    mesh(group, geometry, rear, isCell ? 1 : 2, center);
    mesh(group, geometry, front, isCell ? 10 : 6, center);
  }
}

function softPoints(points: T.Vector3[], material: T.PointsMaterial, parent: T.Group, order: number) {
  const geometry = new T.BufferGeometry().setFromPoints(points);
  const object = new T.Points(geometry, material);
  object.renderOrder = order;
  parent.add(object);
  return object;
}

function interphase(groups: Cell['userData']['groups'], centers: T.Vector3[], late: boolean, rand: Random,
  textures: CellTextures, clock: CellClock, replication: boolean) {
  const radius = late ? .77 : 1.31;
  envelope(groups.nucleus, centers, late, clock, textures.micro);
  const nucleolus = tone(tissue(new T.MeshStandardMaterial({
    bumpMap: textures.micro, bumpScale: .009, roughnessMap: textures.micro, roughness: .83,
  })), .8, .16);
  const loose = tone(tissue(new T.MeshStandardMaterial({ roughness: .76 })), .71);
  const dense = tone(tissue(new T.MeshStandardMaterial({ roughness: .83 })), .49);
  dense.userData.violet = true;
  const haloCenters = [];

  for (const center of centers) {
    const offset = center.clone().add(V(.21, -.17, .27).multiplyScalar(late ? .61 : 1));
    const body = mesh(groups.nucleus, surface(radius * .21, false, .095), nucleolus, 0, offset);
    body.scale.set(1.1, .83, .92);
    haloCenters.push(offset);

    // Peripheral domains stay close to the envelope. Interior fibers are looser and thinner.
    for (const peripheral of [true, false]) {
      const count = peripheral ? (late ? 12 : 20) : (late ? 12 : 22);
      for (let j = 0; j < count; j++) {
        const points: T.Vector3[] = [];
        const pos = direction(rand).multiplyScalar(radius * (peripheral ? .87 + rand() * .037 : .24 + rand() * .45));
        const dir = direction(rand);
        for (let k = 0; k < (peripheral ? 18 : 20); k++) {
          dir.addScaledVector(direction(rand), .37).normalize();
          if (peripheral) dir.addScaledVector(pos, -dir.dot(pos) / pos.lengthSq()).normalize();
          pos.addScaledVector(dir, radius * .044);
          if (peripheral) pos.clampLength(radius * .87, radius * .91);
          else if (pos.length() > radius * .78) {
            dir.addScaledVector(pos.clone().normalize(), -.7).normalize();
            pos.setLength(radius * .78);
          }
          points.push(pos.clone().add(center));
        }
        const thickness = (peripheral ? .021 : .014) * (late ? .73 : 1);
        const curve = new T.CatmullRomCurve3(points);
        const geometry = taperedTube(curve, t => thickness * rounded(t) ** .3 * (1 + .20 * Math.sin(t * 102 + j)), 44, 6);
        mesh(groups.dna, geometry, peripheral ? dense : loose);
      }
    }
    if (replication) {
      const positions = Array.from({ length: 28 }, () => direction(rand).multiplyScalar(rand() * radius * .8).add(center));
      softPoints(positions, new T.PointsMaterial({ color: '#f0bf69', size: .078, map: textures.point,
        transparent: true, depthWrite: false }), groups.dna, 3);
    }
  }
  const glow = softPoints(haloCenters, new T.PointsMaterial({
    size: late ? .48 : .72, map: textures.point, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
  }), groups.nucleus, 3);
  glow.userData.halo = 'nucleolus';
}

type Attachment = { end: T.Vector3; sign: number };
function chromosomes(group: T.Group, stage: string, rand: Random, texture: T.Texture) {
  const anaphase = stage === 'Anaphase', prophase = stage === 'Prophase';
  const dna = tissue(new T.MeshStandardMaterial({
    bumpMap: texture, bumpScale: .006, roughnessMap: texture, roughness: .62, envMapIntensity: .13,
  }));
  const kinetochore = tone(tissue(new T.MeshStandardMaterial({ roughness: .4, envMapIntensity: .35 })), .95, .65);
  kinetochore.userData.warm = true;
  const sites: Attachment[] = [];
  for (let j = 0; j < 10; j++) {
    const angle = j * 2.39996, radius = .18 + Math.sqrt(j / 10) * 1.08;
    const center = V((rand() - .5) * (prophase ? 1.55 : .13), Math.cos(angle) * radius, Math.sin(angle) * radius);
    const rotation = rand() * 1.4 - .7, length = .24 + rand() * .13;
    for (const sign of [-1, 1]) {
      const origin = center.clone();
      origin.x = anaphase ? sign * 1.11 : center.x + sign * .021;
      const curve = new T.CatmullRomCurve3(Array.from({ length: 21 }, (_, k) => {
        const t = k / 10 - 1;
        return V(anaphase ? -sign * Math.abs(t) * .23 : sign * (t * .15 + .035 * Math.sin(t * Math.PI)),
          t * length * (t < 0 ? .88 : 1.10), Math.sin(t * Math.PI) * .049)
          .applyAxisAngle(V(1), rotation).add(origin);
      }));
      const width = .056 + rand() * .014;
      mesh(group, taperedTube(curve, t => width * rounded(t) * (1 - .48 * Math.exp(-(((t - .48) / .09) ** 2)))
        * (1 + .045 * Math.sin(t * 76)), 54, 12), dna);
      const contact = origin.clone().add(V(sign * .042));
      const plate = mesh(group, new T.SphereGeometry(.035, 12, 8), kinetochore, 0, contact);
      plate.scale.set(.42, 1, .76);
      if (!prophase || Math.sign(center.x) === sign) sites.push({ end: contact.clone().add(V(sign * .013)), sign });
    }
  }
  return sites;
}

function microtubule(group: T.Group, points: T.Vector3[], material: T.Material, radius: number, segments: number) {
  const sides = 6;
  const geometry = taperedTube(new T.CatmullRomCurve3(points), t => radius * (.75 + .25 * Math.sin(t * Math.PI)), segments, sides);
  const colors = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const brightness = .65 + .35 * Math.abs(Math.cos(Math.PI * t)) ** 1.6;
    for (let j = 0; j <= sides; j++) colors.push(brightness, brightness, brightness);
  }
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  mesh(group, geometry, material, 3);
}

function centrosomesAndSpindle(groups: Cell['userData']['groups'], stage: string, mitotic: boolean,
  rand: Random, textures: CellTextures, sites: Attachment[]) {
  const late = stage === 'Telophase';
  const pole = mitotic ? spindlePole : late ? 2.05 : 1.63;
  const spindle = tissue(new T.MeshStandardMaterial({ vertexColors: true, roughness: .48,
    transparent: true, depthWrite: false, envMapIntensity: .19 }));
  spindle.userData.opacity = .9;
  const centriole = tone(tissue(new T.MeshStandardMaterial({ roughness: .5 })), 1, .09);
  const rod = new T.CylinderGeometry(.012, .015, .18, 8);
  const poles: T.Vector3[] = [];
  for (const sign of stage === 'G1' || stage === 'S' ? [1] : [-1, 1]) {
    const position = V(sign * pole, .03, 0);
    poles.push(position);
    for (let k = 0; k < 2; k++) {
      const cylinder = new T.Group();
      cylinder.position.copy(position).add(V(0, (k - .5) * .105, 0));
      cylinder.rotation.set(k * .48, 0, k * Math.PI / 2);
      groups.centrosome.add(cylinder);
      for (let j = 0; j < 9; j++) {
        const angle = j / 9 * Math.PI * 2;
        mesh(cylinder, rod, centriole, 0, V(Math.cos(angle) * .043, 0, Math.sin(angle) * .043));
      }
    }
    if (!mitotic) continue;
    for (const { end } of sites.filter(site => site.sign === sign)) {
      microtubule(groups.spindle, [position, V(sign * (pole + Math.abs(end.x)) * .51, end.y * .61, end.z * .61), end], spindle, .008, 40);
    }
    for (let j = 0; j < 9; j++) {
      const angle = j / 9 * Math.PI * 2;
      const end = V(sign * 1.66, Math.cos(angle) * .72, Math.sin(angle) * .72);
      microtubule(groups.spindle, [position, V(sign * 2.03, end.y * .48, end.z * .48), end], spindle, .006, 26);
    }
  }
  const pcm = softPoints(poles, new T.PointsMaterial({
    size: .53, map: textures.point, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
  }), groups.centrosome, 4);
  pcm.userData.halo = 'pcm';
  if (mitotic) {
    for (let j = 0; j < 10; j++) {
      const angle = j / 10 * Math.PI * 2, radius = .36 + rand() * .59;
      microtubule(groups.spindle, [
        poles[0], V(-.82, Math.cos(angle) * radius, Math.sin(angle) * radius),
        V(.82, Math.cos(angle + .11) * radius, Math.sin(angle + .11) * radius), poles[1],
      ], spindle, .007, 54);
    }
  } else if (late) {
    for (let j = 0; j < 12; j++) {
      const angle = j / 12 * Math.PI * 2, offset = V(0, Math.cos(angle) * .16, Math.sin(angle) * .16);
      microtubule(groups.spindle, [V(-.70).add(offset), offset.clone().multiplyScalar(.45), V(.70).add(offset)], spindle, .007, 30);
    }
  } else {
    // These materials never reach the scene in interphase.
    spindle.dispose();
  }
}

function contractileRing(group: T.Group) {
  const actin = tone(tissue(new T.MeshStandardMaterial({ transparent: true, depthWrite: false, roughness: .55 })), .91, .21);
  actin.userData.opacity = .64;
  actin.userData.warm = true;
  for (let braid = 0; braid < 3; braid++) {
    const points = Array.from({ length: 96 }, (_, j) => {
      const angle = j / 96 * Math.PI * 2, phase = braid / 3 * Math.PI * 2 + angle * 9;
      const radius = cellRadius * waistAt(0) - .038 + Math.sin(phase) * .013;
      return V(Math.cos(phase) * .041, Math.cos(angle) * radius, Math.sin(angle) * radius);
    });
    const curve = new T.CatmullRomCurve3(points, true);
    mesh(group, new T.TubeGeometry(curve, 128, .017, 7, true), actin, 7);
  }
}

function cristae(curve: T.CatmullRomCurve3, tube: T.TubeGeometry, radius: number) {
  const geometry = new T.BufferGeometry();
  const points: number[] = [], colors: number[] = [], indices: number[] = [];
  const segments = tube.parameters.tubularSegments, across = 8;
  for (let i = 0; i <= segments; i++) {
    const t = i / segments, center = curve.getPointAt(t), width = radius * rounded(t);
    for (let j = 0; j <= across; j++) {
      const u = j / across * 2 - 1;
      const fold = Math.sin(t * Math.PI * 9 + u * 1.12);
      const point = center.clone().addScaledVector(tube.normals[i], u * width * .79)
        .addScaledVector(tube.binormals[i], width * (.44 * fold * (1 - .36 * u * u) + .16 * u * u));
      points.push(point.x, point.y, point.z);
      // The recessed valley is warmer and darker than the crest of each fold.
      const crest = (fold + 1) / 2;
      colors.push(.47 + .50 * crest, .21 + .67 * crest, .24 + .66 * crest);
      if (i > 0 && j > 0) {
        const index = i * (across + 1) + j, prev = index - across - 1;
        indices.push(prev - 1, index - 1, prev, prev, index - 1, index);
      }
    }
  }
  geometry.setAttribute('position', new T.Float32BufferAttribute(points, 3));
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function mitochondria(group: T.Group, stage: string, rand: Random, outsideNucleus: (point: T.Vector3) => boolean,
  textures: CellTextures, clock: CellClock) {
  const coat = film('mitochondria', false, clock, textures.micro);
  coat.userData.opacity = .66;
  coat.userData.tint = .88;
  const inner = tone(tissue(new T.MeshStandardMaterial({
    side: T.DoubleSide, vertexColors: true, roughness: .68, envMapIntensity: .10,
  })), .84, .21);
  const late = stage === 'Telophase';
  const placed: T.Vector3[] = [];
  const mitotic = ['Metaphase', 'Prophase', 'Anaphase'].includes(stage);
  let count = 0;
  for (let attempt = 0; attempt < 3000 && count < 20; attempt++) {
    const center = V((rand() - .5) * (late ? 5.6 : 4.6), (rand() - .5) * 4.4, (rand() - .5) * 4.4);
    if (!cellContains(center, stage, .33) || !outsideNucleus(center)) continue;
    // Reserve the spindle volume and leave clear gaps in the frontal projection.
    if (mitotic && Math.hypot(center.y, center.z) < 1.27 - .31 * Math.abs(center.x)) continue;
    if (attempt < 1200 && Math.hypot(center.x, center.y) < (late ? .85 : 1.43)) continue;
    if (!late && attempt < 900 && Math.hypot(center.x - .62 * center.z, center.y - .2 * center.z) < 1.42) continue;
    if (placed.some(p => p.distanceToSquared(center) < .27 ||
      (attempt < 1200 && Math.hypot(p.x - center.x, p.y - center.y) < .44))) continue;
    const axis = direction(rand), bend = axis.clone().cross(direction(rand)).normalize();
    const length = .32 + rand() * .23, radius = .055 + rand() * .023;
    const curve = new T.CatmullRomCurve3([
      center.clone().addScaledVector(axis, -length / 2),
      center.clone().addScaledVector(axis, -.15 * length).addScaledVector(bend, .05 + rand() * .07),
      center.clone().addScaledVector(axis, .20 * length).addScaledVector(bend, .085),
      center.clone().addScaledVector(axis, length / 2),
    ]);
    if (curve.getPoints(12).some(point => !cellContains(point, stage, .16) || !outsideNucleus(point))) continue;
    const shell = taperedTube(curve, t => radius * rounded(t), 44, 14);
    mesh(group, shell, coat, 5);
    mesh(group, cristae(curve, shell, radius), inner);
    placed.push(center);
    count++;
  }
  return count;
}

export function buildCell(options: RenderOptions, sharedTextures?: CellTextures,ready=()=>{}) {
  const root = new T.Group() as Cell, rand = random(), groups: Cell['userData']['groups'] = {};
  const textures = sharedTextures ?? createCellTextures();
  const clock = { value: 0 };
  for (const { id } of options.layers) {
    const group = new T.Group();
    group.name = id;
    group.userData.layer = id;
    groups[id] = group;
    root.add(group);
  }
  const { stage } = options;
  const late = stage === 'Telophase', mitotic = stage === 'Prophase' || stage === 'Metaphase' || stage === 'Anaphase';
  envelope(groups.membrane, [V()], late, clock, textures.micro);
  if (late) contractileRing(groups.membrane);
  const centers = late ? [V(-1.28), V(1.28)] : [V(-.18, .08)];
  if (!mitotic) interphase(groups, centers, late, rand, textures, clock, stage === 'S' && !!options.replication);
  const sites = mitotic ? chromosomes(groups.dna, stage, rand, textures.micro) : [];
  centrosomesAndSpindle(groups, stage, mitotic, rand, textures, sites);
  const outsideNucleus = (point: T.Vector3) => mitotic || centers.every(center => point.distanceTo(center) > (late ? .91 : 1.48));
  const mitochondriaCount = mitochondria(groups.mitochondria, stage, rand, outsideNucleus, textures, clock);
  for (const group of Object.values(groups)) batchLayer(group);

  const dust = [];
  for (let j = 0; j < 1600 && dust.length < 430; j++) {
    const point = V((rand() - .5) * (late ? 5.6 : 4.6), (rand() - .5) * 4.6, (rand() - .5) * 4.6);
    if (cellContains(point, stage, .16) && outsideNucleus(point)) dust.push(point);
  }
  const particles = softPoints(dust, new T.PointsMaterial({
    color: '#81d8ea', size: .105, transparent: true, opacity: .35, map: textures.point, depthWrite: false,
  }), root, 4);
  particles.material.onBeforeCompile = shader => {
    shader.uniforms.cellTime = clock;
    shader.vertexShader = 'uniform float cellTime;\n' + shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      vec3 phase = vec3(position.y + 0.5 * position.z, position.x - position.z, position.x + position.y) * 4.2;
      transformed += (sin(phase + cellTime * vec3(0.83, 0.65, 0.51)) - sin(phase)) * 0.058;
    `).replace('gl_PointSize = size;', 'gl_PointSize = size * (0.75 + 0.47 * sin(position.x * 37.0 + position.y * 61.0));');
  };
  root.userData = { groups, clock, texture: textures.point, ownedTextures: sharedTextures ? undefined : textures, particles, mitochondriaCount };
  if(options.loft)loftCell(root,options,ready);
  applyCellAppearance(root, options);
  return root;
}

const fluorescence: Record<string, number> = { dna: 1.6, spindle: 1.42, centrosome: 1.48 };
const warm = new T.Color('#f7d098');
const violet = new T.Color('#6a437f');

export function applyCellAppearance(root: Cell, options: RenderOptions) {
  const { groups, particles } = root.userData;
  const focused = options.layers.some(layer => layer.id === options.highlight && layer.visible && groups[layer.id].children.length);
  particles.material.opacity = options.fluorescent ? .065 : focused ? .11 : .52;
  for (const layer of options.layers) {
    const group = groups[layer.id];
    group.visible = layer.visible;
    const selected = focused && layer.id === options.highlight;
    const dim = focused && !selected ? .25 : 1;
    const color = new T.Color(layerColor(layer.id, layer.color, options.fluorescent));
    const seen = new Set<T.Material>();
    group.traverse(object => {
      if (object instanceof T.Points) {
        if (object.userData.halo) {
          object.material.color.copy(color);
          object.material.opacity = dim * (object.userData.halo === 'pcm' ? .37 : .20);
        } else {
          object.material.opacity = dim;
        }
        return;
      }
      if (!(object instanceof T.Mesh) || !(object.material instanceof T.MeshStandardMaterial)) return;
      const material = object.material;
      if (seen.has(material)) return;
      seen.add(material);
      const { tint = 1, shell, opacity, accent = 0 } = material.userData;
      const colorVariant = color.clone();
      if (material.userData.warm) colorVariant.lerp(warm, layer.id === 'membrane' ? .69 : .78);
      if (material.userData.violet) colorVariant.lerp(violet, .42);
      material.emissive.copy(colorVariant).multiplyScalar(tint);
      const marked = fluorescence[layer.id] ?? .08;
      if (shell) {
        material.color.copy(color);
        const slider = layer.id === 'membrane' ? options.membrane : options.nucleus;
        material.opacity = Math.min(1, slider * shell * dim * (selected ? 1.55 : 1) * (options.fluorescent ? .73 : 1));
        material.emissiveIntensity = selected ? .13 : .015;
      } else {
        material.color.copy(colorVariant).multiplyScalar((options.fluorescent ? .26 : .62) * tint * dim);
        const emission = options.fluorescent ? marked * (selected ? 1.18 : 1) : (selected ? .29 : .05) + accent;
        material.emissiveIntensity = emission * dim;
        material.userData.baseEmission = material.emissiveIntensity;
        if (opacity) material.opacity = opacity * dim * (layer.id === 'membrane' ? Math.min(1, options.membrane / .11) : 1);
      }
    });
  }
  const cut=options.cut??100;
  for(const layer of [groups.membrane,groups.nucleus])layer.traverse(obj=>{
    if(obj instanceof T.Mesh&&obj.material.userData.shell)
      obj.material.clippingPlanes=cut<100?[new T.Plane(new T.Vector3(0,0,-1),cut*.025*options.scale)]:null;
  });
  if(options.loft){root.scale.setScalar(options.scale);root.rotation.z=0;return;}
  root.scale.set(options.scale * Math.sqrt(options.aspect) * (options.stage === 'Anaphase' ? 1.1 : 1),
    options.scale / Math.sqrt(options.aspect), options.scale);
  root.rotation.z = -options.orientation;
}

export function cellMotion(root: Cell, time: number) {
  if (root.userData.clock.value === time) return false;
  root.userData.clock.value = time;
  const breath = 1 + .037 * Math.sin(time * .56);
  for (const id of ['dna', 'spindle']) {
    for (const object of root.userData.groups[id].children) {
      if (object instanceof T.Mesh && object.material instanceof T.MeshStandardMaterial) {
        object.material.emissiveIntensity = object.material.userData.baseEmission * breath;
      }
    }
  }
  return true;
}

export function dispose(root: T.Object3D) {
  const geometries = new Set<T.BufferGeometry>(), materials = new Set<T.Material>();
  root.traverse(object => {
    if (!(object instanceof T.Mesh || object instanceof T.Points || object instanceof T.LineSegments)) return;
    if(object.name==='microscopy')object.material.map?.dispose();
    geometries.add(object.geometry);
    for (const material of Array.isArray(object.material) ? object.material : [object.material]) materials.add(material);
  });
  geometries.forEach(geometry => geometry.dispose());
  materials.forEach(material => material.dispose());
  (root.userData as Partial<Cell['userData']>).ownedTextures?.dispose();
}
