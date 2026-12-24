import "fake-indexeddb/auto";
import { expect, it } from "vitest";
import {
  Keypair,
  TransactionBuilder,
  Networks,
} from "@stellar/stellar-sdk/base";
import { createRequest, signOffline, inspectRequest } from "../src/payment.js";
import { checkout, browserJournal, verifyPayment } from "../src/checkout.js";
const k = Keypair.random(),
  order = {
    id: "cafe-A",
    payer: k.publicKey(),
    recipient: Keypair.random().publicKey(),
    amount: "5",
  };
const unsigned = createRequest(order, "210"),
  hash = inspectRequest(unsigned, order).hash;
const wallet = (s: string) => {
  const t = TransactionBuilder.fromXDR(s, Networks.TESTNET);
  t.sign(k);
  return t.toXDR();
};
const signed = await signOffline(unsigned, order, wallet);
const settlement = { hash, successful: true, ledger: 99, envelope_xdr: signed };
it("journals before submission, survives a lost reply and reopens without another POST", async () => {
  let writes = 0,
    visible = false,
    recorded = false;
  const storage = browserJournal("test-A");
  const network = {
    async send() {
      writes++;
      recorded = (await storage.read(order.id))?.hash === hash;
      throw new Error("dropped");
    },
    async lookup() {
      return visible ? settlement : null;
    },
  };
  const pay = checkout(storage, network);
  const states = await Promise.all([
    pay.submit(order, signed),
    pay.submit(order, signed),
  ]);
  expect(writes).toBe(1);
  expect(recorded).toBe(true);
  expect(states.map((s) => s.state)).toEqual(["pending", "pending"]);
  expect(JSON.stringify(await storage.read(order.id))).not.toContain(signed);
  visible = true;
  const opened = checkout(browserJournal("test-A"), network);
  expect(await opened.recover(order.id)).toMatchObject({
    hash,
    state: "paid",
    ledger: 99,
  });
  expect((await opened.submit(order, signed)).state).toBe("paid");
  expect(writes).toBe(1);
  await expect(
    opened.submit(order, wallet(createRequest(order, "211"))),
  ).rejects.toThrow();
});
it("does not trust an outer success with another transfer or memo", () => {
  for (const field of [
    { id: "wrong" },
    { amount: "4" },
    { recipient: k.publicKey() },
    { payer: order.recipient },
  ])
    expect(() =>
      verifyPayment({ ...order, ...field }, hash, settlement),
    ).toThrow();
  expect(() =>
    verifyPayment(order, hash, {
      ...settlement,
      envelope_xdr: wallet(createRequest(order, "222")),
    }),
  ).toThrow();
  expect(
    verifyPayment(order, hash, { ...settlement, successful: false }).state,
  ).toBe("failed");
});
it("never sends if storage fails", async () => {
  let calls = 0;
  const api = checkout(
    {
      ...browserJournal("test-B"),
      reserve: async () => {
        throw Error("full");
      },
    },
    {
      async send() {
        calls++;
      },
      async lookup() {
        return null;
      },
    },
  );
  await expect(api.submit(order, signed)).rejects.toThrow("full");
  expect(calls).toBe(0);
});
