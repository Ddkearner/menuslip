import { useEffect, useRef, useState } from 'react';
import type { MotionValue } from 'motion/react';

interface ChromaticWebGLHeroProps {
  daylight: MotionValue<number>;
  className?: string;
  variant?: 'card' | 'ambient';
}

const VERTEX_SHADER = `
  attribute vec2 a_position;
  varying vec2 v_uv;
  void main() {
    v_uv = a_position * 0.5 + 0.5;
    gl_Position = vec4(a_position, 0.0, 1.0);
  }
`;

/**
 * Chromatic diffusion fragment shader inspired by backlit translucent petals
 * in deep obsidian night (#07131C) morphing smoothly into stippled silver-mist
 * daylight (#DCE3EC) with warm coral-peach, iris-violet, and cerulean dispersion.
 * Controlled turbulence keeps the composition calm (~CHAOS 15).
 */
const FRAGMENT_SHADER = `
  precision mediump float;

  varying vec2 v_uv;
  uniform vec2 u_resolution;
  uniform float u_time;
  uniform vec2 u_pointer;
  uniform float u_daylight;
  uniform float u_ambient;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash(i);
    float b = hash(i + vec2(1.0, 0.0));
    float c = hash(i + vec2(0.0, 1.0));
    float d = hash(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float amp = 0.5;
    mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
    for (int i = 0; i < 4; i++) {
      v += amp * noise(p);
      p = rot * p * 1.95;
      amp *= 0.5;
    }
    return v;
  }

  void main() {
    vec2 uv = v_uv;
    float aspect = u_resolution.x / max(u_resolution.y, 1.0);
    vec2 p = vec2((uv.x - 0.5) * aspect, uv.y - 0.5);
    vec2 ptr = vec2((u_pointer.x - 0.5) * aspect, u_pointer.y - 0.5);

    float t = u_time * 0.14;

    // Gentle low-chaos organic domain warp (~15% drift)
    vec2 q = vec2(
      fbm(p * 1.6 + vec2(t * 0.8, -t * 0.35)),
      fbm(p * 1.6 + vec2(-t * 0.45, t * 0.65) + 4.1)
    );
    vec2 w = p + (q - 0.5) * 0.42 - ptr * 0.10;

    // Primary luminous petal / veil geometry
    float d1 = length((w - vec2(-0.14, 0.06)) * vec2(1.35, 0.92));
    float d2 = length((w - vec2(0.18, -0.05)) * vec2(1.15, 1.25));
    float d3 = length((w - vec2(-0.02, -0.22)) * vec2(0.95, 1.45));

    // Fine directional caustic ridges reminiscent of translucent petal veins
    float arc = sin(w.x * 5.2 + q.y * 2.8 + t * 0.9) * 0.5 + 0.5;
    float arc2 = cos(w.y * 4.6 - q.x * 2.5 - t * 0.7) * 0.5 + 0.5;

    float veilCoral = exp(-d1 * 3.1) * (0.75 + 0.45 * arc);
    float veilViolet = exp(-d2 * 2.7) * (0.78 + 0.40 * arc2);
    float veilCyan = exp(-d3 * 2.9) * (0.70 + 0.42 * arc);

    // Subtle crisp edge highlight on the night veil
    float rim = exp(-pow(abs(d1 - 0.30) * 10.5, 1.6)) * 0.48
              + exp(-pow(abs(d2 - 0.28) * 10.5, 1.6)) * 0.42;

    // Chromatic palette derived from reference imagery
    vec3 nightBase = vec3(0.027, 0.055, 0.090);     // #070E17 deep obsidian
    vec3 dayBase   = vec3(0.867, 0.890, 0.922);     // #DDE3EB cool silver mist
    vec3 coral     = vec3(1.000, 0.620, 0.455);     // warm backlit peach-coral
    vec3 violet    = vec3(0.555, 0.425, 0.975);     // soft iris-periwinkle
    vec3 cobalt    = vec3(0.200, 0.470, 0.960);     // brand cobalt resonance
    vec3 cyan      = vec3(0.320, 0.750, 0.910);     // glacial cerulean
    vec3 cream     = vec3(1.000, 0.910, 0.830);     // pale warm inner glow

    // Night composition: deep stillness with translucent backlit chromatic bloom
    vec3 nightCol = nightBase;
    nightCol += coral * veilCoral * 0.82;
    nightCol += violet * veilViolet * 0.86;
    nightCol += cyan * veilCyan * 0.78;
    nightCol += cobalt * rim * 0.46;
    nightCol += cream * pow(clamp(veilCoral * veilViolet * 2.2, 0.0, 1.0), 1.4) * 0.72;

    // Day composition: airy silver mist with soft diffused chromatic spectrum
    vec3 dayCol = dayBase;
    dayCol = mix(dayCol, coral, clamp(veilCoral * 0.48, 0.0, 0.55));
    dayCol = mix(dayCol, violet, clamp(veilViolet * 0.44, 0.0, 0.52));
    dayCol = mix(dayCol, cyan, clamp(veilCyan * 0.46, 0.0, 0.52));
    dayCol = mix(dayCol, cobalt, clamp(rim * 0.20, 0.0, 0.26));

    // Ambient background variant stays extra quiet so foreground text stays effortless to read
    float intensity = mix(1.0, 0.38, u_ambient);
    vec3 col = mix(mix(nightBase, nightCol, intensity), mix(dayBase, dayCol, intensity), u_daylight);

    // Fine stippled chromatic diffusion grain (matches tactile editorial reference)
    float grainSeed = hash(uv * u_resolution * 0.72 + fract(u_time * 0.37) * 91.7);
    float edgeMask = clamp(veilCoral + veilViolet + veilCyan, 0.12, 1.0);
    float grainStrength = mix(0.055, 0.028, u_ambient) * edgeMask;
    col += (grainSeed - 0.5) * grainStrength;

    // Soft vignette on card variant
    float vig = 1.0 - smoothstep(0.45, 1.05, length(p * vec2(0.85, 0.78)));
    col = mix(col, col * mix(0.76, 1.0, vig), (1.0 - u_ambient) * (1.0 - u_daylight * 0.75));

    gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
  }
`;

