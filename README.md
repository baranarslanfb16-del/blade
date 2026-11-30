# BLADE.IO v0.8.0 — Bee Stinger Skins, Crafting & Multiplayer Setup

## What's new
- Rebuilt all ten Bee Stinger weapon skins as visibly different silhouettes: banded bee abdomen, hooked/forked stinger tips, tier-specific wings, barbs, crystals, and rarity-color highlights. Common stays simple; higher rarities gain distinct fins, spikes, split stingers, and Eternal crystal details.
- The exact same rarity-specific Bee Stinger drawing routine is used for ground drops, WEAPONS cards, the bottom equipment slot, the local player's hand, the craft preview, and remote players' hands.
- Ground drops now appear as collectible-style item cards showing the large stinger sprite, “Bee Stinger” name, rarity, and stack count.
- WEAPONS stacks show the matching rarity-specific weapon image, “Bee Stinger” name, rarity, and `Nx` count. The same exact skin is drawn on ground drops, inventory tiles, craft inputs/output, equipped slot, the local player's hand, and remote players' hands.
- Dragging a weapon to the bottom slot equips one copy. If another weapon was equipped, it returns to WEAPONS. Dragging a weapon card onto another card reorders the inventory; matching copies are automatically merged into one stack by the loot system.
- Added a five-input Bee Stinger crafting panel (`C` key or CRAFT button). Click a weapon stack to add one copy into the next empty slot; click an occupied input slot to return it. Craft requires five copies of the exact same Bee Stinger rarity.
- Craft chances: Common→Unusual 64%, Unusual→Rare 32%, Rare→Epic 16%, Epic→Legendary 8%, Legendary→Mythic 4%, Mythic→Ultra 2%, Ultra→Super 1%, Super→Eternal 0.01%.
- A successful craft consumes all five inputs and creates one next-rarity Stinger. A failed attempt loses 1–4 of the five inputs, matching the ordinary Florr.io-style crafting loss rule. Unique forging is not enabled yet; it will be a separate future feature tied to the special harmless forge mob.
- WEAPONS uses a blue button, MOBS yellow, and CRAFT brown; button labels are white.
- Pickup messages are no longer written in Garden Chat. Chat remains for player messages and special boss spawn announcements.
- The player's equipped Bee Stinger skin is sent over the existing Supabase Realtime player-state message and drawn on other online players.
- The local player's body drawing and Bee monster body drawing are preserved. Only the weapon item/weapon rendering has changed.
- HP bar is green and passive regeneration restores 3 HP every 20 seconds, up to 100. The local health bar is hidden while full. XP does not increase max HP or damage.

## Crafting rules
Only Bee Stinger weapons are craftable in the normal panel. Wooden Sword is not craftable. Super crafts to Eternal at the user's specified 0.01%. Unique will be created later through a separate special forge mechanic, not through the ordinary craft button.

## Multiplayer setup (Supabase Realtime)
The browser client already has a shared public room connection. To let two people see each other's character and currently equipped sword:

1. Open https://supabase.com/dashboard and create a new project. You may need an adult to help with account or billing setup.
2. In the Supabase project, open the **Connect** dialog, or go to **Settings → API Keys**, then copy the **Project URL** and **Publishable key**. Use the key beginning `sb_publishable_` when available. A legacy `anon` key also works during the transition.
3. Open `config.js` in this project. Replace the two placeholders. In the current Supabase dashboard, the Project URL and Publishable key are available in the project **Connect** dialog or under **Settings → API Keys**:

```js
window.BLADE_CONFIG = {
  url: 'https://YOUR_PROJECT_REF.supabase.co',
  publishableKey: 'YOUR_SUPABASE_PUBLISHABLE_KEY',
  room: 'blade-public-world'
};
```

4. Save `config.js`, upload the project files to the root of the GitHub repository, and let Vercel redeploy.
5. Open the deployed game in two separate browser profiles (for example, normal Chrome and an Incognito window), choose two different names, and press PLAY. Both should show `ONLINE`; each player and their currently equipped sword should appear to the other.

**Never paste a Supabase `service_role` or `sb_secret_` key into `config.js` or browser code.** Only the publishable key is designed for client-side use; access is still controlled by your project settings/RLS. No database table is needed for this simple Realtime room.

### What multiplayer currently synchronizes
- Player position, facing, name, and currently equipped sword ID.
- Online presence and chat messages.

### What is not yet a shared authoritative world
- Monster positions/HP, kill ownership, drops, inventory changes, crafting results, and damage are still client-local. This is a first visible-player multiplayer layer, not yet a cheat-resistant authoritative server. The next step is a server-side game simulation that validates movement, combat, drops, inventory, and admin commands.

## Deploy
Upload `index.html`, `style.css`, `script.js`, `config.js`, and `README.md` to the GitHub repository root. Vercel can redeploy from the connected repository.

## Art preservation
`drawBeeBody()` (Bee monster art) and the local player body/reflection/eye drawing remain unchanged. The Bee Stinger item has its own new weapon skin renderer, shared by inventory, drops, equipment slot, craft UI, and multiplayer avatar rendering.

## v0.9.0 â€” Forest Awakening & XP Evolution

- Added a BeÅŸiktaÅŸ fan mob variant with rarity-scaled contact damage and matching Bee-tier HP.
- Added rarity-specific Obese Sword drops.
- Added a linked permanent HP upgrade tree and legacy-level point calculation.
- Reworked rarity colors, reduced ordinary mob spawn density, and replaced maze walls with pass-through forest trees.
- Added a visible craft merge animation while retaining the existing RNG craft odds.
- Removed the Garden Chat heading while keeping player messages available.

The original player and Bee body drawings are preserved.