# Security

Pi extensions run with your full user permissions, so please report problems privately: [open a security report](https://github.com/Nikodem5/pi-toolbelt/security/advisories/new) instead of a public issue.

Only the newest version on `main` gets fixes.

## What pi-toolbelt touches

- It reads Pi's session files on your computer.
- It adds the model's name to compactions in those files.
- It makes no network requests of its own. Compaction uses the model you selected in Pi, as it would without pi-toolbelt.
