import * as THREE from 'three';
import { DragSpin } from '../core/DragSpin.js';
import { damp, range, smooth, stickyProgress } from '../core/math.js';
import { reducedMotion } from '../core/quality.js';
import { View } from '../core/View.js';
import { Suitcase } from '../models/Suitcase.js';
import { environment } from '../scene/environments.js';
import { keyLight, mirrorFloor, shadowPlane } from '../scene/MirrorFloor.js';

/** Dark studio in which the case comes apart into its four layers. */
export class ExplodeView extends View {
    constructor(el, { section, product, finish, onProgress }) {
        super(el, { fov: 26 });
        Object.assign(this, { section, product, finish, onProgress, progress: 0 });
        this.spin = new DragSpin(el);
    }

    build({ renderer }) {
        const { scene } = this;
        scene.environment = environment(renderer, 'night');
        scene.environmentIntensity = 1.35;
        scene.add(mirrorFloor({ size: 60, color: '#050a13', strength: 0.26, wet: 0, fade: [9, 19], dissolve: true }), shadowPlane(20, 0.5));
        scene.add(keyLight({ color: '#ffffff', intensity: 3.4, position: [-4, 8, 6], reach: 4.5 }));
        this.case = new Suitcase({ ...this.product, finish: this.finish, interior: true });
        this.rig = new THREE.Group();
        this.rig.add(this.case);
        scene.add(this.rig);
    }

    layout() {
        const p = this.portrait;
        this.base = p ? { x: 0, d: Math.min(26, 10.6 / this.aspect), y: 3.4, look: 2.9 } : { x: 1.9, d: this.aspect < 1.4 ? 15 : 12.6, y: 2.5, look: 1.45 };
    }

    update(time, dt) {
        const p = (this.progress = damp(this.progress, stickyProgress(this.section), 9, dt));
        this.spin.update(dt);
        const t = smooth(range(p, 0.05, 0.62));
        this.case.setExplode(t);
        this.case.setHandle(0.35 + t * 0.65);
        this.rig.position.x = this.base.x;
        this.rig.rotation.y = -0.45 - t * 0.38 + this.pointer.x * 0.08 + this.spin.angle + (reducedMotion ? 0 : Math.sin(time * 0.3) * 0.03);
        this.camera.position.set(0, this.base.y + this.pointer.y * 0.15, this.base.d);
        this.look.set(0, this.base.look, 0);
        this.onProgress?.(p);
    }
}
