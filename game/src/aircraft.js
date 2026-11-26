// AERIE MAIL — the Kestrel K-7 drawn from the chase camera.
// Built entirely from canvas shapes: cream fuselage, red trim, a spinning
// prop disc, blinking nav lights. Bank and pitch move the airframe on
// screen so the pilot always sees what the controls are doing.
window.Aerie = window.Aerie || {};

Aerie.Aircraft = (function () {
  const C = Aerie.Config.colours;

  // Screen anchor for the plane: centre-low, rising a little with pitch.
  function anchorFor(plane, w, h) {
    return {
      x: w * 0.5 + plane.bank * -46,
      y: h * 0.62 + plane.pitch * 34,
      scale: 1,
    };
  }

  function drawPlane(ctx, plane, w, h, time) {
    const a = anchorFor(plane, w, h);
    ctx.save();
    ctx.translate(a.x, a.y);
    ctx.rotate(plane.bank * 0.42);
    const s = 1.55; // overall airframe scale in screen units

    // Soft shadow of the plane on the valley floor is drawn by main loop;
    // here: tail first (furthest from camera), then wings, then fuselage.

    // Horizontal tailplane.
    ctx.fillStyle = C.planeTrim;
    ctx.beginPath();
    ctx.moveTo(-52 * s, -34 * s);
    ctx.lineTo(52 * s, -34 * s);
    ctx.lineTo(40 * s, -22 * s);
    ctx.lineTo(-40 * s, -22 * s);
    ctx.closePath();
    ctx.fill();

    // Vertical fin with the mail-star roundel.
    ctx.beginPath();
    ctx.moveTo(0, -66 * s);
    ctx.lineTo(13 * s, -30 * s);
    ctx.lineTo(-13 * s, -30 * s);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#ffd76a";
    ctx.beginPath();
    ctx.arc(0, -44 * s, 6.4 * s, 0, Math.PI * 2);
    ctx.fill();

    // Main wing, slightly dihedral, red tips.
    ctx.fillStyle = C.planeBody;
    ctx.beginPath();
    ctx.moveTo(-128 * s, 6 * s);
    ctx.lineTo(-30 * s, -8 * s);
    ctx.lineTo(30 * s, -8 * s);
    ctx.lineTo(128 * s, 6 * s);
    ctx.lineTo(118 * s, 20 * s);
    ctx.lineTo(-118 * s, 20 * s);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = C.planeTrim;
    ctx.fillRect(-128 * s, 6 * s, 17 * s, 14 * s);
    ctx.fillRect(111 * s, 6 * s, 17 * s, 14 * s);
    ctx.strokeStyle = "rgba(60,50,35,0.35)";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-128 * s, 12 * s);
    ctx.lineTo(128 * s, 12 * s);
    ctx.stroke();

    // Fuselage seen from behind: rounded body tapering up to the fin.
    const bodyGrad = ctx.createLinearGradient(0, -58 * s, 0, 30 * s);
    bodyGrad.addColorStop(0, "#f4efe0");
    bodyGrad.addColorStop(1, "#cfc7ae");
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.moveTo(0, -60 * s);
    ctx.bezierCurveTo(20 * s, -52 * s, 24 * s, -18 * s, 21 * s, 12 * s);
    ctx.bezierCurveTo(19 * s, 30 * s, 10 * s, 38 * s, 0, 38 * s);
    ctx.bezierCurveTo(-10 * s, 38 * s, -19 * s, 30 * s, -21 * s, 12 * s);
    ctx.bezierCurveTo(-24 * s, -18 * s, -20 * s, -52 * s, 0, -60 * s);
    ctx.fill();

    // Canopy glass with a sky reflection streak.
    ctx.fillStyle = "#274b5e";
    ctx.beginPath();
    ctx.ellipse(0, -34 * s, 11.5 * s, 17 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(190,230,250,0.75)";
    ctx.beginPath();
    ctx.ellipse(-4 * s, -40 * s, 4 * s, 8 * s, -0.4, 0, Math.PI * 2);
    ctx.fill();

    // Propeller disc above the nose line (pusher view from behind shows the
    // arc over the fuselage) plus a motion blur ring.
    const blur = 0.16 + 0.1 * Math.sin(plane.propSpin * 22);
    ctx.strokeStyle = "rgba(40,40,40," + blur.toFixed(3) + ")";
    ctx.lineWidth = 5 * s;
    ctx.beginPath();
    ctx.arc(0, -58 * s, 17 * s, 0, Math.PI * 2);
    ctx.stroke();

    // Navigation lights: red left, green right, white tail strobe.
    const blink = Math.sin(time * 5.2) > 0.55;
    ctx.fillStyle = "#ff4444";
    ctx.beginPath(); ctx.arc(-126 * s, 13 * s, 4.6 * s, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#39e75f";
    ctx.beginPath(); ctx.arc(126 * s, 13 * s, 4.6 * s, 0, Math.PI * 2); ctx.fill();
    if (blink) {
      ctx.fillStyle = "#ffffff";
      ctx.beginPath(); ctx.arc(0, -68 * s, 4 * s, 0, Math.PI * 2); ctx.fill();
    }

    // Landing gear struts (always down on the Kestrel) with little wheels.
    ctx.strokeStyle = "#3c3f45";
    ctx.lineWidth = 3.4 * s;
    ctx.beginPath();
    ctx.moveTo(-13 * s, 30 * s); ctx.lineTo(-20 * s, 48 * s);
    ctx.moveTo(13 * s, 30 * s); ctx.lineTo(20 * s, 48 * s);
    ctx.stroke();
    ctx.fillStyle = "#22242a";
    ctx.beginPath(); ctx.arc(-21 * s, 51 * s, 6 * s, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(21 * s, 51 * s, 6 * s, 0, Math.PI * 2); ctx.fill();

    ctx.restore();

    // Exhaust shimmer when the throttle is high.
    if (plane.throttle > 0.72 && !plane.crashed) {
      ctx.fillStyle = "rgba(255,170,60,0.5)";
      ctx.beginPath();
      ctx.ellipse(a.x, a.y + 44, 7 + Math.random() * 5, 15 + Math.random() * 9, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  return { drawPlane, anchorFor };
})();
