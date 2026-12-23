/** Buttons and arrow keys of the product page's 3D viewer. */
export function initViewer(view) {
    const el = view.el;
    const buttons = Object.fromEntries([...el.querySelectorAll('[data-act]')].map((b) => [b.dataset.act, b]));
    const state = { open: 0, handle: 1, explode: 0 };
    for (const [act, button] of Object.entries(buttons)) {
        button.addEventListener('click', () => {
            state[act] = state[act] ? 0 : 1;
            // A case cannot be open and taken apart at the same time.
            if (act === 'open' && state.open) state.explode = 0;
            if (act === 'explode' && state.explode) state.open = 0;
            for (const [k, b] of Object.entries(buttons)) b.setAttribute('aria-pressed', state[k] === 1);
            view.animate({ ...state, explode: state.explode * 0.62 });
        });
    }
    el.addEventListener('keydown', (e) => {
        const dir = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
        if (!dir || e.target !== el) return;
        e.preventDefault();
        view.spin.velocity = dir * 1.6;
    });
}
