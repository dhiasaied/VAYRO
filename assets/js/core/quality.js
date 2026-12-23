// One place that decides how much the device is asked to render.
const coarse = matchMedia('(pointer: coarse)').matches;
const small = Math.min(innerWidth, innerHeight) < 700;
const memory = navigator.deviceMemory ?? 8;
const cores = navigator.hardwareConcurrency ?? 8;
const low = (coarse && small) || memory <= 4 || cores <= 4;

export const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

export const quality = {
    tier: low ? 'low' : 'high',
    maxPixelRatio: low ? 1.5 : 2,
    minPixelRatio: 0.85,
    shadowMap: low ? 1024 : 2048,
    reflection: low ? 384 : 896,
    ribSamples: low ? 5 : 9, // vertices across one rib of a shell
};
