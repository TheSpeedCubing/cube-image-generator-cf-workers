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

export default {
  fetch(req) {
    const url = new URL(req.url);

    if (url.pathname !== "/") {
      return new Response("Not Found", { status: 404 });
    }
    if (req.method !== "GET" && req.method !== "HEAD") {
      return new Response("Method Not Allowed", { status: 405, headers: { "Allow": "GET, HEAD" } });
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

    return new Response(svg, {
      headers: {
        "Content-Type": "image/svg+xml",
        "Cache-Control": "public, max-age=86400"
      }
    });
  }
};
