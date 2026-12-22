export const HEX_COLOR_PATTERN = /^#[\da-f]{6}$/i;
const STORE_HOSTS = {
  amazon: "www.amazon.fr",
  antretemps: "www.antretemps.com",
  myhobby: "myhobby.place",
  philibert: "www.philibertnet.com",
};
function isPaint(value) {
  return (
    value &&
    typeof value.id === "string" &&
    typeof value.name === "string" &&
    typeof value.brand === "string" &&
    typeof value.reference === "string" &&
    typeof value.note === "string" &&
    (value.customColor === undefined ||
      (typeof value.customColor === "string" && HEX_COLOR_PATTERN.test(value.customColor))) &&
    Array.isArray(value.offers) &&
    value.offers.every(isOffer)
  );
}

export function isCollectionPaint(value) {
  return (
    value &&
    typeof value.id === "string" &&
    typeof value.name === "string" &&
    typeof value.brand === "string" &&
    typeof value.reference === "string" &&
    typeof value.note === "string" &&
    ["owned", "empty"].includes(value.status) &&
    (value.customColor === undefined ||
      (typeof value.customColor === "string" && HEX_COLOR_PATTERN.test(value.customColor))) &&
    Array.isArray(value.offers) &&
    value.offers.every(isOffer)
  );
}

function isOffer(value) {
  if (
    !value ||
    typeof value.id !== "string" ||
    typeof value.storeId !== "string" ||
    typeof value.storeName !== "string" ||
    typeof value.title !== "string" ||
    typeof value.url !== "string" ||
    typeof value.price !== "number" ||
    !Number.isFinite(value.price) ||
    value.price < 0 ||
    typeof value.checkedAt !== "string" ||
    !["live", "manual"].includes(value.source) ||
    (value.source === "live" && value.price === 0) ||
    typeof value.availability !== "string"
  ) {
    return false;
  }

  try {
    safeStoreUrl(value.url, value.storeId);
    return true;
  } catch {
    return false;
  }
}

export function isList(value) {
  if (
    !value ||
    typeof value.id !== "string" ||
    typeof value.name !== "string" ||
    typeof value.tutorialUrl !== "string" ||
    !Array.isArray(value.paints) ||
    !value.paints.every(isPaint)
  ) {
    return false;
  }

  try {
    safePatreonUrl(value.tutorialUrl);
    return true;
  } catch {
    return false;
  }
}

export function safePatreonUrl(value) {
  if (!value) return "";
  const url = new URL(value);
  if (url.protocol !== "https:" || !/(^|\.)patreon\.com$/i.test(url.hostname)) {
    throw new TypeError("Le lien doit pointer vers une adresse HTTPS de patreon.com.");
  }
  return url.href;
}

export function safeStoreUrl(value, storeId) {
  const url = new URL(value);
  const expectedHost = STORE_HOSTS[storeId];
  if (!expectedHost || url.protocol !== "https:" || url.hostname !== expectedHost) {
    throw new TypeError("Le lien doit être une page HTTPS de la boutique sélectionnée.");
  }
  return url.href;
}
