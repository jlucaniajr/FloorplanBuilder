export type ViewMode = "2D" | "3D";
export type Tool = "select" | "wall";
export type GridSize = 1 | 0.5 | 0.25 | 0.125;

export interface GridOption {
  label: string;
  valueFeet: GridSize;
  px: number;
}
export interface Point {
  x: number;
  y: number;
}

export interface Wall {
  id: string;
  x: number;
  y: number;
  length: number;
  thickness: number;
  height: number;
  rotation: number;
  material: string;
}

export interface AppState {
  gridSize: GridSize;
  viewMode: ViewMode;
  currentTool: Tool;
  walls: Wall[];
  selectedWallId: string | null;
}