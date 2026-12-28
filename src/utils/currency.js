window.TF2Currency = (() => {
  const NAMES = {
    KEY: 'Mann Co. Supply Crate Key',
    REF: 'Refined Metal',
    REC: 'Reclaimed Metal',
    SCRAP: 'Scrap Metal'
  };

  const DECIMALS = ['00', '11', '22', '33', '44', '55', '66', '77', '88'];

  function refToScrap(ref) {
    return Math.round((Number(ref) || 0) * 9);
  }

  function scrapToRefString(scrap) {
    const sign = scrap < 0 ? '-' : '';
    const abs = Math.abs(Math.round(scrap));
    const whole = Math.floor(abs / 9);
    const rem = abs % 9;
    return `${sign}${whole}.${DECIMALS[rem]}`;
  }

  function parsePriceText(text) {
    if (!text) return { keys: 0, ref: 0 };
    const clean = text.replace(/,/g, ' ');
    const keyMatch = clean.match(/(\d+(?:\.\d+)?)\s*keys?/i);
    const refMatch = clean.match(/(\d+(?:\.\d+)?)\s*ref/i);
    return {
      keys: keyMatch ? parseFloat(keyMatch[1]) : 0,
      ref: refMatch ? parseFloat(refMatch[1]) : 0
    };
  }

  function calculateTarget(keysInput, refInput, keyPriceRef) {
    const keysNum = Math.max(0, Number(keysInput) || 0);
    const refNum = Math.max(0, Number(refInput) || 0);
    const rate = Math.max(0.11, Number(keyPriceRef) || 60);

    const wholeKeys = Math.floor(keysNum);
    const fractionalKeys = keysNum - wholeKeys;
    const totalScrap = Math.round((fractionalKeys * rate + refNum) * 9);

    return {
      keys: wholeKeys,
      totalScrap
    };
  }

  function groupCurrencyAssets(items) {
    const pools = { keys: [], ref: [], rec: [], scrap: [] };
    for (const item of items) {
      if (!item.tradable || item.inTrade) continue;
      if (item.market_hash_name === NAMES.KEY) pools.keys.push(item.assetid);
      else if (item.market_hash_name === NAMES.REF) pools.ref.push(item.assetid);
      else if (item.market_hash_name === NAMES.REC) pools.rec.push(item.assetid);
      else if (item.market_hash_name === NAMES.SCRAP) pools.scrap.push(item.assetid);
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

  function buildCurrencyPlan(payerItems, receiverItems, targetKeys, targetScrap, allowChange) {
    const payer = groupCurrencyAssets(payerItems);
    const receiver = groupCurrencyAssets(receiverItems);

    const takeKeys = Math.min(payer.keys.length, targetKeys);
    const missingKeys = targetKeys - takeKeys;
    const payerKeyIds = payer.keys.slice(0, takeKeys);

    const basePick = pickMetal(payer, targetScrap);
    let payerMetalIds = basePick.assetIds;
    let receiverChangeIds = [];
    let missingScrap = basePick.missingScrap;

    if (allowChange && missingScrap > 0) {
      const remRef = payer.ref.slice(basePick.used.ref);
      const remRec = payer.rec.slice(basePick.used.rec);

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
        const changePick = pickMetal(receiver, neededChange);
        if (changePick.missingScrap < missingScrap) {
          payerMetalIds = [...payerMetalIds, extraId];
          receiverChangeIds = changePick.assetIds;
          missingScrap = -changePick.missingScrap;
        }
      }
    }

    return {
      payerAssetIds: [...payerKeyIds, ...payerMetalIds],
      receiverChangeIds,
      missingKeys,
      missingScrap
    };
  }

  return {
    NAMES,
    refToScrap,
    scrapToRefString,
    parsePriceText,
    calculateTarget,
    buildCurrencyPlan
  };
})();
