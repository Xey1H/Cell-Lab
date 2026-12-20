import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { applyCellAppearance, buildCell, cellMotion, dispose } from './cell';
import { createCellTextures } from './materials';
import type { RenderOptions } from '../types';

export type CameraPreset = 'perspective' | 'front' | 'side' | 'top';
const directions: Record<CameraPreset, T.Vector3> = {
  perspective: new T.Vector3(.62, .2, 1).normalize(),
  front: new T.Vector3(0, 0, 1),
  side: new T.Vector3(1, 0, 0),
  top: new T.Vector3(0, 1, .01).normalize(),
};
const axes = [
  { axis: 'x', color: '#fbab46', preset: 'side', label: '侧面视角' },
  { axis: 'y', color: '#38bdf8', preset: 'top', label: '顶部视角' },
  { axis: 'z', color: '#989eff', preset: 'front', label: '正面视角' },
] as const;
const ns = 'http://www.w3.org/2000/svg';
const labelIds = ['membrane', 'nucleus', 'dna', 'spindle', 'centrosome', 'mitochondria'];
type Label = { id: string; name: string; x: number; y: number; tx: number; ty: number; side: number };
type LayerGeometry = { meshes: T.Mesh[]; surface: T.Vector3[]; bounds: T.Box3 };
type Flight = {
  start: number; from: T.Vector3; to: T.Vector3;
  direction: T.Vector3; rotation: T.Quaternion; startDistance: number; distance: number;
};

export class CellEngine {
  private renderer: T.WebGLRenderer;
  private scene = new T.Scene();
  private camera = new T.PerspectiveCamera(36, 1, .1, 100);
  private controls: OrbitControls;
  private root: ReturnType<typeof buildCell> | null = null;
  private textures = createCellTextures();
  private optics: { composer: EffectComposer; bloom: UnrealBloomPass; output: OutputPass } | null = null;
  private darkField = new T.Color('#020305');
  private observer: ResizeObserver;
  private frame = 0;
  private options: RenderOptions | null = null;
  private env: T.WebGLRenderTarget;
  private pmrem: T.PMREMGenerator;
  private overlay = document.createElement('div');
  private leaderSvg = document.createElementNS(ns, 'svg');
  private labels = new Map<string, { text: HTMLDivElement; leader: SVGPathElement }>();
  private tooltip = document.createElement('div');
  private gizmo = document.createElement('div');
  private gizmoAxes: { path: SVGPathElement; button: HTMLButtonElement }[] = [];
  private geometry = new Map<string, LayerGeometry>();
  private builds = 0;
  private down = new T.Vector2();
  private ray = new T.Raycaster();
  private pointer = new T.Vector2();
  private hoverPending = false;
  private reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  private flight: Flight | null = null;
  private motionStart: number | null = null;
  private dirty = true;
  private sized = false;

  constructor(
    private host: HTMLElement,
    private select: (id: string) => void,
    private onPreset: (preset: CameraPreset) => void,
  ) {
    this.renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.toneMapping = T.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = .94;
    this.renderer.outputColorSpace = T.SRGBColorSpace;
    this.renderer.localClippingEnabled=true;
    this.renderer.setClearColor(0x020305, 0);
    host.appendChild(this.renderer.domElement);
    this.createOverlay();
    this.pmrem = new T.PMREMGenerator(this.renderer);
    const room = new RoomEnvironment();
    this.env = this.pmrem.fromScene(room, .04);
    this.scene.environment = this.env.texture;
    room.dispose();
    this.renderer.info.autoReset = false;
    this.scene.onAfterRender = () => {
      this.host.dataset.sceneDrawCalls = String(this.renderer.info.render.calls);
    };
    this.scene.add(new T.HemisphereLight(0xdce8ff, 0x263a46, .85));
    const lights: [[number, number, number], number, number][] = [
      [[-3, 5, 4], 2.2, 0xdbe9ff], [[4, 1, 2], .7, 0x7cddcf], [[0, 3, -4], 1.4, 0xb9a0e9],
    ];
    for (const [position, intensity, color] of lights) {
      const light = new T.DirectionalLight(color, intensity);
      light.position.set(...position);
      this.scene.add(light);
    }
    this.camera.position.copy(directions.perspective).multiplyScalar(11);
    const canvas = this.renderer.domElement;
    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enableDamping = true;
    this.controls.minDistance = 3;
    this.controls.maxDistance = 36;
    this.controls.autoRotateSpeed = .65;
    this.controls.addEventListener('start', this.interactionStarted);
    this.controls.addEventListener('change', this.invalidate);
    canvas.addEventListener('pointerdown', this.pointerDown);
    canvas.addEventListener('pointerup', this.pointerUp);
    canvas.addEventListener('pointermove', this.pointerMove);
    canvas.addEventListener('pointerleave', this.clearHover);
    this.observer = new ResizeObserver(() => this.resize());
    this.observer.observe(host);
    this.resize();
    this.frame = requestAnimationFrame(this.animate);
  }

