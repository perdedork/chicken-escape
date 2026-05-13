import { TUNING } from "../config.js";
import { clamp } from "../utils/math.js";

export type InputCallbacks = {
  onJump: () => void;
  onShoot: () => void;
};

export class InputController {
  private readonly keys = {
    left: false,
    right: false,
    jumpHeld: false,
    jumpHoldTime: 0,
    shootHeld: false,
  };

  private readonly touchState = {
    active: false,
    identifier: -1,
    startX: 0,
    startY: 0,
    currentX: 0,
    currentY: 0,
    startTime: 0,
    moveAxis: 0,
    jumpTriggered: false,
  };

  constructor(
    private readonly domElement: HTMLCanvasElement,
    private readonly callbacks: InputCallbacks,
  ) {
    this.bindEvents();
  }

  get horizontalIntent(): number {
    const keyboardInputX = (this.keys.right ? 1 : 0) - (this.keys.left ? 1 : 0);
    return clamp(keyboardInputX + this.touchState.moveAxis, -1, 1);
  }

  get jumpHeld(): boolean {
    return this.keys.jumpHeld;
  }

  get jumpHoldTime(): number {
    return this.keys.jumpHoldTime;
  }

  step(dt: number): void {
    if (this.keys.jumpHeld) {
      this.keys.jumpHoldTime += dt;
    }
  }

  resetJumpHold(): void {
    this.keys.jumpHoldTime = 0;
  }

  setJumpHeld(value: boolean): void {
    this.keys.jumpHeld = value;
    if (!value) {
      this.keys.jumpHoldTime = 0;
    }
  }

  private bindEvents(): void {
    window.addEventListener("keydown", this.handleKeyDown);
    window.addEventListener("keyup", this.handleKeyUp);
    this.domElement.addEventListener("touchstart", this.handleTouchStart, { passive: false });
    this.domElement.addEventListener("touchmove", this.handleTouchMove, { passive: false });
    this.domElement.addEventListener("touchend", this.handleTouchEnd, { passive: false });
    this.domElement.addEventListener("touchcancel", this.handleTouchCancel, { passive: false });
  }

  private readonly handleKeyDown = (event: KeyboardEvent): void => {
    if (event.key === "ArrowLeft") this.keys.left = true;
    if (event.key === "ArrowRight") this.keys.right = true;

    if (event.key === "ArrowUp") {
      event.preventDefault();
      if (!this.keys.jumpHeld) {
        this.callbacks.onJump();
        this.keys.jumpHoldTime = 0;
      }
      this.keys.jumpHeld = true;
    }

    if (event.key === " ") {
      event.preventDefault();
      if (!this.keys.shootHeld) {
        this.callbacks.onShoot();
      }
      this.keys.shootHeld = true;
    }
  };

  private readonly handleKeyUp = (event: KeyboardEvent): void => {
    if (event.key === "ArrowLeft") this.keys.left = false;
    if (event.key === "ArrowRight") this.keys.right = false;
    if (event.key === "ArrowUp") {
      this.keys.jumpHeld = false;
      this.keys.jumpHoldTime = 0;
    }
    if (event.key === " ") this.keys.shootHeld = false;
  };

  private readonly handleTouchStart = (event: TouchEvent): void => {
    event.preventDefault();
    if (this.touchState.active || event.changedTouches.length === 0) {
      return;
    }

    const touch = event.changedTouches[0];
    this.touchState.active = true;
    this.touchState.identifier = touch.identifier;
    this.touchState.startX = touch.clientX;
    this.touchState.startY = touch.clientY;
    this.touchState.currentX = touch.clientX;
    this.touchState.currentY = touch.clientY;
    this.touchState.startTime = performance.now();
    this.touchState.moveAxis = 0;
    this.touchState.jumpTriggered = false;
  };

  private readonly handleTouchMove = (event: TouchEvent): void => {
    if (!this.touchState.active) {
      return;
    }

    const touch = this.getActiveTouch(event.touches, this.touchState.identifier);
    if (!touch) {
      return;
    }

    event.preventDefault();
    this.touchState.currentX = touch.clientX;
    this.touchState.currentY = touch.clientY;

    const dx = this.touchState.currentX - this.touchState.startX;
    const dy = this.touchState.currentY - this.touchState.startY;
    const upwardSwipe = -dy;

    if (!this.touchState.jumpTriggered && upwardSwipe >= TUNING.mobile.jumpSwipeMinDistancePx) {
      this.callbacks.onJump();
      this.touchState.jumpTriggered = true;
      this.keys.jumpHeld = true;
      this.keys.jumpHoldTime = 0;
    }

    if (Math.abs(dx) >= TUNING.mobile.dragStartDistancePx) {
      this.touchState.moveAxis = clamp(dx / TUNING.mobile.horizontalRangePx, -1, 1);
    }
  };

  private readonly handleTouchEnd = (event: TouchEvent): void => {
    event.preventDefault();
    const touch = this.getActiveTouch(event.changedTouches, this.touchState.identifier);
    this.endTouchInteraction(touch);
  };

  private readonly handleTouchCancel = (event: TouchEvent): void => {
    event.preventDefault();
    const touch = this.getActiveTouch(event.changedTouches, this.touchState.identifier);
    this.endTouchInteraction(touch);
  };

  private getActiveTouch(touches: TouchList, identifier: number): Touch | null {
    for (let i = 0; i < touches.length; i += 1) {
      if (touches[i].identifier === identifier) {
        return touches[i];
      }
    }
    return null;
  }

  private endTouchInteraction(touch: Touch | null): void {
    if (!this.touchState.active || (touch && touch.identifier !== this.touchState.identifier)) {
      return;
    }

    const durationMs = performance.now() - this.touchState.startTime;
    const dx = this.touchState.currentX - this.touchState.startX;
    const dy = this.touchState.currentY - this.touchState.startY;
    const movedFar = Math.hypot(dx, dy) > TUNING.mobile.tapMaxTravelPx;

    if (!this.touchState.jumpTriggered && !movedFar && durationMs <= TUNING.mobile.tapMaxDurationMs) {
      this.callbacks.onShoot();
    }

    this.touchState.active = false;
    this.touchState.identifier = -1;
    this.touchState.moveAxis = 0;
    this.touchState.jumpTriggered = false;
    this.keys.jumpHeld = false;
    this.keys.jumpHoldTime = 0;
  }
}
