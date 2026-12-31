"use client";

import { useEffect, useRef } from "react";

/* Ray-marched padlock. WebGL2, no libraries. */

const VERT = `#version 300 es
void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}`;

const FRAG = `#version 300 es
precision highp float;
out vec4 o;
uniform vec2 uC;
uniform float uS,uYaw,uTilt,uOpen,uFade,uRoll;

float box(vec3 p,vec3 b,float r){vec3 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-r;}
float seg(vec3 p,vec3 a,vec3 b){vec3 pa=p-a,ba=b-a;return length(pa-ba*clamp(dot(pa,ba)/dot(ba,ba),0.,1.));}
mat2 rot(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}

float shackle(vec3 p){
  p.y-=uOpen*.5;
  p.x-=.58;p.xz=rot(uOpen*1.1)*p.xz;p.x+=.58;   // swing around the right leg
  vec3 q=p-vec3(0,.85,0);
  float arc=q.y>0.?length(vec2(length(q.xy)-.58,q.z)):1e3;
  float l=seg(p,vec3(-.58,.3,0),vec3(-.58,.85,0));
  float r=seg(p,vec3(.58,-.1,0),vec3(.58,.85,0));
  return min(arc,min(l,r))-.14;
}
float body(vec3 p){
  vec3 q=p-vec3(0,-.45,0);
  float d=box(q,vec3(1.,.8,.36),.2);
  float key=min(length(q.xy-vec2(0,.1))-.17,max(abs(q.x)-.07,abs(q.y+.17)-.24));
  d=max(d,-max(key,.28-abs(q.z)));              // keyhole, both faces
  float groove=abs(box(q,vec3(.82,.62,1.),.12))-.012;
  return max(d,-max(groove,.335-abs(q.z)));     // inset frame line
}
float map(vec3 p){return min(body(p),shackle(p));}

float strip(float x,float c,float w){return smoothstep(w,w*.4,abs(x-c));}
vec3 studio(vec3 d){
  float a=atan(d.x,d.z);
  float v=.05+1.3*strip(a,-.8,.35)+.6*strip(a,1.7,.25)+.3*strip(a,-2.4,.3);
  v*=smoothstep(-.9,-.2,d.y);
  v+=.9*smoothstep(.55,.95,d.y);
  return vec3(v);
}

void main(){
  vec2 q=rot(uRoll)*((gl_FragCoord.xy-uC)/uS);
  vec3 ro=vec3(0,0,7),rd=normalize(vec3(q,0)-ro);
  mat3 R=mat3(1,0,0, 0,cos(uTilt),sin(uTilt), 0,-sin(uTilt),cos(uTilt))
        *mat3(cos(uYaw),0,-sin(uYaw), 0,1,0, sin(uYaw),0,cos(uYaw));
  mat3 iR=transpose(R);
  vec3 o0=iR*ro,dir=iR*rd;
  float b=dot(o0,dir),h=b*b-dot(o0,o0)+6.5;     // bounding sphere
  o=vec4(0);
  if(h<0.)return;
  float t=-b-sqrt(h),end=-b+sqrt(h),px=1.2/uS,best=1e3,bt=t;
  for(int i=0;i<90;i++){
    float d=map(o0+dir*t);
    if(d<best){best=d;bt=t;}
    if(d<.001||t>end)break;
    t+=d;
  }
  if(best>px)return;
  vec3 p=o0+dir*bt;
  vec2 e=vec2(.002,-.002);
  vec3 n=normalize(e.xyy*map(p+e.xyy)+e.yyx*map(p+e.yyx)+e.yxy*map(p+e.yxy)+e.xxx*map(p+e.xxx));
  vec3 wn=R*n;
  float metal=step(shackle(p),body(p));
  float fr=pow(1.-max(dot(wn,-rd),0.),4.);
  vec3 refl=studio(reflect(rd,wn));
  vec3 col=refl*mix(.16,.75,metal)+refl*fr*.6+mix(.012,.04,metal);
  if(metal<.5&&abs(p.z)<.34&&abs(p.x)<.3&&abs(p.y+.45)<.45)col*=.15;  // dark inside keyhole
  col=pow(col/(1.+col*.35),vec3(1./2.2));
  float a=(1.-smoothstep(0.,px,best))*uFade;
  o=vec4(col*a,a);
}`;

