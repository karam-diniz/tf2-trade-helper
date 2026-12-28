(() => {
  const SOURCE_OUT = 'tf2-helper-to-page';
  const SOURCE_IN = 'tf2-helper-from-page';
  let requestId = 0;

  function injectBridge() {
    const script = document.createElement('script');
    script.src = browser.runtime.getURL('src/content/steam-bridge.js');
    script.onload = () => script.remove();
    (document.head || document.documentElement).appendChild(script);
  }

  function callBridge(action, payload = {}) {
    return new Promise((resolve, reject) => {
      const id = ++requestId;
      const handler = (event) => {
        if (event.source !== window || event.data?.source !== SOURCE_IN || event.data?.id !== id) return;
        window.removeEventListener('message', handler);
        if (event.data.ok) resolve(event.data.data);
        else reject(new Error(event.data.error));
      };
      window.addEventListener('message', handler);
      window.postMessage({ source: SOURCE_OUT, id, action, payload }, '*');
    });
  }

  function createEl(tag, attrs = {}, text = '') {
    const el = document.createElement(tag);
    for (const [key, val] of Object.entries(attrs)) {
      if (key === 'className') el.className = val;
      else el.setAttribute(key, val);
    }
    if (text) el.textContent = text;
    return el;
  }

  function buildUI() {
    const container = createEl('div', { id: 'tf2-helper-bar', className: 'tf2h-bar' });

    const header = createEl('div', { className: 'tf2h-row tf2h-header' });
    const titleGroup = createEl('div', { className: 'tf2h-title-group' });
    const title = createEl('strong', { className: 'tf2h-title' }, 'TF2 Trade Helper');
    const itemBadge = createEl('span', { id: 'tf2h-item-badge', className: 'tf2h-item-badge' });
    titleGroup.append(title, itemBadge);

    const intentSelect = createEl('select', { id: 'tf2h-intent', className: 'tf2h-input' });
    intentSelect.append(
      createEl('option', { value: 'sell' }, 'Comprar item (você paga)'),
      createEl('option', { value: 'buy' }, 'Vender item (você recebe)')
    );
    header.append(titleGroup, intentSelect);

    const controls = createEl('div', { className: 'tf2h-row' });

    const keysWrap = createEl('label', { className: 'tf2h-field' }, 'Keys');
    const keysInput = createEl('input', {
      id: 'tf2h-keys',
      type: 'number',
      step: '0.01',
      min: '0',
      value: '0',
      className: 'tf2h-input'
    });
    keysWrap.append(keysInput);

    const refWrap = createEl('label', { className: 'tf2h-field' }, 'Ref');
    const refInput = createEl('input', {
      id: 'tf2h-ref',
      type: 'number',
      step: '0.11',
      min: '0',
      value: '0',
      className: 'tf2h-input'
    });
    refWrap.append(refInput);

    const rateWrap = createEl('label', { className: 'tf2h-field' }, '1 Key (ref)');
    const rateInput = createEl('input', {
      id: 'tf2h-rate',
      type: 'number',
      step: '0.11',
      min: '1',
      value: '60',
      className: 'tf2h-input'
    });
    rateWrap.append(rateInput);

    const refreshBtn = createEl('button', {
      id: 'tf2h-refresh',
      type: 'button',
      className: 'tf2h-btn tf2h-btn-ghost'
    }, 'Atualizar');

    const changeLabel = createEl('label', { className: 'tf2h-checkbox' });
    const changeCheck = createEl('input', { id: 'tf2h-change', type: 'checkbox' });
    changeLabel.append(changeCheck, document.createTextNode('Puxar troco'));

    const actions = createEl('div', { className: 'tf2h-actions' });
    const clearBtn = createEl('button', {
      id: 'tf2h-clear',
      type: 'button',
      className: 'tf2h-btn tf2h-btn-danger'
    }, 'Limpar troca');
    const applyBtn = createEl('button', {
      id: 'tf2h-apply',
      type: 'button',
      className: 'tf2h-btn tf2h-btn-primary'
    }, 'Inserir na troca');
    actions.append(clearBtn, applyBtn);

    controls.append(keysWrap, refWrap, rateWrap, refreshBtn, changeLabel, actions);

    const status = createEl('div', { id: 'tf2h-status', className: 'tf2h-status' }, 'Pronto.');

    container.append(header, controls, status);

    const target = document.querySelector('.trade_area') || document.querySelector('#mainContent') || document.body;
    target.prepend(container);

    return {
      itemBadge,
      intentSelect,
      keysInput,
      refInput,
      rateInput,
      refreshBtn,
      changeCheck,
      clearBtn,
      applyBtn,
      status
    };
  }

  function extractForItemAssetId() {
    const forItem = new URLSearchParams(window.location.search).get('for_item') || '';
    const parts = forItem.split('_');
    return parts.length === 3 && parts[0] === '440' ? parts[2] : '';
  }

  async function init() {
    injectBridge();
    const ui = buildUI();

    let currentItemName = '';
    let currentAssetId = extractForItemAssetId();

    const stored = await browser.storage.local.get(['keyPrice', 'pendingTrade']);
    if (stored.keyPrice) {
      ui.rateInput.value = stored.keyPrice;
    }

    const updateItemBadge = (label) => {
      if (label) {
        ui.itemBadge.textContent = label;
        ui.itemBadge.style.display = 'inline-block';
      } else {
        ui.itemBadge.textContent = '';
        ui.itemBadge.style.display = 'none';
      }
    };

    const executeTradeFill = async (includeItem = true) => {
      ui.status.textContent = 'Buscando itens e moedas...';
      ui.status.className = 'tf2h-status';
      ui.applyBtn.disabled = true;

      try {
        const target = window.TF2Currency.calculateTarget(
          ui.keysInput.value,
          ui.refInput.value,
          ui.rateInput.value
        );

        const result = await callBridge('FILL_TRADE', {
          intent: ui.intentSelect.value,
          targetKeys: target.keys,
          targetScrap: target.totalScrap,
          allowChange: ui.changeCheck.checked,
          itemName: includeItem ? currentItemName : '',
          assetId: includeItem ? currentAssetId : ''
        });

        if (result.foundItemName) {
          updateItemBadge(result.foundItemName);
        }

        const warnings = [];
        if (result.itemNotFound) {
          warnings.push(`Item "${currentItemName || currentAssetId}" não encontrado no inventário`);
        }
        if (result.missingKeys > 0) {
          warnings.push(`Faltam ${result.missingKeys} key(s)`);
        }
        if (result.missingScrap > 0) {
          warnings.push(`Faltam ${window.TF2Currency.scrapToRefString(result.missingScrap)} ref`);
        } else if (result.missingScrap < 0) {
          warnings.push(
            `Troco incompleto: faltam ${window.TF2Currency.scrapToRefString(Math.abs(result.missingScrap))} ref do outro usuário`
          );
        }

        if (warnings.length > 0) {
          ui.status.textContent = warnings.join(' • ');
          ui.status.className = 'tf2h-status tf2h-warn';
        } else {
          const scrapLabel = window.TF2Currency.scrapToRefString(target.totalScrap);
          const itemLabel = result.foundItemName ? `${result.foundItemName} + ` : '';
          ui.status.textContent = `Inserido: ${itemLabel}${target.keys} key(s) e ${scrapLabel} ref${result.usedChange ? ' (com troco)' : ''}.`;
          ui.status.className = 'tf2h-status tf2h-ok';
        }
      } catch (error) {
        ui.status.textContent = `Erro ao preencher: ${error.message}`;
        ui.status.className = 'tf2h-status tf2h-warn';
      } finally {
        ui.applyBtn.disabled = false;
      }
    };

    ui.rateInput.addEventListener('change', () => {
      const val = parseFloat(ui.rateInput.value);
      if (val > 0) browser.storage.local.set({ keyPrice: val });
    });

    ui.refreshBtn.addEventListener('click', async () => {
      ui.status.textContent = 'Buscando cotação no backpack.tf...';
      const res = await browser.runtime.sendMessage({ type: 'FETCH_KEY_PRICE' });
      if (res?.keyPrice) {
        ui.rateInput.value = res.keyPrice;
      }
      ui.status.textContent = res?.ok
        ? `Cotação atualizada: 1 key = ${res.keyPrice} ref.`
        : `Não foi possível atualizar automaticamente (usando ${res?.keyPrice || ui.rateInput.value} ref).`;
    });

    ui.clearBtn.addEventListener('click', async () => {
      try {
        await callBridge('CLEAR_TRADE');
        ui.status.textContent = 'Troca limpa.';
        ui.status.className = 'tf2h-status';
      } catch (error) {
        ui.status.textContent = `Erro ao limpar: ${error.message}`;
        ui.status.className = 'tf2h-status tf2h-warn';
      }
    });

    ui.applyBtn.addEventListener('click', () => executeTradeFill(Boolean(currentItemName || currentAssetId)));

    const pending = stored.pendingTrade;
    const urlPartner = new URLSearchParams(window.location.search).get('partner');
    const isFresh = pending && Date.now() - pending.createdAt < 120000;

    if (isFresh && (!pending.partner || pending.partner === urlPartner)) {
      currentItemName = pending.itemName || '';
      currentAssetId = pending.assetId || currentAssetId;
      ui.intentSelect.value = pending.intent === 'buy' ? 'buy' : 'sell';
      ui.keysInput.value = pending.keys || 0;
      ui.refInput.value = pending.ref || 0;
      updateItemBadge(currentItemName);
      await browser.storage.local.remove('pendingTrade');
      setTimeout(() => executeTradeFill(true), 400);
    }
  }

  init();
})();
