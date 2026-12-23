import * as THREE from 'three';
import { fuselage } from '../scene/textures.js';
import { bake, mesh } from './bake.js';

/** Twin-engine airliner, about 14 units long, nose towards -x. */
export function airliner({ tailColor = '#16243c' } = {}) {
    const group = new THREE.Group();
    const skin = new THREE.MeshStandardMaterial({ map: fuselage(), metalness: 0.35, roughness: 0.32 });
    const white = new THREE.MeshStandardMaterial({ color: '#e6e9ee', metalness: 0.35, roughness: 0.36, side: THREE.DoubleSide });
    const tail = new THREE.MeshStandardMaterial({ color: tailColor, metalness: 0.3, roughness: 0.35 });
    const gold = new THREE.MeshStandardMaterial({ color: '#c9a26a', metalness: 0.7, roughness: 0.35 });
    const dark = new THREE.MeshStandardMaterial({ color: '#0f1218', metalness: 0.4, roughness: 0.4 });

    const R = 0.86;
    const profile = [[0, 0], [0.16, 0.06], [0.34, 0.24], [0.55, 0.62], [0.74, 1.3], [0.84, 2.1], [R, 3], [R, 9.4], [0.8, 10.6], [0.62, 11.9], [0.36, 13.2], [0.14, 14]];
    const curve = new THREE.CatmullRomCurve3(profile.map(([r, y]) => new THREE.Vector3(r, y, 0)));
    const points = curve.getPoints(70).map((p) => new THREE.Vector2(Math.max(0, p.x), p.y));
    const hullGeometry = new THREE.LatheGeometry(points, 40);
    // Swap u and v so that the window texture runs along the hull.
    const uv = hullGeometry.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getY(i), uv.getX(i));
    const hull = mesh(hullGeometry, skin);
    hull.rotation.set(0, 0, -Math.PI / 2);
    hull.position.x = -7;

    const surface = (points, thickness, material) => {
        const s = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
        return mesh(new THREE.ExtrudeGeometry(s, { depth: thickness, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2 }), material);
    };
    const parts = new THREE.Group();
    for (const s of [-1, 1]) {
        const wing = surface([[-1.5, 0], [1.4, 0], [3.4, 6.3], [2.7, 6.3]], 0.1, white);
        wing.rotation.x = s * (Math.PI / 2 - 0.09);
        wing.position.set(0, -0.42, s * 0.5);
        const tip = surface([[2.75, 0], [3.4, 0], [3.75, 0.72], [3.45, 0.72]], 0.03, tail);
        tip.position.set(0, 0.12, s * 6.8);
        const stab = surface([[4.9, 0], [6.3, 0], [7.1, 2.3], [6.5, 2.3]], 0.05, white);
        stab.rotation.x = s * (Math.PI / 2 - 0.12);
        stab.position.set(0, 0.22, s * 0.2);
        const engine = new THREE.Group();
        const cowl = mesh(new THREE.CylinderGeometry(0.44, 0.33, 1.6, 28, 1, true), white);
        const lip = mesh(new THREE.TorusGeometry(0.43, 0.045, 10, 28), gold, 0, 0.8, 0);
        lip.rotation.x = Math.PI / 2;
        const fan = mesh(new THREE.CircleGeometry(0.42, 28), dark, 0, 0.6, 0);
        fan.rotation.x = -Math.PI / 2;
        const spinner = mesh(new THREE.ConeGeometry(0.12, 0.26, 18), gold, 0, 0.72, 0);
        engine.add(cowl, lip, fan, spinner);
        engine.rotation.z = Math.PI / 2;
        engine.position.set(-0.75, -0.95, s * 2.35);
        parts.add(wing, tip, stab, engine, mesh(new THREE.BoxGeometry(1, 0.4, 0.09), white, -0.2, -0.62, s * 2.35));
    }
    const fin = surface([[4.4, 0.5], [6.4, 0.35], [7.5, 3.3], [6.55, 3.3]], 0.09, tail);
    fin.position.z = -0.045;
    const stripe = surface([[5.85, 1.75], [6.95, 1.75], [7.1, 2.15], [6.02, 2.15]], 0.1, gold);
    stripe.position.z = -0.05;
    const cockpit = mesh(new THREE.SphereGeometry(0.6, 24, 12, 0, Math.PI * 2, 0, 0.95), dark, -6.02, 0.1, 0);
    cockpit.scale.set(1, 1, 0.94);
    cockpit.rotation.z = 0.72;
    parts.add(fin, stripe, cockpit);
    for (const [x, z] of [[-4.7, 0], [0.9, -0.9], [0.9, 0.9]]) {
        parts.add(mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.9, 10), white, x, -1.15, z));
        for (const o of [-0.12, 0.12]) {
            const w = mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.14, 20), dark, x, -1.6, z + o);
            w.rotation.x = Math.PI / 2;
            parts.add(w);
        }
    }
    group.add(hull, bake(parts));
    group.userData.ground = 1.84; // height of the hull's axis above the tarmac
    return group;
}