/* one pose per stop down the page: x, y (fraction of viewport), size, yaw, tilt, open */
const WIDE = [
  [0.0, 0.03, 0.17, 0.45, 0.12, 0],
  [0.25, 0.02, 0.2, Math.PI * 2 - 0.6, 0.12, 0],
  [-0.25, 0.04, 0.2, Math.PI * 4 + 0.5, 0.18, 1],
  [0.27, 0.0, 0.17, Math.PI * 6 - 0.35, 0.1, 0],
];
const TALL = [
  [0, 0.02, 0.17, 0.45, 0.14, 0],
  [0, 0, 0.22, Math.PI * 2 - 0.6, 0.1, 0],
  [0, 0, 0.22, Math.PI * 4 + 0.5, 0.18, 1],
  [0, 0, 0.2, Math.PI * 6 - 0.35, 0.1, 0],
];

export default function CipherLock() {
  const ref = useRef(null);

  useEffect(() => {
    const canvas = ref.current;
    const gl = canvas.getContext("webgl2", { premultipliedAlpha: true });
    if (!gl) return;

    const program = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, src);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      console.error(gl.getProgramInfoLog(program));
      return;
    }
    gl.useProgram(program);
    const u = {};
    for (const n of ["uC", "uS", "uYaw", "uTilt", "uOpen", "uFade", "uRoll"]) {
      u[n] = gl.getUniformLocation(program, n);
    }

    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let w = 0, h = 0, dpr = 1, raf = 0, drag = null, spin = 0;
    let now = null;
    let page = 0;

    const target = () => {
      const wide = window.matchMedia("(min-width: 1024px) and (orientation: landscape)").matches;
      const poses = wide ? WIDE : TALL;
      const s = page;
      const i = Math.min(Math.floor(s), poses.length - 2);
      const k = s - i;
      const e = k * k * (3 - 2 * k);
      const pose = poses[i].map((v, j) => v + (poses[i + 1][j] - v) * e);
      pose.push(wide || !page ? 1 : 0.15, page ? 0 : 0.13); // fade, roll
      return pose;
    };

    const draw = () => {
      raf = 0;
      const goal = target();
      goal[3] += spin;
      // intro: start turned away and settle to the front
      if (!now) now = calm ? goal : goal.map((v, j) => (j === 3 ? v - 2.4 : v));
      let moving = false;
      now = now.map((v, j) => {
        const d = goal[j] - v;
        if (calm || Math.abs(d) < 0.001) return goal[j];
        moving = true;
        return v + d * 0.055;
      });
      const [x, y, size, yaw, tilt, open, fade, roll] = now;
      gl.uniform2f(u.uC, (w / 2 + x * w) * dpr, (h / 2 - y * h) * dpr);
      gl.uniform1f(u.uS, size * Math.min(w, h) * dpr);
      gl.uniform1f(u.uYaw, yaw);
      gl.uniform1f(u.uTilt, tilt);
      gl.uniform1f(u.uOpen, open);
      gl.uniform1f(u.uFade, fade);
      gl.uniform1f(u.uRoll, roll);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (moving) kick();
    };
    const kick = () => {
      if (!raf) raf = requestAnimationFrame(draw);
    };

    const resize = () => {
      w = window.innerWidth;
      h = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      gl.viewport(0, 0, canvas.width, canvas.height);
      kick();
    };

    // drag the lock to turn it
    const down = (e) => {
      if (!now || e.button || e.target.closest("a,button")) return;
      const r = now[2] * Math.min(w, h) * 1.6;
      if (Math.hypot(e.clientX - w / 2 - now[0] * w, e.clientY - h / 2 - now[1] * h) > r) return;
      if (e.pointerType === "mouse") e.preventDefault();
      drag = e.clientX;
    };
    const move = (e) => {
      if (drag === null) return;
      spin += (e.clientX - drag) * 0.012;
      drag = e.clientX;
      kick();
    };
    const up = () => {
      drag = null;
    };

    const turn = () => {
      spin += Math.PI * 2;
      kick();
    };

    const flip = (e) => {
      page = e.detail;
      kick();
    };

    const events = [
      ["cipherlock:page", flip],
      ["cipherlock:turn", turn],
      ["resize", resize], ["pointerdown", down],
      ["pointermove", move], ["pointerup", up], ["pointercancel", up],
    ];
    events.forEach(([n, f]) => window.addEventListener(n, f));
    resize();

    return () => {
      cancelAnimationFrame(raf);
      events.forEach(([n, f]) => window.removeEventListener(n, f));
      gl.deleteProgram(program);
    };
  }, []);

  return (
    <canvas
      ref={ref}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10 h-full w-full"
    />
  );
}