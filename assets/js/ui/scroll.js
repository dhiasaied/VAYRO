import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger.js';
import Lenis from 'lenis';
import { reducedMotion } from '../core/quality.js';

gsap.registerPlugin(ScrollTrigger);

/** Smooth scrolling driven by the same clock as GSAP and the renderer. */
export function createScroll() {
    const lenis = reducedMotion ? null : new Lenis({ lerp: 0.11, wheelMultiplier: 0.95 });
    lenis?.on('scroll', ScrollTrigger.update);
    gsap.ticker.lagSmoothing(0);

    const goTo = (target, immediate = false) => {
        const header = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop);
        const full = target.matches('.hero, .explode, .terminal');
        // Lenis subtracts scroll-padding itself; full-screen scenes sit behind the header.
        if (lenis && !immediate) lenis.scrollTo(target, { offset: full ? header : 1, duration: 1.6 });
        else scrollTo(0, target.getBoundingClientRect().top + scrollY - (full ? 0 : header - 1));
    };

    document.addEventListener('click', (e) => {
        const link = e.target.closest('a[href*="#"]');
        if (!link || link.pathname !== location.pathname || e.metaKey || e.ctrlKey) return;
        const target = document.getElementById(link.hash.slice(1));
        if (!target) return;
        e.preventDefault();
        history.pushState(null, '', link.hash);
        goTo(target);
        target.tabIndex = -1;
        target.focus({ preventScroll: true });
    });
    return { lenis, goTo };
}

export function heroCopy() {
    const section = document.querySelector('.hero');
    if (!section || reducedMotion) return;
    gsap.timeline({ scrollTrigger: { trigger: section, start: 'top top', end: 'bottom bottom', scrub: 0.4 } })
        .to('[data-hero-first]', { autoAlpha: 0, y: -60, duration: 0.18 }, 0.06)
        .fromTo('[data-hero-second]', { autoAlpha: 0, y: 50 }, { autoAlpha: 1, y: 0, duration: 0.2 }, 0.3)
        .to({}, { duration: 0.5 }, 0.5);
}

export function heroIntro() {
    if (reducedMotion || !document.querySelector('.hero')) return;
    gsap.from('.hero h1 span, .hero__copy:first-child > p, .hero__copy:first-child > .button', { y: 40, opacity: 0, duration: 1.2, stagger: 0.09, ease: 'power3.out', delay: 0.15, clearProps: 'all' });
}
