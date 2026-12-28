async function fetchKeyPriceFromBackpack() {
  const response = await fetch('https://backpack.tf/', { credentials: 'omit' });
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }
  const html = await response.text();
  const match = html.match(/Mann Co\. Supply Crate Key[\s\S]{0,400}?(\d+(?:\.\d+)?)\s*ref/i)
    || html.match(/key-price[^>]*>[\s\S]{0,60}?(\d+(?:\.\d+)?)\s*ref/i);

  if (!match) {
    throw new Error('Key price not found in page HTML');
  }

  const keyPrice = parseFloat(match[1]);
  await browser.storage.local.set({
    keyPrice,
    keyPriceUpdatedAt: Date.now()
  });
  return keyPrice;
}

browser.runtime.onMessage.addListener((message) => {
  if (message?.type === 'FETCH_KEY_PRICE') {
    return fetchKeyPriceFromBackpack()
      .then((keyPrice) => ({ ok: true, keyPrice }))
      .catch(async (error) => {
        const cached = await browser.storage.local.get('keyPrice');
        return {
          ok: false,
          keyPrice: cached.keyPrice || 60,
          error: error.message
        };
      });
  }
});
