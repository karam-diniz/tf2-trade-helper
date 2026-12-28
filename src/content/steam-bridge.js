(() => {
  const SOURCE_IN = 'tf2-helper-to-page';
  const SOURCE_OUT = 'tf2-helper-from-page';
  const TF2_APPID = 440;
  const TF2_CONTEXTID = '2';

  const CURRENCY_NAMES = {
    KEY: 'Mann Co. Supply Crate Key',
    REF: 'Refined Metal',
    REC: 'Reclaimed Metal',
    SCRAP: 'Scrap Metal'
  };

  const fetchedCache = {
    you: new Map(),
    them: new Map()
  };

  const fetchedComplete = {
    you: false,
    them: false
  };

  const nextCursor = {
    you: null,
    them: null
  };

  function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  function normalizeName(name) {
    return (name || '')
      .toLowerCase()
      .replace(/^the\s+/, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  async function waitForTradeManager(timeoutMs = 10000) {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
      if (
        window.UserYou &&
        window.UserThem &&
        window.g_rgCurrentTradeStatus &&
        window.CTradeOfferStateManager
      ) {
        return true;
      }
      await sleep(100);
    }
    return false;
  }

  function getInTradeSet(isTheir) {
    const list = isTheir
      ? window.g_rgCurrentTradeStatus?.them?.assets || []
      : window.g_rgCurrentTradeStatus?.me?.assets || [];
    return new Set(list.map((a) => String(a.assetid)));
  }

  function createOnDemandElement(user, item, isTheir) {
    if (item.element && item.homeElement) {
      return item.element;
    }

    const useProto = typeof window.Element === 'function';
    const elItem = useProto
      ? new window.Element('div', {
          id: `item${TF2_APPID}_${TF2_CONTEXTID}_${item.id}`,
          class: `item app${TF2_APPID} context${TF2_CONTEXTID}`
        })
      : document.createElement('div');

    if (!useProto) {
      elItem.id = `item${TF2_APPID}_${TF2_CONTEXTID}_${item.id}`;
      elItem.className = `item app${TF2_APPID} context${TF2_CONTEXTID}`;
    }

    if (item.name_color) {
      elItem.style.borderColor = `#${item.name_color}`;
    }
    if (item.background_color) {
      elItem.style.backgroundColor = `#${item.background_color}`;
    }

    item.appid = TF2_APPID;
    item.contextid = TF2_CONTEXTID;
    item.is_their_item = isTheir;
    item.element = elItem;
    elItem.rgItem = item;

    const profileUrl = typeof user.GetProfileURL === 'function' ? user.GetProfileURL() : '';
    const linkHref = `${profileUrl}/inventory/#${TF2_APPID}_${TF2_CONTEXTID}_${item.id}`;
    const elLink = useProto
      ? new window.Element('a', { href: linkHref, class: 'inventory_item_link' })
      : document.createElement('a');

    if (!useProto) {
      elLink.href = linkHref;
      elLink.className = 'inventory_item_link';
    }
    elItem.appendChild(elLink);

    if (item.icon_url) {
      const imgSrc =
        typeof window.ImageURL === 'function'
          ? window.ImageURL(item.icon_url, '96f', '96f', true)
          : `https://community.fastly.steamstatic.com/economy/image/${item.icon_url}/96fx96f`;
      const img = document.createElement('img');
      img.src = imgSrc;
      elItem.appendChild(img);
    }

    if (window.Event) {
      if (typeof window.MouseOverItem === 'function') {
        window.Event.observe(
          elItem,
          'mouseover',
          window.MouseOverItem.bindAsEventListener(null, user, elItem, item)
        );
      }
      if (typeof window.MouseOutItem === 'function') {
        window.Event.observe(
          elItem,
          'mouseout',
          window.MouseOutItem.bindAsEventListener(null, user, elItem, item)
        );
      }
      if (typeof window.OnDoubleClickItem === 'function') {
        window.Event.observe(
          elItem,
          'dblclick',
          window.OnDoubleClickItem.bindAsEventListener(null, elItem)
        );
      }
    }

    const elHolder = useProto
      ? new window.Element('div', { class: 'itemHolder' })
      : document.createElement('div');
    if (!useProto) {
      elHolder.className = 'itemHolder';
    }

    const elMenuBtn = useProto
      ? new window.Element('a', {
          class: 'slot_actionmenu_button',
          href: 'javascript:void(0)'
        })
      : document.createElement('a');
    if (!useProto) {
      elMenuBtn.className = 'slot_actionmenu_button';
      elMenuBtn.href = 'javascript:void(0)';
    }

    elHolder.appendChild(elItem);
    elHolder.appendChild(elMenuBtn);
    elHolder.rgItem = item;
    item.homeElement = elHolder;

    return elItem;
  }

  function installAssetHooks() {
    const users = [
      { user: window.UserYou, sideKey: 'you', isTheir: false },
      { user: window.UserThem, sideKey: 'them', isTheir: true }
    ];

    for (const { user, sideKey, isTheir } of users) {
      if (!user || user.__tf2hHooked) continue;
      user.__tf2hHooked = true;

      const origFindElement = user.findAssetElement.bind(user);
      const origFindAsset = user.findAsset.bind(user);

      user.findAsset = function (appid, contextid, itemid) {
        if (Number(appid) === TF2_APPID && String(contextid) === TF2_CONTEXTID) {
          const ctx = user.GetContext ? user.GetContext(TF2_APPID, TF2_CONTEXTID) : null;
          const inv = ctx && ctx.inventory;
          if (inv && !inv.BIsPendingInventory() && inv.rgInventory && inv.rgInventory[itemid]) {
            return inv.rgInventory[itemid];
          }
          const cached = fetchedCache[sideKey].get(String(itemid));
          if (cached) return cached;
        }
        return origFindAsset(appid, contextid, itemid);
      };

      user.findAssetElement = function (appid, contextid, itemid) {
        if (Number(appid) === TF2_APPID && String(contextid) === TF2_CONTEXTID) {
          const ctx = user.GetContext ? user.GetContext(TF2_APPID, TF2_CONTEXTID) : null;
          const inv = ctx && ctx.inventory;

          if (inv && !inv.BIsPendingInventory()) {
            if (inv.initialized) {
              return origFindElement(appid, contextid, itemid);
            }
            const loadedItem = inv.rgInventory && inv.rgInventory[itemid];
            if (loadedItem) {
              return createOnDemandElement(user, loadedItem, isTheir);
            }
          }

          const cached = fetchedCache[sideKey].get(String(itemid));
          if (cached) {
            return createOnDemandElement(user, cached, isTheir);
          }
        }
        return origFindElement(appid, contextid, itemid);
      };
    }
  }

  function syncFromLoadedSteamInventory(sideKey) {
    const user = sideKey === 'them' ? window.UserThem : window.UserYou;
    const isTheir = sideKey === 'them';
    const ctx = user?.GetContext?.(TF2_APPID, TF2_CONTEXTID);
    const inv = ctx?.inventory;

    if (!inv || inv.BIsPendingInventory() || !inv.rgInventory) {
      return false;
    }

    const cache = fetchedCache[sideKey];
    for (const key of Object.keys(inv.rgInventory)) {
      const item = inv.rgInventory[key];
      if (!item) continue;
      const id = String(item.id || key);
      item.id = id;
      item.appid = TF2_APPID;
      item.contextid = TF2_CONTEXTID;
      item.is_their_item = isTheir;
      cache.set(id, item);
    }

    fetchedComplete[sideKey] = true;
    return true;
  }

  async function waitForInFlightOwnInventory(timeoutMs = 3500) {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
      if (syncFromLoadedSteamInventory('you')) return true;
      const ctx = window.UserYou?.GetContext?.(TF2_APPID, TF2_CONTEXTID);
      if (!ctx?.inventory || !ctx.inventory.BIsPendingInventory()) {
        return false;
      }
      await sleep(150);
    }
    return syncFromLoadedSteamInventory('you');
  }

  function isTradable(item) {
    return item && (item.tradable === true || Number(item.tradable) === 1);
  }

  function findItemInCache(sideKey, itemName, assetId) {
    const inTrade = getInTradeSet(sideKey === 'them');
    const cache = fetchedCache[sideKey];

    if (assetId) {
      const exactId = cache.get(String(assetId));
      if (exactId && isTradable(exactId) && !inTrade.has(String(exactId.id))) {
        return exactId;
      }
    }

    if (!itemName) return null;

    const target = normalizeName(itemName);
    let partialMatch = null;

    for (const item of cache.values()) {
      if (!isTradable(item) || inTrade.has(String(item.id))) continue;
      const norm = normalizeName(item.market_hash_name || item.name);
      if (norm === target) return item;
      if (!partialMatch && norm.includes(target)) partialMatch = item;
    }

    return partialMatch;
  }

  function getCurrencyPools(sideKey) {
    const inTrade = getInTradeSet(sideKey === 'them');
    const pools = { keys: [], ref: [], rec: [], scrap: [] };

    for (const item of fetchedCache[sideKey].values()) {
      if (!isTradable(item) || inTrade.has(String(item.id))) continue;
      const name = item.market_hash_name || item.name || '';
      if (name === CURRENCY_NAMES.KEY) pools.keys.push(String(item.id));
      else if (name === CURRENCY_NAMES.REF) pools.ref.push(String(item.id));
      else if (name === CURRENCY_NAMES.REC) pools.rec.push(String(item.id));
      else if (name === CURRENCY_NAMES.SCRAP) pools.scrap.push(String(item.id));
    }

    return pools;
  }

  function pickMetal(pools, targetScrap) {
    let rem = targetScrap;

    const takeRef = Math.min(pools.ref.length, Math.floor(rem / 9));
    rem -= takeRef * 9;

    const takeRec = Math.min(pools.rec.length, Math.floor(rem / 3));
    rem -= takeRec * 3;

    const takeScrap = Math.min(pools.scrap.length, rem);
    rem -= takeScrap;

    return {
      assetIds: [
        ...pools.ref.slice(0, takeRef),
        ...pools.rec.slice(0, takeRec),
        ...pools.scrap.slice(0, takeScrap)
      ],
      used: { ref: takeRef, rec: takeRec, scrap: takeScrap },
      missingScrap: rem
    };
  }

  function isRequirementMet(sideKey, req) {
    if (req.needItemName || req.needAssetId) {
      const found = findItemInCache(sideKey, req.needItemName, req.needAssetId);
      if (!found) return false;
      if (req.needAssetId && String(found.id) !== String(req.needAssetId)) return false;
      if (
        !req.needAssetId &&
        req.needItemName &&
        normalizeName(found.market_hash_name || found.name) !== normalizeName(req.needItemName)
      ) {
        return false;
      }
    }

    if (req.needKeys > 0 || req.needScrap > 0) {
      const pools = getCurrencyPools(sideKey);
      if (pools.keys.length < req.needKeys) return false;
      const metalPick = pickMetal(pools, req.needScrap);
      if (metalPick.missingScrap > 0) return false;
    }

    return true;
  }

  async function fetchNextPage(sideKey) {
    const isTheir = sideKey === 'them';
    let url;

    if (isTheir) {
      const params = new URLSearchParams({
        sessionid: window.g_sessionID,
        partner: window.g_ulTradePartnerSteamID,
        appid: String(TF2_APPID),
        contextid: TF2_CONTEXTID
      });
      if (nextCursor.them) {
        params.set('start', String(nextCursor.them));
      }
      const base = window.g_strTradePartnerInventoryLoadURL || 'https://steamcommunity.com/tradeoffer/new/partnerinventory/';
      url = `${base}?${params.toString()}`;
    } else {
      const params = new URLSearchParams({
        l: 'english',
        trading: '1'
      });
      if (nextCursor.you) {
        params.set('start', String(nextCursor.you));
      }
      const base = `${window.g_strInventoryLoadURL}${TF2_APPID}/${TF2_CONTEXTID}/`;
      url = `${base}?${params.toString()}`;
    }

    const response = await fetch(url, {
      method: 'GET',
      credentials: 'include',
      headers: {
        'X-Requested-With': 'XMLHttpRequest'
      }
    });

    if (!response.ok) {
      throw new Error(`Steam retornou HTTP ${response.status} ao carregar inventário`);
    }

    const data = await response.json();
    if (!data || !data.success) {
      throw new Error('Inventário indisponível ou privado na Steam');
    }

    const rgInventory = data.rgInventory || {};
    const rgDescriptions = data.rgDescriptions || {};
    const cache = fetchedCache[sideKey];

    if (!Array.isArray(rgInventory)) {
      for (const key of Object.keys(rgInventory)) {
        const raw = rgInventory[key];
        if (!raw) continue;
        const desc = rgDescriptions[`${raw.classid}_${raw.instanceid}`] || {};
        const merged = Object.assign({}, desc, raw);
        const id = String(merged.id || key);
        merged.id = id;
        merged.appid = TF2_APPID;
        merged.contextid = TF2_CONTEXTID;
        merged.is_their_item = isTheir;
        if (Array.isArray(desc.tags)) {
          merged.tags = desc.tags.slice();
        }
        cache.set(id, merged);
      }
    }

    if (data.more && data.more_start) {
      nextCursor[sideKey] = data.more_start;
    } else {
      nextCursor[sideKey] = null;
      fetchedComplete[sideKey] = true;
    }
  }

  async function ensureAssetsForRequirement(sideKey, req) {
    const needsAnything = Boolean(req.needItemName || req.needAssetId || req.needKeys > 0 || req.needScrap > 0);
    if (!needsAnything) return 0;

    if (sideKey === 'you') {
      await waitForInFlightOwnInventory();
    } else {
      syncFromLoadedSteamInventory('them');
    }

    let pagesFetched = 0;
    const maxPages = 25;

    while (!fetchedComplete[sideKey] && !isRequirementMet(sideKey, req) && pagesFetched < maxPages) {
      await fetchNextPage(sideKey);
      pagesFetched += 1;
    }

    return pagesFetched;
  }

  function addAssetsBatch(isTheir, assetIds) {
    if (!assetIds.length) return 0;
    const side = isTheir ? window.g_rgCurrentTradeStatus.them : window.g_rgCurrentTradeStatus.me;
    const existing = new Set(side.assets.map((a) => String(a.assetid)));
    let added = 0;

    for (const rawId of assetIds) {
      const id = String(rawId);
      if (existing.has(id)) continue;
      side.assets.push({
        appid: TF2_APPID,
        contextid: TF2_CONTEXTID,
        amount: 1,
        assetid: id
      });
      existing.add(id);
      added += 1;
    }

    return added;
  }

  async function handleFillTrade(payload) {
    const ready = await waitForTradeManager();
    if (!ready) {
      throw new Error('Interface de troca da Steam ainda não terminou de carregar.');
    }

    installAssetHooks();

    const isBuyingFromPartner = payload.intent !== 'buy';
    const payerSide = isBuyingFromPartner ? 'you' : 'them';
    const receiverSide = isBuyingFromPartner ? 'them' : 'you';
    const itemSide = isBuyingFromPartner ? 'them' : 'you';

    const targetKeys = Math.max(0, Number(payload.targetKeys) || 0);
    const targetScrap = Math.max(0, Number(payload.targetScrap) || 0);
    const allowChange = Boolean(payload.allowChange);
    const itemName = payload.itemName || '';
    const assetId = payload.assetId || '';

    let pagesFetched = 0;

    pagesFetched += await ensureAssetsForRequirement(payerSide, {
      needKeys: targetKeys,
      needScrap: targetScrap,
      needItemName: payerSide === itemSide ? itemName : '',
      needAssetId: payerSide === itemSide ? assetId : ''
    });

    if (itemSide !== payerSide && (itemName || assetId)) {
      pagesFetched += await ensureAssetsForRequirement(itemSide, {
        needKeys: 0,
        needScrap: 0,
        needItemName: itemName,
        needAssetId: assetId
      });
    }

    const payerPools = getCurrencyPools(payerSide);
    const takeKeys = Math.min(payerPools.keys.length, targetKeys);
    const missingKeys = targetKeys - takeKeys;
    const payerKeyIds = payerPools.keys.slice(0, takeKeys);

    const basePick = pickMetal(payerPools, targetScrap);
    let payerMetalIds = basePick.assetIds;
    let receiverChangeIds = [];
    let missingScrap = basePick.missingScrap;

    if (allowChange && missingScrap > 0) {
      const remRef = payerPools.ref.slice(basePick.used.ref);
      const remRec = payerPools.rec.slice(basePick.used.rec);

      let extraId = null;
      let extraValue = 0;

      if (missingScrap < 3 && remRec.length > 0) {
        extraId = remRec[0];
        extraValue = 3;
      } else if (missingScrap < 9 && remRef.length > 0) {
        extraId = remRef[0];
        extraValue = 9;
      }

      if (extraId) {
        const neededChange = extraValue - missingScrap;
        pagesFetched += await ensureAssetsForRequirement(receiverSide, {
          needKeys: 0,
          needScrap: neededChange,
          needItemName: '',
          needAssetId: ''
        });
        const receiverPools = getCurrencyPools(receiverSide);
        const changePick = pickMetal(receiverPools, neededChange);
        if (changePick.missingScrap < missingScrap) {
          payerMetalIds = [...payerMetalIds, extraId];
          receiverChangeIds = changePick.assetIds;
          missingScrap = -changePick.missingScrap;
        }
      }
    }

    const youToAdd = isBuyingFromPartner
      ? [...payerKeyIds, ...payerMetalIds]
      : [...receiverChangeIds];
    const themToAdd = isBuyingFromPartner
      ? [...receiverChangeIds]
      : [...payerKeyIds, ...payerMetalIds];

    let foundItemName = '';
    let itemNotFound = false;

    if (itemName || assetId) {
      const foundItem = findItemInCache(itemSide, itemName, assetId);
      if (foundItem) {
        foundItemName = foundItem.market_hash_name || foundItem.name || itemName;
        if (itemSide === 'them') themToAdd.unshift(foundItem.id);
        else youToAdd.unshift(foundItem.id);
      } else {
        itemNotFound = true;
      }
    }

    const addedYou = addAssetsBatch(false, youToAdd);
    const addedThem = addAssetsBatch(true, themToAdd);

    if (addedYou > 0 || addedThem > 0) {
      window.CTradeOfferStateManager.m_bChangesMade = true;
      window.CTradeOfferStateManager.UpdateTradeStatus();
    }

    return {
      addedYou,
      addedThem,
      foundItemName,
      itemNotFound,
      missingKeys,
      missingScrap,
      usedChange: receiverChangeIds.length > 0,
      pagesFetched
    };
  }

  async function handleClearTrade() {
    const ready = await waitForTradeManager();
    if (!ready) return { cleared: false };

    window.g_rgCurrentTradeStatus.me.assets = [];
    window.g_rgCurrentTradeStatus.them.assets = [];
    window.CTradeOfferStateManager.m_bChangesMade = true;
    window.CTradeOfferStateManager.UpdateTradeStatus();

    return { cleared: true };
  }

  window.addEventListener('message', async (event) => {
    if (event.source !== window || event.data?.source !== SOURCE_IN) return;
    const { id, action, payload } = event.data;

    try {
      if (action === 'FILL_TRADE') {
        const data = await handleFillTrade(payload || {});
        window.postMessage({ source: SOURCE_OUT, id, ok: true, data }, '*');
      } else if (action === 'CLEAR_TRADE') {
        const data = await handleClearTrade();
        window.postMessage({ source: SOURCE_OUT, id, ok: true, data }, '*');
      }
    } catch (error) {
      window.postMessage({ source: SOURCE_OUT, id, ok: false, error: error.message }, '*');
    }
  });
})();
