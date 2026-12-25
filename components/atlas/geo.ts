/**
 * The Atlas's geometry: projections and lazily loaded geodata. Presentation
 * only. Sources and licences: scripts/geo/build_atlas_geo.py (Kreise and
 * Länder © GeoBasis-DE / BKG 2026, dl-de/by-2-0; countries Natural Earth,
 * public domain) and scripts/geo/build_atlas_imagery.py (NASA Blue Marble and
 * Black Marble, public domain). The image extents and the globe's centre
 * here must match the imagery script.
 */

import { geoArea, geoOrthographic, geoPath, geoGraticule10, type GeoProjection } from 'd3-geo';

export type Ring = [number, number][];
export interface Shape { g: Ring[] }
export interface LandShape extends Shape { id: string }
export interface KreisShape extends Shape { id: string; name: string; bez: string; land: string; c: [number, number] }
export interface CountryShape extends Shape { iso: string; name: string }
export interface GermanyGeo { laender: LandShape[]; kreise: KreisShape[] }

const cache = new Map<string, Promise<unknown>>();
function once<T>(key: string, load: () => Promise<T>): Promise<T> {
  if (!cache.has(key)) cache.set(key, load().catch(error => { cache.delete(key); throw error; }));
  return cache.get(key) as Promise<T>;
}
export const loadGermany = () => once('germany', async () => (await import('@/lib/game-data/geo/atlas/germany.json')).default as unknown as GermanyGeo);
export const loadEurope = () => once('europe', async () => (await import('@/lib/game-data/geo/atlas/europe.json')).default.countries as unknown as CountryShape[]);
export const loadWorld = () => once('world', async () => (await import('@/lib/game-data/geo/atlas/world.json')).default.countries as unknown as CountryShape[]);

/** lon0, lat0, lon1, lat1 */
export type Box = [number, number, number, number];

/** The muted imagery (public/atlas), plate carrée crops; the globe is pre-rendered around GLOBE_CENTER. */
export const IMAGERY: Record<'europe' | 'germany', Box> = { europe: [-60, 24, 82, 76], germany: [-6, 44, 27, 58] };
export const GLOBE_CENTER: [number, number] = [10, 38];
/** The globe image is GLOBE_PX square with the disc's radius GLOBE_PX / 2 − 1. */
const GLOBE_PX = 1000;

export interface Projector {
  point: (lonlat: [number, number]) => [number, number] | null;
  path: (shape: Shape) => string;
  /** Where an imagery crop sits in screen space. */
  image?: { href: (kind: 'day' | 'night') => string; x: number; y: number; width: number; height: number };
  graticule?: string;
  sphere?: { cx: number; cy: number; r: number };
}

const ringsPath = (rings: Ring[], project: (p: [number, number]) => [number, number]) => {
  let d = '';
  for (const ring of rings) {
    d += 'M';
    for (let i = 0; i < ring.length; i++) {
      const [x, y] = project(ring[i]);
      d += `${i ? 'L' : ''}${x.toFixed(1)},${y.toFixed(1)}`;
    }
    d += 'Z';
  }
  return d;
};

/**
 * A flat map: longitude scaled by the cosine of the middle latitude, so a
 * plate carrée image maps onto it linearly. `box` is fitted into the frame.
 */
export function flatProjector(box: Box, width: number, height: number, pad = 16, imagery?: 'europe' | 'germany', top = pad): Projector {
  const [lon0, lat0, lon1, lat1] = box;
  const kx = Math.cos(((lat0 + lat1) / 2) * Math.PI / 180);
  const s = Math.min((width - 2 * pad) / ((lon1 - lon0) * kx), (height - pad - top) / (lat1 - lat0));
  const lonC = (lon0 + lon1) / 2, latC = (lat0 + lat1) / 2;
  const cy = top + (height - pad - top) / 2;
  const project = ([lon, lat]: [number, number]): [number, number] => [width / 2 + (lon - lonC) * kx * s, cy - (lat - latC) * s];
  let image: Projector['image'];
  if (imagery) {
    const [a, b, c, d] = IMAGERY[imagery];
    const [x0, y0] = project([a, d]);
    const [x1, y1] = project([c, b]);
    image = { href: kind => `/atlas/${imagery}-${kind}.jpg`, x: x0, y: y0, width: x1 - x0, height: y1 - y0 };
  }
  return { point: project, path: shape => ringsPath(shape.g, project), image };
}

