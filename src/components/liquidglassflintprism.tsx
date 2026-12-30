// Flint Prism — Real WebGL2 Optical Refraction Lens
// Created with Interference by Deepak
// Zero external dependencies. Pass any image URL as backgroundSrc.

import { useEffect, useRef } from 'react';

const VERT = "#version 300 es\nprecision highp float;\nin vec2 aPosition;\nout vec2 vUv;\nvoid main() {\n  vUv = aPosition * 0.5 + 0.5;\n  gl_Position = vec4(aPosition, 0.0, 1.0);\n}\n";
const FRAG = "#version 300 es\nprecision highp float;\n\nin vec2 vUv;\nout vec4 fragColor;\n\nuniform sampler2D uBg;\nuniform vec2 uResolution;\nuniform vec2 uTexSize;\nuniform vec2 uCenter; // px\nuniform vec2 uHalfSize; // px\nuniform float uRadius; // px\nuniform int uProfile;\nuniform float uIor;\nuniform float uBezel; // px\nuniform float uRefraction; // 0..1\nuniform float uZoom; // 0.5..2.2\nuniform float uDispersion; // 0..1\nuniform float uFrost; // 0..24 px\nuniform float uSpecular; // 0..1\nuniform float uRimGlow; // 0..1\nuniform float uShadow; // 0..1\nuniform vec3 uTint;\nuniform float uTintAmount; // 0..1\nuniform float uDichroic; // 0..1\nuniform float uRibCount;\nuniform float uRippleMotion; // 0..1\nuniform float uTime;\nuniform vec2 uRippleCenter; // px\nuniform float uRippleAge; // seconds\n\nfloat sdRoundedBox(vec2 p, vec2 b, float r) {\n  float rr = min(r, min(b.x, b.y));\n  vec2 q = abs(p) - b + vec2(rr);\n  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - rr;\n}\n\n// Compute physical cover UV so background photo/UI never stretches\nvec2 coverUv(vec2 fragPx) {\n  vec2 res = uResolution;\n  float canvasAspect = res.x / max(res.y, 1.0);\n  float texAspect = uTexSize.x / max(uTexSize.y, 1.0);\n  vec2 uv = fragPx / res;\n  if (canvasAspect > texAspect) {\n    float scale = texAspect / canvasAspect;\n    uv.y = (uv.y - 0.5) * scale + 0.5;\n  } else {\n    float scale = canvasAspect / texAspect;\n    uv.x = (uv.x - 0.5) * scale + 0.5;\n  }\n  return clamp(uv, 0.001, 0.999);\n}\n\n// Hexagonal distance returning local cell UV in [-0.5, 0.5]\nvec2 hexCell(vec2 p, float scale) {\n  vec2 s = vec2(1.0, 1.7320508);\n  vec2 ps = p * scale;\n  vec4 hC = floor(vec4(ps, ps - vec2(0.5, 1.0)) / s.xyxy) + 0.5;\n  vec4 h = vec4(ps - hC.xy * s, ps - (hC.zw + 0.5) * s);\n  return dot(h.xy, h.xy) < dot(h.zw, h.zw) ? h.xy : h.zw;\n}\n\nfloat glassHeight(vec2 p, out float thicknessOut) {\n  float d = sdRoundedBox(p, uHalfSize, uRadius);\n  float b = max(uBezel, 6.0);\n  float edgeT = clamp(-d / b, 0.0, 1.0);\n  vec2 rn = p / max(uHalfSize, vec2(1.0));\n  float r2 = clamp(dot(rn, rn), 0.0, 1.0);\n\n  // Smooth squircle lip (real Liquid Glass edge curve)\n  float bevel = pow(max(0.0, 1.0 - pow(1.0 - edgeT, 3.6)), 0.28);\n  float h = bevel;\n\n  if (uProfile == 0) {\n    // Clear Bevel Pill / Nav\n    h = bevel;\n  } else if (uProfile == 1) {\n    // Convex Sapphire Dome\n    h = sqrt(max(0.0, 1.0 - r2 * 0.94));\n  } else if (uProfile == 2) {\n    // Organic Water Droplet with surface-tension wobble\n    float ang = atan(p.y, p.x);\n    float wobble = sin(ang * 3.0 + uTime * 2.1) * 0.024 + sin(ang * 2.0 - uTime * 1.4) * 0.018;\n    float rr = clamp(length(rn) + wobble * uRippleMotion, 0.0, 1.0);\n    h = pow(max(0.0, 1.0 - rr * rr * 0.96), 0.42);\n  } else if (uProfile == 3) {\n    // Architectural Fluted Vertical Reeds\n    float freq = (3.14159265 * uRibCount) / max(uHalfSize.x, 40.0);\n    float reed = sqrt(max(0.0, 1.0 - pow(abs(fract((p.x + uHalfSize.x) * freq / 3.14159265) * 2.0 - 1.0), 2.0)));\n    h = bevel * (0.58 + 0.42 * reed);\n  } else if (uProfile == 4) {\n    // Cut Crystal Facet Prism\n    float chamfer = clamp(-d / max(b, 14.0), 0.0, 1.0);\n    vec2 q = abs(p) - (uHalfSize - vec2(min(uRadius, min(uHalfSize.x, uHalfSize.y))));\n    float oct = clamp(chamfer * 1.15 - abs(q.x - q.y) * 0.0022, 0.0, 1.0);\n    h = mix(chamfer, oct, 0.35);\n    h = pow(h, 0.85);\n  } else if (uProfile == 5) {\n    // Standing Ripple Pool\n    float distCenter = length(p) / max(min(uHalfSize.x, uHalfSize.y), 1.0);\n    float wave = sin(distCenter * 15.0 - uTime * (1.8 + uRippleMotion * 3.0)) * exp(-distCenter * 1.4) * 0.14 * (0.35 + uRippleMotion * 0.9);\n    h = bevel * (0.86 + wave);\n  } else if (uProfile == 6) {\n    // Concave Diverter Lens\n    float bowl = 1.0 - sqrt(max(0.0, 1.0 - r2 * 0.92));\n    h = mix(1.0, bowl, smoothstep(0.0, 0.18, edgeT)) * bevel;\n    h = clamp(0.15 + (1.0 - sqrt(max(0.0, 1.0 - r2 * 0.9))) * 0.85, 0.0, 1.0);\n    h *= smoothstep(0.0, 0.08, -d / b);\n  } else if (uProfile == 7) {\n    // Hexagonal Micro-Lens Array\n    float cellScale = uRibCount / max(uHalfSize.x * 1.6, 80.0);\n    vec2 hc = hexCell(p, cellScale);\n    float hd = clamp(dot(hc, hc) * 3.2, 0.0, 1.0);\n    float lenslet = sqrt(max(0.0, 1.0 - hd));\n    h = bevel * (0.45 + 0.55 * lenslet);\n  } else if (uProfile == 8) {\n    // Cylindrical Bar Loupe\n    float cy = clamp(rn.y, -1.0, 1.0);\n    h = sqrt(max(0.0, 1.0 - cy * cy * 0.94)) * smoothstep(0.0, 0.25, clamp((uHalfSize.x - abs(p.x)) / 26.0, 0.0, 1.0));\n  }\n\n  // Interactive click ripple shockwave added seamlessly on top of any profile\n  if (uRippleAge >= 0.0 && uRippleAge < 2.2) {\n    float rd = length(p - (uRippleCenter - uCenter));\n    float ringPos = uRippleAge * 210.0;\n    float env = exp(-pow((rd - ringPos) / 22.0, 2.0)) * exp(-uRippleAge * 1.65);\n    h += sin((rd - ringPos) * 0.22) * env * 0.28;\n  }\n\n  thicknessOut = clamp(h, 0.0, 1.35);\n  return h;\n}\n\nvec3 sampleScene(vec2 fragPx, float frostPx) {\n  if (frostPx <= 0.15) {\n    return texture(uBg, coverUv(fragPx)).rgb;\n  }\n  // High-quality 13-tap Poisson disc optical scatter (only used if Frost > 0)\n  vec2 offsets[12];\n  offsets[0] = vec2(-0.326, -0.406);\n  offsets[1] = vec2(-0.840, -0.074);\n  offsets[2] = vec2(-0.696, 0.457);\n  offsets[3] = vec2(-0.203, 0.621);\n  offsets[4] = vec2(0.962, -0.195);\n  offsets[5] = vec2(0.473, -0.480);\n  offsets[6] = vec2(0.519, 0.767);\n  offsets[7] = vec2(0.185, -0.893);\n  offsets[8] = vec2(0.507, 0.064);\n  offsets[9] = vec2(0.896, 0.412);\n  offsets[10] = vec2(-0.322, -0.933);\n  offsets[11] = vec2(-0.792, -0.598);\n  vec3 acc = texture(uBg, coverUv(fragPx)).rgb * 0.16;\n  for (int i = 0; i < 12; i++) {\n    acc += texture(uBg, coverUv(fragPx + offsets[i] * frostPx)).rgb * 0.07;\n  }\n  return acc;\n}\n\nvoid main() {\n  vec2 fragPx = vec2(vUv.x * uResolution.x, (1.0 - vUv.y) * uResolution.y);\n  vec2 p = fragPx - uCenter;\n  float d = sdRoundedBox(p, uHalfSize, uRadius);\n\n  vec3 bgColor = texture(uBg, coverUv(fragPx)).rgb;\n\n  // Outside the glass: crisp cast shadow + subtle focused caustic light arc\n  if (d > 1.2) {\n    vec2 sp = p - vec2(10.0, 22.0);\n    float sd = sdRoundedBox(sp, uHalfSize * 0.96, uRadius);\n    float softShadow = exp(-max(sd, 0.0) * 0.042) * 0.48 * uShadow;\n    vec3 outCol = bgColor * (1.0 - softShadow);\n\n    // Focused caustic glint on sunlit side beneath clear glass\n    vec2 cp = p - vec2(8.0, 18.0);\n    float cd = sdRoundedBox(cp, uHalfSize * 0.88, uRadius);\n    float causticBand = exp(-pow((cd - 10.0) / 14.0, 2.0));\n    float causticDir = smoothstep(-0.2, 0.9, dot(normalize(p + vec2(0.001)), normalize(vec2(0.45, 0.85))));\n    float clarity = 1.0 - clamp(uTintAmount * 1.1 + uFrost / 28.0, 0.0, 1.0);\n    vec3 causticCol = mix(vec3(1.0, 0.97, 0.92), uTint, 0.25) * (0.28 * uShadow * clarity * causticBand * causticDir);\n    outCol += causticCol;\n\n    fragColor = vec4(outCol, 1.0);\n    return;\n  }\n\n  // Analytical finite-difference normal from real height field\n  float eps = 1.4;\n  float t0, tx1, tx2, ty1, ty2;\n  glassHeight(p, t0);\n  float hx1 = glassHeight(p + vec2(eps, 0.0), tx1);\n  float hx2 = glassHeight(p - vec2(eps, 0.0), tx2);\n  float hy1 = glassHeight(p + vec2(0.0, eps), ty1);\n  float hy2 = glassHeight(p - vec2(0.0, eps), ty2);\n\n  float heightScale = (uProfile == 1 || uProfile == 2 || uProfile == 6 || uProfile == 8)\n    ? 95.0 * (0.45 + uRefraction * 0.85)\n    : (uProfile == 3 || uProfile == 7)\n      ? 24.0 * (0.4 + uRefraction * 0.95)\n      : 42.0 * (0.35 + uRefraction * 0.95);\n\n  float dhdx = (hx1 - hx2) / (2.0 * eps) * heightScale;\n  float dhdy = (hy1 - hy2) / (2.0 * eps) * heightScale;\n  vec3 N = normalize(vec3(-dhdx, -dhdy, 1.0));\n  vec3 V = vec3(0.0, 0.0, 1.0);\n\n  // Snell's Law refraction + optical magnification\n  vec2 zoomPos = p;\n  if (abs(uZoom - 1.0) > 0.005) {\n    if (uProfile == 8) {\n      // Cylinder bar loupe magnifies vertically only\n      zoomPos = vec2(p.x, p.y / uZoom);\n    } else {\n      zoomPos = p / uZoom;\n    }\n  }\n\n  float refMag = (uProfile == 3 || uProfile == 7) ? 28.0 : (uProfile == 4 ? 76.0 : 62.0);\n  float dispSpread = uDispersion * 0.24;\n\n  // Spectral 7-tap refraction for authentic optical dispersion fringes\n  vec3 refracted = vec3(0.0);\n  if (uDispersion > 0.015) {\n    vec3 specWeights[7];\n    specWeights[0] = vec3(0.55, 0.00, 0.00);\n    specWeights[1] = vec3(0.32, 0.20, 0.00);\n    specWeights[2] = vec3(0.13, 0.36, 0.00);\n    specWeights[3] = vec3(0.00, 0.34, 0.08);\n    specWeights[4] = vec3(0.00, 0.10, 0.34);\n    specWeights[5] = vec3(0.00, 0.00, 0.38);\n    specWeights[6] = vec3(0.08, 0.00, 0.20);\n\n    for (int i = 0; i < 7; i++) {\n      float t = (float(i) / 6.0) * 2.0 - 1.0; // -1 (red) to +1 (violet)\n      float iorCh = max(1.04, uIor + t * dispSpread);\n      vec3 Rch = refract(vec3(0.0, 0.0, -1.0), N, 1.0 / iorCh);\n      vec2 shift = Rch.xy * refMag * (0.25 + uRefraction * 1.15);\n      vec2 samplePx = uCenter + zoomPos + shift;\n      refracted += sampleScene(samplePx, uFrost) * specWeights[i];\n    }\n  } else {\n    vec3 R = refract(vec3(0.0, 0.0, -1.0), N, 1.0 / max(1.04, uIor));\n    vec2 shift = R.xy * refMag * (0.25 + uRefraction * 1.15);\n    refracted = sampleScene(uCenter + zoomPos + shift, uFrost);\n  }\n\n  // Slight contrast & saturation boost characteristic of real low-iron optical glass\n  float luma = dot(refracted, vec3(0.2126, 0.7152, 0.0722));\n  refracted = mix(vec3(luma), refracted, 1.08);\n\n  // Subtle Beer-Lambert absorption tint stronger along thick curves\n  float edgeThickness = clamp(length(N.xy) * 0.9 + 0.25, 0.0, 1.0);\n  refracted = mix(refracted, refracted * mix(vec3(1.0), uTint, 0.85) + uTint * 0.08, uTintAmount * (0.65 + 0.45 * edgeThickness));\n  if (uTintAmount > 0.25) {\n    // Smoked glass darkening\n    refracted = mix(refracted, uTint, uTintAmount * 0.52);\n  }\n\n  // Fresnel reflection & dual studio softbox specular glints\n  float ndotv = clamp(dot(N, V), 0.0, 1.0);\n  float f0 = pow((uIor - 1.0) / (uIor + 1.0), 2.0);\n  float fresnel = f0 + (1.0 - f0) * pow(1.0 - ndotv, 4.2);\n\n  vec3 L1 = normalize(vec3(-0.48, -0.68, 0.55));\n  vec3 L2 = normalize(vec3(0.55, 0.72, 0.42));\n  vec3 H1 = normalize(L1 + V);\n  vec3 H2 = normalize(L2 + V);\n\n  float specSharp = pow(max(dot(N, H1), 0.0), 92.0) * 1.45;\n  float specSoft = pow(max(dot(N, H1), 0.0), 18.0) * 0.22;\n  float specBack = pow(max(dot(N, H2), 0.0), 42.0) * 0.55;\n\n  // Inner total-internal-reflection rim lip\n  float outerLip = smoothstep(-2.8, -0.3, d) * 0.85;\n  float bezelRim = exp(-pow((d + 2.5) / 5.5, 2.0)) * (0.45 + 0.55 * abs(dot(N.xy, normalize(vec2(-0.5, -0.8)))));\n  float innerShade = smoothstep(-22.0, -1.0, d) * smoothstep(-0.3, -12.0, d) * 0.09;\n\n  vec3 glassColor = refracted * (1.0 - innerShade);\n  glassColor += vec3(1.0, 0.99, 0.97) * (specSharp + specSoft + specBack) * uSpecular;\n  glassColor += mix(vec3(0.92, 0.96, 1.0), uTint, 0.25) * fresnel * (0.42 * uRimGlow);\n  glassColor += vec3(1.0) * (bezelRim * 0.58 + outerLip * 0.32) * uRimGlow;\n\n  // Thin-film dichroic optical coating along curved glass walls\n  if (uDichroic > 0.01) {\n    float phase = (1.0 - ndotv) * 2.4 + (N.x * 0.25 - N.y * 0.2);\n    vec3 irid = 0.52 + 0.48 * cos(6.28318 * (phase + vec3(0.02, 0.34, 0.67)));\n    float coatMask = pow(1.0 - ndotv, 1.65) * 0.85 + bezelRim * 0.55;\n    glassColor = mix(glassColor, glassColor * 0.82 + irid * 0.92, clamp(coatMask * uDichroic, 0.0, 0.92));\n  }\n\n  // Crisp anti-aliased edge composite against background\n  float mask = smoothstep(1.2, -1.2, d);\n  vec3 finalCol = mix(bgColor, glassColor, mask);\n  fragColor = vec4(finalCol, 1.0);\n}\n";

