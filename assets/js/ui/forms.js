/** Sends a form as JSON and shows the server's field errors next to the fields. */
export async function submitJson(form, url, data) {
    const button = form.querySelector('[type=submit]');
    const show = (errors) => {
        form.querySelectorAll('[data-error]').forEach((p) => {
            const field = form.elements[p.dataset.error];
            p.textContent = errors[p.dataset.error] ?? '';
            p.id ||= `error-${p.dataset.error}-${Math.random().toString(36).slice(2, 7)}`;
            if (!field) return;
            field.setAttribute('aria-invalid', p.textContent !== '');
            field.setAttribute('aria-describedby', p.id);
        });
        const first = Object.keys(errors).map((k) => form.elements[k]).find(Boolean);
        first?.focus();
    };
    button.disabled = true;
    try {
        const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(data) });
        const body = await res.json().catch(() => ({}));
        button.disabled = false;
        if (res.status === 422) {
            show(body.errors ?? {});
            return null;
        }
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        show({});
        return body;
    } finally {
        button.disabled = false;
    }
}

export function initContact() {
    const form = document.querySelector('[data-contact]');
    if (!form) return;
    const status = form.querySelector('[data-status]');
    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        status.textContent = '';
        try {
            const ok = await submitJson(form, '/api/messages', Object.fromEntries(new FormData(form)));
            if (!ok) return;
            form.reset();
            status.textContent = 'Message sent. We will write back soon.';
        } catch {
            status.textContent = 'The message could not be sent. Check your connection and try again.';
        }
    });
}
