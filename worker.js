const SIZE = 40;
const GAP = 4;
const CELL = SIZE + GAP;
const SIDE_THICK = 16;
const STROKE = "#000";
const SPAN = 5 * CELL;
// The 3x3 grid is 3 * CELL - GAP wide; center the canvas on it.
const ORIGIN = (3 * CELL - GAP - SPAN) / 2;

const ARROW_WIDTH = 4;
const ARROW_HEAD = 12;
// How far an arrow reaches past the center of its sticker.
const ARROW_REACH = 10;
// Gap left before the center when several arrows meet on one sticker.
const ARROW_GAP = 4;

const COLORS = [
  "#333", "#FFFFFF", "#FFD500", "#0045AD",
  "#009B48", "#B90000", "#FF5900", "#000000"
];

// Missing or invalid radii become 0.
function parseRadii(value) {
  return (value ?? "").split(",").map(v => {
    const n = Number(v);
    return Number.isFinite(n) && n > 0 ? n : 0;
  });
}

// "x" hides the sticker; missing or unknown codes fall back to color 0.
function sticker(code, radius = 0, x, y, width, height) {
  if (code === "x") return "";
  const fill = COLORS[code] ?? COLORS[0];
  return `<rect x="${x}" y="${y}" width="${width}" height="${height}" rx="${radius}" ry="${radius}" fill="${fill}" stroke="${STROKE}" stroke-width="2"/>`;
}

// "2-8" is one arrow, "1-3-5-1" a cycle, "2-8-2" a double-headed swap.
// Commas separate paths. Numbers are top sticker indexes; invalid steps are ignored.
function parseArrows(value) {
  const steps = new Set();
  for (const path of (value ?? "").split(",")) {
    const stops = path.split("-");
    for (let i = 1; i < stops.length; i++) {
      const from = stops[i - 1], to = stops[i];
      if (/^[0-8]$/.test(from) && /^[0-8]$/.test(to) && from !== to) steps.add(from + to);
    }
  }
  return steps;
}

function drawArrows(steps) {
  // A double-headed arrow is stored as two steps but drawn once.
  const drawn = [...steps].filter(([from, to]) => from < to || !steps.has(to + from));
  const inset = stop => drawn.filter(step => step.includes(stop)).length > 1 ? ARROW_GAP : -ARROW_REACH;

  let out = "";
  for (const [from, to] of drawn) {
    const both = steps.has(to + from);

    const x1 = (from % 3) * CELL + SIZE / 2, y1 = Math.floor(from / 3) * CELL + SIZE / 2;
    const x2 = (to % 3) * CELL + SIZE / 2, y2 = Math.floor(to / 3) * CELL + SIZE / 2;
    const length = Math.hypot(x2 - x1, y2 - y1);
    const angle = Math.atan2(y2 - y1, x2 - x1) * 180 / Math.PI;

    // Drawn along the x axis, then moved into place.
    const start = inset(from), end = length - inset(to);
    const half = ARROW_HEAD / 2;
    const lineStart = both ? start + ARROW_HEAD : start;
    let d = `M${end} 0l${-ARROW_HEAD} ${-half}v${ARROW_HEAD}z`;
    if (both) d += `M${start} 0l${ARROW_HEAD} ${-half}v${ARROW_HEAD}z`;
    d += `M${lineStart} ${-ARROW_WIDTH / 2}H${end - ARROW_HEAD}v${ARROW_WIDTH}H${lineStart}z`;
    out += `<path d="${d}" transform="translate(${x1} ${y1}) rotate(${angle})" fill="${STROKE}"/>`;
  }
  return out;
}

// 3D view: the cube spans -1.5..1.5 on each axis (x right, y up, z front),
// turned 45 degrees so front is on the left and right is on the right, seen from above.
const TILT = 34 * Math.PI / 180;
const CAMERA = 15;
const SCALE = 182;
const STICKER_INSET = 0.07;

function project([x, y, z]) {
  const across = (x - z) * Math.SQRT1_2;
  const depth = (x + z) * Math.SQRT1_2;
  const up = y * Math.cos(TILT) - depth * Math.sin(TILT);
  const toward = y * Math.sin(TILT) + depth * Math.cos(TILT);
  const scale = SCALE * CAMERA / (CAMERA - toward);
  return [500 + across * scale, 500 - up * scale];
}

