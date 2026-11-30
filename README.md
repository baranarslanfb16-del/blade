# BLADE.IO v1.0.0 — Shared World & Dual Weapon Update

This package contains the actual game source files. The original player-body artwork and original Bee artwork are kept intact.

## What's in this update

- **M.Enes is a separate mob.** Bee mobs are never converted into M.Enes. M.Enes has a black-and-white Beşiktaş shirt, a round body, a moving tongue and an idle dance. It does not use the Bee's side-dash movement. Its HP matches the Bee at the same rarity; contact damage is Common 60, Unusual 120, Rare 300, Epic 400, Legendary 1,000, Mythic 3,000, Ultra 15,000, Super 30,000, Unique/Eternal 50,000.
- **Obese Sword.** M.Enes drops a thick-bladed Obese Sword with a normal grip. Obese Swords are craftable into their next rarity. Existing Bee Stinger damage is reduced by 22% for balance, and craft recipes support rarity-tier weapon families with a valid progression.
- **Shared mob world.** Players in the same configured room use one shared world owner. Monster positions, HP, spawns, deaths and dropped weapons are stored as shared snapshots. Mirror clients send hit/pickup events through Supabase SQL RPCs.
- **Fresh player spawn.** Joining again selects a new safe position in the Common biome. Player progression, inventory and XP Tree upgrades remain saved; a fresh entry starts at full health using the upgraded max HP.
- **Biome distribution.** Biome 1 is Common-only; biome 2 Unusual-only; biome 3 mixes Epic/Rare/Unusual; biome 4 is 90% Epic and 10% Legendary; biome 5 is 80% Legendary and 20% Mythic; biome 6 is Mythic-only; the enlarged Ultra biome has many Ultra mobs in its early field and a Super in its later field every 15 minutes. Eternal has a random 0–24 hour first-spawn timer and then a 24-hour interval. Unique is disabled.
- **Touch controls.** Touch-capable phones, tablets and interactive smartboards receive separate analog MOVE and ATTACK joysticks. Detection uses touch/pointer capabilities, not a hard-coded screen resolution.
- **Two weapon slots.** The second hand unlocks for 20 XP under a separate **LEGENDARY SLOT** branch. Each equipped weapon is drawn in its own hand and both weapon damages are added.
- **XP Tree reset.** Reset refunds all XP spent on HP upgrades and the second slot, restores max HP to 100, refills health, locks slot 2 and returns its weapon to the inventory.
- **Health display.** The entire HP bar is hidden while health is full. Saved HP upgrade tiers determine max HP when rejoining.
- **Chat removed.** The chat panel and canvas chat area are removed from the visible game.
- **XP TREE [X].** A red shortcut appears directly below CRAFT [C]. Press X to open the tree.

## Required Supabase setup for shared mobs

The game already contains its Supabase project configuration in `config.js`. Do not replace it unless you are intentionally moving the game to another Supabase project. The existing map walls and original Bee/player artwork are preserved; the enlarged Ultra biome is the requested biome-size change.

1. Open the Supabase project dashboard.
2. Open **SQL Editor** and create a new query.
3. Paste the entire contents of `supabase-setup.sql` and press **Run** once.
4. Deploy the files from this ZIP to the root of the GitHub repository connected to Vercel. Keep `config.js` with the other game files.
5. Open the deployed game in two separate browser profiles and join the same room to test shared mobs.

The SQL creates the shared world-state and event tables plus narrowly scoped RPC functions. Direct table access is disabled with RLS; browser clients call the functions using the existing publishable key.

### Important multiplayer limitation

This is a cooperative browser-client world with a single elected snapshot owner. It synchronizes the world and relays hit/pickup events, but it is **not** a cheat-resistant authoritative game server: a determined client can still tamper with its own browser state or submit dishonest gameplay events. Production-grade competitive security would require a trusted server simulation.

If the SQL has not been run successfully, shared mob state will not work; the game will still run locally.

## Item crafting

Five identical items of the same supported rarity and weapon family are used for one craft attempt. The existing rarity progression and success probabilities are retained. Obese Sword uses its own family, so it crafts into the next Obese Sword rarity rather than changing into a Bee Stinger.

## Online status diagnosis (not changed in this update)

`1 ONLINE` includes the local player; with no other players, the count can therefore read 1. `RECONNECTING` is set when the Supabase Realtime channel reports `CHANNEL_ERROR`, `TIMED_OUT` or `CLOSED`. This can be caused by a transient network connection or a Supabase Realtime/project-side interruption. The Realtime subscription/reconnect logic has deliberately not been changed in this update. Shared-world SQL RPC polling is separate from the visible Realtime status.

## Files

- `index.html` — game page and script loading
- `style.css` — layout and existing game styling
- `script.js` — game engine, combat, rendering and player networking
- `major-update.js` — BLADE.IO v1.0.0 feature layer
- `config.js` — existing Supabase project configuration
- `supabase-setup.sql` — one-time database setup
- `vercel.json` — Vercel routing configuration


## v1.0.1 — Focused fixes

- Removed internal maze obstacles while keeping biome-divider walls.
- M.Enes now spawns independently across the map as Common, Unusual, or Rare; Bee spawns remain separate.
- Fixed mobile startup mutation-loop behavior and kept touch joysticks capability-detected.
- Fixed separate left/right weapon rendering and simultaneous combined damage.
- Split Bee and M.Enes collection sections, persisted M.Enes kill discoveries, restored the craft merge effect, and added rarity-sorted weapon scrolling.
- Kept the existing rarity color palette and left the Realtime reconnect behavior unchanged.
