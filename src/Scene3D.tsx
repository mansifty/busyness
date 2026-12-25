import { useEffect, useRef } from "react";
import * as THREE from "three";

type Variant = "hero" | "mini" | "boardroom";

function moneyTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");
  if (!ctx) return new THREE.Texture(canvas);
  const grad = ctx.createLinearGradient(0, 0, 256, 128);
  grad.addColorStop(0, "#1f7a3d");
  grad.addColorStop(1, "#0f4d26");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = "rgba(255,255,255,0.35)";
  ctx.lineWidth = 6;
  ctx.strokeRect(10, 10, 236, 108);
  ctx.fillStyle = "#f7e7d5";
  ctx.font = "bold 64px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("$", 128, 64);
  ctx.font = "bold 18px system-ui, sans-serif";
  ctx.fillStyle = "rgba(255,255,255,0.7)";
  ctx.fillText("PROFIT", 128, 105);
  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  return texture;
}

export function Scene3D({ variant = "hero", className = "" }: { variant?: Variant; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
    } catch {
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6));
    renderer.setClearColor(0x000000, 0);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    renderer.domElement.style.display = "block";
    el.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
    camera.position.set(0, 0, variant === "mini" ? 6.2 : 7.8);

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const motionScale = reduced ? 0.2 : 1;

    scene.add(new THREE.AmbientLight(0xffffff, 0.7));
    const key = new THREE.DirectionalLight(0xfff3e6, 1.3);
    key.position.set(3, 4, 5);
    scene.add(key);
    const fill = new THREE.PointLight(0xfff3e6, 40, 30);
    fill.position.set(-3, -1, 3);
    scene.add(fill);

    const root = new THREE.Group();
    scene.add(root);
    const scale = variant === "mini" ? 1.15 : 1.65;
    root.scale.setScalar(scale);
    (root as any).__zoomRef = root;

    // Coins (cylinders) floating around.
    const coinMat = new THREE.MeshStandardMaterial({
      color: 0xd4af37,
      metalness: 0.95,
      roughness: 0.15,
      emissive: 0xb8860b,
      emissiveIntensity: 0.2,
    });
    const coinEdgeMat = new THREE.MeshStandardMaterial({ color: 0xb8860b, metalness: 0.9, roughness: 0.2 });
    const coins: { mesh: THREE.Group; r: number; speed: number; phase: number; y: number; spin: number }[] = [];
    const coinCount = variant === "mini" ? 12 : 30;
    for (let i = 0; i < coinCount; i += 1) {
      const g = new THREE.Group();
      const face = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.06, 32), coinMat);
      face.rotation.x = Math.PI / 2;
      const edge = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.03, 12, 40), coinEdgeMat);
      g.add(face, edge);
      root.add(g);
      coins.push({
        mesh: g,
        r: 1.9 + ((i * 31) % 8) * 0.16,
        speed: 0.12 + (i % 4) * 0.04,
        phase: (i / coinCount) * Math.PI * 2,
        y: ((i % 6) - 2.5) * 0.42,
        spin: 0.6 + (i % 3) * 0.3,
      });
    }

    // Bills (planes with money texture) fluttering.
    const billTexture = moneyTexture();
    const billMat = new THREE.MeshStandardMaterial({
      map: billTexture,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.92,
      roughness: 0.5,
      metalness: 0.05,
    });
    const bills: { mesh: THREE.Mesh; r: number; speed: number; phase: number; y: number; tilt: number }[] = [];
    const billCount = variant === "mini" ? 7 : 14;
    for (let i = 0; i < billCount; i += 1) {
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 0.58), billMat);
      root.add(mesh);
      bills.push({
        mesh,
        r: 2.3 + ((i * 19) % 6) * 0.18,
        speed: 0.09 + (i % 3) * 0.035,
        phase: (i / billCount) * Math.PI * 2 + 0.7,
        y: ((i % 5) - 2) * 0.5,
        tilt: (i % 2 === 0 ? 1 : -1) * 0.6,
      });
    }

    // A simple rising growth chart in the center.
    const bars: THREE.Mesh[] = [];
    const barMat = new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.6, roughness: 0.3, emissive: 0xb8860b, emissiveIntensity: 0.25 });
    const heights = [0.5, 0.8, 1.15, 1.55, 2.0];
    heights.forEach((h, i) => {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.22, h, 0.22), barMat);
      bar.position.set(-0.55 + i * 0.28, -1.3 + h / 2, 0);
      root.add(bar);
      bars.push(bar);
    });

    // Floating dust.
    let dust: THREE.Points | null = null;
    let dustPositions: Float32Array | null = null;
    if (variant !== "mini") {
      const count = variant === "boardroom" ? 260 : 360;
      dustPositions = new Float32Array(count * 3);
      for (let i = 0; i < count; i += 1) {
        dustPositions[i * 3] = (Math.random() - 0.5) * 12;
        dustPositions[i * 3 + 1] = (Math.random() - 0.5) * 8;
        dustPositions[i * 3 + 2] = -2 - Math.random() * 5;
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.BufferAttribute(dustPositions, 3));
      const mat = new THREE.PointsMaterial({
        color: 0xd4af37,
        size: 0.05,
        transparent: true,
        opacity: 0.6,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        sizeAttenuation: true,
      });
      dust = new THREE.Points(geo, mat);
      scene.add(dust);
    }

    // Rain of coins (swoosh).
    let rain: THREE.Points | null = null;
    let rainPositions: Float32Array | null = null;
    if (variant !== "mini") {
      const rcount = variant === "boardroom" ? 520 : 700;
      rainPositions = new Float32Array(rcount * 3);
      for (let i = 0; i < rcount; i += 1) {
        rainPositions[i * 3] = (Math.random() - 0.5) * 14;
        rainPositions[i * 3 + 1] = Math.random() * 10 - 2;
        rainPositions[i * 3 + 2] = -1 - Math.random() * 6;
      }
      const rgeo = new THREE.BufferGeometry();
      rgeo.setAttribute("position", new THREE.BufferAttribute(rainPositions, 3));
      const rmat = new THREE.PointsMaterial({
        color: 0xd4af37,
        size: 0.06,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        sizeAttenuation: true,
      });
      rain = new THREE.Points(rgeo, rmat);
      scene.add(rain);

      // Swoosh ring.
      const swoosh = new THREE.Mesh(
        new THREE.TorusGeometry(3.6, 0.05, 12, 140),
        new THREE.MeshStandardMaterial({ color: 0xff5a12, metalness: 0.85, roughness: 0.2, emissive: 0xff9f1a, emissiveIntensity: 0.6, transparent: true, opacity: 0.8 }),
      );
      swoosh.rotation.x = Math.PI / 2.4;
      root.add(swoosh);
      (root as any).__swoosh = swoosh;

      // Big central profit coin.
      const bigCoin = new THREE.Mesh(
        new THREE.CylinderGeometry(0.95, 0.95, 0.22, 48),
        new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.95, roughness: 0.15, emissive: 0xb8860b, emissiveIntensity: 0.3 }),
      );
      bigCoin.position.set(0, 0.6, 0.4);
      root.add(bigCoin);
      (root as any).__bigCoin = bigCoin;

      // Money-tree glow ring.
      const treeRing = new THREE.Mesh(
        new THREE.TorusGeometry(2.1, 0.05, 12, 120),
        new THREE.MeshStandardMaterial({ color: 0xff7a00, metalness: 0.6, roughness: 0.4, emissive: 0xff5a12, emissiveIntensity: 0.9, transparent: true, opacity: 0.85 }),
      );
      treeRing.rotation.x = Math.PI / 2.1;
      treeRing.rotation.z = Math.PI / 5;
      root.add(treeRing);
      (root as any).__treeRing = treeRing;

      // Money rain: small coins falling like leaves.
      const rainGeo = new THREE.CylinderGeometry(0.09, 0.09, 0.04, 12);
      const rainMat = new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.9, roughness: 0.2, emissive: 0xb8860b, emissiveIntensity: 0.25 });
      const moneyRain: THREE.Mesh[] = [];
      for (let i = 0; i < 140; i += 1) {
        const coin = new THREE.Mesh(rainGeo, rainMat);
        coin.position.set((Math.random() - 0.5) * 14, Math.random() * 10 - 2, -1 - Math.random() * 8);
        coin.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI);
        root.add(coin);
        moneyRain.push(coin);
      }
      (root as any).__moneyRain = moneyRain;
    }

    const pointer = { x: 0, y: 0 };
    const target = { x: 0, y: 0 };
    const onPointer = (event: PointerEvent) => {
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      target.x = ((event.clientX - rect.left) / rect.width - 0.5) * 2;
      target.y = ((event.clientY - rect.top) / rect.height - 0.5) * 2;
    };
    window.addEventListener("pointermove", onPointer, { passive: true });

    const resize = () => {
      const w = Math.max(1, el.clientWidth);
      const h = Math.max(1, el.clientHeight);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(el);

    let raf = 0;
    let last = performance.now();
    let elapsed = 0;
    const animate = (now: number) => {
      const delta = Math.min(0.05, (now - last) / 1000);
      last = now;
      elapsed += delta * motionScale;
      pointer.x += (target.x - pointer.x) * 0.05;
      pointer.y += (target.y - pointer.y) * 0.05;

      root.rotation.y = Math.sin(elapsed * 0.15) * 0.18 + pointer.x * 0.25;
      root.rotation.x = Math.sin(elapsed * 0.22) * 0.08 + pointer.y * 0.12;
      root.position.y = Math.sin(elapsed * 0.5) * 0.06;

      for (const c of coins) {
        const a = elapsed * c.speed + c.phase;
        c.mesh.position.set(
          Math.cos(a) * c.r,
          c.y + Math.sin(elapsed * 0.7 + c.phase) * 0.25,
          Math.sin(a) * c.r * 0.55,
        );
        c.mesh.rotation.y = elapsed * c.spin;
        c.mesh.rotation.x = Math.sin(elapsed * 0.4 + c.phase) * 0.4;
      }

      for (const b of bills) {
        const a = elapsed * b.speed + b.phase;
        b.mesh.position.set(
          Math.cos(a) * b.r,
          b.y + Math.sin(elapsed * 0.6 + b.phase) * 0.3,
          Math.sin(a) * b.r * 0.5,
        );
        b.mesh.rotation.z = b.tilt + Math.sin(elapsed * 0.9 + b.phase) * 0.35;
        b.mesh.rotation.y = Math.sin(elapsed * 0.7 + b.phase) * 0.25;
      }

      bars.forEach((bar, i) => {
        bar.position.y = -1.3 + (heights[i] + Math.sin(elapsed * 0.8 + i) * 0.06) / 2;
      });

      if (dust && dustPositions) {
        for (let i = 0; i < dustPositions.length; i += 3) {
          dustPositions[i + 1] += delta * (0.09 + (i % 5) * 0.018) * motionScale;
          if (dustPositions[i + 1] > 4) dustPositions[i + 1] = -4;
        }
        (dust.geometry.getAttribute("position") as THREE.BufferAttribute).needsUpdate = true;
        dust.rotation.y = elapsed * 0.02;
      }

      if (rain && rainPositions) {
        for (let i = 0; i < rainPositions.length; i += 3) {
          rainPositions[i + 1] -= delta * (1.2 + (i % 7) * 0.15) * motionScale;
          if (rainPositions[i + 1] < -6) {
            rainPositions[i + 1] = 8 + Math.random() * 2;
            rainPositions[i * 3] = (Math.random() - 0.5) * 14;
          }
        }
        (rain.geometry.getAttribute("position") as THREE.BufferAttribute).needsUpdate = true;
        rain.rotation.y = elapsed * 0.05;
      }

      const swoosh = (root as any).__swoosh as THREE.Mesh | undefined;
      if (swoosh) {
        swoosh.rotation.z = elapsed * 0.8;
        swoosh.rotation.y = Math.sin(elapsed * 0.5) * 0.4;
      }
      const treeRing = (root as any).__treeRing as THREE.Mesh | undefined;
      if (treeRing) {
        treeRing.rotation.z = Math.PI / 5 + elapsed * 0.4;
        treeRing.scale.setScalar(1 + 0.06 * Math.sin(elapsed * 1.1));
      }
      if ((root as any).__bigCoin) {
        (root as any).__bigCoin.position.y = 0.6 + 0.14 * Math.sin(elapsed * 1.3);
        (root as any).__bigCoin.rotation.x = elapsed * 0.6;
      }
      if ((root as any).__moneyRain) {
        const moneyRain = (root as any).__moneyRain as THREE.Mesh[];
        for (let i = 0; i < moneyRain.length; i += 1) {
          const c = moneyRain[i];
          c.position.y -= delta * (1.4 + (i % 6) * 0.18) * motionScale;
          c.rotation.z += delta * 2.2 * motionScale;
          c.rotation.y += delta * 1.4 * motionScale;
          if (c.position.y < -6) {
            c.position.y = 9 + Math.random() * 2;
            c.position.x = (Math.random() - 0.5) * 14;
          }
        }
      }

  
      fill.position.x = Math.cos(elapsed * 0.5) * 4;
      fill.position.y = Math.sin(elapsed * 0.4) * 2.4;

      if ((root as any).__zoomRef) {
        const z = 1 + 0.18 * Math.sin(elapsed * 1.4) * Math.abs(Math.sin(elapsed * 0.55 + 0.5));
        (root as any).__zoomRef.scale.setScalar(z);
      }

      renderer.render(scene, camera);
      raf = requestAnimationFrame(animate);
    };
    raf = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener("pointermove", onPointer);
      coins.forEach((c) => {
        c.mesh.children.forEach((child) => {
          if (child instanceof THREE.Mesh) {
            child.geometry.dispose();
            if (Array.isArray(child.material)) child.material.forEach((m) => m.dispose());
            else child.material.dispose();
          }
        });
      });
      bills.forEach((b) => {
        b.mesh.geometry.dispose();
        if (Array.isArray(b.mesh.material)) b.mesh.material.forEach((m) => m.dispose());
        else b.mesh.material.dispose();
      });
      bars.forEach((bar) => {
        bar.geometry.dispose();
        if (Array.isArray(bar.material)) bar.material.forEach((m) => m.dispose());
        else bar.material.dispose();
      });
      billTexture.dispose();
      if ((root as any).__bigCoin) {
        (root as any).__bigCoin.geometry.dispose();
        (root as any).__bigCoin.material.dispose();
      }
      if ((root as any).__treeRing) {
        const ring = (root as any).__treeRing;
        if (Array.isArray(ring)) {
          ring.forEach((m) => {
            if (m && typeof m.dispose === "function") m.dispose();
          });
        } else if (ring && typeof ring.dispose === "function") {
          ring.dispose();
        }
      }
      if ((root as any).__moneyRain) {
        (root as any).__moneyRain.forEach((m: THREE.Mesh) => {
          m.geometry.dispose();
          (m.material as THREE.Material).dispose();
        });
      }
      coinMat.dispose();
      coinEdgeMat.dispose();
      barMat.dispose();
      if (dust) {
        dust.geometry.dispose();
        (dust.material as THREE.Material).dispose();
      }
      if (rain) {
        rain.geometry.dispose();
        (rain.material as THREE.Material).dispose();
      }

      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [variant]);

  return <div ref={ref} className={`scene3d ${className}`} aria-hidden="true" />;
}