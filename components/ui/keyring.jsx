"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

const N = 8; // chain links; point N is the key ring, point N + 1 the key's weight
const DOWN = new THREE.Vector3(0, -1, 0);
const UP = new THREE.Vector3(0, 1, 0);

// each key gets its own teeth
function keyGeometry(i) {
  const s = new THREE.Shape();
  s.absarc(0, -0.55, 0.62, 0, Math.PI * 2);
  const hole = new THREE.Path();
  hole.absarc(0, -0.45, 0.24, 0, Math.PI * 2, true);
  s.holes.push(hole);
  const blade = new THREE.Shape();
  blade.moveTo(-0.14, -1.05);
  blade.lineTo(0.14, -1.05);
  for (let t = 0; t < 4; t++) {
    const y = -1.5 - t * 0.26;
    const d = 0.14 + (((i + 2) * (t + 3)) % 4) * 0.11;
    blade.lineTo(0.14, y);
    blade.lineTo(0.14 + d, y - 0.04);
    blade.lineTo(0.14 + d, y - 0.17);
    blade.lineTo(0.14, y - 0.2);
  }
  blade.lineTo(0.14, -2.6);
  blade.lineTo(0, -2.8);
  blade.lineTo(-0.14, -2.6);
  const g = new THREE.ExtrudeGeometry([s, blade], {
    depth: 0.14, bevelThickness: 0.05, bevelSize: 0.04, bevelSegments: 3, curveSegments: 32,
  });
  g.translate(0, 0, -0.07);
  return g;
}

