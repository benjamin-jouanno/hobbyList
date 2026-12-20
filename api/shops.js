import { storeDefinitions } from "../lib/shops.js";

export default function handler(request, response) {
  response.setHeader("Cache-Control", "no-store");
  response.setHeader("X-Content-Type-Options", "nosniff");

  if (request.method !== "GET") {
    response.setHeader("Allow", "GET");
    response.statusCode = 405;
    response.end(JSON.stringify({ error: "Cette méthode HTTP n’est pas prise en charge." }));
    return;
  }

  response.setHeader("Content-Type", "application/json; charset=utf-8");
  response.statusCode = 200;
  response.end(JSON.stringify({ stores: storeDefinitions() }));
}
