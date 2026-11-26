// AERIE MAIL — the three sorties of one mail run, each with a different
// goal: thread the beacon rings, drop a parcel on the village green, then
// put the Kestrel down on the far runway inside the fuel you have left.
window.Aerie = window.Aerie || {};

Aerie.Missions = (function () {
  const CFG = Aerie.Config;

  const RING_COURSE = [
    { distance: 1150, x: -60, altitude: 250 },
    { distance: 1750, x: 90, altitude: 300 },
    { distance: 2450, x: -20, altitude: 330 },
    { distance: 3050, x: 130, altitude: 285 },
    { distance: 3650, x: -110, altitude: 315 },
    { distance: 4250, x: 30, altitude: 270 },
  ];

  const DROP_ZONE = { distance: 5450, x: -40, radius: 85, maxAltitude: 150 };

  function createRun() {
    return {
      stage: 0,               // 0 rings, 1 parcel drop, 2 landing, 3 done
      ringsPassed: 0,
      nextRing: 0,
      ringFlash: 0,
      parcelDropped: false,
      parcelHit: false,
      parcel: null,           // {x, altitude, distance, vy} while falling
      touchdown: null,        // filled in by judgeLanding
      score: 0,
      message: "",
      messageTimer: 0,
      finished: false,
      succeeded: false,
    };
  }

  function stageTitle(run) {
    return [
      "LEG 1 · BEACON RINGS — thread all 6 rings",
      "LEG 2 · PARCEL DROP — Space over the village green, below 150 m",
      "LEG 3 · VALLEY LANDING — gentle touchdown on the far runway",
      "RUN COMPLETE",
    ][run.stage];
  }

  function say(run, text, seconds) {
    run.message = text;
    run.messageTimer = seconds || 3;
  }

  // The ring the pilot should aim at now, or null when the leg is done.
  function currentTarget(run, plane) {
    if (run.stage === 0) {
      const ring = RING_COURSE[run.nextRing];
      return ring ? { x: ring.x, altitude: ring.altitude, distance: ring.distance, kind: "ring" } : null;
    }
    if (run.stage === 1) {
      return { x: DROP_ZONE.x, altitude: 110, distance: DROP_ZONE.distance, kind: "drop" };
    }
    if (run.stage === 2) {
      return { x: 0, altitude: 24, distance: 8150, kind: "runway" };
    }
    return null;
  }

  function update(run, plane, input, dt) {
    run.messageTimer = Math.max(0, run.messageTimer - dt);
    run.ringFlash = Math.max(0, run.ringFlash - dt);

    if (run.stage === 0) updateRings(run, plane);
    else if (run.stage === 1) updateDrop(run, plane, input, dt);
    else if (run.stage === 2) updateLanding(run, plane);

    if (plane.crashed && !run.finished) {
      run.finished = true;
      run.succeeded = false;
      Aerie.Audio.sadDescending();
    }
    if (plane.fuel <= 0 && plane.speed <= 17 && !run.finished && run.stage < 2) {
      say(run, "Out of fuel — glide for the landing bowl!", 4);
      run.stage = 2;
    }
  }

  function updateRings(run, plane) {
    const ring = RING_COURSE[run.nextRing];
    if (!ring) {
      run.stage = 1;
      say(run, "All rings threaded! On to the village drop.", 3.5);
      return;
    }
    if (plane.distance >= ring.distance) {
      const dx = plane.x - ring.x;
      const dy = plane.altitude - ring.altitude;
      const through = Math.sqrt(dx * dx + dy * dy) < 46;
      if (through) {
        run.ringsPassed++;
        run.score += CFG.scorePerRing;
        run.ringFlash = 0.7;
        Aerie.Audio.ringChime();
        say(run, "Ring " + run.ringsPassed + " of 6 — clean!", 2);
      } else if (Math.sqrt(dx * dx + dy * dy) < 78) {
        // Clipping the beacon post: points lost, airframe bent.
        Aerie.Flight.addDamage(plane, CFG.damageFromPostClip);
        Aerie.Audio.scrapeCrack();
        say(run, "Clipped the beacon! Airframe +12% damage.", 2.6);
      } else {
        say(run, "Missed a ring — no score for that one.", 2.4);
      }
      run.nextRing++;
      if (run.nextRing >= RING_COURSE.length) {
        run.stage = 1;
        say(run, "Ring leg done: " + run.ringsPassed + "/6. Village ahead.", 3.5);
      }
    }
  }

  function updateDrop(run, plane, input, dt) {
    if (!run.parcelDropped && input.takePress("Space")) {
      run.parcelDropped = true;
      run.parcel = {
        x: plane.x, altitude: plane.altitude, distance: plane.distance, vy: 0,
      };
      Aerie.Audio.dropThunk();
      say(run, "Parcel away!", 1.6);
    }
    if (run.parcel) {
      const p = run.parcel;
      p.vy -= 22 * dt;
      p.altitude += p.vy * dt;
      p.distance += plane.speed * 0.82 * dt;
      const ground = Aerie.Terrain.groundElevationAt(p.distance);
      if (p.altitude <= ground + 2) {
        const dx = p.x - DROP_ZONE.x;
        const dz = p.distance - DROP_ZONE.distance;
        run.parcelHit = Math.sqrt(dx * dx + dz * dz) < DROP_ZONE.radius;
        if (run.parcelHit) {
          run.score += CFG.scoreForDrop;
          Aerie.Flight.addFuel(plane, CFG.tankRefillAtVillage);
          say(run, "Parcel on the green! Villagers top up your tank +18.", 4);
          Aerie.Audio.successJingle();
        } else {
          say(run, "Parcel lost in the fields. No refill — mind the fuel.", 4);
        }
        run.parcel = null;
        run.stage = 2;
      }
    }
    // Flying far past the village with the parcel still aboard forfeits it.
    if (!run.parcelDropped && plane.distance > DROP_ZONE.distance + 700) {
      say(run, "You overflew the village — parcel leg forfeited.", 3.5);
      run.stage = 2;
    }
  }

  function updateLanding(run, plane) {
    const agl = Aerie.Flight.heightAboveGround(plane);
    const onStrip = plane.distance > 7760 && Math.abs(plane.x) < 30;
    if (onStrip && agl <= 0.5 && !run.finished) {
      const gentle = plane.verticalSpeed > -6.5 && plane.speed < 44;
      run.touchdown = {
        speed: Math.round(plane.speed * 3.6),
        sink: plane.verticalSpeed.toFixed(1),
        gentle: gentle,
      };
      if (gentle) {
        plane.landed = true;
        run.score += CFG.scoreForLanding;
        run.score += Math.round(plane.fuel * 22);       // leftover fuel bonus
        run.score += Math.round((100 - plane.damage) * 6); // airframe bonus
        run.finished = true;
        run.succeeded = true;
        Aerie.Audio.successJingle();
      } else {
        Aerie.Flight.addDamage(plane, CFG.damageFromHardLanding);
        plane.speed = Math.max(10, plane.speed * 0.55);
        plane.altitude = Aerie.Flight.groundAt(plane) + 9;
        say(run, "Hard arrival! Airframe groans — go around and retry.", 3.5);
        Aerie.Audio.scrapeCrack();
      }
    }
    if (plane.distance > 9050 && !run.finished) {
      say(run, "Past the runway end — the mail run is over.", 3);
      run.finished = true;
      run.succeeded = false;
    }
  }

  // Draws the current ring (or the drop marker) in the 3D view.
  function drawTarget(ctx, run, plane, project) {
    const target = currentTarget(run, plane);
    if (!target) return;
    const rel = target.distance - plane.distance;
    if (rel < 12 || rel > 1500) return;
    const p = project(target.x, target.altitude, rel);
    if (target.kind === "ring") {
      const r = 60 * p.scale;
      ctx.strokeStyle = Aerie.Config.colours.ring;
      ctx.lineWidth = Math.max(2.5, 7 * p.scale);
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = Aerie.Config.colours.ringGlow;
      ctx.lineWidth = Math.max(5, 16 * p.scale);
      ctx.beginPath();
      ctx.arc(p.x, p.y, r + 6 * p.scale, 0, Math.PI * 2);
      ctx.stroke();
      // Beacon posts down to the ground.
      const base = project(target.x, Aerie.Terrain.groundElevationAt(target.distance), rel);
      ctx.strokeStyle = "rgba(90,70,40,0.8)";
      ctx.lineWidth = Math.max(1.5, 4 * p.scale);
      ctx.beginPath();
      ctx.moveTo(p.x, p.y + r);
      ctx.lineTo(base.x, base.y);
      ctx.stroke();
    } else if (target.kind === "drop") {
      const ground = project(target.x, Aerie.Terrain.groundElevationAt(target.distance), rel);
      ctx.strokeStyle = Aerie.Config.colours.dropZone;
      ctx.lineWidth = Math.max(2.5, 6 * p.scale);
      ctx.beginPath();
      ctx.arc(ground.x, ground.y, DROP_ZONE.radius * p.scale, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = Aerie.Config.colours.dropZone;
      ctx.font = "bold " + Math.max(13, 30 * p.scale) + "px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("DROP HERE", ground.x, ground.y - DROP_ZONE.radius * p.scale - 8);
    }
    // Falling parcel, when away.
    if (run.parcel) {
      const relP = run.parcel.distance - plane.distance;
      if (relP > 4) {
        const pp = project(run.parcel.x, run.parcel.altitude, relP);
        ctx.fillStyle = "#8a5a2b";
        const s = Math.max(3, 13 * pp.scale);
        ctx.fillRect(pp.x - s / 2, pp.y - s / 2, s, s);
        ctx.strokeStyle = "rgba(255,255,255,0.85)";
        ctx.beginPath();
        ctx.arc(pp.x, pp.y - s, s * 0.7, Math.PI, Math.PI * 2);
        ctx.stroke();
      }
    }
  }

  return {
    createRun, stageTitle, currentTarget, update, drawTarget,
    ringCourse: RING_COURSE, dropZone: DROP_ZONE,
  };
})();
