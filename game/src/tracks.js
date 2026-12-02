// MONSOON GP — track definitions and centreline math.
// Three original circuits, each with its own shape, weather and character:
//   1. Pasar Malam Circuit — a rain-soaked night-market street circuit.
//   2. Merapi Ridge Run   — a dusk mountain road of hairpins.
//   3. Teluk Bay Speedway — a fast coastal sweeper at sunset.
// A track is a closed Catmull-Rom loop through control points, sampled into
// a dense centreline with distance, tangent and curvature at every sample.

export const TRACK_DEFS = [
  {
    id: 'pasar-malam',
    name: 'Pasar Malam Circuit',
    short: 'PASAR MALAM',
    subtitle: 'Night-market streets · rain · 3.42 km',
    weather: 'rain',
    laps: 3,
    width: 230,
    sky: '#0b1026',
    ground: '#101a14',
    grass: '#12291c',
    asphalt: '#2b2f38',
    edge: '#e8e8e8',
    kerbA: '#e33f2e',
    kerbB: '#f5f0e6',
    fog: 'rgba(11,16,38,0.25)',
    // A street loop: a long market straight, 90-degree corners and a
    // double-apex sweeper down the east side — no reversals, so every
    // corner has a radius a car can actually take.
    points: [
      [700, 700], [1700, 540], [2700, 600], [3300, 900],
      [3400, 1500], [3150, 2000], [2750, 2350], [2000, 2420],
      [1200, 2360], [640, 2100], [470, 1500], [560, 1000],
    ],
    landmarks: [
      { kind: 'stalls', x: 1500, y: 420, label: 'SATE' },
      { kind: 'stalls', x: 2300, y: 470, label: 'BAKSO' },
      { kind: 'stalls', x: 3200, y: 1150, label: 'ES TEH' },
      { kind: 'ferris', x: 3600, y: 1750, label: 'BIANG LALA' },
      { kind: 'stalls', x: 1100, y: 2520, label: 'MARTABAK' },
    ],
    puddles: [
      { x: 2050, y: 560, r: 90 }, { x: 3380, y: 1180, r: 80 },
      { x: 3150, y: 2050, r: 95 }, { x: 900, y: 2250, r: 85 },
      { x: 520, y: 1250, r: 75 },
    ],
    boosts: [
      { x: 1200, y: 620, angle: 0 }, { x: 2500, y: 2390, angle: Math.PI },
    ],
  },
  {
    id: 'merapi-ridge',
    name: 'Merapi Ridge Run',
    short: 'MERAPI RIDGE',
    subtitle: 'Mountain S-bends · dusk · 3.18 km',
    weather: 'dusk',
    laps: 3,
    width: 200,
    sky: '#2a1630',
    ground: '#1d2418',
    grass: '#24301c',
    asphalt: '#33302e',
    edge: '#f0e6c8',
    kerbA: '#e8a13a',
    kerbB: '#f5f0e6',
    fog: 'rgba(42,22,48,0.22)',
    // A serpentine mountain road: alternating sweepers and S-bends, then a
    // fast downhill run back to the start. Twisty, but no reversals.
    points: [
      [600, 620], [1500, 500], [2400, 720], [3000, 1100],
      [2750, 1600], [3050, 2050], [2600, 2450], [1900, 2580],
      [1150, 2420], [880, 1820], [560, 1200],
    ],
    landmarks: [
      { kind: 'volcano', x: 1900, y: 1500, label: 'MERAPI' },
      { kind: 'shrine', x: 2700, y: 900, label: 'CANDI' },
      { kind: 'trees', x: 1400, y: 2300, label: '' },
      { kind: 'trees', x: 3300, y: 2300, label: '' },
    ],
    puddles: [
      { x: 2750, y: 1300, r: 70 }, { x: 2600, y: 2320, r: 75 },
    ],
    boosts: [
      { x: 1050, y: 560, angle: 0 },
    ],
  },
  {
    id: 'teluk-bay',
    name: 'Teluk Bay Speedway',
    short: 'TELUK BAY',
    subtitle: 'Coastal sweepers · sunset · 3.64 km',
    weather: 'sunset',
    laps: 3,
    width: 260,
    sky: '#3a1c2e',
    ground: '#1a2a33',
    grass: '#1d3a2e',
    asphalt: '#2e2b33',
    edge: '#ffffff',
    kerbA: '#2e7fd6',
    kerbB: '#f5f0e6',
    fog: 'rgba(58,28,46,0.20)',
    // A fast coastal bowl: two long sweepers, a beach straight and one
    // late-braking hairpin by the pier.
    points: [
      [800, 820], [2000, 600], [3200, 820], [3520, 1500],
      [3000, 2120], [1800, 2320], [700, 2020], [480, 1400],
    ],
    landmarks: [
      { kind: 'pier', x: 3300, y: 1900, label: 'DERMAGA' },
      { kind: 'sea', x: 3800, y: 1200, label: 'TELUK' },
      { kind: 'palms', x: 1400, y: 2600, label: '' },
      { kind: 'palms', x: 2600, y: 480, label: '' },
    ],
    puddles: [
      { x: 3400, y: 1650, r: 80 },
    ],
    boosts: [
      { x: 1400, y: 700, angle: 0 }, { x: 2400, y: 2220, angle: Math.PI },
    ],
  },
];

