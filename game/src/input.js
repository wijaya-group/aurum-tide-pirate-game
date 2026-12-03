// Input for AURUM TIDE: keyboard helm and sail trim, mouse aim and fire,
// panel and restart keys — desktop Chrome, keyboard plus mouse.

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.pressed = new Set(); // edge-triggered keys, consumed once per frame
    this.mouse = { sx: 640, sy: 360, down: false, clicked: false };
    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'].includes(e.code)) e.preventDefault();
      if (!e.repeat) this.pressed.add(e.code);
      this.keys.add(e.code);
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.keys.clear());
    canvas.addEventListener('mousemove', (e) => this.trackMouse(e));
    canvas.addEventListener('mousedown', (e) => {
      this.trackMouse(e);
      this.mouse.down = true;
      this.mouse.clicked = true;
    });
    window.addEventListener('mouseup', () => {
      this.mouse.down = false;
    });
    // No context menu over the chart while fighting: right-click stays in play.
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  trackMouse(e) {
    const r = this.canvas.getBoundingClientRect();
    this.mouse.sx = ((e.clientX - r.left) / r.width) * this.canvas.width;
    this.mouse.sy = ((e.clientY - r.top) / r.height) * this.canvas.height;
  }

  // -1 port, +1 starboard.
  helm() {
    const left = this.keys.has('KeyA') || this.keys.has('ArrowLeft');
    const right = this.keys.has('KeyD') || this.keys.has('ArrowRight');
    return (right ? 1 : 0) - (left ? 1 : 0);
  }

  // +1 more sail, -1 reefed.
  trim() {
    const up = this.keys.has('KeyW') || this.keys.has('ArrowUp');
    const down = this.keys.has('KeyS') || this.keys.has('ArrowDown');
    return (up ? 1 : 0) - (down ? 1 : 0);
  }

  // True once, the frame the key went down.
  wasPressed(code) {
    if (this.pressed.has(code)) {
      this.pressed.delete(code);
      return true;
    }
    return false;
  }

  // True once, the frame the mouse was clicked.
  consumeClick() {
    const c = this.mouse.clicked;
    this.mouse.clicked = false;
    return c;
  }

  endFrame() {
    this.pressed.clear();
    this.mouse.clicked = false;
  }
}
