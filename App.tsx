import React, { useState, useEffect, useCallback, useRef } from 'react';
import { GameMode, GameState, BlockDefinition, CellState, GRID_SIZE } from './types';
import { THEMES, generateRandomBlock } from './constants';
import { createEmptyGrid, canPlaceBlock, placeBlockOnGrid, checkLines, clearLinesFromGrid, updateBombs, spawnBomb, checkImpossible } from './utils/gameLogic';
import { Block } from './components/Block';
import { Grid } from './components/Grid';

const INITIAL_STATE: GameState = {
  grid: [],
  score: 0,
  highScore: 0,
  streak: 0,
  mode: 'CLASSIC',
  trayBlocks: [],
  gameOver: false,
  bombsDefused: 0,
  movesSurvived: 0,
  message: null,
  selectedBlockIndex: null,
};

function App() {
  // --- State ---
  const [gameState, setGameState] = useState<GameState>(INITIAL_STATE);
  const [isMenu, setIsMenu] = useState(true);
  
  // Drag State
  const [dragState, setDragState] = useState<{
    active: boolean;
    blockIndex: number | null;
    x: number;
    y: number;
  }>({ active: false, blockIndex: null, x: 0, y: 0 });
  
  const [dropPreview, setDropPreview] = useState<{r:number, c:number, block: BlockDefinition, isValid: boolean} | null>(null);
  const [gridCellSize, setGridCellSize] = useState(40);

  const gridRef = useRef<HTMLDivElement>(null);

  // --- Helpers ---
  const getTheme = () => gameState.mode === 'CLASSIC' ? THEMES.CLASSIC : THEMES.HARDCORE;

  // --- Game Loop Actions ---
  const startGame = (mode: GameMode) => {
    const savedHigh = localStorage.getItem(`highScore_${mode}`);
    setGameState({
      ...INITIAL_STATE,
      mode,
      grid: createEmptyGrid(mode === 'HARDCORE'),
      trayBlocks: [generateRandomBlock(), generateRandomBlock(), generateRandomBlock()],
      highScore: savedHigh ? parseInt(savedHigh) : 0,
    });
    setIsMenu(false);
  };

  const handleBackToMenu = () => {
    setIsMenu(true);
    setDragState({ active: false, blockIndex: null, x: 0, y: 0 });
    setDropPreview(null);
  };

  const handleGameOver = useCallback(() => {
    const key = `highScore_${gameState.mode}`;
    if (gameState.score > gameState.highScore) {
        localStorage.setItem(key, gameState.score.toString());
    }
    setGameState(prev => ({ ...prev, gameOver: true, highScore: Math.max(prev.score, prev.highScore) }));
  }, [gameState.mode, gameState.score, gameState.highScore]);

  // --- Drag & Drop Interaction ---

  // Measure grid cell size for precise dragging mapping
  useEffect(() => {
    const measureGrid = () => {
      if (gridRef.current && !isMenu) {
        // Measure the width of the first cell if available, otherwise estimate
        const firstCell = gridRef.current.firstElementChild;
        if (firstCell) {
          setGridCellSize(firstCell.getBoundingClientRect().width);
        } else {
          setGridCellSize(gridRef.current.getBoundingClientRect().width / GRID_SIZE);
        }
      }
    };
    
    // Measure initially and on resize
    measureGrid();
    window.addEventListener('resize', measureGrid);
    
    // Short timeout to allow layout to settle after state change
    const timer = setTimeout(measureGrid, 100);
    
    return () => {
      window.removeEventListener('resize', measureGrid);
      clearTimeout(timer);
    };
  }, [isMenu, gameState.grid]);


  const handlePointerDown = (e: React.PointerEvent, index: number) => {
    if (gameState.gameOver) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    
    const block = gameState.trayBlocks[index];
    if (!block) return;

    // Prevent default browser drag
    e.preventDefault();

    setDragState({
        active: true,
        blockIndex: index,
        x: e.clientX,
        y: e.clientY,
    });
  };

  useEffect(() => {
    if (!dragState.active) return;

    const handlePointerMove = (e: PointerEvent) => {
      e.preventDefault();
      setDragState(prev => ({ ...prev, x: e.clientX, y: e.clientY }));

      if (gridRef.current && dragState.blockIndex !== null) {
        const block = gameState.trayBlocks[dragState.blockIndex];
        if (!block) return;

        const gridRect = gridRef.current.getBoundingClientRect();
        
        // Offset logic:
        // We want the block to be centered under the finger/pointer.
        // However, we need to map the top-left of the block to the grid.
        // Block Dimensions in pixels:
        const blockPixelWidth = block.shape[0].length * gridCellSize;
        const blockPixelHeight = block.shape.length * gridCellSize;

        // The top-left of the block relative to the viewport:
        // (PointerX - HalfWidth)
        const blockTopLeftX = e.clientX - (blockPixelWidth / 2);
        const blockTopLeftY = e.clientY - (blockPixelHeight / 2) - 50; // -50 for visual offset so finger doesn't hide block

        // Relative to grid:
        const relX = blockTopLeftX - gridRect.left;
        const relY = blockTopLeftY - gridRect.top;

        // Map to Row/Col
        // We assume grid cells are uniform.
        // Using Math.round to snap to nearest cell center logic essentially
        const rawCellSize = gridRect.width / GRID_SIZE;
        
        const c = Math.round(relX / rawCellSize);
        const r = Math.round(relY / rawCellSize);

        const isValid = canPlaceBlock(gameState.grid, block, r, c, gameState.mode === 'HARDCORE');
        
        setDropPreview({
          r, c, block, isValid
        });
      }
    };

    const handlePointerUp = (e: PointerEvent) => {
      e.preventDefault();
      
      if (dropPreview && dropPreview.isValid && dragState.blockIndex !== null) {
        handlePlaceBlock(dropPreview.r, dropPreview.c, dragState.blockIndex);
      }
      
      setDragState({ active: false, blockIndex: null, x: 0, y: 0 });
      setDropPreview(null);
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);

    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
    };
  }, [dragState.active, gameState.grid, gameState.mode, dropPreview, gridCellSize]);


  const handlePlaceBlock = (r: number, c: number, blockIndex: number) => {
    const { trayBlocks, grid, mode, streak, score } = gameState;
    const block = trayBlocks[blockIndex];
    if (!block) return;

    // 1. Place Block
    let newGrid = placeBlockOnGrid(grid, block, r, c);
    let newScore = score + 10;
    let newStreak = streak;
    let message = null;

    // 2. Check Lines
    const { rowsToClear, colsToClear } = checkLines(newGrid);
    const totalLines = rowsToClear.length + colsToClear.length;
    
    // 3. Update Stats & Bombs
    let bombsDefusedInMove = 0;
    let fogRevealedInMove = 0;

    if (totalLines > 0) {
        const result = clearLinesFromGrid(newGrid, rowsToClear, colsToClear);
        newGrid = result.newGrid;
        bombsDefusedInMove = result.bombsDefused;
        fogRevealedInMove = result.fogRevealed;

        // Scoring
        const baseLineScore = mode === 'CLASSIC' ? 100 : 150;
        const comboMultiplier = totalLines * totalLines; 
        const streakBonus = (streak + 1) * (mode === 'CLASSIC' ? 10 : 20);
        
        newScore += (baseLineScore * comboMultiplier) + streakBonus;
        newScore += (fogRevealedInMove * 50);
        newScore += (bombsDefusedInMove * (mode === 'HARDCORE' ? 500 : 0));
        
        newStreak++;
        message = totalLines > 1 ? `COMBO x${totalLines}!` : `Streak x${newStreak}!`;
        if (bombsDefusedInMove > 0) message = "BOMB DEFUSED!";
    } else {
        newStreak = 0;
    }

    // 4. Update Bombs (Hardcore)
    let exploded = false;
    if (mode === 'HARDCORE') {
        const bombResult = updateBombs(newGrid);
        newGrid = bombResult.updatedGrid;
        exploded = bombResult.exploded;

        if (Math.random() < 0.2 && !exploded) {
            spawnBomb(newGrid);
        }
    }

    // 5. Update Tray
    const newTray = [...trayBlocks];
    newTray[blockIndex] = null;

    // 6. Check Refill
    let finalTray = newTray;
    if (newTray.every(b => b === null)) {
        finalTray = [generateRandomBlock(), generateRandomBlock(), generateRandomBlock()];
    }

    // 7. Commit State
    if (exploded) {
        setGameState(prev => ({ ...prev, grid: newGrid, gameOver: true, message: "BOOM!" }));
    } else {
        setGameState(prev => ({
            ...prev,
            grid: newGrid,
            score: newScore,
            streak: newStreak,
            trayBlocks: finalTray,
            selectedBlockIndex: null, // Reset selection if any
            message: message,
            movesSurvived: prev.movesSurvived + 1,
            bombsDefused: prev.bombsDefused + bombsDefusedInMove
        }));
    }
  };

  // --- Effects ---
  useEffect(() => {
    if (!gameState.gameOver && !isMenu) {
        if (checkImpossible(gameState.grid, gameState.trayBlocks, gameState.mode === 'HARDCORE')) {
            handleGameOver();
        }
    }
  }, [gameState.grid, gameState.trayBlocks, gameState.gameOver, isMenu, gameState.mode, handleGameOver]);


  // --- Render ---
  const theme = getTheme();

  if (isMenu) {
    return (
      <div className="min-h-screen bg-gray-900 text-white flex flex-col items-center justify-center p-4">
        <h1 className="text-5xl font-extrabold mb-2 text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-purple-600 tracking-tighter text-center">
          BLOCK BLAST
        </h1>
        <h2 className="text-2xl font-light mb-12 tracking-widest uppercase">Evolution</h2>
        
        <div className="space-y-6 w-full max-w-md">
          <button 
            onClick={() => startGame('CLASSIC')}
            className="w-full py-4 px-6 bg-blue-500 hover:bg-blue-400 rounded-xl shadow-lg transform hover:-translate-y-1 transition-all flex items-center justify-between group"
          >
            <div className="text-left">
              <div className="text-xl font-bold">Classic Mode</div>
              <div className="text-blue-100 text-sm">Relax, Score Attack, Combos</div>
            </div>
            <div className="text-3xl group-hover:scale-125 transition-transform">🧩</div>
          </button>

          <button 
            onClick={() => startGame('HARDCORE')}
            className="w-full py-4 px-6 bg-red-600 hover:bg-red-500 rounded-xl shadow-lg transform hover:-translate-y-1 transition-all flex items-center justify-between group border-2 border-transparent hover:border-red-300"
          >
             <div className="text-left">
              <div className="text-xl font-bold">Hardcore Mode</div>
              <div className="text-red-100 text-sm">Fog of War, Time Bombs, Survival</div>
            </div>
            <div className="text-3xl group-hover:rotate-12 transition-transform">💣</div>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className={`min-h-screen ${theme.bg} ${theme.text} flex flex-col items-center py-6 px-2 transition-colors duration-500 select-none touch-none overflow-hidden`}>
      
      {/* Header */}
      <div className="w-full max-w-lg flex justify-between items-center mb-6 px-2">
        <button 
          onClick={handleBackToMenu}
          className="p-2 rounded-full hover:bg-black/10 transition-colors"
          title="Back to Menu"
        >
          <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 opacity-70" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
          </svg>
        </button>

        <div className="text-center">
           <div className="text-xs uppercase opacity-70 tracking-wider font-bold">{gameState.mode}</div>
           <div className="text-4xl font-black tabular-nums">{gameState.score}</div>
        </div>
        
        <div className="text-right">
           <div className="text-xs uppercase opacity-70 tracking-wider">Best</div>
           <div className="text-xl font-bold tabular-nums opacity-90">{gameState.highScore}</div>
        </div>
      </div>

      {/* Message Banner */}
      <div className="h-8 mb-2">
         {gameState.message && (
             <div className="animate-bounce font-bold text-xl text-yellow-500 drop-shadow-md text-center">
                 {gameState.message}
             </div>
         )}
      </div>

      {/* Grid Container */}
      <div className="relative">
         <Grid 
            ref={gridRef}
            grid={gameState.grid} 
            theme={theme}
            dropPreview={dropPreview}
            isHardcore={gameState.mode === 'HARDCORE'}
         />
         
         {/* Game Over Overlay */}
         {gameState.gameOver && (
            <div className="absolute inset-0 z-50 bg-black/80 rounded-lg flex flex-col items-center justify-center p-6 text-center backdrop-blur-sm">
                <h2 className="text-4xl font-bold text-white mb-2">Game Over</h2>
                <p className="text-gray-300 mb-6">
                   {gameState.mode === 'CLASSIC' 
                     ? `Final Score: ${gameState.score}` 
                     : `Survived ${gameState.movesSurvived} moves with ${gameState.bombsDefused} bombs defused.`}
                </p>
                <div className="flex gap-4">
                  <button 
                    onClick={() => setIsMenu(true)}
                    className="px-6 py-2 bg-gray-600 hover:bg-gray-500 text-white rounded-full font-bold transition-colors"
                  >
                    Menu
                  </button>
                  <button 
                    onClick={() => startGame(gameState.mode)}
                    className={`px-6 py-2 ${theme.button} rounded-full font-bold transition-transform hover:scale-105 shadow-lg`}
                  >
                    Try Again
                  </button>
                </div>
            </div>
         )}
      </div>

      {/* Tray */}
      <div className={`mt-8 w-full max-w-lg ${theme.gridBg} rounded-2xl p-4 flex justify-around items-center min-h-[140px] shadow-inner transition-colors`}>
         {gameState.trayBlocks.map((block, idx) => (
             <div key={idx} className="w-1/3 flex justify-center h-24 items-center">
                 {block && !dragState.active && (
                    <Block 
                        block={block} 
                        size="md"
                        // Pass down default size, actual size controlled by parent logic usually or kept simple
                        onPointerDown={(e) => handlePointerDown(e, idx)}
                    />
                 )}
                 {block && dragState.active && dragState.blockIndex !== idx && (
                     <Block block={block} size="md" className="opacity-50" />
                 )}
             </div>
         ))}
      </div>

      {/* Ghost Block Overlay */}
      {dragState.active && dragState.blockIndex !== null && gameState.trayBlocks[dragState.blockIndex] && (
        <div 
          style={{ 
            position: 'fixed', 
            left: dragState.x, 
            top: dragState.y - 50, // Match the visual offset logic in calculations
            transform: 'translate(-50%, -50%) scale(1.1)', // Center it and scale up
            pointerEvents: 'none',
            zIndex: 9999
          }}
        >
          <Block 
            block={gameState.trayBlocks[dragState.blockIndex]!} 
            customCellSize={gridCellSize}
            isGhost={true}
          />
        </div>
      )}
      
      <div className="mt-4 text-xs opacity-40 text-center pointer-events-none">
        Drag blocks to grid
      </div>

    </div>
  );
}

export default App;