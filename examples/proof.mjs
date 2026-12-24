// Independent, read only. No signing or SDK imports.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const rows = JSON.parse(
  await readFile(process.argv[2] || "web/public/receipts.json", "utf8"),
);
const api = "https://horizon-testnet.stellar.org";
async function get(path) {
  const r = await fetch(api + path, { signal: AbortSignal.timeout(15000) });
  assert.equal(r.status, 200);
  return await r.json();
}
assert.equal(
  (await get("/")).network_passphrase,
  "Test SDF Network ; September 2015",
);
assert.ok(rows.length >= 2);
assert.equal(new Set(rows.map((r) => r.hash)).size, rows.length);
assert.equal(new Set(rows.map((r) => r.order.id)).size, rows.length);
for (const { order, hash, ledger } of rows) {
  assert.match(hash, /^[0-9a-f]{64}$/);
  const path = "/transactions/" + hash;
  const [tx, ops] = await Promise.all([get(path), get(path + "/operations")]);
  assert.equal(tx.successful, true);
  assert.equal(tx.ledger, ledger);
  assert.equal(tx.hash, hash);
  assert.equal(tx.source_account, order.payer);
  assert.equal(tx.memo_type, "text");
  assert.equal(tx.memo, order.id);
  assert.equal(tx.operation_count, 1);
  const [op] = ops._embedded.records;
  assert.equal(op.type, "payment");
  assert.equal(op.transaction_hash, hash);
  assert.equal(op.transaction_successful, true);
  assert.equal(op.asset_type, "native");
  assert.equal(op.from, order.payer);
  assert.equal(op.to, order.recipient);
  const [units, frac = ""] = order.amount.split(".");
  assert.equal(op.amount, `${units}.${frac.padEnd(7, "0")}`);
  console.log(order.id, op.amount, "XLM", ledger, hash);
}
