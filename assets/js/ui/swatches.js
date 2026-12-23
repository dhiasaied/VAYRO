/** Links every finish picker to the 3D view, the finish label and the add button of its product. */
export function initSwatches(root, views, catalog, bag) {
    root.querySelectorAll('[data-product]').forEach((host) => {
        const picker = host.querySelector('[data-swatches]');
        const label = host.querySelector('[data-finish-name]');
        const view = views.find((v) => host.contains(v.el));
        const current = () => picker.querySelector(':checked').value;
        const apply = () => {
            view?.setFinish(current());
            if (label) label.textContent = catalog.finishes[current()].name;
        };
        picker.addEventListener('change', apply);
        host.querySelector('[data-add]').addEventListener('click', () => bag.add(host.dataset.product, current()));
        // Browsers may restore a different choice when the visitor returns to the page.
        if (picker.querySelector('input').value !== current()) apply();
    });
}
