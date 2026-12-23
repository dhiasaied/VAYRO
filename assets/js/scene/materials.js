import * as THREE from 'three';
import { badge, brushed, grain, weave } from './textures.js';

const cache = new Map();
const once = (key, make) => cache.get(key) ?? cache.set(key, make()).get(key);

const recipes = {
    metal: { metalness: 1, roughness: 0.42 },
    gloss: { metalness: 0.05, roughness: 0.34, clearcoat: 1, clearcoatRoughness: 0.12 },
    leather: { metalness: 0, roughness: 0.58, clearcoat: 0.25, clearcoatRoughness: 0.5 },
};

/** A fresh shell material, so that one case can change colour on its own. */
export function shellMaterial(finish) {
    const m = new THREE.MeshPhysicalMaterial({ side: THREE.DoubleSide });
    applyFinish(m, finish);
    return m;
}

export function applyFinish(material, finish) {
    Object.assign(material, { clearcoat: 0, clearcoatRoughness: 0 }, recipes[finish.kind]);
    material.color.set(finish.color);
    material.roughnessMap = finish.kind === 'metal' ? brushed() : null;
    material.bumpMap = finish.kind === 'leather' ? grain() : null;
    material.bumpScale = 1.4;
    material.needsUpdate = true;
}

const std = (key, options) => once(key, () => new THREE.MeshStandardMaterial(options));

export const materials = {
    steel: () => std('steel', { color: '#d9dadd', metalness: 1, roughness: 0.2 }),
    frame: () => std('frame', { color: '#c4c6ca', metalness: 1, roughness: 0.3 }),
    brass: () => std('brass', { color: '#b98d4c', metalness: 1, roughness: 0.28 }),
    black: () => std('black', { color: '#121316', metalness: 0.1, roughness: 0.48 }),
    rubber: () => std('rubber', { color: '#17181a', metalness: 0, roughness: 0.82 }),
    grip: () => std('grip', { color: '#1b1a1a', roughness: 0.6, bumpMap: grain(), bumpScale: 0.8 }),
    lining: () => std('lining', { color: '#34363b', roughness: 0.86, bumpMap: weave(), bumpScale: 0.7, side: THREE.DoubleSide }),
    panel: () => std('panel', { color: '#44464c', roughness: 0.8, bumpMap: weave(), bumpScale: 0.7 }),
    webbing: () => std('webbing', { color: '#1d1f22', roughness: 0.75, bumpMap: weave(), bumpScale: 1.2 }),
    linen: () => std('linen', { color: '#ece8e0', roughness: 0.95 }),
    badge: () => std('badge', { map: badge(), metalness: 0.35, roughness: 0.35 }),
};
