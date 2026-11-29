# BLADE.IO — Garden Arena Prototype (v0.6.0)

A browser game project prepared for public static hosting on Vercel.

## v0.6.0 changes

- Fixed player movement against the outer world wall. Wall collision removes only movement directed into the circular world boundary, preserving tangential movement so you can slide along it instead of getting stuck.
- Added a proper sword swing animation that sweeps across the left side. The sword is visible only while equipped; the bottom-center hotbar is blank when empty.
- The in-game chat no longer reports monster defeats or biome-entry messages. It is a real text input plus Ultra / Super / Unique / Eternal spawn announcements.
- Added a MOBS collection under SWORDS. Press `V` to open it. Each creature entry starts locked and unlocks after the first kill of that rarity. Monster portraits are drawn on canvas.
- Added a death screen with the monster that delivered the final hit, a fallen-character portrait and RESTART / BACK buttons. A corpse remains at the death location.
- RESTART keeps the living monsters and their current HP/positions. It does not reset the world.
- Player level, XP, kills, unlocked mob rarities, swords, equipped sword, world monsters and corpses save to local browser storage.
- Replaced flower-shaped monster bodies with rounded armoured creatures.
- Added optional online player presence, remote player movement and shared chat using Supabase Realtime Broadcast + Presence.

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

The game stores the save in this browser's local storage. Returning to the menu, refreshing, or reopening the site in the same browser profile keeps the saved inventory, levels, monster kills, unlocked MOBS and living monster state.

Incognito/private windows and other browsers have separate local storage. They will not share this local save. Cross-device/cloud saves require a proper player-account system and are not enabled in this prototype.

## Enable online players and chat

The client uses Supabase Realtime. This allows connected clients using the same configured room to see each other's player markers and exchange chat messages. Supabase Presence is used for online membership; Broadcast is used for frequent position updates and chat.

1. Create a Supabase project.
2. In the Supabase project dashboard, open **Connect** and copy the **Project URL** and **Publishable key**.
3. Open `config.js` and replace `YOUR_SUPABASE_PROJECT_URL` and `YOUR_SUPABASE_PUBLISHABLE_KEY` with those values.
4. No database table or SQL migration is needed for the public player-presence/chat channel.
5. Deploy the updated files to Vercel.
6. Open the same deployed site in two normal browser profiles. The HUD should show `ONLINE`; both players should see each other in the same world coordinates, and chat messages should appear in both windows.

Only use the browser-safe **publishable** key in `config.js`. Never put a Supabase secret key or service-role key in client code.

### Current online scope

This first online layer synchronizes player position/presence and chat. Monster movement, monster HP, sword hits, drops and player damage are still simulated separately in each browser. A later authoritative game-room server is needed before players can fight the exact same monsters or pick up the same drops together.

## Deploy to Vercel

1. Replace the files in your GitHub repository with the contents of this folder, including `config.js`.
2. Push the changes to GitHub.
3. Vercel should automatically deploy the new commit.
4. Refresh the site with `Ctrl + F5` after deployment.

No build command is required. The project is static HTML/CSS/JavaScript.
