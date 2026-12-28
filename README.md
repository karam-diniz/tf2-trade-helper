# TF2 Trade Helper (Firefox Extension)

Extensão **Manifest V3** em **JavaScript puro (Vanilla JS)** para Firefox que automatiza o cálculo de chaves/metais e o preenchimento de ofertas de troca de **Team Fortress 2** a partir do `backpack.tf` e do `next.backpack.tf`.

---

## O problema que resolve

Nas trocas de TF2, preços são expressos em **Keys**, **Refined**, **Reclaimed** e **Scrap** (sistema base-9 onde `1 ref = 9 scrap` e `1 rec = 3 scrap`), frequentemente com valores fracionados como `1.33 keys` ou `50.44 ref`. Adicionar dezenas de metais um por um e procurar itens em bots com mais de 150 páginas de inventário consome tempo e gera erros de conta.

## Funcionalidades

- **Integração com `backpack.tf` e `next.backpack.tf`:** ao clicar no botão de troca de qualquer anúncio nos classificados, captura automaticamente o item, o `assetId`, o preço e o lado da ordem (**Selling** ou **Buying**).
- **Preenchimento automático dos dois lados:** insere o item e a quantidade exata de chaves e metais (Refined, Reclaimed e Scrap) nos slots da oferta de troca da Steam em lote único.
- **Busca rápida sem travar em inventários gigantes:** consulta o JSON do inventário sob demanda página a página e interrompe o download assim que encontra o item/moeda necessário — sem renderizar 150 páginas de inventário de bots no DOM.
- **Suporte a chaves quebradas:** converte valores decimais como `1.33 keys` usando a cotação atual da chave em `ref`.
- **Cotação automática + edição manual:** sincroniza a cotação da chave ao navegar no `backpack.tf`, possui botão de atualização sob demanda e campo editável diretamente na tela de troca da Steam.
- **Troco opcional:** desativado por padrão; quando marcado (**Puxar troco**), calcula automaticamente o troco necessário do outro inventário caso falte metal fracionado.
- **Aviso de valores faltantes:** informa exatamente quantas chaves ou quantos `ref` faltam no inventário.
- **Limpar troca em 1 clique:** remove todos os itens adicionados aos slots instantaneamente.

---

## Como funciona (Arquitetura)

```text
tf2-trade-helper/
├── manifest.json                 # Configuração Manifest V3, permissões e injeção de scripts
├── icons/                        # Ícones da extensão (48px, 96px, 128px)
├── src/
│   ├── background/
│   │   └── background.js         # Busca sob demanda da cotação atual da chave no backpack.tf
│   ├── utils/
│   │   └── currency.js           # Conversão de keys quebradas, base-9 (scrap/rec/ref) e lógica de troco
│   └── content/
│       ├── backpack.js           # Leitura dos cards de venda/compra no backpack.tf e next.backpack.tf
│       ├── steam.js              # Interface injetada na tela de troca da Steam e comunicação com a bridge
│       ├── steam-bridge.js       # Executa no contexto da página da Steam para busca rápida em JSON e atualização em lote
│       └── steam.css             # Estilização dark integrada à interface da Steam
├── LICENSE                       # Licença MIT
├── PRIVACY.md                    # Política de privacidade (zero coleta de dados)
└── README.md
```

### Fluxo técnico

1. **Captura nos classificados (`backpack.js`):** intercepta o clique em links `steamcommunity.com/tradeoffer/new/*`, identifica se o card está na coluna de venda ou compra, extrai o nome do item, `assetId` e preço, e salva em `browser.storage.local` (`pendingTrade`).
2. **Barra injetada na Steam (`steam.js`):** ao abrir a janela de oferta, lê o `pendingTrade` (se recente e correspondente ao `partner` da URL), preenche os campos da barra e aciona o preenchimento.
3. **Busca otimizada e inserção em lote (`steam-bridge.js`):** consulta o endpoint JSON oficial da Steam página a página com parada antecipada (*early exit*), aplica um hook sob demanda em `findAssetElement` para renderizar apenas os ícones dos itens adicionados e atualiza `g_rgCurrentTradeStatus` de uma única vez via `CTradeOfferStateManager.UpdateTradeStatus()`.

---

## Instalação local no Firefox (Desenvolvimento)

Não há etapa de build ou dependências externas.

1. Clone ou baixe este repositório:
   ```bash
   git clone https://github.com/karam-diniz/tf2-trade-helper.git
   ```
2. Abra o Firefox e acesse `about:debugging#/runtime/this-firefox`.
3. Clique em **Carregar extensão temporária...** (*Load Temporary Add-on...*).
4. Selecione o arquivo `manifest.json` na raiz da pasta do projeto.

---

## Como usar

1. Acesse [backpack.tf](https://backpack.tf/) ou [next.backpack.tf](https://next.backpack.tf/) e clique no botão de troca de qualquer anúncio (venda ou compra).
2. Quando a janela de troca da Steam abrir, a barra **TF2 Trade Helper** preencherá automaticamente o item e as moedas correspondentes.
3. Para ajustes manuais, edite **Keys**, **Ref** ou **1 Key (ref)**, marque **Puxar troco** se desejar, e clique em **Inserir na troca** ou **Limpar troca**.
4. Confira os itens nos slots e clique normalmente em **Confirmar** e **Fazer Oferta** (*Make Offer*) na Steam.

---

## Permissões utilizadas

| Permissão | Finalidade |
| --- | --- |
| `storage` | Salvar localmente a cotação da chave e transferir temporariamente os dados do anúncio clicado para a aba da Steam. |
| `https://backpack.tf/*` e `https://next.backpack.tf/*` | Ler o item, preço e tipo de ordem do anúncio clicado e atualizar a cotação da chave. |
| `https://steamcommunity.com/tradeoffer/new/*` | Injetar a barra de controle na tela de oferta de troca e preencher os slots de itens/moedas. |

Para mais detalhes, consulte [PRIVACY.md](PRIVACY.md).

---

## Empacotamento para a loja do Firefox (AMO)

Ao gerar o `.zip` para envio no [Firefox Add-ons Developer Hub](https://addons.mozilla.org/developers/), inclua apenas os arquivos da extensão com o `manifest.json` na raiz:

```bash
zip -r tf2-trade-helper-amo.zip manifest.json icons/ src/
```

---

## Licença

Distribuído sob a licença **MIT**. Consulte [LICENSE](LICENSE) para mais informações.
