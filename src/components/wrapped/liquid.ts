//* ---------------------------------------------------------------------------
//* FOLYÉKONY SZÍN — WebGL árnyaló a Wrapped háttere mögött
//* ---------------------------------------------------------------------------
//! MINDEN DIA NÉGY SZÍNBŐL KEVERT TINTA. Egy tartomány-torzított zajmező
//! (fbm a saját torzításán át, kétszer) kavarja a dia alapszínét, mélyebb és
//! világosabb árnyalatát, és egy kis „szikra" színt, ami csak a szálakban
//! villan fel. Lassú, mint a vízbe cseppentett tinta.
//!
//! A VÁLTÁS ONNAN TERJED, AHOL A DIÁK MEGÉRINTETTE. Az új dia tintája egy
//! zajjal szaggatott szélű körként folyik szét az érintés pontjából, a széle
//! egy pillanatra felfénylik, és a mezőt egy gyűrű alakú hullám rázza meg.
//!
//! WebGL 1 (GLSL ES 1.0), hogy minden böngészőben fusson. Ha a kontextus nem
//! jön létre, a hívó a régi, sima színmezős váltásra esik vissza.

export type Liquid = readonly [string, string, string, string];

const VERT = `
attribute vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }
`;

const FRAG = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif

uniform vec2 uRes;
uniform float uTime;
uniform vec3 uP0[4];
uniform vec3 uP1[4];
uniform vec2 uS0;
uniform vec2 uS1;
uniform float uReveal;
uniform vec2 uOrigin;
uniform float uRipple;
uniform vec4 uFrame;
uniform float uRadius;
uniform float uDark;
uniform float uInk0;
uniform float uInk1;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

const mat2 ROT = mat2(0.8, 0.6, -0.6, 0.8);

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 4; i++) {
    v += a * noise(p);
    p = ROT * p * 2.02 + vec2(1.7, 9.2);
    a *= 0.5;
  }
  return v;
}

vec3 liquid(vec2 p, vec3 a, vec3 b, vec3 c, vec3 d, float t) {
  vec2 q = vec2(
    fbm(p + vec2(0.0, t * 0.06)),
    fbm(p + vec2(5.2, 1.3) - vec2(t * 0.05, 0.0))
  );
  vec2 r = vec2(
    fbm(p + 3.2 * q + vec2(1.7, 9.2) + t * 0.08),
    fbm(p + 3.2 * q + vec2(8.3, 2.8) - t * 0.07)
  );
  float f = fbm(p + 3.0 * r);
  vec3 col = mix(b, a, smoothstep(0.18, 0.62, f));
  col = mix(col, c, smoothstep(0.55, 0.98, length(q)) * 0.85);
  col = mix(col, d, smoothstep(0.42, 0.62, r.x * f * 1.7) * 0.7);
  float fil = abs(sin((f + r.y) * 15.0));
  col = mix(col, c, smoothstep(0.965, 1.0, fil) * 0.22);
  return col;
}

// A szöveg védelme: világos betű alatt a túl világos foltok a mély szín felé
// húzódnak, sötét betű alatt a túl sötétek a világos felé. Így a tinta
// akármerre kavarodik, a dia szövege olvasható marad.
vec3 guard(vec3 col, vec3 deep, vec3 light, float inkLight) {
  float l = dot(col, vec3(0.299, 0.587, 0.114));
  vec3 darker = mix(col, deep, smoothstep(0.4, 0.75, l) * 0.6);
  vec3 lighter = mix(col, light, smoothstep(0.42, 0.18, l) * 0.55);
  return mix(lighter, darker, inkLight);
}

float sdBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

