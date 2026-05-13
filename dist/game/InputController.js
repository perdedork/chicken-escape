import { TUNING } from "../config.js";
import { clamp } from "../utils/math.js";
export class InputController {
    constructor(domElement, callbacks) {
        this.domElement = domElement;
        this.callbacks = callbacks;
        this.keys = {
            left: false,
            right: false,
            jumpHeld: false,
            jumpHoldTime: 0,
            shootHeld: false,
        };
        this.touchState = {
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
        this.handleKeyDown = (event) => {
            if (event.key === "ArrowLeft")
                this.keys.left = true;
            if (event.key === "ArrowRight")
                this.keys.right = true;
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
        this.handleKeyUp = (event) => {
            if (event.key === "ArrowLeft")
                this.keys.left = false;
            if (event.key === "ArrowRight")
                this.keys.right = false;
            if (event.key === "ArrowUp") {
                this.keys.jumpHeld = false;
                this.keys.jumpHoldTime = 0;
            }
            if (event.key === " ")
                this.keys.shootHeld = false;
        };
        this.handleTouchStart = (event) => {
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
        this.handleTouchMove = (event) => {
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
        this.handleTouchEnd = (event) => {
            event.preventDefault();
            const touch = this.getActiveTouch(event.changedTouches, this.touchState.identifier);
            this.endTouchInteraction(touch);
        };
        this.handleTouchCancel = (event) => {
            event.preventDefault();
            const touch = this.getActiveTouch(event.changedTouches, this.touchState.identifier);
            this.endTouchInteraction(touch);
        };
        this.bindEvents();
    }
    get horizontalIntent() {
        const keyboardInputX = (this.keys.right ? 1 : 0) - (this.keys.left ? 1 : 0);
        return clamp(keyboardInputX + this.touchState.moveAxis, -1, 1);
    }
    get jumpHeld() {
        return this.keys.jumpHeld;
    }
    get jumpHoldTime() {
        return this.keys.jumpHoldTime;
    }
    step(dt) {
        if (this.keys.jumpHeld) {
            this.keys.jumpHoldTime += dt;
        }
    }
    resetJumpHold() {
        this.keys.jumpHoldTime = 0;
    }
    setJumpHeld(value) {
        this.keys.jumpHeld = value;
        if (!value) {
            this.keys.jumpHoldTime = 0;
        }
    }
    bindEvents() {
        window.addEventListener("keydown", this.handleKeyDown);
        window.addEventListener("keyup", this.handleKeyUp);
        this.domElement.addEventListener("touchstart", this.handleTouchStart, { passive: false });
        this.domElement.addEventListener("touchmove", this.handleTouchMove, { passive: false });
        this.domElement.addEventListener("touchend", this.handleTouchEnd, { passive: false });
        this.domElement.addEventListener("touchcancel", this.handleTouchCancel, { passive: false });
    }
    getActiveTouch(touches, identifier) {
        for (let i = 0; i < touches.length; i += 1) {
            if (touches[i].identifier === identifier) {
                return touches[i];
            }
        }
        return null;
    }
    endTouchInteraction(touch) {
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