  private createOverlay() {
    this.overlay.className = 'projected-labels';
    this.overlay.setAttribute('aria-hidden', 'true');
    this.leaderSvg.classList.add('label-line');
    this.overlay.append(this.leaderSvg);
    for (const id of labelIds) {
      const text = document.createElement('div');
      text.className = 'projected-label';
      text.dataset.layer = id;
      const leader = document.createElementNS(ns, 'path');
      text.hidden = true;
      leader.style.display = 'none';
      this.overlay.append(text);
      this.leaderSvg.append(leader);
      this.labels.set(id, { text, leader });
    }
    this.tooltip.className = 'structure-tooltip';
    this.tooltip.hidden = true;
    this.gizmo.className = 'orientation-gizmo';
    this.gizmo.setAttribute('role', 'group');
    this.gizmo.setAttribute('aria-label', '三维视角方向');
    const axisSvg = document.createElementNS(ns, 'svg');
    axisSvg.setAttribute('viewBox', '0 0 76 76');
    axisSvg.setAttribute('aria-hidden', 'true');
    this.gizmo.append(axisSvg);
    for (const { axis, color, preset, label } of axes) {
      const path = document.createElementNS(ns, 'path');
      path.setAttribute('stroke', color);
      axisSvg.append(path);
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = axis.toUpperCase();
      button.style.color = color;
      button.title = label;
      button.setAttribute('aria-label', label);
      button.addEventListener('click', () => { this.onPreset(preset); this.fit(preset); });
      this.gizmo.append(button);
      this.gizmoAxes.push({ path, button });
    }
    this.host.append(this.overlay, this.tooltip, this.gizmo);
  }

  private resize() {
    const { clientWidth: width, clientHeight: height } = this.host;
    if (!width || !height) return;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    this.optics?.composer.setSize(width, height);
    this.leaderSvg.setAttribute('viewBox', `0 0 ${width} ${height}`);
    if (!this.sized) this.reset(true);
    else if (this.framedPreset && !this.options?.rotate) this.fit(this.framedPreset, true);
    this.sized = true;
    this.invalidate();
  }

  private invalidate = () => { this.dirty = true; };
  private framedPreset: CameraPreset | null = 'perspective';
  private interactionStarted = () => { this.framedPreset = null; this.flight = null; this.clearHover(); };
  private pointerDown = (event: PointerEvent) => { this.down.set(event.clientX, event.clientY); };
  private pointerUp = (event: PointerEvent) => {
    if (event.button === 0 && Math.hypot(event.clientX - this.down.x, event.clientY - this.down.y) <= 5) {
      this.select(this.pick(event.clientX, event.clientY));
    }
  };
  private pointerMove = (event: PointerEvent) => {
    if (event.pointerType !== 'mouse' || event.buttons || this.flight) return;
    this.pointer.set(event.clientX, event.clientY);
    this.hoverPending = true;
  };
  private clearHover = () => {
    this.hoverPending = false;
    this.tooltip.hidden = true;
    this.renderer.domElement.style.cursor = '';
  };

