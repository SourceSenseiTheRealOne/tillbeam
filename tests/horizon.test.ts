import { it, expect, vi } from "vitest";
import { Keypair } from "@stellar/stellar-sdk/base";
import {
  horizon,
  sequenceFor,
  createRequest,
  inspectRequest,
  readRequest,
} from "../src/index.js";
const order = {
  payer: Keypair.random().publicKey(),
  recipient: Keypair.random().publicKey(),
  id: "pourover",
  amount: "2.25",
};
it("reads back the details to show a person without making a network request", () => {
  const never = vi
    .spyOn(globalThis, "fetch")
    .mockRejectedValue(Error("offline"));
  try {
    const req = createRequest(order, "99");
    const seen = readRequest(req);
    expect(seen).toEqual({ ...order, amount: "2.2500000" });
    expect(inspectRequest(req, seen).fee).toBe("100");
    expect(never).not.toHaveBeenCalled();
  } finally {
    never.mockRestore();
  }
});
it("uses only Testnet and treats not found as unresolved", async () => {
  const f = vi
    .spyOn(globalThis, "fetch")
    .mockResolvedValueOnce(
      Response.json({ account_id: order.payer, sequence: "9007199254740993" }),
    )
    .mockResolvedValueOnce(new Response(null, { status: 404 }));
  try {
    expect(await sequenceFor(order.payer)).toBe("9007199254740993");
    expect(await horizon.lookup("a".repeat(64))).toBeNull();
    expect(f.mock.calls.map((x) => x[0])).toEqual([
      "https://horizon-testnet.stellar.org/accounts/" + order.payer,
      "https://horizon-testnet.stellar.org/transactions/" + "a".repeat(64),
    ]);
    await expect(horizon.lookup("../")).rejects.toThrow();
  } finally {
    f.mockRestore();
  }
});
