import * as THREE from 'three';
import gsap from 'gsap';
import { reducedMotion } from '../core/quality.js';
import { damp, lerp, range, smooth, stickyProgress } from '../core/math.js';
import { View } from '../core/View.js';
import { airliner } from '../models/Airliner.js';
import { bake, mesh } from '../models/bake.js';
import { Suitcase } from '../models/Suitcase.js';
import { environment } from '../scene/environments.js';
import { keyLight, mirrorFloor, shadowPlane } from '../scene/MirrorFloor.js';
import { sky } from '../scene/sky.js';
import { softDot } from '../scene/textures.js';

/** Sunset apron: a ribbed case in front of a parked airliner and a lit hangar. */
export class HeroView extends View {
    constructor(el, { section, product, finish }) {
        super(el, { fov: 28 });
        this.section = section;
        this.product = product;
        this.finish = finish;
        this.progress = 0;
        this.intro = { t: reducedMotion ? 1 : 0 };
    }

    async build({ renderer }) {
        const { scene } = this;
        scene.environment = environment(renderer, 'dusk');
        scene.environmentIntensity = 0.95;
        scene.fog = new THREE.Fog('#575264', 16, 70);

        this.sky = await sky(renderer, { zenith: '#111c33', mid: '#3a4a68', horizon: '#a5776a', glow: '#f08a52', cloud: '#26324a', sun: [0.12, 0.04, -1], cover: 0.62, warmth: 0.6 });
        scene.add(this.sky, mirrorFloor({ color: '#0a0d14', haze: '#4d4651', strength: 0.62, wet: 1, fade: [18, 52] }), shadowPlane(16, 0.55));

        scene.add(keyLight({ color: '#ffd9b0', intensity: 3.4, position: [5, 7, 5] }));
        const rim = new THREE.DirectionalLight('#9db8ff', 1.6);
        rim.position.set(-6, 4, -3);
        scene.add(rim);

        const plane = airliner();
        plane.position.set(5.2, plane.userData.ground, -21);
        plane.rotation.y = 0.3;
        scene.add(plane);
        this.plane = plane;

        this.hangar();
        this.lights();

        this.case = new Suitcase({ ...this.product, finish: this.finish, bands: 6 });
        this.rig = new THREE.Group();
        this.rig.add(this.case);
        scene.add(this.rig);
        this.glint = new THREE.PointLight('#ffb574', 0, 3);
        this.glint.position.y = 1.3;
        this.rig.add(this.glint);
    }

    /** Glass arches receding on the right, each edged with a strip of light. */
    hangar() {
        const steel = new THREE.MeshStandardMaterial({ color: '#2b303a', metalness: 0.8, roughness: 0.4 });
        const glow = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffbe78').multiplyScalar(2.2) });
        const glass = new THREE.MeshStandardMaterial({ color: '#1a202c', metalness: 0.5, roughness: 0.35, side: THREE.DoubleSide, emissive: '#4a2c14', emissiveIntensity: 0.35 });
        const g = new THREE.Group();
        const R = 7.4;
        for (let i = 0; i < 6; i++) {
            const z = -i * 3.6;
            g.add(mesh(new THREE.TorusGeometry(R, 0.15, 8, 56, Math.PI), steel, 0, 0, z));
            g.add(mesh(new THREE.TorusGeometry(R - 0.16, 0.06, 6, 56, Math.PI), glow, 0, 0, z + 0.14));
        }
        const roof = mesh(new THREE.CylinderGeometry(R + 0.1, R + 0.1, 18, 48, 1, true, -Math.PI / 2, Math.PI), glass, 0, 0, -9);
        roof.rotation.x = -Math.PI / 2;
        g.add(roof);
        for (let i = 1; i < 12; i++) {
            const a = (i / 12) * Math.PI;
            g.add(mesh(new THREE.BoxGeometry(0.07, 0.07, 18), steel, Math.cos(a) * (R - 0.04), Math.sin(a) * (R - 0.04), -9));
        }
        bake(g);
        g.traverse((o) => { o.castShadow = false; });
        g.position.set(11.6, 0, -9);
        g.rotation.y = -0.42;
        this.scene.add(g);
    }

    /** Apron lights and a far skyline, drawn as soft additive points. */
    lights() {
        const points = [];
        const colors = [];
        const put = (x, y, z, c, n = 1) => { points.push(x, y, z); colors.push(...new THREE.Color(c).multiplyScalar(n).toArray()); };
        for (let i = 0; i < 90; i++) put(-42 + Math.random() * 70, 0.25 + Math.random() ** 3 * 2.2, -38 - Math.random() * 6, Math.random() > 0.25 ? '#ffb469' : '#dfe8ff', 0.4 + Math.random() * 0.8);
        for (let i = 0; i < 16; i++) put(-9 - i * 0.55, 0.12, -5 - i * 2.4, '#7fb0ff', 1);
        for (let i = 0; i < 9; i++) put(-16 + i * 4, 4.6, -34, '#ffe0b4', 2.4);
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
        g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
        this.scene.add(new THREE.Points(g, new THREE.PointsMaterial({ size: 0.75, map: softDot(), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })));
    }

    enter() {
        return gsap.to(this.intro, { t: 1, duration: reducedMotion ? 0 : 2.6, ease: 'power3.out' });
    }

    layout() {
        // Beside the headline on wide screens, below it on tall ones.
        const p = this.portrait;
        this.base = p
            ? { x: 0.05, distance: 12, lookX: 0, lookY: 2.55, y: 1.5 }
            : { x: lerp(1.05, 1.75, range(this.aspect, 1.2, 2)), distance: 8.4, lookX: 0, lookY: 1.62, y: 1.25 };
    }

    update(time, dt) {
        const p = (this.progress = damp(this.progress, stickyProgress(this.section), 9, dt));
        const intro = this.intro.t;
        const split = smooth(range(p, 0.08, 0.5)) - smooth(range(p, 0.66, 0.94));
        const { base, camera, rig, pointer } = this;

        this.sky.tick(time);
        this.case.setHandle(smooth(range(intro, 0.35, 1)) * ((this.portrait ? 0.34 : 0.86) - split * (this.portrait ? 0.1 : 0.6)));
        this.case.setSlices(split);
        this.glint.intensity = split * 9;

        rig.position.x = base.x - (this.portrait ? 0 : split * 0.25);
        rig.rotation.y = -0.62 + (1 - intro) * -1.2 + p * 1.5 + (reducedMotion ? 0 : Math.sin(time * 0.35) * 0.05) + pointer.x * 0.12;

        const d = base.distance + (1 - intro) * 2.6 + split * 0.9 - range(p, 0.7, 1) * 0.9;
        camera.position.set(pointer.x * 0.35 - p * 0.9, base.y + pointer.y * 0.18 + p * 0.5, d);
        this.look.set(base.lookX, base.lookY, 0);
    }
}
