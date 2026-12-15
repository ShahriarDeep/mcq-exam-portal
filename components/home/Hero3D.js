'use client';

import { useEffect, useRef } from 'react';

// A small Three.js scene for the home page: floating outlined shapes that react to the pointer.
// It pauses when off screen or when the tab is hidden, caps pixel density, and skips motion if the
// visitor prefers reduced motion. If WebGL is not available it simply draws nothing.
export default function Hero3D() {
  const mount = useRef(null);

  useEffect(() => {
    const el = mount.current;
    if (!el) return undefined;
    let disposed = false;
    let cleanup = () => {};

    (async () => {
      let THREE;
      try { THREE = await import('three'); } catch { return; }
      if (disposed) return;

      const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      const weak = (navigator.deviceMemory && navigator.deviceMemory < 4) || (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 3) || navigator.connection?.saveData;
      if (weak) return; // older phones and data-saver mode: no 3D, the page still looks complete
      const small = window.innerWidth < 700;
      let renderer;
      try {
        renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
      } catch { return; }
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, small ? 1.25 : 1.75));
      el.appendChild(renderer.domElement);
      renderer.domElement.style.cssText = 'width:100%;height:100%;display:block';

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
      camera.position.set(0, 0, small ? 11 : 9);

      const css = () => getComputedStyle(document.documentElement);
      const read = () => ({
        accent: css().getPropertyValue('--accent').trim() || '#0e8386',
        amber: css().getPropertyValue('--accent-2').trim() || '#eaa93a',
        teal: css().getPropertyValue('--teal').trim() || '#15a99a',
        ink: css().getPropertyValue('--ink').trim() || '#12282e',
      });
      let colors = read();

      const group = new THREE.Group();
      scene.add(group);
      const specs = [
        { geo: new THREE.IcosahedronGeometry(1.5, 0), key: 'accent', pos: [2.6, 0.3, 0], spin: [0.18, 0.25] },
        { geo: new THREE.OctahedronGeometry(0.9, 0), key: 'amber', pos: [-3.2, 1.6, -1], spin: [0.3, 0.2] },
        { geo: new THREE.TorusGeometry(0.8, 0.28, 10, 28), key: 'teal', pos: [-2.4, -1.8, 0.5], spin: [0.22, 0.34] },
        { geo: new THREE.BoxGeometry(1.1, 1.1, 1.1), key: 'amber', pos: [4.6, 2.2, -2], spin: [0.2, 0.3] },
        { geo: new THREE.TetrahedronGeometry(0.9, 0), key: 'accent', pos: [0.4, -2.6, -1], spin: [0.35, 0.2] },
        { geo: new THREE.DodecahedronGeometry(0.7, 0), key: 'teal', pos: [5.2, -1.6, -1], spin: [0.25, 0.28] },
      ];
      const meshes = specs.map((sp, i) => {
        const fill = new THREE.Mesh(sp.geo, new THREE.MeshToonMaterial({ color: colors[sp.key] }));
        const line = new THREE.LineSegments(new THREE.EdgesGeometry(sp.geo), new THREE.LineBasicMaterial({ color: colors.ink, transparent: true, opacity: 0.35 }));
        const holder = new THREE.Group();
        holder.add(fill, line);
        holder.position.set(...sp.pos);
        holder.userData = { ...sp, fill, line, phase: i * 1.3 };
        group.add(holder);
        return holder;
      });
      scene.add(new THREE.AmbientLight(0xffffff, 1.6));
      const sun = new THREE.DirectionalLight(0xffffff, 2.2);
      sun.position.set(3, 5, 6);
      scene.add(sun);

      const recolor = () => {
        colors = read();
        meshes.forEach((m) => { m.userData.fill.material.color.set(colors[m.userData.key]); m.userData.line.material.color.set(colors.ink); });
      };
      const mo = new MutationObserver(recolor);
      mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

      const resize = () => {
        const w = el.clientWidth || 1; const h = el.clientHeight || 1;
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        group.position.x = w < 700 ? 0.4 : 1.2;
        group.scale.setScalar(w < 700 ? 0.72 : 1);
      };
      const ro = new ResizeObserver(resize);
      ro.observe(el);
      resize();

      const target = { x: 0, y: 0 };
      const onMove = (e) => {
        const r = el.getBoundingClientRect();
        target.x = ((e.clientX - r.left) / r.width - 0.5) * 2;
        target.y = ((e.clientY - r.top) / r.height - 0.5) * 2;
      };
      window.addEventListener('pointermove', onMove, { passive: true });

      let visible = true; let raf = 0; const clock = new THREE.Clock();
      let lastDraw = 0;
      const frame = (now) => {
        raf = 0;
        if (disposed || !visible || document.hidden) return;
        if (small && now - lastDraw < 33) { raf = requestAnimationFrame(frame); return; } // about 30 frames a second on phones
        lastDraw = now;
        const t = clock.getElapsedTime();
        meshes.forEach((m) => {
          m.rotation.x = t * m.userData.spin[0];
          m.rotation.y = t * m.userData.spin[1];
          m.position.y = m.userData.pos[1] + Math.sin(t * 0.8 + m.userData.phase) * 0.25;
        });
        group.rotation.y += (target.x * 0.25 - group.rotation.y) * 0.04;
        group.rotation.x += (target.y * 0.15 - group.rotation.x) * 0.04;
        renderer.render(scene, camera);
        raf = requestAnimationFrame(frame);
      };
      const start = () => { if (!raf && !reduce) raf = requestAnimationFrame(frame); };
      renderer.render(scene, camera); // one static frame (also the only frame when motion is reduced)
      const io = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; if (visible) start(); }, { threshold: 0 });
      io.observe(el);
      const onVis = () => { if (!document.hidden) start(); };
      document.addEventListener('visibilitychange', onVis);
      start();

      cleanup = () => {
        cancelAnimationFrame(raf); io.disconnect(); ro.disconnect(); mo.disconnect();
        window.removeEventListener('pointermove', onMove);
        document.removeEventListener('visibilitychange', onVis);
        meshes.forEach((m) => { m.userData.geo?.dispose?.(); m.userData.fill.material.dispose(); m.userData.line.material.dispose(); m.userData.line.geometry.dispose(); });
        specs.forEach((sp) => sp.geo.dispose());
        renderer.dispose();
        renderer.domElement.remove();
      };
    })();

    return () => { disposed = true; cleanup(); };
  }, []);

  return <div ref={mount} className="pointer-events-none absolute inset-0" aria-hidden="true" />;
}
