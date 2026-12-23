import { submitJson } from './forms.js';

const KEY = 'vayro.bag';
const MAX = 5;
const money = (cents) => `€${(cents / 100).toLocaleString('en-US')}`;

/** Bag kept in localStorage. Prices shown here are recalculated by the server on order. */
export class Bag {
    constructor(catalog, lenis) {
        this.catalog = catalog;
        this.lenis = lenis;
        this.dialog = document.querySelector('[data-bag]');
        this.form = this.dialog.querySelector('[data-order]');
        this.done = this.dialog.querySelector('[data-order-done]');
        this.items = this.load();

        document.querySelector('[data-bag-open]').addEventListener('click', () => this.open());
        this.dialog.querySelector('[data-bag-close]').addEventListener('click', () => this.dialog.close());
        this.dialog.addEventListener('click', (e) => e.target === this.dialog && this.dialog.close());
        this.dialog.addEventListener('close', () => this.lenis?.start());
        this.dialog.addEventListener('click', (e) => {
            const step = e.target.closest('[data-step]');
            if (step) this.change(Number(step.dataset.index), Number(step.dataset.step));
        });
        this.form.addEventListener('submit', (e) => {
            e.preventDefault();
            this.order();
        });
        this.render();
    }

    load() {
        try {
            const saved = JSON.parse(localStorage.getItem(KEY)) ?? [];
            return saved.filter((i) => this.product(i.slug)?.finishes.includes(i.finish) && i.quantity > 0 && i.quantity <= MAX);
        } catch {
            return [];
        }
    }

    product(slug) {
        return this.catalog.products.find((p) => p.slug === slug);
    }

    open() {
        this.lenis?.stop();
        this.dialog.showModal();
    }

    add(slug, finish) {
        const line = this.items.find((i) => i.slug === slug && i.finish === finish);
        if (line) line.quantity = Math.min(MAX, line.quantity + 1);
        else this.items.push({ slug, finish, quantity: 1 });
        this.done.hidden = true;
        this.save();
        this.open();
    }

    change(index, by) {
        const line = this.items[index];
        line.quantity = Math.min(MAX, line.quantity + by);
        if (line.quantity < 1) this.items.splice(index, 1);
        this.save();
        const again = this.dialog.querySelector(`[data-index="${index}"][data-step="${by}"]:not([disabled])`);
        (again ?? this.dialog.querySelector('[data-bag-close]')).focus();
    }

    save() {
        try {
            localStorage.setItem(KEY, JSON.stringify(this.items));
        } catch { /* private mode: the bag lasts until the page is closed */ }
        this.render();
    }

    render() {
        const count = this.items.reduce((n, i) => n + i.quantity, 0);
        const badge = document.querySelector('[data-bag-count]');
        badge.hidden = !count;
        badge.textContent = count;
        document.querySelector('[data-bag-open]').setAttribute('aria-label', `Open bag, ${count} item${count === 1 ? '' : 's'}`);

        const list = this.dialog.querySelector('[data-bag-lines]');
        // Every value below comes from the catalogue, never from user input.
        list.innerHTML = this.items.map((item, i) => {
            const p = this.product(item.slug);
            const f = this.catalog.finishes[item.finish];
            return `<li>
                <span class="bag__chip" style="--c:${f.color}"></span>
                <div>${p.name}<small>${f.name}</small></div>
                <span class="price">${money(p.price * item.quantity)}</span>
                <div class="stepper">
                    <button class="icon-button" type="button" data-index="${i}" data-step="-1" aria-label="Remove one ${p.name}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 12h10"/></svg></button>
                    <output>${item.quantity}</output>
                    <button class="icon-button" type="button" data-index="${i}" data-step="1" ${item.quantity >= MAX ? 'disabled' : ''} aria-label="Add one ${p.name}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 12h10M12 7v10"/></svg></button>
                </div></li>`;
        }).join('');
        this.dialog.querySelector('[data-bag-total]').textContent = money(this.items.reduce((n, i) => n + this.product(i.slug).price * i.quantity, 0));
        this.form.hidden = !count;
        this.dialog.querySelector('[data-bag-empty]').hidden = count > 0 || !this.done.hidden;
    }

    async order() {
        const { name, email } = Object.fromEntries(new FormData(this.form));
        try {
            const order = await submitJson(this.form, '/api/orders', { name, email, items: this.items });
            if (!order) return;
            this.items = [];
            this.done.textContent = `Order ${order.reference} is recorded, ${money(order.total)} in total. Thank you.`;
            this.done.hidden = false;
            this.save();
            this.form.reset();
            this.done.focus();
        } catch {
            this.form.querySelector('[data-error=items]').textContent = 'The order could not be sent. Check your connection and try again.';
        }
    }
}
