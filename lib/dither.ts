const BAYER_MATRIX = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];
const BAYER_LEVELS = 16;

export type DitherCell = { column: number; row: number };

function brightnessAt(column: number, row: number, cellsPerSide: number) {
  const farthest = Math.max(1, 2 * (cellsPerSide - 1));

  return (column + (cellsPerSide - 1 - row)) / farthest;
}

export function litDitherCells(cellsPerSide: number): DitherCell[] {
  const cells: DitherCell[] = [];

  for (let row = 0; row < cellsPerSide; row++) {
    for (let column = 0; column < cellsPerSide; column++) {
      const threshold = (BAYER_MATRIX[row % 4][column % 4] + 0.5) / BAYER_LEVELS;

      if (brightnessAt(column, row, cellsPerSide) > threshold) {
        cells.push({ column, row });
      }
    }
  }

  return cells;
}
