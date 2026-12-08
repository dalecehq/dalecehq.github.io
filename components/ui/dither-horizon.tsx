"use client";

import { useEffect, useRef } from "react";

/**
 * 1-bitowy, animowany horyzont rysowany w WebGL.
 * Scena (niebo, słońce, chmury, morze, odbicie, ląd) liczona jest dla środka
 * każdej "grubej" komórki i progowana macierzą Bayera 8x8. Pod kursorem działa
 * lupa: powiększa i drobi piksel, żeby było widać dalej.
 */

export interface PointerInfo {
  /** Kursor nad obrazem. */
  inside: boolean;
  /** Pozycja w obrazie, 0..1. */
  x: number;
  y: number;
  /** Odległość punktu na wodzie w metrach; null nad horyzontem. */
  meters: number | null;
}

export interface DitherHorizonProps {
  ink?: string;
  paper?: string;
  /** Rozmiar grubego piksela w px CSS. */
  cell?: number;
  /** Rozmiar piksela w lupie w px CSS. */
  fineCell?: number;
  /** Promień lupy w px CSS. */
  lensRadius?: number;
  /** Wysokość horyzontu jako ułamek wysokości obrazu. */
  horizon?: number;
  /** Postęp przewinięcia 0..1 (słońce zachodzi). */
  scrollRef?: React.RefObject<number>;
  onPointer?: (info: PointerInfo) => void;
  className?: string;
}

const VERTEX = `
attribute vec2 position;
void main() { gl_Position = vec4(position, 0.0, 1.0); }
`;

