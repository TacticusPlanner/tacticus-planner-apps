## 1. Data

- [x] 1.1 Pin the API commit that serves `maps[].board` and regenerate the API types.
- [x] 1.2 Accept an optional `board` on each `guild-war` map in the catalog schema; add the boards to the fixture.

## 2. Overlay

- [x] 2.1 `board-overlay` model: each hex's outline and kind on the art and the crop around the grid, from the art's flat-top hex columns (odd visual columns half a row higher) and the placement fitted per visual board size against the game (13 x 15 to the deploy screen's deployment hexes, 13 x 14 to its art's border notches and platform rims), raised hexes drawn higher; only the defender spawn points the game fills marked.
- [x] 2.2 `BoardPicture`: the cropped art with the hex overlay (cover for the picker tiles, contain and clipped for the viewer), falling back to the plain picture; a legend in the viewer; the board name on each tile and in the viewer's title.
- [x] 2.3 Locale keys in every locale and the `--guild-war-*` tokens.

## 3. Checks

- [x] 3.1 Model tests (placement, flat-top columns and odd-column shift, raised hexes higher, kinds, defender spawn points filled, crop, no fit) and the Offense page test for the picker and viewer.
- [x] 3.2 Checked in the running app against the local API.
