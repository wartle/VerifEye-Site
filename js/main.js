/* SiteStamp GPS Camera — site behaviour. Plain JS, no dependencies. */
(function () {
    'use strict';

    var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    /* --- sticky header state --- */
    var header = document.querySelector('.header');
    if (header) {
        var onScroll = function () {
            header.classList.toggle('is-scrolled', window.scrollY > 8);
        };
        onScroll();
        window.addEventListener('scroll', onScroll, { passive: true });
    }

    /* --- mobile nav --- */
    var burger = document.querySelector('.hamburger');
    if (burger && header) {
        burger.addEventListener('click', function () {
            var open = header.classList.toggle('is-open');
            burger.setAttribute('aria-expanded', open ? 'true' : 'false');
        });
        header.querySelectorAll('.nav a').forEach(function (a) {
            a.addEventListener('click', function () {
                header.classList.remove('is-open');
                burger.setAttribute('aria-expanded', 'false');
            });
        });
    }

    /* --- reveal on scroll --- */
    var reveals = document.querySelectorAll('.reveal');
    if (reveals.length) {
        if (reduced || !('IntersectionObserver' in window)) {
            reveals.forEach(function (el) { el.classList.add('is-visible'); });
        } else {
            var io = new IntersectionObserver(function (entries) {
                entries.forEach(function (e) {
                    if (e.isIntersecting) {
                        e.target.classList.add('is-visible');
                        io.unobserve(e.target);
                    }
                });
            }, { rootMargin: '0px 0px -12% 0px', threshold: 0.12 });
            reveals.forEach(function (el) { io.observe(el); });
        }
    }

    /* --- scroll-driven hero: writes --p (0 → 1) on .hero --- */
    var hero = document.querySelector('.hero');
    if (hero && !reduced) {
        var raf = null;
        var update = function () {
            raf = null;
            var rect = hero.getBoundingClientRect();
            var travel = rect.height * 0.85;
            var p = Math.min(1, Math.max(0, (-rect.top + window.innerHeight * 0.35) / travel));
            hero.style.setProperty('--p', p.toFixed(4));
        };
        var request = function () { if (raf === null) raf = window.requestAnimationFrame(update); };
        update();
        window.addEventListener('scroll', request, { passive: true });
        window.addEventListener('resize', request);
    }

    /* --- one FAQ answer open at a time --- */
    var faq = document.querySelector('.faq');
    if (faq) {
        var items = faq.querySelectorAll('details');
        items.forEach(function (d) {
            d.addEventListener('toggle', function () {
                if (!d.open) return;
                items.forEach(function (o) { if (o !== d) o.open = false; });
            });
        });
    }
})();
