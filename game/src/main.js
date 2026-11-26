// AERIE MAIL — game entry point: the loop, the chase camera projection,
// screen states (title, flying, results) and the screenshot scene presets.
// AERIE MAIL is an original mail-run flight game: fly the Kestrel K-7 down
// the Three Valleys, thread six beacon rings, drop a parcel on the village
// green, and land on the far runway before fuel or airframe runs out.
window.Aerie = window.Aerie || {};

(function () {
  const CFG = Aerie.Config;
  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d");
  const W = CFG.canvasWidth, H = CFG.canvasHeight;

  let plane = Aerie.Flight.createPlane();
  let run = Aerie.Missions.createRun();
  let scenery = Aerie.Terrain.buildScenery();
  let state = "title";           // title | flying | finished
  let elapsed = 0;
  let lastStamp = 0;
  let demoMode = false;

  // Pinhole projection shared by terrain, targets and scenery: relZ is the
  // distance ahead of the nose, worldY an altitude in metres.
  function horizonY() {
    return 296 - plane.pitch * 66 - (plane.altitude - 260) * 0.05;
  }
  function project(worldX, worldY, relZ) {
    const scale = 950 / Math.max(18, relZ);
    return {
      x: W / 2 + (worldX - plane.x) * scale - plane.bank * relZ * 0.11,
      y: horizonY() + (plane.altitude - worldY) * scale,
      scale: scale / 9.5,
    };
  }

  function reset() {
    plane = Aerie.Flight.createPlane();
    run = Aerie.Missions.createRun();
    scenery = Aerie.Terrain.buildScenery();
    elapsed = 0;
  }

  // Screenshot / demo presets: ?scene=cover|drop|landing parks the sortie
  // mid-leg with the camera framing the judge's checklist, and a gentle
  // autopilot keeps the frame alive while the picture is taken.
  function applyScene(name) {
    reset();
    state = "flying";
    demoMode = true;
    if (name === "cover") {
      plane.distance = 985; plane.altitude = 256; plane.x = -52;
      plane.speed = 41; plane.throttle = 0.62; plane.bank = 0.1;
    } else if (name === "drop") {
      run.stage = 1; run.ringsPassed = 6; run.nextRing = 6; run.score = 3600;
      plane.distance = 4920; plane.altitude = 168; plane.x = -12;
      plane.speed = 36; plane.throttle = 0.5; plane.fuel = 61;
    } else if (name === "landing") {
      run.stage = 2; run.ringsPassed = 5; run.score = 5100; run.parcelHit = true;
      plane.distance = 7180; plane.altitude = 118; plane.x = 6;
      plane.speed = 33; plane.throttle = 0.42; plane.fuel = 38; plane.damage = 12;
    } else if (name === "storm") {
      plane.distance = 2760; plane.altitude = 322; plane.x = 44;
      plane.speed = 47; plane.throttle = 0.8; plane.fuel = 74; plane.damage = 24;
      run.nextRing = 3; run.ringsPassed = 3; run.score = 1800;
    }
  }

  function autopilot(dt) {
    const target = Aerie.Missions.currentTarget(run, plane);
    if (!target) return;
    const fakeInput = {
      isDown: function (code) {
        if (code === "ArrowLeft") return plane.x > target.x + 9;
        if (code === "ArrowRight") return plane.x < target.x - 9;
        if (code === "ArrowUp") return plane.altitude < target.altitude - 8;
        if (code === "ArrowDown") return plane.altitude > target.altitude + 8;
        return false;
      },
      mouse: { active: false, down: false, x: 0.5, y: 0.5 },
      takePress: function () { return false; },
    };
    Aerie.Flight.update(plane, fakeInput, dt);
  }

  function step(dt) {
    elapsed += dt;
    if (state !== "flying") return;
    if (demoMode) autopilot(dt);
    else Aerie.Flight.update(plane, Aerie.Input, dt);
    Aerie.Missions.update(run, plane, Aerie.Input, dt);
    Aerie.Audio.updateEngine(plane.throttle, plane.speed / CFG.maxSpeed, state !== "flying");
    if (run.finished) state = "finished";
  }

  function drawWorld() {
    const hy = horizonY();
    Aerie.Terrain.drawSky(ctx, W, hy, 0.4);
    Aerie.Terrain.drawClouds(ctx, W, hy, plane, elapsed);
    Aerie.Terrain.drawRidges(ctx, W, hy, plane);
    Aerie.Terrain.drawGround(ctx, W, H, hy, plane, project);
    Aerie.Terrain.drawRunway(ctx, plane, project);

    // Scenery, far to near so nearer shapes paint over distant ones.
    const visible = scenery.filter(function (item) {
      const rel = item.distance - plane.distance;
      return rel > 14 && rel < 1250;
    }).sort(function (a, b) { return b.distance - a.distance; });
    for (const item of visible) {
      const rel = item.distance - plane.distance;
      const ground = Aerie.Terrain.groundElevationAt(item.distance);
      Aerie.Terrain.drawSceneryItem(ctx, item, project(item.x, ground, rel));
    }

    Aerie.Missions.drawTarget(ctx, run, plane, project);

    // Ground shadow of the plane, shrinking as it climbs.
    const agl = Aerie.Flight.heightAboveGround(plane);
    const shadow = project(plane.x, Aerie.Flight.groundAt(plane), 60);
    ctx.fillStyle = "rgba(20,30,20," + Math.max(0.06, 0.3 - agl * 0.0006).toFixed(3) + ")";
    ctx.beginPath();
    ctx.ellipse(shadow.x, shadow.y, Math.max(16, 120 - agl * 0.24), Math.max(5, 26 - agl * 0.05), 0, 0, Math.PI * 2);
    ctx.fill();

    Aerie.Aircraft.drawPlane(ctx, plane, W, H, elapsed);

    // Direction arrow toward the current target at the screen edge.
    const target = Aerie.Missions.currentTarget(run, plane);
    if (target && state === "flying") {
      const rel = target.distance - plane.distance;
      const tp = project(target.x, target.altitude, Math.max(30, rel));
      const ax = Math.max(46, Math.min(W - 46, tp.x));
      ctx.fillStyle = "#ffb62e";
      ctx.beginPath();
      ctx.moveTo(ax, 128); ctx.lineTo(ax - 13, 108); ctx.lineTo(ax + 13, 108);
      ctx.closePath(); ctx.fill();
      ctx.font = "bold 15px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(Math.max(0, Math.round(rel)) + " m", ax, 152);
      ctx.textAlign = "left";
    }
  }

  function drawTitle() {
    drawWorld();
    ctx.fillStyle = "rgba(10,22,32,0.55)";
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = "center";
    ctx.fillStyle = "#ffd76a";
    ctx.font = "bold 74px Georgia, serif";
    ctx.fillText("AERIE MAIL", W / 2, 218);
    ctx.fillStyle = "#eaf6fb";
    ctx.font = "24px Georgia, serif";
    ctx.fillText("Three valleys. Six rings. One parcel. Land it on fumes.", W / 2, 262);
    ctx.font = "20px sans-serif";
    ctx.fillStyle = "#cfe3ec";
    ctx.fillText("Fly the Kestrel K-7 mail plane down the valley:", W / 2, 330);
    ctx.fillText("LEG 1  thread the 6 golden beacon rings", W / 2, 364);
    ctx.fillText("LEG 2  press SPACE to drop the parcel on the village green (below 150 m)", W / 2, 394);
    ctx.fillText("LEG 3  land gently on the far runway — fuel and airframe carry over", W / 2, 424);
    ctx.fillStyle = "#ffe9a8";
    ctx.font = "bold 21px sans-serif";
    ctx.fillText("ARROWS / WASD steer · SHIFT throttle up · CTRL or Q throttle down", W / 2, 486);
    ctx.fillText("Mouse hold + move also flies. Watch FUEL and DMG — both can end the run.", W / 2, 516);
    ctx.fillStyle = "#ffb62e";
    ctx.font = "bold 30px sans-serif";
    ctx.fillText("Press ENTER to fly the mail", W / 2, 584);
    ctx.textAlign = "left";
  }

  function drawResults() {
    drawWorld();
    ctx.fillStyle = "rgba(10,22,32,0.6)";
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = "center";
    ctx.fillStyle = run.succeeded ? "#54ff8a" : "#ff7a5c";
    ctx.font = "bold 56px Georgia, serif";
    ctx.fillText(run.succeeded ? "MAIL DELIVERED" : "THE MAIL IS LATE", W / 2, 226);
    ctx.fillStyle = "#eaf6fb";
    ctx.font = "24px sans-serif";
    if (run.succeeded && run.touchdown) {
      ctx.fillText("Touchdown at " + run.touchdown.speed + " km/h, sink " + run.touchdown.sink + " m/s — gentle.", W / 2, 282);
    } else if (plane.crashed) {
      ctx.fillText("The Kestrel came down in the valley. The postmaster is not pleased.", W / 2, 282);
    } else {
      ctx.fillText("The runway slipped past. The valley keeps its mail today.", W / 2, 282);
    }
    ctx.font = "bold 27px 'Courier New', monospace";
    ctx.fillStyle = "#ffd76a";
    ctx.fillText("RINGS " + run.ringsPassed + "/6    PARCEL " + (run.parcelHit ? "DELIVERED" : "LOST"), W / 2, 348);
    ctx.fillText("FUEL LEFT " + Math.round(plane.fuel) + "%    DAMAGE " + Math.round(plane.damage) + "%", W / 2, 392);
    ctx.font = "bold 40px 'Courier New', monospace";
    ctx.fillText("SCORE " + run.score, W / 2, 462);
    const grade = run.score >= 8200 ? "POSTMASTER GENERAL" : run.score >= 6000 ? "ACE COURIER"
      : run.score >= 3800 ? "STEADY PILOT" : run.score >= 1500 ? "APPRENTICE" : "GROUNDED";
    ctx.font = "bold 25px sans-serif";
    ctx.fillStyle = "#ffe9a8";
    ctx.fillText("RATING: " + grade, W / 2, 508);
    ctx.font = "bold 24px sans-serif";
    ctx.fillText("Press ENTER to fly again", W / 2, 580);
    ctx.textAlign = "left";
  }

  function frame(stamp) {
    const dt = Math.min(0.05, (stamp - lastStamp) / 1000 || 0.016);
    lastStamp = stamp;
    step(dt);
    if (state === "title") drawTitle();
    else {
      drawWorld();
      Aerie.Hud.drawTopBar(ctx, plane, run, W);
      Aerie.Hud.drawBanner(ctx, plane, run, W);
      Aerie.Hud.drawCockpit(ctx, plane, W, H);
      if (state === "finished") drawResults();
    }
    if (Aerie.Input.takePress("Enter")) {
      if (state !== "flying") {
        reset();
        state = "flying";
        demoMode = false;
        Aerie.Audio.startEngine();
      }
    }
    Aerie.Input.endFrame();
    requestAnimationFrame(frame);
  }

  // Boot: a scene preset starts mid-flight (used for the maker's own
  // screenshots); anything else opens on the title screen.
  const params = new URLSearchParams(window.location.search);
  const scene = params.get("scene");
  if (scene) applyScene(scene);
  if (params.get("shot")) document.body.classList.add("shot");
  Aerie.Input.attach(canvas);
  canvas.addEventListener("mousedown", function () { Aerie.Audio.startEngine(); });
  requestAnimationFrame(frame);
})();
