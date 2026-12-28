# The Realm

A hall of campaigns for one knight and his lord. Static site, no build step, no framework.

- `index.html`, `app/`: the app. `data.js` (data, sync, backups), `lines.js` (what Sir Reg says), `hall.js` (banners on a laptop, flags on a phone), `app.js` (boards, cards, notes, menu), `style.css`.
- `sw.js`: offline copy. Change the version in its first line with every release.
- `classic/`: the old Realm (v4.2) with to-dos, ideas and calendar. It reads the same data. Its source is in `source/`. The branch `classic-v4.2` is the whole old site.
- `app/sync.js`: login and sync. `firebase-config.js`: which Firebase project.
