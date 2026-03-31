import "./style.css";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { state } from "./state";
import { snapPoint } from "./utils";
import { GridSize } from "./types";
import { WallObject } from "./objects";
import { objectManager } from "./objectManager";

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


const DEFAULT_WALL_LENGTH = 10;
const DEFAULT_WALL_HEIGHT = 10;
const DEFAULT_WALL_THICKNESS = 1;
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

let lastMouseEvent: MouseEvent | null = null;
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
let resizeStartWall: {
  x: number;
  y: number;
  z: number;
  length: number;
  thickness: number;
  height: number;
} | null = null;

let isDraggingWall = false;
let dragWallId: string | null = null;
let dragOffsetX = 0;
let dragOffsetZ = 0;

let selectedWallType = "wood";
let isCommandViewActive = false;
let currentWallRotationY = 0;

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
  endTarget: new THREE.Vector3()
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

function snapWallRotationY(rotationY: number): number {
  const quarterTurns = Math.round(rotationY / (Math.PI / 2));
  return quarterTurns * (Math.PI / 2);
}
  
function getWallCenterPosition(wall: WallObject): THREE.Vector3 {
  const snappedRotationY = snapWallRotationY(wall.getRotationY());

  const normalizedRotation =
    ((snappedRotationY % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);

  const quarterTurns = Math.round(normalizedRotation / (Math.PI / 2)) % 4;

  let centerX = wall.getX();
  let centerZ = wall.getZ();

  if (quarterTurns === 0 || quarterTurns === 2) {
    centerX += wall.getLength() / 2;
    centerZ += wall.getThickness() / 2;
  } else {
    centerX += wall.getThickness() / 2;
    centerZ += wall.getLength() / 2;
  }

  return new THREE.Vector3(
    centerX,
    wall.getY() + wall.getHeight() / 2,
    centerZ
  );
}

function createWallMesh(wall: WallObject, material: THREE.Material) {
  const geometry = new THREE.BoxGeometry(
    wall.getLength(),
    wall.getHeight(),
    wall.getThickness()
  );

  const mesh = new THREE.Mesh(geometry, material);

  const center = getWallCenterPosition(wall);
  mesh.position.copy(center);

  mesh.rotation.x = wall.getRotationX();
  mesh.rotation.y = snapWallRotationY(wall.getRotationY());
  mesh.rotation.z = wall.getRotationZ();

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

  for (const wall of objectManager.getWalls()) {
    const material = new THREE.MeshStandardMaterial({
      color: getWallColor(wall.getMaterial())
    });

    const mesh = createWallMesh(wall, material);
    wallMeshes.set(wall.getId(), mesh);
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
  currentWallRotationY = snapWallRotationY(currentWallRotationY);
  setControlsForMode("wall");
  setActiveToolButton("wall");
  removeGhostWall();
  clearWallSelection();

  const previewWall = new WallObject({
    id: "ghost-wall",
    type: "wall",
    x: 0,
    y: 0,
    z: 0,
    rotationX: 0,
    rotationY: currentWallRotationY,
    rotationZ: 0,
    length: DEFAULT_WALL_LENGTH,
    thickness: DEFAULT_WALL_THICKNESS,
    height: DEFAULT_WALL_HEIGHT,
    material: selectedWallType
  });

  ghostWall = createWallMesh(previewWall, ghostMaterial);
  ghostWall.visible = false;
  scene.add(ghostWall);
}

function updateGhostWall(event: MouseEvent) {
  if (!isPlacingWall || !ghostWall) return;

  const point = getGroundPoint(event);
  if (!point) return;

  ghostWall.visible = true;

  const previewWall = new WallObject({
    id: "ghost-wall",
    type: "wall",
    x: point.x,
    y: 0,
    z: point.y,
    rotationX: 0,
    rotationY: currentWallRotationY,
    rotationZ: 0,
    length: DEFAULT_WALL_LENGTH,
    thickness: DEFAULT_WALL_THICKNESS,
    height: DEFAULT_WALL_HEIGHT,
    material: selectedWallType
  });

  ghostWall.position.copy(getWallCenterPosition(previewWall));

  ghostWall.rotation.x = previewWall.getRotationX();
  ghostWall.rotation.y = previewWall.getRotationY();
  ghostWall.rotation.z = previewWall.getRotationZ();

  const blocked = wallWouldOverlap(previewWall);
  (ghostWall.material as THREE.MeshStandardMaterial).color.set(
    blocked ? 0xff0000 : 0x60a5fa
  );
}

function placeWall(event: MouseEvent) {
  if (!isPlacingWall) return;

  const point = getGroundPoint(event);
  if (!point) return;

  const newWall = new WallObject({
    id: crypto.randomUUID(),
    type: "wall",
    x: point.x,
    y: 0,
    z: point.y,
    rotationX: 0,
    rotationY: snapWallRotationY(currentWallRotationY),
    rotationZ: 0,
    length: DEFAULT_WALL_LENGTH,
    thickness: DEFAULT_WALL_THICKNESS,
    height: DEFAULT_WALL_HEIGHT,
    material: selectedWallType
  });

  if (wallWouldOverlap(newWall)) {
    return;
  }

  objectManager.addObject(newWall);
  rebuildWalls();
}

function boxesOverlap(
  a: { minX: number; maxX: number; minZ: number; maxZ: number },
  b: { minX: number; maxX: number; minZ: number; maxZ: number }
): boolean {
  return !(
    a.maxX <= b.minX ||
    a.minX >= b.maxX ||
    a.maxZ <= b.minZ ||
    a.minZ >= b.maxZ
  );
}

function wallWouldOverlapAny(
  testWall: WallObject,
  ignoreWallId: string | null = null
): boolean {
  const testBox = getWallFootprint(testWall);

  for (const existingWall of objectManager.getWalls()) {
    if (existingWall.getId() === ignoreWallId) continue;

    const existingBox = getWallFootprint(existingWall);

    if (boxesOverlap(testBox, existingBox)) {
      return true;
    }
  }

  return false;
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

function rotateSelectedWall() {
  if (!selectedWallId) return;

  const wall = objectManager.getWallById(selectedWallId);
  if (!wall) return;

  const oldRotationY = snapWallRotationY(wall.getRotationY());
  const nextRotationY = snapWallRotationY(oldRotationY + Math.PI / 2);

  wall.setRotationY(nextRotationY);

  if (wallWouldOverlapAny(wall, wall.getId())) {
    wall.setRotationY(oldRotationY);
    return;
  }

  rebuildWalls();
  selectWall(wall.getId());
}

function rotatePlacementWall() {
  if (!isPlacingWall) return;

  currentWallRotationY = snapWallRotationY(currentWallRotationY + Math.PI / 2);

  if (lastMouseEvent) {
    updateGhostWall(lastMouseEvent);
  }
}

/* =========================================================
   WALL RESIZING
   ========================================================= */

function getWallQuarterTurns(wall: WallObject): number {
  const normalizedRotation =
    ((wall.getRotationY() % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);

  return Math.round(normalizedRotation / (Math.PI / 2)) % 4;
}

function getWallFootprint(wall: WallObject) {
  const quarterTurns = getWallQuarterTurns(wall);

  const width =
    quarterTurns === 0 || quarterTurns === 2
      ? wall.getLength()
      : wall.getThickness();

  const depth =
    quarterTurns === 0 || quarterTurns === 2
      ? wall.getThickness()
      : wall.getLength();

  return {
    minX: wall.getX(),
    maxX: wall.getX() + width,
    minZ: wall.getZ(),
    maxZ: wall.getZ() + depth
  };
}

function mapResizeSideForRotation(
  wall: WallObject,
  side: "left" | "right" | "front" | "back"
): "left" | "right" | "front" | "back" {
  const quarterTurns = getWallQuarterTurns(wall);

  if (quarterTurns === 0) {
    return side;
  }

  if (quarterTurns === 1) {
    if (side === "left") return "back";
    if (side === "right") return "front";
    if (side === "front") return "left";
    return "right";
  }

  if (quarterTurns === 2) {
    if (side === "left") return "right";
    if (side === "right") return "left";
    if (side === "front") return "back";
    return "front";
  }

  if (side === "left") return "front";
  if (side === "right") return "back";
  if (side === "front") return "right";
  return "left";
}

function startWallResize(event: MouseEvent) {
  if (!selectedWallId) return;

  const handleHit = getResizeHandleUnderMouse(event);
  if (!handleHit) return;

  const wall = objectManager.getWallById(selectedWallId);
  if (!wall) return;

  const point = getGroundPoint(event);
  if (!point) return;

  isResizingWall = true;
  resizeWallId = wall.getId();
  activeResizeSide = handleHit.object.userData.resizeSide;
  resizeStartPoint = point;

  resizeStartWall = {
    x: wall.getX(),
    y: wall.getY(),
    z: wall.getZ(),
    length: wall.getLength(),
    thickness: wall.getThickness(),
    height: wall.getHeight()
  };
}

function resizeWallFromWorldSide(
  wall: WallObject,
  side: "left" | "right" | "front" | "back",
  point: { x: number; y: number },
  minSize: number
) {
  const normalizedRotation =
    ((wall.getRotationY() % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);

  const quarterTurns = Math.round(normalizedRotation / (Math.PI / 2)) % 4;

  const x1 = wall.getX();
  const z1 = wall.getZ();

  const x2 =
    quarterTurns === 0 || quarterTurns === 2
      ? wall.getX() + wall.getLength()
      : wall.getX() + wall.getThickness();

  const z2 =
    quarterTurns === 0 || quarterTurns === 2
      ? wall.getZ() + wall.getThickness()
      : wall.getZ() + wall.getLength();

  let newX1 = x1;
  let newX2 = x2;
  let newZ1 = z1;
  let newZ2 = z2;

  if (side === "left") {
    newX1 = Math.min(point.x, x2 - minSize);
  }

  if (side === "right") {
    newX2 = Math.max(point.x, x1 + minSize);
  }

  if (side === "back") {
    newZ1 = Math.min(point.y, z2 - minSize);
  }

  if (side === "front") {
    newZ2 = Math.max(point.y, z1 + minSize);
  }

  const newWorldWidth = newX2 - newX1;
  const newWorldDepth = newZ2 - newZ1;

  wall.setPosition(newX1, wall.getY(), newZ1);

  if (quarterTurns === 0 || quarterTurns === 2) {
    wall.setLength(newWorldWidth);
    wall.setThickness(newWorldDepth);
  } else {
    wall.setLength(newWorldDepth);
    wall.setThickness(newWorldWidth);
  }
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

  const wall = objectManager.getWallById(resizeWallId);
  if (!wall) return;

  const point = getGroundPoint(event);
  if (!point) return;

  const minSize = state.gridSize;

  const oldState = {
    x: wall.getX(),
    y: wall.getY(),
    z: wall.getZ(),
    length: wall.getLength(),
    thickness: wall.getThickness()
  };

  resizeWallFromWorldSide(wall, activeResizeSide, point, minSize);

  if (wallWouldOverlapAny(wall, wall.getId())) {
    wall.setPosition(oldState.x, oldState.y, oldState.z);
    wall.setLength(oldState.length);
    wall.setThickness(oldState.thickness);
    rebuildWalls();
    selectWall(wall.getId());
    return;
  }

  rebuildWalls();
  selectWall(wall.getId());
}

function stopWallResize() {
  isResizingWall = false;
  resizeWallId = null;
  activeResizeSide = null;
  resizeStartPoint = null;
  resizeStartWall = null;
}

function wallWouldOverlap(newWall: WallObject): boolean {
  const newBox = getWallFootprint(newWall);

  for (const existingWall of objectManager.getWalls()) {
    const existingBox = getWallFootprint(existingWall);

    if (boxesOverlap(newBox, existingBox)) {
      return true;
    }
  }

  return false;
}

function startWallDrag(event: MouseEvent) {
  if (!selectedWallId) return;

  const clickedMesh = getWallMeshUnderMouse(event);
  if (!clickedMesh) return;

  const selectedMesh = wallMeshes.get(selectedWallId);
  if (!selectedMesh || clickedMesh !== selectedMesh) return;

  const wall = objectManager.getWallById(selectedWallId);
  if (!wall) return;

  const point = getGroundPoint(event);
  if (!point) return;

  isDraggingWall = true;
  dragWallId = wall.getId();

  dragOffsetX = point.x - wall.getX();
  dragOffsetZ = point.y - wall.getZ();
}

function updateWallDrag(event: MouseEvent) {
  if (!isDraggingWall || !dragWallId) return;

  const wall = objectManager.getWallById(dragWallId);
  if (!wall) return;

  const point = getGroundPoint(event);
  if (!point) return;

  const snapped = snapPoint(
    point.x - dragOffsetX,
    point.y - dragOffsetZ,
    state.gridSize
  );

  const newX = snapped.x;
  const newZ = snapped.y;

  const oldX = wall.getX();
  const oldZ = wall.getZ();

  wall.setX(newX);
  wall.setZ(newZ);

  if (wallWouldOverlapAny(wall, wall.getId())) {
    wall.setX(oldX);
    wall.setZ(oldZ);
    return;
  }

  rebuildWalls();
  selectWall(wall.getId());
}

function stopWallDrag() {
  isDraggingWall = false;
  dragWallId = null;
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
  lastMouseEvent = event;

  if (isPlacingWall) {
    updateGhostWall(event);
  }

  if (isResizingWall) {
    updateWallResize(event);
  }

  if (isDraggingWall) {
    updateWallDrag(event);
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
      if (selectedWallId) {
        const selectedMesh = wallMeshes.get(selectedWallId);

        if (selectedMesh && clickedMesh === selectedMesh) {
          startWallDrag(event);
          return;
        }
      }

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
  stopWallDrag();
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
  stopWallDrag();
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

    if (event.key.toLowerCase() === "r" && !event.repeat) {
  if (state.currentTool === "wall") {
    rotatePlacementWall();
  } else if (state.currentTool === "select") {
    rotateSelectedWall();
  }
  return;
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