import { AppState } from "./types";

export const state: AppState = {
  gridSize: 1,
  viewMode: "3D",
  currentTool: "select",
  walls: [],
  selectedWallId: null
};