# BLADE.IO — Garden Arena Prototype (v0.6.1)

## v0.6.1 restoration update

- Restored the exact connected Garden map from v0.5.0: the same ten chamber positions, chamber sizes, corridor routes, world bounds, and minimap layout.
- Restored the original v0.5.0 player avatar and monster art. These designs are now treated as the game's fixed visual baseline and are not to be changed unless explicitly requested.
- Kept the v0.6.0 features: save migration, SWORDS and MOBS panels, sword hotbar, chat input and announcements, Canvas death screen, wall sliding, monster separation physics, and Supabase player presence/chat.
- Existing v0.6 saves are migrated once into the connected Garden. Player level, XP, kill counts, inventory and equipped sword are retained; radial-map monsters are moved into their matching rarity chambers.
- Monsters spawn in their own rarity chambers, including while those chambers are off-screen. They remain in the saved world when the player changes rooms or restarts after death.

## Controls

- `WASD` / arrow keys: move
- Mouse click / `SPACE`: attack (requires an equipped sword)
- `Z`: open or close SWORDS
- `V`: open or close MOBS
- `1`: equip / unequip the hotbar sword
- Click the bottom-center slot to unequip; click a sword tile in SWORDS to equip it
- Chat input: type a message and press Enter
- Top-right `×`: return to the main menu

## Local save behavior

The game stores the save in this browser's local storage. The one-time map migration keeps player progression and inventory while moving the world back onto the original Garden map. Returning to the menu, refreshing, or reopening the site in the same browser profile keeps the saved inventory, levels, monster kills, unlocked MOBS and living monster state.

Incognito/private windows and other browsers have separate local storage. They will not share this local save.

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

## Deploy to Vercel

1. Replace the files in your GitHub repository with the contents of this folder, including `config.js`.
2. Push the changes to GitHub.
3. Vercel should automatically deploy the new commit.
4. Refresh with `Ctrl + F5`.

No build command is required. This is a static HTML/CSS/JavaScript project.


## v0.6.1 — Original visuals restored

- The map geometry, rarity rooms, paths, monster renderer, and player renderer are restored to the exact v0.5.0 versions.
- These three visual assets are considered locked: future gameplay/UI updates must not replace them unless explicitly requested.
- RESTART revives the player at the original Common spawn and keeps the living world monsters unchanged.
- BACK returns to the main menu through a Canvas LOADING screen.
- No corpse is left in the world or saved. RESTART returns to the Common spawn and keeps existing living monsters. BACK returns to the menu.
- Ultra, Super, Unique, and Eternal remain in their world rooms but their positions are hidden from the minimap.
- All visible in-game HUD, chat, inventory, collection, equipment-slot, death-screen and loading text/buttons are drawn on the main Canvas. A tiny off-screen native input is retained only so keyboards/IME can enter chat text.

Important: Canvas rendering does not make client-side code tamper-proof. A user can still alter JavaScript through browser Developer Tools. Real anti-cheat requires validating movement, damage, inventory, monster health and drops on a trusted server.
