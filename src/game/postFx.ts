import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';

/**
 * Lightweight 5-tap Robust Contrast-Adaptive Sharpening (RCAS) pass (FSR/DLSS style)
 * without expensive multi-pass bloom or MSAA HalfFloat render targets.
 * Operates in perceptual sRGB space right after OutputPass (ACESFilmic).
 */
const RCAS_SHADER = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    uTexelSize: { value: new THREE.Vector2(1 / 1280, 1 / 720) },
    uSharpness: { value: 0.38 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform vec2 uTexelSize;
    uniform float uSharpness;
    varying vec2 vUv;

    void main() {
      vec3 c = texture2D(tDiffuse, vUv).rgb;
      vec3 n = texture2D(tDiffuse, vUv + vec2(0.0, uTexelSize.y)).rgb;
      vec3 s = texture2D(tDiffuse, vUv - vec2(0.0, uTexelSize.y)).rgb;
      vec3 e = texture2D(tDiffuse, vUv + vec2(uTexelSize.x, 0.0)).rgb;
      vec3 w = texture2D(tDiffuse, vUv - vec2(uTexelSize.x, 0.0)).rgb;

      vec3 mn = min(c, min(min(n, s), min(e, w)));
      vec3 mx = max(c, max(max(n, s), max(e, w)));
      vec3 amp = sqrt(clamp(min(mn, 1.0 - mx) / max(mx, vec3(0.001)), 0.0, 1.0));
      vec3 wt = -amp * (uSharpness * 0.24);

      vec3 sharp = clamp((c + (n + s + e + w) * wt) / (1.0 + 4.0 * wt), 0.0, 1.0);
      gl_FragColor = vec4(sharp, 1.0);
    }
  `,
};

export interface PostFxPipeline {
  composer: EffectComposer;
  rcasPass: ShaderPass;
  render: (rawDt: number) => void;
  resize: (width: number, height: number) => void;
  dispose: () => void;
}

/**
 * Desktop-only lightweight sharpening pipeline with adaptive DRS (zero bloom/MSAA stalls).
 * Mobile GPUs bypass this entirely and render directly through WebGL2 ACESFilmic for 60 FPS.
 */
export function createPostFxPipeline(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.PerspectiveCamera,
  width: number,
  height: number,
): PostFxPipeline {
  const maxDpr = Math.min(window.devicePixelRatio || 1, 1.5);
  const minScale = 0.78;
  let currentScale = maxDpr;
  let emaFrameMs = 16.6;
  let adjustCooldown = 0;

  const rtWidth = Math.max(1, Math.round(width * currentScale));
  const rtHeight = Math.max(1, Math.round(height * currentScale));
  const renderTarget = new THREE.WebGLRenderTarget(rtWidth, rtHeight, {
    type: THREE.UnsignedByteType,
  });

  const composer = new EffectComposer(renderer, renderTarget);
  composer.setPixelRatio(1);
  composer.setSize(rtWidth, rtHeight);

  const renderPass = new RenderPass(scene, camera);
  composer.addPass(renderPass);

  const outputPass = new OutputPass();
  composer.addPass(outputPass);

  const rcasPass = new ShaderPass(RCAS_SHADER);
  rcasPass.uniforms.uTexelSize.value.set(1 / rtWidth, 1 / rtHeight);
  composer.addPass(rcasPass);

  let logicalW = width;
  let logicalH = height;

  const applyScale = (w: number, h: number, scale: number) => {
    const pw = Math.max(1, Math.round(w * scale));
    const ph = Math.max(1, Math.round(h * scale));
    composer.setPixelRatio(1);
    composer.setSize(pw, ph);
    rcasPass.uniforms.uTexelSize.value.set(1 / pw, 1 / ph);
    const boost = Math.max(0, (maxDpr - scale) / Math.max(0.1, maxDpr - minScale));
    rcasPass.uniforms.uSharpness.value = 0.38 + boost * 0.3;
  };

  return {
    composer,
    rcasPass,
    render: (rawDt: number) => {
      const frameMs = Math.min(100, Math.max(1, rawDt * 1000));
      emaFrameMs = emaFrameMs * 0.92 + frameMs * 0.08;
      adjustCooldown -= rawDt;
      if (adjustCooldown <= 0) {
        let nextScale = currentScale;
        if (emaFrameMs > 24 && currentScale > minScale) {
          nextScale = Math.max(minScale, currentScale - 0.14);
        } else if (emaFrameMs < 17.5 && currentScale < maxDpr) {
          nextScale = Math.min(maxDpr, currentScale + 0.08);
        }
        if (Math.abs(nextScale - currentScale) > 0.02) {
          currentScale = nextScale;
          applyScale(logicalW, logicalH, currentScale);
          adjustCooldown = 1.0;
        } else {
          adjustCooldown = 0.6;
        }
      }
      composer.render();
    },
    resize: (w: number, h: number) => {
      logicalW = Math.max(1, w);
      logicalH = Math.max(1, h);
      applyScale(logicalW, logicalH, currentScale);
    },
    dispose: () => {
      rcasPass.dispose();
      outputPass.dispose();
      renderTarget.dispose();
      composer.dispose();
    },
  };
}
