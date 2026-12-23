import * as THREE from 'three';
import { quality } from './quality.js';

/**
 * One WebGL canvas shared by every 3D view on the page. The canvas follows the
 * viewport; each view is drawn into the rectangle of its own DOM element with
 * a scissor test, so views scroll with the page like any other element.
 */
export class Stage {
    constructor(canvas) {
        this.canvas = canvas;
        this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
        this.renderer.setClearColor(0x000000, 0);
        this.renderer.setScissorTest(true);
        // Checking every program is slow, so it is limited to Symfony's debug mode.
        this.renderer.debug.checkShaderErrors = 'debug' in document.documentElement.dataset;
        this.renderer.outputColorSpace = THREE.SRGBColorSpace;
        this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
        this.renderer.shadowMap.enabled = true;
        this.renderer.shadowMap.type = THREE.PCFShadowMap;
        this.pixelRatio = Math.min(devicePixelRatio, quality.maxPixelRatio);
        this.views = [];
        this.pointer = new THREE.Vector2();
        this.frames = 0;
        this.slow = 0;
        this.fast = 0;

        addEventListener('pointermove', (e) => {
            if (e.pointerType === 'touch') return;
            this.pointer.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
        }, { passive: true });
        addEventListener('resize', () => this.resize());
        canvas.addEventListener('webglcontextlost', (e) => e.preventDefault());
        this.resize();
    }

    add(view) {
        this.views.push(view);
        return view;
    }

    resize() {
        this.width = this.canvas.clientWidth;
        this.height = this.canvas.clientHeight;
        this.renderer.setPixelRatio(this.pixelRatio);
        this.renderer.setSize(this.width, this.height, false);
    }

    /** Trades resolution for frame rate when frames are consistently late. */
    adapt(ms) {
        if (document.hidden || ms > 250) return;
        this.slow = ms > 24 ? this.slow + 1 : Math.max(0, this.slow - 1);
        this.fast = ms < 17.5 ? this.fast + 1 : 0;
        if (this.slow > 40 && this.pixelRatio > quality.minPixelRatio) {
            this.pixelRatio = Math.max(quality.minPixelRatio, this.pixelRatio * 0.82);
            this.slow = 0;
            this.resize();
        }
    }

    render(time, delta) {
        const { renderer, height, width } = this;
        this.adapt(delta * 1000);
        this.canvas.style.transform = `translate3d(0,${scrollY}px,0)`;

        renderer.setScissor(0, 0, width, height);
        renderer.setViewport(0, 0, width, height);
        renderer.setClearColor(0x000000, 0); // a view's own background colour would stick otherwise
        renderer.clear();

        const dt = Math.min(delta, 0.05);
        for (const view of this.views) {
            const r = view.el.getBoundingClientRect();
            let { left, right, top, bottom } = r;
            if (view.clip) {
                const c = view.clip.getBoundingClientRect();
                left = Math.max(left, c.left);
                right = Math.min(right, c.right);
                top = Math.max(top, c.top);
                bottom = Math.min(bottom, c.bottom);
            }
            left = Math.max(0, left);
            right = Math.min(width, right);
            top = Math.max(0, top);
            bottom = Math.min(height, bottom);
            view.visible = right - left > 1 && bottom - top > 1;
            if (!view.visible || !view.ready || view.hidden) continue;

            view.frame(r, time, dt, this);
            renderer.setViewport(r.left, height - r.bottom, r.width, r.height);
            renderer.setScissor(left, height - bottom, right - left, bottom - top);
            view.draw(renderer);
        }
        this.frames++;
    }
}
