import * as THREE from 'three';
import { bakeShader } from './bakeShader.js';
import { noise, noiseMap } from './noise.js';

/** Sky dome with procedural clouds, lit from a warm or cool horizon and baked once. */
export async function sky(renderer, { zenith, mid, horizon, glow, cloud, sun = [0.5, 0.02, -1], cover = 0.5, warmth = 1 }) {
    const c = (v) => ({ value: new THREE.Color(v) });
    const map = await bakeShader(renderer, {
        width: 2048,
        height: 512,
        uniforms: {
            noiseMap: { value: noiseMap() },
            zenith: c(zenith), mid: c(mid), horizon: c(horizon), glow: c(glow), cloud: c(cloud),
            sun: { value: new THREE.Vector3(...sun).normalize() }, cover: { value: cover }, warmth: { value: warmth },
        },
        fragmentShader: /* glsl */ `
            uniform vec3 zenith, mid, horizon, glow, cloud, sun; uniform float cover, warmth; varying vec2 vUv;
            ${noise}
            void main(){
                // Upper hemisphere only: v = 0 at the horizon, 1 overhead.
                float a = vUv.x * 6.2831853, e = vUv.y * 1.5707963;
                vec3 d = vec3(-cos(a) * cos(e), sin(e), sin(a) * cos(e));
                float h = d.y;
                float s = max(dot(d, sun), 0.0);
                float side = pow(s, 3.0);
                vec3 low = mix(mid, horizon, 0.35 + 0.65 * side);
                vec3 c = mix(low, mid, smoothstep(0.0, 0.17, h));
                c = mix(c, zenith, smoothstep(0.1, 0.5, h));
                c += glow * (pow(s, 40.0) * 0.9 + pow(s, 7.0) * 0.22) * warmth;
                vec2 p = d.xz / (h + 0.2) * 1.5 + 40.0;
                float warp = fbm(p * 0.8);
                float n = fbm(p * vec2(0.8, 1.7) + warp * 1.3);
                float under = fbm(p * vec2(0.8, 1.7) + warp * 1.3 - sun.xz * 0.16);
                float m = smoothstep(1.0 - cover, 1.3 - cover, n) * smoothstep(0.0, 0.1, h);
                float edge = clamp((n - under) * 4.0 + 0.3, 0.0, 1.0);
                vec3 lit = mix(cloud, mix(mid * 1.35, glow, side * warmth), edge * (0.3 + 0.7 * side));
                gl_FragColor = vec4(mix(c, lit, m * 0.85), 1.0);
            }`,
    });
    const dome = new THREE.Mesh(
        new THREE.SphereGeometry(70, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2),
        new THREE.MeshBasicMaterial({ map, side: THREE.BackSide, depthWrite: false, fog: false }),
    );
    dome.position.y = -0.4;
    dome.renderOrder = -10;
    // The whole sky drifts very slowly.
    dome.tick = (t) => { dome.rotation.y = Math.sin(t * 0.01) * 0.06; };
    return dome;
}
