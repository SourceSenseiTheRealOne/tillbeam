# Quickstart

Tillbeam lets a wallet sign an XLM payment without an internet connection. A connected merchant sends it to Stellar Testnet. If the reply goes missing, the merchant can reopen the checkout and look up the same payment.

[Try the café checkout](https://tillbeam.netlify.app/#try) or [read the source](https://github.com/SourceSenseiTheRealOne/tillbeam).

## Run the example

Use Node 26.13.1 and pnpm 12.30.1. You do not need an account or a secret.

```sh
git clone https://github.com/SourceSenseiTheRealOne/tillbeam.git
cd tillbeam
pnpm install --frozen-lockfile
pnpm test
pnpm demo
```

The example asks Friendbot for two disposable Testnet accounts. It sends 2.25 XLM normally, then 5 XLM with an intentional interruption after submission. It reopens the journal, looks up the payment and scans the same authorization again. Each order must have one submission. If setup is rate limited, try again later. Test XLM has no monetary value.

## Verify independently

`pnpm proof` reads the original public records directly from Horizon. To check a new run instead, pass the path printed by the demo to `node examples/proof.mjs`. The verifier compares the payment operation, amount, asset, source, destination, reference and ledger. Testnet resets can remove historical records.

## Use the SDK in another project

This version ships from source, not the npm registry. From the repository root:

```sh
pnpm build:sdk
npm pack
```

The pinned Stellar dependency declares an older Axios version. Tillbeam imports only its base module and uses native fetch. Package manager overrides do not carry over to consumers. In a clean npm application, pin the patched dependency before installing the tarball. For an existing app, review and merge that override with its own policy.

```sh
npm pkg set overrides.axios=1.23.0
npm install /path/to/tillbeam-0.1.0.tgz
npm audit
```

Import from `tillbeam` in an ES module. The package does not include the website or the film.

[Integrate a wallet](./guide.md)
