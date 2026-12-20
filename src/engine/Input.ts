import { FighterInput, Stance } from '../types';

export class InputManager {
  private keysDown = new Set<string>();
  private keysPressed = new Set<string>();
  private keysReleased = new Set<string>();

  private mouseLeftDown = false;
  private mouseLeftPressed = false;
  private mouseLeftReleased = false;
  private mouseRightDown = false;
  private mouseRightPressed = false;
  private mouseYRatio = 0.5;
  private mouseActive = false;

  private prevGamepadButtons: Map<number, boolean[]> = new Map();

  public useMouseStance = true;
  public enabled = true;
  public onPausePressed: (() => void) | null = null;

  constructor(private readonly canvas: HTMLCanvasElement) {
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);

    this.canvas.addEventListener('mousemove', this.handleMouseMove);
    this.canvas.addEventListener('mousedown', this.handleMouseDown);
    window.addEventListener('mouseup', this.handleMouseUp);
    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  private handleKeyDown = (e: KeyboardEvent): void => {
    const code = e.code;
    if (
      code === 'Space' ||
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight'
    ) {
      e.preventDefault();
    }
    if (code === 'Escape' && !this.keysDown.has(code)) {
      this.onPausePressed?.();
    }
    if (!this.keysDown.has(code)) {
      this.keysPressed.add(code);
    }
    this.keysDown.add(code);

    if (code === 'KeyW' || code === 'KeyS') {
      this.mouseActive = false;
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    const code = e.code;
    this.keysDown.delete(code);
    this.keysReleased.add(code);
  };

  private handleBlur = (): void => {
    this.keysDown.clear();
    this.mouseLeftDown = false;
    this.mouseRightDown = false;
  };

  private handleMouseMove = (e: MouseEvent): void => {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.height > 0) {
      this.mouseYRatio = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
      if (this.useMouseStance) {
        this.mouseActive = true;
      }
    }
  };

  private handleMouseDown = (e: MouseEvent): void => {
    if (!this.enabled) return;
    if (e.button === 0) {
      if (!this.mouseLeftDown) this.mouseLeftPressed = true;
      this.mouseLeftDown = true;
    } else if (e.button === 2) {
      if (!this.mouseRightDown) this.mouseRightPressed = true;
      this.mouseRightDown = true;
    }
  };

  private handleMouseUp = (e: MouseEvent): void => {
    if (e.button === 0) {
      if (this.mouseLeftDown) this.mouseLeftReleased = true;
      this.mouseLeftDown = false;
    } else if (e.button === 2) {
      this.mouseRightDown = false;
    }
  };

  public getP1Input(allowMouse: boolean = true): FighterInput {
    const input = emptyInput();
    if (!this.enabled) return input;

    // Movement: A / D
    if (this.keysDown.has('KeyA')) input.moveX -= 1;
    if (this.keysDown.has('KeyD')) input.moveX += 1;

    // Stance: W / S or Mouse Y
    if (this.keysPressed.has('KeyW')) input.stanceUp = true;
    if (this.keysPressed.has('KeyS')) input.stanceDown = true;

    if (allowMouse && this.useMouseStance && this.mouseActive) {
      if (this.mouseYRatio < 0.36) input.stanceTarget = 0;
      else if (this.mouseYRatio < 0.65) input.stanceTarget = 1;
      else input.stanceTarget = 2;
    }

    // Attack: J or LMB
    const atkKeyHeld = this.keysDown.has('KeyJ');
    const atkKeyPressed = this.keysPressed.has('KeyJ');
    const atkKeyReleased = this.keysReleased.has('KeyJ');

    input.attackHeld = atkKeyHeld || (allowMouse && this.mouseLeftDown);
    input.attackPressed = atkKeyPressed || (allowMouse && this.mouseLeftPressed);
    input.attackReleased = atkKeyReleased || (allowMouse && this.mouseLeftReleased);

    // Block / Deflect: K or RMB
    input.blockHeld = this.keysDown.has('KeyK') || (allowMouse && this.mouseRightDown);
    input.blockPressed = this.keysPressed.has('KeyK') || (allowMouse && this.mouseRightPressed);

    // Dash / Dodge: Space or ShiftLeft
    input.dashPressed =
      this.keysPressed.has('Space') || this.keysPressed.has('ShiftLeft');

    // Shove / Kick: E or L
    input.shovePressed = this.keysPressed.has('KeyE') || this.keysPressed.has('KeyL');

    // Iaijutsu: Q or F
    input.iaiPressed = this.keysPressed.has('KeyQ') || this.keysPressed.has('KeyF');

    // Merge Gamepad 0 if connected
    this.mergeGamepad(0, input);
    return input;
  }