const FRAGMENT = `
precision highp float;

uniform vec2 u_res;
uniform float u_time;
uniform vec2 u_mouse;
uniform float u_lens;
uniform float u_cell;
uniform float u_fine;
uniform float u_radius;
uniform float u_intro;
uniform float u_horizon;
uniform float u_scroll;
uniform float u_fadeDir;
uniform vec3 u_ink;
uniform vec3 u_paper;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 4; i++) {
    v += a * noise(p);
    p *= 2.03;
    a *= 0.5;
  }
  return v;
}

float bayer2(vec2 a) { a = floor(a); return fract(a.x / 2.0 + a.y * a.y * 0.75); }
float bayer4(vec2 a) { return bayer2(0.5 * a) * 0.25 + bayer2(a); }
float bayer8(vec2 a) { return bayer4(0.5 * a) * 0.25 + bayer2(a); }

// q: x w [0, aspect], y w [0, 1] liczone od góry
float scene(vec2 q, vec2 cellId, float cellUv) {
  float t = u_time;
  float aspect = u_res.x / u_res.y;
  float h = u_horizon;

  float sunR = 0.15;
  vec2 sun = vec2(aspect * mix(0.66, 0.62, u_fadeDir), h - 0.12 - 0.03 * sin(t * 0.11) + u_scroll * 0.3);

  // linia horyzontu
  if (abs(q.y - h) < cellUv * 0.5) return 0.97;

  if (q.y < h) {
    float up = clamp((h - q.y) / h, 0.0, 1.0);
    float v = 0.03 + 0.62 * exp(-up * 3.6) * (1.0 - u_scroll * 0.6);

    float d = length(q - sun);
    v += 0.34 * exp(-max(d - sunR, 0.0) * 6.0) * (1.0 - u_scroll * 0.5);

    float disc = 1.0 - smoothstep(sunR - 0.004, sunR, d);
    float below = (q.y - sun.y) / sunR;
    float cut = step(fract((q.y - t * 0.012) * 22.0), 0.12 + 0.6 * clamp(below, 0.0, 1.0));
    disc *= 1.0 - step(0.12, below) * cut;
    v = mix(v, 1.0, disc);

    // chmury: ciemne pasma przepływające przed słońcem
    float cl = fbm(vec2(q.x * 1.6 + t * 0.018, q.y * 7.0 - t * 0.004));
    float band = exp(-pow((q.y - (h - 0.26)) / 0.07, 2.0))
               + 0.7 * exp(-pow((q.y - (h - 0.07)) / 0.025, 2.0));
    float cloud = smoothstep(0.5, 0.68, cl) * clamp(band, 0.0, 1.0);
    v = mix(v, v * 0.18, cloud);

    // gwiazdy
    if (up > 0.38) {
      float s = hash(cellId + 17.0);
      if (s > 0.991) v = max(v, step(0.2, sin(t * 1.7 + s * 400.0)));
    }

    // statek daleko na horyzoncie: widać go dopiero w lupie
    float sx = mod(t * 0.006 + 0.35, aspect + 0.2) - 0.1;
    float hull = step(abs(q.x - sx), 0.016 - (h - q.y) * 0.8) * step(h - 0.006, q.y);
    float mast = step(abs(q.x - sx + 0.004), 0.0012) * step(h - 0.03, q.y);
    float sail = step(abs(q.x - sx + 0.0005), 0.009 * (q.y - (h - 0.028)) / 0.022) * step(h - 0.028, q.y) * step(q.y, h - 0.007);
    if (hull + mast + sail > 0.0) v = 0.0;

    return v;
  }

  // ---- woda ----
  float depth = clamp((q.y - h) / (1.0 - h), 0.0, 1.0);
  float persp = 1.0 / (depth + 0.035);
  float v = 0.04 + 0.32 * exp(-depth * 8.0);

  float wobble = noise(vec2(q.x * 3.0 * (0.4 + depth), persp * 0.6 - t * 0.2)) * 3.0;
  float w = sin(persp * 2.2 - t * 1.1 + wobble);
  v += smoothstep(0.55, 1.0, w) * 0.3 * (1.0 - depth * 0.6);

  float dx = q.x - sun.x;
  float width = sunR * (0.55 + depth * 1.4);
  float refl = exp(-pow(dx / width, 2.0) * 2.0);
  float shimmer = noise(vec2(q.x * 18.0 / (1.0 + depth * 2.0), persp * 2.6 - t * 1.6));
  refl *= smoothstep(0.32, 0.62, shimmer + 0.18 * sin(persp * 3.0 - t * 2.4));
  v += refl * 1.1 * (1.0 - depth * 0.4) * (1.0 - u_scroll * 0.7);

  // ląd na pierwszym planie z jasną krawędzią
  float land = 0.865 + 0.055 * sin(q.x * 2.4 + 0.4) + 0.022 * sin(q.x * 6.7 + 1.3);
  if (q.y > land) {
    if (q.y - land < cellUv * 1.1) return 0.8;
    return 0.02 + 0.07 * noise(q * 60.0);
  }

  return v;
}

void main() {
  vec2 p = vec2(gl_FragCoord.x, u_res.y - gl_FragCoord.y);

  float intro = clamp(u_intro, 0.0, 1.0);
  float ease = 1.0 - pow(1.0 - intro, 3.0);
  float base = u_cell * mix(6.0, 1.0, ease);

  float radius = u_radius * u_lens;
  float dm = distance(p, u_mouse);
  bool inLens = dm < radius;

  float cell = inLens ? u_fine : base;
  vec2 cellId = floor(p / cell);
  vec2 center = (cellId + 0.5) * cell;
  if (inLens) center = u_mouse + (center - u_mouse) / 1.7;

  vec2 q = center / u_res.y;
  float cellUv = (inLens ? cell / 1.7 : cell) / u_res.y;
  float v = scene(q, cellId, cellUv);

  // odsłanianie od linii horyzontu
  float reveal = ease * 0.9;
  v *= step(abs(q.y - u_horizon), reveal);

  // Bayer z domieszką szumu: mniej siatki, bardziej "ziarno" jak w druku
  float thr = mix(bayer8(cellId), hash(cellId * 0.731 + 3.1), 0.42);
  float lit = step(thr, v);

  // płynne wejście obrazu w stronę: z lewej (komputer) albo od dołu (telefon)
  vec2 uvFull = p / u_res;
  float f = u_fadeDir < 0.5
    ? smoothstep(0.2, 0.48, uvFull.x)
    : 1.0 - smoothstep(0.6, 0.84, uvFull.y);
  float thr2 = mix(bayer8(cellId + 3.0), hash(cellId * 1.37 + 9.2), 0.5);
  if (thr2 >= f) {
    float onLine = step(abs(q.y - u_horizon), cellUv * 0.5);
    lit = 1.0 - onLine * step(0.0, ease - 0.05);
  }

  // obręcz lupy
  if (u_lens > 0.01 && abs(dm - radius) < max(1.0, u_fine * 0.45)) lit = 1.0 - lit;

  gl_FragColor = vec4(mix(u_ink, u_paper, lit), 1.0);
}
`;

