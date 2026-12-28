# Hexedshooting: Dead District

[![Hexedshooting: Dead District](preview.jpg)](https://xanygames.github.io/hexedshooting/)

**[Play it here](https://xanygames.github.io/hexedshooting/)**

An FPS that runs in the browser: endless waves, sniper contracts and a zombies mode. Plain static files, no build step.

Serve the folder with any web server and open `index.html`. On GitHub Pages: Settings, Pages, deploy from the `main` branch, root folder.

- `js/world.js` city, sky, collision, path-finding
- `js/look.js` the two looks (Realistic and 8-bit): layered materials, height fog, bloom and grading
- `js/wilds.js` mountains, pine forest and falling snow
- `js/bodies.js` detailed soldiers and zombies for the realistic look
- `js/icons.js` line icons for the realistic look
- `tex/` surface textures, `snd/` sound effects made with [ElevenLabs](https://elevenlabs.io) (free plan: non-commercial use, credit required)
- `js/enemies.js` enemies and their sprites
- `js/gear.js` weapons, attachments and perks
- `js/ward.js` zombies mode: the ward map, rounds, points, shop spots
- `js/coop.js` co-op rooms for zombies: up to 4 players, joined by a room code
- `js/peerjs.min.js` PeerJS 1.5.5 (MIT), connects the players
- `js/sniper.js` sniper contracts mode
- `js/sprites.js` turns 3D figures into 2D sprites
- `js/pixel.js` palette, pixel icons, screen pass
- `js/main.js` game loop, waves, shop, HUD, input
- `vendor/` three.js 0.170 (MIT)