// --- centreline sampling -------------------------------------------------

function catmullRom(p0, p1, p2, p3, t) {
  // Centripetal Catmull-Rom (Barry–Goldman): parametrised by the square
  // root of the chord length, so it never loops or cusps inside a segment
  // the way a uniform spline does on a tight hairpin.
  const d01 = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
  const d12 = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
  const d23 = Math.hypot(p3[0] - p2[0], p3[1] - p2[1]);
  const t0 = 0;
  const t1 = t0 + Math.pow(d01, 0.5);
  const t2 = t1 + Math.pow(d12, 0.5);
  const t3 = t2 + Math.pow(d23, 0.5);
  const tt = t1 + (t2 - t1) * t;
  const lerp = (a, b, ta, tb, x) => {
    const w = (x - ta) / (tb - ta || 1);
    return [a[0] + (b[0] - a[0]) * w, a[1] + (b[1] - a[1]) * w];
  };
  const a1 = lerp(p0, p1, t0, t1, tt);
  const a2 = lerp(p1, p2, t1, t2, tt);
  const a3 = lerp(p2, p3, t2, t3, tt);
  const b1 = lerp(a1, a2, t0, t2, tt);
  const b2 = lerp(a2, a3, t1, t3, tt);
  return lerp(b1, b2, t1, t2, tt);
}

/** Sample a closed loop into dense centreline points with tangent + curvature. */
export function buildTrack(def) {
  const pts = def.points;
  const n = pts.length;
  const raw = [];
  const SUB = 26;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    for (let s = 0; s < SUB; s++) {
      raw.push(catmullRom(p0, p1, p2, p3, s / SUB));
    }
  }
  // Resample to near-even spacing so curvature and lookahead are stable.
  const samples = [];
  let acc = 0;
  for (let i = 0; i < raw.length; i++) {
    const a = raw[i];
    const b = raw[(i + 1) % raw.length];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const d = Math.hypot(dx, dy);
    acc += d;
    samples.push({ x: a[0], y: a[1], dist: acc, angle: 0, curv: 0 });
  }
  const total = acc;
  const m = samples.length;
  for (let i = 0; i < m; i++) {
    const prev = samples[(i - 1 + m) % m];
    const next = samples[(i + 1) % m];
    const s = samples[i];
    s.angle = Math.atan2(next.y - prev.y, next.x - prev.x);
    // Turn angle at this sample, from the incoming chord to the outgoing one,
    // over ONE sample step: that is the true curvature 1/r of the road here.
    const stepLen = Math.hypot(next.x - s.x, next.y - s.y) || 1;
    let dAng = Math.atan2(next.y - s.y, next.x - s.x) - Math.atan2(s.y - prev.y, s.x - prev.x);
    while (dAng > Math.PI) dAng -= 2 * Math.PI;
    while (dAng < -Math.PI) dAng += 2 * Math.PI;
    s.curv = dAng / Math.max(stepLen, 1);
  }
  // Normalise dist so sample 0 sits at the start/finish line.
  const offset = samples[0].dist;
  for (const s of samples) s.dist -= offset;
  return {
    def,
    samples,
    count: m,
    length: total,
    // 12 checkpoints around the loop; a lap counts only after all are passed.
    checkpoints: Array.from({ length: 12 }, (_, k) => Math.floor((k * m) / 12)),
  };
}

/** Nearest centreline sample to (x, y), searching a window around `hint`. */
export function nearestSample(track, x, y, hint) {
  const s = track.samples;
  const m = track.count;
  let best = hint | 0;
  let bestD = Infinity;
  const W = 140;
  for (let k = -W; k <= W; k++) {
    const i = (((hint + k) % m) + m) % m;
    const dx = s[i].x - x;
    const dy = s[i].y - y;
    const d = dx * dx + dy * dy;
    if (d < bestD) { bestD = d; best = i; }
  }
  // If the window search landed far away (teleport / reset), scan everything.
  if (bestD > 900 * 900) {
    for (let i = 0; i < m; i++) {
      const dx = s[i].x - x;
      const dy = s[i].y - y;
      const d = dx * dx + dy * dy;
      if (d < bestD) { bestD = d; best = i; }
    }
  }
  const p = s[best];
  // Signed lateral offset: positive = left of the direction of travel.
  const dx = x - p.x;
  const dy = y - p.y;
  const lat = -Math.sin(p.angle) * dx + Math.cos(p.angle) * dy;
  return { index: best, lat, dist: Math.sqrt(bestD), along: p.dist };
}

/** Centreline point `ahead` metres in front of sample `index`. */
export function sampleAhead(track, index, aheadMetres) {
  const step = track.length / track.count; // metres per sample (world units)
  const steps = Math.round(aheadMetres / step);
  return track.samples[(((index + steps) % track.count) + track.count) % track.count];
}

/** Sharpest curvature within `ahead` metres of sample `index` (for braking). */
export function maxCurvatureAhead(track, index, aheadMetres) {
  const step = track.length / track.count;
  const steps = Math.max(1, Math.round(aheadMetres / step));
  let worst = 0;
  for (let k = 0; k <= steps; k++) {
    const c = Math.abs(track.samples[(index + k) % track.count].curv);
    if (c > worst) worst = c;
  }
  return worst;
}
