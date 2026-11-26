// AERIE MAIL — keyboard and mouse input.
// Keeps a plain state object the flight model polls each frame; also tracks
// one-shot presses (drop parcel, restart) so a held key cannot fire twice.
window.Aerie = window.Aerie || {};

Aerie.Input = (function () {
  const held = {};
  const pressedOnce = {};
  const mouse = { x: 0.5, y: 0.5, down: false, active: false };

  function onKeyDown(event) {
    if (!held[event.code]) pressedOnce[event.code] = true;
    held[event.code] = true;
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(event.code)) {
      event.preventDefault();
    }
  }

  function onKeyUp(event) {
    held[event.code] = false;
  }

  function attach(canvas) {
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    canvas.addEventListener("mousemove", function (event) {
      const rect = canvas.getBoundingClientRect();
      mouse.x = (event.clientX - rect.left) / rect.width;
      mouse.y = (event.clientY - rect.top) / rect.height;
      mouse.active = true;
    });
    canvas.addEventListener("mousedown", function () { mouse.down = true; });
    window.addEventListener("mouseup", function () { mouse.down = false; });
    canvas.addEventListener("touchmove", function (event) {
      const touch = event.touches[0];
      if (!touch) return;
      const rect = canvas.getBoundingClientRect();
      mouse.x = (touch.clientX - rect.left) / rect.width;
      mouse.y = (touch.clientY - rect.top) / rect.height;
      mouse.active = true;
    }, { passive: true });
  }

  function isDown(code) {
    return !!held[code];
  }

  // Returns true exactly once per physical press of the given key.
  function takePress(code) {
    if (pressedOnce[code]) {
      pressedOnce[code] = false;
      return true;
    }
    return false;
  }

  function endFrame() {
    for (const code in pressedOnce) pressedOnce[code] = false;
  }

  return { attach, isDown, takePress, endFrame, mouse };
})();
