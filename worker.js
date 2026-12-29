const SIZE = 40;
const GAP = 4;
const CELL = SIZE + GAP;
const SIDE_THICK = 16;
const STROKE = "#000";
const SPAN = 5 * CELL;
// The 3x3 grid is 3 * CELL - GAP wide; center the canvas on it.
const ORIGIN = (3 * CELL - GAP - SPAN) / 2;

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

    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1000px" height="1000px" viewBox="${ORIGIN} ${ORIGIN} ${SPAN} ${SPAN}">${rects}</svg>`;

    return new Response(svg, {
      headers: {
        "Content-Type": "image/svg+xml",
        "Cache-Control": "public, max-age=86400"
      }
    });
  }
};
