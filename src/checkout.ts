import { openDB, type DBSchema } from "idb";
import { validate, type Order } from "./payment.js";

export interface RecordOnChain {
  hash: string;
  ledger: number;
  successful: boolean;
  envelope_xdr: string;
}
export type Receipt = { order: Order; hash: string } & (
  { state: "pending" } | { state: "paid" | "failed"; ledger: number }
);
export interface Journal {
  read(id: string): Promise<Receipt | undefined>;
  /** Insert only when absent. Never overwrite an earlier reservation. */
  reserve(receipt: Receipt): Promise<boolean>;
  finish(receipt: Receipt): Promise<void>;
}
export interface Transport {
  send(xdr: string): Promise<void>;
  lookup(hash: string): Promise<RecordOnChain | null>;
}
interface Database extends DBSchema {
  orders: { key: string; value: Receipt };
}
export function browserJournal(name = "tillbeam-testnet-v1"): Journal {
  const ready = openDB<Database>(name, 1, {
    upgrade(db) {
      db.createObjectStore("orders");
    },
  });
  return {
    async read(id) {
      return (await ready).get("orders", id);
    },
    async reserve(r) {
      const tx = (await ready).transaction("orders", "readwrite", {
        durability: "strict",
      });
      const exists = await tx.store.get(r.order.id);
      if (!exists) await tx.store.add(r, r.order.id);
      await tx.done;
      return !exists;
    },
    async finish(r) {
      const tx = (await ready).transaction("orders", "readwrite", {
        durability: "strict",
      });
      const old = await tx.store.get(r.order.id);
      if (!old || old.hash !== r.hash || r.state === "pending")
        throw Error("Missing matching order");
      if (old.state === "pending") await tx.store.put(r, r.order.id);
      await tx.done;
    },
  };
}
/** Trust the configured Stellar Testnet ledger reader, not the submit response. */
export function verifyPayment(
  order: Order,
  hash: string,
  row: RecordOnChain,
): Receipt {
  if (
    row.hash !== hash ||
    !Number.isSafeInteger(row.ledger) ||
    row.ledger <= 0 ||
    typeof row.successful !== "boolean" ||
    validate(row.envelope_xdr, order, true, false).hash !== hash
  )
    throw Error("Ledger mismatch");
  return {
    order,
    hash,
    state: row.successful ? "paid" : "failed",
    ledger: row.ledger,
  };
}
export function checkout(journal: Journal, network: Transport) {
  async function recover(id: string): Promise<Receipt> {
    const r = await journal.read(id);
    if (!r || r.order.id !== id) throw Error("Unknown order");
    if (r.state !== "pending") return r;
    const row = await network.lookup(r.hash).catch(() => null);
    if (!row) return r;
    const receipt = verifyPayment(r.order, r.hash, row);
    await journal.finish(receipt);
    return receipt;
  }
  async function submit(input: Order, signed: string): Promise<Receipt> {
    const { payer, recipient, amount, id } = input,
      order = { payer, recipient, amount, id };
    const { hash } = validate(signed, order, true, false);
    const existing = await journal.read(id);
    if (!existing) {
      validate(signed, order, true);
      const pending: Receipt = { hash, order, state: "pending" };
      if (await journal.reserve(pending)) {
        try {
          await network.send(signed);
        } catch {
          return pending;
        }
        return recover(id);
      }
    }
    const original = existing ?? (await journal.read(id));
    if (original?.hash !== hash)
      throw Error("Order already reserved for another payment");
    return recover(id);
  }
  return { submit, recover };
}
