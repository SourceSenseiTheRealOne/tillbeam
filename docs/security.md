# Security and limits

This is an experimental Testnet SDK. Do not use it with real funds or personal wallets. It has not been independently audited.

* **Offline means signing.** The merchant needs network access to prepare and submit. An offline signature does not reserve funds. The account sequence, balance or required fee can change before settlement.
* **One supported shape.** A classic account signs one native XLM payment on Stellar Testnet. No tokens, fee bumps, contracts, multisignature or mainnet. Use positive decimal amounts with at most seven fractional digits. References use 1 to 28 ASCII letters, digits, underscores or hyphens.
* **Trust boundaries.** The wallet must verify who it pays. The merchant trusts its order source, local clock, journal and configured ledger reader. This is not a light client. The SDK cannot mark your own accounting system as credited.
* **Recovery scope.** Duplicate submission protection applies to one shared journal and order ID. Clearing browser data, using another origin or creating a fresh order loses that protection. Multiple devices need a common transactional journal. Keep private details out of the public memo.
* **Browser demo.** Both roles run in one tab. The demo decodes QR pixels locally. It does not use a physical camera or prove a device handoff. Disposable signing keys stay in memory. Public order details persist in this browser. Friendbot and Horizon receive public account or transaction data and normal connection metadata.

[Back to the checkout](https://tillbeam.netlify.app/#try)
