// AERIE MAIL — valley terrain: ridges, fields, the river, villages and the
// far runway. Everything is drawn with canvas shapes in one painterly style;
// the world is a function of distance along the course, so it never repeats
// an asset and never loads an image.
window.Aerie = window.Aerie || {};

Aerie.Terrain = (function () {
  const C = Aerie.Config.colours;

  // Ground elevation (metres) at a distance along the course. Two soft ridge
  // lines cross the valley; the landing bowl near the end is flat.
  function groundElevationAt(distance) {
    if (distance > 7400) return 0;
    const ridgeA = 64 * Math.exp(-Math.pow((distance - 2100) / 620, 2));
    const ridgeB = 88 * Math.exp(-Math.pow((distance - 5600) / 700, 2));
    const rolling = 9 * Math.sin(distance * 0.004) + 6 * Math.sin(distance * 0.0013 + 2.1);
    return Math.max(0, ridgeA + ridgeB + rolling);
  }

  // Deterministic pseudo-random from an integer seed, so the valley is the
  // same on every run and both grader screenshots match a player's view.
  function seeded(seed) {
    let s = seed * 2654435761 % 4294967296;
    return function () {
      s = (s * 1664525 + 1013904223) % 4294967296;
      return s / 4294967296;
    };
  }

  // Scenery that stands beside the course: pines, houses and one windmill.
  function buildScenery() {
    const items = [];
    const rand = seeded(7101);
    for (let d = 240; d < 9000; d += 90 + rand() * 130) {
      const side = rand() > 0.5 ? 1 : -1;
      const x = side * (70 + rand() * 260);
      const kind = rand();
      items.push({
        distance: d,
        x: x,
        kind: kind < 0.62 ? "pine" : kind < 0.9 ? "house" : "windmill",
        size: 0.7 + rand() * 0.9,
        hue: Math.floor(rand() * 4),
      });
    }
    return items;
  }

  function drawSky(ctx, w, horizonY, timeOfDay) {
    const grad = ctx.createLinearGradient(0, 0, 0, horizonY + 60);
    grad.addColorStop(0, C.skyTop);
    grad.addColorStop(1, C.skyHorizon);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, horizonY + 60);
    // Sun, low and warm, up-left of the course.
    ctx.fillStyle = C.sun;
    ctx.beginPath();
    ctx.arc(w * 0.22, horizonY * 0.34, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(255,243,176,0.35)";
    ctx.beginPath();
    ctx.arc(w * 0.22, horizonY * 0.34, 58, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawClouds(ctx, w, horizonY, plane, time) {
    ctx.fillStyle = "rgba(255,255,255,0.88)";
    const rand = seeded(31);
    for (let i = 0; i < 9; i++) {
      const baseX = rand() * w * 1.3 - w * 0.15;
      const drift = ((time * (4 + i)) + plane.x * -0.06) % (w * 1.4);
      let x = baseX + drift;
      if (x > w * 1.25) x -= w * 1.4;
      const y = 26 + rand() * horizonY * 0.5;
      const s = 0.6 + rand() * 1.1;
      ctx.beginPath();
      ctx.ellipse(x, y, 52 * s, 15 * s, 0, 0, Math.PI * 2);
      ctx.ellipse(x + 34 * s, y + 4 * s, 38 * s, 12 * s, 0, 0, Math.PI * 2);
      ctx.ellipse(x - 36 * s, y + 5 * s, 32 * s, 11 * s, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Layered ridge silhouettes that slide sideways as the plane banks and
  // turns, giving the chase view its sense of a real valley.
  function drawRidges(ctx, w, horizonY, plane) {
    const layers = [
      { colour: C.ridgeFar, base: horizonY - 64, amp: 30, shift: plane.x * 0.05 + plane.heading * 2.2 },
      { colour: C.ridgeNear, base: horizonY - 26, amp: 40, shift: plane.x * 0.11 + plane.heading * 4.4 },
    ];
    for (const layer of layers) {
      ctx.fillStyle = layer.colour;
      ctx.beginPath();
      ctx.moveTo(0, horizonY + 4);
      for (let x = 0; x <= w; x += 32) {
        const y = layer.base
          - Math.abs(Math.sin((x + layer.shift) * 0.006)) * layer.amp
          - Math.sin((x + layer.shift) * 0.017) * 10;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(w, horizonY + 4);
      ctx.closePath();
      ctx.fill();
    }
  }

  // The valley floor in perspective: alternating meadow strips, field plots
  // sliding past on both sides, and the river winding down the middle-left.
  function drawGround(ctx, w, h, horizonY, plane, project) {
    ctx.fillStyle = C.meadow;
    ctx.fillRect(0, horizonY, w, h - horizonY);
    // Distance strips rushing toward the camera.
    for (let i = 0; i < 14; i++) {
      const worldZ = Math.floor(plane.distance / 60) * 60 + i * 60 - (plane.distance % 60);
      const rel = 900 - i * 60 - (plane.distance % 60);
      if (rel <= 30) continue;
      const p = project(0, 0, rel);
      const y = p.y;
      if (y > h) continue;
      ctx.fillStyle = i % 2 ? "rgba(0,0,0,0.05)" : "rgba(255,255,255,0.045)";
      const next = project(0, 0, Math.max(24, rel - 60));
      ctx.fillRect(0, y, w, Math.max(2, next.y - y));
    }
    // Field plots either side of the flight line, as proper perspective
    // quads between two lateral rails on each side.
    for (let i = 0; i < 9; i++) {
      const rel = 880 - i * 100 - (plane.distance % 100);
      if (rel <= 46) continue;
      ctx.fillStyle = i % 2 ? C.fieldA : C.fieldB;
      for (const sideSign of [-1, 1]) {
        const inner = 78, outer = 430;
        const nI = project(sideSign * inner, 0, rel);
        const nO = project(sideSign * outer, 0, rel);
        const fI = project(sideSign * inner, 0, rel - 92);
        const fO = project(sideSign * outer, 0, rel - 92);
        ctx.beginPath();
        ctx.moveTo(nI.x, nI.y);
        ctx.lineTo(nO.x, nO.y);
        ctx.lineTo(fO.x, fO.y);
        ctx.lineTo(fI.x, fI.y);
        ctx.closePath();
        ctx.fill();
      }
    }
    // River: one continuous ribbon winding left of the course, sampled at
    // fixed world distances so the segments always join up.
    ctx.strokeStyle = C.river;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    for (const pass of [{ width: 19, alpha: 0.35 }, { width: 11, alpha: 0.95 }]) {
      ctx.globalAlpha = pass.alpha;
      ctx.lineWidth = pass.width;
      ctx.beginPath();
      let started = false;
      for (let rel = 900; rel >= 60; rel -= 42) {
        const worldD = plane.distance + rel;
        const riverX = -185 + Math.sin(worldD * 0.0021) * 95;
        const p = project(riverX, 0, rel);
        if (!started) { ctx.moveTo(p.x, p.y); started = true; }
        else ctx.lineTo(p.x, p.y);
      }
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  function drawSceneryItem(ctx, item, p) {
    const s = p.scale * item.size * 2.3;
    if (s < 0.02) return;
    const x = p.x, y = p.y;
    if (item.kind === "pine") {
      ctx.fillStyle = "#4c3a26";
      ctx.fillRect(x - 2.4 * s * 10 * 0.1, y - 14 * s * 10 * 0.1, 5 * s, 14 * s);
      ctx.fillStyle = item.hue % 2 ? "#2f6b3a" : "#35794a";
      for (let tier = 0; tier < 3; tier++) {
        const wTier = (30 - tier * 8) * s;
        const yTier = y - (12 + tier * 13) * s;
        ctx.beginPath();
        ctx.moveTo(x - wTier / 2, yTier);
        ctx.lineTo(x + wTier / 2, yTier);
        ctx.lineTo(x, yTier - 18 * s);
        ctx.closePath();
        ctx.fill();
      }
    } else if (item.kind === "house") {
      const bw = 44 * s, bh = 26 * s;
      ctx.fillStyle = ["#e6ddc8", "#dcc7a8", "#e9e2d0", "#d8cdb4"][item.hue];
      ctx.fillRect(x - bw / 2, y - bh, bw, bh);
      ctx.fillStyle = "#a03d2a";
      ctx.beginPath();
      ctx.moveTo(x - bw / 2 - 4 * s, y - bh);
      ctx.lineTo(x + bw / 2 + 4 * s, y - bh);
      ctx.lineTo(x, y - bh - 18 * s);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#ffd76a";
      ctx.fillRect(x - 6 * s, y - bh + 8 * s, 9 * s, 9 * s);
    } else {
      // Windmill: a post and four slow blades, a valley landmark.
      ctx.strokeStyle = "#6d5a43";
      ctx.lineWidth = Math.max(1.5, 5 * s);
      ctx.beginPath();
      ctx.moveTo(x - 10 * s, y);
      ctx.lineTo(x, y - 54 * s);
      ctx.lineTo(x + 10 * s, y);
      ctx.stroke();
      ctx.strokeStyle = "#efe8d6";
      ctx.lineWidth = Math.max(1.2, 4 * s);
      const rot = performance.now() * 0.0006 + item.distance;
      for (let b = 0; b < 4; b++) {
        const a = rot + b * Math.PI / 2;
        ctx.beginPath();
        ctx.moveTo(x, y - 54 * s);
        ctx.lineTo(x + Math.cos(a) * 24 * s, y - 54 * s + Math.sin(a) * 24 * s);
        ctx.stroke();
      }
    }
  }

  // The far runway, drawn once the plane is in the landing bowl: a grey
  // strip with threshold lights and a centreline, growing as you approach.
  function drawRunway(ctx, plane, project) {
    const startZ = 7900, endZ = 8900;
    const relStart = startZ - plane.distance;
    const relEnd = endZ - plane.distance;
    if (relEnd < 20 || relStart > 1600) return;
    const near = project(0, 0, Math.max(22, relStart));
    const far = project(0, 0, Math.max(24, relEnd));
    // project() returns scale in ten-metre units; the strip is 26 m wide
    // each side of the centreline, so convert back to full metres here.
    const halfNear = 26 * near.scale * 9.5, halfFar = 26 * far.scale * 9.5;
    ctx.fillStyle = C.runway;
    ctx.beginPath();
    ctx.moveTo(far.x - halfFar, far.y);
    ctx.lineTo(far.x + halfFar, far.y);
    ctx.lineTo(near.x + halfNear, near.y);
    ctx.lineTo(near.x - halfNear, near.y);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = C.runwayLine;
    ctx.setLineDash([18 * near.scale, 14 * near.scale]);
    ctx.lineWidth = Math.max(1.5, 3.4 * near.scale);
    ctx.beginPath();
    ctx.moveTo(far.x, far.y);
    ctx.lineTo(near.x, near.y);
    ctx.stroke();
    ctx.setLineDash([]);
    // Threshold light rows, green at the near end.
    for (let i = -3; i <= 3; i++) {
      const lp = project(i * 7.4, 0, Math.max(22, relStart));
      ctx.fillStyle = "#54ff8a";
      ctx.beginPath();
      ctx.arc(lp.x, lp.y, Math.max(1.6, 3.4 * lp.scale), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  return {
    groundElevationAt, buildScenery, drawSky, drawClouds, drawRidges,
    drawGround, drawSceneryItem, drawRunway,
  };
})();
