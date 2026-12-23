export function initJourneys(view, destinations) {
    const buttons = [...document.querySelectorAll('[data-city]')];
    const text = document.querySelector('[data-route]');
    const CRUISE = 870; // km/h, plus half an hour for climb and approach

    const select = (code) => {
        const d = destinations.find((x) => x.code === code);
        const minutes = Math.round(((d.km / CRUISE) * 60 + 30) / 5) * 5;
        buttons.forEach((b) => b.setAttribute('aria-pressed', b.dataset.city === code));
        text.textContent = `Tunis to ${d.city}: ${d.km.toLocaleString('en-US')} km, about ${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, '0')} in a straight line.`;
        view?.select(code);
    };
    buttons.forEach((b) => b.addEventListener('click', () => select(b.dataset.city)));
}
