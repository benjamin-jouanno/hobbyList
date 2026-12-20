import { searchShops } from "../lib/shops.js";

const requestTimes = new Map();
const rateWindowMs = 10_000;
const maxSearchesPerWindow = 3;

function allowSearch(request) {
  const address =
    request.headers["x-forwarded-for"]?.split(",")[0].trim() ??
    request.socket?.remoteAddress ??
    "unknown";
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

export default async function handler(request, response) {
  response.setHeader("Cache-Control", "no-store");
  response.setHeader("X-Content-Type-Options", "nosniff");

  if (request.method !== "GET") {
    response.setHeader("Allow", "GET");
    response.setHeader("Content-Type", "application/json; charset=utf-8");
    response.statusCode = 405;
    response.end(JSON.stringify({ error: "Cette méthode HTTP n’est pas prise en charge." }));
    return;
  }

  if (!allowSearch(request)) {
    response.setHeader("Content-Type", "application/json; charset=utf-8");
    response.statusCode = 429;
    response.end(
      JSON.stringify({
        error: "Trop de recherches rapprochées. Attends quelques secondes avant de réessayer.",
      }),
    );
    return;
  }

  const query = new URL(request.url ?? "/", "https://hobbylist.invalid").searchParams.get(
    "query",
  );

  try {
    const result = await searchShops(query ?? "");
    response.setHeader("Content-Type", "application/json; charset=utf-8");
    response.statusCode = 200;
    response.end(JSON.stringify(result));
  } catch (error) {
    response.setHeader("Content-Type", "application/json; charset=utf-8");
    response.statusCode = error instanceof TypeError ? 400 : 500;
    response.end(JSON.stringify({ error: error.message }));
  }
}
