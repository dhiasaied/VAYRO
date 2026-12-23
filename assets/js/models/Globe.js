import * as THREE from 'three';
import gsap from 'gsap';
import land from '../data/land.js';
import { bakeShader } from '../scene/bakeShader.js';
import { noise, noiseMap } from '../scene/noise.js';
import { softDot } from '../scene/textures.js';

const RAD = Math.PI / 180;

export function toSphere(lat, lon, r = 1) {
    const phi = (90 - lat) * RAD;
    const theta = (lon + 180) * RAD;
    return new THREE.Vector3(-r * Math.sin(phi) * Math.cos(theta), r * Math.cos(phi), r * Math.sin(phi) * Math.sin(theta));
}

function landMask() {
    const c = document.createElement('canvas');
    c.width = 2048;
    c.height = 1024;
    const g = c.getContext('2d');
    g.fillStyle = '#000';
    g.fillRect(0, 0, 2048, 1024);
    g.fillStyle = '#fff';
    for (const rings of land) {
        g.beginPath();
        for (const ring of rings) {
            for (let i = 0; i < ring.length; i += 2) {
                g[i ? 'lineTo' : 'moveTo'](((ring[i] + 180) / 360) * 2048, ((90 - ring[i + 1]) / 180) * 1024);
            }
            g.closePath();
        }
        g.fill('evenodd');
    }
    const t = new THREE.CanvasTexture(c);
    t.anisotropy = 4;
    t.wrapS = THREE.RepeatWrapping;
    return t;
}

/** Colour map of the Earth, painted once from real coastlines. */
export function earthTexture(renderer) {
    // rgb = colour of land, sea and clouds; a = how much the surface glints.
    return bakeShader(renderer, {
        width: 2048, height: 1024, uniforms: { mask: { value: landMask() }, noiseMap: { value: noiseMap() } },
        fragmentShader: /* glsl */ `
            uniform sampler2D mask; varying vec2 vUv;
            ${noise}
            // Noise on the sphere itself, so nothing pinches at the poles.
            float n3(vec3 p){
                float z = floor(p.z), f = p.z - z;
                f = f * f * (3.0 - 2.0 * f);
                return mix(vnoise(p.xy + z * 37.0), vnoise(p.xy + (z + 1.0) * 37.0), f);
            }
            float ball(vec3 p){
                float a = 0.5, s = 0.0;
                for (int i = 0; i < 5; i++) { s += a * n3(p); p = p * 2.03 + 7.3; a *= 0.5; }
                return s;
            }
            void main(){
                float lon = vUv.x * 6.2831853, colat = (1.0 - vUv.y) * 3.1415927;
                vec3 s = vec3(-sin(colat) * cos(lon), cos(colat), sin(colat) * sin(lon)) + 30.0;
                float l = smoothstep(0.35, 0.65, texture2D(mask, vUv).r);
                float lat = abs(vUv.y - 0.5) * 2.0;
                float t = ball(s * 6.0), t2 = ball(s * 17.0);
                float dry = smoothstep(0.42, 0.12, abs(lat - 0.24)) * smoothstep(0.3, 0.6, t);
                vec3 green = mix(vec3(0.035,0.085,0.03), vec3(0.12,0.16,0.06), t2);
                vec3 sand = mix(vec3(0.42,0.30,0.16), vec3(0.62,0.47,0.28), t2);
                vec3 ground = mix(green, sand, clamp(dry * 1.25, 0.0, 1.0));
                ground = mix(ground, vec3(0.82,0.86,0.9), smoothstep(0.74, 0.86, lat + (t - 0.5) * 0.16));
                float shelf = 0.0;
                for (int i = 0; i < 12; i++) { float a = float(i) * 0.5236; shelf += texture2D(mask, vUv + vec2(cos(a), 2.0 * sin(a)) * 0.007).r / 12.0; }
                vec3 sea = mix(vec3(0.006,0.022,0.065), vec3(0.015,0.09,0.16), shelf);
                vec3 c = mix(sea, ground * (0.75 + 0.5 * t2), l);
                float cloud = smoothstep(0.52, 0.76, ball(s * vec3(2.6, 4.2, 2.6) + ball(s * 3.0) * 1.3));
                c = mix(c, vec3(0.8, 0.86, 0.92), smoothstep(0.9, 0.95, vUv.y * 2.0 - 1.0 + (t - 0.5) * 0.12)); // Arctic ice
                gl_FragColor = vec4(mix(c, vec3(0.9), cloud * 0.5), (1.0 - l) * (1.0 - cloud));
            }`,
    });
}

