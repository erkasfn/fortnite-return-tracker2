
const $ = id => document.getElementById(id);
const KEY = "frt-client-id";
const LIST = "frt-watchlist";

const clientId = localStorage.getItem(KEY) ||
  (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random());

localStorage.setItem(KEY, clientId);

let watchlist = JSON.parse(localStorage.getItem(LIST) || "[]");
let deferredInstall = null;

const esc = s => String(s || "").replace(/[&<>"']/g, c => ({
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;"
}[c]));

const placeholder = "data:image/svg+xml;charset=UTF-8," +
  encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160" viewBox="0 0 160 160"><rect width="160" height="160" rx="14" fill="#252a38"/><text x="80" y="91" text-anchor="middle" font-size="54" fill="#929bad">?</text><text x="80" y="125" text-anchor="middle" font-size="11" fill="#929bad">BRAK GRAFIKI</text></svg>');

const imageCache = new Map();

function getAlternativeImages(id) {
  if (imageCache.has(id)) return imageCache.get(id);

  const promise = fetch(
    "https://fortnite-api.com/v2/cosmetics/br/" + encodeURIComponent(id)
  )
    .then(r => {
      if (!r.ok) throw Error("API error");
      return r.json();
    })
    .then(d => {
      const images = d?.data?.images || {};

      return [
        images.featured,
        images.icon,
        images.smallIcon,
        images.other,
        images.background
      ].filter((url, i, arr) =>
        typeof url === "string" &&
        url.length > 0 &&
        arr.indexOf(url) === i
      );
    })
    .catch(() => []);

  imageCache.set(id, promise);
  return promise;
}

function testImage(url) {
  return new Promise(resolve => {
    const img = new Image();

    img.onload = () => resolve(true);
    img.onerror = () => resolve(false);

    img.src = url;
  });
}

async function recoverImage(img) {
  if (img.dataset.recovering === "1") return;

  img.dataset.recovering = "1";

  const id = img.dataset.itemId;
  const original = img.dataset.original || "";
  const alternatives = await getAlternativeImages(id);

  for (const url of alternatives) {
    if (url === original) continue;

    if (await testImage(url)) {
      img.src = url;
      img.dataset.recovering = "0";
      return;
    }
  }

  img.onerror = null;
  img.src = placeholder;
}

function bindImages(root) {
  root.querySelectorAll("img[data-item-id]").forEach(img => {
    img.onerror = () => recoverImage(img);

    // Próba odzyskania grafiki także wtedy,
    // gdy przedmiot od początku nie miał obrazka.
    if (!img.dataset.original) {
      recoverImage(img);
    }
  });
}

function imageTag(item) {
  const url = typeof item.image === "string" ? item.image : "";

  return `<img
    data-item-id="${esc(item.id)}"
    data-original="${esc(url)}"
    src="${esc(url || placeholder)}"
    alt="${esc(item.name)}"
  >`;
}

function syncList() {
  localStorage.setItem(LIST, JSON.stringify(watchlist));

  $("count").textContent = `${watchlist.length} / 100`;

  renderList();

  fetch("/api/watchlist", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ clientId, items: watchlist })
  }).catch(() => {});
}

function date(v) {
  return v ? new Date(v).toLocaleDateString("pl-PL") : "Brak danych";
}

function historyHtml(h) {
  if (!h || !h.known) {
    return '<div class="history-line"><span class="history-chip">Historia zbiera się od uruchomienia trackera</span></div>';
  }

  return `<div class="history-line">
    <span class="history-chip">Ostatnio: ${h.daysSinceSeen === 0 ? "dzisiaj" : h.daysSinceSeen + " dni temu"}</span>
    <span class="history-chip">Powroty: ${h.returns}</span>
    <span class="history-chip">Ostatni powrót: ${date(h.lastReturnAt)}</span>
  </div>`;
}

async function getHistory(ids) {
  try {
    return await (await fetch(
      "/api/history?ids=" + encodeURIComponent(ids.join(","))
    )).json();
  } catch {
    return {};
  }
}

async function renderList() {
  const host = $("watchlist");

  if (!watchlist.length) {
    host.innerHTML = '<p class="muted">Nie obserwujesz jeszcze żadnych przedmiotów.</p>';
    return;
  }

  const stats = await getHistory(watchlist.map(x => x.id));

  host.innerHTML = watchlist.map(x => `
    <div class="item">
      ${imageTag(x)}
      <div class="item-info">
        <b>${esc(x.name)}</b>
        <small>${esc(x.type || "Kosmetyk")}</small>
        ${historyHtml(stats[x.id])}
      </div>
      <button class="remove" data-remove="${esc(x.id)}">Usuń</button>
    </div>
  `).join("");

  bindImages(host);

  host.querySelectorAll("[data-remove]").forEach(b => {
    b.onclick = () => {
      watchlist = watchlist.filter(x => x.id !== b.dataset.remove);
      syncList();
    };
  });
}

