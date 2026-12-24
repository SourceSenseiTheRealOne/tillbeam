# Tillbeam

A TypeScript SDK by Safe Chain Labs for Stellar Testnet. Sign a café payment without internet on the customer device. Let a connected till submit it. Recover the original receipt if the reply gets lost.

[Try the checkout](https://tillbeam.netlify.app/#try) · [Read the docs](https://tillbeam.netlify.app/docs/) · [Watch the captioned film](https://tillbeam.netlify.app/#story)

## Run it

With Node 26.13.1 and pnpm 12.30.1:

```sh
pnpm install --frozen-lockfile
pnpm verify
pnpm proof
pnpm demo
```

`pnpm verify` runs local tests, builds the SDK, site and searchable docs, then checks types. The website build fetches a pinned design component from GitHub and checks each digest. `pnpm proof` makes read only requests to Horizon. `pnpm demo` uses two new disposable Friendbot accounts and submits two Testnet payments. No seed, login or real money required.

For a local site with docs use `pnpm exec vite preview web --outDir ../dist/site --host 127.0.0.1`. For interaction tests install Chromium using `pnpm exec playwright install chromium` and run `pnpm test:e2e`. `LIVE=1 node tests/live.mjs` explicitly enables one additional Testnet checkout. The browser test disables network access for signing, reconnects for the merchant, counts payment submissions and reloads the page before receipt recovery. It is not a physical device test.

## Inside the SDK

```ts
import { browserJournal, checkout, createRequest, horizon, sequenceFor, signOffline } from 'tillbeam'

// Connected till
const request = createRequest(order, await sequenceFor(order.payer))
// Wallet, after independent review and consent
const signed = await signOffline(request, expectedOrder, walletSign)
// Connected till, before showing success
const till = checkout(browserJournal(), horizon)
const result = await till.submit(order, signed)
if (result.state === 'pending') {
  // On reconnect, use the saved order ID and the same journal.
  const receipt = await till.recover(order.id)
  console.log(receipt.state)
}
```

See the [installation guide](docs/index.md), [wallet callback contract](docs/guide.md) and [runnable example](examples/testnet.mjs). No npm registry release is required. The demo intentionally throws after forwarding the signed transaction. A second scan of the same authorization reads its original receipt instead of submitting again.

## Original Testnet evidence

* [2.25 XLM · ledger 6418093](https://horizon-testnet.stellar.org/transactions/8ee81703122a066516134464568f3623ca8d30aed47e8009e46dce2e331ef96b/operations)
* [5 XLM · ledger 6418094](https://horizon-testnet.stellar.org/transactions/bb30b06f87409fc1553bc7fa574376c021dd4708703ebef480d800f3915eab46/operations)

The [independent verifier](examples/proof.mjs) compares the saved order with the public transaction and operation. Testnet history may reset. Ledger data proves a transfer, not the interruption. The controlled interruption and replay checks are in the example and tests.

## Limits

Testnet only. One native XLM transfer, one classic signer. The merchant must be online. A signature is not settlement. A missing reply stays pending. Recovery never sends a new payment. Losing the journal or using another device can lose duplicate protection. A crash before broadcast can require manual reconciliation. This is not a merchant accounting system or an audited wallet. Read [security and limits](docs/security.md) before integrating.

## License

MIT for original code. See [third party notices](THIRD_PARTY.md) for site components and fonts.