  public getP2Input(): FighterInput {
    const input = emptyInput();
    if (!this.enabled) return input;

    // P2 Layout: Arrows for move & stance, Numpad1/U attack, Numpad2/I block, Numpad3/O shove, ShiftRight/Enter dash, Numpad0/P Iai
    if (this.keysDown.has('ArrowLeft')) input.moveX -= 1;
    if (this.keysDown.has('ArrowRight')) input.moveX += 1;

    if (this.keysPressed.has('ArrowUp')) input.stanceUp = true;
    if (this.keysPressed.has('ArrowDown')) input.stanceDown = true;

    input.attackHeld = this.keysDown.has('Numpad1') || this.keysDown.has('KeyU');
    input.attackPressed = this.keysPressed.has('Numpad1') || this.keysPressed.has('KeyU');
    input.attackReleased = this.keysReleased.has('Numpad1') || this.keysReleased.has('KeyU');

    input.blockHeld = this.keysDown.has('Numpad2') || this.keysDown.has('KeyI');
    input.blockPressed = this.keysPressed.has('Numpad2') || this.keysPressed.has('KeyI');

    input.shovePressed = this.keysPressed.has('Numpad3') || this.keysPressed.has('KeyO');
    input.dashPressed = this.keysPressed.has('ShiftRight') || this.keysPressed.has('Numpad0');
    input.iaiPressed = this.keysPressed.has('KeyP') || this.keysPressed.has('Enter');

    // Merge Gamepad 1 if connected
    this.mergeGamepad(1, input);
    return input;
  }

  private mergeGamepad(index: number, out: FighterInput): void {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    const pad = pads[index];
    if (!pad || !pad.connected) return;

    const prev = this.prevGamepadButtons.get(index) ?? [];
    const cur = pad.buttons.map((b) => b.pressed);
    const pressed = (i: number) => Boolean(cur[i] && !prev[i]);
    const released = (i: number) => Boolean(!cur[i] && prev[i]);

    // Left stick X
    const lx = pad.axes[0] ?? 0;
    if (lx < -0.35 || cur[14]) out.moveX = -1;
    else if (lx > 0.35 || cur[15]) out.moveX = 1;

    // Right stick Y or D-pad up/down for stance
    const ry = pad.axes[3] ?? 0;
    if (ry < -0.45) out.stanceTarget = 0;
    else if (ry > 0.45) out.stanceTarget = 2;
    else if (Math.abs(ry) > 0.1) out.stanceTarget = 1;

    if (pressed(12)) out.stanceUp = true;
    if (pressed(13)) out.stanceDown = true;

    // Buttons: X/Square(2) or RB(5) = Attack, A/Cross(0) or LB(4) = Block, B/Circle(1) = Dash, Y/Triangle(3) = Shove, RT(7) = Iai
    if (cur[2] || cur[5]) out.attackHeld = true;
    if (pressed(2) || pressed(5)) out.attackPressed = true;
    if (released(2) || released(5)) out.attackReleased = true;

    if (cur[0] || cur[4]) out.blockHeld = true;
    if (pressed(0) || pressed(4)) out.blockPressed = true;

    if (pressed(1)) out.dashPressed = true;
    if (pressed(3)) out.shovePressed = true;
    if (pressed(7) || pressed(6)) out.iaiPressed = true;

    this.prevGamepadButtons.set(index, cur);
  }

  public endFrame(): void {
    this.keysPressed.clear();
    this.keysReleased.clear();
    this.mouseLeftPressed = false;
    this.mouseLeftReleased = false;
    this.mouseRightPressed = false;
  }
}

export function emptyInput(): FighterInput {
  return {
    moveX: 0,
    stanceTarget: null,
    stanceUp: false,
    stanceDown: false,
    attackHeld: false,
    attackPressed: false,
    attackReleased: false,
    blockHeld: false,
    blockPressed: false,
    dashPressed: false,
    shovePressed: false,
    iaiPressed: false,
  };
}
