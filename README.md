# BLADE.IO — Garden Arena Prototype (v0.7.0)

## v0.7.0 — Grand Labyrinth update

- Replaced the small chamber layout with ten huge, connected rarity biomes arranged as one continuous serpentine world.
- Added broad, winding physical maze walls. The walls are solid for players and monsters; player movement uses substeps and wall sliding.
- Removed the enclosing chamber outlines so the walkable maze walls—not room borders—define the world.
- Added clear central boss plazas in Unique and Eternal so their 288-radius creatures have valid spawn space.
- Preserved the original v0.5.0 `drawMonster()` and `drawPlayer()` art functions byte-for-byte. Do not change either design unless the user explicitly requests it.
- Kept the only current weapon as the Common Wooden Sword. No new sword types or drops have been added.
- Sword attacks now hit every monster caught in the forward swing arc, not just one target.
- SWORDS inventory supports pointer/touch drag-and-drop onto the bottom-center weapon slot. The empty slot has no plus sign.
- Canvas buttons show hover and pressed states. The top-right `×` becomes bright red on hover/press; other buttons and inventory tiles also respond visually.
- All visible in-game HUD, chat, minimap, inventory, mobs collection, weapon slot, death screen and loading overlay are drawn on the main Canvas. Hidden DOM elements remain only as backing inputs/state hooks.

## Biome spawn rules

- Common: Common only.
- Unusual: mostly Unusual, with a small Common chance.
- Rare: Unusual only.
- Epic: Rare only.
- Legendary: Legendary, with a 4% Epic chance.
- Mythic: first 650 world units from the northern entry can spawn Legendary at an 18% chance; the remainder is Mythic only.
- Ultra: Mythic regular spawns; the timed Ultra boss is separate.
- Super: no ordinary mob spawns. When the Super boss appears, five Mythics spawn around it. If an escort dies while Super lives, replacements arrive one at a time after 90 seconds. No new escorts spawn after Super is defeated.
- Unique: Unique only.
- Eternal: Eternal only.

Every normal biome spawns its initial pack as soon as the game starts. Per-biome timers continue while the biome is off-screen. Ultra, Super, Unique and Eternal are special timed spawns and are deliberately hidden from the minimap.

## Controls

- `WASD` / arrow keys: move
- Mouse click / `SPACE`: attack (requires the Wooden Sword to be equipped)
- `Z`: open/close SWORDS
- `V`: open/close MOBS
- Drag the Wooden Sword tile onto the bottom-center slot to equip it
- Click the equipped slot to unequip it
- Chat: focus the Canvas chat input and press Enter to send
- Top-right `×`: return to the main menu
- `RESTART`: respawn at Common; living monsters remain in the world
- `BACK`: return to the main menu

## Local save behavior

The game stores the save in this browser's local storage. The v0.7.0 map migration retains level, XP, kills, inventory, unlocked MOBS and monster HP, relocating saved monsters into the new biome layout and returning the player to the Common spawn. The game does not leave a corpse after death.

Incognito/private windows and other browsers have separate local storage. They do not share a local save.

## Enable online players and chat

The client uses Supabase Realtime. Players connected to the same configured room can see each other's player markers and exchange chat messages. Presence is used for online membership; Broadcast is used for position updates and chat.

1. Create a Supabase project.
2. In the project dashboard, open **Connect** and copy the **Project URL** and **Publishable key**.
3. Open `config.js` and replace the placeholder URL and publishable key.
4. Deploy the updated files to Vercel.
5. Open the deployed site in two browser profiles. Both should show `ONLINE` and see each other if the same Supabase room is configured.

Only use the browser-safe **publishable** key in `config.js`. Never put a Supabase secret key or service-role key in client code.

### Current online scope

This online layer synchronizes player presence, positions and chat. Monster movement, monster HP, sword hits, drops and player damage are still simulated separately in each browser. A later authoritative game-room server is needed before players can fight the exact same monsters or pick up the same drops together.

## Canvas and security note

All visible in-game UI is drawn on the Canvas so it is not ordinary HTML button/text markup. A Canvas is not a security boundary: users can still change client JavaScript through browser Developer Tools. Real anti-cheat requires validating movement, damage, inventory, monster health and drops on a trusted server.

## Deploy to Vercel

1. Replace the files in the root of your GitHub repository with the five files in this folder.
2. Push the changes to GitHub.
3. Vercel should automatically deploy the new commit.
4. Refresh the deployed site with `Ctrl + F5`.

No build command is required. This is a static HTML/CSS/JavaScript project.
