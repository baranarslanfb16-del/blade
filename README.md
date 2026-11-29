# BLADE.IO — Garden Arena Prototype (v0.7.2)

## v0.7.2 — UI alignment and wall-combat fixes

- Kept the v0.7.0 / v0.5.0 map, monster and player art unchanged.
- Common biome: 100% Common.
- Unusual biome: 88% Unusual / 12% Common.
- Rare biome: 75% Rare / 25% Unusual.
- Epic biome: 85% Epic / 15% Rare.
- Legendary biome: 96% Legendary / 4% Epic.
- Mythic biome: in its entrance band, 18% Legendary / 82% Mythic; deeper inside, Mythic only.
- Ultra biome: Mythic normal spawns; timed Ultra boss is separate.
- Super biome: no ordinary spawns; the Super boss arrives with five Mythic escorts. Escorts replenish one at a time every 90 seconds while Super lives.
- Unique and Eternal biomes: their own timed boss only.
- Sword slot and SWORDS inventory icons use a shared centre-based Canvas transform. MOBS portraits reuse the original v0.5.0 monster renderer, clipped and scaled around the tile centre; tooltip layers are drawn last so other cards cannot cover them.
- Sword damage is shown in a red hover tooltip; MOBS hover shows green `Heal` and red `Body Damage` values.
- Sword hits and monster body attacks are both blocked by maze walls. Monster aggro requires line of sight; monsters chase farther before giving up, but lose sight immediately behind walls.
- XP and a separate Level indicator appear together; FPS and frame milliseconds appear below the close button.
- Removed the Garden Area label, star, starter/help copy, footer slogan and all old update cards.
- Added a Canvas-drawn newspaper button. It opens a scrollable Major Updates panel; only major updates should be added there.
- Main menu background particles now drift left-to-right.
- The page is fixed to the viewport. The in-game UI is drawn on the game Canvas; hidden DOM is retained only for chat input/state backing.

## Spawn distribution
- Common: Common only.
- Unusual: 88% Unusual / 12% Common (kept as the prior setting).
- Rare: 75% Rare / 25% Unusual.
- Epic: 85% Epic / 15% Rare.
- Legendary: 96% Legendary / 4% Epic.
- Mythic: entrance band can spawn 18% Legendary / 82% Mythic; deeper region is Mythic only.
- Ultra: Mythic normal mobs plus a timed Ultra boss.
- Super: Super boss with five Mythic escorts; escorts replenish every 90 seconds while Super is alive.
- Unique and Eternal: only their corresponding timed boss.

## Controls
- WASD / arrows: move
- Mouse click / Space: attack
- Z: SWORDS
- V: MOBS
- Drag the Wooden Sword into the bottom-center slot to equip

## Online
The existing Supabase Realtime layer synchronizes presence, positions and chat when `config.js` contains the Project URL and Publishable key. Monster simulation and combat are still local; a shared authoritative game-room server is required for shared monster HP, attacks and drops.

## Deploy
Replace the repository files with the five files in this package and push to GitHub. Vercel should deploy automatically. Refresh with Ctrl+F5.