export interface LiquidGlassLensProps {
  backgroundSrc?: string;
  label?: string;
  accentColor?: string;
  className?: string;
}

export function LiquidGlassLens({
  backgroundSrc,
  label = 'MenuSlip',
  accentColor = '#1F4D3A',
  className = '',
}: LiquidGlassLensProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const gl = canvas.getContext('webgl2', { antialias: true, alpha: false });
    if (!gl) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const compile = (type: number, src: string) => {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      return s;
    };

    const program = gl.createProgram()!;
    gl.attachShader(program, compile(gl.VERTEX_SHADER, VERT));
    gl.attachShader(program, compile(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(program);
    gl.useProgram(program);

    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const vbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW
    );
    const loc = gl.getAttribLocation(program, 'aPosition');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

    const tex = gl.createTexture();
    let texW = 1600;
    let texH = 900;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

    const drawFallbackScene = () => {
      const c = document.createElement('canvas');
      c.width = 1600;
      c.height = 900;
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = '#f4f1ec';
      ctx.fillRect(0, 0, 1600, 900);
      ctx.strokeStyle = 'rgba(20,20,24,0.08)';
      ctx.lineWidth = 1.5;
      for (let x = 0; x < 1600; x += 100) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, 900);
        ctx.stroke();
      }
      for (let y = 0; y < 900; y += 90) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(1600, y);
        ctx.stroke();
      }
      ctx.fillStyle = accentColor || '#e04826';
      ctx.beginPath();
      ctx.roundRect(1020, 180, 440, 340, 24);
      ctx.fill();
      ctx.fillStyle = '#111115';
      ctx.font = '800 104px system-ui,sans-serif';
      ctx.fillText(label.slice(0, 22), 90, 420);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
      gl.generateMipmap(gl.TEXTURE_2D);
    };

    if (backgroundSrc) {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        texW = img.naturalWidth;
        texH = img.naturalHeight;
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
        gl.generateMipmap(gl.TEXTURE_2D);
        if (prefersReducedMotion) renderFrame(0);
      };
      img.onerror = () => {
        drawFallbackScene();
        if (prefersReducedMotion) renderFrame(0);
      };
      img.src = backgroundSrc;
    } else {
      drawFallbackScene();
    }

    const u = (n: string) => gl.getUniformLocation(program, n);
    let tx = 0.5;
    let ty = 0.5;
    let cx = 0.5;
    let cy = 0.5;
    let rippleX = 0.5;
    let rippleY = 0.5;
    let rippleAge = 9;
    let raf = 0;
    let last = performance.now();
    let t = 0;

    const renderFrame = (dt: number) => {
      t += dt;
      rippleAge += dt;
      cx += (tx - cx) * (prefersReducedMotion ? 1 : 0.14);
      cy += (ty - cy) * (prefersReducedMotion ? 1 : 0.14);
      const w = canvas.width;
      const h = canvas.height;
      const s = w / 1280;
      gl.viewport(0, 0, w, h);
      gl.uniform1i(u('uBg'), 0);
      gl.uniform2f(u('uResolution'), w, h);
      gl.uniform2f(u('uTexSize'), texW, texH);
      gl.uniform2f(u('uCenter'), cx * w, cy * h);
      gl.uniform2f(u('uHalfSize'), 143.0 * s, 110.0 * s);
      gl.uniform1f(u('uRadius'), 42.0 * s);
      gl.uniform1i(u('uProfile'), 4);
      gl.uniform1f(u('uIor'), 1.78);
      gl.uniform1f(u('uBezel'), 54.0 * s);
      gl.uniform1f(u('uRefraction'), 0.84);
      gl.uniform1f(u('uZoom'), 1.06);
      gl.uniform1f(u('uDispersion'), 0.92);
      gl.uniform1f(u('uFrost'), 0.0 * s);
      gl.uniform1f(u('uSpecular'), 0.92);
      gl.uniform1f(u('uRimGlow'), 0.84);
      gl.uniform1f(u('uShadow'), 0.56);
      gl.uniform3f(u('uTint'), 1, 1, 1);
      gl.uniform1f(u('uTintAmount'), 0.03);
      gl.uniform1f(u('uDichroic'), 0.18);
      gl.uniform1f(u('uRibCount'), 14.0);
      gl.uniform1f(u('uRippleMotion'), 0.0);
      gl.uniform1f(u('uTime'), t);
      gl.uniform2f(u('uRippleCenter'), rippleX * w, rippleY * h);
      gl.uniform1f(u('uRippleAge'), rippleAge);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    };

    const onMove = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      tx = (e.clientX - r.left) / r.width;
      ty = (e.clientY - r.top) / r.height;
      if (prefersReducedMotion) renderFrame(0);
    };
    const onDown = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      rippleX = (e.clientX - r.left) / r.width;
      rippleY = (e.clientY - r.top) / r.height;
      rippleAge = 0;
      if (prefersReducedMotion) renderFrame(0);
    };
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerdown', onDown);

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.round(canvas.clientWidth * dpr));
      canvas.height = Math.max(1, Math.round(canvas.clientHeight * dpr));
      if (prefersReducedMotion) renderFrame(0);
    };
    resize();
    window.addEventListener('resize', resize);

    if (prefersReducedMotion) {
      renderFrame(0);
    } else {
      const tick = (now: number) => {
        const dt = Math.min(0.05, (now - last) / 1000);
        last = now;
        renderFrame(dt);
        raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    }

    return () => {
      if (raf) cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerdown', onDown);
      gl.deleteTexture(tex);
      gl.deleteBuffer(vbo);
      gl.deleteVertexArray(vao);
      gl.deleteProgram(program);
    };
  }, [backgroundSrc, label, accentColor]);

  return (
    <canvas
      ref={canvasRef}
      className={`block w-full cursor-pointer ${className || 'h-[540px] rounded-2xl'}`}
    />
  );
}
