"use client";

import { useEffect, useRef } from "react";
import flow from "./flow.module.css";

const FRAGMENT = `precision highp float;
uniform vec2 u_size;
uniform float u_time;
uniform vec3 u_colour;
#define PX (1.0 / u_size.y)

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
}
float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
float fbm(vec2 p) {
  float value = 0.0;
  float weight = 0.5;
  for (int i = 0; i < 5; i++) {
    value += weight * noise(p);
    p = p * 2.02 + vec2(17.1, 9.2);
    weight *= 0.5;
  }
  return value;
}
float grain() {
  return hash(gl_FragCoord.xy * 0.731 + floor(u_time * 12.0) * 1.37) - 0.5;
}

vec3 scene(vec2 uv, float aspect, float t, vec3 colour) {
  vec2 p = vec2(uv.x * aspect, uv.y);
  vec2 bend = vec2(noise(p * 0.7 + vec2(t * 0.05, 0.0)), noise(p * 0.7 + vec2(4.7, t * 0.04)));
  float cloud = noise(p * 0.95 + bend * 1.9 + vec2(-t * 0.03, t * 0.02)) * 0.75 + noise(p * 1.7 - bend + 3.0) * 0.25;
  cloud = smoothstep(0.36, 0.72, cloud);

  vec3 night = vec3(0.045, 0.045, 0.085);
  vec3 pale = mix(colour, vec3(1.0, 0.8, 0.95), 0.74);
  vec3 c = mix(night, colour, smoothstep(0.0, 0.5, cloud));
  c = mix(c, pale, smoothstep(0.45, 1.0, cloud));
  return c + grain() * (0.1 + 0.22 * cloud);
}

void main() {
  vec2 uv = gl_FragCoord.xy / u_size;
  gl_FragColor = vec4(scene(uv, u_size.x / u_size.y, u_time, u_colour), 1.0);
}`;

const VERTEX = "attribute vec2 corner; void main() { gl_Position = vec4(corner, 0.0, 1.0); }";

function prepare(gl) {
  const program = gl.createProgram();
  if (!program) return null;
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) {
    const shader = gl.createShader(type);
    if (!shader) {
      gl.deleteProgram(program);
      return null;
    }
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return null;
  }
  const buffer = gl.createBuffer();
  if (!buffer) {
    gl.deleteProgram(program);
    return null;
  }
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const corner = gl.getAttribLocation(program, "corner");
  gl.enableVertexAttribArray(corner);
  gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
  return {
    size: gl.getUniformLocation(program, "u_size"),
    time: gl.getUniformLocation(program, "u_time"),
    tone: gl.getUniformLocation(program, "u_colour"),
    dispose() {
      gl.deleteBuffer(buffer);
      gl.useProgram(null);
      gl.deleteProgram(program);
    },
  };
}

export default function GrainGlow() {
  const ref = useRef(null);
  useEffect(() => {
    const canvas = ref.current;
    const gl = canvas.getContext("webgl", { antialias: false, depth: false });
    if (!gl) return;
    let scene = prepare(gl);
    if (!scene) return;

    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const style = getComputedStyle(canvas);
    let frame = 0;
    let last = 0;
    let elapsed = 0;
    let visible = true;
    let previousColour;
    const draw = (now) => {
      frame = 0;
      if (!scene || !visible || document.hidden) return;
      if (!motion.matches) frame = requestAnimationFrame(draw);
      // Two cloud samples per grain change. No extra pixel density on 4K displays.
      if (last && now - last < 1000 / 24 - 1) return;
      if (last) elapsed += (now - last) / 1000;
      last = now;
      if (style.color !== previousColour) {
        previousColour = style.color;
        const rgb = previousColour.match(/[\d.]+/g)?.slice(0, 3);
        if (rgb) gl.uniform3fv(scene.tone, previousColour.startsWith("color(") ? rgb.map(Number) : rgb.map((value) => value / 255));
      }
      gl.uniform1f(scene.time, motion.matches ? 8 : elapsed);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    const refresh = () => {
      cancelAnimationFrame(frame);
      last = 0;
      if (visible && !document.hidden && scene) frame = requestAnimationFrame(draw);
    };
    const resize = () => {
      if (!scene) return;
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      const scale = Math.min(1, Math.sqrt(2073600 / Math.max(1, w * h)));
      canvas.width = Math.max(1, Math.round(w * scale));
      canvas.height = Math.max(1, Math.round(h * scale));
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(scene.size, canvas.width, canvas.height);
      refresh();
    };
    const lost = (event) => {
      event.preventDefault();
      cancelAnimationFrame(frame);
      scene = null;
    };
    const restored = () => {
      scene = prepare(gl);
      previousColour = undefined;
      resize();
    };
    const sized = new ResizeObserver(resize);
    const watched = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      refresh();
    });
    sized.observe(canvas);
    watched.observe(canvas);
    motion.addEventListener("change", refresh);
    document.addEventListener("visibilitychange", refresh);
    canvas.addEventListener("webglcontextlost", lost);
    canvas.addEventListener("webglcontextrestored", restored);
    return () => {
      cancelAnimationFrame(frame);
      sized.disconnect();
      watched.disconnect();
      motion.removeEventListener("change", refresh);
      document.removeEventListener("visibilitychange", refresh);
      canvas.removeEventListener("webglcontextlost", lost);
      canvas.removeEventListener("webglcontextrestored", restored);
      scene?.dispose();
    };
  }, []);

  return <canvas ref={ref} className={flow.art} aria-hidden="true" />;
}
