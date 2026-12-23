export function initCarousel() {
    const track = document.querySelector('[data-track]');
    const prev = document.querySelector('[data-prev]');
    const next = document.querySelector('[data-next]');
    if (!track || !prev) return;
    const step = () => track.children[1].offsetLeft - track.children[0].offsetLeft;
    const move = (dir) => track.scrollBy({ left: dir * step(), behavior: 'smooth' });
    const sync = () => {
        prev.disabled = track.scrollLeft < 4;
        next.disabled = track.scrollLeft > track.scrollWidth - track.clientWidth - 4;
    };
    prev.addEventListener('click', () => move(-1));
    next.addEventListener('click', () => move(1));
    track.addEventListener('scroll', sync, { passive: true });
    new ResizeObserver(sync).observe(track);
    sync();
}
