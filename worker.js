export default {
  fetch(req) {
    const url = new URL(req.url);

    const SIZE = 40;
    const GAP = 4;
    const CELL = SIZE + GAP;
    const SIDE_THICK = 16;
    const STROKE = "#000";

    const COLORS = [
      "#333", "#FFFFFF", "#FFD500", "#0045AD",
      "#009B48", "#B90000", "#FF5900", "#000000"
    ];

    const top = url.searchParams.get("top") ?? "000000000";
    const side = url.searchParams.get("side") ?? "000000000000";
    const tr = (url.searchParams.get("toprad") ?? "0,0,0,0,0,0,0,0,0").split(",").map(Number);
    const sr = (url.searchParams.get("siderad") ?? "0,0,0,0,0,0,0,0,0,0,0,0").split(",").map(Number);

    let rects = "";

    for (let i = 0; i < 9; i++) {
      const x = i % 3, y = Math.floor(i / 3);
	  if(top[i] != 'x')
      rects += `<rect x="${x * CELL}" y="${y * CELL}" width="${SIZE}" height="${SIZE}" rx="${tr[i]}" ry="${tr[i]}" fill="${COLORS[top[i]]}" stroke="${STROKE}" stroke-width="2"/>`;
    }

    // side / siderad run counterclockwise from the bottom-left:
    // bottom 0-2 (left to right), right 3-5 (bottom to top),
    // top 6-8 (right to left), left 9-11 (top to bottom)
    for (let i = 0; i < 3; i++) {
      if(side[6 + i] != 'x')
	      rects += `<rect x="${(2 - i) * CELL}" y="${-SIDE_THICK - GAP}" width="${SIZE}" height="${SIDE_THICK}" rx="${sr[6 + i]}" ry="${sr[6 + i]}" fill="${COLORS[side[6 + i]]}" stroke="${STROKE}" stroke-width="2"/>`;
      
      if(side[i] != 'x')
	      rects += `<rect x="${i * CELL}" y="${3 * CELL}" width="${SIZE}" height="${SIDE_THICK}" rx="${sr[i]}" ry="${sr[i]}" fill="${COLORS[side[i]]}" stroke="${STROKE}" stroke-width="2"/>`;
      
      if(side[9 + i] != 'x')
		  rects += `<rect x="${-SIDE_THICK - GAP}" y="${i * CELL}" width="${SIDE_THICK}" height="${SIZE}" rx="${sr[9 + i]}" ry="${sr[9 + i]}" fill="${COLORS[side[9 + i]]}" stroke="${STROKE}" stroke-width="2"/>`;
      
      if(side[3 + i] != 'x')
		  rects += `<rect x="${3 * CELL}" y="${(2 - i) * CELL}" width="${SIDE_THICK}" height="${SIZE}" rx="${sr[3 + i]}" ry="${sr[3 + i]}" fill="${COLORS[side[3 + i]]}" stroke="${STROKE}" stroke-width="2"/>`;
    }

    const span = 5 * CELL;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1000px" height="1000px" viewBox="${-CELL} ${-CELL} ${span} ${span}">${rects}</svg>`;

    return new Response(svg, {
      headers: {
        "Content-Type": "image/svg+xml",
        "Cache-Control": "public, max-age=86400"
      }
    });
  }
};
