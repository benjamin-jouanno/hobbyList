import { parse } from "parse5";
import robotsParser from "robots-parser";

const USER_AGENT = "HobbyList/1.0";
const REQUEST_TIMEOUT_MS = 8000;
const ROBOTS_CACHE_MS = 60 * 60 * 1000;
const SEARCH_CACHE_MS = 2 * 60 * 1000;
const MAX_CACHE_ENTRIES = 100;
const robotsCache = new Map();
const searchCache = new Map();

const stores = [
  {
    id: "amazon",
    name: "Amazon France",
    origin: "https://www.amazon.fr",
    searchUrl(query) {
      return `${this.origin}/s?k=${encodeURIComponent(query)}`;
    },
    scraper: "amazon",
  },
  {
    id: "antretemps",
    name: "L’Antre Temps",
    origin: "https://www.antretemps.com",
    searchUrl(query) {
      const url = new URL("/dhtml/resultat_recherche.php", this.origin);
      url.searchParams.set("keywords", query);
      url.searchParams.set("ok", "Rechercher");
      return url.href;
    },
    scraper: "antretemps",
  },
];

function limitedCacheSet(cache, key, value, expiresAt) {
  if (cache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = cache.keys().next().value;
    if (oldestKey) cache.delete(oldestKey);
  }
  cache.set(key, { value, expiresAt });
}

function normalizeText(value) {
  return String(value ?? "")
    .replace(/\u00a0/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function findNodes(root, predicate, limit = Infinity) {
  const found = [];
  const stack = [...(root.childNodes ?? [])].reverse();

  while (stack.length && found.length < limit) {
    const node = stack.pop();
    if (predicate(node)) found.push(node);

    const children = node.childNodes ?? [];
    for (let index = children.length - 1; index >= 0; index -= 1) {
      stack.push(children[index]);
    }
  }

  return found;
}

function findNode(root, predicate) {
  return findNodes(root, predicate, 1)[0] ?? null;
}

function textContent(root) {
  const text = [];
  const stack = [root];

  while (stack.length) {
    const node = stack.pop();
    if (node.nodeName === "#text") text.push(node.value);

    const children = node.childNodes ?? [];
    for (let index = children.length - 1; index >= 0; index -= 1) {
      stack.push(children[index]);
    }
  }

  return text.join("");
}

function attribute(node, name) {
  return node.attrs?.find((item) => item.name === name)?.value ?? "";
}

function hasClass(node, className) {
  return attribute(node, "class").split(/\s+/).includes(className);
}

async function decodeHtmlResponse(response) {
  const contentType = response.headers.get("content-type") ?? "";
  const charset = contentType.match(/charset\s*=\s*"?([^;"\s]+)/i)?.[1] ?? "utf-8";
  let decoder;

  try {
    decoder = new TextDecoder(charset);
  } catch {
    throw new Error(`L’encodage ${charset} de la page marchande n’est pas pris en charge.`);
  }

  return decoder.decode(await response.arrayBuffer());
}

export function parseEuroPrice(value) {
  const text = normalizeText(value);
  const matches = [...text.matchAll(/(\d(?:[\d .,\u00a0]*\d)?)\s*(?:€|EUR)(?![a-z])/gi)];
  const raw = matches.at(-1)?.[1];
  if (!raw) return null;

  const compact = raw.replace(/[ \u00a0]/g, "");
  const normalized = compact.includes(",")
    ? compact.replace(/\./g, "").replace(",", ".")
    : compact;
  const amount = Number(normalized);

  if (!Number.isFinite(amount) || amount <= 0 || amount > 10000) return null;
  return Math.round(amount * 100) / 100;
}

function resolveOfferUrl(href, origin) {
  if (!href || href.startsWith("javascript:")) return null;
  try {
    const url = new URL(href, origin);
    if (url.protocol !== "https:" || url.hostname !== new URL(origin).hostname) {
      return null;
    }
    return url.href;
  } catch {
    return null;
  }
}

function resolveImageUrl(href, origin) {
  if (!href || href.startsWith("javascript:")) return null;
  try {
    const url = new URL(href, origin);
    const host = url.hostname.toLowerCase();
    const allowed =
      host === new URL(origin).hostname.toLowerCase() ||
      host === "media-amazon.com" ||
      host.endsWith(".media-amazon.com") ||
      host === "images-eu.ssl-images-amazon.com";
    return url.protocol === "https:" && allowed ? url.href : null;
  } catch {
    return null;
  }
}

function imageUrlFrom(container, origin) {
  const image = findNode(container, (node) => node.tagName === "img");
  if (!image) return null;
  for (const name of ["data-src", "data-original", "src"]) {
    const url = resolveImageUrl(attribute(image, name), origin);
    if (url) return url;
  }
  return null;
}

function parseAmazon(html, origin) {
  const document = parse(html);
  const offers = [];

  const cards = findNodes(
    document,
    (node) => node.tagName === "div" && attribute(node, "data-component-type") === "s-search-result",
    8,
  );

  for (const card of cards) {
    const titleLink = findNode(findNode(card, (node) => node.tagName === "h2") ?? card, (node) =>
      node.tagName === "a",
    );
    const priceContainer = findNode(card, (node) => hasClass(node, "a-price"));
    const priceNode = priceContainer
      ? findNode(priceContainer, (node) => hasClass(node, "a-offscreen"))
      : null;
    const title = normalizeText(textContent(titleLink ?? card));
    const url = resolveOfferUrl(attribute(titleLink ?? {}, "href"), origin);
    if (!title || !url) continue;

    offers.push({
      title,
      url,
      imageUrl: imageUrlFrom(card, origin),
      price: parseEuroPrice(textContent(priceNode ?? {})),
      availability: "",
    });
  }

  return offers;
}

