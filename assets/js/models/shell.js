import * as THREE from 'three';

/**
 * Builds one half of a suitcase shell: a box that is open at z = 0, rounded on
 * every other edge and pressed with ribs. Vertex rows are placed where they are
 * needed (corners and ribs) instead of being spread evenly.
 *
 * bands > 1 returns the shell cut into that many horizontal slices.
 */
export function shellGeometry({
    width, height, depth, radius,
    ribs = null, // { count, depth, groove, samples }
    inset = 0,
    bands = 1,
    keep = null, // (x, y, z) => boolean, used for the corner guards
}) {
    const hx = width / 2 - inset;
    const hy = height / 2 - inset;
    const d = depth - inset;
    const r = Math.max(0.02, radius - inset);
    const corner = 6;

    const arc = (i) => r * Math.tan((Math.PI / 4) * (i / corner));
    const axis = (h, mids) => {
        const inner = h - r;
        const out = [];
        for (let i = corner; i > 0; i--) out.push(-inner - arc(i));
        for (const m of mids) out.push(m);
        for (let i = 1; i <= corner; i++) out.push(inner + arc(i));
        return out;
    };
    const even = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);

    // Rib centres: grooves sit between ribs and never reach the rounded corners.
    const span = hx - r;
    const pitch = ribs ? (2 * span) / ribs.count : 1;
    const sidePitch = pitch;
    const sideCount = ribs ? Math.max(1, Math.floor((d - r - 0.1) / sidePitch)) : 0;
    const sideStart = ribs ? (d - r + 0.1 - sideCount * sidePitch) / 2 + 0.02 : 0;
    const dip = (v, p) => {
        const t = Math.abs(v / p - Math.round(v / p)) * p; // distance to the nearest groove line
        return -ribs.depth * Math.exp(-((t / ribs.groove) ** 2));
    };
    const pressX = (x) => (ribs && Math.abs(x) <= span + 1e-4 ? dip(x + span, pitch) : 0);
    const pressZ = (z) => (ribs && z >= sideStart - pitch * 0.4 && z <= sideStart + sideCount * sidePitch + pitch * 0.4
        ? dip(z - sideStart, sidePitch) : 0);

    const breaks = even(-hy, hy, bands).slice(1, -1);
    const xs = axis(hx, even(-span, span, ribs ? ribs.count * ribs.samples : 8));
    const ys = axis(hy, [...even(-hy + r, hy - r, 14), ...breaks].sort((a, b) => a - b));
    const zs = [...even(0, d - r, ribs ? sideCount * ribs.samples + 4 : 6), ...Array.from({ length: corner }, (_, i) => d - r + arc(i + 1))];

    const slope = (press, v) => (ribs ? (press(v + 1e-3) - press(v - 1e-3)) / 2e-3 : 0);

    const positions = [];
    const normals = [];
    const uvs = [];
    const triangles = [];
    const lookup = new Map();
    const inner = new THREE.Vector3();
    const n = new THREE.Vector3();
    const p = new THREE.Vector3();

    const vertex = (x, y, z) => {
        const key = `${Math.round(x * 1e4)},${Math.round(y * 1e4)},${Math.round(z * 1e4)}`;
        const known = lookup.get(key);
        if (known !== undefined) return known;
        inner.set(THREE.MathUtils.clamp(x, -hx + r, hx - r), THREE.MathUtils.clamp(y, -hy + r, hy - r), Math.min(z, d - r));
        n.set(x, y, z).sub(inner).normalize();
        p.copy(inner).addScaledVector(n, r);
        const press = pressX(x) * (1 - n.x * n.x) + pressZ(z) * n.x * n.x;
        p.addScaledVector(n, press);
        const index = positions.length / 3;
        positions.push(p.x, p.y, p.z);
        // Exact normal of the pressed surface. Averaging face normals would make
        // the long, thin triangles between two ribs shimmer.
        const across = n.x * n.x;
        const nx = n.x - slope(pressX, x) * (1 - across);
        const nz = n.z - slope(pressZ, z) * across;
        const length = Math.hypot(nx, n.y, nz);
        normals.push(nx / length, n.y / length, nz / length);
        // Box-style mapping keeps the brushing vertical on every face.
        uvs.push(Math.abs(n.x) > 0.7 ? p.z : p.x, Math.abs(n.y) > 0.7 ? p.z : p.y);
        lookup.set(key, index);
        return index;
    };

    const face = (us, vs, place, flip) => {
        for (let i = 0; i < us.length - 1; i++) {
            for (let j = 0; j < vs.length - 1; j++) {
                const c = [[us[i], vs[j]], [us[i + 1], vs[j]], [us[i + 1], vs[j + 1]], [us[i], vs[j + 1]]].map(([u, v]) => place(u, v));
                if (keep && !c.every((q) => keep(...q))) continue;
                const y = (c[0][1] + c[2][1]) / 2;
                const band = Math.min(bands - 1, Math.max(0, Math.floor(((y + hy) / (2 * hy)) * bands)));
                const [a, b, e, f] = c.map((q) => vertex(...q));
                triangles.push(flip ? [band, a, e, b, a, f, e] : [band, a, b, e, a, e, f]);
            }
        }
    };
    face(xs, ys, (x, y) => [x, y, d], false);
    face(zs, ys, (z, y) => [hx, y, z], true);
    face(zs, ys, (z, y) => [-hx, y, z], false);
    face(xs, zs, (x, z) => [x, hy, z], true);
    face(xs, zs, (x, z) => [x, -hy, z], false);

    const all = new THREE.BufferGeometry();
    all.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    all.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    all.setIndex(triangles.flatMap((t) => t.slice(1)));
    all.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    if (bands === 1) return [all];

    return Array.from({ length: bands }, (_, band) => {
        const g = new THREE.BufferGeometry();
        for (const name of ['position', 'normal', 'uv']) g.setAttribute(name, all.getAttribute(name));
        g.setIndex(triangles.filter((t) => t[0] === band).flatMap((t) => t.slice(1)));
        return g;
    });
}

export function roundedRect(w, h, r) {
    const s = new THREE.Shape();
    const x = w / 2;
    const y = h / 2;
    s.moveTo(-x + r, -y);
    s.lineTo(x - r, -y).absarc(x - r, -y + r, r, -Math.PI / 2, 0);
    s.lineTo(x, y - r).absarc(x - r, y - r, r, 0, Math.PI / 2);
    s.lineTo(-x + r, y).absarc(-x + r, y - r, r, Math.PI / 2, Math.PI);
    s.lineTo(-x, -y + r).absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5);
    return s;
}

/** Rectangular ring that follows the seam of the case. */
export function frameGeometry(width, height, radius, band, thickness) {
    const shape = roundedRect(width, height, radius);
    shape.holes.push(roundedRect(width - band * 2, height - band * 2, Math.max(0.02, radius - band)));
    const g = new THREE.ExtrudeGeometry(shape, {
        depth: thickness, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 2, curveSegments: 10,
    });
    return g;
}
