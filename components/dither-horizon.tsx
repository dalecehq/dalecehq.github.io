"use client";

import { useEffect, useRef } from "react";

/**
 * 1-bitowy, animowany horyzont rysowany w WebGL.
 * Scena (niebo, słońce, chmury, morze, odbicie, ląd) liczona jest dla środka
 * każdej "grubej" komórki i progowana macierzą Bayera 8x8. Lupa powiększa
 * i drobi piksel, żeby było widać dalej. Domyślnie stoi na statku w środku
 * słońca, który niesie flagę z napisem DALECE (czytelnym dopiero w lupie);
 * kursor (albo palec) może ją przejąć, a po zejściu z obrazu wraca na statek.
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

/** Powiększenie w lupie. */
const ZOOM = 1.7;
/** Lupa otwiera się na statku chwilę po wejściu obrazu (intro trwa INTRO_S). */
const INTRO_S = 1.8;
const LENS_OPEN_S = INTRO_S + 0.35;

/**
 * Statek rysowany jest w komórkach lupy (1 komórka = 1 drobny piksel pod lupą),
 * żeby litery na fladze trafiały dokładnie w siatkę i były ostre.
 * Środek jego obrysu (x od -34 do 18, y od -1 do 42, licząc od stopy masztu
 * na horyzoncie) stoi pod środkiem słońca; tam też domyślnie stoi lupa.
 */
const BOAT_CX = -8;
const BOAT_CY = 20.5;

/** DALECE z czcionki Tiny5: litery 4 × 5 px z odstępem 1 px, wiersze od góry. */
const FLAG_TEXT = [
  "###...##..#....####..##..####",
  "#..#.#..#.#....#....#..#.#...",
  "#..#.####.#....###..#....###.",
  "#..#.#..#.#....#....#..#.#...",
  "###..#..#.####.####..##..####",
];
const FLAG_W = FLAG_TEXT[0].length;

// GLSL ES 1.0 nie ma stałych tablic ani operacji bitowych: kolumna napisu to liczba 0..31 (bit 0 = górny wiersz)
const FLAG_COLUMNS = Array.from({ length: FLAG_W }, (_, c) => {
  const bits = FLAG_TEXT.reduce((acc, row, r) => acc + (row[c] === "#" ? 2 ** r : 0), 0);
  return `  if (c < ${c}.5) return ${bits}.0;`;
}).join("\n");

const glsl = (n: number) => n.toFixed(4);

const VERTEX = `
attribute vec2 position;
void main() { gl_Position = vec4(position, 0.0, 1.0); }
`;

