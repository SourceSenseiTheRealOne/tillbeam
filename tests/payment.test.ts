import { it, expect, vi } from "vitest";
import {
  Keypair,
  TransactionBuilder,
  Networks,
} from "@stellar/stellar-sdk/base";
import { createRequest, signOffline, inspectRequest } from "../src/payment.js";
const mia = Keypair.random(),
  leo = Keypair.random();
const order = {
  payer: mia.publicKey(),
  recipient: leo.publicKey(),
  amount: "5",
  id: "latte-24",
};
const wallet = (xdr: string) => {
  const tx = TransactionBuilder.fromXDR(xdr, Networks.TESTNET);
  tx.sign(mia);
  return tx.toXDR();
};
it("hands a wallet exactly one reviewed test XLM payment without fetching", async () => {
  const req = createRequest(order, "9007199254740993");
  const view = inspectRequest(req, order);
  expect(view.sequence).toBe("9007199254740994");
  expect(view.fee).toBe("100");
  const result = await signOffline(req, order, wallet);
  expect(
    TransactionBuilder.fromXDR(result, Networks.TESTNET)
      .hash()
      .reduce((s, n) => s + n.toString(16).padStart(2, "0"), ""),
  ).toBe(view.hash);
});
it("returns exactly 32 bytes as lowercase hexadecimal for Horizon", () => {
  expect(inspectRequest(createRequest(order, "100"), order).hash).toMatch(
    /^[a-f0-9]{64}$/,
  );
});
it("rejects altered orders before wallet access", async () => {
  let calls = 0;
  const req = createRequest(order, "100");
  for (const update of [
    { amount: "6" },
    { recipient: Keypair.random().publicKey() },
    { id: "other" },
    { payer: leo.publicKey() },
  ])
    await expect(
      signOffline(req, { ...order, ...update }, (x) => {
        calls++;
        return wallet(x);
      }),
    ).rejects.toThrow();
  expect(calls).toBe(0);
});
it("rejects noncanonical amounts and self payment", () => {
  for (const amount of [
    "0",
    "5e1",
    "1.00000001",
    "-1",
    "٠",
    " 1",
    "1.0x",
    "01",
  ])
    expect(() => createRequest({ ...order, amount }, "1")).toThrow();
  expect(() =>
    createRequest({ ...order, recipient: order.payer }, "1"),
  ).toThrow();
});
it("rejects the wrong wallet and signed requests", async () => {
  const req = createRequest(order, "100");
  await expect(
    signOffline(req, order, (t) => {
      const tx = TransactionBuilder.fromXDR(t, Networks.TESTNET);
      tx.sign(leo);
      return tx.toXDR();
    }),
  ).rejects.toThrow();
  expect(() => inspectRequest(wallet(req), order)).toThrow();
});
it("rejects expired requests", () => {
  const req = createRequest(order, "101");
  vi.useFakeTimers();
  try {
    vi.advanceTimersByTime(301000);
    expect(() => inspectRequest(req, order)).toThrow();
  } finally {
    vi.useRealTimers();
  }
});
