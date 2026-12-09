export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export function createBox(): Box {
  return { x: 0, y: 0, w: 0, h: 0 };
}

export function setBox(box: Box, x: number, y: number, w: number, h: number): Box {
  box.x = x;
  box.y = y;
  box.w = w;
  box.h = h;
  return box;
}

export function overlaps(a: Box, b: Box): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}
