---
title: "How to: a location pack"
description: "Short answers for the author of their own world: a location pack is an addon with type = location that replaces the game world entirely (spawn, levels, simulation)."
sidebar:
  label: "Location pack"
  order: 90
importedUpdated: 2026-11-23
---

## When do I need a pack, and when is a regular addon enough?

You need a pack when the world itself changes: a different set of levels, your own `all.spawn`, your own simulation. New weapons, textures, quests, and config edits on the game's levels are a regular addon; no pack is needed for them. Exactly one pack is active at a time; the built-in pack is the game's own world (`gw_base`).

- The pack's `gamedata\`, its plugin, and `[lua] entry` work **only while the pack is active**.
- A pack is switched only in the main menu with no game running; a save remembers its pack.

More: [Location packs](../../location_packs/#what-a-location-pack-is)

## What does a minimal pack look like?

An addon folder with `type = location` and the file `gamedata\spawns\all.spawn`. The pack's passport is the `[location]` section in `addon.ltx`.

```
my_world\
  addon.ltx
  gamedata\                              the whole folder is the pack:
                                         applied only while it is active
    spawns\all.spawn                     required: without it the addon
                                         is not considered a pack
    levels\<level>\...                   compiled levels
    configs\...                          world configs (see the next question)
    configs\text\rus\st_my_world.xml     the pack title and level names
    configs\text\eng\st_my_world.xml
```

```ini
; addon.ltx
[addon]
id      = my_world
version = 1.0.0
type    = location                ; the addon is a location pack

[location]
; an integer > 0: the "generation" of the pack's saves, see the saves question below
save_compat = 1
; the title string id (st_level_pack_<id> by default)
name        = st_level_pack_my_world
description = st_level_pack_my_world_descr  ; the description string id (optional)
; the preview texture without .dds (optional)
preview     = ui\my_world_preview
```

```xml
<?xml version="1.0" encoding="utf-8"?>
<!-- gamedata\configs\text\rus\st_my_world.xml: the pack's strings -->
<!-- (in text\eng\ - the same ids in English) -->
<string_table>
	<string id="st_level_pack_my_world">
		<text>Мой мир</text>
	</string>
	<string id="st_level_pack_my_world_descr">
		<text>Три новых уровня и своя война группировок</text>
	</string>
</string_table>
```

- Without `save_compat`, `1` is used with a warning in the log. Write the key right away.
- `[slot.world]` in the manifest does not work: only packs provide the world.

More: [Layout and manifest](../../location_packs/#layout-and-manifest)

## Which files are required in a pack?

A pack replaces files entirely: what is not in the pack, the game takes from the base game — with the base game's level and smart terrain names. The engine checks only three Faction Editor files; the rest is up to you. Paths are from the pack's `gamedata\`, and for configs `configs\` is omitted:

| File | What it is | Needed? | Without your own file |
|---|---|---|---|
| `spawns\all.spawn` | the world's spawn and graph (the graph is inside the spawn) | yes | the addon is not a pack; a spawn without a graph is a crash `Spawn version mismatch - REBUILD SPAWN!` |
| `levels\<уровень>\` | the spawn's levels | yes | the level has nothing to load |
| spawn object sections (`misc\squad_descr*.ltx`, `creatures\spawn_sections*.ltx`) | sections the spawn names | yes | no section — a crash on spawn load |
| `misc\simulation_objects_props.ltx` | the properties of every smart terrain | yes | a pack smart terrain without a section — a crash `FATAL! добавь смарт террейн ...` |
| `misc\simulations\default_custom.ltx`, `misc\simulation_objects_props_custom.ltx`, `creatures\game_relations_custom.ltx` | Faction Editor data | yes, even if empty | reading and writing base game files, `does not ship` in the log |
| `game_maps_single.ltx` | PDA maps, level weather and music | yes | the base game map in the PDA, `[default]` weather for the pack's levels |
| `misc\simulations\*.ltx` | squads at the start by smart terrains | yes | base game smart terrains are silently skipped |
| `plugins\new_game_start_locations\*.ltx` | factions' starting smart terrains | yes | the faction window shows base game smart terrains, the actor stands at the spawn point |
| `misc\level_pack\level_links.ltx` | level links for cross-level targets | yes | base game links: the new levels have no cross-level targets |
| `scripts\gw_location_pack_data.script` | level and smart terrain tables (partly by graph level ids) | yes | base game data: the ids point to the wrong levels, silently |
| `misc\smart_terrain_masks.ltx`, `misc\smart_names.ltx`, `misc\surge_manager.ltx`, `settings\allowed_respawn.ltx` | smart terrain types, names, shelters, respawn | desirable | silently: no smart terrain type, the smart terrain object name instead of a title, no shelters, no respawn |
| `text\<язык>\` — level and smart terrain names, the pack title | strings | desirable | the string id instead of text |
| `misc\level_pack\level_pack.ltx` | the built-in pack's passport | no | nothing: the pack's file is not read |

- The consequences are derived from the code; they have not been tested in the game on a pack with a different set of levels.
- Level geometry is built for GW materials (`gamemtl.xr`): an unknown material is a level load error.
- Some base game scripts still contain base level names.

More: [Pack files](../../location_packs/#pack-files), [Files the game writes](../../location_packs/#files-the-game-writes)

## What do I put in level_links.ltx?

A `[level_links]` section: for each pack level, a list of levels where the squads of its smart terrains go to fight (usually neighbors by transitions). Names are as in the `all.spawn` graph (the level folder name). The `gw_eoc` plugin reads the file at session start.

```ini
; the pack's gamedata\configs\misc\level_pack\level_links.ltx
[level_links]
; <level> = <linked levels separated by commas>
; a link is one-way: write the reverse one on the second level's line
my_village = my_swamp, my_factory
my_swamp   = my_village
my_factory = my_village, my_lab
; a level without links: targets only on itself
my_lab     =
```

- If you do not add the file, base game links work: a pack level with the same name gets the base game neighbors, and new levels get none.
- A name not from the graph is skipped: `[gw_eoc] find_targets: [level_links] of misc\level_pack\level_links.ltx: levels not in the game graph ignored: <имена>`.

More: [level_links.ltx](../../location_packs/#level_linksltx)

## Does a pack need its own level_pack.ltx?

No. `configs\misc\level_pack\level_pack.ltx` is the passport of only the built-in pack: the engine reads it once at launch, before packs are mounted. The passport of an addon pack is `[addon]` (`id`, `version`) and `[location]` in `addon.ltx`. Your own `level_pack.ltx` in a pack changes nothing, and it is better not to add it.

More: [level_pack.ltx](../../location_packs/#level_packltx)

## How does a player turn on a pack?

There is no pack selection window in the game yet: in the settings (the "Appearance" window), there is no `world` slot, and the launcher only shows it. A pack is chosen with the console in the main menu with no game running, with a launch key, or by loading a save of that pack (the game switches to the save's pack itself).

```
level_pack_list
    installed packs, (active) - the active one
level_pack_switch my_world
    turn on a pack (main menu, no game): the menu and Lua restart
slot_select world core
    return the game's built-in world
```

```bat
rem A pack for this launch: the key is stronger than the saved g_level_pack choice (user.ltx)
xrEngine.exe -level_pack my_world
```

- From Lua (your addon's own menu button, main menu with no game): `level_pack.switch(id, action)` is a request to switch, and `false` means there is no such pack or a game is running. The switch happens on the next menu frame, and after it `ui_main_menu.on_level_pack_applied(id, action, ok)` is called in the new Lua state. `action` is `"new_game"`, `"load:<сейв>"`, or `""`. Whether the switch is pending is `level_pack.switch_pending()`.
- An unknown or non-working pack — the built-in one stays, and the log has `! [level_pack] the location pack '<id>' is not installed, the built-in '<id>' stays`.
- A `world = ...` line in `appdata\addons.ltx [slots]` has no effect.

More: [Choosing the active pack](../../location_packs/#choosing-the-active-pack)

## How do I test a pack during development?

Keep the pack in your own folder outside the game and connect that folder with the `-addon_dir` key (a folder **with addons**, not the pack folder itself); choose the pack right away with the `-level_pack` key.

```bat
rem D:\work\my_addons\my_world\addon.ltx - the pack is one level below -addon_dir
xrEngine.exe -addon_dir "D:\work\my_addons" -level_pack my_world
```

In the console, `level_pack_list` should show `(active) 'my_world'`. In the log, look at the `[level_pack]` and `[slots]` lines: `* [slots] applying the content of the start: world 'gw_base' -> 'my_world'` (on a switch in the menu — without `of the start`), then `* [slots] the content is applied, X sec`.

- If the addon is not `active` (a manifest error, turned off), the pack is not registered: `~ [level_pack] addon '<id>' does not work (addon_list), its location pack is left out`.
- If the pack id matches an already installed one (including `gw_base`), the pack is skipped entirely.

More: [Console and Lua](../../location_packs/#console-and-lua)

## Why does my addon with type = location work like a regular addon?

It has no `gamedata\spawns\all.spawn`. Without a spawn, the addon is not considered a pack: its `gamedata\` is mounted as common content (always, not only when selected), and the plugin loads at launch.

```
~ [level_pack] addon 'my_world' (type = location) has no gamedata\spawns\all.spawn, it is not a location pack: its gamedata\ is mounted as the common content of an addon
```

More: [Layout and manifest](../../location_packs/#layout-and-manifest)

## What happens to old saves when I update a pack?

Each save remembers the pack id and its `save_compat`. Before loading, the game checks them against the installed pack:

| Save | Result |
|---|---|
| the same pack, the same `save_compat`, the same `all.spawn` | loads |
| the same pack, the same `save_compat`, but `all.spawn` was rebuilt | loads with the warning `~ [level_pack] saved game ... was made on another all.spawn ... with the same save_compat N: loading it` |
| a different `save_compat` | does not load: `! Cannot load saved game ...: it was made on save_compat N of the location pack '<id>', the installed one has M` |
| the save's pack is installed but not active | the game switches the pack, then loads the save |
| the save's pack is not installed | does not load, the player sees a window with the reason |

- The same `save_compat` is your word that old saves will survive the new `all.spawn`.
- The built-in pack has no spawn check.

More: [Pack and saves](../../location_packs/#the-pack-and-saves)

## When do I raise save_compat?

When rebuilding `all.spawn` or levels breaks old saves: different object ids, deleted or renamed smart terrains, squads, levels. Then old saves will not load with a clear message, instead of loading onto someone else's spawn. Edits to configs, textures, strings, and scripts without rebuilding the spawn do not require `save_compat`.

```ini
; the pack's addon.ltx: version 1.1.0 added smart terrains and rebuilt all.spawn -
; old saves are incompatible
[addon]
id      = my_world
version = 1.1.0
type    = location

[location]
; was 1: this version will not load saves on save_compat 1
save_compat = 2
```

- `save_compat` is only an integer ≥ 1; any other value gives `1` with an error in the log.
- Tell players in the version description that old saves will not load.

More: [Pack and saves](../../location_packs/#the-pack-and-saves)

## Can I give a pack its own Lua code or plugin?

Yes, like any addon: `[lua] entry` and `[plugin]` in `addon.ltx`. There is one difference — the pack's code works only while the pack is active: in another world its `on_load` is not called, and the plugin is unloaded when the pack changes.

```ini
; the pack's addon.ltx: [location] - as in the example above
[addon]
id      = my_world
version = 1.0.0
type    = location
; the pack has code: the minimum Addons API version
api_min = 0.1.0

[lua]
; gamedata\scripts\my_world_main.script inside the pack
entry   = my_world_main
```

```lua
-- gamedata\scripts\my_world_main.script
-- on_load is called in every Lua state while the pack is active.
-- Only registrations here:
-- at session start the world does not exist yet (alife() == nil).
function on_load(ctx)
  utils.debug("[addon:%s] the world %s is active", ctx.id, ctx.version)
end
```

- If the pack's required plugin (`required = true`) failed to load, the pack cannot become active in this launch: the built-in one stays.
- An addon that depends (`depends`) on a pack with a plugin gets its plugin only while the pack is active — the engine warns about this in the log.

More: [Location packs](../../location_packs/#what-a-location-pack-is), [The lua section](../../../plugins/manifest/#the-lua-section)

## Why does an inactive pack in the pack list have no title or preview?

The `name` / `description` strings and the `preview` texture are taken from the pack's `gamedata\`, and it is mounted only for the active pack. For an inactive pack, `level_pack.list()` returns the same string ids, but the translation and texture are not in the game. This is a known limitation.

More: [Layout and manifest](../../location_packs/#layout-and-manifest)

## Can I add one new level to the game world without making a pack?

No. Adding a level to the base game world with a separate addon (gluing the graph and spawn on load) is not supported. To play on a new level, build a pack with a full world: the base game levels you need, plus the new one, with a rebuilt `all.spawn` and level configs.

- A pack replaces the world entirely: the player starts a new game in it. A base game save still loads — the game switches to the built-in pack itself.

More: [Pack files](../../location_packs/#pack-files)
