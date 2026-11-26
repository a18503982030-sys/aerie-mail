// AERIE MAIL — flight model for the Kestrel K-7, plus fuel and damage.
// An arcade model with real teeth: throttle and turn discipline matter,
// the wing stalls, ridges bite, and every scrape costs airframe.
window.Aerie = window.Aerie || {};

Aerie.Flight = (function () {
  const CFG = Aerie.Config;

  function createPlane() {
    return {
      x: 0,                       // lateral metres from the course line
      altitude: CFG.startAltitude,
      distance: 0,                // metres flown along the course
      heading: 0,                 // degrees, 0 = straight down the valley
      speed: CFG.startSpeed,      // m/s
      throttle: 0.55,
      pitch: 0,                   // -1 climb .. 1 dive, smoothed
      bank: 0,                    // -1 .. 1, smoothed
      verticalSpeed: 0,
      fuel: CFG.startFuel,        // percent
      damage: 0,                  // percent, 100 = airframe gone
      stalled: false,
      gearDown: true,
      crashed: false,
      landed: false,
      scrapeCooldown: 0,
      propSpin: 0,
    };
  }

  function groundAt(plane) {
    return Aerie.Terrain.groundElevationAt(plane.distance);
  }

  function heightAboveGround(plane) {
    return plane.altitude - groundAt(plane);
  }

  // One fixed-step physics update. dt is seconds.
  function update(plane, input, dt) {
    if (plane.crashed || plane.landed) return;

    // Controls: arrows or WASD, mouse position as a gentle alternative.
    let pitchInput = 0;
    let bankInput = 0;
    if (input.isDown("ArrowUp") || input.isDown("KeyW")) pitchInput -= 1;
    if (input.isDown("ArrowDown") || input.isDown("KeyS")) pitchInput += 1;
    if (input.isDown("ArrowLeft") || input.isDown("KeyA")) bankInput -= 1;
    if (input.isDown("ArrowRight") || input.isDown("KeyD")) bankInput += 1;
    if (input.mouse.active && input.mouse.down) {
      bankInput += (input.mouse.x - 0.5) * 1.6;
      pitchInput += (input.mouse.y - 0.5) * 1.2;
    }
    if (input.isDown("ShiftLeft") || input.isDown("ShiftRight") || input.isDown("KeyE")) {
      plane.throttle = Math.min(1, plane.throttle + dt * 0.7);
    }
    if (input.isDown("ControlLeft") || input.isDown("KeyQ")) {
      plane.throttle = Math.max(0, plane.throttle - dt * 0.7);
    }
    plane.pitch += (pitchInput - plane.pitch) * Math.min(1, dt * 5.5);
    plane.bank += (bankInput - plane.bank) * Math.min(1, dt * 4.5);

    // Engine, drag and gravity trade against each other.
    const thrust = plane.fuel > 0 ? plane.throttle : 0;
    const climbDemand = -plane.pitch; // pitch -1 means nose up
    plane.speed += (thrust * 22 - (plane.speed - 30) * 0.22 - climbDemand * 13) * dt;
    plane.speed = Math.max(6, Math.min(CFG.maxSpeed, plane.speed));

    // Stall: below flying speed the nose drops and the sink rate grows.
    plane.stalled = plane.speed < CFG.minSpeed;
    let sink = climbDemand * plane.speed * 0.42;
    if (plane.stalled) sink -= (CFG.minSpeed - plane.speed) * 0.9;
    plane.verticalSpeed = sink;
    plane.altitude += sink * dt;

    // Turning: bank rolls the heading and bleeds a little speed.
    plane.heading += plane.bank * dt * 26 * (0.5 + plane.speed / CFG.maxSpeed);
    plane.heading = Math.max(-58, Math.min(58, plane.heading));
    if (Math.abs(plane.bank) > 0.55) plane.speed -= dt * 2.4;

    const headingRad = plane.heading * Math.PI / 180;
    plane.x += Math.sin(headingRad) * plane.speed * dt;
    plane.distance += Math.cos(headingRad) * plane.speed * dt;
    plane.x = Math.max(-460, Math.min(460, plane.x));

    // Fuel: full throttle drinks, gliding sips. No fuel, no thrust.
    const burn = CFG.fuelBurnCruise + (CFG.fuelBurnClimb - CFG.fuelBurnCruise) * plane.throttle;
    plane.fuel = Math.max(0, plane.fuel - burn * dt);

    // Damage from scraping terrain: touching a ridge with height to spare
    // is a crash; grazing the valley floor costs airframe and speed.
    plane.scrapeCooldown = Math.max(0, plane.scrapeCooldown - dt);
    const agl = heightAboveGround(plane);
    if (agl <= 0) {
      const hardImpact = plane.verticalSpeed < -7 || plane.speed > 46;
      if (plane.distance > 7760 && Math.abs(plane.x) < 30 && plane.gearDown) {
        // In the landing bowl over the runway strip: touchdown judgement
        // lives in missions.js; here we just settle onto the ground.
        plane.altitude = groundAt(plane);
      } else if (hardImpact) {
        plane.crashed = true;
        plane.damage = 100;
      } else if (plane.scrapeCooldown === 0) {
        plane.damage = Math.min(100, plane.damage + CFG.damageFromGroundScrape * 0.4);
        plane.speed = Math.max(12, plane.speed * 0.62);
        plane.altitude = groundAt(plane) + 6;
        plane.scrapeCooldown = 1.2;
        Aerie.Audio.scrapeCrack();
        if (plane.damage >= 100) plane.crashed = true;
      }
    }
    // A damaged airframe drags and wanders: past 60% the Kestrel pulls
    // gently toward the valley floor, so damage is a decision, not a number.
    if (plane.damage > 60) plane.altitude -= dt * (plane.damage - 60) * 0.09;
    plane.propSpin += dt * (4 + plane.throttle * 26);
  }

  function addDamage(plane, amount) {
    plane.damage = Math.min(100, plane.damage + amount);
    if (plane.damage >= 100) plane.crashed = true;
  }

  function addFuel(plane, amount) {
    plane.fuel = Math.min(100, plane.fuel + amount);
  }

  return { createPlane, update, groundAt, heightAboveGround, addDamage, addFuel };
})();
