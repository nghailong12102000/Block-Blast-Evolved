import { CellState, BlockDefinition, GRID_SIZE } from '../types';

export const createEmptyGrid = (hardcore = false): CellState[][] => {
  const grid: CellState[][] = Array(GRID_SIZE).fill(null).map(() =>
    Array(GRID_SIZE).fill(null).map(() => ({
      filled: false,
      color: '',
      isFogged: false,
      bombCounter: null,
      isPhantom: false,
    }))
  );

  if (hardcore) {
    // Add Fog to corners (3x3)
    const fogIndices = [0, 1, 2, 5, 6, 7];
    for (let r = 0; r < GRID_SIZE; r++) {
      for (let c = 0; c < GRID_SIZE; c++) {
        // Corners logic
        if (fogIndices.includes(r) && fogIndices.includes(c)) {
             // Leave center cross clear
             grid[r][c].isFogged = true;
        }
      }
    }
    // Clear the very center 2x2 to give start space
    grid[3][3].isFogged = false;
    grid[3][4].isFogged = false;
    grid[4][3].isFogged = false;
    grid[4][4].isFogged = false;
  }

  return grid;
};

export const canPlaceBlock = (
  grid: CellState[][],
  block: BlockDefinition,
  startRow: number,
  startCol: number,
  isHardcore: boolean
): boolean => {
  const { shape } = block;
  const height = shape.length;
  const width = shape[0].length;

  for (let r = 0; r < height; r++) {
    for (let c = 0; c < width; c++) {
      if (shape[r][c]) {
        const gridRow = startRow + r;
        const gridCol = startCol + c;

        // Boundary check
        if (gridRow < 0 || gridRow >= GRID_SIZE || gridCol < 0 || gridCol >= GRID_SIZE) {
          return false;
        }

        const cell = grid[gridRow][gridCol];

        // Collision check
        // In Hardcore, we CAN place into FOG (blindly), but if it's filled underneath, we lose a life (or simplified: move rejected)
        // For this implementation: We check 'filled'. 
        // If it is fogged, the player doesn't KNOW if it's filled.
        // But the game logic knows.
        if (cell.filled) {
            return false;
        }
      }
    }
  }
  return true;
};

export const placeBlockOnGrid = (
  grid: CellState[][],
  block: BlockDefinition,
  startRow: number,
  startCol: number
): CellState[][] => {
  const newGrid = grid.map(row => row.map(cell => ({ ...cell })));
  const { shape, color } = block;

  for (let r = 0; r < shape.length; r++) {
    for (let c = 0; c < shape[0].length; c++) {
      if (shape[r][c]) {
        const cell = newGrid[startRow + r][startCol + c];
        cell.filled = true;
        cell.color = color;
        // Placing a block on a fog tile keeps it fogged until cleared,
        // unless we want to reveal it immediately on placement?
        // GDD says: "Success: If placed on empty tiles, the block is set (but remains hidden)."
      }
    }
  }
  return newGrid;
};

export const checkLines = (grid: CellState[][]) => {
  const rowsToClear: number[] = [];
  const colsToClear: number[] = [];

  // Check Rows
  for (let r = 0; r < GRID_SIZE; r++) {
    if (grid[r].every(cell => cell.filled)) {
      rowsToClear.push(r);
    }
  }

  // Check Cols
  for (let c = 0; c < GRID_SIZE; c++) {
    if (grid.map(row => row[c]).every(cell => cell.filled)) {
      colsToClear.push(c);
    }
  }

  return { rowsToClear, colsToClear };
};

export const clearLinesFromGrid = (
  grid: CellState[][],
  rows: number[],
  cols: number[]
) => {
  const newGrid = grid.map(row => row.map(cell => ({ ...cell })));
  let bombsDefused = 0;
  let fogRevealed = 0;

  // Identify cells to clear
  const cellsToClear = new Set<string>();
  
  rows.forEach(r => {
    for (let c = 0; c < GRID_SIZE; c++) cellsToClear.add(`${r},${c}`);
  });
  cols.forEach(c => {
    for (let r = 0; r < GRID_SIZE; r++) cellsToClear.add(`${r},${c}`);
  });

  // Execute Clear
  cellsToClear.forEach(key => {
    const [r, c] = key.split(',').map(Number);
    const cell = newGrid[r][c];
    
    if (cell.bombCounter !== null) {
      bombsDefused++;
    }

    cell.filled = false;
    cell.color = '';
    cell.bombCounter = null;
    cell.isPhantom = false;
  });

  // Handle Fog Reveal (Adjacency)
  // GDD: Dispel fog if a row/column ADJACENT to fog is cleared.
  // Actually simpler interpretation: If we clear a line, check neighbors of that line.
  
  // Collect all cleared cells to check neighbors
  const clearedCoords = Array.from(cellsToClear).map(k => k.split(',').map(Number));
  
  clearedCoords.forEach(([r, c]) => {
     const neighbors = [
       [r-1, c], [r+1, c], [r, c-1], [r, c+1]
     ];
     neighbors.forEach(([nr, nc]) => {
       if (nr >= 0 && nr < GRID_SIZE && nc >= 0 && nc < GRID_SIZE) {
         if (newGrid[nr][nc].isFogged) {
           newGrid[nr][nc].isFogged = false;
           fogRevealed++;
         }
       }
     });
  });

  return { newGrid, bombsDefused, fogRevealed };
};

export const updateBombs = (grid: CellState[][]): { updatedGrid: CellState[][], exploded: boolean } => {
  const newGrid = grid.map(row => row.map(cell => ({ ...cell })));
  let exploded = false;

  for (let r = 0; r < GRID_SIZE; r++) {
    for (let c = 0; c < GRID_SIZE; c++) {
      if (newGrid[r][c].bombCounter !== null) {
        newGrid[r][c].bombCounter! -= 1;
        if (newGrid[r][c].bombCounter! <= 0) {
          exploded = true;
        }
      }
    }
  }
  return { updatedGrid: newGrid, exploded };
};

export const spawnBomb = (grid: CellState[][]) => {
    // Find all filled cells that are NOT bombs
    const candidates: [number, number][] = [];
    grid.forEach((row, r) => {
        row.forEach((cell, c) => {
            if (cell.filled && cell.bombCounter === null) {
                candidates.push([r, c]);
            }
        });
    });

    if (candidates.length > 0) {
        const [r, c] = candidates[Math.floor(Math.random() * candidates.length)];
        grid[r][c].bombCounter = 9; // Start at 9 moves
        // If under fog, it becomes a Phantom (visual handled in renderer)
    }
};

export const checkImpossible = (grid: CellState[][], blocks: (BlockDefinition | null)[], isHardcore: boolean): boolean => {
    // If no blocks left, not game over
    const activeBlocks = blocks.filter(b => b !== null) as BlockDefinition[];
    if (activeBlocks.length === 0) return false;

    // Check if ANY active block can fit ANYWHERE
    for (const block of activeBlocks) {
        for (let r = 0; r < GRID_SIZE; r++) {
            for (let c = 0; c < GRID_SIZE; c++) {
                if (canPlaceBlock(grid, block, r, c, isHardcore)) {
                    return false; // Found a spot
                }
            }
        }
    }
    return true; // No spots found
};
