// AERIE MAIL — heads-up display and the lit cockpit panel.
// Top of the screen: digital ALT / SPD / HDG readouts, fuel and damage
// bars, score and the mission banner. Bottom: a cockpit ledge with an
// artificial horizon, airspeed and altimeter dials and a fuel gauge,
// all glowing amber like real back-lit instruments.
window.Aerie = window.Aerie || {};

Aerie.Hud = (function () {
  const C = Aerie.Config.colours;

  function pad3(n) {
    n = Math.round(n) % 1000;
    return ("000" + n).slice(-3);
  }

  function headingText(plane) {
    let hdg = Math.round(90 + plane.heading); // course axis reads as 090
    if (hdg < 0) hdg += 360;
    return pad3(hdg);
  }

  function drawTopBar(ctx, plane, run, w) {
    ctx.fillStyle = "rgba(12,26,34,0.72)";
    ctx.fillRect(0, 0, w, 64);
    ctx.fillStyle = "#eaf6fb";
    ctx.font = "bold 25px 'Courier New', monospace";
    ctx.textAlign = "left";
    const altM = Math.max(0, Math.round(plane.altitude));
    const spdKmh = Math.round(plane.speed * 3.6);
    ctx.fillText("ALT " + altM + " m", 22, 41);
    ctx.fillText("SPD " + spdKmh + " km/h", 252, 41);
    ctx.fillText("HDG " + headingText(plane) + "°", 512, 41);
    ctx.textAlign = "right";
    ctx.fillStyle = "#ffd76a";
    ctx.fillText("SCORE " + run.score, w - 22, 41);
    // Height above ground rides under the score: the number that decides
    // whether the next ridge is a scrape or a clearance.
    ctx.font = "bold 13px sans-serif";
    ctx.fillStyle = "#9fc3d6";
    ctx.fillText("AGL " + Math.max(0, Math.round(Aerie.Flight.heightAboveGround(plane))) + " m", w - 22, 60);
    ctx.textAlign = "left";

    // Fuel and damage stacked as two slim rows, labels on the left.
    const fx = 776, fw = 168;
    ctx.fillStyle = "#eaf6fb";
    ctx.font = "bold 13px sans-serif";
    ctx.fillText("FUEL " + Math.round(plane.fuel) + "%", 690, 27);
    ctx.fillStyle = "rgba(255,255,255,0.22)";
    ctx.fillRect(fx, 15, fw, 12);
    ctx.fillStyle = plane.fuel < 22 ? "#ff5340" : "#57c465";
    ctx.fillRect(fx, 15, fw * plane.fuel / 100, 12);
    ctx.fillStyle = "#eaf6fb";
    ctx.fillText("DMG " + Math.round(plane.damage) + "%", 690, 52);
    ctx.fillStyle = "rgba(255,255,255,0.22)";
    ctx.fillRect(fx, 40, fw, 12);
    ctx.fillStyle = plane.damage > 55 ? "#ff5340" : "#e8a33d";
    ctx.fillRect(fx, 40, fw * plane.damage / 100, 12);
  }

  function drawBanner(ctx, plane, run, w) {
    ctx.textAlign = "center";
    ctx.fillStyle = "rgba(12,26,34,0.66)";
    const title = Aerie.Missions.stageTitle(run);
    ctx.font = "bold 21px sans-serif";
    const tw = ctx.measureText(title).width + 44;
    ctx.fillRect((w - tw) / 2, 74, tw, 36);
    ctx.fillStyle = "#ffe9a8";
    ctx.fillText(title, w / 2, 99);
    if (run.messageTimer > 0 && run.message) {
      ctx.font = "bold 24px sans-serif";
      ctx.fillStyle = "#ffffff";
      ctx.strokeStyle = "rgba(10,20,28,0.85)";
      ctx.lineWidth = 5;
      ctx.strokeText(run.message, w / 2, 142);
      ctx.fillText(run.message, w / 2, 142);
    }
    if (plane.stalled && !plane.crashed) {
      ctx.font = "bold 30px sans-serif";
      ctx.fillStyle = "#ff5340";
      ctx.strokeText("STALL — nose down, add throttle!", w / 2, 182);
      ctx.fillText("STALL — nose down, add throttle!", w / 2, 182);
    }
    if (plane.fuel <= 0 && !plane.crashed && !plane.landed) {
      ctx.font = "bold 26px sans-serif";
      ctx.fillStyle = "#ffb62e";
      ctx.fillText("ENGINE DRY — glide!", w / 2, 182);
    }
    ctx.textAlign = "left";
  }

  // A round back-lit gauge: face, ticks, needle, hub and a label.
  function drawGauge(ctx, x, y, r, valueRatio, label, redlineAt) {
    ctx.fillStyle = "#14171c";
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = C.gaugeGlow;
    ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(x, y, r - 1.5, 0, Math.PI * 2); ctx.stroke();
    for (let i = 0; i <= 10; i++) {
      const a = Math.PI * 0.75 + i * Math.PI * 1.5 / 10;
      const inner = r - 9, outer = r - 3.5;
      ctx.strokeStyle = redlineAt !== null && i / 10 >= redlineAt ? "#ff5340" : "#f3e9c8";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(a) * inner, y + Math.sin(a) * inner);
      ctx.lineTo(x + Math.cos(a) * outer, y + Math.sin(a) * outer);
      ctx.stroke();
    }
    const na = Math.PI * 0.75 + Math.max(0, Math.min(1, valueRatio)) * Math.PI * 1.5;
    ctx.strokeStyle = "#ffb62e";
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(na) * (r - 12), y + Math.sin(na) * (r - 12));
    ctx.stroke();
    ctx.fillStyle = "#e8e3d3";
    ctx.beginPath(); ctx.arc(x, y, 4.6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#ffd76a";
    ctx.font = "bold 12.5px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(label, x, y + r - 9);
    ctx.textAlign = "left";
  }

  function drawHorizonGauge(ctx, x, y, r, plane) {
    ctx.save();
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.clip();
    ctx.fillStyle = "#14171c";
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
    ctx.translate(x, y);
    ctx.rotate(-plane.bank * 0.42);
    const pitchPx = plane.pitch * r * 0.7;
    ctx.fillStyle = "#3f83b8";
    ctx.fillRect(-r, -r + pitchPx, r * 2, r);
    ctx.fillStyle = "#8a6134";
    ctx.fillRect(-r, pitchPx, r * 2, r);
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-r, pitchPx); ctx.lineTo(r, pitchPx); ctx.stroke();
    ctx.restore();
    ctx.strokeStyle = "#ffd76a";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x - r * 0.55, y); ctx.lineTo(x - r * 0.18, y);
    ctx.lineTo(x, y + r * 0.16); ctx.lineTo(x + r * 0.18, y);
    ctx.lineTo(x + r * 0.55, y);
    ctx.stroke();
    ctx.strokeStyle = C.gaugeGlow;
    ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.arc(x, y, r - 1.5, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = "#ffd76a";
    ctx.font = "bold 12.5px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("HORIZON", x, y + r - 9);
    ctx.textAlign = "left";
  }

  // The cockpit ledge across the bottom with four lit instruments and the
  // throttle quadrant drawn at the right.
  function drawCockpit(ctx, plane, w, h) {
    const ledgeY = h - 128;
    ctx.fillStyle = C.panel;
    ctx.fillRect(0, ledgeY, w, 128);
    ctx.fillStyle = C.panelEdge;
    ctx.fillRect(0, ledgeY, w, 5);
    // Rivet dots along the ledge.
    ctx.fillStyle = "rgba(255,255,255,0.16)";
    for (let x = 18; x < w; x += 46) {
      ctx.beginPath(); ctx.arc(x, ledgeY + 14, 2.2, 0, Math.PI * 2); ctx.fill();
    }
    const cy = ledgeY + 64, r = 44;
    drawHorizonGauge(ctx, 92, cy, r, plane);
    drawGauge(ctx, 252, cy, r, plane.speed / Aerie.Config.maxSpeed, "AIRSPEED", 0.88);
    drawGauge(ctx, 412, cy, r, plane.altitude / 620, "ALTIMETER", null);
    drawGauge(ctx, 572, cy, r, plane.fuel / 100, "FUEL", null);
    drawGauge(ctx, 732, cy, r, plane.damage / 100, "AIRFRAME", 0.55);

    // Compass strip in the middle of the ledge.
    ctx.fillStyle = "#0d1116";
    ctx.fillRect(828, ledgeY + 26, 220, 40);
    ctx.strokeStyle = C.gaugeGlow;
    ctx.lineWidth = 1.6;
    ctx.strokeRect(828, ledgeY + 26, 220, 40);
    ctx.fillStyle = "#ffe9a8";
    ctx.font = "bold 19px 'Courier New', monospace";
    ctx.textAlign = "center";
    const dirs = ["N", "030", "060", "E", "120", "150", "S", "210", "240", "W", "300", "330"];
    const hdgDeg = (90 + plane.heading + 360) % 360;
    for (let i = -2; i <= 2; i++) {
      const idx = ((Math.round(hdgDeg / 30) + i) % 12 + 12) % 12;
      ctx.globalAlpha = 1 - Math.abs(i) * 0.26;
      ctx.fillText(dirs[idx], 938 + i * 44, ledgeY + 53);
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = "#ff5340";
    ctx.beginPath();
    ctx.moveTo(938, ledgeY + 22); ctx.lineTo(932, ledgeY + 13); ctx.lineTo(944, ledgeY + 13);
    ctx.closePath(); ctx.fill();
    ctx.textAlign = "left";

    // Throttle quadrant: a slot and a lever knob at the throttle setting.
    const tx = 1110, ty = ledgeY + 22;
    ctx.fillStyle = "#0d1116";
    ctx.fillRect(tx, ty, 26, 88);
    ctx.strokeStyle = C.gaugeGlow;
    ctx.strokeRect(tx, ty, 26, 88);
    const knobY = ty + 80 - plane.throttle * 72;
    ctx.fillStyle = "#c8452c";
    ctx.beginPath(); ctx.arc(tx + 13, knobY, 11, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#ffd76a";
    ctx.font = "bold 12.5px sans-serif";
    ctx.fillText("THROTTLE", tx - 14, ty + 104);
    // Warning lamps.
    const lamp = function (lx, on, colour, label) {
      ctx.fillStyle = on ? colour : "rgba(255,255,255,0.13)";
      ctx.beginPath(); ctx.arc(lx, ledgeY + 102, 8, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#cfe3ec";
      ctx.font = "bold 10.5px sans-serif";
      ctx.fillText(label, lx - 14, ledgeY + 122);
    };
    lamp(852, plane.stalled, "#ff5340", "STALL");
    lamp(912, plane.fuel < 22, "#ffb62e", "FUEL LO");
    lamp(972, plane.damage > 55, "#ff5340", "DMG HI");
    lamp(1032, plane.gearDown, "#54ff8a", "GEAR");
  }

  return { drawTopBar, drawBanner, drawCockpit, headingText };
})();
