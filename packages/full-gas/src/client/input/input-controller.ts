import { INPUT_LEFT, INPUT_RIGHT } from '../../sim/index.ts';

const LEFT_KEYS = new Set(['ArrowLeft', 'KeyA']);
const RIGHT_KEYS = new Set(['ArrowRight', 'KeyD']);
const START_KEYS = new Set(['ArrowUp', 'ArrowDown', 'KeyS']);

/** Callbacks for discrete player actions. */
export interface InputHandlers {
  /** A start shortcut, steering key or touch went down. */
  onStartPress(): void;
  /** R was pressed. */
  onRestart(): void;
  /** Enter, Space or a tap outside the buttons. */
  onConfirm(): void;
  /** M was pressed. */
  onMute(): void;
  /** G was pressed. */
  onGhost(): void;
}

/** The steering state sampled once per simulation tick. */
export interface InputSource {
  /** Simulation input bits: left, right, or both for braking. */
  readonly bits: number;
}

/**
 * Maps keyboard and multitouch onto the same two bits, left and right; both together brake.
 * Touch steers by the screen half touched.
 */
export class InputController implements InputSource {
  private left = new Set<string>();
  private right = new Set<string>();
  private pointers = new Map<number, number>();

  constructor(private handlers: InputHandlers) {
    window.addEventListener('keydown', this.keyDown);
    window.addEventListener('keyup', this.keyUp);
    window.addEventListener('pointerdown', this.pointerDown, { passive: false });
    window.addEventListener('pointermove', this.pointerMove);
    window.addEventListener('pointerup', this.pointerUp);
    window.addEventListener('pointercancel', this.pointerUp);
    window.addEventListener('blur', this.clear);
    document.addEventListener('visibilitychange', this.clear);
    window.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  /** Simulation input bits for the keys and touches currently held. */
  get bits(): number {
    let bits = 0;
    if (this.left.size > 0) bits |= INPUT_LEFT;
    if (this.right.size > 0) bits |= INPUT_RIGHT;
    for (const b of this.pointers.values()) bits |= b;
    return bits;
  }

  private keyDown = (e: KeyboardEvent): void => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.target instanceof Element && e.target.closest('select, input')) return;
    if ((e.code === 'Enter' || e.code === 'Space') && e.target instanceof Element && e.target.closest('button, a')) return;
    if (START_KEYS.has(e.code) || LEFT_KEYS.has(e.code) || RIGHT_KEYS.has(e.code)) {
      e.preventDefault();
      if (LEFT_KEYS.has(e.code)) this.left.add(e.code);
      else if (RIGHT_KEYS.has(e.code)) this.right.add(e.code);
      if (!e.repeat) this.handlers.onStartPress();
      return;
    }
    if (e.repeat) return;
    if (e.code === 'KeyR') this.handlers.onRestart();
    else if (e.code === 'Enter' || e.code === 'Space') {
      e.preventDefault();
      this.handlers.onConfirm();
    } else if (e.code === 'KeyM') this.handlers.onMute();
    else if (e.code === 'KeyG') this.handlers.onGhost();
  };

  private keyUp = (e: KeyboardEvent): void => {
    this.left.delete(e.code);
    this.right.delete(e.code);
  };

  private sideBit(clientX: number): number {
    return clientX < window.innerWidth / 2 ? INPUT_LEFT : INPUT_RIGHT;
  }

  private pointerDown = (e: PointerEvent): void => {
    if ((e.target as Element | null)?.closest('button, a, select, input, #finish .panel')) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault();
    this.pointers.set(e.pointerId, this.sideBit(e.clientX));
    this.handlers.onStartPress();
    this.handlers.onConfirm();
  };

  private pointerMove = (e: PointerEvent): void => {
    if (this.pointers.has(e.pointerId)) this.pointers.set(e.pointerId, this.sideBit(e.clientX));
  };

  private pointerUp = (e: PointerEvent): void => {
    this.pointers.delete(e.pointerId);
  };

  private clear = (): void => {
    this.left.clear();
    this.right.clear();
    this.pointers.clear();
  };
}
