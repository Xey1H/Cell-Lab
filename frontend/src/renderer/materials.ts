import * as T from 'three';

function microTexture() {
  const size = 256;
  const pixels = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    const v = y * Math.PI * 2 / size;
    for (let x = 0; x < size; x++) {
      const u = x * Math.PI * 2 / size;
      const grain = Math.sin(43 * u + 17 * v + Math.cos(7 * v))
        * Math.cos(19 * u - 37 * v + Math.sin(11 * u));
      const folds = Math.sin(14 * u + 5 * v + 1.8 * Math.sin(3 * v + 2 * u));
      const pores = Math.pow(Math.max(0, Math.cos(26 * u - 8 * v) * Math.cos(6 * u + 27 * v)), 6);
      const value = 152 + 23 * grain + 13 * folds - 33 * pores;
      const i = (y * size + x) * 4;
      pixels.set([value, value, value, 255], i);
    }
  }
  const texture = new T.DataTexture(pixels, size, size);
  texture.wrapS = texture.wrapT = T.RepeatWrapping;
  texture.magFilter = T.LinearFilter;
  texture.minFilter = T.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

function softPoint() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  const fade = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  fade.addColorStop(0, 'white');
  fade.addColorStop(.36, 'rgba(255,255,255,.53)');
  fade.addColorStop(.74, 'rgba(255,255,255,.10)');
  fade.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, 64, 64);
  return new T.CanvasTexture(canvas);
}

export function createCellTextures() {
  const micro = microTexture(), point = softPoint();
  return { micro, point, dispose: () => { micro.dispose(); point.dispose(); } };
}
export type CellTextures = ReturnType<typeof createCellTextures>;
export type CellClock = { value: number };

const beforeOutput = '#include <opaque_fragment>';
const wrapLighting = T.ShaderChunk.lights_physical_pars_fragment.replace(
  'reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseContribution );',
  `float wrapDiffuse = saturate( ( dot( geometryNormal, directLight.direction ) + 0.24 ) / 1.24 );
  reflectedLight.directDiffuse += wrapDiffuse * directLight.color * BRDF_Lambert( material.diffuseContribution );`,
);
const edge = 'pow(1.0 - abs(dot(normalize(normal), normalize(vViewPosition))), 2.15)';

export function tissue(material: T.MeshStandardMaterial) {
  material.onBeforeCompile = shader => {
    // Express depth relative to the layer origin, independent of camera zoom.
    shader.vertexShader = 'varying float layerDepth;\n' + shader.vertexShader.replace(
      '#include <project_vertex>',
      `#include <project_vertex>
       layerDepth = (mvPosition.z - modelViewMatrix[3].z) / max(length(modelViewMatrix[2].xyz), 0.01);`,
    );
    shader.fragmentShader = 'varying float layerDepth;\n' + shader.fragmentShader
      .replace('#include <lights_physical_pars_fragment>', wrapLighting)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        #ifdef USE_COLOR
          totalEmissiveRadiance *= vColor.rgb;
        #endif`)
      .replace(beforeOutput, `
        float foreground = smoothstep(-1.9, 1.65, layerDepth);
        float facing = saturate(dot(normal, normalize(vec3(-0.58, 0.74, 0.36))));
        outgoingLight *= mix(vec3(0.29,0.38,0.48), vec3(1.0), foreground) * (0.70 + 0.45 * facing);
        outgoingLight += diffuseColor.rgb * (0.035 + 0.64 * ${edge});
        ${beforeOutput}`);
  };
  material.customProgramCacheKey = () => 'cell-tissue';
  return material;
}

export function film(kind: 'cell' | 'nucleus' | 'mitochondria', back: boolean, clock: CellClock, texture: T.Texture) {
  const material = new T.MeshPhysicalMaterial({
    transparent: true, depthWrite: false, side: back ? T.BackSide : T.FrontSide,
    roughness: kind === 'mitochondria' ? .49 : .43,
    clearcoat: back ? 0 : .27, clearcoatRoughness: .46, envMapIntensity: back ? .06 : .18,
    bumpMap: kind === 'nucleus' ? texture : null, bumpScale: .006,
  });
  material.onBeforeCompile = shader => {
    if (kind === 'cell') {
      shader.uniforms.cellTime = clock;
      shader.vertexShader = 'uniform float cellTime;\n' + shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        float wave = sin(position.x * 3.1 + position.y * 2.2 + cellTime) *
                     sin(position.z * 2.8 - position.y * 2.1 - cellTime * 0.72);
        float still = sin(position.x * 3.1 + position.y * 2.2) *
                      sin(position.z * 2.8 - position.y * 2.1);
        transformed += normal * (wave - still) * 0.039;`,
      );
    }
    const opacity = back ? '0.65 + 0.82 * rim'
      : kind === 'mitochondria' ? '0.44 + 0.66 * rim' : '0.12 + rim + 4.0 * lip + 1.15 * sheen + 1.28 * band';
    const tint = kind === 'mitochondria' ? '0.46 + 0.67 * rim'
      : back ? '0.19 + 0.43 * rim' : '0.33 + 0.68 * rim + 2.7 * lip + 2.5 * sheen + 1.35 * band';
    shader.fragmentShader = shader.fragmentShader.replace(beforeOutput, `
      float rim = ${edge};
      float lip = rim * rim * rim;
      float band = exp(-240.0 * (rim - 0.48) * (rim - 0.48)) * (0.25 + 0.75 * abs(normal.y));
      vec3 reflected = reflect(-normalize(vViewPosition), normal);
      float sheen = pow(saturate(dot(reflected, normalize(vec3(-0.54, 0.75, -0.39)))), 10.0)
                  + 0.45 * pow(saturate(dot(reflected, normalize(vec3(0.73, -0.47, -0.52)))), 14.0);
      outgoingLight = mix(outgoingLight, diffuseColor.rgb * (${tint}), ${kind === 'mitochondria' ? '0.52' : '0.84'});
      diffuseColor.a = saturate(diffuseColor.a * (${opacity}));
      ${beforeOutput}
    `);
  };
  material.customProgramCacheKey = () => `cell-film-${kind}-${back}`;
  return material;
}
