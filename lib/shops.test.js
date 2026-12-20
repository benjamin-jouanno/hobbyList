import assert from "node:assert/strict";
import test from "node:test";
import { parseEuroPrice, parseShopResults, searchShops, storeDefinitions } from "./shops.js";

test("parseEuroPrice reads French decimals and spaced thousands", () => {
  assert.equal(parseEuroPrice("4,75 €"), 4.75);
  assert.equal(parseEuroPrice("1 234,50 EUR"), 1234.5);
  assert.equal(parseEuroPrice("Peinture 18 ml — 5.20 EUR"), 5.2);
  assert.equal(parseEuroPrice("Prix indisponible"), null);
});

test("parseShopResults extracts Antre Temps product details safely", () => {
  const html = `
    <article>
      <h3><a href="/peinture-or">Peinture or 18 ml</a></h3>
      <img data-src="/images/peinture-or.jpg" alt="">
      <p>En stock</p>
      <p>Prix : 4,75 €</p>
    </article>
    <article>
      <h3><a href="https://example.com/outside">Lien externe</a></h3>
      <p>Prix : 3,50 €</p>
    </article>`;

  assert.deepEqual(parseShopResults("antretemps", html), [
    {
      title: "Peinture or 18 ml",
      url: "https://www.antretemps.com/peinture-or",
      imageUrl: "https://www.antretemps.com/images/peinture-or.jpg",
      price: 4.75,
      availability: "En stock",
    },
  ]);
});

test("parseShopResults extracts only same-store Amazon offers", () => {
  const html = `
    <div data-component-type="s-search-result">
      <h2><a href="/dp/paint-123"><span>Gold paint</span></a></h2>
      <img src="https://malicious.example/paint.jpg" data-src="https://m.media-amazon.com/images/I/paint.jpg" alt="">
      <span class="a-price"><span class="a-offscreen">5,20 €</span></span>
    </div>
    <div data-component-type="s-search-result">
      <h2><a href="https://example.com/product"><span>External result</span></a></h2>
      <img src="https://example.com/product.jpg" alt="">
      <span class="a-price"><span class="a-offscreen">3,00 €</span></span>
    </div>`;

  const offers = parseShopResults("amazon", html);
  assert.equal(offers.length, 1);
  assert.deepEqual(offers[0], {
    title: "Gold paint",
    url: "https://www.amazon.fr/dp/paint-123",
    imageUrl: "https://m.media-amazon.com/images/I/paint.jpg",
    price: 5.2,
    availability: "",
  });
});

test("online shop list contains only Amazon and Antre Temps", async () => {
  const requests = [];
  const fetchImpl = async (input) => {
    const url = new URL(input);
    requests.push(url);

    if (url.pathname === "/robots.txt") {
      const rules =
        url.hostname === "www.amazon.fr"
          ? "User-agent: *\nDisallow: /s\nAllow: /"
          : "User-agent: *\nAllow: /";
      return new Response(rules);
    }

    if (
      url.hostname === "www.antretemps.com" &&
      url.pathname === "/dhtml/resultat_recherche.php"
    ) {
      const html =
        '<article><h3><a href="/peinture-or">Peinture Caméléon</a></h3><p>4,75 &euro;</p></article>';
      const bytes = Uint8Array.from([...html], (character) => character.charCodeAt(0));
      return new Response(bytes, {
        headers: { "content-type": "text/html; charset=windows-1252" },
      });
    }

    throw new Error(`Unexpected request: ${url.href}`);
  };

  const result = await searchShops("NMM or test", {
    fetchImpl,
    now: 1_800_000_000_000,
  });

  const amazon = result.stores.find((store) => store.id === "amazon");
  const antreTemps = result.stores.find((store) => store.id === "antretemps");

  assert.equal(amazon.status, "unavailable");
  assert.equal(antreTemps.status, "ok");
  assert.equal(antreTemps.offers[0].price, 4.75);
  assert.equal(antreTemps.offers[0].title, "Peinture Caméléon");
  assert.deepEqual(result.stores.map((store) => store.id), ["amazon", "antretemps"]);
  assert.deepEqual(storeDefinitions().map((store) => store.id), ["amazon", "antretemps"]);
  assert.equal(
    requests.some((url) => ["myhobby.place", "www.philibertnet.com"].includes(url.hostname)),
    false,
  );
});
