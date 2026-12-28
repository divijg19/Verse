import { random } from "./galaxy";
import type { Galaxy } from "./universe";

// The star volume is drawn in one call. Disk coordinates are in units of
// galactic radius; the camera approaches along the inclined disk's normal.
const vertex = `#version 300 es
layout(location=0) in vec3 position;
layout(location=1) in vec3 tint;
layout(location=2) in float magnitude;
uniform vec2 size,origin;
uniform float radius,pitch,turn,roll,zoom,exposure,time;
out vec3 flux;
mat2 rotation(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
void main(){
  vec3 p=position;
  p.xy=rotation(turn+time*.001/(.2+length(p.xy)))*p.xy;
  p.yz=rotation(pitch)*p.yz;
  float distanceToCamera=1.-p.z*min(zoom*.28,1.8);
  float perspective=1./max(.06,distanceToCamera);
  vec2 pixel=origin+rotation(roll)*p.xy*radius*perspective;
  gl_Position=vec4((pixel/size*2.-1.)*vec2(1,-1),distanceToCamera<.06?2.:0.,1.);
  float diameter=magnitude*sqrt(zoom)*perspective;
  gl_PointSize=clamp(diameter,1.,18.);
  flux=tint*exposure*min(1.,diameter*diameter)*smoothstep(.06,.26,distanceToCamera);
}`;
const fragment = `#version 300 es
precision highp float;
in vec3 flux;
out vec4 color;
void main(){
  vec2 p=gl_PointCoord*2.-1.;
  float d=dot(p,p);
  color=vec4(flux*(exp(-6.*d)+.07*exp(-2.*d)),1.);
}`;

export function stardust(canvas: HTMLCanvasElement, count: number) {
  const gl = canvas.getContext("webgl2", {
    alpha: false,
    antialias: false,
    depth: false,
    powerPreference: "low-power",
  });
  if (!gl) return;
  const program = gl.createProgram(),
    buffer = gl.createBuffer();
  const dispose = () => {
    gl.deleteBuffer(buffer);
    gl.deleteProgram(program);
  };
  if (!program || !buffer) return dispose();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const shader = gl.createShader(type);
    if (!shader) {
      dispose();
      return;
    }
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.warn(gl.getProgramInfoLog(program));
    dispose();
    return;
  }
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  const data = new Float32Array(count * 7);
  const populate = (galaxy: Galaxy) => {
    const elliptical =
      galaxy.shape === "Elliptical" || galaxy.shape === "Lenticular";
    const irregular = galaxy.shape === "Irregular" || galaxy.shape === "Dwarf";
    const rand = random(71 + galaxy.seed);
    for (let i = 0; i < count; i++) {
      const halo = i % 13 === 0,
        bulge = i % 5 === 0;
      const r = halo
        ? 1.55 * rand()
        : bulge
          ? rand() ** 2 * 0.24
          : rand() ** 1.25;
      const width =
        elliptical || halo || bulge
          ? 6.28
          : irregular
            ? 2.5
            : 0.16 + 0.45 * rand();
      const angle =
        Math.PI * (i % 2) -
        1 -
        Math.log(1 + 10 * r) * 3.8 +
        width * (rand() + rand() + rand() - 1.5);
      const z =
        (rand() + rand() + rand() - 1.5) *
        (halo ? 0.78 : bulge ? 0.18 : elliptical ? 0.57 : 0.04);
      const warm = bulge || rand() < (elliptical ? 0.82 : 0.24),
        pink = !warm && rand() < 0.09;
      const s = rand() ** 6;
      const k = i * 7;
      data[k] = r * Math.cos(angle);
      data[k + 1] =
        r *
        Math.sin(angle) *
        (galaxy.shape === "Barred spiral" && r < 0.26 ? 0.35 : 1);
      data[k + 2] = z;
      data[k + 3] = warm || pink ? 1 : 0.49;
      data[k + 4] = warm ? 0.73 : pink ? 0.36 : 0.69;
      data[k + 5] = warm ? 0.4 : pink ? 0.58 : 1;
      data[k + 6] = 0.55 + s * 2.6 + (i % 733 === 0 ? 5 : 0);
    }
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
  };
  for (let i = 0; i < 3; i++) {
    gl.vertexAttribPointer(i, i === 2 ? 1 : 3, gl.FLOAT, false, 28, i * 12);
    gl.enableVertexAttribArray(i);
  }
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE);
  const loc = (name: string) => gl.getUniformLocation(program, name);
  const size = loc("size"),
    origin = loc("origin");
  const values = [
    "radius",
    "pitch",
    "turn",
    "roll",
    "zoom",
    "exposure",
    "time",
  ].map(loc);
  return {
    dispose,
    populate,
    draw(
      w: number,
      h: number,
      x: number,
      y: number,
      r: number,
      pitch: number,
      turn: number,
      roll: number,
      zoom: number,
      exposure: number,
      time: number,
    ) {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clear(gl.COLOR_BUFFER_BIT);
      if (exposure <= 0) return;
      gl.uniform2f(size, w, h);
      gl.uniform2f(origin, x, y);
      [r, pitch, turn, roll, zoom, exposure, time].forEach((v, i) =>
        gl.uniform1f(values[i]!, v),
      );
      gl.drawArrays(gl.POINTS, 0, count);
    },
  };
}
