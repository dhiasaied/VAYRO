import * as THREE from 'three';
import { DragSpin } from '../core/DragSpin.js';
import { damp, lerp, range, smooth } from '../core/math.js';
import { View } from '../core/View.js';
import { airliner } from '../models/Airliner.js';
import { bake, mesh } from '../models/bake.js';
import { earthTexture, Globe } from '../models/Globe.js';
import { Suitcase } from '../models/Suitcase.js';
import { environment } from '../scene/environments.js';
import { keyLight, mirrorFloor, shadowPlane } from '../scene/MirrorFloor.js';
import { sky } from '../scene/sky.js';
import { gateSign } from '../scene/textures.js';

/** Departure hall: glass wall, parked aircraft, a rolling case and the route globe. */
export class TerminalView extends View {
    constructor(el, { section, product, finish, destinations }) {
        super(el, { fov: 30 });
        Object.assign(this, { section, product, finish, destinations, arrive: 0 });
        this.spin = new DragSpin(el, { sensitivity: 0.006 });
    }

    async build({ renderer }) {
        const { scene } = this;
        scene.environment = environment(renderer, 'terminal');
        scene.environmentIntensity = 0.85;
        this.sky = await sky(renderer, { zenith: '#3f6794', mid: '#86a8c8', horizon: '#dfe4e6', glow: '#fff0d8', cloud: '#aab6c2', sun: [-0.7, 0.3, -1], cover: 0.58, warmth: 0.35 });
        scene.add(this.sky);
        scene.add(mirrorFloor({ color: '#2f3338', haze: '#8d99a3', strength: 0.62, wet: 0, fade: [20, 60], tile: 2.4 }), shadowPlane(22, 0.4));
        scene.add(keyLight({ color: '#fff3e0', intensity: 2.6, position: [-5, 8, 5], reach: 5 }));

        this.hall();
        const plane = airliner({ tailColor: '#1d3157' });
        plane.position.set(-7.5, plane.userData.ground - 0.1, -21);
        plane.rotation.y = 0.5;
        plane.traverse((o) => { o.castShadow = false; });
        scene.add(plane);

        this.case = new Suitcase({ ...this.product, finish: this.finish });
        this.case.setHandle(0.9);
        this.case.rotation.y = -0.5;
        scene.add(this.case);

        this.globe = new Globe(await earthTexture(renderer), this.destinations, 1.25);
        scene.add(this.globe);
        this.stand = this.pedestal();
        scene.add(this.stand);
        if (this.selected) this.select(this.selected); // chosen while the scene was loading
    }

    hall() {
        const steel = new THREE.MeshStandardMaterial({ color: '#30363e', metalness: 0.7, roughness: 0.4 });
        const dark = new THREE.MeshStandardMaterial({ color: '#15181d', metalness: 0.2, roughness: 0.5 });
        const pale = new THREE.MeshStandardMaterial({ color: '#59626c', metalness: 0.4, roughness: 0.5 });
        const lamp = new THREE.MeshBasicMaterial({ color: new THREE.Color('#fff3df').multiplyScalar(2) });
        const g = new THREE.Group();

        // Leaning mullions with slim transoms.
        for (let i = 0; i < 13; i++) {
            const m = mesh(new THREE.BoxGeometry(i % 3 ? 0.12 : 0.42, 11, 0.34), steel, -20 + i * 3.4, 5, -9);
            m.rotation.x = 0.1;
            g.add(m);
        }
        for (const y of [0.3, 3.4, 6.6]) g.add(mesh(new THREE.BoxGeometry(46, 0.12, 0.2), steel, 0, y, -9 + (y - 5) * 0.1));
        // Ceiling beams with light lines.
        for (let i = 0; i < 9; i++) {
            const x = -16 + i * 4.2;
            g.add(mesh(new THREE.BoxGeometry(0.5, 0.4, 20), pale, x, 7.4, -1));
            g.add(mesh(new THREE.BoxGeometry(0.1, 0.03, 20), lamp, x, 7.18, -1));
        }
        // Rows of seats.
        const row = (x, z, n, turn) => {
            const r = new THREE.Group();
            for (let i = 0; i < n; i++) {
                const seat = mesh(new THREE.BoxGeometry(0.62, 0.09, 0.6), dark, i * 0.72, 0.52, 0);
                const back = mesh(new THREE.BoxGeometry(0.62, 0.72, 0.08), dark, i * 0.72, 0.92, -0.32);
                back.rotation.x = -0.18;
                r.add(seat, back, mesh(new THREE.BoxGeometry(0.05, 0.05, 0.5), steel, i * 0.72 - 0.36, 0.78, 0));
            }
            r.add(mesh(new THREE.BoxGeometry(n * 0.72, 0.08, 0.1), steel, (n - 1) * 0.36, 0.42, 0));
            for (const i of [0.2, n - 1.2]) r.add(mesh(new THREE.BoxGeometry(0.08, 0.42, 0.5), steel, i * 0.72, 0.21, 0));
            r.position.set(x, 0, z);
            r.rotation.y = turn;
            g.add(r);
        };
        row(-9.4, -4.2, 6, 0.2);
        row(-10.6, -6.6, 7, 0.2);
        row(5.4, -6.4, 7, -0.16);
        bake(g);
        this.scene.add(g);

        const sign = new THREE.Group();
        const face = new THREE.MeshBasicMaterial({ map: gateSign() });
        sign.add(mesh(new THREE.BoxGeometry(3.7, 1, 0.16), dark), mesh(new THREE.PlaneGeometry(3.6, 0.9), face, 0, 0, 0.085));
        for (const x of [-1.4, 1.4]) sign.add(mesh(new THREE.CylinderGeometry(0.025, 0.025, 3, 8), steel, x, 2, 0));
        this.sign = sign;
        this.scene.add(sign);
    }