  private pick(x: number, y: number) {
    const { left, top, width, height } = this.host.getBoundingClientRect();
    if (!width || !height) return '';
    this.ray.setFromCamera(new T.Vector2((x - left) / width * 2 - 1, 1 - (y - top) / height * 2), this.camera);
    const meshes = (this.options?.layers ?? []).flatMap(layer =>
      layer.visible && !(layer.id === 'membrane' && this.options?.membrane === 0)
        ? this.geometry.get(layer.id)?.meshes ?? [] : [],
    );
    const hits = this.ray.intersectObjects(meshes, false);
    const hit = hits.find(entry => !['membrane', 'nucleus'].includes(entry.object.userData.layerId)) ?? hits[0];
    return (hit?.object.userData.layerId as string | undefined) ?? '';
  }

  private paintHover() {
    this.hoverPending = false;
    const id = this.pick(this.pointer.x, this.pointer.y);
    const layer = this.options?.layers.find(item => item.id === id);
    if (!layer) { this.clearHover(); return; }
    const bounds = this.host.getBoundingClientRect();
    this.tooltip.textContent = layer.name;
    this.tooltip.hidden = false;
    const x = Math.max(4, Math.min(this.pointer.x - bounds.left + 12, bounds.width - this.tooltip.offsetWidth - 4));
    const y = Math.max(4, Math.min(this.pointer.y - bounds.top + 12, bounds.height - this.tooltip.offsetHeight - 4));
    this.tooltip.style.transform = `translate3d(${x}px,${y}px,0)`;
    this.renderer.domElement.style.cursor = 'pointer';
  }

  private indexGeometry() {
    this.geometry.clear();
    const root = this.root;
    if (!root) return;
    root.updateMatrixWorld(true);
    const inverseRoot = root.matrixWorld.clone().invert();
    for (const id of labelIds) {
      const group = root.userData.groups[id] as T.Group;
      if (!group) continue;
      const meshes: T.Mesh[] = [], surface: T.Vector3[] = [];
      const bounds = new T.Box3();
      group.traverse(object => {
        if (!(object instanceof T.Mesh)) return;
        meshes.push(object);
        object.userData.layerId = id;
        const matrix = inverseRoot.clone().multiply(object.matrixWorld);
        object.geometry.computeBoundingBox();
        bounds.union(object.geometry.boundingBox!.clone().applyMatrix4(matrix));
        const positions = object.geometry.getAttribute('position');
        const step = Math.max(1, Math.floor(positions.count / (id === 'membrane' || id === 'nucleus' ? 84 : 12)));
        for (let i = 0; i < positions.count; i += step) {
          surface.push(new T.Vector3().fromBufferAttribute(positions, i).applyMatrix4(matrix));
        }
      });
      if (meshes.length) this.geometry.set(id, { meshes, bounds, surface });
    }
  }

  update(options: RenderOptions) {
    const first = !this.root;
    const geometryChanged = this.options?.base!==options.base || this.options?.loft!==options.loft || this.options?.scale !== options.scale || this.options.aspect !== options.aspect ||
      this.options.orientation !== options.orientation || this.options.stage !== options.stage;
    const rebuild = !this.options || this.options.loft!==options.loft || this.options.base!==options.base || this.options.stage !== options.stage || this.options.replication !== options.replication;
    this.options = options;
    this.renderer.toneMappingExposure = options.fluorescent ? .64 : .89;
    if (rebuild) {
      this.removeRoot();
      this.root = buildCell(options, this.textures,()=>this.invalidate());
      this.host.dataset.loft=String(!!options.loft?.contour.length);
      this.host.dataset.base=String(!!options.base);
      this.scene.add(this.root);
      this.indexGeometry();
      this.host.dataset.geometryBuilds = String(++this.builds);
      this.clearHover();
    } else if (this.root) {
      applyCellAppearance(this.root, options);
    }
    this.host.dataset.section=String(options.cut??100);
    if (first) this.reset(true);
    else if (geometryChanged && this.framedPreset && !options.rotate) this.fit(this.framedPreset);
    this.invalidate();
  }

  private animate = (now: number) => {
    this.frame = requestAnimationFrame(this.animate);
    if (document.hidden || !this.host.getClientRects().length) return;
    if (this.flight) this.moveAlongFlight(now);
    this.controls.autoRotate = !!this.options?.rotate && !this.flight;
    this.controls.update();
    if (this.root) {
      const motionEnabled = this.options?.motion && !this.reducedMotion.matches;
      this.motionStart = motionEnabled ? this.motionStart ?? now : null;
      const time = this.motionStart === null ? 0 : (now - this.motionStart) * .001;
      if (cellMotion(this.root, time)) this.invalidate();
    }
    if (this.dirty) this.draw();
    if (this.hoverPending) this.paintHover();
  };