function hexToVec3(hex: string): [number, number, number] {
  const h = hex.replace("#", "");
  const full = h.length === 3 ? h.split("").map((c) => c + c).join("") : h;
  const n = parseInt(full, 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

function compile(gl: WebGLRenderingContext, type: number, source: string) {
  const shader = gl.createShader(type)!;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    console.error(gl.getShaderInfoLog(shader));
  }
  return shader;
}

/** Odległość punktu na wodzie dla oka na 1,7 m (horyzont ok. 4,7 km). */
function waterDistance(y: number, horizon: number): number | null {
  if (y <= horizon) return null;
  const depth = Math.min(1, (y - horizon) / (1 - horizon));
  const horizonMeters = 4650;
  return Math.max(2, horizonMeters * Math.pow(1 - depth, 3.2));
}

export function DitherHorizon({
  ink = "#0d0c0a",
  paper = "#ece6d6",
  cell = 8,
  fineCell = 3,
  lensRadius = 130,
  horizon = 0.6,
  scrollRef,
  onPointer,
  className,
}: DitherHorizonProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const props = useRef({ ink, paper, cell, fineCell, lensRadius, horizon, onPointer, scrollRef });
  useEffect(() => {
    props.current = { ink, paper, cell, fineCell, lensRadius, horizon, onPointer, scrollRef };
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const gl = canvas.getContext("webgl", { antialias: false, alpha: false });
    if (!gl) return;

    const program = gl.createProgram()!;
    const vs = compile(gl, gl.VERTEX_SHADER, VERTEX);
    const fs = compile(gl, gl.FRAGMENT_SHADER, FRAGMENT);
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    gl.useProgram(program);

    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW,
    );
    const position = gl.getAttribLocation(program, "position");
    gl.enableVertexAttribArray(position);
    gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);

    const names = [
      "res", "time", "mouse", "lens", "cell", "fine", "radius",
      "intro", "horizon", "scroll", "fadeDir", "ink", "paper",
    ] as const;
    const u = Object.fromEntries(
      names.map((n) => [n, gl.getUniformLocation(program, `u_${n}`)]),
    ) as Record<(typeof names)[number], WebGLUniformLocation | null>;

    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    // horyzont i kierunek przejścia czytamy z CSS (--horizon, --fade-dir), żeby napis i obraz się zgadzały
    let layout = { horizon: props.current.horizon, fadeDir: 0 };
    const readLayout = () => {
      const cs = getComputedStyle(canvas);
      const h = parseFloat(cs.getPropertyValue("--horizon"));
      const f = parseFloat(cs.getPropertyValue("--fade-dir"));
      layout = {
        horizon: Number.isFinite(h) ? h : props.current.horizon,
        fadeDir: Number.isFinite(f) ? f : 0,
      };
    };
    readLayout();

    let dpr = 1;
    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      const width = Math.max(1, Math.round(canvas.clientWidth * dpr));
      const height = Math.max(1, Math.round(canvas.clientHeight * dpr));
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      gl.viewport(0, 0, canvas.width, canvas.height);
    };

    const mouse = { x: -1e4, y: -1e4, inside: false };
    let lens = 0;
    let elapsed = 20;
    let introStart: number | null = null;
    let last: number | null = null;
    let frame = 0;
    let visible = true;

    const draw = (now: number) => {
      const p = props.current;
      if (last !== null && !still) elapsed += Math.min((now - last) / 1000, 0.1);
      last = now;
      if (introStart === null) introStart = now;
      const intro = still ? 1 : Math.min(1, (now - introStart) / 1800);

      const target = mouse.inside ? 1 : 0;
      lens = still ? target : lens + (target - lens) * 0.16;

      resize();
      gl.uniform2f(u.res, canvas.width, canvas.height);
      gl.uniform1f(u.time, elapsed);
      gl.uniform2f(u.mouse, mouse.x * dpr, mouse.y * dpr);
      gl.uniform1f(u.lens, lens);
      gl.uniform1f(u.cell, Math.round(p.cell * dpr));
      gl.uniform1f(u.fine, Math.max(1, Math.round(p.fineCell * dpr)));
      gl.uniform1f(u.radius, p.lensRadius * dpr);
      gl.uniform1f(u.intro, intro);
      gl.uniform1f(u.horizon, layout.horizon);
      gl.uniform1f(u.fadeDir, layout.fadeDir);
      gl.uniform1f(u.scroll, Math.min(1, Math.max(0, p.scrollRef?.current ?? 0)));
      gl.uniform3fv(u.ink, hexToVec3(p.ink));
      gl.uniform3fv(u.paper, hexToVec3(p.paper));
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    };

    const loop = (now: number) => {
      draw(now);
      if (visible) frame = requestAnimationFrame(loop);
    };

    const start = () => {
      cancelAnimationFrame(frame);
      if (still) {
        frame = requestAnimationFrame(draw);
      } else {
        last = null;
        frame = requestAnimationFrame(loop);
      }
    };
    start();

    const report = () => {
      const p = props.current;
      if (!p.onPointer) return;
      const rect = canvas.getBoundingClientRect();
      const x = mouse.x / rect.width;
      const y = mouse.y / rect.height;
      p.onPointer({ inside: mouse.inside, x, y, meters: waterDistance(y, layout.horizon) });
    };

    const onMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      mouse.x = e.clientX - rect.left;
      mouse.y = e.clientY - rect.top;
      mouse.inside = true;
      report();
      if (still) requestAnimationFrame(draw);
    };
    const onLeave = () => {
      mouse.inside = false;
      report();
      if (still) requestAnimationFrame(draw);
    };
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerdown", onMove);
    canvas.addEventListener("pointerleave", onLeave);
    canvas.addEventListener("pointercancel", onLeave);

    const resizeObserver = new ResizeObserver(() => {
      readLayout();
      if (still) requestAnimationFrame(draw);
    });
    resizeObserver.observe(canvas);

    const io = new IntersectionObserver(([entry]) => {
      const was = visible;
      visible = entry.isIntersecting;
      if (visible && !was) start();
    });
    io.observe(canvas);

    let scrollQueued = false;
    const onScroll = () => {
      if (!still || scrollQueued) return;
      scrollQueued = true;
      requestAnimationFrame((now) => {
        scrollQueued = false;
        draw(now);
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });

    return () => {
      cancelAnimationFrame(frame);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerdown", onMove);
      canvas.removeEventListener("pointerleave", onLeave);
      canvas.removeEventListener("pointercancel", onLeave);
      window.removeEventListener("scroll", onScroll);
      resizeObserver.disconnect();
      io.disconnect();
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={className}
      style={{ display: "block", width: "100%", height: "100%", touchAction: "pan-y", cursor: "none" }}
    />
  );
}
