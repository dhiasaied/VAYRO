import * as THREE from 'three';
import gsap from 'gsap';
import { DragSpin } from '../core/DragSpin.js';
import { damp } from '../core/math.js';
import { View } from '../core/View.js';
import { mesh } from '../models/bake.js';
import { Suitcase } from '../models/Suitcase.js';
import { environment } from '../scene/environments.js';
import { keyLight, mirrorFloor } from '../scene/MirrorFloor.js';

const matte = (color, roughness = 0.95) => new THREE.MeshStandardMaterial({ color, roughness });

/** Curved paper sweep: floor and wall without a visible corner. */
function sweep(color) {
    const s = new THREE.Shape();
    s.moveTo(9, 0);
    s.lineTo(-2.4, 0);
    s.absarc(-2.4, 1.6, 1.6, -Math.PI / 2, -Math.PI, true);
    s.lineTo(-4, 14);
    const pts = s.getPoints(18);
    const g = new THREE.BufferGeometry();
    const pos = [];
    const idx = [];
    pts.forEach((p, i) => {
        pos.push(-16, p.y, p.x, 16, p.y, p.x);
        if (i) idx.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2 - 1, i * 2 + 1, i * 2);
    });
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, matte(color));
    m.material.side = THREE.DoubleSide;
    m.receiveShadow = true;
    return m;
}

const SETS = {
    linen: { env: 'studio', light: 1.5, build: (s) => s.add(sweep('#d8d0c4')) },
    chalk: { env: 'studio', light: 1.6, build: (s) => s.add(sweep('#e8e3da'), mesh(new THREE.BoxGeometry(3.4, 0.22, 2.2), matte('#f1ede5'), 0, 0.11, 0)), lift: 0.22 },
    // Louvred daylight: real slats between the lamp and the wall.
    shutter: {
        env: 'studio', light: 4.6, ambient: 0.32,
        build: (s) => {
            s.add(sweep('#a49a89'), mesh(new THREE.BoxGeometry(3, 0.34, 2), matte('#b9af9e'), 0, 0.17, 0));
            for (let i = 0; i < 7; i++) {
                const slat = mesh(new THREE.BoxGeometry(0.3, 9, 0.05), matte('#444'), -4.6 + i * 0.62, 4, 4.4);
                slat.rotation.z = -0.32;
                slat.material.colorWrite = false;
                slat.material.depthWrite = false;
                s.add(slat);
            }
        },
        lift: 0.34,
    },
    halo: {
        env: 'studio', light: 1.7,
        build: (s) => {
            const plaster = matte('#d3d3d2');
            s.add(sweep('#c3c4c5'));
            const ring = mesh(new THREE.TorusGeometry(2.05, 0.2, 24, 80), plaster, 0, 1.75, -1.5);
            const plinth = mesh(new THREE.CylinderGeometry(1.7, 1.7, 0.2, 72), plaster, 0, 0.1, 0);
            const step = mesh(new THREE.CylinderGeometry(2.3, 2.3, 0.09, 72), plaster, 0, 0.045, 0);
            s.add(ring, plinth, step);
        },
        lift: 0.2,
    },
    black: {
        env: 'night', light: 3, ambient: 1.4,
        build: (s) => {
            s.background = new THREE.Color('#0a0c10');
            s.add(mirrorFloor({ size: 40, color: '#07080b', strength: 0.45, wet: 0, fade: [8, 15], dissolve: true }));
        },
    },
    sand: {
        env: 'studio', light: 1.7,
        build: (s) => {
            s.add(sweep('#d9c2a4'));
            const slab = mesh(new THREE.BoxGeometry(5, 9, 0.3), matte('#e6d3b8'), -2.6, 2.4, -2.2);
            slab.rotation.z = -0.5;
            const slab2 = mesh(new THREE.BoxGeometry(4, 9, 0.3), matte('#cdb291'), 3.2, 2.4, -2.6);
            slab2.rotation.z = 0.42;
            s.add(slab, slab2);
        },
    },
};