  private fluorescenceComposer() {
    if (!this.optics && this.renderer.extensions.has('EXT_color_buffer_float')) {
      const size = this.renderer.getSize(new T.Vector2()), ratio = this.renderer.getPixelRatio();
      const buffer = new T.WebGLRenderTarget(size.x * ratio, size.y * ratio, {
        type: T.HalfFloatType, samples: Math.min(4, this.renderer.capabilities.maxSamples),
      });
      const composer = new EffectComposer(this.renderer, buffer);
      const bloom = new UnrealBloomPass(size, .28, .49, .56);
      const output = new OutputPass();
      composer.addPass(new RenderPass(this.scene, this.camera));
      composer.addPass(bloom);
      composer.addPass(output);
      composer.setSize(size.x, size.y);
      this.optics = { composer, bloom, output };
    }
    return this.optics?.composer;
  }

  private render(allowBloom: boolean) {
    this.renderer.info.reset();
    const composer = allowBloom && this.options?.fluorescent ? this.fluorescenceComposer() : null;
    if (composer) {
      const background = this.scene.background;
      this.scene.background = background ?? this.darkField;
      try {
        composer.render();
      } finally {
        this.scene.background = background;
      }
    } else {
      this.renderer.render(this.scene, this.camera);
    }
    this.host.dataset.renderPass = composer ? 'bloom' : 'direct';
    this.host.dataset.drawCalls = String(this.renderer.info.render.calls);
  }

  private draw() {
    this.render(true);
    this.updateLabels();
    this.updateGizmo();
    this.dirty = false;
  }

  private fly(target: T.Vector3, direction: T.Vector3, distance: number, immediate = false) {
    distance = T.MathUtils.clamp(distance, this.controls.minDistance, this.controls.maxDistance);
    this.clearHover();
    if (immediate || this.reducedMotion.matches) {
      this.flight = null;
      this.controls.target.copy(target);
      this.camera.position.copy(target).addScaledVector(direction, distance);
      this.controls.update();
      this.invalidate();
      return;
    }
    const offset = this.camera.position.clone().sub(this.controls.target);
    const startDistance = offset.length();
    const startDirection = offset.normalize();
    this.flight = {
      start: performance.now(), from: this.controls.target.clone(), to: target.clone(),
      direction: startDirection, rotation: new T.Quaternion().setFromUnitVectors(startDirection, direction),
      startDistance, distance,
    };
  }

  private moveAlongFlight(now: number) {
    const flight = this.flight!;
    const fraction = this.reducedMotion.matches ? 1 : T.MathUtils.clamp((now - flight.start) / 350, 0, 1);
    const t = fraction * fraction * (3 - 2 * fraction);
    const offset = flight.direction.clone().applyQuaternion(new T.Quaternion().slerp(flight.rotation, t));
    this.controls.target.lerpVectors(flight.from, flight.to, t);
    this.camera.position.copy(this.controls.target)
      .addScaledVector(offset, T.MathUtils.lerp(flight.startDistance, flight.distance, t));
    if (fraction === 1) this.flight = null;
    this.invalidate();
  }

  reset(immediate = false) { this.fit('perspective', immediate); }

  fit(preset: CameraPreset = 'perspective', immediate = false) {
    if (!this.root) return;
    this.framedPreset = preset;
    const meshes=this.geometry.get('membrane')!.meshes;
    const plane=this.root.getObjectByName('microscopy');
    this.frameMeshes(plane instanceof T.Mesh?[...meshes,plane]:meshes,new T.Vector3(), directions[preset], immediate);
  }