function toPoints(points) {
  return points.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
}

// Each face maps a column and row (0-3, from its top-left corner) to a point on the cube.
const FACES = {
  top: (c, r) => [c - 1.5, 1.5, r - 1.5],
  front: (c, r) => [c - 1.5, 1.5 - r, 1.5],
  right: (c, r) => [1.5, 1.5 - r, 1.5 - c]
};

function quad(face, c, r, size) {
  return [[c, r], [c + size, r], [c + size, r + size], [c, r + size]].map(p => project(face(...p)));
}

// Axis (0 x, 1 y, 2 z), direction (1 turns like R, U or F), and the layers that turn.
// The arrow is drawn on the first layer.
const MOVES = {
  R: [0, 1, [1]], L: [0, -1, [-1]], M: [0, -1, [0]], r: [0, 1, [1, 0]], l: [0, -1, [-1, 0]], x: [0, 1, [0, 1, -1]],
  U: [1, 1, [1]], D: [1, -1, [-1]], E: [1, -1, [0]], u: [1, 1, [1, 0]], d: [1, -1, [-1, 0]], y: [1, 1, [0, 1, -1]],
  F: [2, 1, [1]], B: [2, -1, [-1]], S: [2, 1, [0]], f: [2, 1, [1, 0]], b: [2, -1, [-1, 0]], z: [2, 1, [0, 1, -1]]
};

