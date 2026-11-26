// Golden Hour Flight — keyboard and mouse input.
// The mouse is a stick: where the pointer sits relative to the screen centre
// is the bank and pitch the pilot asks for. The keyboard works on its own too.

export class Input {
  constructor(canvas) {
    this.keys = new Set();
    this.mouse = { x: 0, y: 0, inside: false, down: false };
    this.pressed = new Set(); // edge-triggered keys, cleared each frame
    this.canvas = canvas;

    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
      if (!e.repeat) this.pressed.add(e.code);
      this.keys.add(e.code);
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => {
      this.keys.clear();
      this.mouse.inside = false;
    });

    canvas.addEventListener('mousemove', (e) => {
      const rect = canvas.getBoundingClientRect();
      this.mouse.x = (e.clientX - rect.left) / rect.width - 0.5;
      this.mouse.y = (e.clientY - rect.top) / rect.height - 0.5;
      this.mouse.inside = true;
    });
    canvas.addEventListener('mouseleave', () => { this.mouse.inside = false; });
    canvas.addEventListener('mousedown', (e) => {
      this.mouse.down = true;
      if (e.button === 0) this.pressed.add('MouseClick');
    });
    window.addEventListener('mouseup', () => { this.mouse.down = false; });
  }

  down(code) {
    return this.keys.has(code);
  }

  wasPressed(code) {
    return this.pressed.has(code);
  }

  endFrame() {
    this.pressed.clear();
  }

  // -1..1 stick deflection from the mouse, or 0 when the mouse is not over the canvas.
  stickX() {
    return this.mouse.inside ? Math.max(-1, Math.min(1, this.mouse.x * 2.2)) : 0;
  }

  stickY() {
    return this.mouse.inside ? Math.max(-1, Math.min(1, this.mouse.y * 2.2)) : 0;
  }

  // Combined bank input: mouse stick first, arrow keys second.
  bankInput() {
    const stick = this.stickX();
    if (stick !== 0) return stick;
    return (this.down('ArrowRight') || this.down('KeyD') ? 1 : 0)
      - (this.down('ArrowLeft') || this.down('KeyA') ? 1 : 0);
  }

  pitchInput() {
    const stick = this.stickY();
    if (stick !== 0) return -stick; // mouse up (negative y) = nose up
    return (this.down('ArrowUp') || this.down('KeyW') ? 1 : 0)
      - (this.down('ArrowDown') || this.down('KeyS') ? 1 : 0);
  }

  throttleUp() {
    return this.down('KeyR') || this.down('Equal');
  }

  throttleDown() {
    return this.down('KeyF') || this.down('Minus');
  }
}