function compileShader(
  gl: WebGLRenderingContext,
  type: number,
  source: string
): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

export function ChromaticWebGLHero({
  daylight,
  className = '',
  variant = 'card',
}: ChromaticWebGLHeroProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [fallback, setFallback] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    let gl: WebGLRenderingContext | null = null;
    try {
      gl = (canvas.getContext('webgl', {
        alpha: false,
        antialias: false,
        depth: false,
        stencil: false,
        powerPreference: 'low-power',
      }) ||
        canvas.getContext('experimental-webgl')) as WebGLRenderingContext | null;
    } catch {
      gl = null;
    }

    if (!gl) {
      setFallback(true);
      return;
    }

    const vs = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
    if (!vs || !fs) {
      setFallback(true);
      return;
    }

    const program = gl.createProgram();
    if (!program) {
      setFallback(true);
      return;
    }
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      setFallback(true);
      return;
    }

    gl.useProgram(program);

    const posBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, posBuffer);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW
    );

    const posLoc = gl.getAttribLocation(program, 'a_position');
    gl.enableVertexAttribArray(posLoc);
    gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

    const resLoc = gl.getUniformLocation(program, 'u_resolution');
    const timeLoc = gl.getUniformLocation(program, 'u_time');
    const ptrLoc = gl.getUniformLocation(program, 'u_pointer');
    const dayLoc = gl.getUniformLocation(program, 'u_daylight');
    const ambLoc = gl.getUniformLocation(program, 'u_ambient');

    gl.uniform1f(ambLoc, variant === 'ambient' ? 1.0 : 0.0);

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let rafId = 0;
    let width = 1;
    let height = 1;
    let currentDay = daylight.get();
    const targetPtr = { x: 0.52, y: 0.48 };
    const smoothPtr = { x: 0.52, y: 0.48 };
    const startTime = performance.now();

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, variant === 'ambient' ? 1.0 : 1.5);
      width = Math.max(1, Math.floor(rect.width * dpr));
      height = Math.max(1, Math.floor(rect.height * dpr));
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
        gl?.viewport(0, 0, width, height);
      }
    };

    const drawFrame = (now: number) => {
      if (!gl) return;
      smoothPtr.x += (targetPtr.x - smoothPtr.x) * 0.06;
      smoothPtr.y += (targetPtr.y - smoothPtr.y) * 0.06;
      const elapsed = prefersReduced ? 4.2 : (now - startTime) * 0.001;
      gl.uniform2f(resLoc, width, height);
      gl.uniform1f(timeLoc, elapsed);
      gl.uniform2f(ptrLoc, smoothPtr.x, smoothPtr.y);
      gl.uniform1f(dayLoc, currentDay);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    };

    const unsubDay = daylight.on('change', (v) => {
      currentDay = v;
      if (prefersReduced) {
        drawFrame(performance.now());
      }
    });

    const onPointerMove = (e: PointerEvent) => {
      if (prefersReduced) return;
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      targetPtr.x = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
      targetPtr.y = Math.min(1, Math.max(0, 1 - (e.clientY - rect.top) / rect.height));
    };

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setFallback(true);
    };

    resize();
    drawFrame(performance.now());

    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    canvas.addEventListener('webglcontextlost', onContextLost);

    if (!prefersReduced) {
      const tick = (now: number) => {
        drawFrame(now);
        rafId = window.requestAnimationFrame(tick);
      };
      rafId = window.requestAnimationFrame(tick);
    }

    return () => {
      unsubDay();
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      gl?.deleteBuffer(posBuffer);
      gl?.deleteProgram(program);
      gl?.deleteShader(vs);
      gl?.deleteShader(fs);
    };
  }, [daylight, variant]);

  if (fallback) {
    return (
      <div
        aria-hidden="true"
        className={`ms-grain-fallback ${className}`}
        style={{
          background:
            variant === 'ambient'
              ? 'radial-gradient(65% 55% at 72% 38%, rgba(139,142,247,0.22), rgba(255,158,116,0.12) 45%, transparent 80%)'
              : 'radial-gradient(80% 70% at 32% 45%, rgba(255,168,122,0.72), transparent 62%), radial-gradient(75% 70% at 70% 56%, rgba(139,142,247,0.76), transparent 62%), radial-gradient(70% 70% at 52% 82%, rgba(70,181,234,0.68), transparent 65%), #07131C',
        }}
      />
    );
  }

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`block h-full w-full ${className}`}
    />
  );
}
