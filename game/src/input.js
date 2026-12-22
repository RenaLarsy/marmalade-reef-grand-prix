// input.js — keyboard and mouse, one shape: throttle, brake, steer, drift,
// and a use-item edge the main loop can consume exactly once per press.

export function createInput(canvas) {
  const keys = new Set();
  const input = {
    throttle: false,
    brake: false,
    steer: 0,
    drift: false,
    useItemPressed: false,
    anyPressed: false,
    mouseSteer: 0,
    mouseDown: false,
  };

  window.addEventListener("keydown", (event) => {
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(event.code)) {
      event.preventDefault();
    }
    if (event.code === "Space" && !event.repeat) input.useItemPressed = true;
    keys.add(event.code);
    input.anyPressed = true;
  });
  window.addEventListener("keyup", (event) => keys.delete(event.code));
  window.addEventListener("blur", () => keys.clear());

  canvas.addEventListener("pointermove", (event) => {
    const rect = canvas.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width;
    input.mouseSteer = Math.max(-1, Math.min(1, (x - 0.5) * 2.6));
  });
  canvas.addEventListener("pointerdown", (event) => {
    input.mouseDown = true;
    input.anyPressed = true;
    if (event.button === 2) input.useItemPressed = true;
  });
  window.addEventListener("pointerup", () => { input.mouseDown = false; });
  canvas.addEventListener("contextmenu", (event) => event.preventDefault());

  input.poll = function poll() {
    const left = keys.has("ArrowLeft") || keys.has("KeyA");
    const right = keys.has("ArrowRight") || keys.has("KeyD");
    input.throttle = keys.has("ArrowUp") || keys.has("KeyW") || input.mouseDown;
    input.brake = keys.has("ArrowDown") || keys.has("KeyS");
    input.drift = keys.has("ShiftLeft") || keys.has("ShiftRight") || keys.has("KeyK");
    const keySteer = (right ? 1 : 0) - (left ? 1 : 0);
    input.steer = keySteer !== 0 ? keySteer : input.mouseDown ? input.mouseSteer : 0;
    if (keys.has("KeyJ") && !input._jHeld) input.useItemPressed = true;
    input._jHeld = keys.has("KeyJ");
    return input;
  };

  input.consumeItem = function consumeItem() {
    const pressed = input.useItemPressed;
    input.useItemPressed = false;
    return pressed;
  };

  return input;
}
