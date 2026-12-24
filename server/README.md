# Online server

Runs the shared city of "Yerevan: The Return" on your own machine. It speaks the protocol of the Firebase Realtime Database, so the game keeps its database code and only the address in `js/online.js` differs. `../database.rules.json` decides who may read and change what.

Sign-in tokens still come from Firebase Authentication. That is how players keep their account and their Google sign-in.

Install or update on Ubuntu, as root:

    curl -fsSL https://raw.githubusercontent.com/nershakobyan/PinkYerevan/main/server/install.sh | bash

Then `yerevan status`, `yerevan import` (bring data from Firebase), `yerevan update`, `yerevan logs`, `yerevan backups`.

Data is in `/var/lib/yerevan/data`: `db.json`, `journal.txt` (changes since then) and 14 daily backups. Restore: stop the service, put an unpacked backup in place of `db.json`, delete `journal.txt`, start it again.
