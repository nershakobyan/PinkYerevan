# Online server

Runs the shared city of "Yerevan: The Return" on your own machine. It speaks the protocol of the Firebase Realtime Database, so the game keeps its database code and only the address in `js/online.js` differs. `../database.rules.json` decides who may read and change what.

Sign-in tokens still come from Firebase Authentication. That is how players keep their account and their Google sign-in.

Install or update on Ubuntu, as root:

    curl -fsSL https://raw.githubusercontent.com/nershakobyan/PinkYerevan/main/server/install.sh | bash

The line above needs a public repository. An installed server updates itself with `yerevan update`; for a private repository add its key first: type `yerevan key`.

The server also offers the Windows installer at `/download/Yerevan-The-Return-Setup.exe`. It takes it from the branch `windows`, which `.github/workflows/windows.yml` fills.

Then `yerevan status`, `yerevan players`, `yerevan db` (opens the database), `yerevan import` (bring data from Firebase or a backup), `yerevan update`, `yerevan key` (the server's read-only key for a private repository), `yerevan logs`, `yerevan backups`.

## Data

Everything is in the PostgreSQL database `yerevan`, in the table `data` (kind, id, value). The views `players`, `plates`, `gangs`, `businesses`, `land` and `records` are easier to read. The server works from memory and writes changes to the database about once a second. Until then they are in `/var/lib/yerevan/data/journal-*.txt`, which is read again after a crash. Change data only while the service `yerevan` is stopped.

14 daily backups are in `/var/lib/yerevan/data/backups`. Restore: unpack one with `gunzip`, type `yerevan import` and choose the unpacked file.
