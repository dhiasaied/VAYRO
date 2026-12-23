import './styles/app.css';
import gsap from 'gsap';
import { Stage } from './js/core/Stage.js';
import { Bag } from './js/ui/bag.js';
import { initCarousel } from './js/ui/carousel.js';
import { initDetails } from './js/ui/details.js';
import { initContact } from './js/ui/forms.js';
import { initHeader } from './js/ui/header.js';
import { initJourneys } from './js/ui/journeys.js';
import { createScroll, heroCopy, heroIntro } from './js/ui/scroll.js';
import { initSwatches } from './js/ui/swatches.js';
import { initViewer } from './js/ui/viewer.js';
import { createViews } from './js/views/index.js';

const root = document.documentElement;
const catalog = JSON.parse(document.getElementById('catalog').textContent);
const { lenis, goTo } = createScroll();
const bag = new Bag(catalog, lenis);
initHeader(lenis);
initContact();
initCarousel();

const nextFrame = () => new Promise((r) => { setTimeout(r, 0); });

let connected = false;
/** Wires the controls that work with or without the 3D views. */
function connect(views, terminal) {
    if (connected) return;
    connected = true;
    initSwatches(document, views, catalog, bag);
    initJourneys(terminal, catalog.destinations);
}

async function start3D() {
    const stage = new Stage(document.querySelector('[data-canvas]'));
    const { views, named } = createViews(catalog);
    views.forEach((v) => stage.add(v));
    connect(views, named.terminal);
    const updateLeaders = named.interior ? initDetails(named.interior, views.filter((v) => v.host)) : null;
    if (named.viewer) initViewer(named.viewer);

    // Canvas textures use the brand fonts, so wait for them, but never for long.
    await Promise.race([
        Promise.all([document.fonts.load('74px Marcellus'), document.fonts.load('600 84px Figtree')]),
        new Promise((r) => { setTimeout(r, 2500); }),
    ]);

    // Scenes on screen are built behind the loader, the others right after it.
    const bar = document.querySelector('[data-loader-bar]');
    const near = views.filter((v) => {
        const r = v.el.getBoundingClientRect();
        return r.bottom > 0 && r.top < innerHeight;
    });
    for (const [i, view] of near.entries()) {
        bar.style.transform = `scaleX(${(i + 0.4) / near.length})`;
        await nextFrame();
        await view.prepare(stage);
    }
    bar.style.transform = 'scaleX(1)';

    gsap.ticker.add((time, delta) => {
        lenis?.raf(time * 1000);
        stage.render(time, delta / 1000);
        updateLeaders?.();
    });
    window.__vayro = { stage, views, named, lenis, bag };

    root.classList.remove('is-loading');
    named.hero?.enter();
    heroIntro();

    buildRest(stage, views);
}

/** Builds the remaining scenes in idle time, always the scene closest to the viewport first. */
async function buildRest(stage, views) {
    const distance = (view) => {
        const r = view.el.getBoundingClientRect();
        return Math.max(0, r.top - innerHeight, -r.bottom) + Math.max(0, r.left - innerWidth) / 10;
    };
    for (;;) {
        const waiting = views.filter((v) => !v.ready && !v.failed && (!v.host || v.host.ready));
        if (!waiting.length) break;
        await new Promise((r) => { (window.requestIdleCallback ?? setTimeout)(r, { timeout: 300 }); });
        const next = waiting.reduce((a, b) => (distance(b) < distance(a) ? b : a));
        try {
            await next.prepare(stage);
        } catch (error) {
            next.failed = true; // its section keeps the plain background
            console.error(error);
        }
    }
    root.classList.add('is-ready');
}

heroCopy();
if (location.hash) {
    const target = document.getElementById(location.hash.slice(1));
    if (target) goTo(target, true);
}

try {
    await start3D();
} catch (error) {
    // Without WebGL the shop still works: text, prices, bag and forms.
    console.error(error);
    if (!window.__vayro) lenis && gsap.ticker.add((time) => lenis.raf(time * 1000));
    root.classList.add('no-gl');
    root.classList.remove('is-loading');
    connect([], null);
    const note = document.createElement('p');
    note.className = 'gl-notice';
    note.textContent = 'The 3D views could not start in this browser. Everything else on the page still works.';
    document.querySelector('main').prepend(note);
}
