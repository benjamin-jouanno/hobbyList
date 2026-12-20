import { createReadStream, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { searchShops, storeDefinitions } from "./lib/shops.js";

const root = fileURLToPath(new URL(".", import.meta.url));
const publicRoot = resolve(root, "public");
const port = Number(process.env.PORT ?? 3000);
const requestTimes = new Map();
const rateWindowMs = 10_000;
const maxSearchesPerWindow = 3;
const mimeTypes = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".txt": "text/plain; charset=utf-8",
};

function sendJson(response, status, data) {
  response.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    "x-content-type-options": "nosniff",
  });
  response.end(JSON.stringify(data));
}

function allowSearch(request) {
  const address = request.socket.remoteAddress ?? "unknown";
  const now = Date.now();
  const active = (requestTimes.get(address) ?? []).filter(
    (timestamp) => now - timestamp < rateWindowMs,
  );

  if (active.length >= maxSearchesPerWindow) {
    requestTimes.set(address, active);
    return false;
  }

  active.push(now);
  requestTimes.set(address, active);
  return true;
}

function serveStatic(pathname, response) {
  let decodedPath;
  try {
    decodedPath = decodeURIComponent(pathname);
  } catch {
    sendJson(response, 400, { error: "Le chemin demandé est invalide." });
    return;
  }

  const relativePath = decodedPath === "/" ? "index.html" : decodedPath.slice(1);
  const filePath = resolve(publicRoot, relativePath);
  if (!filePath.startsWith(`${publicRoot}${sep}`)) {
    sendJson(response, 403, { error: "Accès refusé." });
    return;
  }

  let stats;
  try {
    stats = statSync(filePath);
  } catch {
    sendJson(response, 404, { error: "La ressource demandée est introuvable." });
    return;
  }

  if (!stats.isFile()) {
    sendJson(response, 404, { error: "La ressource demandée est introuvable." });
    return;
  }

  response.writeHead(200, {
    "content-type": mimeTypes[extname(filePath)] ?? "application/octet-stream",
    "cache-control": "no-cache",
    "x-content-type-options": "nosniff",
  });
  createReadStream(filePath).pipe(response);
}

const server = createServer(async (request, response) => {
  const requestUrl = new URL(request.url ?? "/", "http://localhost");

  if (request.method !== "GET") {
    sendJson(response, 405, { error: "Cette méthode HTTP n’est pas prise en charge." });
    return;
  }

  if (requestUrl.pathname === "/api/shops") {
    sendJson(response, 200, { stores: storeDefinitions() });
    return;
  }

  if (requestUrl.pathname === "/api/search") {
    if (!allowSearch(request)) {
      sendJson(response, 429, {
        error: "Trop de recherches rapprochées. Attends quelques secondes avant de réessayer.",
      });
      return;
    }

    try {
      const result = await searchShops(requestUrl.searchParams.get("query") ?? "");
      sendJson(response, 200, result);
    } catch (error) {
      const status = error instanceof TypeError ? 400 : 500;
      sendJson(response, status, { error: error.message });
    }
    return;
  }

  serveStatic(requestUrl.pathname, response);
});

server.listen(port, "127.0.0.1", () => {
  console.log(`HobbyList est disponible sur http://localhost:${port}`);
});
