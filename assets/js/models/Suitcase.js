import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { quality } from '../core/quality.js';
import { smooth, clamp } from '../core/math.js';
import { applyFinish, materials, shellMaterial } from '../scene/materials.js';
import { bake, mesh } from './bake.js';
import { frameGeometry, shellGeometry } from './shell.js';

const CM = 1 / 25; // scene units per centimetre
const cache = new Map();
const cached = (key, make) => cache.get(key) ?? cache.set(key, make()).get(key);
const box = (w, h, d, r = 0.02) => new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.01, h / 2.01, d / 2.01));

const STYLES = {
    ribbed: { radius: 0.17, ribs: { pitch: 0.105, depth: 0.026, groove: 0.021 } },
    panel: { radius: 0.2, ribs: { pitch: 0.23, depth: 0.034, groove: 0.03 } },
    leather: { radius: 0.15, ribs: null },
};

/**
 * A fully parametric case. The body splits at z = 0 into a back half (wheels,
 * handles, latches) and a front half hinged on its left edge.
 *
 *   setOpen(0..1)     swings the front half open like a book
 *   setSlices(0..1)   separates the shell into horizontal bands (needs bands > 1)
 *   setExplode(0..1)  pulls shells, liners and frame apart along the depth
 *   setHandle(0..1)   extends the telescopic handle
 *   setFinish(f)      recolours the shell
 */
export class Suitcase extends THREE.Group {
    constructor({ size, style = 'ribbed', finish, bands = 1, interior = false }) {
        super();
        const w = (this.w = size.width * CM);
        const h = (this.h = size.height * CM);
        const d = (this.d = (size.depth * CM) / 2);
        this.style = style;
        this.shell = shellMaterial(finish);
        this.wheelHeight = 0.2;

        this.body = new THREE.Group();
        this.body.position.y = h / 2 + this.wheelHeight;
        this.add(this.body);

        this.back = new THREE.Group();
        this.hinge = new THREE.Group();
        this.hinge.position.x = -w / 2;
        this.front = new THREE.Group();
        this.front.position.x = w / 2;
        this.hinge.add(this.front);
        this.body.add(this.back, this.hinge);

        this.halves = [this.half(1, bands, interior), this.half(-1, bands, interior)];
        this.front.add(this.halves[0].root);
        this.back.add(this.halves[1].root);
        this.hardware();
        this.telescope();
        this.setHandle(0);
    }

    /** side 1 = front half, -1 = back half (the same shell turned around). */
    half(side, bands, interior) {
        const { w, h, d } = this;
        const { radius, ribs } = STYLES[this.style];
        const root = new THREE.Group();
        if (side < 0) root.rotation.y = Math.PI;

        const span = w - radius * 2;
        const count = ribs ? Math.round(span / ribs.pitch) : 0;
        const key = [this.style, w, h, d].join();
        const geometries = cached(`shell:${key}:${bands}`, () => shellGeometry({
            width: w, height: h, depth: d, radius, bands,
            ribs: ribs && { count, depth: ribs.depth, groove: ribs.groove, samples: Math.round((quality.ribSamples * ribs.pitch) / 0.105) },
        }));
        const shell = new THREE.Group();
        const slices = geometries.map((g) => {
            const m = mesh(g, this.shell);
            shell.add(m);
            return m;
        });

        const trim = new THREE.Group();
        const metal = this.style === 'leather' ? materials.brass() : materials.frame();
        trim.add(mesh(cached(`frame:${key}`, () => frameGeometry(w + 0.016, h + 0.016, radius + 0.008, 0.055, 0.042)), metal, 0, 0, 0.008));
        this.guards(trim, radius, metal);

        const liner = new THREE.Group();
        liner.add(mesh(cached(`liner:${key}`, () => shellGeometry({ width: w, height: h, depth: d, radius, inset: 0.045 })[0]), materials.lining()));
        if (interior) (side > 0 ? this.dividerSide : this.strapSide).call(this, liner);

        const feet = new THREE.Group();
        for (const x of [-1, 1]) feet.add(this.wheel(x * (w / 2 - 0.17), Math.max(0.12, d - 0.17), x * side * 0.5 + 0.35));

        if (side > 0) this.badge(shell);
        if (side > 0 && this.style === 'leather') this.belts(shell, metal);

        bake(trim);
        bake(liner);
        root.add(shell, trim, liner, feet);
        return { root, shell, slices, trim, liner, feet, side };
    }

