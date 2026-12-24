import "@fontsource-variable/space-grotesk";
import "@fontsource/ibm-plex-mono/latin-500.css";
import { createRoot } from "react-dom/client";
import GlareHover from "./.generated/GlareHover";
const one = <T extends HTMLElement = HTMLElement>(s: string) =>
  document.querySelector<T>(s)!;
const story = one("#story"),
  art = one<HTMLCanvasElement>(".art canvas"),
  beats = [...document.querySelectorAll("article")];
const reduced = matchMedia("(prefers-reduced-motion: reduce)"),
  buttons = ["Start", "Bob", "Mia", "Leo", "Receipt"].map((name, i) => {
    const btn = document.createElement("button");
    btn.textContent = name;
    btn.onclick = () =>
      window.scrollTo({
        top: ((story.offsetHeight - innerHeight) * i) / 4,
        behavior: "smooth",
      });
    one("#chapters").append(btn);
    return btn;
  });
declare global {
  interface Window {
    ScrollCraft: {
      mount: (
        el: HTMLElement,
        opt: { lerp: number },
      ) => { destroy: () => void };
    };
  }
}
async function start() {
  await Promise.all([
    document.fonts.load('700 36px "Space Grotesk Variable"'),
    document.fonts.load('500 30px "IBM Plex Mono"'),
  ]);
  const set = await import("./scene")
    .then((x) => x.createSet(art))
    .catch(() => null);
  if (set) one(".art").classList.add("ready");
  let last = -1,
    sc: ReturnType<typeof window.ScrollCraft.mount> | undefined;
  function update() {
    const p = Math.min(
        1,
        Math.max(0, Number(story.style.getPropertyValue("--sc-p")) || 0),
      ),
      i = Math.round(4 * p);
    if (p === last) return;
    last = p;
    set?.draw(p);
    story.dataset.step = String(i);
    story.setAttribute("data-sc-verify-state", String(p));
    buttons.forEach((b, j) => b.setAttribute("aria-current", String(i === j)));
    beats.forEach((b, j) => {
      b.inert = i !== j;
      b.classList.toggle("current", i === j);
    });
  }
  const observer = new MutationObserver(update);
  function motion() {
    observer.disconnect();
    sc?.destroy();
    sc = undefined;
    last = -1;
    story.style.removeProperty("height");
    story.style.removeProperty("--sc-p");
    document.documentElement.classList.remove("moving");
    beats.forEach((b) => (b.inert = false));
    set?.draw(0);
    if (
      reduced.matches ||
      !window.ScrollCraft ||
      matchMedia("(max-height: 570px)").matches
    )
      return;
    document.documentElement.classList.add("moving");
    observer.observe(story, { attributes: true, attributeFilter: ["style"] });
    sc = window.ScrollCraft.mount(one("main"), { lerp: 0.16 });
    update();
  }
  // Pinning changes the story height after native fragment navigation.
  // Keep the destination in view unless the visitor has already moved away.
  const target = document.querySelector(".block:target");
  const top = target?.getBoundingClientRect().top;
  motion();
  if (sc && target && top !== undefined && Math.abs(top) < innerHeight / 2) {
    target.scrollIntoView({ behavior: "instant" });
  }
  reduced.addEventListener("change", motion);
  matchMedia("(max-height: 570px)").addEventListener("change", motion);
}
window.addEventListener("load", () => void start(), { once: true });
const modal = one<HTMLDialogElement>("dialog"),
  video = one<HTMLVideoElement>("video");
// Keep the full caption readable below the picture on small displays.
const smallScreen = matchMedia("(max-width: 650px)");
const track = video.textTracks[0]!;
const caption = one("#caption");
function showCue() {
  caption.hidden = track.mode !== "hidden";
  caption.textContent =
    (track.activeCues?.[0] as VTTCue | undefined)?.text ?? "";
}
function fitCaptions() {
  track.mode =
    smallScreen.matches && !document.fullscreenElement ? "hidden" : "showing";
  showCue();
}
track.addEventListener("cuechange", showCue);
video.textTracks.addEventListener("change", showCue);
smallScreen.addEventListener("change", fitCaptions);
document.addEventListener("fullscreenchange", fitCaptions);
one("#watch").onclick = () => {
  fitCaptions();
  modal.showModal();
  video.play().catch(() => {});
};
one("#close").onclick = () => modal.close();
modal.onclose = () => video.pause();
fetch("/receipts.json")
  .then((r) => r.json())
  .then(
    (
      rows: {
        hash: string;
        order: { amount: string };
        mode: string;
        ledger: number;
      }[],
    ) =>
      createRoot(one("#payments")).render(
        rows.map((r) => (
          <GlareHover
            key={r.hash}
            width="100%"
            height="auto"
            background="transparent"
            borderColor="transparent"
            borderRadius="0px"
            glareColor="#84bb70"
            glareOpacity={0.26}
          >
            <a
              className="row"
              href={
                "https://horizon-testnet.stellar.org/transactions/" +
                r.hash +
                "/operations"
              }
            >
              <strong>{r.order.amount} XLM</strong>
              <span>
                {r.mode === "lost" ? "Recovered payment" : "Regular checkout"}
              </span>
              <code>
                {r.hash.slice(0, 10)}…{r.hash.slice(-6)}
              </code>
              <span>Ledger {r.ledger} ↗</span>
            </a>
          </GlareHover>
        )),
      ),
  );

const demo = createRoot(one("#demo"));
demo.render(<p>Loading checkout…</p>);
import("./Demo")
  .then(({ Demo }) => demo.render(<Demo />))
  .catch(() =>
    demo.render(<p>Checkout unavailable. Reconnect and reload the page.</p>),
  );