    pedestal() {
        const g = new THREE.Group();
        const dark = new THREE.MeshStandardMaterial({ color: '#1b1f25', metalness: 0.8, roughness: 0.28 });
        const steel = new THREE.MeshStandardMaterial({ color: '#c5cad0', metalness: 1, roughness: 0.25 });
        const glow = new THREE.MeshBasicMaterial({ color: new THREE.Color('#8fd4ff').multiplyScalar(1.7) });
        g.add(mesh(new THREE.CylinderGeometry(1.05, 1.2, 0.16, 64), dark, 0, 0.08, 0));
        g.add(mesh(new THREE.CylinderGeometry(0.78, 0.86, 0.14, 64), steel, 0, 0.23, 0));
        const ring = mesh(new THREE.TorusGeometry(0.98, 0.016, 8, 80), glow, 0, 0.17, 0);
        ring.rotation.x = Math.PI / 2;
        ring.castShadow = false;
        g.add(ring);
        return g;
    }

    layout() {
        const p = this.portrait;
        this.base = p
            ? { d: 15.6, look: 3.1, caseX: -1.1, globe: [1.12, 1.75, -0.6], sign: [0, 0, 0] }
            : { d: this.aspect < 1.4 ? 12.4 : 10.2, look: 1.95, caseX: 0.75, globe: [3.35, 2.05, -0.7], sign: [6.3, 4.5, -4.6] };
        this.globe.position.set(...this.base.globe);
        this.stand.position.set(this.base.globe[0], 0, this.base.globe[2]);
        this.sign.position.set(...this.base.sign);
        this.sign.rotation.y = -0.22;
        this.globe.scale.setScalar(p ? 0.72 : 1);
        this.sign.visible = !p; // it would sit behind the city buttons
    }

    select(code) {
        this.spin.angle = 0;
        this.selected = code;
        this.globe?.select(code, this.portrait ? -0.05 : -0.28);
    }

    update(time, dt) {
        const r = this.section.getBoundingClientRect();
        const through = range(-r.top, -innerHeight, r.height);
        this.arrive = damp(this.arrive, smooth(range(through, 0.12, 0.5)), 5, dt);
        this.spin.update(dt);
        this.sky.tick(time);
        this.globe.tick(time, this.spin.angle + Math.sin(time * 0.15) * 0.12);

        const x = lerp(-7.5, this.base.caseX, this.arrive);
        this.case.position.x = x;
        this.case.roll(x * -1, Math.PI / 2 + 0.5);
        this.camera.position.set(lerp(-1.2, 0.5, through) + this.pointer.x * 0.35, 1.75 + this.pointer.y * 0.2, this.base.d);
        this.look.set(lerp(-0.4, 0.2, through), this.base.look, 0);
    }
}
