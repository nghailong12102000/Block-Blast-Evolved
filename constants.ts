import { BlockDefinition, BlockShape } from './types';

export const THEMES = {
  CLASSIC: {
    bg: 'bg-slate-50',
    text: 'text-slate-800',
    gridBg: 'bg-slate-200',
    cellEmpty: 'bg-white',
    accent: 'bg-blue-400',
    button: 'bg-blue-500 hover:bg-blue-600 text-white',
    fog: 'bg-gray-200 opacity-50',
  },
  HARDCORE: {
    bg: 'bg-gray-900',
    text: 'text-gray-100',
    gridBg: 'bg-gray-800',
    cellEmpty: 'bg-gray-700',
    accent: 'bg-red-500',
    button: 'bg-red-600 hover:bg-red-700 text-white',
    fog: 'bg-black opacity-90 border border-gray-600',
  },
};

export const COLORS = [
  '#3b82f6', // blue
  '#ef4444', // red
  '#10b981', // green
  '#f59e0b', // yellow
  '#8b5cf6', // purple
  '#ec4899', // pink
  '#06b6d4', // cyan
];

// Simple Polyomino definitions
const SHAPES: Record<string, BlockShape> = {
  SINGLE: [[true]],
  LINE_2: [[true, true]],
  LINE_3: [[true, true, true]],
  LINE_4: [[true, true, true, true]],
  SQUARE: [
    [true, true],
    [true, true],
  ],
  L_SHAPE: [
    [true, false],
    [true, false],
    [true, true],
  ],
  J_SHAPE: [
    [false, true],
    [false, true],
    [true, true],
  ],
  T_SHAPE: [
    [true, true, true],
    [false, true, false],
  ],
  Z_SHAPE: [
    [true, true, false],
    [false, true, true],
  ],
  S_SHAPE: [
    [false, true, true],
    [true, true, false],
  ],
};

export const generateRandomBlock = (): BlockDefinition => {
  const keys = Object.keys(SHAPES);
  const randomKey = keys[Math.floor(Math.random() * keys.length)];
  const shape = SHAPES[randomKey];
  
  // Random rotation (0, 90, 180, 270)
  // We apply rotation to the shape matrix
  const rotations = Math.floor(Math.random() * 4);
  let finalShape = shape;
  
  for(let i=0; i<rotations; i++) {
    finalShape = finalShape[0].map((val, index) => finalShape.map(row => row[index]).reverse());
  }

  return {
    id: Math.random().toString(36).substr(2, 9),
    shape: finalShape,
    color: COLORS[Math.floor(Math.random() * COLORS.length)],
  };
};