/** d3-geo reads a ring's winding on the sphere: one that would enclose more than a hemisphere is turned round. */
const sphericalRing = (ring: Ring): Ring[] => (geoArea({ type: 'Polygon', coordinates: [ring] }) > 2 * Math.PI ? [ring.slice().reverse()] : [ring]);

/** The globe (Welt): orthographic around GLOBE_CENTER, clipped at the horizon by d3-geo. */
export function globeProjector(width: number, height: number, top = 18, center = GLOBE_CENTER): Projector {
  const r = Math.min(width, height - top + 18) / 2 - 18;
  const cx = width / 2, cy = top - 18 + (height - top + 18) / 2;
  const projection: GeoProjection = geoOrthographic().rotate([-center[0], -center[1]]).scale(r).translate([cx, cy]).clipAngle(90).precision(0.5);
  const path = geoPath(projection);
  const visible = (lonlat: [number, number]) => {
    const rad = Math.PI / 180;
    const [l0, p0] = center;
    const cos = Math.sin(p0 * rad) * Math.sin(lonlat[1] * rad) + Math.cos(p0 * rad) * Math.cos(lonlat[1] * rad) * Math.cos((lonlat[0] - l0) * rad);
    return cos > 0.05;
  };
  const size = 2 * r * (GLOBE_PX / 2) / (GLOBE_PX / 2 - 1);
  return {
    point: lonlat => (visible(lonlat) ? (projection(lonlat) as [number, number]) : null),
    path: shape => path({ type: 'MultiPolygon', coordinates: shape.g.map(sphericalRing) }) ?? '',
    image: center[0] !== GLOBE_CENTER[0] || center[1] !== GLOBE_CENTER[1] ? undefined : { href: kind => `/atlas/globe-${kind}.jpg`, x: cx - size / 2, y: cy - size / 2, width: size, height: size },
    graticule: path(geoGraticule10()) ?? '',
    sphere: { cx, cy, r },
  };
}

/** Bounding box of shapes (lon0, lat0, lon1, lat1). */
export function boxOf(shapes: Shape[]): Box {
  let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity;
  for (const shape of shapes) for (const ring of shape.g) for (const [x, y] of ring) {
    if (x < a) a = x; if (y < b) b = y; if (x > c) c = x; if (y > d) d = y;
  }
  return [a, b, c, d];
}

export const grow = ([a, b, c, d]: Box, factor: number): Box => {
  const w = (c - a) * (factor - 1) / 2, h = (d - b) * (factor - 1) / 2;
  return [a - w, b - h, c + w, d + h];
};

/** The label point of a shape: the area-weighted centroid of its largest ring. */
export function labelPoint(shape: Shape): [number, number] {
  let best: Ring | null = null, bestArea = 0;
  for (const ring of shape.g) {
    let area = 0;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) area += ring[j][0] * ring[i][1] - ring[i][0] * ring[j][1];
    if (Math.abs(area) > bestArea) { bestArea = Math.abs(area); best = ring; }
  }
  if (!best) return [0, 0];
  let cx = 0, cy = 0, a = 0;
  for (let i = 0, j = best.length - 1; i < best.length; j = i++) {
    const f = best[j][0] * best[i][1] - best[i][0] * best[j][1];
    a += f; cx += (best[j][0] + best[i][0]) * f; cy += (best[j][1] + best[i][1]) * f;
  }
  return a ? [cx / (3 * a), cy / (3 * a)] : best[0];
}

/** Where the Länder's labels sit (lon, lat), tuned so the city states stay legible (concept art round 5). */
export const LAND_LABEL: Record<string, [number, number]> = {
  by: [11.6, 48.9], bw: [9.0, 48.55], he: [9.0, 50.6], rp: [7.35, 49.85], sl: [6.6, 49.25], nw: [7.55, 51.45],
  ni: [9.4, 52.75], hb: [8.35, 53.2], hh: [10.35, 53.75], sh: [9.75, 54.25], mv: [12.5, 53.75], bb: [13.2, 52.05],
  be: [13.95, 52.6], st: [11.65, 52.0], sn: [13.3, 51.05], th: [11.0, 50.85],
};

/** The Land capitals' Kreise (AGS), where the Kommune level opens for a Land. */
export const LAND_CAPITAL_KREIS: Record<string, string> = {
  sh: '01002', hh: '02000', ni: '03241', hb: '04011', nw: '05111', he: '06414', rp: '07315', bw: '08111',
  by: '09162', sl: '10041', be: '11000', bb: '12054', mv: '13004', sn: '14612', st: '15003', th: '16051',
};