/** A product on its own small set, posed the way the catalogue asks for. */
export class StudioView extends View {
    constructor(el, { product, finishes, finish, set, clip, pose = product.pose, drag = false, interactive = false }) {
        super(el, { clip, fov: 24 });
        Object.assign(this, { product, finishes, finishKey: finish ?? product.finishes[0], set: SETS[set ?? product.set], pose, interactive });
        this.hover = 0;
        this.state = { open: 0, handle: 1, explode: 0 };
        this.spin = drag ? new DragSpin(el, { tilt: interactive ? 0.5 : 0 }) : null;
        if (interactive) this.camera.far = 60;
        const card = el.closest('[data-card]') ?? el;
        card.addEventListener('pointerenter', () => { this.over = true; });
        card.addEventListener('pointerleave', () => { this.over = false; });
    }

    build({ renderer }) {
        const { scene, product, set } = this;
        scene.environment = environment(renderer, set.env);
        scene.environmentIntensity = set.ambient ?? 0.62;
        set.build(scene);
        scene.add(keyLight({ intensity: set.light, position: [-4.2, 6.5, 6.5], reach: 4 }));

        const make = (finish, options = {}) => new Suitcase({ ...product, finish: this.finishes[finish], ...options });
        this.rig = new THREE.Group();
        this.rig.position.y = set.lift ?? 0;
        scene.add(this.rig);
        this.case = make(this.finishKey, { interior: this.interactive || this.pose === 'open' });
        this.rig.add(this.case);

        if (this.pose === 'pair') {
            this.second = make(product.companion);
            this.case.position.set(-0.92, 0, 0);
            this.second.position.set(0.95, 0, -0.35);
            this.case.rotation.y = -0.42;
            this.second.rotation.y = -0.62;
            this.rig.add(this.second);
        } else if (this.pose === 'open') {
            // Lying on its back with the lid raised.
            this.case.body.position.y = 0;
            this.case.rotation.x = -Math.PI / 2;
            this.case.position.y = this.case.d + 0.02;
            this.state.open = 0.62;
            this.state.handle = 0;
            this.case.setOpen(this.state.open);
        }
        [this.case, this.second].forEach((c) => c?.setHandle(this.state.handle * 0.72));
    }

    setFinish(key) {
        this.finishKey = key;
        if (!this.case) return; // not built yet: build() reads finishKey
        // A quick half turn hides the colour change.
        gsap.timeline()
            .to(this, { hover: this.hover + 0.6, duration: 0.22, ease: 'power2.in' })
            .add(() => this.case.setFinish(this.finishes[key]))
            .to(this, { hover: this.over ? 1 : 0, duration: 0.7, ease: 'power3.out' });
    }

    animate(values) {
        gsap.to(this.state, {
            ...values, duration: 1.4, ease: 'power3.inOut', overwrite: true,
            onUpdate: () => {
                this.case.setOpen(this.state.open);
                this.case.setHandle(this.state.handle * 0.72);
                this.case.setExplode(this.state.explode);
            },
        });
    }

    layout() {
        const tall = this.product.size.height / 25;
        const wide = this.pose === 'pair' ? 4.2 : this.pose === 'open' ? 4.4 : 2.5;
        const need = Math.max(tall + 1.75, wide / Math.min(1.35, this.aspect), this.interactive ? tall + 2 : 0);
        this.distance = need / (2 * Math.tan((this.camera.fov * Math.PI) / 360));
        this.center = this.pose === 'open' ? 0.95 : (tall + 0.75) / 2 + (this.set.lift ?? 0);
        this.raise = this.pose === 'open' ? 4.6 : 0.75;
    }

    update(time, dt) {
        if (!gsap.isTweening(this)) this.hover = damp(this.hover, this.over ? 1 : 0, 5, dt);
        this.spin?.update(dt);
        const start = this.pose === 'pair' ? 0 : this.pose === 'open' ? -0.7 : -0.55;
        const { open, explode } = this.state;
        const spread = this.interactive ? Math.max(open, explode) : 0;
        this.rig.rotation.y = start + this.hover * 0.42 + (this.spin?.angle ?? 0) + (this.interactive ? spread * 0.35 * (open > explode ? 1 : -1) : 0);
        const shift = this.interactive ? open * this.case.w * 0.45 : 0;
        this.case.position.x = this.pose === 'pair' ? this.case.position.x : this.pose === 'open' ? 0.45 : shift;
        const d = this.distance * (1 + spread * 0.42 - this.hover * 0.03);
        const pitch = this.spin?.pitch ?? 0;
        this.camera.position.set(0, Math.max(0.3, this.center + this.raise + pitch * 5), d);
        this.look.set(0, this.center, 0);
    }
}
