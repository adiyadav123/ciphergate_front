"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

/* Chrome gimbal rings around a keyhole. Typing spins them, success opens the vault. Drag to spin. */
export default function VaultRings({ length = 0, result = "idle" }) {
  const mount = useRef(null);
  const props = useRef({ length, result });
  props.current = { length, result };

  useEffect(() => {
    const el = mount.current;
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      return; // no WebGL: the page still works without the model
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    el.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    const env = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = env.texture;
    const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100);

    const chrome = new THREE.MeshStandardMaterial({ color: 0xd8d8d8, metalness: 1, roughness: 0.16 });
    const graphite = new THREE.MeshStandardMaterial({ color: 0x3a3a3a, metalness: 1, roughness: 0.32 });
    const black = new THREE.MeshBasicMaterial({ color: 0x050505 });
    const geometries = [];
    const make = (geometry, material, parent) => {
      geometries.push(geometry);
      const mesh = new THREE.Mesh(geometry, material);
      parent.add(mesh);
      return mesh;
    };

    const root = new THREE.Group();
    scene.add(root);

    // three rings, each with two pivot studs
    const rings = [2.35, 1.82, 1.3].map((radius, i) => {
      const ring = new THREE.Group();
      make(new THREE.TorusGeometry(radius, 0.13, 32, 160), i === 1 ? graphite : chrome, ring);
      [-1, 1].forEach((side) => {
        const stud = make(new THREE.SphereGeometry(0.19, 32, 32), chrome, ring);
        stud.position[i % 2 ? "y" : "x"] = side * radius;
      });
      ring.rotation.set(0.5 + i * 0.7, 0.4 - i * 0.6, 0);
      root.add(ring);
      return ring;
    });

    // door: the same keyhole coin, hinged on its left edge
    const hinge = new THREE.Group();
    hinge.position.x = -0.72;
    root.add(hinge);
    const core = new THREE.Group();
    core.position.x = 0.72;
    hinge.add(core);
    make(new THREE.CylinderGeometry(0.72, 0.72, 0.34, 64), graphite, core).rotation.x = Math.PI / 2;
    make(new THREE.TorusGeometry(0.72, 0.07, 24, 96), chrome, core).position.z = 0.17;
    make(new THREE.CircleGeometry(0.17, 40), black, core).position.set(0, 0.12, 0.176);
    make(new THREE.BoxGeometry(0.13, 0.38, 0.01), black, core).position.set(0, -0.13, 0.172);

    // key: shaft along z, round bow at the front, two teeth near the tip
    const key = new THREE.Group();
    key.position.y = 0.05;
    key.visible = false;
    core.add(key);
    make(new THREE.CylinderGeometry(0.065, 0.065, 1, 24), chrome, key).rotation.x = Math.PI / 2;
    key.children[0].position.z = 0.6;
    const bow = make(new THREE.TorusGeometry(0.27, 0.07, 24, 64), chrome, key);
    bow.rotation.y = Math.PI / 2;
    bow.position.z = 1.36;
    [0.22, 0.4].forEach((z) => make(new THREE.BoxGeometry(0.07, 0.2, 0.09), chrome, key).position.set(0, -0.14, z));

    // what is behind the door
    const glow = new THREE.MeshBasicMaterial({ color: 0x000000, toneMapped: false });
    make(new THREE.CircleGeometry(0.7, 64), glow, root).position.z = -0.19;
    make(new THREE.TorusGeometry(0.8, 0.06, 24, 96), graphite, root).position.z = -0.17;

    const resize = () => {
      const { clientWidth: w, clientHeight: h } = el;
      if (!w || !h) return;
      renderer.setSize(w, h);
      camera.aspect = w / h;
      camera.position.z = 8.8 / Math.min(1, camera.aspect);
      camera.updateProjectionMatrix();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(el);
    resize();

    const pointer = { x: 0, y: 0 };
    const spin = { x: 0, y: 0, vx: 0, vy: 0 };
    let held = null;
    const down = (e) => {
      held = { x: e.clientX, y: e.clientY };
      el.setPointerCapture(e.pointerId);
      spin.vx += 2; // a tap gives the rings a flick
    };
    const move = (e) => {
      pointer.x = e.clientX / window.innerWidth - 0.5;
      pointer.y = e.clientY / window.innerHeight - 0.5;
      if (!held) return;
      spin.vy = (e.clientX - held.x) * 0.6;
      spin.vx = (e.clientY - held.y) * 0.6;
      spin.y += (e.clientX - held.x) * 0.01;
      spin.x += (e.clientY - held.y) * 0.01;
      held = { x: e.clientX, y: e.clientY };
    };
    const up = () => (held = null);
    window.addEventListener("pointermove", move);
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);

    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let lastLength = 0, lastResult = "idle", kick = 0, shake = 0, opened = 0, last = performance.now();
    // 0 to 1 between two moments of the unlock, eased
    const phase = (from, to) => THREE.MathUtils.smoothstep(opened, from, to);

    renderer.setAnimationLoop((now) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      const { length, result } = props.current;
      if (length !== lastLength && !calm) kick = Math.min(kick + 2.2, 5);
      if (result === "error" && lastResult !== "error" && !calm) shake = 1;
      lastLength = length;
      lastResult = result;
      opened = result === "success" ? (calm ? 3 : opened + dt) : 0;
      kick *= Math.exp(-dt * 3);
      shake *= Math.exp(-dt * 5);
      const ease = 1 - Math.exp(-dt * 5);

      rings.forEach((ring, i) => {
        const dir = i % 2 ? -1 : 1;
        if (result === "success") {
          // settle to the nearest flat position
          ring.rotation.x += (Math.round(ring.rotation.x / Math.PI) * Math.PI - ring.rotation.x) * ease;
          ring.rotation.y += (Math.round(ring.rotation.y / Math.PI) * Math.PI - ring.rotation.y) * ease;
        } else {
          const speed = (calm ? 0 : 0.18 + i * 0.07) + (kick + Math.min(Math.abs(spin.vx) + Math.abs(spin.vy), 12) * 0.2) * (0.5 + i * 0.25);
          ring.rotation.x += dir * speed * dt;
          ring.rotation.y += speed * 0.6 * dt;
        }
      });

      // key slides in, turns, then the door swings out
      key.visible = result === "success";
      key.position.z = (1 - phase(0.2, 0.9)) * 2.2;
      key.rotation.z = (-phase(0.95, 1.4) * Math.PI) / 2;
      hinge.rotation.y = -phase(1.5, 2.5) * 1.9;
      glow.color.setScalar(phase(1.5, 2.4));

      spin.vx *= Math.exp(-dt * 4);
      spin.vy *= Math.exp(-dt * 4);
      if (!held) {
        // drift back to face the viewer
        spin.x *= 1 - ease * 0.4;
        spin.y *= 1 - ease * 0.4;
      }
      const open = result === "success";
      const yaw = open ? -0.55 : spin.y + pointer.x * 0.5;
      const pitch = open ? 0.12 : spin.x + pointer.y * 0.35;
      root.rotation.y += (yaw - root.rotation.y) * ease;
      root.rotation.x += (pitch - root.rotation.x) * ease;
      root.position.x = Math.sin(now / 28) * shake * 0.18;
      renderer.render(scene, camera);
    });

    return () => {
      renderer.setAnimationLoop(null);
      observer.disconnect();
      window.removeEventListener("pointermove", move);
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
      geometries.forEach((g) => g.dispose());
      [chrome, graphite, black, glow, env, pmrem, renderer].forEach((o) => o.dispose());
      renderer.domElement.remove();
    };
  }, []);

  return <div ref={mount} aria-hidden="true" className="absolute inset-0 cursor-grab touch-pan-y overflow-hidden active:cursor-grabbing" />;
}