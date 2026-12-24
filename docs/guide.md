# Wallet integration

The example below shows both roles. Transfer each XDR string as a QR image or through your own transport. XDR is Stellar’s transaction format. The café and the wallet never need to exchange a private key.

## Connected merchant

Use two classic Testnet public addresses. Give each order a unique public reference. Keep the order and the request hash in your own system.

```ts
import { createRequest, inspectRequest, sequenceFor } from 'tillbeam'

const order = { id: crypto.randomUUID().slice(0, 20), payer, recipient, amount: '5' }
const request = createRequest(order, await sequenceFor(payer))
const review = inspectRequest(request, order)
```

`sequenceFor` returns a decimal string. Keep it as a string even when it looks small. The request expires after five minutes. The fee is 100 stroops. Do not prepare concurrent requests from the same account.

## Offline wallet

Load your wallet before going offline. Use `readRequest` to decode the request for display. It cannot tell you who owns the destination. Check the recipient against a trusted source, not just the QR. Show the amount, destination, order ID, fee and expiry. Ask the person before signing.

```ts
import { readRequest, inspectRequest, signOffline } from 'tillbeam'

const view = readRequest(request)
const checked = inspectRequest(request, expectedOrder)
// Only after explicit approval of view and checked:
const signed = await signOffline(request, expectedOrder, walletSign)
```

`expectedOrder` comes from your purchase flow. `walletSign(unsignedXdr, networkPassphrase)` is your callback. It returns the signed envelope as a base64 string or a promise for that string. It must not submit the payment. Tillbeam checks the complete body and signature again before returning the result.

## Back at the till

```ts
import { browserJournal, checkout, horizon } from 'tillbeam'

const till = checkout(browserJournal(), horizon)
const receipt = await till.submit(order, signed)
if (receipt.state === 'paid') console.log(receipt.ledger)
```

Only `paid` confirms this payment. The default journal stores the order and transaction hash in IndexedDB before the first send. Keep the same journal name when reopening. See the [complete browser example](https://github.com/SourceSenseiTheRealOne/tillbeam/blob/main/web/src/Demo.tsx) and [recovery rules](./recovery.md).
