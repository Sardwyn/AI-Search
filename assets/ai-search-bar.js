// ai-search-bar.js — single overlay dropdown, clickable links, fast + resilient

jQuery(document).ready(function ($) {
    // --- 0) PERF HINTS: preconnect/dns-prefetch (in case theme didn't add them) ----
    (function injectNetHints() {
        const head = document.head || document.getElementsByTagName('head')[0];
        if (!head) return;
        const has = (rel) => !!document.querySelector(`link[rel="${rel}"][href*="api.optmis.yachts"]`);
        const add = (rel, href, extra = {}) => {
            const link = document.createElement('link');
            link.rel = rel;
            link.href = href;
            Object.entries(extra).forEach(([k, v]) => (link[k] = v));
            head.appendChild(link);
        };
        if (!has('preconnect')) add('preconnect', 'https://api.optmis.yachts', { crossOrigin: 'anonymous' });
        if (!has('dns-prefetch')) add('dns-prefetch', '//api.optmis.yachts');
    })();

    // --- 1) HARD DEDUPE (remove any extra inputs/wrappers) --------------------
    function hardDedupe() {
        const $allInputs = $('[id="ai-search-input"]:visible');
        $allInputs.slice(1).each(function () {
            const $dup = $(this), $wrap = $dup.closest('.ai-search-wrapper');
            if ($wrap.length) $wrap.remove(); else $dup.remove();
        });

        const $wrappers = $('.ai-search-wrapper:visible');
        if ($wrappers.length > 1) $wrappers.slice(1).remove();

        const $wrapper = $('.ai-search-wrapper:visible').first();
        const $input = $wrapper.find('#ai-search-input').first();
        return { $wrapper, $input };
    }

    let { $wrapper, $input } = hardDedupe();
    if (!$input || !$input.length) {
        console.warn('[AI Search] No #ai-search-input found; aborting init.');
        return;
    }

    // If something injects a duplicate later, nuke it immediately
    const mo = new MutationObserver(() => {
        const fresh = hardDedupe();
        if (fresh.$input && fresh.$input.length) {
            $wrapper = fresh.$wrapper;
            $input = fresh.$input;
        }
    });
    mo.observe(document.body, { childList: true, subtree: true });

    // --- 2) GLOBAL DROPDOWN (hidden by default) --------------------------------
    let $dropdown = $('#ai-search-dropdown');
    if (!$dropdown.length) {
        $dropdown = $('<div id="ai-search-dropdown" class="ai-search-dropdown" role="listbox" />');
        $('body').append($dropdown);
    } else {
        $dropdown.appendTo('body');
    }
    $dropdown.css({ maxHeight: '320px', overflowY: 'auto', zIndex: 10000 }).hide();

    // --- 3) POSITIONING --------------------------------------------------------
    function placeDropdown() {
        const el = $input[0];
        if (!el) return;
        const r = el.getBoundingClientRect();
        const gap = 8;
        $dropdown.css({
            position: 'fixed',
            left: `${Math.round(r.left)}px`,
            top: `${Math.round(r.bottom + gap)}px`,
            width: `${Math.round(r.width)}px`
        });
    }
    ['scroll', 'resize'].forEach((ev) =>
        window.addEventListener(ev, placeDropdown, { passive: true })
    );
    $input.on('focus', placeDropdown);

    function hideDropdown() {
        $dropdown.hide().empty();
    }
    function showDropdown() {
        placeDropdown();
        $dropdown.show();
    }

    // --- 4) HELPERS ------------------------------------------------------------
    const PLACEHOLDER =
        'data:image/svg+xml;utf8,' +
        encodeURIComponent(
            `<svg xmlns="http://www.w3.org/2000/svg" width="52" height="52" viewBox="0 0 52 52">
        <rect width="52" height="52" fill="#f3f4f6" />
        <g fill="#9ca3af">
          <circle cx="18" cy="18" r="8"/>
          <path d="M6 44c4-8 10-12 16-12s12 4 16 12H6z"/>
        </g>
      </svg>`
        );

    function productPermalink(p) {
        if (p && p.permalink) return p.permalink;
        if (p && p.url) return p.url;
        if (p && (p.id || p.ID)) {
            const id = p.id ?? p.ID;
            return `${window.location.origin}/?post_type=product&p=${id}`;
        }
        return '#';
    }

    function formatPrice(raw) {
        if (raw === undefined || raw === null || raw === '') return '';
        const num = Number(raw);
        if (!isFinite(num)) return String(raw);
        return `£${num.toFixed(2)}`;
    }

    function renderResults(results) {
        if (!results || !results.length) {
            hideDropdown();
            return;
        }
        $dropdown.empty();
        results.forEach((p) => {
            const href = productPermalink(p);
            const thumb = p.thumbnail && p.thumbnail.trim() ? p.thumbnail : PLACEHOLDER;
            const name = p.name || 'Untitled';
            const desc = p.description || '';
            const price = formatPrice(p.price);

            $dropdown.append(
                `<a class="ai-search-item" href="${href}">
          <div class="ai-search-thumb"><img src="${thumb}" alt="${name}"></div>
          <div class="ai-search-info">
            <strong>${name}</strong>
            <span class="ai-search-desc">${desc}</span>
            <em>${price}</em>
          </div>
        </a>`
            );
        });
        showDropdown();
    }

    // --- 5) SEARCH (cancel stale, debounce, cache) ------------------------------
    let debounceTimer;
    let currentController = null;
    const cache = new Map(); // query -> results

    const MIN_CHARS = 1;

    async function runSearch(query) {
        const q = (query || '').trim();
        if (q.length < MIN_CHARS) {
            hideDropdown();
            return;
        }

        // serve cached result instantly
        if (cache.has(q)) {
            renderResults(cache.get(q));
            // continue to fetch fresh in background if you want; for now, return.
            return;
        }

        // cancel any in-flight request
        if (currentController) currentController.abort();
        currentController = new AbortController();

        // quick loading state
        $dropdown.html('<div class="ai-search-item"><div class="ai-search-info"><strong>Searching…</strong></div></div>');
        showDropdown();

        try {
            const response = await fetch('https://api.optmis.yachts/search', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ query: q, limit: 8 }),
                signal: currentController.signal
            });

            const data = await response.json();
            const results = (data && data.results) ? data.results : [];

            cache.set(q, results);
            renderResults(results);
        } catch (e) {
            if (e.name === 'AbortError') return; // superseded by a newer keystroke
            console.error('[AI Search] fetch failed:', e);
            hideDropdown();
        } finally {
            currentController = null;
        }
    }

    // input wiring with slightly longer debounce (smoother on real networks)
    $input.on('input', function () {
        const q = $(this).val();
        clearTimeout(debounceTimer);
        debounceTimer = setTimeout(() => runSearch(q), 320);
    });

    // Hide when input is cleared or loses focus (click elsewhere)
    $input.on('blur', function () {
        setTimeout(hideDropdown, 150);
    });
    $(document).on('click', function (e) {
        if (!$(e.target).closest('.ai-search-wrapper, #ai-search-dropdown').length) {
            hideDropdown();
        }
    });

    // start hidden
    hideDropdown();
});
