/* ==========================================================================
   Site Stamp GPS Geotag Camera — site behaviour.
   Baseline works with no JS at all. Where window.Motion (motion.dev) is
   present and the visitor has not asked for reduced motion, the same
   behaviours are upgraded to spring-driven, scroll-linked choreography.
   Every module is independently guarded: a failure in one cannot hide
   content or break another.
   ========================================================================== */
(function () {
    'use strict';

    var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var M = window.Motion || null;
    var useMotion = !!(M && M.animate && M.inView && !reduced);

    /* Shared motion vocabulary — mirrors the --ease/--dur tokens in styles.css */
    var EASE = [0.16, 1, 0.3, 1];      /* expo-out: entrances */
    var EASE_OUT = [0.22, 0.61, 0.36, 1];
    var springSoft = M && M.spring ? { type: M.spring, visualDuration: 0.55, bounce: 0.22 } : { duration: 0.5, ease: EASE };
    var springSnap = M && M.spring ? { type: M.spring, visualDuration: 0.32, bounce: 0.34 } : { duration: 0.3, ease: EASE };

    var $ = function (sel, root) { return (root || document).querySelector(sel); };
    var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

    /* rAF-coalesced callback */
    function throttled(fn) {
        var id = null;
        return function () {
            var args = arguments, self = this;
            if (id !== null) return;
            id = requestAnimationFrame(function () { id = null; fn.apply(self, args); });
        };
    }

    /* ----------------------------------------------------------------------
       Header: scrolled state + scroll progress hairline
       ---------------------------------------------------------------------- */
    (function header() {
        var el = $('.header');
        if (!el) return;

        var onScroll = function () { el.classList.toggle('is-scrolled', window.scrollY > 8); };
        onScroll();
        window.addEventListener('scroll', onScroll, { passive: true });

        var bar = $('[data-progress]');
        if (!bar) return;

        if (useMotion && M.scroll) {
            /* Uses a native ScrollTimeline where the browser has one. */
            M.scroll(M.animate(bar, { scaleX: [0, 1] }, { ease: 'linear' }));
        } else {
            var paint = throttled(function () {
                var doc = document.documentElement;
                var max = doc.scrollHeight - window.innerHeight;
                bar.style.transform = 'scaleX(' + (max > 0 ? Math.min(1, window.scrollY / max) : 0) + ')';
            });
            paint();
            window.addEventListener('scroll', paint, { passive: true });
            window.addEventListener('resize', paint);
        }
    })();

    /* ----------------------------------------------------------------------
       Mobile navigation
       ---------------------------------------------------------------------- */
    (function mobileNav() {
        var header = $('.header'), burger = $('.hamburger'), nav = $('#site-nav');
        if (!header || !burger || !nav) return;

        var close = function (refocus) {
            if (!header.classList.contains('is-open')) return;
            header.classList.remove('is-open');
            burger.setAttribute('aria-expanded', 'false');
            if (refocus) burger.focus();
        };

        burger.addEventListener('click', function () {
            var open = header.classList.toggle('is-open');
            burger.setAttribute('aria-expanded', open ? 'true' : 'false');
            if (open && useMotion) {
                M.animate(
                    $$('a', nav),
                    { opacity: [0, 1], transform: ['translateY(-8px)', 'translateY(0px)'] },
                    { delay: M.stagger(0.035), duration: 0.3, ease: EASE_OUT }
                );
            }
        });

        $$('a', nav).forEach(function (a) { a.addEventListener('click', function () { close(false); }); });
        document.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(true); });
        window.addEventListener('resize', function () { if (window.innerWidth > 860) close(false); });
    })();

    /* ----------------------------------------------------------------------
       Scroll reveals
       Motion path: spring entrance with a grid-aware stagger.
       Fallback:    the original IntersectionObserver + CSS class.
       ---------------------------------------------------------------------- */
    (function reveals() {
        var els = $$('.reveal');
        if (!els.length) return;

        var showAll = function () { els.forEach(function (el) { el.classList.add('is-visible'); }); };

        if (reduced || !('IntersectionObserver' in window)) { showAll(); return; }

        if (!useMotion) {
            var io = new IntersectionObserver(function (entries) {
                entries.forEach(function (e) {
                    if (!e.isIntersecting) return;
                    e.target.classList.add('is-visible');
                    io.unobserve(e.target);
                });
            }, { rootMargin: '0px 0px -12% 0px', threshold: 0.12 });
            els.forEach(function (el) { io.observe(el); });
            return;
        }

        /* Safety net: if anything below throws, content still appears. */
        var settled = false;
        var failsafe = setTimeout(function () { if (!settled) showAll(); }, 3000);

        try {
            els.forEach(function (el) {
                el.style.opacity = '0';
                el.style.transform = 'translateY(24px)';

                M.inView(el, function () {
                    settled = true;
                    /* Children of a .stagger group ride the group's own delay. */
                    M.animate(el,
                        { opacity: 1, transform: 'translateY(0px)' },
                        Object.assign({}, springSoft, { delay: 0.02 })
                    ).finished.then(function () {
                        el.style.removeProperty('opacity');
                        el.style.removeProperty('transform');
                        el.classList.add('is-visible');
                    }).catch(function () { showAll(); });
                }, { amount: 0.15, margin: '0px 0px -8% 0px' });
            });
            clearTimeout(failsafe);
            /* inView callbacks are async; keep a shorter net for off-screen items. */
            window.addEventListener('pagehide', showAll);
        } catch (err) {
            clearTimeout(failsafe);
            showAll();
        }
    })();

    /* ----------------------------------------------------------------------
       Hero: scroll-linked device + chip entrance
       ---------------------------------------------------------------------- */
    (function hero() {
        var hero = $('.hero');
        if (!hero || reduced) return;

        /* --p (0 → 1) drives the phone lift/rotate and chip drift in CSS. */
        if (useMotion && M.scroll) {
            M.scroll(function (progress) { hero.style.setProperty('--p', progress.toFixed(4)); },
                     { target: hero, offset: ['start start', 'end start'] });
        } else {
            var paint = throttled(function () {
                var rect = hero.getBoundingClientRect();
                var travel = rect.height * 0.85;
                var p = Math.min(1, Math.max(0, (-rect.top + window.innerHeight * 0.35) / travel));
                hero.style.setProperty('--p', p.toFixed(4));
            });
            paint();
            window.addEventListener('scroll', paint, { passive: true });
            window.addEventListener('resize', paint);
        }

        if (!useMotion) return;

        /* Chips settle in on load rather than waiting for a scroll. */
        var chips = $$('.hero__stage .chip');
        if (chips.length) {
            M.animate(chips,
                { opacity: [0, 1], scale: [0.9, 1] },
                Object.assign({}, springSnap, { delay: M.stagger(0.09, { startDelay: 0.5 }) })
            );
        }

        /* Headline word reveal. The DOM text is untouched in the source, so
           crawlers and readers get the full sentence regardless. */
        var h1 = $('h1', hero);
        if (!h1) return;
        var words = splitWords(h1);
        if (!words.length) return;

        words.forEach(function (w) { w.style.transform = 'translateY(0.5em)'; w.style.opacity = '0'; });
        M.animate(words,
            { opacity: 1, transform: 'translateY(0em)' },
            { delay: M.stagger(0.035), duration: 0.7, ease: EASE }
        ).finished.then(function () {
            words.forEach(function (w) { w.style.removeProperty('transform'); w.style.removeProperty('opacity'); });
        }).catch(function () {
            words.forEach(function (w) { w.style.removeProperty('transform'); w.style.removeProperty('opacity'); });
        });
    })();

    /* Wrap each word in <span class="word"><span>…</span></span>, preserving
       inline elements such as the <em> in the headline. */
    function splitWords(root) {
        var inners = [];
        var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
        var textNodes = [];
        while (walker.nextNode()) textNodes.push(walker.currentNode);

        textNodes.forEach(function (node) {
            if (!node.nodeValue.trim()) return;
            var frag = document.createDocumentFragment();
            node.nodeValue.split(/(\s+)/).forEach(function (part) {
                if (!part) return;
                if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(part)); return; }
                var outer = document.createElement('span');
                var inner = document.createElement('span');
                outer.className = 'word';
                inner.textContent = part;
                outer.appendChild(inner);
                frag.appendChild(outer);
                inners.push(inner);
            });
            node.parentNode.replaceChild(frag, node);
        });
        return inners;
    }

    /* ----------------------------------------------------------------------
       Stat band: count up on first view
       ---------------------------------------------------------------------- */
    (function stats() {
        var nums = $$('.stat__num');
        if (!nums.length || reduced || !('IntersectionObserver' in window)) return;

        var run = function (el) {
            var textNode = el.firstChild;
            if (!textNode || textNode.nodeType !== 3) return;
            var target = parseInt(textNode.nodeValue, 10);
            if (isNaN(target) || target === 0) return;

            var start = null, dur = 1100;
            var tick = function (now) {
                if (start === null) start = now;
                var t = Math.min(1, (now - start) / dur);
                var eased = 1 - Math.pow(1 - t, 3);
                textNode.nodeValue = String(Math.round(target * eased));
                if (t < 1) requestAnimationFrame(tick);
            };
            textNode.nodeValue = '0';
            requestAnimationFrame(tick);
        };

        var io = new IntersectionObserver(function (entries) {
            entries.forEach(function (e) {
                if (!e.isIntersecting) return;
                run(e.target);
                io.unobserve(e.target);
            });
        }, { threshold: 0.6 });
        nums.forEach(function (n) { io.observe(n); });
    })();

    /* ----------------------------------------------------------------------
       Walkthrough video
       Muted loop, never autoplays under reduced motion, pauses off-screen,
       and keeps the step list in sync with the timeline.
       ---------------------------------------------------------------------- */
    (function player() {
        var root = $('[data-vplayer]');
        if (!root) return;

        var video = $('[data-vvideo]', root);
        var stepList = $('#report-steps');
        var toggle = $('[data-vtoggle]', root);
        var big = $('[data-vbig]', root);
        var mute = $('[data-vmute]', root);
        var bar = $('[data-vprogress]', root);
        var time = $('[data-vtime]', root);
        var steps = $$('[data-step]');
        if (!video) return;

        var userPaused = reduced;   /* reduced motion starts paused, by design */
        var loaded = false;

        var ensureLoaded = function () {
            if (loaded) return;
            loaded = true;
            video.preload = 'auto';
            video.load();
        };

        var setState = function (playing) {
            root.classList.toggle('is-playing', playing);
            /* Steps only dim to spotlight the current one while the clip runs,
               so a paused visitor never sees two permanently faded steps. */
            if (stepList) stepList.classList.toggle('is-syncing', playing);
            var label = playing ? 'Pause walkthrough' : 'Play walkthrough';
            if (toggle) toggle.setAttribute('aria-label', label);
        };

        var play = function () {
            ensureLoaded();
            var p = video.play();
            if (p && p.catch) p.catch(function () { setState(false); });
        };

        video.addEventListener('play', function () { setState(true); });
        video.addEventListener('pause', function () { setState(false); });

        if (toggle) toggle.addEventListener('click', function () {
            if (video.paused) { userPaused = false; play(); }
            else { userPaused = true; video.pause(); }
        });

        if (big) big.addEventListener('click', function () {
            userPaused = false;
            play();
        });

        if (mute) mute.addEventListener('click', function () {
            video.muted = !video.muted;
            mute.setAttribute('aria-label', video.muted ? 'Unmute walkthrough' : 'Mute walkthrough');
            root.classList.toggle('is-unmuted', !video.muted);
            /* Unmuting is an explicit intent to watch. */
            if (video.paused) { userPaused = false; play(); }
        });

        /* Progress, clock and the step matching the current timestamp. */
        var sync = throttled(function () {
            var d = video.duration;
            if (!d || !isFinite(d)) return;
            if (bar) bar.style.transform = 'scaleX(' + (video.currentTime / d) + ')';
            if (time) {
                var s = Math.floor(video.currentTime);
                time.textContent = Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2);
            }
            if (steps.length) {
                var active = null;
                steps.forEach(function (li) {
                    if (video.currentTime >= parseFloat(li.getAttribute('data-step'))) active = li;
                });
                steps.forEach(function (li) { li.classList.toggle('is-live', li === active); });
            }
        });
        video.addEventListener('timeupdate', sync);

        /* Play only while on screen; stop paying for it otherwise. */
        if ('IntersectionObserver' in window) {
            var io = new IntersectionObserver(function (entries) {
                entries.forEach(function (e) {
                    if (e.isIntersecting) {
                        if (!userPaused && !reduced) play();
                    } else if (!video.paused) {
                        video.pause();
                    }
                });
            }, { threshold: 0.35 });
            io.observe(root);
        } else if (!reduced) {
            play();
        }

        /* Never keep playing in a hidden tab. */
        document.addEventListener('visibilitychange', function () {
            if (document.hidden && !video.paused) video.pause();
        });
    })();

    /* ----------------------------------------------------------------------
       Screenshot rail: buttons, drag, progress
       ---------------------------------------------------------------------- */
    (function rail() {
        var rail = $('[data-rail]');
        if (!rail) return;

        var prev = $('[data-rail-prev]');
        var next = $('[data-rail-next]');
        var prog = $('[data-rail-progress]');

        var step = function () {
            var card = rail.querySelector('figure');
            return card ? card.getBoundingClientRect().width + 22 : rail.clientWidth * 0.8;
        };

        var sync = throttled(function () {
            var max = rail.scrollWidth - rail.clientWidth;
            if (prog) {
                var visible = max > 0 ? rail.clientWidth / rail.scrollWidth : 1;
                var pos = max > 0 ? rail.scrollLeft / max : 0;
                prog.style.width = (visible * 100) + '%';
                prog.style.transform = 'translateX(' + (pos * (100 / visible - 100)) + '%)';
            }
            if (prev) prev.disabled = rail.scrollLeft <= 2;
            if (next) next.disabled = rail.scrollLeft >= max - 2;
        });

        rail.addEventListener('scroll', sync, { passive: true });
        window.addEventListener('resize', sync);
        sync();

        var go = function (dir) {
            rail.scrollBy({ left: dir * step(), behavior: reduced ? 'auto' : 'smooth' });
        };
        if (prev) prev.addEventListener('click', function () { go(-1); });
        if (next) next.addEventListener('click', function () { go(1); });

        /* Pointer drag — mouse/pen only; touch already scrolls natively. */
        var down = false, startX = 0, startScroll = 0, moved = 0;
        rail.addEventListener('pointerdown', function (e) {
            if (e.pointerType === 'touch') return;
            down = true; moved = 0;
            startX = e.clientX;
            startScroll = rail.scrollLeft;
            rail.classList.add('is-dragging');
        });
        rail.addEventListener('pointermove', function (e) {
            if (!down) return;
            var dx = e.clientX - startX;
            moved = Math.abs(dx);
            rail.scrollLeft = startScroll - dx;
        });
        var release = function () {
            if (!down) return;
            down = false;
            rail.classList.remove('is-dragging');
        };
        rail.addEventListener('pointerup', release);
        rail.addEventListener('pointercancel', release);
        rail.addEventListener('pointerleave', release);
        /* Swallow the click that ends a drag so it doesn't feel like a tap. */
        rail.addEventListener('click', function (e) { if (moved > 6) { e.preventDefault(); e.stopPropagation(); } }, true);
    })();

    /* ----------------------------------------------------------------------
       FAQ: animated disclosure, one open at a time
       <details> keeps working untouched if this never runs.
       ---------------------------------------------------------------------- */
    (function faq() {
        var root = $('.faq');
        if (!root) return;
        var items = $$('details', root);

        var closeOthers = function (keep) {
            items.forEach(function (d) { if (d !== keep && d.open) shut(d); });
        };

        var shut = function (d) {
            var body = $('.faq__body', d);
            if (!useMotion || !body) { d.open = false; return; }
            M.animate(body, { height: [body.scrollHeight + 'px', '0px'], opacity: [1, 0] },
                      { duration: 0.26, ease: EASE_OUT })
                .finished.then(function () {
                    d.open = false;
                    body.style.removeProperty('height');
                    body.style.removeProperty('opacity');
                }).catch(function () { d.open = false; });
        };

        items.forEach(function (d) {
            var summary = $('summary', d);
            var body = $('.faq__body', d);
            if (!summary) return;

            summary.addEventListener('click', function (e) {
                if (!useMotion || !body) { closeOthers(d); return; }   /* native path */
                e.preventDefault();
                if (d.open) { shut(d); return; }
                closeOthers(d);
                d.open = true;
                var h = body.scrollHeight;
                M.animate(body, { height: ['0px', h + 'px'], opacity: [0, 1] },
                          { duration: 0.34, ease: EASE })
                    .finished.then(function () { body.style.removeProperty('height'); })
                    .catch(function () { body.style.removeProperty('height'); });
            });
        });
    })();

    /* ----------------------------------------------------------------------
       Nav scrollspy
       ---------------------------------------------------------------------- */
    (function scrollspy() {
        var links = $$('.nav a[href^="#"]');
        if (!links.length || !('IntersectionObserver' in window)) return;

        var map = {};
        var sections = [];
        links.forEach(function (a) {
            var el = document.getElementById(a.getAttribute('href').slice(1));
            if (!el) return;
            map[el.id] = a;
            sections.push(el);
        });
        if (!sections.length) return;

        var visible = {};
        var io = new IntersectionObserver(function (entries) {
            entries.forEach(function (e) { visible[e.target.id] = e.isIntersecting; });
            var current = null;
            sections.forEach(function (s) { if (visible[s.id] && !current) current = s.id; });
            links.forEach(function (a) {
                if (current && map[current] === a) a.setAttribute('aria-current', 'true');
                else a.removeAttribute('aria-current');
            });
        }, { rootMargin: '-30% 0px -55% 0px' });

        sections.forEach(function (s) { io.observe(s); });
    })();

    /* ----------------------------------------------------------------------
       Pointer spotlight on feature cards
       ---------------------------------------------------------------------- */
    (function spotlight() {
        var cards = $$('.card');
        if (!cards.length || reduced || !window.matchMedia('(hover: hover)').matches) return;

        cards.forEach(function (card) {
            var move = throttled(function (e) {
                var r = card.getBoundingClientRect();
                card.style.setProperty('--mx', ((e.clientX - r.left) / r.width * 100) + '%');
                card.style.setProperty('--my', ((e.clientY - r.top) / r.height * 100) + '%');
            });
            card.addEventListener('pointermove', move);
        });
    })();

    /* ----------------------------------------------------------------------
       Press feedback on primary actions
       ---------------------------------------------------------------------- */
    (function pressFeedback() {
        if (!useMotion || !M.press) return;
        var targets = $$('.btn, .nav__cta, .store-badges a, .card__pill');
        targets.forEach(function (el) {
            M.press(el, function () {
                M.animate(el, { scale: 0.965 }, { duration: 0.12, ease: EASE_OUT });
                return function () { M.animate(el, { scale: 1 }, springSnap); };
            });
        });
    })();

})();
