# Player name catalog

The mod team adapted `names.json` on December 30, 2026 from the November 2026 edition of
[Name Census top 100 by Ninble](https://github.com/Ninble/name-census-top-100/tree/e3eab4280c639055cb7c871edc568b73c18dbc9f).
The catalog is distributed under the [GNU General Public License, version 3](COPYING.txt).

Name Census lists 100 common first names in each of 209 countries. It combines
official counts with estimates based on public profiles. The mod sums these
counts across countries for each ASCII spelling, skips entries marked suspect
and spellings the game cannot accept, and keeps the 750 highest totals.
The list uses title case and breaks ties alphabetically. It estimates worldwide
popularity from the national samples. Names outside a country's first 100
contribute no count from that country.

Run `node scripts/prepare-name-catalog.mjs --check` from the repository root
to verify the shipped catalog offline. Use `--write` to rebuild it from the
pinned upstream edition.
