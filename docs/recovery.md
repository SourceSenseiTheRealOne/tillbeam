# Receipt recovery

When the till loses its reply, **do not ask the customer to pay again**. Keep the original order ID. On restart:

```ts
import { browserJournal, checkout, horizon } from 'tillbeam'

const journal = browserJournal()
const saved = await journal.read(orderId)
if (saved) {
  const receipt = await checkout(journal, horizon).recover(orderId)
  console.log(receipt.state, receipt.hash)
}
```

`recover` never submits a transaction. It looks up the saved hash and checks the signed payment against the stored order. A successful response from the submission endpoint alone never marks an order paid.

| State | Meaning | What to do |
| --- | --- | --- |
| `pending` | No verified outcome yet | Check the same hash again later |
| `paid` | A matching successful payment is on the ledger | Record the order once in your own system |
| `failed` | A matching failed transaction is on the ledger | Reconcile before issuing any new order |

A timeout, missing record or rejected submission may leave a payment pending. If the app closes after reserving the order but before forwarding the envelope, there may be no transaction to find. The default journal deliberately does not save signed envelopes. A permanent unknown requires manual reconciliation. Never treat expiry or missing history as proof of failure.

A second scan of the same signed envelope reads the same record. A different hash for that order is rejected. A ledger mismatch throws an error. For your own storage implement `Journal.read`, atomic `reserve` and `finish` with a conditional update for the same hash. A shared merchant needs shared storage with a unique order key.

## Inspect the original transfers

* [2.25 XLM in ledger 6418093](https://horizon-testnet.stellar.org/transactions/8ee81703122a066516134464568f3623ca8d30aed47e8009e46dce2e331ef96b/operations)
* [5 XLM in ledger 6418094](https://horizon-testnet.stellar.org/transactions/bb30b06f87409fc1553bc7fa574376c021dd4708703ebef480d800f3915eab46/operations)

The 5 XLM example suppressed the application's response deliberately. Horizon proves the payment, not the simulated interruption. [Stellar’s submission guidance](https://developers.stellar.org/docs/build/guides/transactions/submit-transaction-wait) explains why you save the hash first.