const FRAGMENT = `
precision highp float;

uniform vec2 u_res;
uniform float u_time;
uniform vec2 u_mouse; // środek lupy (kursor albo statek)
uniform float u_lens;
uniform float u_cell;
uniform float u_fine;
uniform float u_radius;
uniform float u_intro;
uniform float u_horizon;
uniform float u_scroll;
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

vec2 sunAt() {
  return vec2(0.5 * u_res.x / u_res.y, u_horizon - 0.12 - 0.03 * sin(u_time * 0.11) + u_scroll * 0.3);
}

// kolumna napisu DALECE, c = 0..${FLAG_W - 1}
float flagColumn(float c) {
${FLAG_COLUMNS}
  return 0.0;
}

float flagLetter(float c, float r) {
  if (c < 0.0 || c > ${FLAG_W - 1}.0 || r < 0.0 || r > 4.0) return 0.0;
  return mod(floor(flagColumn(c) / exp2(r) + 0.01), 2.0);
}

// statek w komórkach lupy: x w prawo, y w górę, (0, 0) = stopa masztu tuż nad horyzontem
// 0 = nic, 1 = sylwetka, 2 = litera na fladze
float boat(vec2 b, float t) {
  float x = b.x;
  float y = b.y;

  // kadłub, lekko zanurzony
  if (y >= -1.0 && y <= 4.0 && abs(x + 0.5) < 14.0 + y) return 1.0;
  // maszt
  if (x >= 0.0 && x <= 1.0 && y >= 5.0 && y <= 41.0) return 1.0;
  // fok (z przodu) i grot (z tyłu), z przerwą przy maszcie i nad pokładem
  if (x >= 3.0 && y >= 8.0 && y <= 32.0 && x - 3.0 < (33.0 - y) * 0.55) return 1.0;
  if (x <= -2.0 && y >= 8.0 && y <= 30.0 && -2.0 - x < (31.0 - y) * 0.6) return 1.0;

  // flaga przy szczycie masztu, powiewa w stronę rufy: całe litery przeskakują o komórkę,
  // więc napis zostaje czytelny; im dalej od masztu, tym mocniej
  float c = x + 31.0; // 0..30 to płat flagi, < 0 to jaskółczy ogon
  if (c < -3.0 || c > 30.0) return 0.0;
  float seg = clamp(floor((c - 1.0) / 5.0), 0.0, 5.0); // litera 0..5 (D…E)
  float amp = (5.0 - seg) / 5.0 * 1.2;
  float r = 40.0 - y + floor(sin(seg * 1.1 - t * 2.2) * amp + 0.5); // wiersz 0..6 od góry
  if (r < 0.0 || r > 6.0) return 0.0;
  if (c < 0.0 && abs(r - 3.0) < -c) return 0.0;
  return 1.0 + flagLetter(c - 1.0, r - 1.0);
}

// q: x w [0, aspect], y w [0, 1] liczone od góry; b: wynik boat()
float scene(vec2 q, vec2 cellId, float cellUv, float b) {
  float t = u_time;
  float h = u_horizon;

  float sunR = 0.15;
  vec2 sun = sunAt();

  if (b > 1.5) return 1.0;
  if (b > 0.5) return -1.0;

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
  if (inLens) center = u_mouse + (center - u_mouse) / ${glsl(ZOOM)};

  // statek: stopa masztu na horyzoncie, środek obrysu pod środkiem słońca
  float unit = u_fine / ${glsl(ZOOM)};
  vec2 origin = vec2(sunAt().x * u_res.y + ${glsl(-BOAT_CX)} * unit, u_horizon * u_res.y);
  vec2 bc;
  if (inLens) {
    // w lupie siatka statku pokrywa się z siatką pikseli, więc litery są ostre
    vec2 anchor = floor((u_mouse + (origin - u_mouse) * ${glsl(ZOOM)}) / cell + 0.5);
    bc = vec2(cellId.x - anchor.x, anchor.y - cellId.y - 1.0);
  } else {
    vec2 d = (center - origin) / unit;
    bc = floor(vec2(d.x, -d.y));
  }
  float b = boat(bc, u_time);
  if (!inLens) b = min(b, 1.0); // poza lupą flaga to sama sylwetka

  vec2 q = center / u_res.y;
  float cellUv = (inLens ? cell / ${glsl(ZOOM)} : cell) / u_res.y;
  float v = scene(q, cellId, cellUv, b);

  // odsłanianie od linii horyzontu
  float reveal = ease * 0.9;
  v *= step(abs(q.y - u_horizon), reveal);

  // Bayer z domieszką szumu: mniej siatki, bardziej "ziarno" jak w druku
  float thr = mix(bayer8(cellId), hash(cellId * 0.731 + 3.1), 0.42);
  float lit = step(thr, v);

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
      "intro", "horizon", "scroll", "ink", "paper",
    ] as const;
    const u = Object.fromEntries(
      names.map((n) => [n, gl.getUniformLocation(program, `u_${n}`)]),
    ) as Record<(typeof names)[number], WebGLUniformLocation | null>;

    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    // wysokość horyzontu czytamy z CSS (--horizon), inna na telefonie i na komputerze
    let layout = { horizon: props.current.horizon };
    const readLayout = () => {
      const h = parseFloat(getComputedStyle(canvas).getPropertyValue("--horizon"));
      layout = { horizon: Number.isFinite(h) ? h : props.current.horizon };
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

    const mouse = { x: 0, y: 0, inside: false };
    // środek lupy w px CSS; płynie do kursora albo z powrotem na statek
    const lensAt = { x: Number.NaN, y: Number.NaN };
    let following = false; // lupa dogoniła kursor i chodzi za nim 1:1
    let lens = 0;
    let elapsed = 20;
    let introStart: number | null = null;
    let last: number | null = null;
    let frame = 0;
    let visible = true;

    // wygładzanie niezależne od częstotliwości odświeżania (rate = udział na klatkę przy 60 Hz)
    const ease = (rate: number, dt: number) => 1 - Math.pow(1 - rate, dt * 60);

    const draw = (now: number) => {
      const p = props.current;
      const dt = last === null ? 0 : Math.min((now - last) / 1000, 0.1);
      if (!still) elapsed += dt;
      last = now;
      if (introStart === null) introStart = now;
      const since = (now - introStart) / 1000;
      const intro = still ? 1 : Math.min(1, since / INTRO_S);

      resize();
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;

      // domyślne ułożenie: lupa na środku statku (pod środkiem słońca, na linii horyzontu)
      const fine = Math.max(1, Math.round(p.fineCell * dpr));
      const unit = fine / ZOOM / dpr; // komórka statku w px CSS
      const boatX = w * 0.5;
      const boatY = h * layout.horizon - BOAT_CY * unit;
      const tx = mouse.inside ? mouse.x : boatX;
      const ty = mouse.inside ? mouse.y : boatY;
      if (still || Number.isNaN(lensAt.x) || (mouse.inside && following)) {
        lensAt.x = tx;
        lensAt.y = ty;
      } else {
        const k = ease(mouse.inside ? 0.35 : 0.07, dt);
        lensAt.x += (tx - lensAt.x) * k;
        lensAt.y += (ty - lensAt.y) * k;
        if (mouse.inside && Math.hypot(tx - lensAt.x, ty - lensAt.y) < 1) following = true;
      }

      const open = mouse.inside || still || since > LENS_OPEN_S ? 1 : 0;
      lens = still ? open : lens + (open - lens) * ease(mouse.inside ? 0.16 : 0.05, dt);

      gl.uniform2f(u.res, canvas.width, canvas.height);
      gl.uniform1f(u.time, elapsed);
      gl.uniform2f(u.mouse, lensAt.x * dpr, lensAt.y * dpr);
      gl.uniform1f(u.lens, lens);
      gl.uniform1f(u.cell, Math.round(p.cell * dpr));
      gl.uniform1f(u.fine, fine);
      // na wąskim telefonie lupa nie może zasłonić połowy obrazu
      gl.uniform1f(u.radius, Math.min(p.lensRadius, w * 0.32) * dpr);
      gl.uniform1f(u.intro, intro);
      gl.uniform1f(u.horizon, layout.horizon);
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
      if (!mouse.inside) following = false;
      mouse.inside = true;
      report();
      if (still) requestAnimationFrame(draw);
    };
    const onLeave = () => {
      mouse.inside = false;
      following = false;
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
