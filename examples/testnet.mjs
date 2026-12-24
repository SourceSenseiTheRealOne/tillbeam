// Only public order data reaches the disk. Use a new directory per run.
import { Keypair, TransactionBuilder } from "@stellar/stellar-sdk/base";
import {
  createRequest,
  signOffline,
  checkout,
  horizon,
  sequenceFor,
} from "tillbeam";
import { mkdir, readFile, writeFile, rename } from "node:fs/promises";
import { setTimeout as wait } from "node:timers/promises";
import assert from "node:assert/strict";
const session = crypto.randomUUID().slice(0, 12);
const dir = `.private/${session}`;
await mkdir(dir, { recursive: true });
const file = (id) => `${dir}/${id}.json`;
// Single writer CLI. In a multi process merchant use a transactional journal instead.
function journal() {
  return {
    async read(id) {
      try {
        return JSON.parse(await readFile(file(id), "utf8"));
      } catch (e) {
        if (e.code !== "ENOENT") throw e;
      }
    },
    async reserve(r) {
      try {
        await writeFile(file(r.order.id), JSON.stringify(r), {
          flag: "wx",
          flush: true,
        });
        return true;
      } catch (e) {
        if (e.code === "EEXIST") return false;
        throw e;
      }
    },
    async finish(r) {
      const path = file(r.order.id);
      await writeFile(path + ".new", JSON.stringify(r), { flush: true });
      await rename(path + ".new", path);
    },
  };
}
const payer = Keypair.random(),
  recipient = Keypair.random().publicKey();
async function fund(a) {
  const r = await fetch("https://friendbot.stellar.org/?addr=" + a, {
    signal: AbortSignal.timeout(60000),
  });
  if (!r.ok) throw Error("Friendbot unavailable: " + r.status);
  for (let i = 0; i < 10; i++) {
    try {
      await sequenceFor(a);
      return;
    } catch {
      await wait(1500);
    }
  }
  throw Error("Account not yet indexed");
}
await Promise.all([payer.publicKey(), recipient].map(fund));
const wallet = (xdr, network) => {
  const tx = TransactionBuilder.fromXDR(xdr, network);
  tx.sign(payer);
  return tx.toXDR();
};
const receipts = [];
for (const mode of ["normal", "lost"]) {
  const order = {
    id: `${mode}-${session}`,
    amount: mode === "lost" ? "5" : "2.25",
    payer: payer.publicKey(),
    recipient,
  };
  const request = createRequest(order, await sequenceFor(order.payer));
  const signed = await signOffline(request, order, wallet);
  let sends = 0,
    dropped = false;
  const transport = {
    ...horizon,
    async send(xdr) {
      sends++;
      console.log(mode, "reserved", (await journal().read(order.id)).hash);
      await horizon.send(xdr);
      if (mode === "lost") {
        dropped = true;
        throw Error("Controlled loss after forwarding");
      }
    },
  };
  let receipt = await checkout(journal(), transport).submit(order, signed);
  console.log(mode, "initial", receipt.state);
  if (mode === "lost") assert.equal(receipt.state, "pending");
  const reopened = checkout(journal(), transport);
  for (let i = 0; i < 12 && receipt.state === "pending"; i++) {
    await wait(1500);
    receipt = await reopened.recover(order.id);
  }
  assert.equal(receipt.state, "paid");
  assert.equal(dropped, mode === "lost");
  assert.deepEqual(await reopened.submit(order, signed), receipt);
  assert.equal(sends, 1);
  receipts.push({ ...receipt, mode, sends });
  console.log("verified", receipt.hash, receipt.ledger, "submissions", sends);
}
await writeFile(
  `${dir}/receipts.json`,
  JSON.stringify(receipts, null, 2) + "\n",
);
console.log("Public evidence:", `${dir}/receipts.json`);
