# Rebuilding the island

Only needed to move stops or refresh the data. Everything it produces is already in `site/assets`.

Python 3.9+ with `numpy scipy pillow shapely rasterio osmium`, and `npm install three @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions meshoptimizer sharp straight-skeleton assemblyscript` in a work folder. `<data>` is any folder outside `site/`.

| Step | Script | Makes |
|---|---|---|
| Elevation | `fetch/dem.py <data>/dem` | 80 height tiles |
| Map | `fetch/osm.py azores.osm.pbf <data>/osm/terceira.json` | roads, buildings, walls. Extract from Geofabrik |
| Places | Overture Maps places theme, `[name, category, lon, lat, confidence]` rows in `<data>/places.json`. Optional | shop names |
| Satellite | `fetch/sat.py <work>` | clear Sentinel-2 passes and land cover |
| Models | `fetch/obj.py`, `obj_dl.py`, `ph_dl.py`, `rb_dl.py`, then `fetch/conv.mjs` | vehicles, materials, people, tree captures |
| Bake | `bake.py <data> site/assets` | height, coast, cover, ground, tour, one file per stop |
| Roofs | `roofs.mjs <data>/bld.json site/assets` | every building with a proper roof, packed: the first stop's surroundings and the rest |
| Trees | `crowns.py <data>/conv site/assets` | dense crowns from scanned leaves |
| Models | `compress.mjs in.glb out.glb 512 0.4` | smaller meshes and textures |
| Terrain code | `npx asc tools/island.ts -o site/world/island.wasm -O3 --converge --enable simd --runtime minimal --initialMemory 768 --use abort=` | `island.wasm` |
| Page | `map_data.py <data>`, then `page.py` | the map drawing and all text |
