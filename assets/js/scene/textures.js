import * as THREE from 'three';

const cache = new Map();
const once = (key, make) => cache.get(key) ?? cache.set(key, make()).get(key);

function canvas(w, h, paint) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    paint(c.getContext('2d'), w, h);
    return c;
}

function repeating(c, x = 1, y = x) {
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(x, y);
    t.anisotropy = 4;
    return t;
}

/** Long horizontal scratches, used as a roughness map for brushed metal. */
export const brushed = () => once('brushed', () => repeating(canvas(512, 512, (g, w, h) => {
    g.fillStyle = '#b4b4b4';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 2600; i++) {
        const v = 130 + Math.random() * 110;
        g.fillStyle = `rgba(${v},${v},${v},.16)`;
        g.fillRect(Math.random() * w, Math.random() * h, 1, 40 + Math.random() * 240);
    }
}), 1));

/** Tight over-under weave for the lining. */
export const weave = () => once('weave', () => repeating(canvas(64, 64, (g, w, h) => {
    g.fillStyle = '#777';
    g.fillRect(0, 0, w, h);
    for (let y = 0; y < 8; y++) {
        for (let x = 0; x < 8; x++) {
            const over = (x + y) % 2;
            g.fillStyle = over ? '#b8b8b8' : '#4c4c4c';
            g.fillRect(x * 8 + 1, y * 8 + 1, 6, 6);
        }
    }
}), 14));

/** Pebbled grain: packed cells with dark creases between them. */
export const grain = () => once('grain', () => repeating(canvas(512, 512, (g, w, h) => {
    g.fillStyle = '#2b2b2b';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 5200; i++) {
        const r = 3 + Math.random() * 5;
        const x = Math.random() * w;
        const y = Math.random() * h;
        for (const ox of [0, -w, w]) {
            for (const oy of [0, -h, h]) {
                if (x + ox < -10 || x + ox > w + 10 || y + oy < -10 || y + oy > h + 10) continue;
                const s = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r);
                s.addColorStop(0, 'rgba(225,225,225,.85)');
                s.addColorStop(0.7, 'rgba(140,140,140,.55)');
                s.addColorStop(1, 'rgba(30,30,30,0)');
                g.fillStyle = s;
                g.beginPath();
                g.arc(x + ox, y + oy, r, 0, 7);
                g.fill();
            }
        }
    }
}), 2.2));

export const softDot = () => once('dot', () => new THREE.CanvasTexture(canvas(128, 128, (g) => {
    const s = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    s.addColorStop(0, 'rgba(255,255,255,1)');
    s.addColorStop(0.25, 'rgba(255,255,255,.55)');
    s.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = s;
    g.fillRect(0, 0, 128, 128);
})));

export const badge = () => once('badge', () => {
    const t = new THREE.CanvasTexture(canvas(512, 128, (g, w, h) => {
        g.fillStyle = '#101216';
        g.fillRect(0, 0, w, h);
        g.fillStyle = '#e9d9bf';
        g.font = '74px Marcellus, Georgia, serif';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.letterSpacing = '14px';
        g.fillText('VAYRO', w / 2 + 7, h / 2 + 5);
    }));
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
});

export const gateSign = () => once('sign', () => {
    const t = new THREE.CanvasTexture(canvas(1024, 256, (g, w, h) => {
        g.fillStyle = '#14171c';
        g.fillRect(0, 0, w, h);
        g.fillStyle = '#f0b429';
        g.fillRect(36, 48, 160, 160);
        g.fillStyle = '#14171c';
        g.font = '700 130px Figtree, Arial, sans-serif';
        g.textBaseline = 'middle';
        g.fillText('A', 72, 134);
        g.fillStyle = '#f4f5f6';
        g.font = '600 84px Figtree, Arial, sans-serif';
        g.fillText('Gates 1–24', 240, 132);
        g.strokeStyle = '#f4f5f6';
        g.lineWidth = 16;
        g.beginPath();
        g.moveTo(790, 128);
        g.lineTo(950, 128);
        g.moveTo(890, 68);
        g.lineTo(950, 128);
        g.lineTo(890, 188);
        g.stroke();
    }));
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
});

/** Window row and cheat line for the airliner's fuselage (u runs nose to tail). */
export const fuselage = () => once('fuselage', () => {
    const t = new THREE.CanvasTexture(canvas(2048, 512, (g, w, h) => {
        g.fillStyle = '#eef0f3';
        g.fillRect(0, 0, w, h);
        // The lathe wraps v around the hull: both flanks get a row of windows.
        for (const v of [0.035, 0.465]) {
            g.fillStyle = '#b99a6b';
            g.fillRect(0, v < 0.4 ? h - 14 : h * 0.52, w, 8);
            for (let x = 330; x < 1640; x += 21) {
                g.fillStyle = Math.random() > 0.35 ? '#ffd79a' : '#3a4454';
                g.beginPath();
                g.roundRect(x, h * v - 6, 9, 13, 4);
                g.fill();
            }
        }
    }));
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
});
