// Standalone Interference Wave Transition Component (created with Interference by Deepak)
// Drop this file into your React / Next.js project and pass outgoingSrc & incomingSrc image URLs.

import { useEffect, useRef, useState } from 'react';

export interface InterferenceTransitionProps {
  outgoingSrc: string;
  incomingSrc: string;
  backdropSrc?: string;
  progress?: number; // Pass 0..1 to drive manually, omit for auto-play loop
  speed?: number;
  className?: string;
  onComplete?: () => void;
}

const DEFAULT_CONFIG = {
  width: 1280,
  height: 720,
  colorCount: 6,
  colorVecs: [
    0.3451,
    0.1098,
    0.5294,
    0.7451,
    0.0941,
    0.3647,
    0.9843,
    0.4431,
    0.5216,
    0.9922,
    0.7294,
    0.4549,
    0.9961,
    0.9412,
    0.5412,
    0.7686,
    0.7098,
    0.9922,
    0.3451,
    0.1098,
    0.5294,
  ],
  waveShape: 1,
  waveDirection: 0,
  sourceX: 0.5,
  sourceY: 0.78,
  arcSize: 0.9,
  arcAngle: 1.5707963267948966,
  bandWidth: 0.24,
  turbulence: 0.08,
  turbulenceScale: 3.2,
  scale: 1,
  cardWidth: 0.42,
  cardHeight: 0.7,
  cornerRadius: 0.03333333333333333,
  maskMode: 0,
  incomingMode: 0,
  swell: 0.56,
  blur: 0.78,
  chromatic: 0.44,
  rimHighlight: 0.62,
  coreBrightness: 0.68,
  shadowStrength: 0.42,
  vignetteStrength: 0.35,
  blendMode: 1,
  colorIntensity: 1.05,
  colorSpread: 0.6,
  colorSaturation: 1.05,
  edgeCling: 0.9,
  edgeWipe: 0.35,
  edgeWidth: 0.46,
  outerGlow: 0.28,
  outerGlowSpread: 0.44,
  sparkCount: 95,
  sparkSize: 1.25,
  sparkSpeed: 0.9,
  sparkGather: 0.62,
  echoCount: 2,
  echoSpacing: 0.085,
  echoDecay: 0.52,
  showBackdrop: 1,
  backdropDim: 0.4,
  backdropTint: [
    0.054901960784313725,
    0.054901960784313725,
    0.0784313725490196,
  ],
  backdropTintMix: 0,
  startDelay: 0.25,
  holdDuration: 0.95,
  speed: 0.65,
  easing: 'smooth',
};

const FULLSCREEN_VERT = `#version 300 es
precision highp float;

const vec2 POS[3] = vec2[3](
  vec2(-1.0, -1.0),
  vec2( 3.0, -1.0),
  vec2(-1.0,  3.0)
);

out vec2 vUv;

void main() {
  vec2 pos = POS[gl_VertexID];
  vUv = pos * 0.5 + 0.5;
  gl_Position = vec4(pos, 0.0, 1.0);
}
`;

