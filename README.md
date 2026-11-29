# BLADE.IO — Garden Arena Prototype

This is a static HTML/CSS/JavaScript browser-game prototype designed for deployment on Vercel.

## Main menu

- English-language interface
- Player-name field and PLAY button (no alert popups)
- Animated garden creatures in the menu background
- Updates panel

## Current playable features

- A large, circular garden world with ten concentric rarity biomes
- Player starts in the Common Garden
- WASD / arrow-key movement, mouse / Space attacks
- Wooden Sword starts at 10 damage
- Flower-like monsters with rarity labels, health bars beneath them and hit-flash effects
- Floating damage numbers for both monster hits and player damage
- Monsters wander around their spawn area and only chase when the player gets close; they do not rush from across the map
- Health, XP, levels, death/retry and biome-entry chat messages
- Minimap with rarity rings and special-monster markers
- Ultra, Super and Unique monsters each have a five-minute spawn timer and are announced in Garden Chat
- Responsive touch movement pad for mobile

## Rarity and monster health

| Rarity | Monster HP |
|---|---:|
| Common | 20 |
| Unusual | 50 |
| Rare | 200 |
| Epic | 1,500 |
| Legendary | 10,000 |
| Mythic | 100,000 |
| Ultra | 600,000 |
| Super | 1,300,000 |
| Unique | 30,000,000 |
| Eternal | Not set yet |

The supplied Ultra value was written as `600.00`; this prototype interprets it as **600,000**. Eternal HP was not provided, so the Eternal biome is present but does not spawn monsters yet.

## Spawn behavior

- Common through Mythic monsters spawn near the player in the biome they are currently exploring.
- Monsters wander around their spawn location and only chase players inside a short aggro radius.
- Ultra, Super and Unique each have a separate 300-second (5-minute) spawn timer. They spawn in their own biome and post an announcement in Garden Chat.

## Run locally

Open `index.html` in a modern browser, or run the folder with VS Code Live Server.

## Deploy to Vercel

1. Replace the files in your GitHub repository with the contents of this folder.
2. Push the changes to GitHub.
3. Vercel should automatically deploy the new commit. If it does not, open the project in Vercel and select **Redeploy**.
4. Refresh the site with Ctrl + F5 after deployment.

No framework or build command is required. The project is a static site.

## Public website vs. online multiplayer

A public Vercel deployment can be opened by anyone with the URL, as long as the Vercel project/deployment is not protected by access controls. However, **this prototype is not yet a shared multiplayer server**: each visitor runs their own local game in their browser. To let different players see and fight beside each other in the same world, BLADE.IO still needs a real-time backend (for example, a WebSocket game server) and server-side player synchronization.

## Notes

- Ultra HP is set to 600,000 based on the likely intended interpretation of `600.00`.
- Eternal monster HP and spawn timing still need to be decided.
- All player-facing text is in English.