function addItem(x) {
  if (watchlist.some(i => i.id === x.id)) return;

  if (watchlist.length >= 100) {
    alert("Maksymalnie 100 obserwowanych przedmiotów.");
    return;
  }

  watchlist.push(x);
  syncList();
  search();
}

let timer;

async function search() {
  const q = $("search").value.trim();

  if (q.length < 2) {
    $("results").innerHTML = '<p class="muted">Wpisz co najmniej 2 znaki.</p>';
    return;
  }

  $("results").innerHTML = '<p class="muted">Wyszukiwanie…</p>';

  try {
    const r = await fetch("/api/cosmetics?q=" + encodeURIComponent(q));
    const d = await r.json();

    if (!r.ok) throw Error(d.error);

    const stats = await getHistory(d.items.map(x => x.id));

    $("results").innerHTML = d.items.length
      ? d.items.map(x => `
        <div class="item">
          ${imageTag(x)}
          <div class="item-info">
            <b>${esc(x.name)}</b>
            <small>${esc(x.type)} ${esc(x.rarity)}</small>
            ${historyHtml(stats[x.id])}
          </div>
          <button data-add="${esc(x.id)}">
            ${watchlist.some(i => i.id === x.id) ? "Dodano" : "＋ Dodaj"}
          </button>
        </div>
      `).join("")
      : '<p class="muted">Brak wyników.</p>';

    bindImages($("results"));

    $("results").querySelectorAll("[data-add]").forEach(b => {
      b.onclick = () => {
        const x = d.items.find(i => i.id === b.dataset.add);
        if (x) addItem(x);
      };
    });

  } catch (e) {
    $("results").innerHTML = `<p class="muted">${esc(e.message)}</p>`;
  }
}

$("search").addEventListener("input", () => {
  clearTimeout(timer);
  timer = setTimeout(search, 350);
});

async function loadShop() {
  $("shop").innerHTML = '<p class="muted">Pobieranie sklepu…</p>';

  try {
    const r = await fetch("/api/shop");
    const d = await r.json();

    if (!r.ok) throw Error(d.error);

    $("shop").innerHTML = d.items.length
      ? `<div class="shop-grid">${d.items.map(x => `
          <div class="shop-card">
            ${imageTag(x)}
            <b>${esc(x.name)}</b>
            ${watchlist.some(w => w.id === x.id)
              ? '<span class="tag">OBSERWOWANY</span>'
              : ''}
          </div>
        `).join("")}</div>`
      : '<p class="muted">Brak pozycji sklepu.</p>';

    bindImages($("shop"));

    $("checkedAt").textContent =
      "Pobrano: " + new Date(d.checkedAt).toLocaleString("pl-PL");

  } catch (e) {
    $("shop").innerHTML = `<p class="muted">${esc(e.message)}</p>`;
  }
}

$("refresh").onclick = loadShop;

function decodeKey(s) {
  const p = "=".repeat((4 - s.length % 4) % 4);
  const raw = atob((s + p).replace(/-/g, "+").replace(/_/g, "/"));

  return Uint8Array.from(
    [...raw].map(c => c.charCodeAt(0))
  );
}

async function enablePush() {
  try {
    if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
      throw Error("Ta przeglądarka nie obsługuje push.");
    }

    const cfg = await (await fetch("/api/config")).json();

    if (!cfg.pushReady) {
      throw Error("Serwer nie ma jeszcze skonfigurowanych kluczy powiadomień.");
    }

    if (await Notification.requestPermission() !== "granted") {
      throw Error("Nie przyznano zgody na powiadomienia.");
    }

    const reg = await navigator.serviceWorker.register("/sw.js");

    let sub = await reg.pushManager.getSubscription();

    if (!sub) {
      sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: decodeKey(cfg.vapidPublicKey)
      });
    }

    const r = await fetch("/api/subscribe", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ clientId, subscription: sub })
    });

    if (!r.ok) throw Error("Nie udało się zapisać subskrypcji.");

    $("pushStatus").textContent = "Powiadomienia włączone ✓";

  } catch (e) {
    $("pushStatus").textContent = e.message;
    alert(e.message);
  }
}

$("enablePush").onclick = enablePush;

window.addEventListener("beforeinstallprompt", e => {
  e.preventDefault();
  deferredInstall = e;
  $("install").hidden = false;
});

$("install").onclick = async () => {
  if (deferredInstall) {
    deferredInstall.prompt();
    await deferredInstall.userChoice;
    deferredInstall = null;
    $("install").hidden = true;
  }
};

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("/sw.js").catch(() => {});
}

syncList();
loadShop();