const INTERFERENCE_FRAG = `#version 300 es
precision highp float;

in vec2 vUv;
out vec4 fragColor;

uniform sampler2D uOutgoing;
uniform sampler2D uIncoming;
uniform sampler2D uBackdrop;

uniform vec2 uResolution;
uniform float uProgress;         // 0..1 eased wave progress
uniform float uRawProgress;      // 0..1 raw linear progress
uniform float uTime;
uniform float uScale;            // 0.5..2.0

// Source controls
uniform int uWaveShape;          // 0 = ring, 1 = arc
uniform int uWaveInvert;         // 0 = outward, 1 = inward
uniform vec2 uSource;            // 0..1 UV (y=0 bottom, y=1 top in GL)
uniform float uArcSize;          // curvature radius multiplier
uniform float uArcAngle;         // radians direction of sweep
uniform float uBandWidth;        // wave band width
uniform float uTurbulence;       // 0..1 organic liquid distortion
uniform float uTurbulenceScale;  // noise frequency

// Layer & masking
uniform int uMaskMode;           // 0 = card, 1 = alpha, 2 = full
uniform int uIncomingMode;       // 0 = layer, 1 = none
uniform vec2 uCardSize;          // normalized width, height (0..1)
uniform float uCornerRadius;     // normalized to min(res)
uniform int uShowBackdrop;       // 0 or 1
uniform float uBackdropDim;      // 0..1
uniform vec3 uBackdropTint;      // custom tint/color RGB
uniform float uBackdropTintMix;  // 0..1 blend toward custom tint

// Optics
uniform float uSwell;            // 0..1
uniform float uBlur;             // 0..1
uniform float uChromatic;        // 0..1
uniform float uRimHighlight;     // 0..1
uniform float uCoreBrightness;   // 0..1.5
uniform float uShadowStrength;   // 0..1
uniform float uVignetteStrength; // 0..1

// Color & edges
uniform vec3 uColors[7];
uniform int uColorCount;
uniform int uBlendMode;          // 0 = normal, 1 = screen, 2 = add
uniform float uColorIntensity;   // 0..1.5
uniform float uColorSpread;      // 0..1
uniform float uColorSaturation;  // 0..2.0
uniform float uEdgeCling;        // 0..1
uniform float uEdgeWipe;         // 0..1
uniform float uEdgeWidth;        // 0..1
uniform float uOuterGlow;        // 0..1
uniform float uOuterGlowSpread;  // 0..1

// Echoes
uniform int uEchoCount;          // 0..6
uniform float uEchoSpacing;      // 0.03..0.22
uniform float uEchoDecay;        // 0.2..0.95

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

// Smooth value noise for organic silk wave ripples
float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.55;
  for (int i = 0; i < 3; i++) {
    v += a * vnoise(p);
    p *= 2.02;
    a *= 0.45;
  }
  return v;
}

vec3 adjustSaturation(vec3 c, float sat) {
  float luma = dot(c, vec3(0.2126, 0.7152, 0.0722));
  return clamp(mix(vec3(luma), c, sat), 0.0, 1.25);
}

// Smooth rounded rectangle SDF in aspect-corrected centered coordinates
float sdRoundedBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

// Multi-stop gradient sampling across up to 7 user-editable colors
vec3 samplePalette(float t) {
  float x = fract(t);
  int count = max(uColorCount, 2);
  float f = x * float(count);
  int i0 = int(floor(f)) % count;
  int i1 = (i0 + 1) % count;
  float k = fract(f);
  k = k * k * (3.0 - 2.0 * k);

  vec3 c0 = uColors[0];
  vec3 c1 = uColors[0];
  for (int i = 0; i < 7; i++) {
    if (i == i0) c0 = uColors[i];
    if (i == i1) c1 = uColors[i];
  }
  return adjustSaturation(mix(c0, c1, k), uColorSaturation);
}

// Computes the wave distance field and propagation normal
void computeWaveField(vec2 p, vec2 srcP, out float dist, out vec2 normal, out float angleCoord) {
  if (uWaveShape == 0) {
    vec2 d = p - srcP;
    float len = length(d);
    dist = len;
    normal = len > 0.0001 ? d / len : vec2(0.0, 1.0);
    angleCoord = atan(d.y, d.x) / 6.2831853 + 0.5;
  } else {
    vec2 dir = vec2(cos(uArcAngle), sin(uArcAngle));
    vec2 perp = vec2(-dir.y, dir.x);
    float curvature = mix(3.4, 0.28, clamp(uArcSize * 0.5, 0.0, 1.0));
    vec2 center = srcP - dir * curvature;
    vec2 d = p - center;
    float len = length(d);
    dist = max(0.0, len - curvature);
    normal = len > 0.0001 ? d / len : dir;
    angleCoord = dot(p - srcP, perp) * 0.55 + 0.5;
  }
}

vec4 sampleLayerTex(sampler2D tex, vec2 uv) {
  vec2 cuv = clamp(uv, vec2(0.001), vec2(0.999));
  return texture(tex, cuv);
}

vec4 sampleOpticalLayer(sampler2D tex, vec2 uv, float blurRadius, vec2 chromaOffset) {
  if (blurRadius < 0.0005 && length(chromaOffset) < 0.0002) {
    return sampleLayerTex(tex, uv);
  }

  vec2 invAspect = vec2(uResolution.y / uResolution.x, 1.0);

  if (blurRadius < 0.0008) {
    float r = sampleLayerTex(tex, uv + chromaOffset * invAspect).r;
    vec4 gc = sampleLayerTex(tex, uv);
    float b = sampleLayerTex(tex, uv - chromaOffset * invAspect).b;
    return vec4(r, gc.g, b, gc.a);
  }

  const float GOLDEN_ANGLE = 2.39996323;
  const int SAMPLES = 20;
  vec4 acc = vec4(0.0);
  float wSum = 0.0;

  for (int i = 0; i < SAMPLES; i++) {
    float fi = float(i);
    float rNorm = sqrt((fi + 0.5) / float(SAMPLES));
    float theta = fi * GOLDEN_ANGLE;
    vec2 disk = vec2(cos(theta), sin(theta)) * (rNorm * blurRadius) * invAspect;

    float w = 1.0 - rNorm * 0.32;
    vec4 sG = sampleLayerTex(tex, uv + disk);

    if (length(chromaOffset) > 0.0002) {
      float sR = sampleLayerTex(tex, uv + disk + chromaOffset * invAspect).r;
      float sB = sampleLayerTex(tex, uv + disk - chromaOffset * invAspect).b;
      acc += vec4(sR, sG.g, sB, sG.a) * w;
    } else {
      acc += sG * w;
    }
    wSum += w;
  }

  return acc / max(wSum, 0.0001);
}

vec3 applyBlend(vec3 base, vec3 waveCol, float amount, int mode) {
  float a = clamp(amount, 0.0, 1.0);
  if (mode == 0) {
    return mix(base, waveCol, a);
  } else if (mode == 1) {
    vec3 screened = 1.0 - (1.0 - base) * (1.0 - clamp(waveCol, 0.0, 1.0));
    return mix(base, screened, a);
  } else {
    return base + waveCol * a;
  }
}

void main() {
  float aspect = uResolution.x / uResolution.y;
  vec2 p = (vUv - 0.5) * vec2(aspect, 1.0);
  vec2 srcP = (uSource - 0.5) * vec2(aspect, 1.0);
  float scale = max(uScale, 0.35);

  vec2 halfSize = uCardSize * vec2(aspect, 1.0) * 0.5;
  float minSide = min(halfSize.x, halfSize.y);
  float cornerR = clamp(uCornerRadius, 0.0, minSide);
  float cardSdf = sdRoundedBox(p, halfSize, cornerR);

  float aa = max(1.2 / uResolution.y, 0.0012);
  float cardMask = (uMaskMode == 0)
    ? (1.0 - smoothstep(-aa, aa, cardSdf))
    : 1.0;

  vec2 cardUv = (uMaskMode == 0)
    ? ((p / (halfSize * 2.0)) + 0.5)
    : vUv;

  float waveDist;
  vec2 waveNormal;
  float angleCoord;
  computeWaveField(p, srcP, waveDist, waveNormal, angleCoord);

  // Organic liquid ripple warp along the wave edge
  float noiseWarp = 0.0;
  if (uTurbulence > 0.001) {
    vec2 nCoord = p * uTurbulenceScale + vec2(uTime * 0.14, -uTime * 0.11);
    noiseWarp = (fbm(nCoord) - 0.5) * uTurbulence * 0.28 * scale;
  }

  // Max travel distance to clear corners
  float maxTravel;
  if (uMaskMode == 0) {
    vec2 c0 = vec2(-halfSize.x, -halfSize.y);
    vec2 c1 = vec2( halfSize.x, -halfSize.y);
    vec2 c2 = vec2(-halfSize.x,  halfSize.y);
    vec2 c3 = vec2( halfSize.x,  halfSize.y);
    float d0, d1, d2, d3, tmpA;
    vec2 tmpN;
    computeWaveField(c0, srcP, d0, tmpN, tmpA);
    computeWaveField(c1, srcP, d1, tmpN, tmpA);
    computeWaveField(c2, srcP, d2, tmpN, tmpA);
    computeWaveField(c3, srcP, d3, tmpN, tmpA);
    maxTravel = max(max(d0, d1), max(d2, d3)) + uBandWidth * scale * 1.45;
  } else {
    float span = length(vec2(aspect, 1.0)) * 1.1;
    maxTravel = span + uBandWidth * scale * 1.3;
  }

  float bandW = max(uBandWidth * scale, 0.03);
  float warpedDist = waveDist + noiseWarp;

  // Support both Outward expansion and Inward reverse implosion
  float front;
  float rel;
  float reveal;
  if (uWaveInvert == 0) {
    front = mix(-bandW * 0.9, maxTravel + bandW * 0.65, uProgress);
    rel = warpedDist - front;
    reveal = smoothstep(bandW * 0.68, -bandW * 0.42, rel);
  } else {
    front = mix(maxTravel + bandW * 0.65, -bandW * 0.9, uProgress);
    rel = front - warpedDist;
    reveal = smoothstep(bandW * 0.68, -bandW * 0.42, rel);
    waveNormal = -waveNormal;
  }

  float crest = exp(-(rel * rel) / max(bandW * bandW * 0.55, 0.0001));
  float swellCurve = -(rel / max(bandW, 0.01)) * crest;

  float softActivity = smoothstep(0.0, 0.04, uProgress) * (1.0 - smoothstep(0.96, 1.0, uProgress));
  if (uProgress <= 0.001) reveal = 0.0;
  if (uProgress >= 0.999) reveal = 1.0;

  // Echo waves following behind the primary crest
  float echoSignal = 0.0;
  float echoChroma = 0.0;
  for (int i = 1; i <= 6; i++) {
    if (i > uEchoCount) break;
    float fi = float(i);
    float echoOffset = fi * uEchoSpacing * scale * 1.4;
    float echoFront = (uWaveInvert == 0) ? (front - echoOffset) : (front + echoOffset);
    float eRel = (uWaveInvert == 0) ? (warpedDist - echoFront) : (echoFront - warpedDist);
    float eWidth = bandW * (0.52 + fi * 0.06);
    float eAmp = pow(uEchoDecay, fi);
    float eBand = exp(-(eRel * eRel) / max(eWidth * eWidth * 0.48, 0.0001));
    echoSignal += eBand * eAmp * 0.85;
    echoChroma += eBand * eAmp * 0.5;
  }

  float totalBand = clamp((crest + echoSignal * 0.72) * softActivity, 0.0, 1.6);

  // Lens swell displacement
  float swellPx = uSwell * 0.055 * scale * (swellCurve * 1.2 + echoSignal * 0.25) * softActivity;
  vec2 refractOffset = waveNormal * swellPx;
  vec2 uvScaleNorm = (uMaskMode == 0) ? (1.0 / max(uCardSize, vec2(0.1))) : vec2(1.0);
  vec2 refractedUv = cardUv - refractOffset * uvScaleNorm * 0.5;

  // Progressive blur
  float blurEnvelope = pow(clamp(crest * 1.05 + echoSignal * 0.45, 0.0, 1.0), 0.85) * softActivity;
  float blurTail = exp(-pow(rel + bandW * 0.2, 2.0) / max(bandW * bandW * 1.35, 0.0001)) * softActivity;
  float blurRadius = uBlur * 0.052 * scale * max(blurEnvelope, blurTail * 0.78);

  // Chromatic aberration
  float chromaAmt = uChromatic * 0.022 * scale * (crest * 1.15 + echoChroma * 0.65) * softActivity;
  vec2 chromaOffset = waveNormal * chromaAmt;

  vec4 outCol = sampleOpticalLayer(uOutgoing, refractedUv, blurRadius, chromaOffset);
  vec4 inCol = (uIncomingMode == 0)
    ? sampleOpticalLayer(uIncoming, refractedUv, blurRadius * 0.92, chromaOffset * 0.9)
    : vec4(0.0);

  vec4 layerCol = mix(outCol, inCol, reveal);

  float phase = angleCoord * mix(0.35, 1.65, uColorSpread)
              + warpedDist * 0.75
              - uProgress * 1.15
              + uTime * 0.06;
  vec3 waveColor = samplePalette(phase);
  vec3 echoColor = samplePalette(phase + 0.22);
  vec3 combinedWaveColor = mix(waveColor, echoColor, clamp(echoSignal * 0.45, 0.0, 0.6));

  float crestCore = exp(-(rel * rel) / max(bandW * bandW * 0.1, 0.0001)) * softActivity;
  vec3 luminousWave = mix(combinedWaveColor, vec3(1.0, 0.97, 0.95), clamp(crestCore * uCoreBrightness * 0.75, 0.0, 0.95));

  float colorCoverage = clamp(totalBand * uColorIntensity * 0.88, 0.0, 1.0);

  // Edge cling & wipe
  float innerEdgeDist = max(0.0, -cardSdf);
  float edgeThick = mix(0.012, 0.095, uEdgeWidth) * scale;
  float edgeBand = exp(-(innerEdgeDist * innerEdgeDist) / max(edgeThick * edgeThick * 0.45, 0.0001));
  float sharpRim = exp(-(innerEdgeDist * innerEdgeDist) / max(0.00009 * scale * scale, 0.00002));
  float edgeVisited = smoothstep(bandW * 0.65, -bandW * 0.25, rel);
  float edgeDecayStart = mix(0.99, 0.58, uEdgeWipe);
  float edgeWipeFade = 1.0 - smoothstep(edgeDecayStart, 1.0, uProgress);

  // Backdrop preparation
  vec3 bgCol = uBackdropTint;
  if (uShowBackdrop == 1) {
    vec3 texBg = texture(uBackdrop, vUv).rgb;
    bgCol = mix(texBg, uBackdropTint, uBackdropTintMix);
    bgCol = mix(bgCol, bgCol * 0.24, uBackdropDim * 0.78);
  }

  // Optional subtle vignette across entire frame
  vec2 vigP = (vUv - 0.5) * 2.0;
  float vigDist = length(vigP * vec2(0.85, 1.0));
  float vigFactor = smoothstep(0.65, 1.55, vigDist) * uVignetteStrength;

  if (uMaskMode == 0) {
    float baseCling = edgeVisited * edgeWipeFade * uEdgeCling * smoothstep(0.0, 0.08, uProgress);
    float clingAmount = baseCling * (edgeBand * 0.88 + sharpRim * 0.62);
    vec3 edgeHue = samplePalette(angleCoord * mix(0.6, 1.9, uColorSpread) - uProgress * 0.45 + 0.12);
    vec3 litEdgeCol = mix(edgeHue, vec3(1.0, 0.96, 0.94), sharpRim * 0.48 * uCoreBrightness);

    vec3 shaded = applyBlend(layerCol.rgb, luminousWave, colorCoverage * (1.0 - 0.15 * sharpRim), uBlendMode);
    shaded = applyBlend(shaded, litEdgeCol, clamp(clingAmount * uColorIntensity * 0.95, 0.0, 1.0), uBlendMode == 2 ? 2 : 1);

    float spec = crestCore * uRimHighlight * 0.28 * (0.5 + 0.5 * dot(waveNormal, normalize(vec2(-0.4, 0.8))));
    shaded += vec3(1.0, 0.98, 0.96) * max(spec, 0.0);

    float innerBevel = smoothstep(0.015, 0.0, innerEdgeDist) * uRimHighlight * 0.22 * (edgeVisited * edgeWipeFade + totalBand * 0.4);
    shaded += vec3(1.0) * innerBevel;
    layerCol.rgb = shaded;

    // Shadow & Outer Glow
    float shadowDist = sdRoundedBox(p + vec2(0.0, 0.022), halfSize * 0.98, cornerR);
    float shadow = (1.0 - smoothstep(-0.01, 0.075, shadowDist)) * uShadowStrength * (1.0 - cardMask);

    float outsideDist = max(0.0, cardSdf);
    float glowRadius = mix(0.035, 0.22, uOuterGlowSpread) * scale;
    float outerFalloff = exp(-(outsideDist * outsideDist) / max(glowRadius * glowRadius * 0.4, 0.0002));
    float glowEnergy = (totalBand * 0.85 + baseCling * 0.65) * uOuterGlow * uColorIntensity;
    vec3 outerColor = samplePalette(angleCoord * mix(0.6, 1.8, uColorSpread) - uProgress * 0.4 + 0.08);
    float outerGlowMask = outerFalloff * clamp(glowEnergy, 0.0, 1.2) * (1.0 - cardMask);

    if (uShowBackdrop == 1) {
      vec3 under = bgCol * (1.0 - shadow);
      under = applyBlend(under, outerColor, clamp(outerGlowMask * 0.72, 0.0, 0.95), 1);
      float effCardAlpha = cardMask * layerCol.a;
      vec3 comp = mix(under, layerCol.rgb, effCardAlpha);
      comp *= (1.0 - vigFactor * 0.55);
      float dither = (hash21(gl_FragCoord.xy) - 0.5) * 0.006;
      fragColor = vec4(clamp(comp + dither, 0.0, 1.0), 1.0);
    } else {
      float effCardAlpha = cardMask * layerCol.a;
      float glowA = clamp(outerGlowMask * 0.85, 0.0, 1.0);
      vec3 compRgb = mix(outerColor * glowA, layerCol.rgb, effCardAlpha);
      float compA = clamp(effCardAlpha + glowA * (1.0 - effCardAlpha), 0.0, 1.0);
      fragColor = vec4(compRgb, compA);
    }
  } else if (uMaskMode == 1) {
    float alpha = layerCol.a;
    vec4 haloSample = sampleOpticalLayer(uOutgoing, cardUv, max(blurRadius * 1.4, 0.025 * scale), chromaOffset * 1.8);
    vec4 haloIn = (uIncomingMode == 0)
      ? sampleOpticalLayer(uIncoming, cardUv, max(blurRadius * 1.4, 0.025 * scale), chromaOffset * 1.8)
      : vec4(0.0);
    vec4 halo = mix(haloSample, haloIn, reveal);

    float frameDist = max(abs(vigP.x), abs(vigP.y));
    float frameVignette = smoothstep(0.42, 1.08, frameDist);
    float ambientEdgeGlow = frameVignette * (0.34 + 0.22 * uEdgeCling) * uColorIntensity * (0.55 + 0.45 * softActivity);

    vec3 letterRgb = applyBlend(layerCol.rgb, luminousWave, clamp(colorCoverage * 0.65, 0.0, 0.95), uBlendMode);
    vec3 glowCol = mix(luminousWave, halo.rgb, 0.35);
    vec3 edgePalette = samplePalette(atan(vigP.y, vigP.x) / 6.2831853 + 0.5 + uTime * 0.04);

    if (uShowBackdrop == 1) {
      float bgWaveBloom = (crest * 0.14 + echoSignal * 0.08) * uColorIntensity * softActivity;
      vec3 compBg = bgCol + combinedWaveColor * bgWaveBloom * 0.65;
      compBg = mix(compBg, compBg * 0.72 + edgePalette * 0.38, frameVignette * 0.72 * uEdgeCling);
      vec3 result = mix(compBg, letterRgb, alpha);
      result += luminousWave * halo.a * (0.42 * totalBand + 0.18 * uOuterGlow) * uColorIntensity * (1.0 - alpha * 0.7);
      result *= (1.0 - vigFactor * 0.5);
      fragColor = vec4(clamp(result, 0.0, 1.0), 1.0);
    } else {
      vec3 finalRgb = letterRgb * alpha + glowCol * halo.a * (0.32 * uOuterGlow + 0.55 * totalBand * uColorIntensity) * (1.0 - alpha * 0.65);
      finalRgb += edgePalette * ambientEdgeGlow * 0.6;
      float outAlpha = clamp(alpha + halo.a * 0.5 + ambientEdgeGlow * 0.45, 0.0, 1.0);
      fragColor = vec4(clamp(finalRgb, 0.0, 1.0), outAlpha);
    }
  } else {
    vec3 shaded = applyBlend(layerCol.rgb, luminousWave, colorCoverage, uBlendMode);
    float spec = crestCore * uRimHighlight * 0.25;
    shaded += vec3(1.0, 0.98, 0.96) * spec;
    shaded *= (1.0 - vigFactor * 0.55);
    float effAlpha = layerCol.a;
    vec3 comp = uShowBackdrop == 1 ? mix(bgCol, shaded, effAlpha) : shaded;
    float outA = uShowBackdrop == 1 ? 1.0 : effAlpha;
    float dither = (hash21(gl_FragCoord.xy) - 0.5) * 0.006;
    fragColor = vec4(clamp(comp + dither, 0.0, 1.0), outA);
  }
}
`;

