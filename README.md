# BLADE.IO — Garden Arena Prototype (v0.5.0)

A static HTML/CSS/JavaScript browser-game prototype designed for public deployment on Vercel.

## Main menu

- English-language interface
- Player-name field and PLAY button (no alert popups)
- Animated ambient particles
- Updates panel

## Current playable features

- Enlarged rectangular, maze-like Garden map with connected paths and rarity chambers, based on the supplied map reference; Unique and Eternal are now neighboring endgame chambers
- Common starting chamber; Unusual, Rare, Epic, Legendary, Mythic, Ultra, Super, Unique and Eternal areas
- Top-right `×` button shows a short `LOADING...` screen before returning to the main menu
- WASD / arrow-key movement, mouse / Space attacks
- Wooden Sword starts at 10 damage
- Bottom-left `SWORDS [Z]` inventory button with rarity-coloured visual sword tiles
- One centered hotbar slot at the bottom; click an inventory sword to equip it, click the hotbar to unequip it
- The sword is only visible in the player's hand while equipped; it is not shown as a text label
- Round armoured player character and original non-flower monster designs
- Rarity-based monster sizes, health bars beneath monsters and white hit-flash effects
- Floating damage numbers for monster hits and player damage
- All regular rarity chambers start populated immediately when PLAY is pressed; each chamber has its own spawn timer, and monsters remain in the world until defeated
- Monsters wander in their home area, chase only when the player gets close, and use a four-pass circle collision solver so they do not stack inside one another
- 200 starting player HP, XP, levels, death/retry and area-entry chat messages
- Rectangular minimap showing the Garden rooms and connecting paths
- Ultra, Super, Unique and Eternal bosses are announced in Garden Chat
- Responsive touch movement pad for mobile

## Monster stats

| Rarity | HP | Body damage | Radius / size |
|---|---:|---:|---:|
| Common | 20 | 30 | 14 |
| Unusual | 50 | 50 | 17 |
| Rare | 200 | 100 | 20 |
| Epic | 1,500 | 200 | 24 |
| Legendary | 10,000 | 1,000 | 56 |
| Mythic | 100,000 | 25,000 | 64 |
| Ultra | 600,000 | 40,000 | 96 |
| Super | 1,300,000 | 70,000 | 192 |
| Unique | 30,000,000 | 150,000 | 288 |
| Eternal | 30,000,000 | 150,000 | 288 |

Eternal currently shares Unique's HP, body damage, speed, XP and size, but has a longer spawn interval.

## Spawn behavior

- Common through Mythic chambers are populated immediately on entering the game, before the player visits them.
- Each of the six regular chambers has its own spawn timer (about 0.72 to 1.25 seconds), with occasional double spawns and an 18-monster chamber cap. The world has a 120-monster regular cap to keep performance stable.
- Monsters are not removed just because their room is off-screen or the player leaves; they remain until defeated.
- Ultra's first spawn opportunity is after 25 seconds, then every 120 seconds.
- Super's first spawn opportunity is after 40 seconds, then every 180 seconds.
- Unique's first spawn opportunity is after 55 seconds, then every 240 seconds.
- Eternal's first spawn opportunity is after 100 seconds, then every 480 seconds.
- A boss only appears if one of the same rarity is not already alive.

## Controls

- `WASD` / arrow keys: move
- Mouse click / `SPACE`: attack
- `Z`: open or close Swords inventory
- Click a sword tile to equip it in the bottom-center slot; click the equipped slot to unequip it
- Top-right `×`: return to the main menu (shows Loading first)

## Run locally

Open `index.html` in a modern browser, or run the folder with VS Code Live Server.

## Deploy to Vercel

1. Replace the files in your GitHub repository with the contents of this folder.
2. Push the changes to GitHub.
3. Vercel should automatically deploy the new commit. If it does not, open the project in Vercel and select **Redeploy**.
4. Refresh the site with Ctrl + F5 after deployment.

No framework or build command is required. The project is a static site.

## Public website vs. online multiplayer

A public Vercel deployment can be opened by anyone with the URL, as long as the Vercel project/deployment is not protected by access controls. This prototype is not yet a shared multiplayer server: each visitor runs their own local game in their browser. To let different players see and fight beside each other in the same world, BLADE.IO still needs a real-time backend (for example, a WebSocket game server) and server-side player synchronization.
