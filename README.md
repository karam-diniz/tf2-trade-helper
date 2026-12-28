# TF2 Trade Helper (Firefox Extension)

A **Manifest V3** **Vanilla JavaScript** Firefox extension that automates key/metal currency calculation and **Team Fortress 2** trade offer population directly from `backpack.tf` and `next.backpack.tf`.

---

## The Problem It Solves

In TF2 trading, prices are denominated in **Keys**, **Refined**, **Reclaimed**, and **Scrap** (a base-9 system where `1 ref = 9 scrap` and `1 rec = 3 scrap`), often involving fractional amounts like `1.33 keys` or `50.44 ref`. Adding dozens of metal pieces one by one and searching for items inside bots with 150+ inventory pages is slow and error-prone.

## Features

- **Integration with `backpack.tf` and `next.backpack.tf`:** Clicking the trade button on any classifieds listing automatically captures the item, `assetId`, price, and order side (**Selling** or **Buying**).
- **Two-sided auto-fill:** Places the target item and the exact amount of keys and metal (Refined, Reclaimed, and Scrap) into the Steam trade offer slots in a single batch.
- **Fast lookup without freezing on massive inventories:** Queries Steam's inventory JSON on demand page by page and stops early as soon as the required item/currency is found—without rendering 150 pages of bot inventory in the DOM.
- **Fractional key support:** Converts decimal key values (such as `1.33 keys`) using the current key exchange rate in `ref`.
- **Automatic key rate + manual editing:** Syncs the key price while browsing `backpack.tf`, includes an on-demand refresh button, and provides editable inputs directly inside the Steam trade screen.
- **Optional change calculation:** Disabled by default; when **Pull change** (*Puxar troco*) is checked, automatically pulls the required change from the partner's inventory if you lack smaller metal denominations.
- **Missing currency warnings:** Clearly reports the exact number of missing keys or `ref`.
- **One-click trade clear:** Removes all items added to the trade slots instantly.

---

## How It Works (Architecture)

```text
tf2-trade-helper/
├── manifest.json                 # Manifest V3 config, permissions, and script injection
├── icons/                        # Extension icons (48px, 96px, 128px)
├── src/
│   ├── background/
│   │   └── background.js         # On-demand fetching of the current key price from backpack.tf
│   ├── utils/
│   │   └── currency.js           # Fractional key conversion, base-9 math (scrap/rec/ref), and change logic
│   └── content/
│       ├── backpack.js           # Parses sell/buy listing cards on backpack.tf and next.backpack.tf
│       ├── steam.js              # Injected UI bar on Steam trade offer pages and bridge messaging
│       ├── steam-bridge.js       # Runs in the Steam page context for fast JSON lookups and batch updates
│       └── steam.css             # Dark theme styling integrated with Steam's trade UI
├── LICENSE                       # MIT License
├── PRIVACY.md                    # Privacy policy (zero data collection)
└── README.md
```

### Technical Flow

1. **Classifieds capture (`backpack.js`):** Intercepts clicks on `steamcommunity.com/tradeoffer/new/*` links, detects whether the listing is a sell or buy order, extracts the item name, `assetId`, and price, and stores them temporarily in `browser.storage.local` (`pendingTrade`).
2. **Injected Steam toolbar (`steam.js`):** When the Steam trade offer window opens, reads `pendingTrade` (if recent and matching the URL's `partner` parameter), populates the toolbar fields, and triggers the auto-fill.
3. **Optimized lookup & batch insertion (`steam-bridge.js`):** Queries Steam's native JSON inventory endpoints page by page with early exit, hooks `findAssetElement` on demand to render icons only for the selected assets, and updates `g_rgCurrentTradeStatus` in a single call via `CTradeOfferStateManager.UpdateTradeStatus()`.

---

## Local Installation on Firefox (Development)

No build step or external dependencies are required.

1. Clone or download this repository:
   ```bash
   git clone https://github.com/karam-diniz/tf2-trade-helper.git
   ```
2. Open Firefox and navigate to `about:debugging#/runtime/this-firefox`.
3. Click **Load Temporary Add-on...**.
4. Select the `manifest.json` file in the root directory of the project.

---

## How to Use

1. Open [backpack.tf](https://backpack.tf/) or [next.backpack.tf](https://next.backpack.tf/) and click the trade offer button on any listing (sell or buy order).
2. Once the Steam trade offer tab opens, the **TF2 Trade Helper** bar automatically inserts the item and matching currency.
3. For manual trades or adjustments, edit **Keys**, **Ref**, or **1 Key (ref)**, toggle **Puxar troco** (*Pull change*) if needed, and click **Inserir na troca** (*Insert into trade*) or **Limpar troca** (*Clear trade*).
4. Review the items in the trade slots and confirm/send the offer normally through Steam.

---

## Permissions Used

| Permission | Purpose |
| --- | --- |
| `storage` | Locally saves the key exchange rate and temporarily passes clicked listing details to the Steam trade tab. |
| `https://backpack.tf/*` & `https://next.backpack.tf/*` | Reads the item, price, and order side of the clicked listing and refreshes the key price. |
| `https://steamcommunity.com/tradeoffer/new/*` | Injects the control toolbar on Steam trade offer pages and populates item/currency slots. |

For more details, see [PRIVACY.md](PRIVACY.md).

---

## Packaging for Firefox Add-ons (AMO)

When creating the `.zip` package for submission to the [Firefox Add-ons Developer Hub](https://addons.mozilla.org/developers/), include only the extension files with `manifest.json` at the root:

```bash
zip -r tf2-trade-helper-amo.zip manifest.json icons/ src/
```

---

## License

Distributed under the **MIT** License. See [LICENSE](LICENSE) for more information.