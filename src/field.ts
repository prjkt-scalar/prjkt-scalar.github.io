// Draws the logo and the contour lines around it. The pointer bends the lines.

import { LOGO } from './logo';
import { clamp, createLoop, createTouch, isMotionReduced, smooth } from './motion';

const PETAL_POINTS = 44;
const STAR_POINTS = 12;
const OPEN_MS = 1500;
const LOGO_RADIUS = 128;
const BEND = 95;
const MIN_BEND_PX = 64; // more than a finger covers

const vertex = `#version 300 es
in vec2 corner;
void main() { gl_Position = vec4(corner, 0.0, 1.0); }`;

// The logo is the same in all four quarters, so only one of them is stored. Lengths are in units
// of the logo, which is 280 wide.
const fragment = `#version 300 es
precision highp float;
uniform vec2 petal[${PETAL_POINTS}];
uniform vec2 star[${STAR_POINTS}];
uniform vec2 size;
uniform vec2 center;
uniform float scale;
uniform vec3 pointer;
uniform float bend;
uniform float opened;
uniform float reach;
uniform vec3 colors[3];
out vec4 color;

const float START = 22.0;
const float STEP = 34.0;

float side(vec2 p, vec2 a, vec2 b, float d, inout float s) {
  vec2 e = b - a, w = p - a;
  vec2 n = w - e * clamp(dot(w, e) / dot(e, e), 0.0, 1.0);
  bvec3 c = bvec3(p.y >= a.y, p.y < b.y, e.x * w.y > e.y * w.x);
  if (all(c) || all(not(c))) s = -s;
  return min(d, dot(n, n));
}

float logo(vec2 p) {
  float d = 1e9, s = 1.0;
  for (int i = 0, j = ${PETAL_POINTS - 1}; i < ${PETAL_POINTS}; j = i, i++) d = side(p, petal[i], petal[j], d, s);
  float petals = s * sqrt(d);
  d = 1e9; s = 1.0;
  for (int i = 0, j = ${STAR_POINTS - 1}; i < ${STAR_POINTS}; j = i, i++) d = side(p, star[i], star[j], d, s);
  return min(petals, s * sqrt(d));
}

void main() {
  vec2 point = vec2(gl_FragCoord.x, size.y - gl_FragCoord.y);
  vec2 p = (point - center) / scale;
  float d = logo(abs(p));
  float pixel = 1.0 / scale;

  vec2 q = (point - pointer.xy) / scale;
  float bent = d + pointer.z * 0.48 * bend * exp(-dot(q, q) / (bend * bend)) * smoothstep(0.0, 60.0, d);
  float ring = (bent - START) / STEP;
  // Like LogoRingsView, rings get thinner further out.
  float width = 0.64 * (1.0 - clamp(d / reach, 0.0, 1.0)) * step(0.0, ring);
  float at = abs(fract(ring) - 0.5 * width);
  at = min(at, abs(fract(ring) - 1.0 - 0.5 * width));
  float soft = fwidth(bent) / STEP;
  float line = (1.0 - smoothstep(-0.5 * soft, 0.5 * soft, at - 0.5 * width)) * smoothstep(0.0, 0.03, width);
  line *= 1.0 - smoothstep(opened - 30.0, opened, d);
  float fill = 1.0 - smoothstep(-0.5 * pixel, 0.5 * pixel, d);

  float x = clamp(0.5 + p.x / (1.7 * reach), 0.0, 1.0);
  vec3 tint = x < 0.54 ? mix(colors[0], colors[1], x / 0.54) : mix(colors[1], colors[2], (x - 0.54) / 0.46);
  float alpha = max(fill, line);
  color = vec4(tint * alpha, alpha);
}`;

const canvas = document.querySelector<HTMLCanvasElement>('#field')!;
const gl = canvas.getContext('webgl2');
if (gl) start(gl);

/** Points of the quarter at the top right, seen from the center of the logo. */
function getPoints(path: string, count: number, end = 1) {
  const element = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  element.setAttribute('d', path);
  const length = element.getTotalLength() * end;
  return Array.from({ length: count }, (_, i) => {
    const { x, y } = element.getPointAtLength((length * i) / (end === 1 ? count : count - 1));
    return [Math.abs(x - 140), Math.abs(y - 140)];
  });
}

function start(gl: WebGL2RenderingContext) {
  const program = gl.createProgram()!;
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(gl.getAttribLocation(program, 'corner'), 2, gl.FLOAT, false, 0, 0);

  const uniform = (name: string) => gl.getUniformLocation(program, name);
  const paths = LOGO.split(/(?<=z) /);
  const petal = getPoints(paths[0], PETAL_POINTS);
  // The last point is past the center, so the quarters meet without a seam.
  const star = [...getPoints(paths[4], STAR_POINTS - 1, 0.25), [-50, -50]];
  gl.uniform2fv(uniform('petal'), petal.flat());
  gl.uniform2fv(uniform('star'), star.flat());
  const [size, center, scale, pointer, bend, opened, reach, colors] =
    ['size', 'center', 'scale', 'pointer', 'bend', 'opened', 'reach', 'colors'].map(uniform);

  let ratio = 1;
  let unit = 1;
  let radius = 0;
  let opening = isMotionReduced() ? 0 : performance.now();
  const wake = createLoop(draw);
  const touch = createTouch(canvas, canvas.parentElement!, wake);

  function layout() {
    const { clientWidth: width, clientHeight: height } = canvas;
    const isWide = matchMedia('(min-width: 901px)').matches;
    ratio = Math.min(2, devicePixelRatio);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    unit = (Math.min(height, 0.6 * width) / 1000) * (isWide ? 1 : 1.35);
    radius = Math.min((isWide ? 0.27 : 0.62) * width, height / 2 - 8 - LOGO_RADIUS * unit) / unit;
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(size, canvas.width, canvas.height);
    gl.uniform2f(center, canvas.width * (isWide ? 0.735 : 0.5), canvas.height * 0.5);
    gl.uniform1f(scale, unit * ratio);
    gl.uniform1f(reach, radius);
    gl.uniform1f(bend, Math.max(BEND, MIN_BEND_PX / unit));
  }

  function updateColors() {
    const style = getComputedStyle(document.documentElement);
    const channels = ['--a1', '--a2', '--a3'].flatMap((name) => {
      const value = parseInt(style.getPropertyValue(name).trim().slice(1), 16);
      return [value >> 16, (value >> 8) & 255, value & 255].map((channel) => channel / 255);
    });
    gl.uniform3fv(colors, channels);
  }

  function draw(now: number, elapsed: number) {
    const isTouchMoving = touch.update(elapsed);
    const progress = opening ? clamp((now - opening) / OPEN_MS) : 1;
    if (progress === 1) opening = 0;

    gl.uniform3f(pointer, touch.x * ratio, touch.y * ratio, smooth(touch.level));
    gl.uniform1f(opened, (1 - (1 - progress) ** 3) * (radius + 30));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    return isTouchMoving || opening > 0;
  }

  addEventListener('pageshow', () => {
    updateColors();
    wake();
  });
  updateColors();
  canvas.classList.add('ready');
  new ResizeObserver(() => {
    layout();
    wake();
  }).observe(canvas);
}
