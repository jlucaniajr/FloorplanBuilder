import type { GridOption } from './types';

export const PLAN_W = 1200;
export const PLAN_H = 640;
export const WALL_HEIGHT = 120;
export const WALL_THICKNESS = 8;
export const SCALE_3D = 0.1;
export const FOOT_TO_PX = 40;

export const GRID_OPTIONS: GridOption[] = [
  { label: '1 ft', valueFeet: 1, px: FOOT_TO_PX },
  { label: '1/2 ft', valueFeet: 0.5, px: FOOT_TO_PX / 2 },
  { label: '1/4 ft', valueFeet: 0.25, px: FOOT_TO_PX / 4 },
  { label: '1/8 ft', valueFeet: 0.125, px: FOOT_TO_PX / 8 },
];
