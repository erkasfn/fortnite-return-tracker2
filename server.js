require("dotenv").config();
const express = require("express");
const webpush = require("web-push");
const cron = require("node-cron");
const fs = require("fs");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;
const DATA_DIR = path.join(__dirname, "data");
const SUB_FILE = path.join(DATA_DIR, "subscriptions.json");
const WATCH_FILE = path.join(DATA_DIR, "watchlists.json");
const HISTORY_FILE = path.join(DATA_DIR, "history.json");
const SHOP_FILE = path.join(DATA_DIR, "previous-shop.json");
fs.mkdirSync(DATA_DIR, { recursive: true });

const readJson = (p, fallback) => {
  try { return JSON.parse(fs.readFileSync(p, "utf8")); } catch { return fallback; }
};
const writeJson = (p, value) => fs.writeFileSync(p, JSON.stringify(value, null, 2));
let subscriptions = readJson(SUB_FILE, []);
let watchlists = readJson(WATCH_FILE, {});
let history = readJson(HISTORY_FILE, {});
let previousShopIds = new Set(readJson(SHOP_FILE, []));
const LONG_ABSENCE_DAYS = Math.max(1, Number(process.env.LONG_ABSENCE_DAYS || 180));
const pushReady = !!(process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY);

if (pushReady) {
  webpush.setVapidDetails(
    process.env.VAPID_SUBJECT || "mailto:admin@example.com",
    process.env.VAPID_PUBLIC_KEY,
    process.env.VAPID_PRIVATE_KEY
  );
}

app.use(express.json({ limit: "1mb" }));
app.use(express.static(path.join(__dirname, "public")));

app.get("/api/config", (_, res) => res.json({
  pushReady,
  vapidPublicKey: process.env.VAPID_PUBLIC_KEY || ""
}));

async function fetchJson(url) {
  const r = await fetch(url, { headers: { "User-Agent": "FortniteReturnTracker/1.1" } });
  if (!r.ok) throw new Error(`Fortnite API returned ${r.status}`);
  return r.json();
}
function flattenCosmetics(value, out = [], seen = new Set()) {
  if (!value || typeof value !== "object") return out;
  if (Array.isArray(value)) { for (const x of value) flattenCosmetics(x, out, seen); return out; }
  if (typeof value.id === "string" && typeof value.name === "string" && value.images) {
    if (!seen.has(value.id)) {
      seen.add(value.id);
      out.push({
        id: value.id,
        name: value.name,
        type: value.type?.displayValue || value.type?.value || "Kosmetyk",
        rarity: value.rarity?.displayValue || value.rarity?.value || "",
        image: value.images.icon || value.images.smallIcon || value.images.featured || ""
      });
    }
  }
  for (const [k, v] of Object.entries(value)) {
    if (k === "images") continue;
    if (v && typeof v === "object") flattenCosmetics(v, out, seen);
  }
  return out;
}
async function getCatalog() {
  const json = await fetchJson("https://fortnite-api.com/v2/cosmetics/br");
  return flattenCosmetics(json.data || []);
}
async function getShop() {
  const json = await fetchJson("https://fortnite-api.com/v2/shop");
  return flattenCosmetics(json.data?.entries || []);
}

