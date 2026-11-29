# BLADE.IO — Garden Arena Prototype

A static HTML/CSS/JavaScript browser-game prototype designed for public deployment on Vercel.

## Main menu

- English-language interface
- Player-name field and PLAY button (no alert popups)
- Animated ambient particles
- Updates panel

## Current playable features

- Rectangular, maze-like Garden map with connected paths and rarity chambers, based on the supplied map reference
- Common starting chamber; Unusual, Rare, Epic, Legendary, Mythic, Ultra, Super, Unique and Eternal areas
- Top-right `×` button shows a short `LOADING...` screen before returning to the main menu
- WASD / arrow-key movement, mouse / Space attacks
- Wooden Sword starts at 10 damage
- Bottom-left `SWORDS [Z]` inventory button with one sword slot
- Round armoured player character and original non-flower monster designs
- Rarity-based monster sizes, health bars beneath monsters and white hit-flash effects
- Floating damage numbers for monster hits and player damage
- Monsters wander in their home area, chase only when the player gets close, and use circle collision/separation so they do not stack inside one another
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

- Common through Mythic monsters spawn in the area the player is currently exploring.
- Standard spawn intervals range from about 0.72 to 1.25 seconds, with occasional double spawns. Each area has a monster cap to keep performance stable.
- Ultra's first spawn opportunity is after 25 seconds, then every 120 seconds.
- Super's first spawn opportunity is after 40 seconds, then every 180 seconds.
- Unique's first spawn opportunity is after 55 seconds, then every 240 seconds.
- Eternal's first spawn opportunity is after 100 seconds, then every 480 seconds.
- A boss only appears if one of the same rarity is not already alive.

## Controls

- `WASD` / arrow keys: move
- Mouse click / `SPACE`: attack
- `Z`: open or close Swords inventory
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
