import * as THREE from 'three';

/** Leader lines from the round close-ups to their point on the 3D case, plus click-to-zoom. */
export function initDetails(view, loupes) {
    const wide = matchMedia('(min-width: 44.01rem)');
    const stage = document.querySelector('[data-interior]');
    const svg = stage.querySelector('[data-leaders]');
    const buttons = [...stage.querySelectorAll('[data-detail]')];
    const NS = 'http://www.w3.org/2000/svg';
    const point = new THREE.Vector3();
    let active = null;

    const leaders = buttons.map((button) => {
        const line = svg.appendChild(document.createElementNS(NS, 'line'));
        const dot = svg.appendChild(document.createElementNS(NS, 'circle'));
        dot.setAttribute('r', 5);
        return { name: button.dataset.detail, loupe: button.querySelector('.loupe'), line, dot };
    });

    const select = (name) => {
        active = active === name ? null : name;
        buttons.forEach((b) => b.setAttribute('aria-pressed', b.dataset.detail === active));
        stage.classList.toggle('is-focused', active !== null);
        view.setFocus(active);
        // Beside the model, the other details step aside; below it, they can stay.
        loupes.forEach((l) => { l.hidden = wide.matches && active !== null && l.anchor !== active; });
        if (active && !wide.matches) view.el.scrollIntoView({ block: 'center', behavior: 'smooth' });
    };
    view.el.addEventListener('click', () => active && select(active));
    buttons.forEach((b) => b.addEventListener('click', () => select(b.dataset.detail)));
    addEventListener('keydown', (e) => e.key === 'Escape' && active && select(active));

    return () => {
        if (!view.visible || !view.ready || !svg.clientWidth) return;
        const s = stage.getBoundingClientRect();
        svg.style.opacity = active ? 0 : Math.max(0, view.open * 4 - 3);
        for (const { name, loupe, line, dot } of leaders) {
            const p = view.project(view.anchorPosition(name, point));
            const c = loupe.getBoundingClientRect();
            const cx = c.left - s.left + c.width / 2;
            const cy = c.top - s.top + c.height / 2;
            const a = Math.atan2(p.y - cy, p.x - cx);
            line.setAttribute('x1', cx + (Math.cos(a) * c.width) / 2);
            line.setAttribute('y1', cy + (Math.sin(a) * c.width) / 2);
            line.setAttribute('x2', p.x);
            line.setAttribute('y2', p.y);
            dot.setAttribute('cx', p.x);
            dot.setAttribute('cy', p.y);
        }
    };
}
