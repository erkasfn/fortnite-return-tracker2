
const $ = id => document.getElementById(id);

const KEY = "frt-client-id";
const LIST = "frt-watchlist";
const LANG_KEY = "frt-language";

const clientId = localStorage.getItem(KEY) ||
  (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random());

localStorage.setItem(KEY, clientId);

let watchlist = JSON.parse(localStorage.getItem(LIST) || "[]");
let deferredInstall = null;
let currentLanguage = localStorage.getItem(LANG_KEY) || "pl";
let currentFilter = "all";
let shopItems = [];
let shopCheckedAt = null;
let timer;

const translations = {
  pl: {
    heroEyebrow: "TWÓJ SKLEP. TWOJE ZASADY.",
    heroDescription: "Dodaj ulubione kosmetyki do obserwowanych i otrzymaj powiadomienie, gdy pojawią się w sklepie.",
    enablePush: "♧ Włącz powiadomienia",
    pushInactive: "Powiadomienia nieaktywne",
    pushActive: "Powiadomienia włączone ✓",
    schedule: "Automatyczne sprawdzanie: codziennie o 01:05 (czas polski).",
    collection: "TWOJA KOLEKCJA",
    watched: "Obserwowane przedmioty",
    emptyWatchlist: "Nie obserwujesz jeszcze żadnych przedmiotów.",
    database: "BAZA KOSMETYKÓW",
    findItem: "Znajdź przedmiot",
    searchPlaceholder: "Wpisz nazwę skina, kilofa, emotki…",
    searchHint: "Wpisz nazwę, aby wyszukać kosmetyki.",
    searchMore: "Wpisz co najmniej 2 znaki.",
    searching: "Wyszukiwanie…",
    noResults: "Brak wyników.",
    live: "NA ŻYWO",
    currentShop: "Aktualny sklep",
    refresh: "Odśwież",
    all: "Wszystkie",
    skins: "Skórki",
    pickaxes: "Kilofy",
    gliders: "Lotnie",
    emotes: "Emotki",
    loadingShop: "Ładowanie sklepu…",
    downloadingShop: "Pobieranie sklepu…",
    noShop: "Brak pozycji sklepu.",
    watchedTag: "OBSERWOWANY",
    added: "Dodano",
    add: "＋ Dodaj",
    remove: "Usuń",
    maxItems: "Maksymalnie 100 obserwowanych przedmiotów.",
    noImage: "BRAK GRAFIKI",
    noHistory: "Historia zbiera się od uruchomienia trackera",
    lastSeen: "Ostatnio:",
    today: "dzisiaj",
    daysAgo: "dni temu",
    returns: "Powroty:",
    lastReturn: "Ostatni powrót:",
    noData: "Brak danych",
    checked: "Pobrano:",
    footer: "Nieoficjalny projekt fanowski, niezwiązany z Epic Games. Dane:",
    pushUnsupported: "Ta przeglądarka nie obsługuje push.",
    pushNotReady: "Serwer nie ma jeszcze skonfigurowanych kluczy powiadomień.",
    pushDenied: "Nie przyznano zgody na powiadomienia.",
    pushSaveError: "Nie udało się zapisać subskrypcji.",
    pushError: "Nie udało się włączyć powiadomień.",
    noType: "Kosmetyk",
    install: "＋ Zainstaluj",
    fetched: "Pobrano:"
  },

  en: {
    heroEyebrow: "YOUR SHOP. YOUR RULES.",
    heroDescription: "Add your favorite cosmetics to your watchlist and get notified when they appear in the shop.",
    enablePush: "♧ Enable notifications",
    pushInactive: "Notifications inactive",
    pushActive: "Notifications enabled ✓",
    schedule: "Automatic checking: every day at 01:05 (Polish time).",
    collection: "YOUR COLLECTION",
    watched: "Watched items",
    emptyWatchlist: "You are not watching any items yet.",
    database: "COSMETIC DATABASE",
    findItem: "Find an item",
    searchPlaceholder: "Enter a skin, pickaxe or emote name…",
    searchHint: "Enter a name to search for cosmetics.",
    searchMore: "Enter at least 2 characters.",
    searching: "Searching…",
    noResults: "No results found.",
    live: "LIVE",
    currentShop: "Current shop",
    refresh: "Refresh",
    all: "All",
    skins: "Skins",
    pickaxes: "Pickaxes",
    gliders: "Gliders",
    emotes: "Emotes",
    loadingShop: "Loading shop…",
    downloadingShop: "Downloading shop…",
    noShop: "No shop items available.",
    watchedTag: "WATCHED",
    added: "Added",
    add: "＋ Add",
    remove: "Remove",
    maxItems: "Maximum 100 watched items.",
    noImage: "NO IMAGE",
    noHistory: "History is being collected since tracker launch",
    lastSeen: "Last seen:",
    today: "today",
    daysAgo: "days ago",
    returns: "Returns:",
    lastReturn: "Last return:",
    noData: "No data",
    checked: "Updated:",
    footer: "Unofficial fan project, not affiliated with Epic Games. Data:",
    pushUnsupported: "This browser does not support push notifications.",
    pushNotReady: "The server has not configured notification keys yet.",
    pushDenied: "Notification permission was not granted.",
    pushSaveError: "Failed to save subscription.",
    pushError: "Failed to enable notifications.",
    noType: "Cosmetic",
    install: "＋ Install",
    fetched: "Updated:"
  }
};

