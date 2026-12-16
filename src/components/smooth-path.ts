export type Point = [x: number, y: number];

// Draws a smooth curve through the points.
export const smoothPath = (points: Point[], end = points.length - 1) => {
  const n = (value: number) => Math.round(value * 10) / 10;
  let path = `M${n(points[0][0])} ${n(points[0][1])}`;
  for (let i = 0; i < end; i++) {
    const [before, from, to, after] = [points[Math.max(i - 1, 0)], points[i], points[i + 1], points[Math.min(i + 2, points.length - 1)]];
    path += `C${n(from[0] + (to[0] - before[0]) / 6)} ${n(from[1] + (to[1] - before[1]) / 6)} ${n(to[0] - (after[0] - from[0]) / 6)} ${n(to[1] - (after[1] - from[1]) / 6)} ${n(to[0])} ${n(to[1])}`;
  }
  return path;
};