const SPARK_VERT = `#version 300 es
precision highp float;

layout(location = 0) in vec4 aSeed;

uniform vec2 uResolution;
uniform float uProgress;
uniform float uTime;
uniform float uScale;
uniform int uWaveShape;
uniform int uWaveInvert;
uniform vec2 uSource;
uniform float uArcSize;
uniform float uArcAngle;
uniform float uBandWidth;
uniform vec2 uCardSize;
uniform int uMaskMode;
uniform float uSparkSize;
uniform float uSparkSpeed;
uniform float uSparkGather;
uniform vec3 uColors[7];
uniform int uColorCount;

out float vAlpha;
out vec3 vColor;

vec3 sampleSparkPalette(float t) {
  float x = fract(t);
  int count = max(uColorCount, 2);
  float f = x * float(count);
  int i0 = int(floor(f)) % count;
  int i1 = (i0 + 1) % count;
  float k = fract(f);
  vec3 c0 = uColors[0];
  vec3 c1 = uColors[0];
  for (int i = 0; i < 7; i++) {
    if (i == i0) c0 = uColors[i];
    if (i == i1) c1 = uColors[i];
  }
  return mix(c0, c1, k);
}

void main() {
  float aspect = uResolution.x / uResolution.y;
  vec2 srcP = (uSource - 0.5) * vec2(aspect, 1.0);
  float scale = max(uScale, 0.35);

  float bandW = max(uBandWidth * scale, 0.03);
  vec2 halfSize = uCardSize * vec2(aspect, 1.0) * 0.5;
  float maxDist = (uMaskMode == 0)
    ? length(halfSize * 2.0) * 1.15 + bandW
    : length(vec2(aspect, 1.0)) * 0.95 + bandW;

  float p = (uWaveInvert == 0) ? uProgress : (1.0 - uProgress);
  float front = mix(-bandW * 0.6, maxDist + bandW * 0.4, p);

  float localDrift = (aSeed.y - 0.5) * mix(0.28, 0.09, uSparkGather) * scale * (0.4 + p * 1.2);
  float speedBias = mix(0.76, 1.14, aSeed.z * uSparkSpeed * 0.6);
  float travel = front * speedBias + localDrift;

  vec2 pos;
  if (uWaveShape == 0) {
    float ang = aSeed.x * 6.2831853 + (aSeed.w - 0.5) * 0.3 * p;
    pos = srcP + vec2(cos(ang), sin(ang)) * max(travel, 0.0);
  } else {
    vec2 dir = vec2(cos(uArcAngle), sin(uArcAngle));
    float curvature = mix(3.4, 0.28, clamp(uArcSize * 0.5, 0.0, 1.0));
    vec2 center = srcP - dir * curvature;
    float fanSpan = mix(0.72, 0.32, uSparkGather);
    float fanAng = (aSeed.x - 0.5) * fanSpan * (0.85 + 0.35 * (1.0 / max(curvature, 0.35)));
    float baseAng = atan(dir.y, dir.x) + fanAng;
    vec2 radDir = vec2(cos(baseAng), sin(baseAng));
    pos = center + radDir * (curvature + max(travel, 0.0));
  }

  vec2 clip = vec2(pos.x / aspect, pos.y) * 2.0;
  gl_Position = vec4(clip, 0.0, 1.0);

  float twinkle = 0.55 + 0.45 * sin(uTime * (2.6 + aSeed.z * 3.8) + aSeed.w * 40.0);
  float env = smoothstep(0.03, 0.16, uProgress) * (1.0 - smoothstep(0.74, 0.99, uProgress));
  float insideFactor = 1.0;
  if (uMaskMode == 0) {
    vec2 over = max(abs(pos) - halfSize, 0.0);
    insideFactor = 1.0 - smoothstep(0.0, 0.12 * scale, length(over));
  }

  vAlpha = env * twinkle * insideFactor * mix(0.55, 1.0, aSeed.w);
  vec3 tint = sampleSparkPalette(aSeed.x + uProgress * 0.6);
  vColor = mix(tint, vec3(1.0, 0.98, 0.96), 0.72);

  float dpr = max(uResolution.y / 720.0, 1.0);
  float pt = (1.6 + aSeed.w * 2.8) * uSparkSize * scale * dpr;
  gl_PointSize = clamp(pt, 1.0, 14.0);
}
`;

