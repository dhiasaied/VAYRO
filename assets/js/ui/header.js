export function initHeader(lenis) {
    const button = document.querySelector('[data-menu]');
    const nav = document.getElementById('nav');
    const toggle = (open) => {
        nav.classList.toggle('is-open', open);
        button.setAttribute('aria-expanded', open);
        lenis?.[open ? 'stop' : 'start']();
    };
    button.addEventListener('click', () => toggle(!nav.classList.contains('is-open')));
    // Capture: the menu must release the scroll before the anchor link uses it.
    nav.addEventListener('click', (e) => e.target.closest('a') && toggle(false), true);
    addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && nav.classList.contains('is-open')) {
            toggle(false);
            button.focus();
        }
    });
    matchMedia('(min-width: 44.01rem)').addEventListener('change', (e) => e.matches && toggle(false));
}
