import { ExplodeView } from './ExplodeView.js';
import { HeroView } from './HeroView.js';
import { InteriorView, LoupeView } from './InteriorView.js';
import { StudioView } from './StudioView.js';
import { TerminalView } from './TerminalView.js';

/** Creates one view per [data-view] element, in page order. */
export function createViews(catalog) {
    const product = (slug) => catalog.products.find((p) => p.slug === slug);
    const { finishes } = catalog;
    const cabin = product('meridian-cabin');
    const views = [];
    const named = {};
    const section = (el) => el.closest('[data-section]');

    const factories = {
        hero: (el) => new HeroView(el, { section: section(el), product: cabin, finish: finishes.champagne }),
        line: (el) => {
            const line = catalog.lines.find((l) => l.slug === el.dataset.line);
            return new StudioView(el, { product: product(line.lead), finishes, finish: line.finish, set: line.set, pose: 'stand', drag: true });
        },
        explode: (el) => {
            const layers = [...document.querySelectorAll('[data-layers] li')];
            return new ExplodeView(el, {
                section: section(el), product: cabin, finish: finishes.champagne,
                onProgress: (p) => layers.forEach((li, i) => li.classList.toggle('is-on', p > 0.14 + i * 0.14)),
            });
        },
        interior: (el) => new InteriorView(el, { section: el, product: cabin, finish: finishes.graphite }),
        loupe: (el) => new LoupeView(el, { host: named.interior, anchor: el.dataset.anchor }),
        product: (el) => new StudioView(el, { product: product(el.dataset.slug), finishes, clip: el.closest('[data-track]') }),
        terminal: (el) => new TerminalView(el, { section: section(el), product: cabin, finish: finishes.champagne, destinations: catalog.destinations }),
        viewer: (el) => {
            const p = product(el.dataset.slug);
            return new StudioView(el, { product: p, finishes, pose: p.pose === 'pair' ? 'pair' : 'stand', set: 'chalk', drag: true, interactive: true });
        },
    };

    document.querySelectorAll('[data-view]').forEach((el) => {
        const type = el.dataset.view;
        const view = factories[type](el);
        named[type] ??= view;
        views.push(view);
    });
    return { views, named };
}
