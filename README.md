# Pink Stone Yerevan

An original open-world driving game in the real centre of Yerevan. Three.js, no build step, everything free.
Armenian, Russian and English.

Run it: serve this folder with any static web server and open `index.html`.

## Online play

Off until `js/online.js` holds the web config of a Firebase project (free Spark plan, no card).

1. In the Firebase console: turn on Authentication > Anonymous, and create a Realtime Database.
2. Paste `database.rules.json` into the database's Rules tab and publish.
3. Copy the project's web config into `js/online.js`. It must include `databaseURL`.

Shared: businesses, guards, damage, players near you, hits. Each player keeps their own money, jobs, traffic and police.
Money lives in the player's browser, so the rules cannot stop someone from editing their own money.

Map data © OpenStreetMap contributors, Overture Maps. Terrain Tiles on AWS.
