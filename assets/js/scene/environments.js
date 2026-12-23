import * as THREE from 'three';

/**
 * Image-based lighting without image files: each environment is a small room of
 * glowing panels that is pre-filtered once for reflections.
 * Panel: [colour, intensity, position, size]; panels always face the centre.
 */
const presets = {
    dusk: {
        room: ['#26344d', '#121721'],
        panels: [
            ['#ffdcb8', 12, [9, 1.5, 2], [3, 9]],
            ['#ffc79c', 6, [7, 0.5, -8], [9, 3]],
            ['#a9c1ee', 5, [-9, 4, 5], [5, 9]],
            ['#ffffff', 9, [2.5, 9, 4], [3, 7]],
            ['#ffe3c4', 6, [-3, 2, 10], [1.6, 9]],
        ],
    },
    studio: {
        room: ['#c9c8c5', '#8d8b87'],
        panels: [
            ['#ffffff', 9, [-8, 4, 5], [4, 9]],
            ['#ffffff', 7, [8, 3, 3], [2, 9]],
            ['#ffffff', 7, [0, 9, 2], [8, 5]],
            ['#3a3936', 1, [4, 1, 9], [3, 9]],
            ['#2e2d2b', 1, [-3, 0, 10], [2, 9]],
        ],
    },
    night: {
        room: ['#0d1420', '#05080d'],
        panels: [
            ['#ffffff', 15, [-7, 4, 6], [2, 10]],
            ['#ffe2bd', 12, [9, 3, 2], [2.2, 10]],
            ['#c5d6ff', 9, [0, 9, -2], [9, 2.4]],
            ['#ffffff', 5, [2, 2, 10], [1, 8]],
            ['#7f95bf', 4, [-9, 0, -5], [4, 8]],
        ],
    },
    terminal: {
        room: ['#8fa3b8', '#4a525c'],
        panels: [
            ['#eaf3ff', 8, [-3, 4, -9], [15, 7]],
            ['#ffffff', 6, [9, 5, 2], [3, 8]],
            ['#ffe9cc', 7, [2, 9, 3], [9, 2]],
            ['#ffffff', 7, [-8, 2, 6], [2, 9]],
            ['#262c34', 1, [3, 1, 9], [4, 8]],
        ],
    },
};

const cache = new Map();

export function environment(renderer, name) {
    if (cache.has(name)) return cache.get(name);
    const { room, panels } = presets[name];
    const scene = new THREE.Scene();
    const made = [];
    const basic = (color, intensity, side) => {
        const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(intensity), side });
        made.push(m);
        return m;
    };
    const box = new THREE.BoxGeometry(30, 24, 30);
    const [top, bottom] = room;
    scene.add(new THREE.Mesh(box, [top, top, top, bottom, top, top].map((c) => basic(c, 1, THREE.BackSide))));
    for (const [color, intensity, position, [w, h]] of panels) {
        const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), basic(color, intensity, THREE.DoubleSide));
        mesh.position.set(...position);
        mesh.lookAt(0, 0, 0);
        made.push(mesh.geometry);
        scene.add(mesh);
    }
    const pmrem = new THREE.PMREMGenerator(renderer);
    const tone = renderer.toneMapping;
    renderer.toneMapping = THREE.NoToneMapping;
    const { texture } = pmrem.fromScene(scene, 0.015);
    renderer.toneMapping = tone;
    pmrem.dispose();
    box.dispose();
    made.forEach((m) => m.dispose());
    cache.set(name, texture);
    return texture;
}
