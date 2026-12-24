import { StrKey } from "@stellar/stellar-sdk/base";
import type { Transport } from "./checkout.js";
const base = "https://horizon-testnet.stellar.org";
function request(path: string, body?: URLSearchParams) {
  return fetch(base + path, {
    method: body ? "POST" : "GET",
    body,
    signal: AbortSignal.timeout(25000),
    redirect: "error",
    cache: "no-store",
    credentials: "omit",
  });
}
export async function sequenceFor(address: string): Promise<string> {
  if (!StrKey.isValidEd25519PublicKey(address)) throw Error("Invalid payer");
  const r = await request("/accounts/" + address);
  if (!r.ok) throw Error("Cannot read the Testnet account");
  const o = await r.json();
  if (o.account_id !== address || typeof o.sequence !== "string")
    throw Error("Invalid account response");
  return o.sequence;
}
export const horizon: Transport = {
  async send(xdr) {
    const res = await request(
      "/transactions",
      new URLSearchParams({ tx: xdr }),
    );
    if (!res.ok) throw Error("Check the ledger before retrying");
  },
  async lookup(hash) {
    if (!/^[a-f0-9]{64}$/.test(hash)) throw Error("Invalid transaction hash");
    const res = await request("/transactions/" + hash);
    if (res.status === 404) return null;
    if (!res.ok) throw Error("Testnet unavailable");
    return await res.json();
  },
};
