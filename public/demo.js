// Snapshot from paint-equivalents.json (see paint-equivalents-license.txt).
const paints = {
  "AK11112": ["grim brown","AK","AK11112","#1D1F12"],
  "AK11036": ["ice yellow","AK","AK11036","#FFF1B8"],
  "AK11076": ["pastel peach","AK","AK11076","#F2A571"],
  "AK11086": ["amaranth red","AK","AK11086","#CF4E27"],
  "AK11074": ["deep purple","AK","AK11074","#8C3C81"],
  "AK11170": ["aquatic turquoise","AK","AK11170","#00666B"],
  "72.038": ["scrofulous brown","Vallejo","72.038","#A85E17"],
  "72.120": ["abyssal turquoise","Vallejo","72.120","#132533"],
  "72.076": ["alien purple","Vallejo","72.076","#54407D"],
  "72.051": ["black","Vallejo","72.051","#000000"],
  "72.001": ["dead white","Vallejo","72.001","#FFFFFF"],
  "72.010": ["bloody red","Vallejo","72.010","#AA1F18"],
  "72.028": ["dark green","Vallejo","72.028","#122418"],
  "WP1128": ["alien purple","The army painter","WP1128","#462D59"],
  "WP1144": ["bright gold","The army painter","WP1144","#BB8702"],
  "WP1132": ["greedy gold","The army painter","WP1132","#CC7D00"],
  "abaddon-black": ["abaddon black","Citadel","","#000000"],
  "calgar-blue": ["calgar blue","Citadel","","#2A497F"],
  "leadbelcher": ["leadbelcher","Citadel","","#969696"],
  "macragge-blue": ["macragge blue","Citadel","","#0F3D7C"],
  "mephiston-red": ["mephiston red","Citadel","","#960C09"],
  "nuln-oil": ["nuln oil","Citadel","","#9E9A98"],
  "retributor-armour": ["retributor armour","Citadel","","#EDC169"],
  "warpstone-glow": ["warpstone glow","Citadel","","#0F702A"],
  "white-scar": ["white scar","Citadel","","#FFFFFF"],
  "amethyst-purple": ["amethyst purple","Green stuff world","","#D7A7F1"],
  "antique-gold": ["antique gold","Green stuff world","","#957E38"],
  "aqua-turquoise": ["aqua turquoise","Green stuff world","","#9BD1D1"],
  "sun-bleached-bone": ["sun-bleached bone","Green stuff world","","#D1904E"],
};

const shops = [
  ["amazon", "Amazon France", "www.amazon.fr"],
  ["antretemps", "L’Antre Temps", "www.antretemps.com"],
  ["myhobby", "My Hobby Place", "myhobby.place"],
  ["philibert", "Philibert", "www.philibertnet.com"],
];

function paint(key, group, note) {
  const [name, brand, reference, customColor] = paints[key];
  const id = group + "-" + key;
  const index = Object.keys(paints).indexOf(key);
  const [storeId, storeName, host] = shops[index % shops.length];
  const offers = index % 5 === 0 ? [] : [{
    id: "offer-" + id, storeId, storeName: storeName + " (démo)",
    title: brand + " · " + name, url: "https://" + host + "/",
    price: index === 9 ? 0 : (250 + index * 13 % 350) / 100,
    checkedAt: new Date(Date.UTC(2025, 5, index + 1)).toISOString(),
    source: "manual", availability: "",
  }];
  return { id, name, brand, reference, note, customColor, offers };
}

const themes = [
  ["Armure Ultramarines", "macragge-blue nuln-oil calgar-blue white-scar abaddon-black leadbelcher retributor-armour mephiston-red"],
  ["Or non métallique", "AK11112 72.038 AK11036 72.001"],
  ["Peaux orques", "72.028 warpstone-glow AK11036 sun-bleached-bone"],
  ["Capes écarlates", "AK11074 mephiston-red 72.010 AK11086 AK11076"],
  ["Lames énergétiques", "72.120 AK11170 aqua-turquoise white-scar"],
  ["Étoffes violettes", "WP1128 72.076 AK11074 amethyst-purple"],
  ["Dorures anciennes", "antique-gold WP1132 WP1144 nuln-oil"],
  ["Socles volcaniques", "72.051 72.010 AK11086 AK11036"],
  ["Prochain projet", ""],
];

export const listsJson = JSON.stringify(themes.map(([name, keys], i) => ({
  id: "theme-" + i, name, tutorialUrl: "",
  paints: keys ? keys.split(" ").map((key, j) =>
    paint(key, i, ["Base", "Ombres", "Éclaircissements", "Lumière", "Détails"][j] ?? "")
  ) : [],
})));

const categories = [
  ["Bases", "macragge-blue AK11112 72.028 mephiston-red 72.051 abaddon-black"],
  ["Métalliques", "leadbelcher WP1132 antique-gold WP1144"],
  ["Lumières", "AK11036 white-scar AK11076 aqua-turquoise"],
  ["Ombres", "72.120 AK11074 WP1128 72.076 nuln-oil"],
  ["", "AK11086 warpstone-glow AK11170"],
];
const empty = new Set(["macragge-blue", "WP1144", "AK11074", "nuln-oil", "AK11170"]);
export const collectionJson = JSON.stringify(categories.flatMap(([note, keys]) =>
  keys.split(" ").map(key => ({
    ...paint(key, "collection", note),
    status: empty.has(key) ? "empty" : "owned",
  }))
));
