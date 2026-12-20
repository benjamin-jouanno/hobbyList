import assert from "node:assert/strict";
import test from "node:test";
import searchHandler from "../api/search.js";
import shopsHandler from "../api/shops.js";

function createResponse() {
  return {
    headers: {},
    setHeader(name, value) {
      this.headers[name] = value;
    },
    end(body) {
      this.body = JSON.parse(body);
    },
  };
}

test("shops endpoint returns the supported stores and rejects other methods", () => {
  const response = createResponse();
  shopsHandler({ method: "GET" }, response);

  assert.equal(response.statusCode, 200);
  assert.deepEqual(
    response.body.stores.map((store) => store.id),
    ["amazon", "antretemps"],
  );
  assert.equal(response.headers["X-Content-Type-Options"], "nosniff");

  const rejected = createResponse();
  shopsHandler({ method: "POST" }, rejected);
  assert.equal(rejected.statusCode, 405);
  assert.equal(rejected.headers.Allow, "GET");
});

test("search endpoint validates the query before contacting shops", async () => {
  const response = createResponse();
  await searchHandler(
    { method: "GET", url: "/api/search?query=x", headers: {} },
    response,
  );

  assert.equal(response.statusCode, 400);
  assert.match(response.body.error, /entre 2 et 120 caractères/);
});

test("search endpoint rejects unsupported methods", async () => {
  const response = createResponse();
  await searchHandler({ method: "POST", url: "/api/search", headers: {} }, response);

  assert.equal(response.statusCode, 405);
  assert.equal(response.headers.Allow, "GET");
});
