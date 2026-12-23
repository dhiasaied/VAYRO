/** Horizontal drag-to-rotate with inertia. Vertical swipes still scroll the page. */
export class DragSpin {
    constructor(el, { sensitivity = 0.008, tilt = 0 } = {}) {
        this.angle = 0;
        this.pitch = 0;
        this.velocity = 0;
        this.dragging = false;
        this.moved = false;
        this.tilt = tilt;
        let x = 0;
        let y = 0;

        el.style.touchAction = 'pan-y';
        el.classList.add('is-draggable');
        el.addEventListener('pointerdown', (e) => {
            if (e.button || e.target.closest('a, button, input, textarea')) return;
            this.dragging = true;
            this.moved = false;
            x = e.clientX;
            y = e.clientY;
            el.setPointerCapture(e.pointerId);
            el.classList.add('is-dragging');
        });
        el.addEventListener('pointermove', (e) => {
            if (!this.dragging) return;
            const dx = e.clientX - x;
            if (Math.abs(dx) > 2) this.moved = true;
            this.angle += dx * sensitivity;
            this.velocity = dx * sensitivity * 60;
            if (tilt) this.pitch = Math.max(-tilt, Math.min(tilt, this.pitch + (e.clientY - y) * sensitivity * 0.5));
            x = e.clientX;
            y = e.clientY;
        });
        const release = () => {
            this.dragging = false;
            el.classList.remove('is-dragging');
        };
        el.addEventListener('pointerup', release);
        el.addEventListener('pointercancel', release);
    }

    update(dt) {
        if (this.dragging) {
            this.velocity *= Math.exp(-dt * 12);
            return;
        }
        this.angle += this.velocity * dt;
        this.velocity *= Math.exp(-dt * 3);
    }
}
