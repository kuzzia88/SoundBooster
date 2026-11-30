let host = location.hostname;
let tabId;
let db = 0;
let ctx;

const parse = (text) => (text ?? "").split("\n")
  .map((d) => d.trim().replace(/^https?:\/\//, "").split("/")[0].replace(/^www\./, ""))
  .filter(Boolean);
const entry = (text) => parse(text).filter((d) => host === d || host.endsWith("." + d))
  .sort((a, b) => b.length - a.length)[0];

function targetDb(s) {
  const mode = s.mode ?? "all";
  if (s.active === false || entry(s.black)) return 0;
  if (mode === "all") return s["db:all"] ?? 0;
  if (mode === "current") return s["db:tab:" + tabId] ?? s["remember:" + host] ?? 0;
  const e = entry(s.white);
  return e ? s["db:site:" + e] ?? 0 : 0;
}

const canRoute = (m) => {
  const src = m.currentSrc;
  if (!src || m._sbCors === "pending") return false;
  if (src.startsWith("blob:") || m.crossOrigin != null) return true;
  return new URL(src, location.href).origin === location.origin;
};

function reloadWithCors(media) {
  media._sbCors = "pending";
  const src = media.currentSrc;
  chrome.runtime.sendMessage({ cors: new URL(src).hostname }).then((ok) => {
    if (!ok) { media._sbCors = "failed"; return; }
    const time = media.currentTime, playing = !media.paused;
    const resume = () => { media.currentTime = time; if (playing) media.play().catch(() => {}); };
    const failed = () => {
      media.removeEventListener("loadedmetadata", loaded);
      media._sbCors = "failed";
      media.removeAttribute("crossorigin");
      media.src = src;
      media.addEventListener("loadedmetadata", resume, { once: true });
    };
    const loaded = () => {
      // Else a later error (next track) would run `failed` and jump back to this old src.
      media.removeEventListener("error", failed);
      media._sbCors = "ok";
      media.addEventListener("error", () => retryCors(media));
      resume();
      apply(media);
    };
    media.addEventListener("loadedmetadata", loaded, { once: true });
    media.addEventListener("error", failed, { once: true });
    media.crossOrigin = "anonymous";
    media.src = src;
  }).catch(() => { media._sbCors = "failed"; });
}

// The element stays in CORS mode, so a next track from a host without the header fails: allow it, load again once.
function retryCors(media) {
  const src = media.src;
  if (!src.startsWith("http") || media._sbRetried === src) return;
  media._sbRetried = src;
  chrome.runtime.sendMessage({ cors: new URL(src).hostname }).then((ok) => {
    if (ok && media.src === src) {
      media.src = src;
      media.play().catch(() => {});
    }
  }).catch(() => {});
}

function apply(media) {
  const factor = Math.pow(10, db / 20);
  if (!media._sbGain && media._sbBase === undefined && factor === 1) return;

  const canStart = navigator.userActivation?.hasBeenActive;
  if (!media._sbGain && factor > 1 && canStart && !media._sbCors && !canRoute(media)
      && media.currentSrc.startsWith("http")) reloadWithCors(media);

  if (!media._sbGain && factor !== 1 && canStart && canRoute(media)) {
    try {
      ctx ??= new AudioContext();
      const node = ctx.createGain();
      ctx.createMediaElementSource(media).connect(node).connect(ctx.destination);
      media._sbGain = node;
      if (media._sbBase !== undefined) media.volume = media._sbBase;
    } catch {}
  }

  if (media._sbGain) {
    ctx.resume();
    media._sbGain.gain.value = factor;
    return;
  }

  if (media._sbBase === undefined) media._sbBase = media.volume;
  media._sbSet = Math.min(1, media._sbBase * factor);
  media.volume = media._sbSet;
}

const applyAll = () => document.querySelectorAll("audio, video").forEach(apply);

// Local copy of storage: slider drags send many changes to every frame, no storage read per step.
let store = {};
function refresh() {
  const next = targetDb(store);
  if (next === db) return;
  db = next;
  applyAll();
}

document.addEventListener("play", (e) => e.target.matches?.("audio, video") && apply(e.target), true);
document.addEventListener("volumechange", (e) => {
  const m = e.target;
  if (m._sbGain || m._sbBase === undefined || Math.abs(m.volume - m._sbSet) < 1e-6) return;
  m._sbBase = m.volume;
  apply(m);
}, true);
for (const type of ["pointerdown", "keydown"]) addEventListener(type, applyAll, { capture: true, once: true });

(async () => {
  const tab = await chrome.runtime.sendMessage("tab").catch(() => null);
  tabId = tab?.id;
  host = tab?.host || host;
  store = await chrome.storage.local.get(null);
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "local") return;
    for (const [k, c] of Object.entries(changes)) {
      if ("newValue" in c) store[k] = c.newValue;
      else delete store[k];
    }
    refresh();
  });
  refresh();
})();
