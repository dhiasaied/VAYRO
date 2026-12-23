import * as THREE from 'three';

/**
 * Runs a fragment shader once and returns the result as a texture. Costly
 * procedural surfaces are baked while loading instead of being evaluated for
 * every pixel of every frame. The shader receives vUv and writes linear colour.
 */
export async function bakeShader(renderer, { width, height, uniforms = {}, fragmentShader }) {
    const target = new THREE.WebGLRenderTarget(width, height, {
        type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: true,
        minFilter: THREE.LinearMipmapLinearFilter, wrapS: THREE.RepeatWrapping, anisotropy: 4,
    });
    const material = new THREE.ShaderMaterial({
        uniforms, fragmentShader, depthTest: false,
        vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    });
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
    quad.frustumCulled = false;
    const camera = new THREE.Camera();
    // Other scenes keep drawing while the shader compiles, so the target is only set when needed.
    renderer.setRenderTarget(target);
    const compiled = renderer.compileAsync(quad, camera);
    renderer.setRenderTarget(null);
    await compiled;
    renderer.setScissorTest(false);
    renderer.setRenderTarget(target);
    renderer.render(quad, camera);
    renderer.setRenderTarget(null);
    renderer.setScissorTest(true);
    quad.geometry.dispose();
    material.dispose();
    return target.texture;
}