/** Earth with real coastlines, a lit atmosphere and animated flight routes. */
export class Globe extends THREE.Group {
    constructor(albedo, destinations, radius = 1) {
        super();
        this.radius = radius;
        this.spinner = new THREE.Group();
        this.add(this.spinner);
        this.sun = new THREE.Vector3(-0.55, 0.45, 0.75).normalize();
        this.rotationTarget = { x: 0.25, y: 0 };

        const surface = new THREE.ShaderMaterial({
            uniforms: { albedo: { value: albedo }, sun: { value: this.sun } },
            vertexShader: /* glsl */ `
                varying vec2 vUv; varying vec3 vN, vP;
                void main(){ vUv = uv; vN = normalize(mat3(modelMatrix) * normal);
                    vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
            fragmentShader: /* glsl */ `
                uniform sampler2D albedo; uniform vec3 sun; varying vec2 vUv; varying vec3 vN, vP;
                void main(){
                    vec3 n = normalize(vN), v = normalize(cameraPosition - vP);
                    vec4 a = texture2D(albedo, vUv);
                    float d = max(dot(n, sun), 0.0);
                    vec3 col = a.rgb * (0.16 + 2.5 * d);
                    col += a.a * pow(max(dot(n, normalize(sun + v)), 0.0), 70.0) * vec3(1.0, 0.93, 0.82) * 0.9;
                    col += vec3(0.28, 0.55, 1.0) * pow(1.0 - max(dot(n, v), 0.0), 3.0) * (0.35 + 0.9 * d);
                    gl_FragColor = vec4(col, 1.0);
                    #include <tonemapping_fragment>
                    #include <colorspace_fragment>
                }`,
        });
        this.spinner.add(new THREE.Mesh(new THREE.SphereGeometry(radius, 96, 64), surface));

        const air = new THREE.ShaderMaterial({
            transparent: true, side: THREE.BackSide, depthWrite: false, blending: THREE.AdditiveBlending,
            uniforms: { sun: { value: this.sun } },
            vertexShader: 'varying vec3 vN, vP; void main(){ vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position,1.0); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
            fragmentShader: /* glsl */ `
                uniform vec3 sun; varying vec3 vN, vP;
                void main(){ float r = pow(max(-dot(normalize(vN), normalize(cameraPosition - vP)), 0.0), 3.2);
                    gl_FragColor = vec4(vec3(0.35,0.6,1.0) * r * (0.7 + 0.8 * max(dot(normalize(vN), sun), 0.0)) * 2.2, r); }`,
        });
        this.add(new THREE.Mesh(new THREE.SphereGeometry(radius * 1.16, 64, 40), air));

        this.home = destinations.find((d) => d.home);
        this.routes = new Map();
        for (const d of destinations) this.addRoute(d);
    }

    addRoute(d) {
        const r = this.radius;
        const end = toSphere(d.lat, d.lon, r * 1.004);
        const dot = new THREE.Sprite(new THREE.SpriteMaterial({ map: softDot(), color: d.home ? '#fff2da' : '#ffcf87', blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
        dot.scale.setScalar(r * (d.home ? 0.17 : 0.11));
        dot.position.copy(end).multiplyScalar(1.01);
        this.spinner.add(dot);
        if (d.home) return;

        const start = toSphere(this.home.lat, this.home.lon, r * 1.004);
        const angle = start.angleTo(end);
        const points = Array.from({ length: 49 }, (_, i) => {
            const t = i / 48;
            const s = Math.sin(angle);
            const p = start.clone().multiplyScalar(Math.sin((1 - t) * angle) / s).addScaledVector(end, Math.sin(t * angle) / s);
            return p.setLength(r * (1.004 + Math.sin(Math.PI * t) * (0.06 + angle * 0.13)));
        });
        const curve = new THREE.CatmullRomCurve3(points);
        const material = new THREE.ShaderMaterial({
            transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
            uniforms: { time: { value: 0 }, focus: { value: 0 }, offset: { value: Math.random() } },
            vertexShader: 'varying float vT; void main(){ vT = uv.x; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
            fragmentShader: /* glsl */ `
                uniform float time, focus, offset; varying float vT;
                void main(){
                    float head = fract(time * 0.22 + offset);
                    float trail = smoothstep(head - 0.28, head, vT) * step(vT, head);
                    float a = 0.22 + focus * 0.55 + trail * (0.7 + focus);
                    gl_FragColor = vec4(mix(vec3(1.0,0.72,0.36), vec3(1.0,0.93,0.78), trail) * (1.0 + focus * 1.4), a);
                }`,
        });
        const line = new THREE.Mesh(new THREE.TubeGeometry(curve, 64, r * 0.0055, 6), material);
        this.spinner.add(line);
        this.routes.set(d.code, { line, material, dot, d });
    }

    /** Turns the globe so that the middle of the route faces the viewer. */
    select(code, facing = 0) {
        for (const [key, { material, dot }] of this.routes) {
            const on = key === code;
            gsap.to(material.uniforms.focus, { value: on ? 1 : 0, duration: 0.6 });
            gsap.to(dot.scale, { x: this.radius * (on ? 0.26 : 0.11), y: this.radius * (on ? 0.26 : 0.11), duration: 0.6 });
        }
        const route = this.routes.get(code);
        if (!route) return;
        const mid = toSphere(route.d.lat, route.d.lon).add(toSphere(this.home.lat, this.home.lon).multiplyScalar(0.9)).normalize();
        const yaw = -Math.atan2(mid.x, mid.z) + facing;
        const turn = Math.PI * 2;
        const nearest = this.rotationTarget.y + ((((yaw - this.rotationTarget.y) % turn) + turn * 1.5) % turn) - Math.PI;
        gsap.to(this.rotationTarget, { x: Math.asin(mid.y) * 0.75, y: nearest, duration: 1.8, ease: 'power3.inOut', overwrite: true });
    }

    tick(time, drag = 0) {
        for (const { material } of this.routes.values()) material.uniforms.time.value = time;
        this.spinner.rotation.set(this.rotationTarget.x, 0, 0);
        this.spinner.rotateY(this.rotationTarget.y + drag);
    }
}
