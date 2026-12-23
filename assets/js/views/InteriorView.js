import * as THREE from 'three';
import gsap from 'gsap';
import { damp, range, smooth } from '../core/math.js';
import { View } from '../core/View.js';
import { Suitcase } from '../models/Suitcase.js';
import { environment } from '../scene/environments.js';
import { keyLight, shadowPlane } from '../scene/MirrorFloor.js';

/**
 * The opened case on white. Loupe views share this scene and look at one detail
 * each through their own camera.
 */
export class InteriorView extends View {
    constructor(el, { section, product, finish }) {
        super(el, { fov: 24 });
        Object.assign(this, { section, product, finish, open: 0 });
        this.focus = { t: 0, point: new THREE.Vector3() };
        this.anchors = {};
    }

    build({ renderer }) {
        const { scene } = this;
        scene.environment = environment(renderer, 'studio');
        scene.environmentIntensity = 0.72;
        this.key = keyLight({ intensity: 2.2, position: [-3, 7, 6], reach: 4.2 });
        this.key.shadow.autoUpdate = false; // refreshed once per frame, not once per loupe
        scene.add(this.key, shadowPlane(18, 0.22));
        this.case = new Suitcase({ ...this.product, finish: this.finish, interior: true });
        this.case.setHandle(0.55);
        this.case.position.x = this.case.w / 2;
        scene.add(this.case);

        const { w, h, d } = this.case;
        const anchor = (parent, x, y, z) => {
            const o = new THREE.Object3D();
            o.position.set(x, y, z);
            parent.add(o);
            return o;
        };
        this.anchors.handle = anchor(this.case.topRod, w * 0.17, 0.03, 0.04);
        this.anchors.divider = anchor(this.case.front, -w * 0.2, -h * 0.05, -0.02);
        this.anchors.wheel = anchor(this.case.back, w / 2 - 0.17, -h / 2 - 0.1, -d + 0.2);
        this.anchors.latch = anchor(this.case.back, w / 2 + 0.04, h * 0.27, 0);
    }

    anchorPosition(name, out) {
        return this.anchors[name].getWorldPosition(out);
    }

    setFocus(name) {
        if (name) {
            this.case.updateMatrixWorld(true);
            const p = this.anchorPosition(name, new THREE.Vector3());
            gsap.to(this.focus.point, { x: p.x, y: p.y, z: p.z, duration: 1, ease: 'power3.inOut' });
        }
        gsap.to(this.focus, { t: name ? 1 : 0, duration: 1.1, ease: 'power3.inOut', overwrite: true });
    }

    layout() {
        const wide = !this.portrait;
        this.base = { d: wide ? (this.aspect < 1.5 ? 11 : 9.6) : 8.7 / Math.max(0.62, this.aspect), look: 1.42 };
    }

    update(time, dt) {
        const r = this.section.getBoundingClientRect();
        const target = smooth(range(-r.top / innerHeight, -0.62, 0.02));
        this.open = damp(this.open, target, 7, dt);
        this.case.setOpen(this.open);
        this.key.shadow.needsUpdate = true;
        const closed = 1 - this.open;
        this.case.position.x = (this.case.w / 2) * this.open;
        this.case.rotation.y = -0.55 * closed;
        const { point, t } = this.focus;
        const px = this.pointer.x * 0.35;
        this.camera.position.set(px + point.x * t * 0.9, 1.75 + this.pointer.y * 0.2 + (point.y - 1.75) * t * 0.7, this.base.d * (1 - t * 0.48));
        this.look.set(point.x * t * 0.85, this.base.look + (point.y - this.base.look) * t * 0.85, 0);
    }
}

const LOUPES = {
    handle: { offset: [0.6, 0.45, 1.5], fov: 36 },
    divider: { offset: [0.35, 0.3, 1.5], fov: 34 },
    wheel: { offset: [0.7, 0.16, 1.2], fov: 26 },
    latch: { offset: [1.35, 0.35, 0.95], fov: 30 },
};

export class LoupeView extends View {
    constructor(el, { host, anchor }) {
        super(el, { fov: LOUPES[anchor].fov });
        this.host = host;
        this.anchor = anchor;
        this.offset = new THREE.Vector3(...LOUPES[anchor].offset);
        this.backdrop = new THREE.Color('#ecebe8');
    }

    async prepare() {
        this.scene = this.host.scene; // built and compiled by the host
        this.ready = true;
    }

    update(time) {
        this.host.anchorPosition(this.anchor, this.look);
        this.camera.position.copy(this.look).add(this.offset);
        this.camera.position.x += Math.sin(time * 0.5) * 0.12;
    }

    draw(renderer) {
        this.scene.background = this.backdrop;
        super.draw(renderer);
        this.scene.background = null;
    }
}
