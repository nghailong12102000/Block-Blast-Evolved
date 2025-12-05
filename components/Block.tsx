import React from 'react';
import { BlockDefinition } from '../types';

interface BlockProps {
  block: BlockDefinition;
  size?: 'sm' | 'md' | 'lg';
  customCellSize?: number;
  onPointerDown?: (e: React.PointerEvent) => void;
  className?: string;
  isGhost?: boolean;
}

export const Block: React.FC<BlockProps> = ({ block, size = 'md', customCellSize, onPointerDown, className, isGhost }) => {
  const { shape, color } = block;
  const rows = shape.length;
  const cols = shape[0].length;

  let cellSize = 20;
  if (customCellSize) {
    cellSize = customCellSize;
  } else {
    cellSize = size === 'sm' ? 12 : size === 'md' ? 20 : 30;
  }
  
  const gap = 2;

  return (
    <div 
      className={`relative inline-flex flex-col items-center justify-center p-2 transition-transform duration-200 select-none touch-none ${className || ''} ${onPointerDown ? 'cursor-grab active:cursor-grabbing' : ''}`}
      onPointerDown={onPointerDown}
      style={{ touchAction: 'none' }} 
    >
      <div 
        style={{
          display: 'grid',
          gridTemplateRows: `repeat(${rows}, ${cellSize}px)`,
          gridTemplateColumns: `repeat(${cols}, ${cellSize}px)`,
          gap: `${gap}px`,
        }}
      >
        {shape.map((row, rIndex) =>
          row.map((filled, cIndex) => (
            <div
              key={`${rIndex}-${cIndex}`}
              className={`rounded-sm ${filled ? '' : 'bg-transparent'}`}
              style={{
                backgroundColor: filled ? color : 'transparent',
                width: `${cellSize}px`,
                height: `${cellSize}px`,
                boxShadow: filled && !isGhost ? 'inset 0 -2px 0 rgba(0,0,0,0.2)' : 'none',
                opacity: isGhost && !filled ? 0 : 1
              }}
            />
          ))
        )}
      </div>
    </div>
  );
};