function smallestOfferContainer(link, title) {
  let container = link;

  for (let depth = 0; depth < 8; depth += 1) {
    container = container.parentNode;
    if (!container) break;

    const text = normalizeText(textContent(container));
    if (text.length > 1800) break;
    if (text.includes(title) && /(?:€|EUR)/i.test(text)) return container;
  }

  return link.parentNode ?? link;
}

function parseAntreTemps(html, origin) {
  const document = parse(html);
  const offers = [];
  const seen = new Set();

  for (const heading of findNodes(document, (node) => node.tagName === "h3", 32)) {
    const link = findNode(heading, (node) => node.tagName === "a");
    if (!link) continue;

    const title = normalizeText(textContent(link));
    const url = resolveOfferUrl(attribute(link, "href"), origin);
    if (!title || !url || seen.has(url)) continue;

    const container = smallestOfferContainer(link, title);
    const text = normalizeText(textContent(container));
    if (!/(?:€|EUR)/i.test(text)) continue;

    seen.add(url);
    offers.push({
      title,
      url,
      imageUrl: imageUrlFrom(container, origin),
      price: parseEuroPrice(text),
      availability: /en stock/i.test(text)
        ? "En stock"
        : /rupture/i.test(text)
          ? "Indisponible"
          : "",
    });
    if (offers.length >= 8) break;
  }

  return offers;
}

export function parseShopResults(storeId, html) {
  const store = stores.find((item) => item.id === storeId);
  if (!store?.scraper) throw new Error("Source de recherche inconnue.");
  if (store.scraper === "amazon") return parseAmazon(html, store.origin);
  return parseAntreTemps(html, store.origin);
}

async function getRobotsRules(store, fetchImpl, now) {
  const cached = robotsCache.get(store.origin);
  if (cached && cached.expiresAt > now) return cached.value;

  const robotsUrl = new URL("/robots.txt", store.origin);
  const response = await fetchImpl(robotsUrl, {
    headers: { "user-agent": USER_AGENT, accept: "text/plain" },
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    redirect: "error",
  });
  if (!response.ok) {
    throw new Error(`Impossible de vérifier les règles robots.txt (${response.status}).`);
  }

  const rules = robotsParser(robotsUrl.href, await response.text());
  limitedCacheSet(robotsCache, store.origin, rules, now + ROBOTS_CACHE_MS);
  return rules;
}

async function searchStore(store, query, fetchImpl, now) {
  const searchUrl = store.searchUrl(query);
  if (store.unavailable) {
    return {
      id: store.id,
      name: store.name,
      searchUrl,
      status: "unavailable",
      message: store.unavailable,
      offers: [],
    };
  }

  const cacheKey = `${store.id}:${query.toLocaleLowerCase("fr")}`;
  const cached = searchCache.get(cacheKey);
  if (cached && cached.expiresAt > now) return cached.value;

  try {
    const rules = await getRobotsRules(store, fetchImpl, now);
    if (!rules.isAllowed(searchUrl, USER_AGENT)) {
      return {
        id: store.id,
        name: store.name,
        searchUrl,
        status: "unavailable",
        message: "La recherche est interdite par les règles robots.txt de cette boutique.",
        offers: [],
      };
    }

    const response = await fetchImpl(searchUrl, {
      headers: {
        "user-agent": USER_AGENT,
        accept: "text/html,application/xhtml+xml",
      },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      redirect: "error",
    });
    if (!response.ok) {
      return {
        id: store.id,
        name: store.name,
        searchUrl,
        status: "error",
        message: `La boutique a répondu avec le statut HTTP ${response.status}.`,
        offers: [],
      };
    }

    const offers = parseShopResults(store.id, await decodeHtmlResponse(response));
    const result = {
      id: store.id,
      name: store.name,
      searchUrl,
      status: offers.length ? "ok" : "empty",
      message: offers.length
        ? `${offers.length} résultat${offers.length > 1 ? "s" : ""} trouvé${offers.length > 1 ? "s" : ""}.`
        : "Aucune offre avec un prix en euros n’a été détectée.",
      offers,
    };
    limitedCacheSet(searchCache, cacheKey, result, now + SEARCH_CACHE_MS);
    return result;
  } catch (error) {
    const message =
      error.name === "TimeoutError" || error.name === "AbortError"
        ? "La recherche a dépassé le délai autorisé. Réessaie plus tard."
        : error.message === "fetch failed"
          ? "La boutique n’est pas joignable depuis l’application."
          : error.message;

    return {
      id: store.id,
      name: store.name,
      searchUrl,
      status: "error",
      message,
      offers: [],
    };
  }
}

export async function searchShops(query, options = {}) {
  const fetchImpl = options.fetchImpl ?? fetch;
  const now = options.now ?? Date.now();
  const normalizedQuery = normalizeText(query);

  if (normalizedQuery.length < 2 || normalizedQuery.length > 120) {
    throw new TypeError("La recherche doit contenir entre 2 et 120 caractères.");
  }

  const results = await Promise.all(
    stores.map((store) => searchStore(store, normalizedQuery, fetchImpl, now)),
  );

  return {
    query: normalizedQuery,
    checkedAt: new Date(now).toISOString(),
    stores: results,
  };
}

export function storeDefinitions() {
  return stores.map((store) => ({
    id: store.id,
    name: store.name,
    searchUrl: store.searchUrl("peinture"),
  }));
}