const SPARK_FRAG = `#version 300 es
precision highp float;

in float vAlpha;
in vec3 vColor;
out vec4 fragColor;

void main() {
  vec2 d = gl_PointCoord - 0.5;
  float r = length(d) * 2.0;
  if (r > 1.0) discard;
  float core = exp(-r * r * 6.5);
  float halo = pow(max(1.0 - r, 0.0), 2.4) * 0.55;
  float a = (core + halo) * vAlpha;
  fragColor = vec4(vColor * a, a);
}
`;

export function InterferenceTransition({
  outgoingSrc,
  incomingSrc,
  backdropSrc,
  progress,
  speed = DEFAULT_CONFIG.speed,
  className = '',
  onComplete,
}: InterferenceTransitionProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [fallbackMode, setFallbackMode] = useState(false);

  useEffect(() => {
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) {
      setFallbackMode(true);
      onComplete?.();
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;
    const gl = canvas.getContext('webgl2', { alpha: true, antialias: true });
    if (!gl) {
      setFallbackMode(true);
      return;
    }

    const compile = (type: number, src: string) => {
      const sh = gl.createShader(type)!;
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      return sh;
    };
    const link = (vs: string, fs: string) => {
      const p = gl.createProgram()!;
      gl.attachShader(p, compile(gl.VERTEX_SHADER, vs));
      gl.attachShader(p, compile(gl.FRAGMENT_SHADER, fs));
      gl.linkProgram(p);
      return p;
    };
    const createTex = () => {
      const t = gl.createTexture()!;
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA,
        1,
        1,
        0,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        new Uint8Array([16, 16, 20, 255])
      );
      return t;
    };
    const loadImg = (src: string, tex: WebGLTexture) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      };
      img.src = src;
    };

    const waveProg = link(FULLSCREEN_VERT, INTERFERENCE_FRAG);
    const sparkProg = link(SPARK_VERT, SPARK_FRAG);
    const wVao = gl.createVertexArray();
    const sVao = gl.createVertexArray();
    const sBuf = gl.createBuffer();
    const seeds = new Float32Array(240 * 4);
    for (let i = 0; i < seeds.length; i++) seeds[i] = Math.random();
    gl.bindVertexArray(sVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, sBuf);
    gl.bufferData(gl.ARRAY_BUFFER, seeds, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);

    const texOut = createTex();
    const texIn = createTex();
    const texBg = createTex();
    loadImg(outgoingSrc, texOut);
    loadImg(incomingSrc, texIn);
    if (backdropSrc) loadImg(backdropSrc, texBg);

    const c = DEFAULT_CONFIG;
    const colorsFlat = new Float32Array(c.colorVecs);
    const u = (p: WebGLProgram, n: string) => gl.getUniformLocation(p, n);
    let raf = 0;
    let clock = 0;
    let elapsed = 0;
    let prev = performance.now();
    let fired = false;

    const ease = (t: number) => {
      if (c.easing === 'linear') return t;
      if (c.easing === 'easeOut') return 1 - Math.pow(1 - t, 3);
      if (c.easing === 'snap') {
        return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      }
      return t * t * (3 - 2 * t);
    };

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - prev) / 1000);
      prev = now;
      elapsed += dt;

      let rawT = progress ?? 0;
      if (progress === undefined) {
        const sweep = 1.65 / Math.max(speed, 0.15);
        const total = c.startDelay + sweep + c.holdDuration;
        clock += dt;
        if (clock >= total) {
          clock = clock % total;
          fired = false;
        }
        rawT =
          clock <= c.startDelay
            ? 0
            : clock >= c.startDelay + sweep
              ? 1
              : (clock - c.startDelay) / sweep;
        if (rawT >= 1 && !fired) {
          fired = true;
          onComplete?.();
        }
      }
      const p = ease(Math.max(0, Math.min(1, rawT)));

      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.disable(gl.BLEND);
      gl.useProgram(waveProg);
      gl.bindVertexArray(wVao);

      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, texOut);
      gl.uniform1i(u(waveProg, 'uOutgoing'), 0);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, texIn);
      gl.uniform1i(u(waveProg, 'uIncoming'), 1);
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D, texBg);
      gl.uniform1i(u(waveProg, 'uBackdrop'), 2);
      gl.uniform2f(u(waveProg, 'uResolution'), canvas.width, canvas.height);
      gl.uniform1f(u(waveProg, 'uProgress'), p);
      gl.uniform1f(u(waveProg, 'uRawProgress'), rawT);
      gl.uniform1f(u(waveProg, 'uTime'), elapsed);
      gl.uniform1f(u(waveProg, 'uScale'), c.scale);
      gl.uniform1i(u(waveProg, 'uWaveShape'), c.waveShape);
      gl.uniform1i(u(waveProg, 'uWaveInvert'), c.waveDirection);
      gl.uniform2f(u(waveProg, 'uSource'), c.sourceX, 1.0 - c.sourceY);
      gl.uniform1f(u(waveProg, 'uArcSize'), c.arcSize);
      gl.uniform1f(u(waveProg, 'uArcAngle'), c.arcAngle);
      gl.uniform1f(u(waveProg, 'uBandWidth'), c.bandWidth);
      gl.uniform1f(u(waveProg, 'uTurbulence'), c.turbulence);
      gl.uniform1f(u(waveProg, 'uTurbulenceScale'), c.turbulenceScale);
      gl.uniform1i(u(waveProg, 'uMaskMode'), c.maskMode);
      gl.uniform1i(u(waveProg, 'uIncomingMode'), c.incomingMode);
      gl.uniform2f(u(waveProg, 'uCardSize'), c.cardWidth, c.cardHeight);
      gl.uniform1f(u(waveProg, 'uCornerRadius'), c.cornerRadius);
      gl.uniform1i(u(waveProg, 'uShowBackdrop'), backdropSrc ? c.showBackdrop : 0);
      gl.uniform1f(u(waveProg, 'uBackdropDim'), c.backdropDim);
      gl.uniform3f(
        u(waveProg, 'uBackdropTint'),
        c.backdropTint[0],
        c.backdropTint[1],
        c.backdropTint[2]
      );
      gl.uniform1f(u(waveProg, 'uBackdropTintMix'), c.backdropTintMix);
      gl.uniform1f(u(waveProg, 'uSwell'), c.swell);
      gl.uniform1f(u(waveProg, 'uBlur'), c.blur);
      gl.uniform1f(u(waveProg, 'uChromatic'), c.chromatic);
      gl.uniform1f(u(waveProg, 'uRimHighlight'), c.rimHighlight);
      gl.uniform1f(u(waveProg, 'uCoreBrightness'), c.coreBrightness);
      gl.uniform1f(u(waveProg, 'uShadowStrength'), c.shadowStrength);
      gl.uniform1f(u(waveProg, 'uVignetteStrength'), c.vignetteStrength);
      gl.uniform3fv(u(waveProg, 'uColors'), colorsFlat);
      gl.uniform1i(u(waveProg, 'uColorCount'), c.colorCount);
      gl.uniform1i(u(waveProg, 'uBlendMode'), c.blendMode);
      gl.uniform1f(u(waveProg, 'uColorIntensity'), c.colorIntensity);
      gl.uniform1f(u(waveProg, 'uColorSpread'), c.colorSpread);
      gl.uniform1f(u(waveProg, 'uColorSaturation'), c.colorSaturation);
      gl.uniform1f(u(waveProg, 'uEdgeCling'), c.edgeCling);
      gl.uniform1f(u(waveProg, 'uEdgeWipe'), c.edgeWipe);
      gl.uniform1f(u(waveProg, 'uEdgeWidth'), c.edgeWidth);
      gl.uniform1f(u(waveProg, 'uOuterGlow'), c.outerGlow);
      gl.uniform1f(u(waveProg, 'uOuterGlowSpread'), c.outerGlowSpread);
      gl.uniform1i(u(waveProg, 'uEchoCount'), c.echoCount);
      gl.uniform1f(u(waveProg, 'uEchoSpacing'), c.echoSpacing);
      gl.uniform1f(u(waveProg, 'uEchoDecay'), c.echoDecay);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      if (c.sparkCount > 0 && p > 0.01 && p < 0.99) {
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE);
        gl.useProgram(sparkProg);
        gl.bindVertexArray(sVao);
        gl.uniform2f(u(sparkProg, 'uResolution'), canvas.width, canvas.height);
        gl.uniform1f(u(sparkProg, 'uProgress'), p);
        gl.uniform1f(u(sparkProg, 'uTime'), elapsed);
        gl.uniform1f(u(sparkProg, 'uScale'), c.scale);
        gl.uniform1i(u(sparkProg, 'uWaveShape'), c.waveShape);
        gl.uniform1i(u(sparkProg, 'uWaveInvert'), c.waveDirection);
        gl.uniform2f(u(sparkProg, 'uSource'), c.sourceX, 1.0 - c.sourceY);
        gl.uniform1f(u(sparkProg, 'uArcSize'), c.arcSize);
        gl.uniform1f(u(sparkProg, 'uArcAngle'), c.arcAngle);
        gl.uniform1f(u(sparkProg, 'uBandWidth'), c.bandWidth);
        gl.uniform2f(u(sparkProg, 'uCardSize'), c.cardWidth, c.cardHeight);
        gl.uniform1i(u(sparkProg, 'uMaskMode'), c.maskMode);
        gl.uniform1f(u(sparkProg, 'uSparkSize'), c.sparkSize);
        gl.uniform1f(u(sparkProg, 'uSparkSpeed'), c.sparkSpeed);
        gl.uniform1f(u(sparkProg, 'uSparkGather'), c.sparkGather);
        gl.uniform3fv(u(sparkProg, 'uColors'), colorsFlat);
        gl.uniform1i(u(sparkProg, 'uColorCount'), c.colorCount);
        gl.drawArrays(gl.POINTS, 0, c.sparkCount);
        gl.disable(gl.BLEND);
      }

      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      gl.deleteTexture(texOut);
      gl.deleteTexture(texIn);
      gl.deleteTexture(texBg);
      gl.deleteBuffer(sBuf);
      gl.deleteVertexArray(wVao);
      gl.deleteVertexArray(sVao);
      gl.deleteProgram(waveProg);
      gl.deleteProgram(sparkProg);
    };
  }, [outgoingSrc, incomingSrc, backdropSrc, progress, speed, onComplete]);

  if (fallbackMode) {
    return (
      <img
        src={incomingSrc}
        alt=""
        className={`w-full h-auto block rounded-[24px] object-cover ${className}`}
      />
    );
  }

  return (
    <canvas
      ref={canvasRef}
      width={DEFAULT_CONFIG.width}
      height={DEFAULT_CONFIG.height}
      className={`w-full h-auto block ${className}`}
    />
  );
}
