import { CELL, CELLS, COLS, ROWS } from './config';
import { Tile } from './mazes';

type Pen = CanvasRect & CanvasFillStrokeStyles;

const TRACE = 2;
const PAD = 6;
const CENTRE = CELL / 2;

/** Draws the walls as circuit-board traces: thin lines between walls, solder pads where they end, turn or branch. */
export function drawCircuit(ctx: Pen, tiles: Uint8Array, color: string, background: string): void {
  ctx.fillStyle = color;
  for (let cell = 0; cell < CELLS; cell++) {
    if (tiles[cell] !== Tile.wall) {
      continue;
    }
    const x = cell % COLS;
    const y = Math.floor(cell / COLS);
    const px = x * CELL + CENTRE;
    const py = y * CELL + CENTRE;
    if (isBuried(tiles, x, y)) {
      drawChip(ctx, px, py, background);
      ctx.fillStyle = color;
      continue;
    }
    const right = joins(tiles, x, y, 1, 0);
    const down = joins(tiles, x, y, 0, 1);
    const left = joins(tiles, x - 1, y, 1, 0);
    const up = joins(tiles, x, y - 1, 0, 1);
    if (right) {
      ctx.fillRect(px - TRACE / 2, py - TRACE / 2, CELL + TRACE, TRACE);
    }
    if (down) {
      ctx.fillRect(px - TRACE / 2, py - TRACE / 2, TRACE, CELL + TRACE);
    }
    const straight = (left && right && !up && !down) || (up && down && !left && !right);
    if (!straight) {
      ctx.fillRect(px - PAD / 2, py - PAD / 2, PAD, PAD);
      ctx.fillStyle = background;
      ctx.fillRect(px - 1, py - 1, 2, 2);
      ctx.fillStyle = color;
    }
  }
}

/** A small square chip inside a solid block of wall. */
function drawChip(ctx: Pen, px: number, py: number, background: string): void {
  ctx.fillRect(px - 5, py - 3, 10, 1);
  ctx.fillRect(px - 5, py, 10, 1);
  ctx.fillRect(px - 5, py + 3, 10, 1);
  ctx.fillRect(px - 3, py - 4, 6, 9);
  ctx.fillStyle = background;
  ctx.fillRect(px - 2, py - 3, 1, 1);
}

/** Outside the maze counts as open, so the outer frame is always drawn. */
function isWall(tiles: Uint8Array, x: number, y: number): boolean {
  return x >= 0 && y >= 0 && x < COLS && y < ROWS && tiles[y * COLS + x] === Tile.wall;
}

/** True if every neighbour, diagonals included, is a wall. */
function isBuried(tiles: Uint8Array, x: number, y: number): boolean {
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      if (!isWall(tiles, x + dx, y + dy)) {
        return false;
      }
    }
  }
  return true;
}

/** Whether a trace runs from (x, y) one cell along (dx, dy): both ends are walls and a corridor runs beside it. */
function joins(tiles: Uint8Array, x: number, y: number, dx: number, dy: number): boolean {
  if (!isWall(tiles, x, y) || !isWall(tiles, x + dx, y + dy)) {
    return false;
  }
  return !(
    isWall(tiles, x + dy, y + dx) &&
    isWall(tiles, x - dy, y - dx) &&
    isWall(tiles, x + dx + dy, y + dy + dx) &&
    isWall(tiles, x + dx - dy, y + dy - dx)
  );
}
