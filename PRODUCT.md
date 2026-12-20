# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

delegated: use a small Node.js web server with plain HTML, CSS, and JavaScript; local browser storage keeps lists account-free, while a server route is needed to retrieve public shop pages without browser CORS restrictions.

## Users

A miniature-painting hobbyist following one creator's Warhammer painting tutorials and tracking the exact paints used in each technique.

## Product Purpose

Create and manage paint shopping lists grouped by painting theme or technique, alongside a local collection of paints in reserve or empty. The hobbyist can collect exact paint names and brands, add references when available, and find where to buy them in France. Success means being able to return to a theme, see its paints and current euro prices with their shop sources, follow the tutorial reference, and keep shopping totals limited to paints still needed.

## Operating Context

The hobbyist watches Patreon-linked painting tutorials, records exact paint names and brands plus references when available, and compares French shop listings while planning purchases.

## Capabilities and Constraints

- Lists are grouped by a user-defined theme, such as NMM gold.
- Each list can link to its Patreon tutorial or paint-reference page.
- Each paint requires its exact name, entered in lowercase, and a brand selected from AK, Vallejo, Green stuff world, Citadel, or The army painter; its reference may be added when known. French shop offers include prices in euros.
- Each saved offer appears alongside its paint with the shop, check date, and a direct buy link to the selected product page.
- Adding a paint opens a dialog with online offers; choosing an offer replaces the previous selection for that paint. If no priced offer is found, the manual form starts at 0 EUR and accepts zero.
- Each list total sums the currently selected offers. Paints without offers are excluded and counted in a partial-total label.
- A browser-local collection tracks paints in reserve and empty pots. Collection identity uses normalized brand and name; references do not distinguish entries.
- A paint in reserve is marked as owned in every matching shopping list and excluded from its total. Marking it empty restores matching list prices to their totals.
- Removing a paint from the collection requires confirmation and restores its matching list prices to their totals.
- Adding a paint directly to the collection uses the same paint form and shop-offer selection flow as adding one to a shopping list.
- A small paint swatch follows recognized paint names. Matching prefers brand and exact reference, then an unambiguous exact name; unmatched paints show a neutral placeholder. Community color values are approximate.
- A neutral or manually selected swatch opens a native color picker; selected hex values persist with the paint in local storage.
- Exact duplicate paints across lists are marked with a badge that opens the other list. Duplicates in the current list can be focused directly from their badge.
- A shopping-list paint can show the closest color match in each other supported paint range when its CIEDE2000 distance is 10 or less. Owned candidates are marked green and candidates in other lists orange. Choosing one replaces the current paint while preserving its list identity and note, adopts the candidate's estimated swatch, and removes its old offers.
- Cross-brand alternatives are approximate color-distance suggestions only. Resolve the source color by bundled brand/reference/name first, then built-in colors, and saved custom colors last. Range type, finish, opacity, and functional equivalence are not verified; the modal warns users to check before replacing a paint.
- Deleting a list or paint requires confirmation in an accessible modal; cancelling leaves local data unchanged.
- Online searches include only Amazon France and L'Antre Temps for now. My Hobby Place and Philibert remain available for manual offers.
- The user chose live price lookup by extracting publicly accessible shop pages. Do not sign in, bypass access controls, or present stale or unavailable prices as current; show the source and check time and surface retrieval failures.
- Lists and the paint collection are stored in the user's browser only; they are not synchronized between devices.
- Paint color values are sourced from Paintdex (MIT), which also credits miniature-paints (MIT).
- The cross-brand alternative snapshot is derived from Paint Equivalents (MIT data), includes AK Interactive, Citadel, Green Stuff World, The Army Painter, and Vallejo, and must retain the bundled attribution and license notice.
- A retailer's page structure or access rules may prevent a live result. No API credentials, retailer permission, or Patreon source links have been supplied.

## Evidence on Hand

The user supplied the four preferred retailer names and URLs for L'Antre Temps, My Hobby Place, and Philibert. No tutorial links, user-provided paint catalogue, or verified price data has been supplied. The third-party cross-brand dataset is only a source of approximate color matches; do not present its results as verified equivalences or fabricate tutorial content or current offers.

## Product Principles

- Preserve exact paint names and brands, and preserve references when supplied.
- Attribute each observed price to a retailer and check time.
- Keep each theme's tutorial reference close to its shopping list.
- Keep personal lists local and usable without an account.
