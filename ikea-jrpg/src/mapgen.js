// ── MAP GENERATION ──────────────────────────────────────────────────────────

const MAP_W = 30;
const MAP_H = 24;
const CELL = 16; // pixels per tile on mini-map
const VIEW_R = 6; // viewport radius in tiles

function createMap(floorIdx, isLastFloor) {
  const map = Array.from({ length: MAP_H }, () => new Array(MAP_W).fill(TILE.WALL));
  const revealed = Array.from({ length: MAP_H }, () => new Array(MAP_W).fill(false));
  const rooms = [];

  // Generate rooms via BSP-lite
  const attempts = 60;
  for (let i = 0; i < attempts; i++) {
    const w = 4 + Math.floor(Math.random() * 6);
    const h = 3 + Math.floor(Math.random() * 5);
    const x = 1 + Math.floor(Math.random() * (MAP_W - w - 2));
    const y = 1 + Math.floor(Math.random() * (MAP_H - h - 2));
    if (!overlapsAny(rooms, x, y, w, h)) {
      rooms.push({ x, y, w, h, cx: x + Math.floor(w / 2), cy: y + Math.floor(h / 2) });
      for (let ry = y; ry < y + h; ry++) {
        for (let rx = x; rx < x + w; rx++) {
          map[ry][rx] = TILE.FLOOR;
        }
      }
    }
  }

  if (rooms.length < 4) return createMap(floorIdx, isLastFloor); // retry

  // Connect rooms with corridors
  const shuffled = [...rooms].sort(() => Math.random() - 0.5);
  for (let i = 0; i < shuffled.length - 1; i++) {
    carveL(map, shuffled[i].cx, shuffled[i].cy, shuffled[i + 1].cx, shuffled[i + 1].cy);
  }

  // Place features
  const shuffledRooms = [...rooms].sort(() => Math.random() - 0.5);
  const startRoom = shuffledRooms[0];
  const stairsRoom = shuffledRooms[shuffledRooms.length - 1];

  const px = startRoom.cx;
  const py = startRoom.cy;

  if (isLastFloor) {
    map[stairsRoom.cy][stairsRoom.cx] = TILE.WIFE;
  } else {
    map[stairsRoom.cy][stairsRoom.cx] = TILE.STAIRS_DOWN;
  }

  // Shops
  for (let i = 1; i < shuffledRooms.length - 1; i += 4) {
    const r = shuffledRooms[i];
    map[r.cy][r.cx] = TILE.SHOP;
  }

  // Chests
  const chestRooms = shuffledRooms.slice(1, -1).filter((_, idx) => idx % 3 === 1);
  chestRooms.forEach(r => {
    if (map[r.cy][r.cx] === TILE.FLOOR) map[r.cy][r.cx] = TILE.CHEST;
  });

  // Traps
  const trapCount = 3 + floorIdx * 2;
  for (let t = 0; t < trapCount; t++) {
    const r = shuffledRooms[Math.floor(Math.random() * shuffledRooms.length)];
    const tx = r.x + 1 + Math.floor(Math.random() * (r.w - 2));
    const ty = r.y + 1 + Math.floor(Math.random() * (r.h - 2));
    if (map[ty][tx] === TILE.FLOOR) map[ty][tx] = TILE.TRAP;
  }

  // Events
  const eventCount = 2 + Math.floor(Math.random() * 3);
  for (let e = 0; e < eventCount; e++) {
    const r = shuffledRooms[Math.floor(Math.random() * shuffledRooms.length)];
    if (map[r.cy][r.cx] === TILE.FLOOR) map[r.cy][r.cx] = TILE.EVENT;
  }

  // Enemy spawn positions (pre-computed list)
  const enemyTiles = [];
  for (let i = 1; i < shuffledRooms.length - 1; i++) {
    const r = shuffledRooms[i];
    if (map[r.cy][r.cx] === TILE.FLOOR && i % 2 === 0) {
      enemyTiles.push({ x: r.cx, y: r.cy });
    }
  }

  return { map, revealed, rooms, startX: px, startY: py, enemyTiles, w: MAP_W, h: MAP_H };
}

function overlapsAny(rooms, x, y, w, h) {
  return rooms.some(r =>
    x < r.x + r.w + 1 && x + w + 1 > r.x &&
    y < r.y + r.h + 1 && y + h + 1 > r.y
  );
}