export default function Keyring({ labels, selected, onSelect }) {
  const host = useRef(null);
  const tags = useRef([]);
  const live = useRef({ selected, onSelect });
  live.current = { selected, onSelect };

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
    canvas.style.touchAction = "none";
    el.prepend(canvas);

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    const light = new THREE.DirectionalLight(0xffffff, 2);
    light.position.set(-4, 6, 8);
    scene.add(light);
    const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100);

    const metal = (color) => new THREE.MeshStandardMaterial({ color, metalness: 1, roughness: 0.28 });
    const link = new THREE.TorusGeometry(0.17, 0.045, 10, 24);
    const chainMat = metal(0x777777);
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const keys = labels.map((_, i) => {
      const mesh = new THREE.Mesh(keyGeometry(i), metal(0x8a8a8a));
      mesh.userData.i = i;
      const links = Array.from({ length: N }, () => new THREE.Mesh(link, chainMat));
      scene.add(mesh, ...links);
      return { mesh, links, p: [], prev: [], len: 2.6 + (i % 2) * 1.4 + (i % 3) * 0.2, spin: 0, spinV: 0 };
    });

    let top = 4;
    const anchorX = (i) => (i - (labels.length - 1) / 2) * 2.1;
    const reset = () =>
      keys.forEach((k, i) => {
        k.p = [];
        for (let j = 0; j <= N + 1; j++) {
          const d = j <= N ? (k.len * j) / N : k.len + 1.3;
          const swing = calm ? 0 : 0.45 * (i % 2 ? 1 : -1);
          k.p.push(new THREE.Vector3(anchorX(i) + Math.sin(swing) * d, top - Math.cos(swing) * d, 0));
        }
        k.prev = k.p.map((v) => v.clone());
      });

    const resize = () => {
      const { clientWidth: w, clientHeight: h } = el;
      if (!w || !h) return;
      renderer.setSize(w, h);
      camera.aspect = w / h;
      const tan = Math.tan(THREE.MathUtils.degToRad(17.5));
      const dist = Math.max(17, 5.8 / (tan * camera.aspect));
      camera.position.set(0, 0, dist);
      camera.updateProjectionMatrix();
      top = tan * dist - 0.3;
    };
    resize();
    reset();
    const observer = new ResizeObserver(resize);
    observer.observe(el);

    const ray = new THREE.Raycaster();
    const plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
    const target = new THREE.Vector3();
    let drag = null;
    const aim = (e) => {
      const r = canvas.getBoundingClientRect();
      ray.setFromCamera(
        new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1),
        camera
      );
      ray.ray.intersectPlane(plane, target);
    };
    const down = (e) => {
      aim(e);
      const hit = ray.intersectObjects(keys.map((k) => k.mesh))[0];
      if (!hit) return;
      canvas.setPointerCapture(e.pointerId);
      drag = { i: hit.object.userData.i, x: e.clientX, y: e.clientY, moved: false };
    };
    const move = (e) => {
      aim(e);
      if (!drag) {
        canvas.style.cursor = ray.intersectObjects(keys.map((k) => k.mesh)).length ? "grab" : "";
        return;
      }
      if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 8) drag.moved = true;
    };
    const up = (e) => {
      if (drag && !drag.moved && e.type === "pointerup") live.current.onSelect(drag.i);
      drag = null;
    };
    canvas.addEventListener("pointerdown", down);
    canvas.addEventListener("pointermove", move);
    canvas.addEventListener("pointerup", up);
    canvas.addEventListener("pointercancel", up);

    let chosen = -1;
    const step = () => {
      if (chosen !== live.current.selected) {
        chosen = live.current.selected;
        keys[chosen].spinV += 0.35;
        if (!calm) keys[chosen].prev[N + 1].x -= 0.12;
      }
      keys.forEach((k, i) => {
        const seg = (k.len + (i === chosen ? 0.8 : 0)) / N;
        k.p.forEach((p, j) => {
          if (!j) return;
          const before = p.clone();
          p.add(p.clone().sub(k.prev[j]).multiplyScalar(0.992));
          p.y -= 0.008;
          k.prev[j].copy(before);
        });
        const held = drag?.moved && drag.i === i;
        for (let it = 0; it < 24; it++) {
          k.p[0].set(anchorX(i), top, 0);
          if (held) k.p[N + 1].copy(target);
          for (let j = 0; j <= N; j++) {
            const a = k.p[j], b = k.p[j + 1];
            const d = b.clone().sub(a);
            const len = d.length() || 1;
            // inverse mass: anchor and held key don't move, the key is heavy
            const wa = j === 0 ? 0 : 1;
            const wb = j === N ? (held ? 0 : 0.15) : 1;
            d.multiplyScalar((len - (j === N ? 1.3 : seg)) / len / (wa + wb || 1));
            a.addScaledVector(d, wa);
            b.addScaledVector(d, -wb);
          }
        }
        k.spinV += (k.p[N + 1].x - k.prev[N + 1].x) * 0.12 - k.spin * 0.012;
        k.spinV *= 0.965;
        k.spin += k.spinV;
      });
      // keys knock into each other
      for (let a = 0; a < keys.length; a++)
        for (let b = a + 1; b < keys.length; b++) {
          const d = keys[b].p[N + 1].clone().sub(keys[a].p[N + 1]);
          const len = d.length();
          if (len > 1.35 || !len) continue;
          d.multiplyScalar((1.35 - len) / len / 2);
          keys[a].p[N + 1].sub(d);
          keys[b].p[N + 1].add(d);
          keys[a].spinV -= d.x * 0.5;
          keys[b].spinV += d.x * 0.5;
        }
    };

    const v = new THREE.Vector3();
    let raf, last = performance.now(), acc = 0;
    const frame = (now) => {
      acc += Math.min(100, now - last);
      last = now;
      while (acc > 16.6) {
        step();
        acc -= 16.6;
      }
      keys.forEach((k, i) => {
        k.links.forEach((m, j) => {
          m.position.copy(k.p[j]).add(k.p[j + 1]).multiplyScalar(0.5);
          v.copy(k.p[j]).sub(k.p[j + 1]).normalize();
          m.quaternion.setFromUnitVectors(UP, v);
          if (j % 2) m.rotateY(Math.PI / 2);
          m.scale.set(1, Math.max(1, (k.p[j].distanceTo(k.p[j + 1]) + 0.1) / 0.34), 1);
        });
        k.mesh.position.copy(k.p[N]);
        v.copy(k.p[N + 1]).sub(k.p[N]).normalize();
        k.mesh.quaternion.setFromUnitVectors(DOWN, v);
        k.mesh.rotateY(k.spin);
        k.mesh.material.color.setScalar(i === chosen ? 0.85 : 0.22);
        const tag = tags.current[i];
        if (tag) {
          v.set(0, -3.2, 0).applyQuaternion(k.mesh.quaternion).add(k.p[N]).project(camera);
          tag.style.transform = `translate(${((v.x + 1) / 2) * el.clientWidth}px,${((1 - v.y) / 2) * el.clientHeight}px) translateX(-50%)`;
          tag.style.opacity = i === chosen ? 1 : 0.45;
        }
      });
      renderer.render(scene, camera);
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
      keys.forEach((k) => {
        k.mesh.geometry.dispose();
        k.mesh.material.dispose();
      });
      link.dispose();
      chainMat.dispose();
      scene.environment.dispose();
      pmrem.dispose();
      renderer.dispose();
      canvas.remove();
    };
  }, [labels]);

  return (
    <div ref={host} className="relative h-full w-full overflow-hidden" aria-hidden="true">
      {labels.map((l, i) => (
        <span key={l} ref={(n) => (tags.current[i] = n)} className="pointer-events-none absolute left-0 top-0 whitespace-nowrap text-[10px] sm:text-xs">
          {l}
        </span>
      ))}
    </div>
  );
}