const t = key => translations[currentLanguage][key] || key;

const esc = s => String(s || "").replace(/[&<>"']/g, c => ({
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;"
}[c]));

const placeholder = "data:image/svg+xml;charset=UTF-8," +
  encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160" viewBox="0 0 160 160"><rect width="160" height="160" rx="14" fill="#252a38"/><text x="80" y="91" text-anchor="middle" font-size="54" fill="#929bad">?</text><text x="80" y="125" text-anchor="middle" font-size="11" fill="#929bad">${t("noImage")}</text></svg>`);

const imageCache = new Map();

function applyLanguage() {
  document.documentElement.lang = currentLanguage;

  document.querySelectorAll("[data-i18n]").forEach(el => {
    el.textContent = t(el.dataset.i18n);
  });

  document.querySelectorAll("[data-i18n-html]").forEach(el => {
    if (el.dataset.i18nHtml === "heroTitle") {
      el.innerHTML = currentLanguage === "pl"
        ? "Nie przegap<br><em>powrotu.</em>"
        : "Never miss<br><em>a return.</em>";
    }
  });

  document.querySelectorAll("[data-i18n-placeholder]").forEach(el => {
    el.placeholder = t(el.dataset.i18nPlaceholder);
  });

  $("language").textContent = currentLanguage === "pl"
    ? "EN 🇬🇧"
    : "PL 🇵🇱";

  $("install").textContent = t("install");

  if (Notification.permission === "granted" &&
      $("pushStatus").dataset.enabled === "1") {
    $("pushStatus").textContent = t("pushActive");
  } else if ($("pushStatus").dataset.enabled !== "error") {
    $("pushStatus").textContent = t("pushInactive");
  }

  $("count").textContent = `${watchlist.length} / 100`;

  renderList();

  if (shopItems.length) {
    renderShop();
  }

  if ($("search").value.trim().length >= 2) {
    search();
  }
}

$("language").onclick = () => {
  currentLanguage = currentLanguage === "pl" ? "en" : "pl";
  localStorage.setItem(LANG_KEY, currentLanguage);
  applyLanguage();
};

function getAlternativeImages(id) {
  if (imageCache.has(id)) return imageCache.get(id);

  const promise = fetch("/api/cosmetic-images/" + encodeURIComponent(id))
    .then(r => {
      if (!r.ok) throw new Error("API error");
      return r.json();
    })
    .then(d => d.images || [])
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
    loading="lazy"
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
  return v
    ? new Date(v).toLocaleDateString(currentLanguage === "pl" ? "pl-PL" : "en-GB")
    : t("noData");
}

function historyHtml(h) {
  if (!h || !h.known) {
    return `<div class="history-line"><span class="history-chip">${t("noHistory")}</span></div>`;
  }

  return `<div class="history-line">
    <span class="history-chip">${t("lastSeen")} ${h.daysSinceSeen === 0 ? t("today") : h.daysSinceSeen + " " + t("daysAgo")}</span>
    <span class="history-chip">${t("returns")} ${h.returns}</span>
    <span class="history-chip">${t("lastReturn")} ${date(h.lastReturnAt)}</span>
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

function translatedType(type) {
  if (currentLanguage !== "en") return type || t("noType");

  const value = String(type || "").toLowerCase();

  if (value === "outfit" || value === "skin") return "Skin";
  if (value === "pickaxe") return "Pickaxe";
  if (value === "glider") return "Glider";
  if (value === "emote" || value === "emoji") return "Emote";
  if (value === "backpack") return "Back Bling";

  return type || t("noType");
}

async function renderList() {
  const host = $("watchlist");

  if (!watchlist.length) {
    host.innerHTML = `<p class="muted">${t("emptyWatchlist")}</p>`;
    return;
  }

  const stats = await getHistory(watchlist.map(x => x.id));

  host.innerHTML = watchlist.map(x => `
    <div class="item">
      ${imageTag(x)}
      <div class="item-info">
        <b>${esc(x.name)}</b>
        <small>${esc(translatedType(x.type))}</small>
        ${historyHtml(stats[x.id])}
      </div>
      <button class="remove" data-remove="${esc(x.id)}">${t("remove")}</button>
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
    alert(t("maxItems"));
    return;
  }

  watchlist.push(x);
  syncList();
  search();
}