app.get("/api/cosmetics", async (req, res) => {
  try {
    const items = await getCatalog();
    const q = String(req.query.q || "").toLowerCase().trim();
    const filtered = q ? items.filter(x => x.name.toLowerCase().includes(q)) : items;
    res.json({ items: filtered.slice(0, 100), totalMatches: filtered.length });
  } catch (e) {
    res.status(502).json({ error: "Nie udało się pobrać katalogu kosmetyków.", detail: e.message });
  }
});
app.get("/api/shop", async (_, res) => {
  try {
    res.json({ items: await getShop(), checkedAt: new Date().toISOString() });
  } catch (e) {
    res.status(502).json({ error: "Nie udało się pobrać sklepu.", detail: e.message });
  }
});
app.get("/api/history", (req, res) => {
  const ids = String(req.query.ids || "").split(",").filter(Boolean).slice(0, 100);
  const result = {};
  for (const id of ids) {
    const h = history[id];
    if (!h) {
      result[id] = { known: false, lastSeenAt: null, lastReturnAt: null, returns: 0, daysSinceSeen: null };
      continue;
    }
    result[id] = {
      known: true,
      lastSeenAt: h.lastSeenAt || null,
      lastReturnAt: h.lastReturnAt || null,
      returns: h.returns || 0,
      daysSinceSeen: h.lastSeenAt ? Math.max(0, Math.floor((Date.now() - new Date(h.lastSeenAt).getTime()) / 86400000)) : null
    };
  }
  res.json(result);
});
app.post("/api/subscribe", (req, res) => {
  const { subscription, clientId } = req.body || {};
  if (!subscription?.endpoint || !subscription?.keys || !clientId)
    return res.status(400).json({ error: "Brak danych subskrypcji." });
  subscriptions = subscriptions.filter(s => s.clientId !== clientId);
  subscriptions.push({ clientId, subscription });
  writeJson(SUB_FILE, subscriptions);
  res.json({ ok: true });
});
app.post("/api/watchlist", (req, res) => {
  const { clientId, items } = req.body || {};
  if (!clientId || !Array.isArray(items)) return res.status(400).json({ error: "Nieprawidłowa lista." });
  watchlists[clientId] = items.slice(0, 100).map(x => ({
    id: String(x.id), name: String(x.name), image: String(x.image || ""), type: String(x.type || "")
  }));
  writeJson(WATCH_FILE, watchlists);
  res.json({ ok: true });
});

async function pollShop() {
  try {
    const items = await getShop();
    const currentIds = new Set(items.map(x => x.id));
    const now = new Date().toISOString();

    // Pierwsze uruchomienie tworzy punkt odniesienia, nie fałszywy alert o powrocie.
    if (previousShopIds.size === 0) {
      for (const item of items) {
        const h = history[item.id] || { firstSeenAt: now, returns: 0, lastReturnAt: null };
        h.lastSeenAt = now;
        history[item.id] = h;
      }
      writeJson(HISTORY_FILE, history);
      previousShopIds = currentIds;
      writeJson(SHOP_FILE, [...currentIds]);
      console.log("Pierwszy odczyt sklepu zapisany jako punkt odniesienia.");
      return;
    }

    const returnedItems = [];
    for (const item of items) {
      const h = history[item.id] || { firstSeenAt: now, returns: 0, lastReturnAt: null, lastSeenAt: null };
      if (!previousShopIds.has(item.id)) {
        if (h.lastSeenAt) {
          const absentDays = Math.floor((Date.now() - new Date(h.lastSeenAt).getTime()) / 86400000);
          h.returns = (h.returns || 0) + 1;
          h.lastReturnAt = now;
          if (absentDays >= LONG_ABSENCE_DAYS) returnedItems.push({ ...item, absentDays });
        }
      }
      h.lastSeenAt = now;
      history[item.id] = h;
    }
    writeJson(HISTORY_FILE, history);

    if (returnedItems.length && pushReady) {
      for (const [clientId, watched] of Object.entries(watchlists)) {
        const matches = returnedItems.filter(item => watched.some(w => w.id === item.id));
        const sub = subscriptions.find(s => s.clientId === clientId);
        if (!matches.length || !sub) continue;
        const body = matches.map(x => `${x.name} (${x.absentDays} dni)`).join(", ");
        try {
          await webpush.sendNotification(sub.subscription, JSON.stringify({
            title: "Rzadki powrót w sklepie Fortnite!",
            body,
            url: "/"
          }));
        } catch (err) {
          if (err.statusCode === 404 || err.statusCode === 410) {
            subscriptions = subscriptions.filter(s => s.clientId !== clientId);
            writeJson(SUB_FILE, subscriptions);
          } else console.error("Push error:", err.message);
        }
      }
    }

    previousShopIds = currentIds;
    writeJson(SHOP_FILE, [...currentIds]);
    console.log(`[${now}] Sklep sprawdzony; kosmetyków: ${currentIds.size}; rzadkie powroty: ${returnedItems.length}`);
  } catch (e) {
    console.error("Nie udało się sprawdzić sklepu:", e.message);
  }
}

// Jedno sprawdzenie dziennie o 01:05 czasu polskiego (strefa automatycznie uwzględnia zmianę czasu).
cron.schedule("5 1 * * *", pollShop, { timezone: "Europe/Warsaw" });

// Jednorazowe pobranie przy starcie, aby zainicjować historię lub uzupełnić dane po przerwie.
pollShop();

app.listen(PORT, () => console.log(`Fortnite Return Tracker działa na porcie ${PORT}`));
