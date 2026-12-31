// The way between two points, for every plan of the server.
export type Point = { lat: number; lon: number };
export const metres = (a: Point, b: Point) => {
  const r = Math.PI / 180, h = Math.sin((b.lat - a.lat) * r / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin((b.lon - a.lon) * r / 2) ** 2;
  return 2 * 6371000 * Math.asin(Math.sqrt(h));
};
// Streets are longer than a straight line; above half an hour on foot we ride.
export const way = (a: Point, b: Point) => {
  const m = metres(a, b) * 1.3, walk = Math.ceil(m / 75);
  return walk <= 35 ? walk : Math.ceil(15 + m / 300);
};
