# Yerevan: The Return

An original open-world driving game set in the real centre of Yerevan, built with three.js. No build step. In Armenian, Russian and English.

## Run it

    python3 -m http.server 8000

Then open http://localhost:8000. It needs an internet connection for three.js and the fonts.

## What is inside

- `index.html`: page, HUD and styles
- `js/`: the game (`main.js` starts it)
- `data/`: city data prepared by the scripts in `tools/`

## Online play

`js/online.js` holds the web config of a Firebase project (free Spark plan, no card). Set it to `null` to play alone.

1. In the Firebase console: turn on Authentication > Anonymous and Google, add the game's address under Authentication > Settings > Authorized domains, and create a Realtime Database.
2. Paste `database.rules.json` into the database's Rules tab and publish.
3. Copy the project's web config into `js/online.js`. It must include `databaseURL`.

Shared: businesses, guards, damage, players near you, hits, number plates (one owner each, free again after 90 days without playing), races and best times (`js/races.js`), the plate market and its mail (`js/market.js`), and homes that friends can visit (`js/home.js`). Each player keeps their own money, jobs, traffic and police.
Progress is saved under `save/{player}`, readable only by that player. Signing in with Google opens it on any device.
Money is counted in the player's browser, so the rules cannot stop someone from editing their own money.

After `database.rules.json` changes, paste it into the Rules tab again and publish. Until then the parts that need the new rules stay switched off for players.

## Story

`js/story.js` holds the first steps, `js/chapters.js` the five chapters. A chapter is a list of stages; a failed chapter starts again from the stage the player reached. It opens after three finished jobs.

## Fuel

Every car has a tank (`js/fuel.js`, `TANK`: litres, and metres of calm driving). It empties faster at full throttle and with nitro. There are 20 petrol stations, marked F on the map. Most stand close to real ones (Overture Maps), but not on the exact spot and without their names; the rest are invented to fill the gaps. Stop at a pump to fill up. With an empty tank the car rolls to a stop and you can call for fuel. A job never runs the tank dry: the last drops stay until it is over.

## Billboards

`data/ads.json` lists the adverts (a 2:1 picture each) and the places they hang at: x, z, direction of the street, and the number of the advert, counted from 0. Put a real company there only with its permission.

## Updating

After changing anything in `js/`, run `python3 tools/stamp.py` before committing. It gives changed scripts a new address, so players get the update on their next page load.

## Credits

Map data: Overture Maps Foundation and OpenStreetMap contributors (ODbL). Elevation: Terrain Tiles on AWS. Weather: Open-Meteo.com (CC BY 4.0, free for non-commercial use). 3D engine: three.js (MIT). Arpa GT car: "Car Concept" by Eric Chadwick (Darmstadt Graphics Group), after "Free Concept Car 004" by Unity Fan, from https://github.com/KhronosGroup/glTF-Sample-Assets, CC BY 4.0; resized, simplified and recoloured, logos removed (`tools/cars/concept.py`). Other car models, all CC BY 4.0, taken from https://github.com/pedrosoandre/carros, resized, simplified and recoloured, badges removed (`tools/cars/free.py`): "LADA 2107" by tiunov.se (https://sketchfab.com/3d-models/none-31201f80892b404a8e49c272490a664c): Sevan; "LADA VAZ-2103 [Zhiguli]" by Black Snow (https://sketchfab.com/3d-models/none-9d02e433d9dc4b92a271a4c8641b6211): Gyumri; "Fairheaven LT '80 - Low poly model" (https://sketchfab.com/3d-models/e2678da920cc4be68dbc193727919ffb) and "Shvan '92 - Low poly model" (https://sketchfab.com/3d-models/09d718c9cf72401b8534d265a06a803f) by Daniel Zhabotinsky: Masis and Lori; "Generic passenger car pack" by Comrade1280 (https://sketchfab.com/3d-models/20f9af9b8a404d5cb022ac6fe87f21f5): Kond, Hrazdan, Nairi, Aragats, Khustup, Syunik, Zvart, Vanadzor.

