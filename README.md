# Hexedshooting: Dead District

[![Hexedshooting: Dead District](preview.jpg)](https://xanygames.github.io/hexedshooting/)

**[Play it here](https://xanygames.github.io/hexedshooting/)**

A retro FPS that runs in the browser: endless waves, sniper contracts and a zombies mode. Plain static files, no build step.

Serve the folder with any web server and open `index.html`. On GitHub Pages: Settings, Pages, deploy from the `main` branch, root folder.

- `js/world.js` city, sky, collision, path-finding
- `js/enemies.js` enemies and their sprites
- `js/gear.js` weapons, attachments and perks
- `js/ward.js` zombies mode: the ward map, rounds, points, shop spots
- `js/sniper.js` sniper contracts mode
- `js/sprites.js` turns 3D figures into 2D sprites
- `js/pixel.js` palette, pixel icons, screen pass
- `js/main.js` game loop, waves, shop, HUD, input
- `vendor/` three.js 0.170 (MIT)
