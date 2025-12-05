export type CellState = {
  filled: boolean;
  color: string;
  isFogged: boolean; // Hardcore mode
  bombCounter: number | null; // Hardcore mode
  isPhantom: boolean; // Hardcore synergy event
};

export type BlockShape = boolean[][];

export interface BlockDefinition {
  id: string;
  shape: BlockShape;
  color: string;
}

export type GameMode = 'CLASSIC' | 'HARDCORE';

export interface GameState {
  grid: CellState[][];
  score: number;
  highScore: number;
  streak: number;
  mode: GameMode;
  trayBlocks: (BlockDefinition | null)[];
  gameOver: boolean;
  bombsDefused: number; // Hardcore stat
  movesSurvived: number; // Hardcore stat
  message: string | null; // For combos/alerts
  selectedBlockIndex: number | null; // For click-to-place interaction
}

export const GRID_SIZE = 8;
