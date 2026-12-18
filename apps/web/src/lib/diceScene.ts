import {
  AmbientLight, CanvasTexture, DirectionalLight, Mesh, MeshStandardMaterial, Object3D, PCFSoftShadowMap,
  PerspectiveCamera, PlaneGeometry, Scene, ShadowMaterial, SRGBColorSpace, WebGLRenderer,
} from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { DIE_SIZE, STEPS_PER_SECOND, simulateThrow, type Table } from "./diceSim";

// BoxGeometry's material order is +x, -x, +y, -y, +z, -z; see FACE_NORMALS.
const MATERIAL_VALUES = [3, 4, 2, 5, 1, 6];

// Pip positions on a 3x3 grid, numbered 0-8.
const PIPS: Record<number, number[]> = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

function faceTexture(value: number) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Could not draw the dice faces (no 2D canvas).");
  ctx.fillStyle = "#6d28d9";
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = "#fff";
  for (const i of PIPS[value]) {
    ctx.beginPath();
    ctx.arc(64 + (i % 3) * 64, 64 + Math.floor(i / 3) * 64, 24, 0, Math.PI * 2);
    ctx.fill();
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

/**
 * Throws dice showing `values` into `container` and calls `onSettled` once they stop.
 * Returns a function that removes the scene and frees the WebGL context.
 */
export function playDice(container: HTMLElement, values: number[], onSettled: () => void, still: boolean) {
  const width = container.clientWidth;
  const height = container.clientHeight;
  const aspect = width / height;

  const camera = new PerspectiveCamera(35, aspect, 0.1, 100);
  // Back far enough that even a narrow phone shows a table two dice wide.
  const distance = Math.max(13, 9 / aspect);
  camera.position.set(0, distance, distance * 0.32);
  camera.lookAt(0, 0, 0);
  const halfDepth = distance * 0.3;
  // The near edge stops short of the bottom, where the result card sits.
  const table: Table = { halfWidth: halfDepth * aspect * 0.95, minZ: -halfDepth * 0.85, maxZ: halfDepth * 0.35 };
  const dice = simulateThrow(values, table);

  const renderer = new WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(width, height);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFSoftShadowMap;
  container.appendChild(renderer.domElement);

  const scene = new Scene();
  scene.add(new AmbientLight(0xffffff, 1.4));
  const sun = new DirectionalLight(0xffffff, 2.2);
  sun.position.set(-4, 12, -3);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16 });
  scene.add(sun);

  const floor = new Mesh(new PlaneGeometry(100, 100), new ShadowMaterial({ opacity: 0.45 }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  const geometry = new RoundedBoxGeometry(DIE_SIZE, DIE_SIZE, DIE_SIZE, 4, DIE_SIZE * 0.12);
  const materials = MATERIAL_VALUES.map(
    (v) => new MeshStandardMaterial({ map: faceTexture(v), roughness: 0.35, metalness: 0.15 }),
  );
  const bodies = dice.map(({ correction }) => {
    const body = new Object3D();
    const mesh = new Mesh(geometry, materials);
    mesh.quaternion.copy(correction);
    mesh.castShadow = true;
    body.add(mesh);
    scene.add(body);
    return body;
  });

  const length = Math.max(...dice.map((d) => d.frames.length));
  const show = (step: number) => {
    bodies.forEach((body, i) => {
      const frame = dice[i].frames[Math.min(step, dice[i].frames.length - 1)];
      body.position.copy(frame.position);
      body.quaternion.copy(frame.rotation);
    });
    renderer.render(scene, camera);
  };

  let request = 0;
  let start: number | null = null;
  const tick = (now: number) => {
    start ??= now;
    const step = Math.floor(((now - start) / 1000) * STEPS_PER_SECOND);
    show(step);
    if (step < length - 1) request = requestAnimationFrame(tick);
    else onSettled();
  };
  if (still) {
    show(length - 1);
    onSettled();
  } else {
    request = requestAnimationFrame(tick);
  }

  return () => {
    cancelAnimationFrame(request);
    geometry.dispose();
    materials.forEach((m) => {
      m.map?.dispose();
      m.dispose();
    });
    renderer.dispose();
    renderer.forceContextLoss();
    renderer.domElement.remove();
  };
}
