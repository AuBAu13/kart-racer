// Input: keyboard (arrows / WASD, Space or Shift to drift, Esc/P pause,
// M mute, R restart, Enter to start) plus mouse clicks on menu buttons.
// The game polls held keys each frame and consumes edge-triggered presses
// and clicks once per frame.

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.pressed = new Set();
    this.click = null;
    this.mouse = { x: 0, y: 0 };

    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      if (!e.repeat) this.pressed.add(e.code);
      this.keys.add(e.code);
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => {
      this.keys.clear();
      this.pressed.clear();
    });

    canvas.addEventListener('mousemove', (e) => {
      const r = canvas.getBoundingClientRect();
      this.mouse.x = e.clientX - r.left;
      this.mouse.y = e.clientY - r.top;
    });
    canvas.addEventListener('mousedown', (e) => {
      const r = canvas.getBoundingClientRect();
      this.mouse.x = e.clientX - r.left;
      this.mouse.y = e.clientY - r.top;
      this.click = { x: this.mouse.x, y: this.mouse.y };
    });
  }

  down(...codes) {
    return codes.some((c) => this.keys.has(c));
  }

  wasPressed(...codes) {
    return codes.some((c) => this.pressed.has(c));
  }

  // Driving controls for the player, in the shape kart.js expects.
  driveControls() {
    const throttle = this.down('ArrowUp', 'KeyW') ? 1 : this.down('ArrowDown', 'KeyS') ? -1 : 0;
    const steer =
      (this.down('ArrowRight', 'KeyD') ? 1 : 0) - (this.down('ArrowLeft', 'KeyA') ? 1 : 0);
    return {
      throttle,
      steer,
      drift: this.down('Space', 'ShiftLeft', 'ShiftRight'),
    };
  }

  consumeClick() {
    const c = this.click;
    this.click = null;
    return c;
  }

  endFrame() {
    this.pressed.clear();
  }
}