/* FILTROWANIE SKLEPU */

function normalizeType(type) {
  return String(type || "")
    .toLowerCase()
    .trim()
    .replace(/[\s_-]+/g, "");
}


function matchesFilter(item, filter) {
  if (filter === "all") return true;

  const type = String(item.type || "")
    .toLowerCase()
    .trim()
    .replace(/[\s_-]+/g, "");

  const name = String(item.name || "").toLowerCase();

  const categories = {
    outfit: [
      "outfit",
      "skin"
    ],
    pickaxe: [
      "pickaxe"
    ],
    glider: [
      "glider"
    ],
    emote: [
      "emote",
      "emoji"
    ]
  };

  // Odrzucanie samochodów i kosmetyków pojazdów
  const vehicleTypes = [
    "vehicle",
    "car",
    "cardecal",
    "vehiclebody",
    "vehicledriver",
    "vehiclemod",
    "vehicledrift",
    "vehicledrifttrail",
    "vehicleboost",
    "vehiclerim",
    "vehiclewheel",
    "vehicledriver",
    "vehicledriverstyle"
  ];

  if (
    vehicleTypes.some(v => type.includes(v)) ||
    name.includes("vehicle")
  ) {
    return false;
  }

  return (categories[filter] || []).includes(type);
}

function renderShop() {
  const filtered = shopItems.filter(x => matchesFilter(x, currentFilter));

  $("shopItems").innerHTML = filtered.length
    ? filtered.map(x => `
        <div class="shop-card">
          ${imageTag(x)}
          <b title="${esc(x.name)}">${esc(x.name)}</b>
          ${watchlist.some(w => w.id === x.id)
            ? `<span class="tag">${t("watchedTag")}</span>`
            : ""}
        </div>
      `).join("")
    : `<p class="muted">${t("noShop")}</p>`;

  bindImages($("shopItems"));

  if (shopCheckedAt) {
    $("checkedAt").textContent =
      t("checked") + " " +
      new Date(shopCheckedAt).toLocaleString(
        currentLanguage === "pl" ? "pl-PL" : "en-GB"
      );
  }
}

$("shopFilters").querySelectorAll("[data-filter]").forEach(button => {
  button.onclick = () => {
    currentFilter = button.dataset.filter;

    $("shopFilters").querySelectorAll(".filter-btn").forEach(b => {
      b.classList.toggle("active", b === button);
    });

    renderShop();
  };
});

async function search() {
  const q = $("search").value.trim();

  if (q.length < 2) {
    $("results").innerHTML = `<p class="muted">${t("searchMore")}</p>`;
    return;
  }

  $("results").innerHTML = `<p class="muted">${t("searching")}</p>`;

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
            <small>${esc(translatedType(x.type))} ${esc(x.rarity || "")}</small>
            ${historyHtml(stats[x.id])}
          </div>
          <button data-add="${esc(x.id)}">
            ${watchlist.some(i => i.id === x.id) ? t("added") : t("add")}
          </button>
        </div>
      `).join("")
      : `<p class="muted">${t("noResults")}</p>`;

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
  $("shopItems").innerHTML = `<p class="muted">${t("downloadingShop")}</p>`;

  try {
    const r = await fetch("/api/shop");
    const d = await r.json();

    if (!r.ok) throw Error(d.error);

    shopItems = d.items || [];
    shopCheckedAt = d.checkedAt;

    renderShop();

  } catch (e) {
    $("shopItems").innerHTML = `<p class="muted">${esc(e.message)}</p>`;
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
      throw Error(t("pushUnsupported"));
    }

    const cfg = await (await fetch("/api/config")).json();

    if (!cfg.pushReady) {
      throw Error(t("pushNotReady"));
    }

    if (await Notification.requestPermission() !== "granted") {
      throw Error(t("pushDenied"));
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

    if (!r.ok) throw Error(t("pushSaveError"));

    $("pushStatus").dataset.enabled = "1";
    $("pushStatus").textContent = t("pushActive");

  } catch (e) {
    $("pushStatus").dataset.enabled = "error";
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

applyLanguage();
syncList();
loadShop();
