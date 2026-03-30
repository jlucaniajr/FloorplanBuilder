import "./style.css";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { state } from "./state";
import { snapPoint } from "./utils";
import { Wall, GridSize } from "./types";

/* =========================================================
   DOM REFERENCES
   ========================================================= */

const viewport = document.getElementById("viewport") as HTMLDivElement;

const cursorToolButton = document.getElementById("cursor-tool") as HTMLButtonElement;
const navigateToolButton = document.getElementById("navigate-tool") as HTMLButtonElement;

const resetViewButton = document.getElementById("reset-view") as HTMLButtonElement;
const topViewButton = document.getElementById("top-view") as HTMLButtonElement;
const frontViewButton = document.getElementById("front-view") as HTMLButtonElement;
const leftViewButton = document.getElementById("left-view") as HTMLButtonElement;
const rightViewButton = document.getElementById("right-view") as HTMLButtonElement;
const isoViewButton = document.getElementById("iso-view") as HTMLButtonElement;

const gridSizeSelect = document.getElementById("grid-size-select") as HTMLSelectElement;

const constructionToggle = document.getElementById("constructionToggle") as HTMLButtonElement;
const constructionMenu = document.getElementById("constructionMenu") as HTMLDivElement;

const wallToggle = document.getElementById("wallToggle") as HTMLButtonElement;
const wallMenu = document.getElementById("wallMenu") as HTMLDivElement;

const wallTypeButtons = document.querySelectorAll(".wall-type-btn");

/* =========================================================
   THREE.JS SCENE SETUP
   ========================================================= */

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0b1730);

const camera = new THREE.PerspectiveCamera(
  60,
  viewport.clientWidth / viewport.clientHeight,
  0.1,
  1000
);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(viewport.clientWidth, viewport.clientHeight);
renderer.setPixelRatio(window.devicePixelRatio);
viewport.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 0, 0);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.screenSpacePanning = true;
controls.minDistance = 5;
controls.maxDistance = 200;
controls.maxPolarAngle = Math.PI / 2 - 0.05;
controls.mouseButtons = {
  LEFT: THREE.MOUSE.PAN,
  MIDDLE: THREE.MOUSE.DOLLY,
  RIGHT: THREE.MOUSE.ROTATE
};

/* =========================================================
   LIGHTING
   ========================================================= */

const ambientLight = new THREE.AmbientLight(0xffffff, 0.85);
scene.add(ambientLight);

const directionalLight = new THREE.DirectionalLight(0xffffff, 0.9);
directionalLight.position.set(15, 25, 10);
scene.add(directionalLight);

/* =========================================================
   CONSTANTS
   ========================================================= */

const VIEW_DISTANCE = 30;
const GRID_EXTENT = 200;

/* =========================================================
   RAYCAST / MATERIALS
   ========================================================= */

const raycaster = new THREE.Raycaster();
const mouse = new THREE.Vector2();

const ghostMaterial = new THREE.MeshStandardMaterial({
  color: 0x60a5fa,
  transparent: true,
  opacity: 0.45
});

/* =========================================================
   RUNTIME STATE
   ========================================================= */

const wallMeshes = new Map<string, THREE.Mesh>();

let isPlacingWall = false;
let ghostWall: THREE.Mesh | null = null;
let gridHelper: THREE.GridHelper | null = null;
let groundPlane: THREE.Mesh | null = null;

let selectedWallId: string | null = null;
let selectionBox: THREE.BoxHelper | null = null;
let resizeHandles: THREE.Mesh[] = [];

let isResizingWall = false;
let resizeWallId: string | null = null;
let activeResizeSide: "left" | "right" | "front" | "back" | null = null;
let resizeStartPoint: { x: number; y: number } | null = null;
let resizeStartWall: Wall | null = null;

let selectedWallType = "wood";
let currentTool: "cursor" | "grab" | "wall" | "door" | "window" = "cursor";

let isCommandViewActive = false;
let toolBeforeCommandView: "select" | "wall" | null = null;