void main() {
  vec2 frag = gl_FragCoord.xy;
  float s = min(uRes.x, uRes.y);
  vec2 p = frag / s * 1.45;

  vec2 dv = frag - uOrigin;
  float d = length(dv);
  float ringR = uRipple * s * 1.2;
  float ring = exp(-pow((d - ringR) / (s * 0.07), 2.0)) * exp(-uRipple * 2.2) * step(0.0, uRipple);
  p += (dv / (d + 1.0)) * ring * 0.14;

  float t = uTime;
  vec3 col = guard(liquid(p + uS1, uP1[0], uP1[1], uP1[2], uP1[3], t), uP1[1], uP1[2], uInk1);

  if (uReveal < 1.0) {
    vec3 old = guard(liquid(p + uS0, uP0[0], uP0[1], uP0[2], uP0[3], t), uP0[1], uP0[2], uInk0);
    float e = (fbm(p * 2.3 + t * 0.4) - 0.5) * 0.5 * s;
    float R = uReveal * length(uRes) * 1.15;
    float m = smoothstep(R + s * 0.05, R - s * 0.05, d + e);
    vec3 next = col;
    col = mix(old, next, m);
    col = mix(col, uP1[3], 0.55 * exp(-pow((d + e - R) / (s * 0.025), 2.0)) * (1.0 - uReveal));
  }

  vec2 fc = uFrame.xy + uFrame.zw * 0.5;
  float sd = sdBox(frag - fc, uFrame.zw * 0.5, uRadius);
  float outside = smoothstep(0.0, 3.0, sd) * uDark;
  float l = dot(col, vec3(0.299, 0.587, 0.114));
  vec3 dim = mix(col, vec3(l), 0.3) * 0.52;
  col = mix(col, dim, outside);

  gl_FragColor = vec4(col, 1.0);
}
`;

export type LiquidFrame = {
  /** Mind vászon-képpontban, bal alsó sarokból (GL-koordináta). */
  origin: [number, number];
  frame: [number, number, number, number];
  radius: number;
  /** 1 = a kereten kívül sötétített színpad (asztal), 0 = a keret a teljes kép. */
  dark: number;
};

export type LiquidUniforms = LiquidFrame & {
  time: number;
  prev: Liquid;
  next: Liquid;
  /** Világos-e a dia szövege (1) vagy sötét (0) — a kontrasztvédelemhez. */
  prevInk: number;
  nextInk: number;
  prevSeed: [number, number];
  nextSeed: [number, number];
  /** 0–1: mennyit foglalt el az új tinta. */
  reveal: number;
  /** Másodperc az érintés óta; negatív = nincs hullám. */
  ripple: number;
};

export type LiquidRenderer = {
  draw: (u: LiquidUniforms) => void;
  dispose: () => void;
};

const NAMES = [
  "uRes",
  "uTime",
  "uP0",
  "uP1",
  "uS0",
  "uS1",
  "uReveal",
  "uOrigin",
  "uRipple",
  "uFrame",
  "uRadius",
  "uDark",
  "uInk0",
  "uInk1",
] as const;

export function createLiquid(
  canvas: HTMLCanvasElement,
  opts: { preserve?: boolean } = {},
): LiquidRenderer | null {
  const gl = canvas.getContext("webgl", {
    antialias: false,
    alpha: false,
    depth: false,
    stencil: false,
    premultipliedAlpha: false,
    preserveDrawingBuffer: opts.preserve ?? false,
    powerPreference: "low-power",
  });
  if (!gl) return null;

  const compile = (type: number, src: string) => {
    const sh = gl.createShader(type);
    if (!sh) return null;
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      gl.deleteShader(sh);
      return null;
    }
    return sh;
  };
  const vs = compile(gl.VERTEX_SHADER, VERT);
  const fs = compile(gl.FRAGMENT_SHADER, FRAG);
  const prog = gl.createProgram();
  if (!vs || !fs || !prog) return null;
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
  // biome-ignore lint/correctness/useHookAtTopLevel: WebGL-hívás, nem React-hook
  gl.useProgram(prog);

  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 3, -1, -1, 3]),
    gl.STATIC_DRAW,
  );
  const aPos = gl.getAttribLocation(prog, "aPos");
  gl.enableVertexAttribArray(aPos);
  gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

  const loc = Object.fromEntries(
    NAMES.map((n) => [n, gl.getUniformLocation(prog, n)]),
  ) as Record<(typeof NAMES)[number], WebGLUniformLocation | null>;

  const paletteCache = new Map<Liquid, Float32Array>();
  const palette = (p: Liquid) => {
    let out = paletteCache.get(p);
    if (!out) {
      out = new Float32Array(p.flatMap(hexToRgb));
      paletteCache.set(p, out);
    }
    return out;
  };

  return {
    draw(u) {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(loc.uRes, canvas.width, canvas.height);
      gl.uniform1f(loc.uTime, u.time);
      gl.uniform3fv(loc.uP0, palette(u.prev));
      gl.uniform3fv(loc.uP1, palette(u.next));
      gl.uniform2f(loc.uS0, u.prevSeed[0], u.prevSeed[1]);
      gl.uniform2f(loc.uS1, u.nextSeed[0], u.nextSeed[1]);
      gl.uniform1f(loc.uReveal, u.reveal);
      gl.uniform2f(loc.uOrigin, u.origin[0], u.origin[1]);
      gl.uniform1f(loc.uRipple, u.ripple);
      gl.uniform4f(loc.uFrame, ...u.frame);
      gl.uniform1f(loc.uRadius, u.radius);
      gl.uniform1f(loc.uDark, u.dark);
      gl.uniform1f(loc.uInk0, u.prevInk);
      gl.uniform1f(loc.uInk1, u.nextInk);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    //! NEM DOBJA EL A KONTEXTUST. Fejlesztéskor a React kétszer csatol: ha
    //! itt `loseContext()` állna, a második csatolás ugyanattól a vászontól
    //! a halott kontextust kapná vissza, és a tinta sosem indulna el. A
    //! program és a puffer felszabadítása elég; a kontextust a vászonnal
    //! együtt a böngésző takarítja.
    dispose() {
      gl.deleteBuffer(buf);
      gl.deleteProgram(prog);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
    },
  };
}

function hexToRgb(hex: string): number[] {
  const h = hex.replace("#", "");
  return [0, 2, 4].map((i) => Number.parseInt(h.slice(i, i + 2), 16) / 255);
}

//* Diánként más-más kiindulópont a zajmezőben, hogy az új tinta ne csak
//* átszínezze a régit, hanem tényleg más mintával folyjon be.
export function seedFor(index: number): [number, number] {
  return [((index * 7.31) % 19) + 0.5, ((index * 3.77) % 13) + 0.5];
}

//* A megosztható képhez: egyetlen, rögzített pillanat a tintából.
//! A WEBGL-KONTEXTUS AZONNAL ELENGEDVE. Az előnézet minden háttércserénél új
//! képet rajzol; ha minden hívás egy élő kontextust hagyna maga után, a
//! böngésző a tizenhatodik körül a legrégebbit — a színpad tintáját — dobná
//! el. Ezért a kész képet egy sima 2D vászonra másoljuk, és a GL-t elengedjük.
export function paintLiquid(
  w: number,
  h: number,
  palette: Liquid,
  {
    inkLight = 1,
    time = 7.3,
    seed = [3.1, 1.7],
  }: { inkLight?: number; time?: number; seed?: [number, number] } = {},
): HTMLCanvasElement | null {
  const gl = document.createElement("canvas");
  gl.width = w;
  gl.height = h;
  const r = createLiquid(gl, { preserve: true });
  if (!r) return null;
  r.draw({
    time,
    prev: palette,
    next: palette,
    prevInk: inkLight,
    nextInk: inkLight,
    prevSeed: seed,
    nextSeed: seed,
    reveal: 1,
    ripple: -1,
    origin: [w / 2, h / 2],
    frame: [0, 0, w, h],
    radius: 0,
    dark: 0,
  });
  const out = document.createElement("canvas");
  out.width = w;
  out.height = h;
  out.getContext("2d")?.drawImage(gl, 0, 0);
  r.dispose();
  gl.getContext("webgl")?.getExtension("WEBGL_lose_context")?.loseContext();
  return out;
}

//* Világos-e egy szövegszín (relatív fénysűrűség szerint).
export function isLightInk(hex: string): number {
  const [r, g, b] = hexToRgb(hex);
  return 0.299 * r + 0.587 * g + 0.114 * b > 0.5 ? 1 : 0;
}