    /** Eight corner guards, cut from the shell itself so that they always fit. */
    guards(trim, radius, metal) {
        if (this.style === 'panel') return;
        const { w, h, d } = this;
        const reach = radius + 0.012;
        const cut = (sx, sy) => shellGeometry({
            width: w + 0.018, height: h + 0.018, depth: d + 0.009, radius: radius + 0.009,
            keep: (x, y, z) => x * sx > w / 2 - reach && y * sy > h / 2 - reach && z > d - reach,
        })[0];
        for (const sx of [-1, 1]) {
            for (const sy of [-1, 1]) {
                trim.add(mesh(cached(`guard:${this.style}:${w},${h},${d}:${sx}${sy}`, () => cut(sx, sy)), metal));
            }
        }
    }

    badge(shell) {
        const plate = mesh(new THREE.PlaneGeometry(0.34, 0.085), materials.badge(), 0, this.h * 0.36, this.d + 0.0125);
        const back = mesh(box(0.37, 0.115, 0.02, 0.008), materials.steel(), 0, this.h * 0.36, this.d + 0.002);
        this.plate = new THREE.Group();
        this.plate.add(back, plate);
        shell.add(this.plate);
    }

    belts(shell, metal) {
        const { w, h, d } = this;
        const g = new THREE.Group();
        const pocket = mesh(box(w * 0.74, h * 0.4, 0.09, 0.045), this.shell, 0, -h * 0.17, d + 0.02);
        const flap = mesh(box(w * 0.77, h * 0.13, 0.06, 0.03), this.shell, 0, h * 0.055, d + 0.05);
        g.add(pocket, flap);
        for (const x of [-w * 0.24, w * 0.24]) {
            g.add(mesh(box(0.105, h * 0.985, 0.03, 0.014), materials.grip(), x, 0, d + 0.012));
            g.add(mesh(box(0.105, h * 0.42, 0.03, 0.014), materials.grip(), x, -h * 0.17, d + 0.075));
            const buckle = mesh(frameGeometry(0.17, 0.15, 0.03, 0.024, 0.014), metal, x, -h * 0.03, d + 0.088);
            const pin = mesh(box(0.016, 0.13, 0.016, 0.006), metal, x, -h * 0.03, d + 0.11);
            g.add(buckle, pin);
            for (let i = 0; i < 4; i++) {
                const hole = mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.006, 10), metal, x, -h * 0.12 - i * 0.07, d + 0.091);
                hole.rotation.x = Math.PI / 2;
                g.add(hole);
            }
        }
        shell.add(bake(g));
    }

    /** Front half: a zipped divider with two pockets. */
    dividerSide(liner) {
        const { w, h } = this;
        const g = new THREE.Group();
        const z = 0.05;
        g.add(mesh(box(w - 0.16, h - 0.16, 0.05, 0.024), materials.lining(), 0, 0, z));
        const zip = (y, len, z, x = 0) => {
            g.add(mesh(box(len, 0.05, 0.01, 0.004), materials.webbing(), x, y, z - 0.052));
            g.add(mesh(box(len, 0.012, 0.012, 0.004), materials.steel(), x, y, z - 0.055));
            g.add(mesh(box(0.05, 0.026, 0.02, 0.008), materials.steel(), x + len * 0.36, y, z - 0.064));
            g.add(mesh(box(0.02, 0.1, 0.012, 0.006), materials.steel(), x + len * 0.36, y - 0.055, z - 0.066));
        };
        g.add(mesh(box(w - 0.26, h * 0.36, 0.035, 0.016), materials.panel(), 0, h * 0.23, z - 0.028));
        g.add(mesh(box(w - 0.26, h * 0.42, 0.05, 0.022), materials.panel(), 0, -h * 0.21, z - 0.034));
        zip(h * 0.36, w - 0.36, z);
        zip(-h * 0.05, w - 0.36, z - 0.012);
        g.add(mesh(box(0.11, 0.15, 0.03, 0.012), materials.webbing(), 0, h * 0.14, z - 0.06));
        g.add(mesh(box(0.3, 0.13, 0.014, 0.006), materials.grip(), w * 0.24, h * 0.06, z - 0.05));
        liner.add(g);
    }

    /** Back half: packed clothes, crossed straps and a buckle. */
    strapSide(liner) {
        const { w, h, d } = this;
        const g = new THREE.Group();
        for (const [x, y, sw, sh, z, tilt] of [[-w * 0.2, h * 0.19, 0.5, 0.62, 0.17, 0.03], [w * 0.19, h * 0.18, 0.46, 0.6, 0.18, -0.04], [0, -h * 0.02, 0.92, 0.5, 0.22, 0]]) {
            const folded = mesh(box(sw, sh, 0.13, 0.05), materials.linen(), x, y, z);
            folded.rotation.z = tilt;
            g.add(folded);
        }
        g.add(mesh(box(w - 0.18, h * 0.37, 0.12, 0.05), materials.panel(), 0, -h * 0.26, 0.11));
        g.add(mesh(box(w - 0.18, 0.045, 0.03, 0.012), materials.webbing(), 0, -h * 0.085, 0.045));
        g.add(mesh(box(w - 0.34, 0.012, 0.012, 0.005), materials.steel(), 0, -h * 0.13, 0.046));
        const strap = (x1, y1, x2, y2) => {
            const len = Math.hypot(x2 - x1, y2 - y1);
            const m = mesh(box(0.075, len, 0.014, 0.006), materials.webbing(), (x1 + x2) / 2, (y1 + y2) / 2, 0.035);
            m.rotation.z = Math.atan2(y2 - y1, x2 - x1) - Math.PI / 2;
            g.add(m);
        };
        const rx = w / 2 - 0.11;
        const ry = h / 2 - 0.13;
        strap(-rx, ry, 0, 0);
        strap(rx, ry, 0, 0);
        strap(-rx, -ry, 0, 0);
        strap(rx, -ry, 0, 0);
        g.add(mesh(box(0.17, 0.25, 0.05, 0.022), materials.black(), 0, 0, 0.02));
        g.add(mesh(box(0.1, 0.1, 0.02, 0.008), materials.steel(), 0, 0.02, -0.004));
        liner.add(g);
    }

    /** Spinner: housing, fork and a double wheel. */
    wheel(x, z, yaw) {
        const pivot = new THREE.Group();
        pivot.position.set(x, -this.h / 2, z);
        const base = bake(new THREE.Group().add(
            mesh(box(0.25, 0.07, 0.25, 0.03), materials.black(), 0, -0.005, 0),
            mesh(new THREE.CylinderGeometry(0.062, 0.078, 0.03, 20), materials.steel(), 0, -0.046, 0),
        ));
        const fork = new THREE.Group();
        fork.position.y = -this.wheelHeight + 0.082;
        fork.rotation.y = yaw;
        const arm = mesh(box(0.05, 0.12, 0.1, 0.022), materials.black(), 0, 0.034, 0.012);
        const cover = mesh(new THREE.CylinderGeometry(0.094, 0.094, 0.055, 24, 1, false, Math.PI, Math.PI), materials.black(), 0, 0.006, 0);
        cover.rotation.z = Math.PI / 2;
        cover.rotation.y = 0;
        const spin = new THREE.Group();
        for (const s of [-1, 1]) {
            const tyre = mesh(new THREE.TorusGeometry(0.061, 0.021, 10, 28), materials.rubber(), s * 0.05, 0, 0);
            const hub = mesh(new THREE.CylinderGeometry(0.056, 0.056, 0.03, 24), materials.steel(), s * 0.05, 0, 0);
            const cap = mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.042, 14), materials.black(), s * 0.05, 0, 0);
            tyre.rotation.y = Math.PI / 2;
            hub.rotation.z = cap.rotation.z = Math.PI / 2;
            spin.add(tyre, hub, cap);
        }
        fork.add(bake(new THREE.Group().add(arm, cover)), bake(spin));
        pivot.add(base, fork);
        (this.wheels ??= []).push({ fork, spin });
        return pivot;
    }

    /** Latches, carry handles and hinges, all fixed to the back half. */
    hardware() {
        const { w, h } = this;
        const g = new THREE.Group();
        const metal = this.style === 'leather' ? materials.brass() : materials.steel();
        for (const y of [h * 0.27, -h * 0.27]) {
            g.add(mesh(box(0.028, 0.24, 0.17, 0.012), metal, w / 2 + 0.016, y, 0));
            g.add(mesh(box(0.022, 0.15, 0.1, 0.01), materials.black(), w / 2 + 0.032, y - 0.02, 0));
            const key = mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.012, 18), metal, w / 2 + 0.044, y + 0.02, 0);
            key.rotation.z = Math.PI / 2;
            g.add(key, mesh(box(0.012, 0.02, 0.084, 0.005), metal, w / 2 + 0.044, y - 0.066, 0));
        }
        this.latch = g;
        const grip = (length) => {
            const k = new THREE.Group();
            const l = length / 2;
            const curve = new THREE.CatmullRomCurve3([[-l, 0, 0], [-l * 0.86, 0.075, 0], [-l * 0.5, 0.1, 0], [l * 0.5, 0.1, 0], [l * 0.86, 0.075, 0], [l, 0, 0]].map((p) => new THREE.Vector3(...p)));
            const bar = mesh(new THREE.TubeGeometry(curve, 40, 0.026, 12), materials.grip());
            bar.scale.z = 1.7;
            k.add(bar);
            for (const s of [-1, 1]) k.add(mesh(box(0.12, 0.034, 0.12, 0.014), metal, s * l, 0.008, 0));
            return k;
        };
        const side = grip(0.52);
        side.rotation.z = -Math.PI / 2;
        side.position.x = w / 2 + 0.006;
        const top = grip(0.46);
        top.position.set(0, h / 2 + 0.006, -0.02);
        g.add(side, top);
        for (const y of [h * 0.3, 0, -h * 0.3]) {
            const pin = mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.2, 14), metal, -w / 2 - 0.018, y, 0);
            g.add(pin, mesh(box(0.012, 0.18, 0.1, 0.005), metal, -w / 2 - 0.01, y, 0));
        }
        this.back.add(bake(g));
    }

    telescope() {
        const { w, h, d } = this;
        const z = -Math.max(0.1, d - 0.13);
        this.reach = Math.min(0.95, h * 0.4);
        const sleeves = new THREE.Group();
        const stage = new THREE.Group();
        const top = new THREE.Group();
        const x = w * 0.17;
        const L = this.reach / 2 + 0.05;
        for (const s of [-1, 1]) {
            sleeves.add(mesh(box(0.13, 0.03, 0.1, 0.012), materials.black(), s * x, h / 2 + 0.008, z));
            stage.add(mesh(box(0.058, L, 0.04, 0.012), materials.steel(), s * x, -L / 2, 0));
            top.add(mesh(box(0.044, L, 0.028, 0.01), materials.steel(), s * x, -L / 2, 0));
        }
        top.add(mesh(box(x * 2 + 0.12, 0.09, 0.085, 0.036), materials.black(), 0, 0.03, 0));
        top.add(mesh(box(0.12, 0.012, 0.045, 0.005), materials.steel(), 0, 0.077, 0));
        this.stageRod = bake(stage);
        this.topRod = bake(top);
        this.stageRod.position.z = this.topRod.position.z = z;
        this.telescopeGroup = new THREE.Group().add(bake(sleeves), this.stageRod, this.topRod);
        this.back.add(this.telescopeGroup);
    }

    setHandle(t) {
        const base = this.h / 2 + 0.012;
        this.stageRod.position.y = base + (this.reach / 2) * clamp(t * 1.6);
        this.topRod.position.y = base + 0.012 + this.reach * t;
        this.stageRod.visible = t > 0.01;
    }

    setOpen(t) {
        this.hinge.rotation.y = -Math.PI * t;
    }

    setSlices(t) {
        const n = this.halves[0].slices.length;
        for (const half of this.halves) {
            half.slices.forEach((slice, i) => {
                const k = (i - (n - 1) / 2) / n;
                // The middle bands move first, the ends follow.
                const local = smooth(clamp(t * 1.5 - Math.abs(k) * 0.9));
                const dir = i % 2 ? 1 : -1;
                slice.position.set(dir * half.side * 0.17 * local, k * 0.62 * local, 0.2 * local);
                slice.rotation.set(0, dir * half.side * 0.16 * local, 0);
            });
        }
        if (this.plate) {
            const host = this.halves[0].slices[Math.min(n - 1, Math.floor(0.86 * n))];
            this.plate.position.copy(host.position);
            this.plate.rotation.copy(host.rotation);
        }
        const k = smooth(clamp(t * 1.5 - 0.2));
        this.telescopeGroup.position.y = 0.3 * k;
    }

    setExplode(t) {
        for (const { shell, trim, liner, feet } of this.halves) {
            shell.position.z = 1.5 * t;
            feet.position.z = 1.5 * t;
            trim.position.z = 0.3 * t;
            liner.position.z = 0.62 * t;
        }
        this.telescopeGroup.position.z = -0.9 * t;
    }

    /** Rolls the wheels for a distance travelled and points them along the way. */
    roll(distance, heading) {
        for (const { fork, spin } of this.wheels) {
            fork.rotation.y = heading;
            spin.rotation.x = distance / 0.082;
        }
    }

    setFinish(finish) {
        applyFinish(this.shell, finish);
    }
}