// One move such as R, U', F2, r, Rw, M or x. Returns null if it is not a move.
function parseMove(value) {
  const match = /^(?:([RLUDFB])w|([RLUDFBrludfbMESxyz]))(2?)(['\u2019]?)$/.exec(value ?? "");
  if (!match) return null;
  const [axis, sign, layers] = MOVES[match[1]?.toLowerCase() ?? match[2]];
  return { axis, layers, direction: match[4] ? -sign : sign, turns: match[3] ? 2 : 1 };
}

// Solved colors with yellow on top, blue in front and red on the right: [negative side, positive side] of each axis.
const SOLVED = [["6", "5"], ["1", "2"], ["4", "3"]];
const NORMALS = { top: [0, 1, 0], front: [0, 0, 1], right: [1, 0, 0] };

// Color of a sticker after the move is done on a solved cube.
function movedColor(name, i, move) {
  let normal = NORMALS[name];
  const center = FACES[name](i % 3 + 0.5, Math.floor(i / 3) + 0.5);
  if (move && move.layers.includes(Math.max(-1, Math.min(1, center[move.axis])))) {
    // Turn the normal back to where the sticker came from.
    const a = (move.axis + 1) % 3, b = (move.axis + 2) % 3;
    for (let n = 0; n < move.turns; n++) {
      const back = [...normal];
      back[a] = -move.direction * normal[b];
      back[b] = move.direction * normal[a];
      normal = back;
    }
  }
  const axis = normal.findIndex(v => v !== 0);
  return SOLVED[axis][normal[axis] > 0 ? 1 : 0];
}

const MOVE_ARROW_WIDTH = 26;
const MOVE_ARROW_HEAD = 88;
// White outline that keeps the arrow apart from the grid lines.
const MOVE_ARROW_OUTLINE = 8;
// How far the arrow goes past the middle of each face it crosses.
const MOVE_ARROW_REACH = 32 * Math.PI / 180;
const MOVE_ARROW_STEPS = 80;

// An arrow bending over the edge between the two visible faces the move goes through.
// Half turns get two heads.
function drawMoveArrow({ axis, layers, direction, turns }) {
  const points = [];
  for (let i = 0; i <= MOVE_ARROW_STEPS; i++) {
    const angle = -MOVE_ARROW_REACH + (Math.PI / 2 + 2 * MOVE_ARROW_REACH) * i / MOVE_ARROW_STEPS;
    const u = Math.cos(angle), v = Math.sin(angle);
    // A rounded square, so the arrow stays close to the faces.
    const radius = 1.5 / Math.cbrt(Math.abs(u) ** 3 + Math.abs(v) ** 3);
    const point = [];
    point[axis] = layers[0];
    point[(axis + 2) % 3] = u * radius;
    point[(axis + 1) % 3] = v * radius;
    points.push(project(point));
  }
  if (direction < 0) points.reverse();

  let heads = "";
  for (let n = 0; n < turns; n++) {
    const [tipX, tipY] = points.at(-1);
    while (points.length > 2 && Math.hypot(tipX - points.at(-1)[0], tipY - points.at(-1)[1]) < MOVE_ARROW_HEAD) points.pop();
    const [baseX, baseY] = points.at(-1);
    const sideX = (tipY - baseY) / 2, sideY = (baseX - tipX) / 2;
    heads += `<polygon points="${toPoints([[tipX, tipY], [baseX + sideX, baseY + sideY], [baseX - sideX, baseY - sideY]])}"/>`;
  }
  const draw = (color, outline) => `<g fill="${color}" stroke="${color}" stroke-linecap="round" stroke-linejoin="round">`
    + `<polyline points="${toPoints(points)}" fill="none" stroke-width="${MOVE_ARROW_WIDTH + 2 * outline}"/>`
    + `<g stroke-width="${2 * outline}">${heads}</g></g>`;
  return draw("#fff", MOVE_ARROW_OUTLINE) + draw(STROKE, 0);
}

function draw3D(params) {
  const move = parseMove(params.get("move"));
  // Without any colors, show a solved cube after the move.
  const auto = !Object.keys(FACES).some(name => params.has(name));
  let body = "", stickers = "";
  for (const [name, face] of Object.entries(FACES)) {
    const codes = auto ? Array.from({ length: 9 }, (_, i) => movedColor(name, i, move)) : params.get(name) ?? "";
    body += `<polygon points="${toPoints(quad(face, 0, 0, 3))}"/>`;
    for (let i = 0; i < 9; i++) {
      if (codes[i] === "x") continue;
      const fill = COLORS[codes[i]] ?? COLORS[0];
      const points = quad(face, i % 3 + STICKER_INSET, Math.floor(i / 3) + STICKER_INSET, 1 - 2 * STICKER_INSET);
      stickers += `<polygon points="${toPoints(points)}" fill="${fill}"/>`;
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1000px" height="1000px" viewBox="0 0 1000 1000"><g fill="${STROKE}" stroke="${STROKE}" stroke-width="16" stroke-linejoin="round">${body}</g>${stickers}${move ? drawMoveArrow(move) : ""}</svg>`;
}

function svgResponse(svg) {
  return new Response(svg, {
    headers: {
      "Content-Type": "image/svg+xml",
      "Cache-Control": "public, max-age=86400"
    }
  });
}

export default {
  fetch(req) {
    const url = new URL(req.url);

    if (url.pathname !== "/") {
      return new Response("Not Found", { status: 404 });
    }
    if (req.method !== "GET" && req.method !== "HEAD") {
      return new Response("Method Not Allowed", { status: 405, headers: { "Allow": "GET, HEAD" } });
    }

    if (["front", "right", "move"].some(name => url.searchParams.has(name))) {
      return svgResponse(draw3D(url.searchParams));
    }

    const top = url.searchParams.get("top") ?? "";
    const side = url.searchParams.get("side") ?? "";
    const tr = parseRadii(url.searchParams.get("toprad"));
    const sr = parseRadii(url.searchParams.get("siderad"));

    let rects = "";

    for (let i = 0; i < 9; i++) {
      rects += sticker(top[i], tr[i], (i % 3) * CELL, Math.floor(i / 3) * CELL, SIZE, SIZE);
    }

    // side / siderad run counterclockwise from the bottom-left:
    // bottom 0-2 (left to right), right 3-5 (bottom to top),
    // top 6-8 (right to left), left 9-11 (top to bottom)
    const near = -SIDE_THICK - GAP;
    const far = 3 * CELL;
    for (let i = 0; i < 3; i++) {
      const forward = i * CELL;
      const backward = (2 - i) * CELL;
      rects += sticker(side[i], sr[i], forward, far, SIZE, SIDE_THICK);
      rects += sticker(side[3 + i], sr[3 + i], far, backward, SIDE_THICK, SIZE);
      rects += sticker(side[6 + i], sr[6 + i], backward, near, SIZE, SIDE_THICK);
      rects += sticker(side[9 + i], sr[9 + i], near, forward, SIDE_THICK, SIZE);
    }

    const arrows = drawArrows(parseArrows(url.searchParams.get("arrows")));

    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1000px" height="1000px" viewBox="${ORIGIN} ${ORIGIN} ${SPAN} ${SPAN}">${rects}${arrows}</svg>`;

    return svgResponse(svg);
  }
};
