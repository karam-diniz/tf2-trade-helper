# Privacy Policy — TF2 Trade Helper

**TF2 Trade Helper** fully respects your privacy:

- **Zero personal data collection:** The extension does not collect, log, track, or transmit personal data, inventories, trade histories, or account information to any external servers.
- **Strictly local storage:** Uses only `browser.storage.local` in your browser to save the last key exchange rate (`keyPrice`) and temporarily pass clicked listing details from `backpack.tf` / `next.backpack.tf` to the Steam trade offer tab (`pendingTrade`), removing it immediately after use.
- **Network requests performed:**
  - `https://backpack.tf/`: Only when you click **Refresh** to read the public *Mann Co. Supply Crate Key* rate from the website HTML (without sending cookies).
  - `https://steamcommunity.com/tradeoffer/new/*`: Queries only the Team Fortress 2 inventory pages required to populate the trade offer you opened, using your active Steam session.
- **No automated trade submission:** The extension only selects and places items into the trade offer slots. Reviewing, confirming, and sending the offer are always performed manually by you.
