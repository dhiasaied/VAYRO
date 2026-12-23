import * as THREE from 'three';

/** Base class for a scene bound to a DOM element. Subclasses implement build() and update(). */
export class View {
    constructor(el, { clip = null, fov = 30 } = {}) {
        this.el = el;
        this.clip = clip;
        this.ready = false;
        this.visible = false;
        this.scene = new THREE.Scene();
        this.camera = new THREE.PerspectiveCamera(fov, 1, 0.1, 120);
        this.look = new THREE.Vector3();
        this.pointer = new THREE.Vector2();
        this.size = { width: 0, height: 0 };
    }

    /**
     * Builds the scene, then compiles its shaders without blocking the page.
     * The view is drawn once both are done.
     */
    async prepare(stage) {
        await this.build(stage);
        const { renderer } = stage;
        const passes = [renderer.compileAsync(this.scene, this.camera)];
        // Reflections are drawn to a texture and need their own shader variants.
        this.scene.traverse((o) => {
            if (!o.isReflector) return;
            renderer.setRenderTarget(o.getRenderTarget());
            passes.push(renderer.compileAsync(this.scene, this.camera));
            renderer.setRenderTarget(null);
        });
        await Promise.all(passes);
        this.ready = true;
    }

    get aspect() {
        return this.size.width / Math.max(1, this.size.height);
    }

    get portrait() {
        return this.aspect < 0.95;
    }

    frame(rect, time, dt, stage) {
        if (rect.width !== this.size.width || rect.height !== this.size.height) {
            this.size = { width: rect.width, height: rect.height };
            this.camera.aspect = this.aspect;
            this.layout();
            this.camera.updateProjectionMatrix();
        }
        this.pointer.lerp(stage.pointer, 1 - Math.exp(-dt * 4));
        this.update(time, dt, stage);
        this.camera.lookAt(this.look);
    }

    draw(renderer) {
        renderer.render(this.scene, this.camera);
    }

    /** Converts a world position to pixels inside this view's element. */
    project(vector) {
        vector.project(this.camera);
        return { x: (vector.x * 0.5 + 0.5) * this.size.width, y: (0.5 - vector.y * 0.5) * this.size.height };
    }

    build() {}
    layout() {}
    update() {}
}
