import React, { forwardRef } from 'react';
import { CellState, BlockDefinition, GRID_SIZE } from '../types';

interface GridProps {
  grid: CellState[][];
  theme: any;
  dropPreview: { r: number, c: number, block: BlockDefinition, isValid: boolean } | null;
  isHardcore: boolean;
}

export const Grid = forwardRef<HTMLDivElement, GridProps>(({ grid, theme, dropPreview, isHardcore }, ref) => {
  
  const getPreviewState = (r: number, c: number) => {
    if (!dropPreview) return false;
    const { r: startR, c: startC, block } = dropPreview;
    
    // Check if current cell (r,c) is covered by the block shape placed at (startR, startC)
    const relativeR = r - startR;
    const relativeC = c - startC;

    if (relativeR >= 0 && relativeR < block.shape.length &&
        relativeC >= 0 && relativeC < block.shape[0].length) {
       return block.shape[relativeR][relativeC];
    }
    return false;
  };

  const isPreviewInvalid = dropPreview && !dropPreview.isValid;

  return (
    <div 
      ref={ref}
      className={`grid gap-1 p-2 rounded-lg shadow-2xl border-4 ${theme.gridBg} border-opacity-50 select-none`}
      style={{
        gridTemplateColumns: `repeat(${GRID_SIZE}, minmax(0, 1fr))`,
        borderColor: 'currentColor'
      }}
    >
      {grid.map((row, r) =>
        row.map((cell, c) => {
          const isPreview = getPreviewState(r, c);
          
          return (
            <div
              key={`${r}-${c}`}
              className={`
                w-8 h-8 sm:w-10 sm:h-10 md:w-12 md:h-12 rounded-md relative flex items-center justify-center text-xs font-bold transition-all duration-100
                ${cell.filled ? '' : theme.cellEmpty}
                ${isPreview ? 'z-10' : ''}
              `}
              style={{
                backgroundColor: isPreview 
                  ? (isPreviewInvalid ? 'rgba(239, 68, 68, 0.5)' : dropPreview?.block.color) // Red tint if invalid, block color if valid
                  : cell.filled 
                    ? cell.color 
                    : undefined,
                opacity: isPreview && !isPreviewInvalid ? 0.6 : 1, // Ghost effect
                transform: isPreview && !isPreviewInvalid ? 'scale(0.95)' : 'scale(1)'
              }}
            >
              {/* Fog Overlay */}
              {cell.isFogged && (
                <div className={`absolute inset-0 rounded-md z-20 flex items-center justify-center ${theme.fog}`}>
                   {/* Optional: subtle cloud icon */}
                </div>
              )}

              {/* Bomb / Phantom */}
              {cell.bombCounter !== null && (
                 <div className={`absolute inset-0 z-10 flex items-center justify-center ${cell.isFogged ? 'animate-pulse' : 'animate-bounce'}`}>
                    {!cell.isFogged ? (
                        <span className="text-white drop-shadow-md text-sm sm:text-lg">💣 {cell.bombCounter}</span>
                    ) : (
                        // Phantom hint
                        <div className="w-2 h-2 bg-red-500 rounded-full animate-ping"></div>
                    )}
                 </div>
              )}
            </div>
          );
        })
      )}
    </div>
  );
});

Grid.displayName = 'Grid';