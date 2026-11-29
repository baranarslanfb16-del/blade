# BLADE.IO — Garden (v0.7.3)

## v0.7.3 — Mobile Garden & Bee Update

- Added mobile-first Canvas HUD with larger touch D-pad and a separate, larger attack button. Two-finger movement + attack is supported.
- On portrait phones, SWORDS and MOBS are stacked with the smaller Garden Chat directly below MOBS. Short landscape screens use a compact horizontal button row.
- Minimap is labelled GARDEN and sits at the upper-right on mobile.
- Unified all biome floors to the same green garden terrain and removed visible biome names.
- Added thick earth embankment dividers with controlled gates, preventing a direct Common-to-Eternal shortcut while preserving the serpentine route.
- Replaced flat wall blocks with textured soil/earth embankments.
- All current monster rarities use animated Bee-style creatures with fluttering wings, striped bodies, stingers and rarity-colored details. Bees make sudden diagonal sting dashes when close to a visible player.
- Monster rarity is displayed above the HP bar; current HP is displayed inside the bar.
- Added local player LEVEL above the character and HP bar below the character.
- MOBS collection uses seven columns and shows all ten current Bee rarity variants; each tile stays empty until that rarity is defeated. Additional creature species can be added as separate groups below.
- Removed the custom target/crosshair cursor.
- Preserved the v0.5.0 player body, glow/reflection and eye artwork. The body and eyes stay fixed while the sword and rounded hand turn; the curved sword-swing trail remains.

## Controls

Desktop: WASD / arrows to move, mouse click / Space to attack, Z for SWORDS, V for MOBS.

Mobile: use the larger four-direction pad with your left thumb and the separate sword button with your right thumb. Two-finger controls let you move and attack simultaneously. Tap SWORDS/MOBS and the weapon slot as usual. Portrait mode places Garden Chat directly under MOBS; short landscape layouts compact the top controls.

## Online

The current Supabase Realtime layer synchronizes presence, positions and chat when `config.js` is configured. Monster simulation and combat remain local; a shared authoritative game-room server is still required for shared mobs, HP, drops and Developer commands.

## Deploy

Replace the repository files with the five files in this package and push to GitHub. Vercel should deploy automatically.