/* =========================================================
   CAMERA ANIMATION STATE
   ========================================================= */

let cameraAnimation: {
  active: boolean;
  startTime: number;
  duration: number;
  startPos: THREE.Vector3;
  endPos: THREE.Vector3;
  startTarget: THREE.Vector3;
  endTarget: THREE.Vector3;
} = {
  active: false,
  startTime: 0,
  duration: 1000,
  startPos: new THREE.Vector3(),
  endPos: new THREE.Vector3(),
  startTarget: new THREE.Vector3(),
  endTarget: new THREE.Vector3(),
};

/* =========================================================
   GENERIC HELPERS
   ========================================================= */

function capitalize(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function easeInOutQuad(t: number) {
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

function getWallColor(type: string): number {
  switch (type) {
    case "wood":
      return 0x8b5a2b;
    case "brick":
      return 0xb5523b;
    case "drywall":
      return 0xd9d4cf;
    case "concrete":
      return 0x8a8a8a;
    default:
      return 0xd1d5db;
  }
}

/* =========================================================
   GRID / GROUND SYSTEM
   ========================================================= */

function buildGrid() {
  if (gridHelper) {
    scene.remove(gridHelper);
  }

  const divisions = Math.round(GRID_EXTENT / state.gridSize);

  gridHelper = new THREE.GridHelper(
    GRID_EXTENT,
    divisions,
    0xffffff,
    0x7a7a7a
  );

  scene.add(gridHelper);
}

function buildGroundPlane() {
  if (groundPlane) {
    scene.remove(groundPlane);
    groundPlane.geometry.dispose();

    if (Array.isArray(groundPlane.material)) {
      groundPlane.material.forEach((mat) => mat.dispose());
    } else {
      groundPlane.material.dispose();
    }
  }

  const groundGeometry = new THREE.PlaneGeometry(GRID_EXTENT, GRID_EXTENT);
  const groundMaterial = new THREE.MeshStandardMaterial({
    color: 0x0b1730,
    transparent: true,
    opacity: 0
  });

  groundPlane = new THREE.Mesh(groundGeometry, groundMaterial);
  groundPlane.rotation.x = -Math.PI / 2;
  groundPlane.position.y = 0;

  scene.add(groundPlane);
}

function rebuildGridSystem() {
  buildGrid();
  buildGroundPlane();
}

function updateGridSize(newSize: GridSize) {
  state.gridSize = newSize;
  rebuildGridSystem();
}

/* =========================================================
   CAMERA VIEW HELPERS
   ========================================================= */

function setCameraView(
  position: THREE.Vector3,
  target = new THREE.Vector3(0, 0, 0),
  duration = 1000
) {
  cameraAnimation.active = true;
  cameraAnimation.startTime = performance.now();
  cameraAnimation.duration = duration;

  cameraAnimation.startPos.copy(camera.position);
  cameraAnimation.endPos.copy(position);

  cameraAnimation.startTarget.copy(controls.target);
  cameraAnimation.endTarget.copy(target);
}

function resetView() {
  setCameraView(new THREE.Vector3(20, 20, 20));
}

function topView() {
  setCameraView(new THREE.Vector3(0, 40, 0.001));
}

function frontView() {
  setCameraView(new THREE.Vector3(0, 12, 40));
}

function leftView() {
  setCameraView(new THREE.Vector3(-40, 12, 0));
}

function rightView() {
  setCameraView(new THREE.Vector3(40, 12, 0));
}

function isoView() {
  setCameraView(new THREE.Vector3(VIEW_DISTANCE, VIEW_DISTANCE, VIEW_DISTANCE));
}

/* =========================================================
   TOOL / CONTROL MODE HELPERS
   ========================================================= */

function setControlsForMode(mode: "cursor" | "navigate" | "wall") {
  if (mode === "cursor") {
    controls.enabled = true;
    controls.enableZoom = true;
    controls.enablePan = false;
    controls.enableRotate = false;
    renderer.domElement.style.cursor = "default";
  } else if (mode === "navigate") {
    controls.enabled = true;
    controls.enableZoom = true;
    controls.enablePan = true;
    controls.enableRotate = true;
    renderer.domElement.style.cursor = "grab";
  } else {
    controls.enabled = false;
    renderer.domElement.style.cursor = "crosshair";
  }
}

function setActiveToolButton(button: "cursor" | "navigate" | "wall") {
  cursorToolButton.classList.remove("active-tool");
  navigateToolButton.classList.remove("active-tool");
  wallToggle.classList.remove("active-tool");

  document.querySelectorAll(".wall-type-btn").forEach((btn) => {
    btn.classList.remove("active-tool");
  });

  if (button === "cursor") {
    cursorToolButton.classList.add("active-tool");
  } else if (button === "navigate") {
    navigateToolButton.classList.add("active-tool");
  } else {
    wallToggle.classList.add("active-tool");
  }
}

function enableCursorMode() {
  state.currentTool = "select";
  isPlacingWall = false;
  setControlsForMode("cursor");
  setActiveToolButton("cursor");
  removeGhostWall();
}

function enableNavigationMode() {
  state.currentTool = "select";
  isPlacingWall = false;
  setControlsForMode("navigate");
  setActiveToolButton("navigate");
  removeGhostWall();
  clearWallSelection();
}

function beginTemporaryCommandView() {
  if (isCommandViewActive) return;
  if (isResizingWall) return;
  if (state.currentTool !== "select") return;

  isCommandViewActive = true;
  setControlsForMode("navigate");
  setActiveToolButton("navigate");
}

function endTemporaryCommandView() {
  if (!isCommandViewActive) return;

  isCommandViewActive = false;
  setControlsForMode("cursor");
  setActiveToolButton("cursor");
}

/* =========================================================
   WALL MESH CREATION / RENDERING
   ========================================================= */

function createWallMesh(wall: Wall, material: THREE.Material) {
  const geometry = new THREE.BoxGeometry(wall.length, wall.height, wall.thickness);
  const mesh = new THREE.Mesh(geometry, material);

  mesh.position.set(
    wall.x + wall.length / 2,
    wall.height / 2,
    wall.y + wall.thickness / 2
  );

  mesh.rotation.y = THREE.MathUtils.degToRad(wall.rotation);

  return mesh;
}

function rebuildWalls() {
  for (const mesh of wallMeshes.values()) {
    scene.remove(mesh);
    mesh.geometry.dispose();

    if (Array.isArray(mesh.material)) {
      mesh.material.forEach((mat) => mat.dispose());
    } else {
      mesh.material.dispose();
    }
  }

  wallMeshes.clear();

  for (const wall of state.walls) {
    const material = new THREE.MeshStandardMaterial({
      color: getWallColor(wall.material)
    });

    const mesh = createWallMesh(wall, material);
    wallMeshes.set(wall.id, mesh);
    scene.add(mesh);
  }
}

/* =========================================================
   GHOST WALL / WALL PLACEMENT
   ========================================================= */

function removeGhostWall() {
  if (!ghostWall) return;

  scene.remove(ghostWall);
  ghostWall.geometry.dispose();

  if (Array.isArray(ghostWall.material)) {
    ghostWall.material.forEach((mat) => mat.dispose());
  } else {
    ghostWall.material.dispose();
  }

  ghostWall = null;
}

function startWallPlacement() {
  state.currentTool = "wall";
  isPlacingWall = true;
  setControlsForMode("wall");
  setActiveToolButton("wall");
  removeGhostWall();
  clearWallSelection();

  const previewWall: Wall = {
    id: "ghost-wall",
    x: 0,
    y: 0,
    length: 10,
    thickness: 0.5,
    height: 8,
    rotation: 0,
    material: selectedWallType
  };

  ghostWall = createWallMesh(previewWall, ghostMaterial);
  ghostWall.visible = false;
  scene.add(ghostWall);
}

function updateGhostWall(event: MouseEvent) {
  if (!isPlacingWall || !ghostWall) return;

  const point = getGroundPoint(event);
  if (!point) return;

  ghostWall.visible = true;
  ghostWall.position.set(point.x + 5, 4, point.y);
}

function placeWall(event: MouseEvent) {
  if (!isPlacingWall) return;

  const point = getGroundPoint(event);
  if (!point) return;

  const newWall: Wall = {
    id: crypto.randomUUID(),
    x: point.x,
    y: point.y,
    length: 10,
    thickness: 0.5,
    height: 8,
    rotation: 0,
    material: selectedWallType
  };

  state.walls.push(newWall);
  rebuildWalls();
}

/* =========================================================
   WALL SELECTION / RESIZE VISUALS
   ========================================================= */

function clearWallSelection() {
  selectedWallId = null;

  if (selectionBox) {
    scene.remove(selectionBox);
    selectionBox = null;
  }

  for (const handle of resizeHandles) {
    scene.remove(handle);
    handle.geometry.dispose();

    if (Array.isArray(handle.material)) {
      handle.material.forEach((mat) => mat.dispose());
    } else {
      handle.material.dispose();
    }
  }

  resizeHandles = [];
}

function createResizeHandles(mesh: THREE.Mesh) {
  for (const handle of resizeHandles) {
    scene.remove(handle);
    handle.geometry.dispose();

    if (Array.isArray(handle.material)) {
      handle.material.forEach((mat) => mat.dispose());
    } else {
      handle.material.dispose();
    }
  }

  resizeHandles = [];

  const box = new THREE.Box3().setFromObject(mesh);
  const center = box.getCenter(new THREE.Vector3());

  const handleGeometry = new THREE.SphereGeometry(0.35, 16, 16);
  const handleMaterial = new THREE.MeshStandardMaterial({ color: 0x60a5fa });

  const positions = [
    { side: "left", x: box.min.x, y: center.y, z: center.z },
    { side: "right", x: box.max.x, y: center.y, z: center.z },
    { side: "front", x: center.x, y: center.y, z: box.max.z },
    { side: "back", x: center.x, y: center.y, z: box.min.z }
  ] as const;

  for (const pos of positions) {
    const handle = new THREE.Mesh(handleGeometry.clone(), handleMaterial.clone());
    handle.position.set(pos.x, pos.y, pos.z);
    handle.userData.resizeSide = pos.side;
    resizeHandles.push(handle);
    scene.add(handle);
  }
}

function updateSelectionVisuals() {
  if (!selectedWallId) return;

  const mesh = wallMeshes.get(selectedWallId);
  if (!mesh) return;

  if (selectionBox) {
    selectionBox.update();
  }

  if (resizeHandles.length > 0) {
    const box = new THREE.Box3().setFromObject(mesh);
    const center = box.getCenter(new THREE.Vector3());

    for (const handle of resizeHandles) {
      const side = handle.userData.resizeSide;

      if (side === "left") {
        handle.position.set(box.min.x, center.y, center.z);
      } else if (side === "right") {
        handle.position.set(box.max.x, center.y, center.z);
      } else if (side === "front") {
        handle.position.set(center.x, center.y, box.max.z);
      } else if (side === "back") {
        handle.position.set(center.x, center.y, box.min.z);
      }
    }
  }
}

function selectWall(wallId: string) {
  clearWallSelection();

  const mesh = wallMeshes.get(wallId);
  if (!mesh) return;

  selectedWallId = wallId;

  selectionBox = new THREE.BoxHelper(mesh, 0x60a5fa);
  scene.add(selectionBox);

  createResizeHandles(mesh);
}

/* =========================================================
   WALL RESIZING
   ========================================================= */

function startWallResize(event: MouseEvent) {
  if (!selectedWallId) return;

  const handleHit = getResizeHandleUnderMouse(event);
  if (!handleHit) return;

  const wall = state.walls.find((item) => item.id === selectedWallId);
  if (!wall) return;

  const point = getGroundPoint(event);
  if (!point) return;

  isResizingWall = true;
  resizeWallId = wall.id;
  activeResizeSide = handleHit.object.userData.resizeSide;
  resizeStartPoint = point;
  resizeStartWall = { ...wall };
}

function updateWallResize(event: MouseEvent) {
  if (
    !isResizingWall ||
    !resizeWallId ||
    !resizeStartPoint ||
    !resizeStartWall ||
    !activeResizeSide
  ) {
    return;
  }

  const wall = state.walls.find((item) => item.id === resizeWallId);
  if (!wall) return;

  const point = getGroundPoint(event);
  if (!point) return;

  const minSize = state.gridSize;

  if (activeResizeSide === "right") {
    const newLength = Math.max(minSize, point.x - resizeStartWall.x);
    wall.length = newLength;
  }

  if (activeResizeSide === "left") {
    const rightEdge = resizeStartWall.x + resizeStartWall.length;
    const newX = Math.min(point.x, rightEdge - minSize);
    wall.x = newX;
    wall.length = rightEdge - newX;
  }

  if (activeResizeSide === "front") {
    const newThickness = Math.max(minSize, point.y - resizeStartWall.y);
    wall.thickness = newThickness;
  }

  if (activeResizeSide === "back") {
    const frontEdge = resizeStartWall.y + resizeStartWall.thickness;
    const newY = Math.min(point.y, frontEdge - minSize);
    wall.y = newY;
    wall.thickness = frontEdge - newY;
  }

  rebuildWalls();
  selectWall(wall.id);
}

function stopWallResize() {
  isResizingWall = false;
  resizeWallId = null;
  activeResizeSide = null;
  resizeStartPoint = null;
  resizeStartWall = null;
}

/* =========================================================
   RAYCAST / MOUSE PICKING HELPERS
   ========================================================= */

function getGroundPoint(event: MouseEvent) {
  if (!groundPlane) return null;

  const rect = renderer.domElement.getBoundingClientRect();

  mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
  mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

  raycaster.setFromCamera(mouse, camera);
  const intersections = raycaster.intersectObject(groundPlane);

  if (intersections.length === 0) return null;

  const point = intersections[0].point;
  return snapPoint(point.x, point.z, state.gridSize);
}

function getWallMeshUnderMouse(event: MouseEvent) {
  const rect = renderer.domElement.getBoundingClientRect();

  mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
  mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

  raycaster.setFromCamera(mouse, camera);

  const meshes = Array.from(wallMeshes.values());
  const intersections = raycaster.intersectObjects(meshes);

  if (intersections.length === 0) return null;

  return intersections[0].object as THREE.Mesh;
}

function getResizeHandleUnderMouse(event: MouseEvent) {
  if (resizeHandles.length === 0) return null;

  const rect = renderer.domElement.getBoundingClientRect();

  mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
  mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

  raycaster.setFromCamera(mouse, camera);

  const intersections = raycaster.intersectObjects(resizeHandles);

  if (intersections.length === 0) return null;

  return intersections[0];
}

/* =========================================================
   UI EVENT LISTENERS
   ========================================================= */

cursorToolButton.addEventListener("click", () => {
  enableCursorMode();
});

navigateToolButton.addEventListener("click", () => {
  enableNavigationMode();
});

resetViewButton.addEventListener("click", () => {
  resetView();
});

topViewButton.addEventListener("click", () => {
  topView();
});

frontViewButton.addEventListener("click", () => {
  frontView();
});

leftViewButton.addEventListener("click", () => {
  leftView();
});

rightViewButton.addEventListener("click", () => {
  rightView();
});

isoViewButton.addEventListener("click", () => {
  isoView();
});

gridSizeSelect.addEventListener("change", () => {
  const value = Number(gridSizeSelect.value) as GridSize;
  updateGridSize(value);
});

constructionToggle.addEventListener("click", () => {
  constructionMenu.classList.toggle("hidden");
});

wallToggle.addEventListener("click", () => {
  wallMenu.classList.toggle("hidden");
});

wallTypeButtons.forEach((button) => {
  button.addEventListener("click", () => {
    const wallType = (button as HTMLButtonElement).dataset.wallType;
    if (!wallType) return;

    selectedWallType = wallType;

    document.querySelectorAll(".wall-type-btn").forEach((btn) => {
      btn.classList.remove("active-tool");
    });

    button.classList.add("active-tool");
    wallToggle.textContent = `Wall (${capitalize(selectedWallType)}) ▾`;

    startWallPlacement();
  });
});

/* =========================================================
   CANVAS / VIEWPORT EVENT LISTENERS
   ========================================================= */

renderer.domElement.addEventListener("mousemove", (event) => {
  if (isPlacingWall) {
    updateGhostWall(event);
  }

  if (isResizingWall) {
    updateWallResize(event);
  }
});

renderer.domElement.addEventListener("mousedown", (event) => {
  const isNavigationLikeMode =
    state.currentTool === "select" &&
    (isCommandViewActive || controls.enablePan || controls.enableRotate);

  if (isNavigationLikeMode) {
    renderer.domElement.style.cursor = "grabbing";
    return;
  }

  if (state.currentTool === "select") {
    const handleHit = getResizeHandleUnderMouse(event);

    if (handleHit) {
      startWallResize(event);
      return;
    }

    const clickedMesh = getWallMeshUnderMouse(event);

    if (clickedMesh) {
      for (const [wallId, mesh] of wallMeshes.entries()) {
        if (mesh === clickedMesh) {
          selectWall(wallId);
          return;
        }
      }
    }

    clearWallSelection();
  }
});

renderer.domElement.addEventListener("mouseup", () => {
  if (
    state.currentTool === "select" &&
    (isCommandViewActive || controls.enablePan || controls.enableRotate)
  ) {
    renderer.domElement.style.cursor = "grab";
  } else if (state.currentTool === "select") {
    renderer.domElement.style.cursor = "default";
  }

  stopWallResize();
});

renderer.domElement.addEventListener("mouseleave", () => {
  if (
    state.currentTool === "select" &&
    (isCommandViewActive || controls.enablePan || controls.enableRotate)
  ) {
    renderer.domElement.style.cursor = "grab";
  } else if (state.currentTool === "select") {
    renderer.domElement.style.cursor = "default";
  }

  stopWallResize();
});

renderer.domElement.addEventListener("click", (event) => {
  if (isCommandViewActive) return;

  if (isPlacingWall) {
    placeWall(event);
  }
});

/* =========================================================
   WINDOW EVENT LISTENERS
   ========================================================= */

window.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    enableNavigationMode();
    return;
  }

  if (event.key === "Meta") {
    beginTemporaryCommandView();
  }
});