  // Fit the projected surface in both axes, accounting for each vertex's depth.
  private frameMeshes(meshes: T.Mesh[], target: T.Vector3, eye: T.Vector3, immediate: boolean) {
    this.root?.updateMatrixWorld(true);
    const right = new T.Vector3().crossVectors(this.camera.up, eye).normalize();
    const up = new T.Vector3().crossVectors(eye, right);
    const padding = 1.16 / Math.tan(T.MathUtils.degToRad(this.camera.fov / 2));
    const p = new T.Vector3();
    let distance = 0;
    for (const mesh of meshes) {
      const positions = mesh.geometry.getAttribute('position');
      for (let i = 0; i < positions.count; i++) {
        p.fromBufferAttribute(positions, i).applyMatrix4(mesh.matrixWorld).sub(target);
        const extent = Math.max(Math.abs(p.dot(right)) / this.camera.aspect, Math.abs(p.dot(up)));
        distance = Math.max(distance, p.dot(eye) + extent * padding);
      }
    }
    this.fly(target, eye, distance, immediate);
  }

  zoom(factor: number) {
    this.framedPreset = null;
    const offset = this.camera.position.clone().sub(this.controls.target);
    const distance = (this.flight?.distance ?? offset.length()) * factor;
    this.fly(this.controls.target, offset.normalize(), distance);
  }

  focus(id: string) {
    const group = this.root?.userData.groups[id] as T.Group | undefined;
    if (!group?.visible || !this.geometry.has(id)) return;
    const bounds = new T.Box3().setFromObject(group);
    const direction = this.camera.position.clone().sub(this.controls.target).normalize();
    this.framedPreset = null;
    this.frameMeshes(this.geometry.get(id)!.meshes, bounds.getCenter(new T.Vector3()), direction, false);
  }

  private updateGizmo() {
    const orientation = this.camera.quaternion.clone().invert();
    axes.forEach(({ axis }, i) => {
      const direction = new T.Vector3();
      direction[axis] = 1;
      direction.applyQuaternion(orientation);
      const x = 38 + direction.x * 24, y = 38 - direction.y * 24;
      const { path, button } = this.gizmoAxes[i];
      path.setAttribute('d', `M38 38 L${x.toFixed(2)} ${y.toFixed(2)}`);
      path.setAttribute('opacity', String(direction.z < -.01 ? .45 : .9));
      button.style.transform = `translate(${x - 9}px,${y - 9}px)`;
      button.style.zIndex = String(2 + Math.round(direction.z + 1));
    });
  }

  private labelPoints(width: number, height: number): Label[] {
    const root = this.root;
    if (!root || !this.options?.labels || !width || !height) return [];
    root.updateMatrixWorld(true);
    const cameraLocal = root.worldToLocal(this.camera.position.clone());
    const localRight = new T.Vector3(1, 0, 0).applyQuaternion(this.camera.quaternion)
      .transformDirection(root.matrixWorld.clone().invert());
    const point = new T.Vector3();
    const labels: Label[] = [];
    for (const layer of this.options.layers) {
      const geometry = this.geometry.get(layer.id);
      if (!layer.visible || !geometry) continue;
      const side = labels.length % 2 ? -1 : 1;
      const center = geometry.bounds.getCenter(new T.Vector3());
      const towardEye = cameraLocal.clone().sub(center).normalize().addScaledVector(localRight, side * .58);
      let anchor = geometry.surface[0], score = -Infinity;
      for (const sample of geometry.surface) {
        const merit = point.subVectors(sample, center).dot(towardEye);
        if (merit > score) { anchor = sample; score = merit; }
      }
      point.copy(anchor).applyMatrix4(root.matrixWorld).project(this.camera);
      if (Math.abs(point.x) > 1 || Math.abs(point.y) > 1 || Math.abs(point.z) > 1) continue;
      const x = (point.x + 1) * width / 2, y = (1 - point.y) * height / 2;
      labels.push({
        id: layer.id, name: layer.name, side, x, y,
        tx: side < 0 ? width * .045 : width * .70,
        ty: T.MathUtils.clamp(y - height * .06, height * .09, height * .79),
      });
    }
    for (const side of [-1, 1]) {
      const column = labels.filter(label => label.side === side).sort((a, b) => a.ty - b.ty);
      for (let i = 1; i < column.length; i++) column[i].ty = Math.max(column[i].ty, column[i - 1].ty + height * .073);
    }
    return labels;
  }

