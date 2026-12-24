import {
  Account,
  Asset,
  Keypair,
  Memo,
  Networks,
  Operation,
  StrKey,
  Transaction,
  TransactionBuilder,
} from "@stellar/stellar-sdk/base";

export interface Order {
  readonly id: string;
  readonly payer: string;
  readonly recipient: string;
  readonly amount: string;
}
export type Wallet = (
  unsignedXdr: string,
  network: string,
) => Promise<string> | string;
const unix = () => Math.floor(Date.now() / 1000);
const net = Networks.TESTNET;
const lifetime = 300;
function build(order: Order, sequence: string, expiry: number) {
  if (
    ![order.payer, order.recipient].every(
      (a) => typeof a === "string" && StrKey.isValidEd25519PublicKey(a),
    ) ||
    order.payer === order.recipient
  )
    throw Error("Two different classic accounts required");
  if (typeof order.id !== "string" || !/^[A-Za-z0-9_-]{1,28}$/.test(order.id))
    throw Error("Invalid order ID");
  if (
    typeof order.amount !== "string" ||
    !/^(0|[1-9]\d{0,11})(\.\d{1,7})?$/.test(order.amount) ||
    !/[1-9]/.test(order.amount)
  )
    throw Error("Invalid XLM amount");
  if (
    typeof sequence !== "string" ||
    !/^(0|[1-9]\d{0,18})$/.test(sequence) ||
    BigInt(sequence) >= 9223372036854775807n
  )
    throw Error("Invalid sequence");
  return new TransactionBuilder(new Account(order.payer, sequence), {
    fee: "100",
    networkPassphrase: net,
  })
    .addMemo(Memo.text(order.id))
    .addOperation(
      Operation.payment({
        destination: order.recipient,
        asset: Asset.native(),
        amount: order.amount,
      }),
    )
    .setTimebounds(0, expiry)
    .build();
}
export function createRequest(order: Order, currentSequence: string) {
  return build(order, currentSequence, unix() + lifetime).toXDR();
}

export function decode(xdr: string) {
  if (
    typeof xdr !== "string" ||
    xdr.length > 1024 ||
    !/^AAAAAg[A-Za-z0-9+/]*={0,2}$/.test(xdr)
  )
    throw Error("Expected classic Testnet XDR");
  const tx = new Transaction(xdr, net);
  if (tx.toXDR() !== xdr) throw Error("Noncanonical envelope");
  return tx;
}
export function digest(tx: Transaction) {
  return Array.from(tx.hash(), (n) => n.toString(16).padStart(2, "0")).join("");
}
// Rebuild the entire allowed transaction. Checking individual fields alone misses preconditions and hidden operations.
export function validate(
  xdr: string,
  order: Order,
  signed: boolean,
  checkTime = true,
) {
  const tx = decode(xdr),
    expires = Number(tx.timeBounds?.maxTime);
  const now = unix();
  if (
    !Number.isSafeInteger(expires) ||
    expires <= 0 ||
    (checkTime && (expires <= now || expires > now + lifetime))
  )
    throw Error("Expired or invalid request time");
  const expected = build(order, (BigInt(tx.sequence) - 1n).toString(), expires);
  if (digest(tx) !== digest(expected))
    throw Error("Payment does not match order");
  const sig = tx.signatures[0];
  if (!signed && tx.signatures.length) throw Error("Already signed");
  if (signed) {
    const key = Keypair.fromPublicKey(order.payer);
    if (
      tx.signatures.length !== 1 ||
      !sig ||
      !key.signatureHint().every((n, i) => n === sig.hint.value[i]) ||
      !key.verify(tx.hash(), sig.signature)
    )
      throw Error("Wrong payment signature");
  }
  return { fee: tx.fee, sequence: tx.sequence, hash: digest(tx), expires };
}
export function inspectRequest(request: string, order: Order) {
  return validate(request, order, false);
}
export async function signOffline(
  request: string,
  order: Order,
  wallet: Wallet,
) {
  const original = inspectRequest(request, order);
  const signed = await wallet(request, net);
  if (validate(signed, order, true).hash !== original.hash)
    throw Error("Wallet changed the transaction");
  return signed;
}

/** Untrusted display data. Confirm against a trusted recipient and the purchase before authorizing. */
export function readRequest(request: string): Order {
  const tx = decode(request),
    op = tx.operations[0];
  if (op?.type !== "payment" || !op.asset.isNative() || tx.memo.type !== "text")
    throw Error("Not a Tillbeam request");
  const id = new TextDecoder("utf-8", { fatal: true }).decode(
    tx.memo.value as Uint8Array,
  );
  const order = {
    payer: tx.source,
    recipient: op.destination,
    amount: op.amount,
    id,
  };
  inspectRequest(request, order);
  return order;
}
