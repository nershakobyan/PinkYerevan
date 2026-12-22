# Pink Stone Yerevan

An original open-world driving game set in the real centre of Yerevan, built with three.js. No build step. In Armenian, Russian and English.

## Run it

    python3 -m http.server 8000

Then open http://localhost:8000. It needs an internet connection for three.js and the fonts.

## What is inside

- `index.html`: page, HUD and styles
- `js/`: the game (`main.js` starts it)
- `data/`: city data prepared by the scripts in `tools/`

## Online play

Off until `js/online.js` holds the web config of a Firebase project (free Spark plan, no card).

1. In the Firebase console: turn on Authentication > Anonymous, and create a Realtime Database.
2. Paste `database.rules.json` into the database's Rules tab and publish.
3. Copy the project's web config into `js/online.js`. It must include `databaseURL`.

Shared: businesses, guards, damage, players near you, hits. Each player keeps their own money, jobs, traffic and police.
Money lives in the player's browser, so the rules cannot stop someone from editing their own money.

## Credits

Map data: Overture Maps Foundation and OpenStreetMap contributors (ODbL). Elevation: Terrain Tiles on AWS. 3D engine: three.js (MIT).
