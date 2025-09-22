jQuery(document).ready(function($) {
  const wrapper = $('.ai-search-wrapper');
  const input = $('#ai-search-input');

  // Ensure dropdown exists (fixed-size panel under the input)
  let dropdown = $('#ai-search-dropdown');
  if (!dropdown.length) {
    dropdown = $('<div id="ai-search-dropdown" class="ai-search-dropdown" />');
    wrapper.append(dropdown);
  }

  let debounceTimer;

  // Small inline SVG placeholder for missing thumbnails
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

  function formatPrice(raw) {
    if (raw === undefined || raw === null || raw === '') return '';
    const num = Number(raw);
    if (!isFinite(num)) return String(raw);
    return `£${num.toFixed(2)}`;
  }

  async function runSearch(query) {
    if (!query) {
      dropdown.empty();
      return;
    }

    try {
      const response = await fetch('https://api.optmis.yachts/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query, limit: 8 })
      });

      const data = await response.json();

      dropdown.empty();

      if (!data.results || !data.results.length) {
        dropdown.append('<div class="ai-search-item"><div class="ai-search-info"><strong>No results found</strong></div></div>');
        return;
      }

      data.results.forEach(product => {
        const thumb = product.thumbnail && product.thumbnail.trim() ? product.thumbnail : PLACEHOLDER; // prevent empty src (fixes missing images):contentReference[oaicite:3]{index=3}
        const name = product.name || 'Untitled';
        const desc = product.description || '';
        const price = formatPrice(product.price);

        dropdown.append(
          `<div class="ai-search-item" data-product-id="${product.id ?? ''}">
              <div class="ai-search-thumb">
                <img src="${thumb}" alt="${name}">
              </div>
              <div class="ai-search-info">
                <strong>${name}</strong>
                <span class="ai-search-desc">${desc}</span>
                <em>${price}</em>
              </div>
            </div>`
        );
      });
    } catch (err) {
      console.error('Live search failed:', err);
      dropdown.empty().append('<div class="ai-search-item"><div class="ai-search-info"><strong>Search failed (see console)</strong></div></div>');
    }
  }

  // Debounced input
  input.on('input', function() {
    const query = $(this).val();
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => runSearch(query), 250);
  });

  // Click to select
  dropdown.on('click', '.ai-search-item', function() {
    const text = $(this).find('strong').text();
    input.val(text);
    // keep panel open; user can refine further
  });

  // Close only when clicking outside the wrapper
  $(document).on('click', function(e) {
    if (!$(e.target).closest('.ai-search-wrapper').length) {
      dropdown.empty(); // keep size; just clear items
    }
  });

  // Initial empty state keeps size stable
  dropdown.empty();
});

jQuery(document).ready(function($) {
  const $input   = $('#ai-search-input');
  const $oldDrop = $('#ai-search-dropdown'); // in-header instance

  // 1) Create ONE global, fixed overlay dropdown appended to <body>
  let $dropdown = $('<div id="ai-search-dropdown" class="ai-search-dropdown" />');
  $('body').append($dropdown);
  if ($oldDrop.length) { $oldDrop.remove(); } // remove header-tied version

  // 2) Position the fixed overlay exactly under the input
  function placeDropdown() {
    const r = $input[0]?.getBoundingClientRect();
    if (!r) return;
    const gap = 8; // space under input
    $dropdown.css({
      position: 'fixed',
      left:  `${Math.round(r.left)}px`,
      top:   `${Math.round(r.bottom + gap)}px`,
      width: `${Math.round(r.width)}px`
    });
  }

  // Reposition on page events
  ['scroll','resize'].forEach(ev => window.addEventListener(ev, placeDropdown, { passive: true }));
  $input.on('focus input', placeDropdown);
  placeDropdown();

  // 3) Keep steady, fixed height and internal scroll
  $dropdown.css({ maxHeight: '320px', overflowY: 'auto', zIndex: 10000 });



  // 5) Ensure images never break if thumbnail is missing (your current code can write src="") :contentReference[oaicite:2]{index=2}
  const PLACEHOLDER = 'data:image/svg+xml;utf8,' + encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="52" height="52" viewBox="0 0 52 52">
      <rect width="52" height="52" fill="#f3f4f6"/><g fill="#9ca3af">
      <circle cx="18" cy="18" r="8"/><path d="M6 44c4-8 10-12 16-12s12 4 16 12H6z"/></g></svg>`
  );

  // 6) Patch your existing runSearch to use the new dropdown (keep your fetch endpoint)
  async function runSearch(query) {
    placeDropdown();
    if (!query) { showHint(); return; }

    try {
      const response = await fetch('https://api.optmis.yachts/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query, limit: 8 })
      });
      const data = await response.json();

      $dropdown.empty();
      if (!data.results || !data.results.length) {
        $dropdown.append('<div class="ai-search-item"><div class="ai-search-info"><strong>No results found</strong></div></div>');
        return;
      }

      data.results.forEach(p => {
        const thumb = (p.thumbnail && p.thumbnail.trim()) ? p.thumbnail : PLACEHOLDER;
        const name  = p.name || 'Untitled';
        const desc  = p.description || '';
        const price = Number.isFinite(+p.price) ? `£${(+p.price).toFixed(2)}` : '';

        $dropdown.append(
          `<div class="ai-search-item" data-id="${p.id ?? ''}">
            <div class="ai-search-thumb"><img src="${thumb}" alt="${name}"></div>
            <div class="ai-search-info">
              <strong>${name}</strong>
              <span class="ai-search-desc">${desc}</span>
              <em>${price}</em>
            </div>
          </div>`
        );
      });
    } catch (e) {
      console.error(e);
      $dropdown.html('<div class="ai-search-item"><div class="ai-search-info"><strong>Search failed (see console)</strong></div></div>');
    }
  }

  // Wire up your existing handlers
  let debounceTimer;
  $input.on('input', function() {
    const q = $(this).val();
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => runSearch(q), 250);
  });

  $dropdown.on('click', '.ai-search-item', function() {
    $input.val($(this).find('strong').text());
    placeDropdown();
  });

  $(document).on('click', function(e) {
    if (!$(e.target).closest('.ai-search-wrapper, #ai-search-dropdown').length) {
      showHint();
    }
  });

  // Initial steady state
  showHint();
});