function carveL(map, x1, y1, x2, y2) {
  let cx = x1, cy = y1;
  while (cx !== x2) {
    if (cy > 0 && cy < MAP_H && cx > 0 && cx < MAP_W) map[cy][cx] = TILE.FLOOR;
    cx += cx < x2 ? 1 : -1;
  }
  while (cy !== y2) {
    if (cy > 0 && cy < MAP_H && cx > 0 && cx < MAP_W) map[cy][cx] = TILE.FLOOR;
    cy += cy < y2 ? 1 : -1;
  }
  if (cy > 0 && cy < MAP_H && cx > 0 && cx < MAP_W) map[cy][cx] = TILE.FLOOR;
}

// ── RENDERER ─────────────────────────────────────────────────────────────────

const TILE_COLORS = {
  [TILE.WALL]:        { bg: "#111133", border: "#222255" },
  [TILE.FLOOR]:       { bg: "#1a1a2e", border: "#222244" },
  [TILE.DOOR]:        { bg: "#442200", border: "#884400" },
  [TILE.STAIRS_DOWN]: { bg: "#003322", border: "#006644" },
  [TILE.STAIRS_UP]:   { bg: "#332200", border: "#664400" },
  [TILE.SHOP]:        { bg: "#002233", border: "#ffcc00" },
  [TILE.CHEST]:       { bg: "#332200", border: "#ffaa00" },
  [TILE.TRAP]:        { bg: "#220000", border: "#440000" },
  [TILE.WIFE]:        { bg: "#002244", border: "#4488ff" },
  [TILE.EVENT]:       { bg: "#221133", border: "#8844ff" },
};

const TILE_ICONS = {
  [TILE.STAIRS_DOWN]: "▼",
  [TILE.SHOP]:        "S",
  [TILE.CHEST]:       "C",
  [TILE.WIFE]:        "★",
  [TILE.EVENT]:       "?",
};

function renderMiniMap(canvas, mapData, px, py) {
  const { map, revealed, w, h } = mapData;
  const vr = VIEW_R;
  const size = (vr * 2 + 1) * CELL;
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, size, size);

  for (let dy = -vr; dy <= vr; dy++) {
    for (let dx = -vr; dx <= vr; dx++) {
      const mx = px + dx;
      const my = py + dy;
      const sx = (dx + vr) * CELL;
      const sy = (dy + vr) * CELL;

      if (mx < 0 || mx >= w || my < 0 || my >= h) continue;
      if (!revealed[my][mx]) {
        ctx.fillStyle = "#050510";
        ctx.fillRect(sx, sy, CELL, CELL);
        continue;
      }

      const t = map[my][mx];
      const col = TILE_COLORS[t] || TILE_COLORS[TILE.FLOOR];
      ctx.fillStyle = col.bg;
      ctx.fillRect(sx, sy, CELL, CELL);
      ctx.strokeStyle = col.border;
      ctx.lineWidth = 0.5;
      ctx.strokeRect(sx + 0.5, sy + 0.5, CELL - 1, CELL - 1);

      if (TILE_ICONS[t]) {
        ctx.fillStyle = col.border;
        ctx.font = `${CELL - 4}px monospace`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(TILE_ICONS[t], sx + CELL / 2, sy + CELL / 2);
      }
    }
  }

  // Draw player
  const psx = vr * CELL;
  const psy = vr * CELL;
  ctx.fillStyle = "#ffcc00";
  ctx.beginPath();
  ctx.arc(psx + CELL / 2, psy + CELL / 2, CELL / 2 - 1, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#000";
  ctx.font = `${CELL - 4}px sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("@", psx + CELL / 2, psy + CELL / 2);
}

function renderFullMap(canvas, mapData, px, py) {
  const { map, revealed, w, h } = mapData;
  const cs = 10;
  canvas.width = w * cs;
  canvas.height = h * cs;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, w * cs, h * cs);

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (!revealed[y][x]) continue;
      const t = map[y][x];
      const col = TILE_COLORS[t] || TILE_COLORS[TILE.FLOOR];
      ctx.fillStyle = col.bg;
      ctx.fillRect(x * cs, y * cs, cs, cs);
      if (TILE_ICONS[t]) {
        ctx.fillStyle = col.border;
        ctx.font = `${cs - 2}px monospace`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(TILE_ICONS[t], x * cs + cs / 2, y * cs + cs / 2);
      }
    }
  }

  // Player position
  ctx.fillStyle = "#ffcc00";
  ctx.fillRect(px * cs + 1, py * cs + 1, cs - 2, cs - 2);
}

function revealAround(mapData, px, py, radius) {
  const { revealed, w, h } = mapData;
  for (let dy = -radius; dy <= radius; dy++) {
    for (let dx = -radius; dx <= radius; dx++) {
      const mx = px + dx;
      const my = py + dy;
      if (mx >= 0 && mx < w && my >= 0 && my < h) {
        revealed[my][mx] = true;
      }
    }
  }
}
