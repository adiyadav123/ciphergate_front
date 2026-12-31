"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

const PINS = 8;
const GAP = 0.6;
const FLOOR = -0.6;
const CEIL = 1.7;
const PIN = 0.7;
const X = Array.from({ length: PINS }, (_, i) => -2.1 + i * GAP);
// fixed teeth: the model only ever sees the password length, never its characters
const LIFT = [0.45, 0.22, 0.62, 0.3, 0.55, 0.18, 0.48, 0.34];
const PROFILE = [[-2.6, 0], ...X.flatMap((x, i) => [[x - 0.1, LIFT[i]], [x + 0.1, LIFT[i]]]), [2.5, 0]];

function bladeHeight(x) {
  for (let i = 1; i < PROFILE.length; i++) {
    const [a, ya] = PROFILE[i - 1];
    const [b, yb] = PROFILE[i];
    if (x >= a && x <= b) return ya + ((yb - ya) * (x - a)) / (b - a);
  }
  return 0;
}

function keyGeometry() {
  const s = new THREE.Shape();
  s.moveTo(-2.7, FLOOR);
  PROFILE.forEach(([x, y]) => s.lineTo(x, FLOOR + y));
  s.lineTo(2.2, FLOOR - 0.45);
  s.lineTo(-2.7, FLOOR - 0.45);
  const bow = new THREE.Shape();
  bow.absarc(-3.45, FLOOR - 0.2, 0.85, 0, Math.PI * 2);
  const hole = new THREE.Path();
  hole.absarc(-3.7, FLOOR - 0.2, 0.3, 0, Math.PI * 2, true);
  bow.holes.push(hole);
  const g = new THREE.ExtrudeGeometry([s, bow], { depth: 0.18, bevelThickness: 0.04, bevelSize: 0.03, curveSegments: 32 });
  g.translate(0, 0, -0.09);
  return g;
}

class Coil extends THREE.Curve {
  getPoint(t, v = new THREE.Vector3()) {
    const a = t * Math.PI * 14;
    return v.set(Math.cos(a) * 0.17, t, Math.sin(a) * 0.17);
  }
}

export default function Tumbler({ length, result }) {
  const host = useRef(null);
  const live = useRef({ length, result });
  live.current = { length, result };

  useEffect(() => {
    const el = host.current;
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    const canvas = renderer.domElement;
    canvas.style.position = "absolute";
    el.appendChild(canvas);

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
    const world = new THREE.Group();
    scene.add(world);

    const metal = (color) => new THREE.MeshStandardMaterial({ color, metalness: 1, roughness: 0.3 });
    const silver = metal(0xdddddd), steel = metal(0x777777), dark = metal(0x333333);
    const key = new THREE.Mesh(keyGeometry(), silver);
    world.add(key);

    const pinGeo = new THREE.CapsuleGeometry(0.2, PIN - 0.4, 8, 24);
    const coilGeo = new THREE.TubeGeometry(new Coil(), 160, 0.025, 6);
    const pins = X.map((x) => {
      const pin = new THREE.Mesh(pinGeo, steel.clone());
      const coil = new THREE.Mesh(coilGeo, dark);
      world.add(pin, coil);
      return { x, y: FLOOR, v: 0, pin, coil };
    });

    // see-through housing
    const box = new THREE.BoxGeometry(5.3, CEIL - FLOOR, 0.9);
    const edges = new THREE.EdgesGeometry(box);
    const glass = new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.05, depthWrite: false });
    const line = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.25 });
    const shell = new THREE.Mesh(box, glass);
    shell.add(new THREE.LineSegments(edges, line));
    shell.position.y = (CEIL + FLOOR) / 2;
    world.add(shell);

    const resize = () => {
      const { clientWidth: w, clientHeight: h } = el;
      if (!w || !h) return;
      renderer.setSize(w, h);
      camera.aspect = w / h;
      const tan = Math.tan(THREE.MathUtils.degToRad(15));
      camera.position.set(-0.7, 0.9, Math.max(11, 4.4 / (tan * camera.aspect)));
      camera.lookAt(-0.7, 0.2, 0);
      camera.updateProjectionMatrix();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(el);
    resize();

    let tilt = 0, aimX = 0;
    const look = (e) => (aimX = e.clientX / window.innerWidth - 0.5);
    window.addEventListener("pointermove", look);

    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let shift = -PINS * GAP, speed = 0, turn = 0, turnV = 0, shake = 0;
    let typed = 0, outcome = "idle", raf, last = performance.now(), acc = 0;

    const step = () => {
      const { length: len, result: res } = live.current;
      if (len !== typed) {
        if (len > PINS) pins.forEach((p) => (p.v += 0.03));
        typed = len;
      }
      if (res !== outcome) {
        if (res === "error") {
          shake = 1;
          pins.forEach((p, i) => (p.v += 0.08 + (i % 3) * 0.02));
        }
        outcome = res;
      }
      const goal = -(PINS - Math.min(len, PINS)) * GAP;
      speed = (speed + (goal - shift) * 0.035) * 0.78;
      shift = calm ? goal : shift + speed;
      turnV = (turnV + ((res === "success" ? Math.PI / 2 : 0) - turn) * 0.02) * 0.84;
      turn += turnV;
      shake *= 0.93;
      pins.forEach((p) => {
        // gravity and spring push down, the key pushes back
        const rest = FLOOR + bladeHeight(p.x - shift);
        p.v -= 0.006 + (p.y - FLOOR) * 0.012;
        p.v *= 0.97;
        p.y += p.v;
        if (p.y < rest) {
          const push = rest - p.y;
          p.y = rest;
          p.v = Math.max(p.v < 0 ? -p.v * 0.3 : p.v, calm ? 0 : push * 0.5);
        }
        p.y = Math.min(p.y, CEIL - PIN - 0.25);
      });
    };

    const frame = (now) => {
      acc += Math.min(100, now - last);
      last = now;
      while (acc > 16.6) {
        step();
        acc -= 16.6;
      }
      key.position.x = shift;
      key.rotation.x = turn;
      pins.forEach((p, i) => {
        p.pin.position.set(p.x, p.y + PIN / 2, 0);
        p.pin.material.color.setScalar(outcome === "success" || i < typed ? 0.85 : 0.18);
        p.coil.position.set(p.x, p.y + PIN, 0);
        p.coil.scale.y = CEIL - p.y - PIN;
      });
      tilt += (aimX * 0.5 - tilt) * 0.05;
      world.rotation.y = calm ? 0 : tilt;
      world.position.x = Math.sin(now / 25) * shake * 0.15;
      renderer.render(scene, camera);
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
      window.removeEventListener("pointermove", look);
      [key.geometry, pinGeo, coilGeo, box, edges, silver, steel, dark, glass, line, ...pins.map((p) => p.pin.material)].forEach((r) => r.dispose());
      scene.environment.dispose();
      pmrem.dispose();
      renderer.dispose();
      canvas.remove();
    };
  }, []);

  return <div ref={host} aria-hidden="true" className="absolute inset-0 overflow-hidden" />;
}