window.addEventListener("keyup", (event) => {
  if (event.key === "Meta") {
    endTemporaryCommandView();
  }
});

window.addEventListener("blur", () => {
  endTemporaryCommandView();
});

window.addEventListener("resize", () => {
  const width = viewport.clientWidth;
  const height = viewport.clientHeight;

  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  renderer.setSize(width, height);
});

/* =========================================================
   MAIN ANIMATION LOOP
   ========================================================= */

function animate() {
  requestAnimationFrame(animate);

  if (cameraAnimation.active) {
    const elapsed = performance.now() - cameraAnimation.startTime;
    let t = elapsed / cameraAnimation.duration;

    if (t >= 1) {
      t = 1;
      cameraAnimation.active = false;
    }

    const smoothT = easeInOutQuad(t);

    camera.position.lerpVectors(
      cameraAnimation.startPos,
      cameraAnimation.endPos,
      smoothT
    );

    controls.target.lerpVectors(
      cameraAnimation.startTarget,
      cameraAnimation.endTarget,
      smoothT
    );
  }

  controls.update();
  updateSelectionVisuals();
  renderer.render(scene, camera);
}

/* =========================================================
   APP INITIALIZATION
   ========================================================= */

rebuildGridSystem();
enableCursorMode();
resetView();
animate();