import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { quality } from '../core/quality.js';
import { noise, noiseMap } from './noise.js';

/**
 * Reflective ground. The mirrored image is blurred more the further it is from
 * the object it belongs to, and broken up by noise so it reads as wet tarmac
 * (wet = 1) or polished stone (wet = 0).
 */
export function mirrorFloor({ size = 80, color = '#0d1016', haze = '#6b5a58', strength = 0.8, wet = 1, fade = [10, 38], tile = 0, dissolve = false }) {
    const floor = new Reflector(new THREE.PlaneGeometry(size, size), {
        textureWidth: quality.reflection,
        textureHeight: quality.reflection,
        multisample: 0,
        color,
        shader: {
            name: 'MirrorFloor',
            uniforms: {
                color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null },
                haze: { value: null }, strength: { value: 0 }, wet: { value: 0 }, fade: { value: null }, tile: { value: 0 }, dissolve: { value: 0 }, noiseMap: { value: null },
            },
            vertexShader: /* glsl */ `
                uniform mat4 textureMatrix; varying vec4 vUv; varying vec3 vWorld;
                void main(){
                    vUv = textureMatrix * vec4(position, 1.0);
                    vWorld = (modelMatrix * vec4(position, 1.0)).xyz;
                    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
                }`,
            fragmentShader: /* glsl */ `
                uniform vec3 color, haze; uniform sampler2D tDiffuse; uniform float strength, wet, tile, dissolve; uniform vec2 fade;
                varying vec4 vUv; varying vec3 vWorld;
                ${noise}
                void main(){
                    vec2 uv = vUv.xy / vUv.w;
                    float dist = length(vWorld.xz - cameraPosition.xz);
                    float rough = fbm(vWorld.xz * vec2(0.55, 0.8) + 60.0);
                    float fine = vnoise(vWorld.xz * 26.0 + 900.0);
                    uv += (vec2(fine, vnoise(vWorld.zx * 22.0 + 700.0)) - 0.5) * 0.0022 * wet;
                    float spread = mix(0.006, 0.01 + 0.022 * (1.0 - rough), wet);
                    vec3 sum = vec3(0.0); float total = 0.0;
                    for (int i = -4; i <= 4; i++) {
                        float f = float(i);
                        float w = exp(-f * f * 0.12);
                        vec2 o = vec2(0.22 * sin(f * 2.4), f * 0.5) * spread;
                        sum += texture2D(tDiffuse, uv + o).rgb * w; total += w;
                    }
                    vec3 mirror = sum / total;
                    vec3 view = normalize(cameraPosition - vWorld);
                    float fresnel = 0.32 + 0.68 * pow(1.0 - max(view.y, 0.0), 3.0);
                    float puddle = mix(1.0, 0.4 + 0.7 * smoothstep(0.36, 0.6, rough), wet);
                    vec3 base = color * mix(1.0, 0.7 + 0.6 * fine, wet);
                    if (tile > 0.0) {
                        vec2 g = abs(fract(vWorld.xz / tile) - 0.5);
                        base *= 1.0 - 0.22 * smoothstep(0.494, 0.499, max(g.x, g.y));
                    }
                    vec3 c = base + mirror * strength * fresnel * puddle;
                    float far = smoothstep(fade.x, fade.y, dist);
                    c = mix(c, haze, far * (1.0 - dissolve));
                    gl_FragColor = vec4(c, 1.0 - far * dissolve);
                    #include <tonemapping_fragment>
                    #include <colorspace_fragment>
                }`,
        },
    });
    const u = floor.material.uniforms;
    u.noiseMap.value = noiseMap();
    u.haze.value = new THREE.Color(haze);
    u.strength.value = strength;
    u.wet.value = wet;
    u.fade.value = new THREE.Vector2(...fade);
    u.tile.value = tile;
    u.dissolve.value = dissolve ? 1 : 0; // fade to the page behind instead of to a colour
    floor.material.transparent = dissolve;
    floor.rotation.x = -Math.PI / 2;
    return floor;
}

/** Transparent plane that only shows shadows, laid just above a floor. */
export function shadowPlane(size = 14, opacity = 0.4) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.ShadowMaterial({ opacity }));
    m.rotation.x = -Math.PI / 2;
    m.position.y = 0.004;
    m.receiveShadow = true;
    return m;
}

export function keyLight({ color = '#fff', intensity = 3, position, reach = 2.6, near = 1, far = 22, radius = 6 }) {
    const l = new THREE.DirectionalLight(color, intensity);
    l.position.set(...position);
    l.castShadow = true;
    l.shadow.mapSize.setScalar(quality.shadowMap);
    Object.assign(l.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near, far });
    l.shadow.radius = radius;
    l.shadow.normalBias = 0.02;
    return l;
}
