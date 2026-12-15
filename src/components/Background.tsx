import { useEffect, useRef } from "react";

type RGB = [number, number, number];
export interface Palette {
  c1: RGB;
  c2: RGB;
  c3: RGB;
}

export const hex = (h: string): RGB => {
  const n = parseInt(h.replace("#", ""), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
};
const scale = (c: RGB, k: number): RGB => [Math.min(1, c[0] * k), Math.min(1, c[1] * k), Math.min(1, c[2] * k)];

export const PALETTES = {
  menu: { c1: [0.871, 0.267, 0.231], c2: [0.0, 0.42, 0.706], c3: [0.086, 0.137, 0.145] } as Palette,
  select: { c1: hex("#b0463b"), c2: hex("#2c5d6b"), c3: hex("#161f21") } as Palette,
  round: { c1: hex("#3f8f73"), c2: hex("#1f4b4c"), c3: hex("#0d1819") } as Palette,
  shop: { c1: hex("#c24d3a"), c2: hex("#5b2a34"), c3: hex("#171112") } as Palette,
  cash: { c1: hex("#4aa57a"), c2: hex("#245c46"), c3: hex("#0d1a15") } as Palette,
  over: { c1: hex("#6b2b2b"), c2: hex("#2b3640"), c3: hex("#0b0d0e") } as Palette,
  win: { c1: hex("#d9a63a"), c2: hex("#8a3a2a"), c3: hex("#1b1410") } as Palette,
  boss: (color: string): Palette => {
    const b = hex(color);
    return { c1: scale(b, 0.85), c2: scale(b, 0.4), c3: [0.07, 0.08, 0.09] };
  },
};

const VERT = `attribute vec2 p; void main(){ gl_Position = vec4(p,0.0,1.0); }`;
// Port of Balatro's swirling "paint" background shader.
const FRAG = `
precision highp float;
uniform vec2 uRes;
uniform float uTime;
uniform vec3 uC1;
uniform vec3 uC2;
uniform vec3 uC3;
#define SPIN_ROTATION -2.0
#define SPIN_SPEED 7.0
#define CONTRAST 3.5
#define LIGHTING 0.4
#define SPIN_AMOUNT 0.25
#define PIXEL_FILTER 745.0
#define SPIN_EASE 1.0
void main(){
  vec2 screenSize = uRes;
  vec2 fc = gl_FragCoord.xy;
  float pixel_size = length(screenSize) / PIXEL_FILTER;
  vec2 uv = (floor(fc*(1./pixel_size))*pixel_size - 0.5*screenSize)/length(screenSize);
  float uv_len = length(uv);
  float speed = (SPIN_ROTATION*SPIN_EASE*0.2) + 302.2;
  float new_pixel_angle = atan(uv.y, uv.x) + speed - SPIN_EASE*20.*(1.*SPIN_AMOUNT*uv_len + (1. - 1.*SPIN_AMOUNT));
  vec2 mid = (screenSize/length(screenSize))/2.;
  uv = (vec2((uv_len * cos(new_pixel_angle) + mid.x), (uv_len * sin(new_pixel_angle) + mid.y)) - mid);
  uv *= 30.;
  speed = uTime*(SPIN_SPEED);
  vec2 uv2 = vec2(uv.x+uv.y);
  for(int i=0; i < 5; i++){
    uv2 += sin(max(uv.x, uv.y)) + uv;
    uv  += 0.5*vec2(cos(5.1123314 + 0.353*uv2.y + speed*0.131121), sin(uv2.x - 0.113*speed));
    uv  -= 1.0*cos(uv.x + uv.y) - 1.0*sin(uv.x*0.711 - uv.y);
  }
  float contrast_mod = (0.25*CONTRAST + 0.5*SPIN_AMOUNT + 1.2);
  float paint_res = min(2., max(0.,length(uv)*(0.035)*contrast_mod));
  float c1p = max(0.,1. - contrast_mod*abs(1.-paint_res));
  float c2p = max(0.,1. - contrast_mod*abs(paint_res));
  float c3p = 1. - min(1., c1p + c2p);
  float light = (LIGHTING - 0.2)*max(c1p*5. - 4., 0.) + LIGHTING*max(c2p*5. - 4., 0.);
  vec3 col = (0.3/CONTRAST)*uC1 + (1. - 0.3/CONTRAST)*(uC1*c1p + uC2*c2p + c3p*uC3) + light;
  gl_FragColor = vec4(col, 1.0);
}`;

export function Background({ palette }: { palette: Palette }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const target = useRef<Palette>(palette);
  target.current = palette;

  useEffect(() => {
    const canvas = ref.current!;
    const gl = canvas.getContext("webgl", { antialias: false, alpha: false });
    if (!gl) return;
    const mk = (type: number, src: string) => {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      return s;
    };
    const prog = gl.createProgram()!;
    gl.attachShader(prog, mk(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, mk(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
    gl.useProgram(prog);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, "p");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const uRes = gl.getUniformLocation(prog, "uRes");
    const uTime = gl.getUniformLocation(prog, "uTime");
    const u1 = gl.getUniformLocation(prog, "uC1");
    const u2 = gl.getUniformLocation(prog, "uC2");
    const u3 = gl.getUniformLocation(prog, "uC3");

    const cur: Palette = { c1: [...target.current.c1], c2: [...target.current.c2], c3: [...target.current.c3] };
    const resize = () => {
      // render small and upscale pixelated for the chunky Balatro look
      const w = Math.max(160, Math.round(window.innerWidth / 3));
      const h = Math.max(90, Math.round(window.innerHeight / 3));
      canvas.width = w;
      canvas.height = h;
      gl.viewport(0, 0, w, h);
    };
    resize();
    window.addEventListener("resize", resize);

    let raf = 0;
    let last = performance.now();
    const t0 = last;
    const frame = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      const k = 1 - Math.exp(-dt * 3.5);
      (["c1", "c2", "c3"] as const).forEach((key) => {
        for (let i = 0; i < 3; i++) cur[key][i] += (target.current[key][i] - cur[key][i]) * k;
      });
      gl.uniform2f(uRes, canvas.width, canvas.height);
      gl.uniform1f(uTime, (now - t0) / 1000);
      gl.uniform3fv(u1, cur.c1);
      gl.uniform3fv(u2, cur.c2);
      gl.uniform3fv(u3, cur.c3);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
    };
  }, []);

  return <canvas ref={ref} className="fixed inset-0 -z-10 h-full w-full" style={{ imageRendering: "pixelated", background: "#1a2a2a" }} />;
}