  private updateLabels() {
    if (!this.options?.labels) {
      this.overlay.hidden = true;
      return;
    }
    this.overlay.hidden = false;
    const visible = new Set<string>();
    for (const label of this.labelPoints(this.host.clientWidth, this.host.clientHeight)) {
      const element = this.labels.get(label.id)!;
      visible.add(label.id);
      element.text.hidden = false;
      element.leader.style.display = '';
      if (element.text.textContent !== label.name) element.text.textContent = label.name;
      const x = Math.round(label.tx), y = Math.round(label.ty);
      element.text.style.transform = `translate3d(${x}px,${y}px,0)`;
      element.leader.setAttribute('d', `M${label.x.toFixed(1)} ${label.y.toFixed(1)} L${x} ${y + 10}`);
    }
    for (const [id, element] of this.labels) {
      if (visible.has(id)) continue;
      element.text.hidden = true;
      element.leader.style.display = 'none';
    }
  }

  async png(width: number, background: string) {
    const old = this.renderer.getSize(new T.Vector2());
    const ratio = this.renderer.getPixelRatio(), oldBackground = this.scene.background;
    const height = Math.round(width * old.y / old.x);
    const exportColor = background === 'transparent' ? null : new T.Color(background);
    const useBloom = exportColor !== null && exportColor.getHSL({ h: 0, s: 0, l: 0 }).l < .16;
    const composer = useBloom && this.options?.fluorescent ? this.fluorescenceComposer() : null;
    let url: string;
    try {
      this.scene.background = exportColor;
      this.renderer.setPixelRatio(1);
      this.renderer.setSize(width, height, false);
      composer?.setPixelRatio(1);
      composer?.setSize(width, height);
      this.render(useBloom);
      url = this.renderer.domElement.toDataURL('image/png');
    } finally {
      this.scene.background = oldBackground;
      this.renderer.setPixelRatio(ratio);
      this.renderer.setSize(old.x, old.y, false);
      composer?.setSize(old.x, old.y);
      composer?.setPixelRatio(ratio);
      this.invalidate();
    }
    const labels = this.labelPoints(width, height);
    if (!labels.length) return url;
    const image = new Image();
    image.src = url;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = width; canvas.height = height;
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(image, 0, 0);
    const darkInk = background === '#ffffff';
    const text = darkInk ? '#142232' : '#f1f6fc';
    const font = Math.max(13, Math.round(width / 88));
    const pad = Math.round(font * .35);
    ctx.lineWidth = width / 850;
    ctx.font = `${font}px sans-serif`;
    for (const label of labels) {
      ctx.strokeStyle = darkInk ? '#293f55' : '#c8ddf2';
      ctx.beginPath();
      ctx.moveTo(label.x, label.y);
      ctx.lineTo(label.tx, label.ty + font * .5);
      ctx.stroke();
      ctx.fillStyle = darkInk ? '#fffffff2' : '#142130ee';
      ctx.fillRect(label.tx - pad, label.ty - pad, ctx.measureText(label.name).width + 2 * pad, font + 2 * pad);
      ctx.fillStyle = text;
      ctx.fillText(label.name, label.tx, label.ty + font * .78);
    }
    return canvas.toDataURL('image/png');
  }

  private removeRoot() {
    if (!this.root) return;
    this.scene.remove(this.root);
    dispose(this.root);
    this.root = null;
  }

  destroy() {
    cancelAnimationFrame(this.frame);
    this.observer.disconnect();
    this.controls.dispose();
    const canvas = this.renderer.domElement;
    canvas.removeEventListener('pointerdown', this.pointerDown);
    canvas.removeEventListener('pointerup', this.pointerUp);
    canvas.removeEventListener('pointermove', this.pointerMove);
    canvas.removeEventListener('pointerleave', this.clearHover);
    this.removeRoot();
    this.textures.dispose();
    this.optics?.bloom.dispose();
    this.optics?.output.dispose();
    this.optics?.composer.dispose();
    this.env.dispose();
    this.pmrem.dispose();
    this.renderer.dispose();
    canvas.remove();
    this.overlay.remove();
    this.tooltip.remove();
    this.gizmo.remove();
  }
}
