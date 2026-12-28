import type { Surface } from "./galaxy";

// A single triangle covers the globe. Only the longitude changes per frame.
const shader = `
@group(0) @binding(0) var terrain: texture_2d<f32>;
@group(0) @binding(1) var linear: sampler;
@group(0) @binding(2) var<uniform> turn: f32;

struct Vertex {
  @builtin(position) pos: vec4f,
  @location(0) xy: vec2f,
}
@vertex fn vertex(@builtin(vertex_index) i: u32) -> Vertex {
  let p = array<vec2f,3>(vec2f(-1,-1),vec2f(3,-1),vec2f(-1,3))[i];
  return Vertex(vec4f(p,0,1),p*vec2f(1,-1));
}
@fragment fn fragment(v: Vertex) -> @location(0) vec4f {
  let p=v.xy;
  let d=dot(p,p);
  if(d>=1.) {discard;}
  let z=sqrt(1.-d);
  let uv=vec2f(atan2(p.x,z)/6.2831853+turn, p.y*.5+.5);
  let surface=textureSampleLevel(terrain,linear,uv,0.);
  let sun=max(0.,dot(vec3f(p,z),vec3f(-.86,-.43,.28)));
  let light=max(surface.a,.035+pow(sun,.7));
  let edge=pow(1.-z,3.)*(.12+sun);
  let sky=vec3f(.54,.73,.84)*edge+vec3f(.012,.024,.035);
  return vec4f(surface.rgb*light+sky,1.);
}`;

export async function planetGPU(lost: () => void) {
  if (!navigator.gpu) return;
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("webgpu");
  if (!context) return;
  const adapter = await navigator.gpu.requestAdapter({
    powerPreference: "low-power",
  });
  if (!adapter || adapter.info?.isFallbackAdapter) return;
  const device = await adapter.requestDevice();
  try {
    const format = navigator.gpu.getPreferredCanvasFormat();
    const module = device.createShaderModule({ code: shader });
    const pipeline = await device.createRenderPipelineAsync({
      layout: "auto",
      vertex: { module, entryPoint: "vertex" },
      fragment: { module, entryPoint: "fragment", targets: [{ format }] },
    });
    context.configure({ device, format, alphaMode: "premultiplied" });
    const uniform = device.createBuffer({
      size: 4,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    });
    const sampler = device.createSampler({
      addressModeU: "repeat",
      minFilter: "linear",
      magFilter: "linear",
    });
    const rotation = new Float32Array(1);
    let surface: Surface | undefined,
      texture: GPUTexture | undefined,
      group: GPUBindGroup | undefined;
    let disposed = false;
    function clear() {
      texture?.destroy();
      group = undefined;
      surface = texture = undefined;
    }
    function dispose() {
      if (disposed) return;
      disposed = true;
      clear();
      context!.unconfigure();
      device.destroy();
    }
    function fail() {
      if (disposed) return;
      dispose();
      lost();
    }
    void device.lost.then(fail);
    device.onuncapturederror = fail;
    return {
      dispose,
      clear,
      draw(map: Surface, phase: number) {
        if (disposed) return;
        try {
          if (map !== surface) {
            clear();
            surface = map;
            if (canvas.width !== map.size)
              canvas.width = canvas.height = map.size;
            const size = { width: map.columns, height: map.size };
            texture = device.createTexture({
              size,
              format: "rgba8unorm",
              usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST,
            });
            device.queue.writeTexture(
              { texture },
              map.pixels,
              { bytesPerRow: map.columns * 4 },
              size,
            );
            group = device.createBindGroup({
              layout: pipeline.getBindGroupLayout(0),
              entries: [
                { binding: 0, resource: texture.createView() },
                { binding: 1, resource: sampler },
                { binding: 2, resource: { buffer: uniform } },
              ],
            });
          }
          rotation[0] = (phase / (2 * Math.PI)) % 1;
          device.queue.writeBuffer(uniform, 0, rotation);
          const encoder = device.createCommandEncoder();
          const pass = encoder.beginRenderPass({
            colorAttachments: [
              {
                view: context.getCurrentTexture().createView(),
                loadOp: "clear",
                storeOp: "store",
                clearValue: [0, 0, 0, 0],
              },
            ],
          });
          pass.setPipeline(pipeline);
          pass.setBindGroup(0, group!);
          pass.draw(3);
          pass.end();
          device.queue.submit([encoder.finish()]);
          return canvas;
        } catch {
          fail();
          return;
        }
      },
    };
  } catch {
    device.destroy();
    return;
  }
}
