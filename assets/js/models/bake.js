import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** Merges a group's static meshes into one mesh per material to save draw calls. */
export function bake(group) {
    group.updateMatrixWorld(true);
    const inverse = group.matrixWorld.clone().invert();
    const byMaterial = new Map();
    const parts = [];
    group.traverse((o) => o.isMesh && parts.push(o));
    for (const mesh of parts) {
        const g = mesh.geometry.clone();
        // Merging needs either all or no indices; indexed geometry takes far less memory.
        if (!g.index) g.setIndex(Array.from({ length: g.attributes.position.count }, (_, i) => i));
        for (const name of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(name)) g.deleteAttribute(name);
        g.clearGroups();
        g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inverse, mesh.matrixWorld));
        if (!byMaterial.has(mesh.material)) byMaterial.set(mesh.material, []);
        byMaterial.get(mesh.material).push(g);
    }
    group.clear();
    for (const [material, list] of byMaterial) {
        const mesh = new THREE.Mesh(mergeGeometries(list), material);
        mesh.castShadow = mesh.receiveShadow = true;
        group.add(mesh);
        list.forEach((g) => g.dispose());
    }
    return group;
}

export function mesh(geometry, material, x = 0, y = 0, z = 0) {
    const m = new THREE.Mesh(geometry, material);
    m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = true;
    return m;
}
