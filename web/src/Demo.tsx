import { useEffect, useState } from "react";
import { Keypair, TransactionBuilder } from "@stellar/stellar-sdk/base";
import QRCode from "qrcode";
import jsQR from "jsqr";
import {
  browserJournal,
  checkout,
  createRequest,
  horizon,
  inspectRequest,
  readRequest,
  sequenceFor,
  signOffline,
  type Order,
  type Receipt,
} from "../../src/index.js";

// The handoff crosses pixels, not a string shortcut. No camera access or external QR service.
async function encode(value: string) {
  const frame = document.createElement("canvas");
  await QRCode.toCanvas(frame, value, {
    scale: 6,
    margin: 4,
    errorCorrectionLevel: "M",
  });
  return frame;
}
function scan(frame: HTMLCanvasElement) {
  const { width, height } = frame;
  const pixel = frame.getContext("2d")!.getImageData(0, 0, width, height);
  const decoded = jsQR(pixel.data, width, height);
  if (!decoded) throw Error("QR did not decode");
  return decoded.data;
}
async function fund(address: string) {
  const res = await fetch("https://friendbot.stellar.org/?addr=" + address, {
    credentials: "omit",
    signal: AbortSignal.timeout(45000),
  });
  if (!res.ok) throw Error("Friendbot unavailable");
  for (let i = 0; i < 6; i++) {
    try {
      return await sequenceFor(address);
    } catch {
      await new Promise((r) => setTimeout(r, 1400));
    }
  }
  throw Error("Waiting for Testnet");
}
const active = "tillbeam:latest";
type Phase =
  | { type: "ready" }
  | { type: "request"; order: Order; key: Keypair; qr: HTMLCanvasElement }
  | { type: "signed"; order: Order; qr: HTMLCanvasElement }
  | { type: "receipt"; receipt: Receipt };
const titles = {
  ready: "Oat latte",
  request: "Review the request",
  signed: "Signed on this device",
  pending: "Confirmation interrupted",
  paid: "Payment confirmed",
  failed: "Payment failed",
};
async function load() {
  const id = localStorage.getItem(active);
  return id ? await browserJournal().read(id) : undefined;
}
export function Demo() {
  const [state, set] = useState<Phase>({ type: "ready" }),
    [busy, wait] = useState("Checking for receipts…"),
    [error, warn] = useState("");
  useEffect(() => {
    load()
      .then((r) => {
        if (r) set({ type: "receipt", receipt: r });
        wait("");
      })
      .catch(() => wait("Enable local storage to try this demo."));
  }, []);
  async function act(label: string, fn: () => Promise<Phase>) {
    if (busy) return;
    wait(label);
    warn("");
    try {
      set(await fn());
    } catch {
      if (state.type === "signed" || state.type === "receipt") {
        const saved = await load().catch(() => null);
        if (saved) set({ type: "receipt", receipt: saved });
        warn(
          saved
            ? "Check the saved order before taking another payment."
            : "Check your connection and storage. Do not send again if the outcome is unclear.",
        );
      } else if (state.type === "request")
        warn("Cannot sign this request. Reload to create a fresh one.");
      else
        warn(
          "Could not set up Testnet. Check your connection or try again later.",
        );
    } finally {
      wait("");
    }
  }
  const receipt = state.type === "receipt" ? state.receipt : undefined;
  const title =
    state.type === "receipt" ? titles[state.receipt.state] : titles[state.type];
  const action = () => {
    if (state.type === "ready")
      return act("Funding two test accounts…", async () => {
        const key = Keypair.random(),
          order = {
            payer: key.publicKey(),
            recipient: Keypair.random().publicKey(),
            id: "cafe_" + crypto.randomUUID().slice(0, 16),
            amount: "5",
          };
        const [sequence] = await Promise.all([
          fund(order.payer),
          fund(order.recipient),
        ]);
        const qr = await encode(createRequest(order, sequence));
        inspectRequest(scan(qr), order);
        return { type: "request", order, key, qr };
      });
    if (state.type === "request")
      return act("Signing locally…", async () => {
        const request = scan(state.qr),
          view = readRequest(request);
        if (view.payer !== state.key.publicKey()) throw Error("Wrong signer");
        const signed = await signOffline(
          request,
          state.order,
          (xdr, network) => {
            const tx = TransactionBuilder.fromXDR(xdr, network);
            tx.sign(state.key);
            return tx.toXDR();
          },
        );
        return { type: "signed", order: state.order, qr: await encode(signed) };
      });
    if (state.type === "signed")
      return act("Sending to Stellar Testnet…", async () => {
        if (!navigator.onLine) throw Error("Offline");
        const signed = scan(state.qr);
        localStorage.setItem(active, state.order.id);
        const merchant = checkout(browserJournal(), {
          ...horizon,
          async send(xdr) {
            await horizon.send(xdr);
            throw Error("Controlled interruption");
          },
        });
        return {
          type: "receipt",
          receipt: await merchant.submit(state.order, signed),
        };
      });
    if (state.receipt.state === "pending")
      return act("Looking up the original payment…", async () => {
        const receipt = await checkout(browserJournal(), horizon).recover(
          state.receipt.order.id,
        );
        if (receipt.state === "pending")
          warn(
            "No final result yet. Check again in a moment. Do not pay again.",
          );
        return { type: "receipt", receipt };
      });
    if (localStorage.getItem(active) === state.receipt.order.id)
      localStorage.removeItem(active);
    set({ type: "ready" });
    warn("");
  };
  return (
    <div className="ticket" aria-busy={!!busy}>
      <div aria-live="polite">
        <h3>{title}</h3>
        {state.type === "ready" && (
          <p>
            5 XLM on Testnet. Create two disposable accounts with Stellar
            Friendbot. The signing key stays in memory.
          </p>
        )}
        {(state.type === "request" || state.type === "signed") && (
          <>
            <img
              alt={
                state.type === "request"
                  ? "Payment request QR"
                  : "Signed Testnet payment QR"
              }
              width="190"
              height="190"
              src={state.qr.toDataURL()}
            />
            <p>
              {state.type === "request"
                ? "5 XLM plus a fee of 100 stroops. You can disconnect now. Sign within five minutes."
                : "Reconnect before sending. The till saves the ID first. This test discards the reply on purpose."}
            </p>
            <code>
              Café address
              <br />
              {state.order.recipient}
            </code>
          </>
        )}
        {receipt && (
          <>
            <p>
              {receipt.state === "paid"
                ? `5 XLM verified in ledger ${receipt.ledger}.`
                : receipt.state === "pending"
                  ? "Do not pay again. You can reload this page, then check the original payment."
                  : "Stellar recorded a failed transaction."}
            </p>
            <code data-hash={receipt.hash}>{receipt.hash}</code>
            {receipt.state === "paid" && (
              <a
                href={
                  "https://horizon-testnet.stellar.org/transactions/" +
                  receipt.hash +
                  "/operations"
                }
              >
                View transfer ↗
              </a>
            )}
          </>
        )}
        {error && <p role="alert">{error}</p>}
      </div>
      <button className="primary" disabled={!!busy} onClick={action}>
        {busy ||
          (state.type === "ready"
            ? "Start checkout"
            : state.type === "request"
              ? "Sign offline"
              : state.type === "signed"
                ? "Send and drop reply"
                : receipt?.state === "pending"
                  ? "Recover receipt"
                  : "New checkout")}
      </button>
    </div>
  );
}
