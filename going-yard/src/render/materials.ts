import * as THREE from "three";

/** Shared animation clock for every shader. */
export const uTime = { value: 0 };

const CURVE = "0.00034";
/**
 * Bend the world down with distance. One edit to Three's projection chunk curves every built-in
 * material the same way. Shadow depth passes keep the original chunk.
 */
const original = THREE.ShaderChunk.project_vertex;
for (const lib of [THREE.ShaderLib.depth, THREE.ShaderLib.distance ?? null]) {
  if (lib) lib.vertexShader = lib.vertexShader.replace("#include <project_vertex>", original);
}
THREE.ShaderChunk.project_vertex = original.replace(
  "gl_Position = projectionMatrix * mvPosition;",
  /* glsl */ `
  {
    vec3 upV = normalize( ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz );
    vec3 flat_ = mvPosition.xyz - upV * dot( mvPosition.xyz, upV );
    float d2 = dot( flat_, flat_ );
    mvPosition.xyz -= upV * d2 * ${CURVE};
  }
  gl_Position = projectionMatrix * mvPosition;`,
);
export const CURVATURE = Number(CURVE);

/** Vertex-coloured, instanced scenery. The `glow` attribute makes chosen faces emit their colour. */
export function makePropMaterial(): THREE.MeshLambertMaterial {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nattribute float glow;\nvarying float vGlow;\nvarying float vBase;",
      )
      .replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nvGlow = glow;\nvBase = position.y;",
      );
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying float vGlow;\nvarying float vBase;")
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        diffuseColor.rgb *= mix( mix( 0.72, 1.0, smoothstep( -0.2, 1.6, vBase ) ), 1.0, step( 0.01, vGlow ) );
        totalEmissiveRadiance += diffuseColor.rgb * vGlow;
        diffuseColor.rgb *= 1.0 - vGlow * 0.6;`,
      );
  };
  return m;
}

/** Ink outline: the mesh again, inside out and pushed along its normals. */
export function makeInk(
  width: number,
  color = 0x1b2036,
  relative = false,
): THREE.MeshBasicMaterial {
  const m = new THREE.MeshBasicMaterial({ color, side: THREE.BackSide });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace(
      "#include <project_vertex>",
      `mat3 inkN = mat3( modelMatrix );
       vec3 inkS = ${relative ? "vec3( 1.0 )" : "vec3( length( inkN[0] ), length( inkN[1] ), length( inkN[2] ) )"};
       transformed += normalize( normal ) * ${width.toFixed(4)} / inkS;
       #include <project_vertex>`,
    );
  };
  m.customProgramCacheKey = () => "ink" + width + relative;
  return m;
}

let ramp: THREE.DataTexture | null = null;
export function toon(
  color: number,
  emissive = 0,
  side: THREE.Side = THREE.FrontSide,
): THREE.MeshToonMaterial {
  if (!ramp) {
    ramp = new THREE.DataTexture(new Uint8Array([120, 178, 232, 232]), 4, 1, THREE.RedFormat);
    ramp.needsUpdate = true;
  }
  return new THREE.MeshToonMaterial({ color, emissive, gradientMap: ramp, side });
}
