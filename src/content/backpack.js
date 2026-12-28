(() => {
  const isNext = window.location.hostname.startsWith('next.');

  function syncKeyPriceFromPage() {
    const candidates = document.querySelectorAll('a[href*="Mann%20Co.%20Supply%20Crate%20Key"], .currency-price, .stat-value');
    for (const el of candidates) {
      const match = el.textContent?.match(/(\d+(?:\.\d+)?)\s*ref/i);
      if (match) {
        const val = parseFloat(match[1]);
        if (val > 10 && val < 500) {
          browser.storage.local.set({ keyPrice: val, keyPriceUpdatedAt: Date.now() });
          return;
        }
      }
    }
  }

  function cleanItemName(name) {
    return (name || '')
      .replace(/^[<>→←\s]+/, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function extractAssetIdFromTradeUrl(url) {
    const forItem = url.searchParams.get('for_item') || '';
    const parts = forItem.split('_');
    return parts.length === 3 && parts[0] === '440' ? parts[2] : '';
  }

  function detectIntentClassic(listing, itemEl) {
    const attr = (itemEl?.getAttribute('data-listing_intent') || listing.getAttribute('data-intent') || '').toLowerCase();
    if (attr === 'buy' || attr === 'sell') return attr;

    const column = listing.closest('.media-list')?.parentElement || listing.closest('.col-md-6, .col-lg-6, section');
    const heading = column?.querySelector('h4, h3, .panel-heading, .listing-header')?.textContent?.toLowerCase() || '';
    if (heading.includes('buy')) return 'buy';
    if (heading.includes('sell')) return 'sell';

    if (listing.querySelector('.fa-arrow-left, .intent-buy')) return 'buy';
    return 'sell';
  }

  function extractClassic(link) {
    const listing = link.closest('li.listing, .listing');
    if (!listing) return null;

    const itemEl = listing.querySelector('.listing-item > .item, .listing-item .item, .item[data-name]');
    const itemName = cleanItemName(
      itemEl?.getAttribute('data-name')
      || listing.querySelector('.listing-title h5, h5')?.textContent
      || ''
    );

    const rawPrice = itemEl?.getAttribute('data-listing_price')
      || listing.querySelector('.listing-item .tag.bottom-right, .tag.bottom-right')?.textContent?.trim()
      || '';

    const intent = detectIntentClassic(listing, itemEl);
    const url = new URL(link.href);
    const urlAssetId = extractAssetIdFromTradeUrl(url);
    const assetId = intent === 'sell' ? (urlAssetId || itemEl?.getAttribute('data-id') || '') : '';
    const parsed = window.TF2Currency.parsePriceText(rawPrice);

    return {
      partner: url.searchParams.get('partner') || '',
      itemName,
      assetId,
      intent,
      keys: parsed.keys,
      ref: parsed.ref,
      rawPrice,
      createdAt: Date.now()
    };
  }

  function findNextCard(link) {
    const details = link.closest('.listing__details');
    if (details?.parentElement) {
      return details.parentElement;
    }

    let el = link.parentElement;
    while (el && el !== document.body) {
      const tradeLinks = el.querySelectorAll('a[href*="steamcommunity.com/tradeoffer/new"]').length;
      if (tradeLinks > 1) break;
      if (el.querySelector('.listing__details__header') || el.querySelector('img')) {
        return el;
      }
      el = el.parentElement;
    }
    return link.closest('article, li, .listing, [class*="listing"]');
  }

  function detectIntentNext(card) {
    if (card.querySelector('.text-buy, [content*="buying"]')) return 'buy';
    if (card.querySelector('.text-sell, [content*="selling"]')) return 'sell';

    let el = card.parentElement;
    while (el && el !== document.body) {
      const cls = (el.className || '').toString().toLowerCase();
      if (cls.includes('buy') && !cls.includes('sell')) return 'buy';
      if (cls.includes('sell') && !cls.includes('buy')) return 'sell';

      const header = el.querySelector(':scope > h1, :scope > h2, :scope > h3, :scope > h4, :scope > header, :scope > div:first-child');
      const headerText = (header?.textContent || '').trim().toUpperCase();
      if (headerText.startsWith('BUYING')) return 'buy';
      if (headerText.startsWith('SELLING')) return 'sell';

      el = el.parentElement;
    }

    const cardLeft = card.getBoundingClientRect().left;
    let buyingLeft = null;
    let sellingLeft = null;

    for (const node of document.querySelectorAll('h1, h2, h3, h4, span, div')) {
      const txt = node.textContent?.trim();
      if (txt === 'BUYING') buyingLeft = node.getBoundingClientRect().left;
      else if (txt === 'SELLING') sellingLeft = node.getBoundingClientRect().left;
    }

    if (buyingLeft !== null && sellingLeft !== null) {
      return Math.abs(cardLeft - buyingLeft) < Math.abs(cardLeft - sellingLeft) ? 'buy' : 'sell';
    }

    return 'sell';
  }

  function extractNextPrice(card) {
    const itemBox = card.querySelector('.listing__item, [class*="listing__item"]') || card;
    const candidates = itemBox.querySelectorAll('span, div, p');
    for (const node of candidates) {
      if (node.children.length > 2) continue;
      const text = node.textContent?.trim() || '';
      if (text.length > 35) continue;
      if (/^(\d+(?:\.\d+)?\s*keys?(?:,\s*)?)?(\d+(?:\.\d+)?\s*ref)?$/i.test(text) && /\d/.test(text)) {
        return text;
      }
    }

    const fallbackNodes = card.querySelectorAll('span, div');
    for (const node of fallbackNodes) {
      if (node.children.length > 2) continue;
      const text = node.textContent?.trim() || '';
      if (text.length > 35) continue;
      if (/^(\d+(?:\.\d+)?\s*keys?(?:,\s*)?)?(\d+(?:\.\d+)?\s*ref)?$/i.test(text) && /\d/.test(text)) {
        return text;
      }
    }

    const match = (card.textContent || '').match(/(\d+(?:\.\d+)?\s*keys?(?:[,\s]+\d+(?:\.\d+)?\s*ref)?|\d+(?:\.\d+)?\s*ref)/i);
    return match ? match[1] : '';
  }

  function extractNext(link) {
    const card = findNextCard(link);
    if (!card) return null;

    const headerLink = card.querySelector('.listing__details__header');
    const itemName = cleanItemName(
      headerLink?.textContent
      || card.querySelector('a[href*="/stats/"], h5, h4')?.textContent
      || card.querySelector('img[alt]')?.getAttribute('alt')
      || ''
    );

    const intent = detectIntentNext(card);
    const url = new URL(link.href);

    let assetId = '';
    if (intent === 'sell') {
      const urlAssetId = extractAssetIdFromTradeUrl(url);
      const hrefMatch = (headerLink?.getAttribute('href') || '').match(/\/classifieds\/440_(\d+)$/);
      assetId = urlAssetId || (hrefMatch ? hrefMatch[1] : '');
    }

    const rawPrice = extractNextPrice(card);
    const parsed = window.TF2Currency.parsePriceText(rawPrice);

    return {
      partner: url.searchParams.get('partner') || '',
      itemName,
      assetId,
      intent,
      keys: parsed.keys,
      ref: parsed.ref,
      rawPrice,
      createdAt: Date.now()
    };
  }

  document.addEventListener('click', (event) => {
    const link = event.target.closest('a[href*="steamcommunity.com/tradeoffer/new"]');
    if (!link) return;

    const tradeData = isNext ? extractNext(link) : extractClassic(link);
    if (tradeData) {
      browser.storage.local.set({ pendingTrade: tradeData });
    }
  }, true);

  syncKeyPriceFromPage();
})();
