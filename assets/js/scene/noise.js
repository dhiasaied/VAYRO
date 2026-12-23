import * as THREE from 'three';

let texture;

/** 256 x 256 random values shared by every shader that needs noise. */
export function noiseMap() {
    if (texture) return texture;
    const data = new Uint8Array(256 * 256);
    let seed = 1337;
    for (let i = 0; i < data.length; i++) {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        data[i] = seed >>> 24;
    }
    texture = new THREE.DataTexture(data, 256, 256, THREE.RedFormat);
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.magFilter = texture.minFilter = THREE.LinearFilter;
    texture.unpackAlignment = 1;
    texture.needsUpdate = true;
    return texture;
}

/**
 * Value noise. One filtered lookup replaces four hashes, which keeps the
 * shaders short: Direct3D takes seconds to compile the arithmetic version.
 */
export const noise = /* glsl */ `
uniform sampler2D noiseMap;
float vnoise(vec2 p){
    vec2 i = floor(p), f = p - i;
    f = f * f * (3.0 - 2.0 * f);
    return textureLod(noiseMap, (i + f + 0.5) / 256.0, 0.0).r;
}
float fbm(vec2 p){
    float a = 0.5, s = 0.0;
    for (int i = 0; i < 5; i++) { s += a * vnoise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 17.0; a *= 0.5; }
    return s;
}`;