## How the streets were made

`data/looks.json` gives about 3,100 buildings their period, stone and number of floors. It is made by `tools/looks.py` from OpenStreetMap addresses (© OpenStreetMap contributors, ODbL) and a hand-written list of known buildings. The facades (`js/facades.js`) and the special buildings (`js/icons.js`) are our own drawings; no photos are used in the game.

Traffic lights, stops, drinking fountains, benches, bins, statues, trolleybus wires, kerb parking and the kind of each shop come from OpenStreetMap (© OpenStreetMap contributors) through `tools/street.py`. Signs name the trade, never a real business.

The people are built from [MakeHuman](http://www.makehumancommunity.org) bodies, skins, hair and clothes (CC0), prepared by `tools/people.py`, `tools/people-tex.py` and `tools/people-lod.mjs`; the cast is in `tools/people_cast.py`. They walk and run with real captured motion (`tools/motion.py`): the data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217.

The surface of walls, pavements and asphalt is real photographed material from [Poly Haven](https://polyhaven.com) (CC0, free for any use), prepared by `tools/photos.py`: medieval_blocks_03, sandstone_blocks_08, sandstone_blocks_05, concrete_wall_008, sandstone_cracks, marble_01, rectangular_paving, asphalt_04. Leaves and bark are Poly Haven scans too (CC0), arranged into sprays by `tools/leaves.py`: searsia_lucida, island_tree_01, jacaranda_tree, fir_tree_01, bark_platanus, bark_brown_02, pine_bark.

`tools/clear.py` runs after `tools/prep.py`: it fits street widths between the real buildings and trims what still reaches into a carriageway. Lamps, trees and signs use `onRoad()` in `js/core.js` to stay off the asphalt.

The whole city: `tools/world.py` prepares the districts around the centre from Overture Maps and OpenStreetMap data (© OpenStreetMap contributors, © Overture Maps Foundation, ODbL) as tiles of 960 m in `data/w/`. `js/outer.js` loads the tiles near the player, takes down those left behind, and draws the rest as a distant skyline. House styles there are chosen by district, height and street, not copied from photos. `python3 tools/streets.py` checks the city street by street: nothing on the carriageway, streets joined up, slopes, widths.

Businesses outside the centre are in `data/biz.json`, made by `tools/biz.py`. Their numbers are stored in the shared online world, so rows must never be reordered or removed, only added at the end. The district jobs are in `js/districts.js`, the motorbike and pickup jobs in `js/workjobs.js`, and the loose things they carry in `js/cargo.js`.

Gangs made by players are in `js/clan.js`: name, colour, bank, chat, calls for help and shared pay. Who may do what is decided by `database.rules.json`, which has to be published in the Firebase console after every change.

The Windows program is in `desktop/` (Electron). `desktop/build.sh <work folder>` makes the installer on Linux. The game is inside it; at start it reads `files.json` from the game server, downloads only changed files and checks each one by its SHA-256. Google sign-in opens `signin.html` in the normal browser.

Private houses, garages, schools, street walls and block entrances are built in `js/yards.js`. The yards between the blocks (playgrounds, garages, clothes lines, benches) are laid out in `js/courts.js`. Car bodies are in `js/carkit.js`, the motorbike and its rider in `js/bike.js`. Crash damage is in `js/damage.js` (what breaks) and `dent` in `js/cars.js` (how it looks); the garage and saved tuning are in `js/garage.js`, number plates in `js/plates.js` (prices, counter) and `js/plateart.js` (how they are painted). Film shots, slow motion and the self-driving film ride are in `js/film.js`. The opening film behind the title is in `js/title.js`; the loading pictures (`data/title.jpg`, `data/film-*.jpg`) are taken in the game. The title theme `data/theme.mp3` is original: `tools/theme.py` composes and renders it.
