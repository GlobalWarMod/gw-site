---
title: "Addons: location packs"
description: "A location pack is an addon with type = location that replaces the game world: the all.spawn spawn, levels, simulation data, maps, and level strings. It is a provider of the world slot (see \"Slots\"):…"
sidebar:
  label: "Location packs"
  order: 15
importedUpdated: 2026-11-23
---

## What a location pack is

A location pack is an addon with `type = location` that replaces the game world: the `all.spawn` spawn, levels, simulation data, maps, and level strings. It is a provider of the `world` slot (see "[Slots](../slots/)"): exactly one pack is active at a time. The built-in pack is the world of the game itself in gamedata (`gw_base`, passport `gamedata\configs\misc\level_pack\level_pack.ltx`).

How it differs from other addons:

- the pack's `gamedata\` folder is overlaid only while the pack is active, and it lies above all other layers;
- the pack's plugin and `[lua] entry` work only while the pack is active;
- the pack is switched only in the main menu with no game running; a save remembers its pack.

## Layout and manifest

```
my_world\
  addon.ltx
  bin\<OS>\<architecture>\...      the pack's plugin (optional)
  gamedata\                        overlaid while the pack is active
    spawns\all.spawn               required: without it the addon is not a pack
    levels\<level>\...
    configs\...                    world configs, see "What the pack must provide"
    configs\text\<language>\...    strings: pack name, level names,
                                   smart terrain names
```

```ini
[addon]
id      = my_world
version = 1.2.0
type    = location              ; the addon is a location pack

[location]
; an integer > 0. Raise it when all.spawn or levels change: saves
; with a different save_compat will not load in this pack. No key - 1 (with a warning)
save_compat = 3
; id of the name string; st_level_pack_<id> by default
name        = st_level_pack_my_world
; id of the description string (optional)
description = st_level_pack_my_world_descr
; preview texture without .dds (optional)
preview     = ui\my_world_preview
```

- No `gamedata\spawns\all.spawn` — the addon is not a pack: its `gamedata\` is mounted as common content (the layer `addon:<id>`), and the plugin loads as for an addon without slots. The log shows `~ [level_pack] addon '<id>' (type = location) has no gamedata\spawns\all.spawn, it is not a location pack: its gamedata\ is mounted as the common content of an addon`.
- The addon is not `active` (disabled, `failed`) — the pack is not registered: `~ [level_pack] addon '<id>' does not work (addon_list), its location pack is left out`.
- A pack with an id that already exists (including the id of the built-in pack `gw_base`) is skipped entirely: no pack, no common content, no plugin. The log shows `! [level_pack] addon '<id>': a location pack with this id is there already, left out`.
- `[slot.world]` in the manifest does not work: only packs provide the world.
- `[private]` and the `@<id>` alias of a pack work the same as for common content (see "[File replacement and conflicts](../files/#private-files-private)").
- Limitation: the `name` / `description` strings and the `preview` texture are taken from the pack's `gamedata\`, and it is mounted only while the pack is active. For an inactive pack, `level_pack.list()` returns the same ids, but the game has no translation and no texture: a window that shows them will see a string id without a translation and will not find the preview.

## Choosing the active pack

The pack for a game launch, by priority:

1. the launch key `-level_pack <id>` or `-slot world=<id>` (the same thing);
2. the console variable `g_level_pack` (stored in `user.ltx`, written by every pack switch);
3. the built-in pack.

An unknown or non-working pack gives the built-in one and the line `! [level_pack] the location pack '<id>' is not installed, the built-in '<id>' stays`. A line `world = ...` in `appdata\addons.ltx [slots]` has no effect (a warning in the log).

Switching in the main menu with no game running: console `level_pack_switch <id>` or `slot_select world <id>` (`core` is the built-in pack), Lua `level_pack.switch(id, action)`. The switch is done on the next menu frame by the same procedure as switching slot providers, and after it `ui_main_menu.on_level_pack_applied(id, action, ok)` is called in the new Lua state. There is no pack selection window in the game interface yet: the `world` slot is not in the settings (the Appearance window), and the launcher only shows it.

If a pack's required plugin did not load, the pack cannot become active in this run: the built-in one stays (`! [level_pack] '<id>': its required plugin did not load in this run, the built-in pack '<id>' is active`).

## Files the game writes

Above the pack layer lies a writable layer `appdata\level_packs\<id>\gamedata\`. While the pack is active, a write of any file that some layer currently serves — the pack or an addon (for example, the Faction Editor data `*_custom.ltx`) — goes there, not into the game's gamedata and not into the pack or addon folder. A name served only by the base game is written to the base game. The built-in pack has no such layer: it writes where its files are. Without a pack, a write of a file served by an addon layer goes to the base game and is invisible while the layer is mounted: `~ FS: [<file>] is served by the layer '<layer>': the write goes to the base, hidden while the layer is mounted` (once per name).

The player's own files in the writable layer can be deleted and renamed (`file_delete`, `file_rename`; this is how "Reset All" in the Faction Editor works): the file is erased from disk, and the name is served again by what lies under it — a file of the pack or the base game (`* FS: [<file>] of the layer '<layer>' is deleted, the file of <layer or the base> is served again`). Files of the pack itself and of addons are not deleted or renamed: `! FS: [<file>] is a file of the layer '<layer>', not deleted`, `! FS: [<from>] -> [<to>]: a file of a layer, not renamed`.

So a pack must ship its own writable files itself (even empty ones): otherwise the base game serves the name, and the write goes to the shared gamedata.

The engine checks three such base game files — the Faction Editor data:

| File | Who reads it |
|---|---|
| `configs\misc\simulations\default_custom.ltx` | `sim_brain`, the Faction Editor (bases), the faction selection window |
| `configs\misc\simulation_objects_props_custom.ltx` | `simulation_objects`, the Faction Editor (point types) |
| `configs\creatures\game_relations_custom.ltx` | `game_relations`, the Faction Editor (relations) |

If the file exists in the base game, and the pack has it neither in the pack folder nor in its writable layer `appdata\level_packs\<id>\`, a warning is written to the log on every content build with this pack (the pack is still mounted):

```
~ [level_pack] '<id>' does not ship configs\misc\simulations\default_custom.ltx: the base file is used: <full path>
~ [level_pack] '<id>' does not ship configs\...: the file of the layer '<layer>' is used (the base has one too)
```

In the second line the file is served not by the base game but by another layer (for example, an addon). The built-in pack has no check. The check only looks at whether the file is in the pack's folders: if the pack shipped it but another layer serves it (the pack's `[private]` mask, the player's `file:` rule), that is a choice, not an omission — no warning.

If the writable layer did not mount, the pack is not mounted either.

## The pack and saves

When saving, the engine writes the data bus keys `gw/game/level_pack` (the pack id), `gw/game/level_pack_save_compat`, and `gw/game/level_name` into the save. Before a save loads:

| Situation | What happens |
|---|---|
| the save's pack is active, `save_compat` matches | the save loads |
| the save's pack is installed but not active | the pack is switched, then the save loads: `- [level_pack] saved game <save> was made on the location pack '<id>': switching to it`. During a game, the current session is ended first |
| the save's pack is not installed | `! Cannot load saved game <save>: its location pack '<id>' is not installed`, a message window, no load |
| the save's pack is installed, but its required plugin did not load in this run | `! Cannot load saved game <save>: its location pack '<id>' does not work in this run (its required plugin did not load)`, a message window, no load |
| `save_compat` of the save and of the installed pack differ | `! Cannot load saved game <save>: it was made on save_compat N of the location pack '<id>', the installed one has M`, no load |
| `save_compat` in the save is not a whole number ≥ 1 | `! Cannot load saved game <save>: its save_compat of the location pack '<id>' is not a whole number >= 1`, no load |
| the save's pack is active (not built-in), its `all.spawn` is not the one the save was made on, but `save_compat` matches (the pack was rebuilt without a new `save_compat`) | the save loads with a warning (once per load attempt): `~ [level_pack] saved game <save> was made on another all.spawn of the location pack '<id>' (the GUID of the spawn differs) with the same save_compat N: loading it. The pack was rebuilt without a raised save_compat - start a new game if A-Life or spawns look wrong`, followed by the base game line `! [ALife] Save spawn GUID does not match current [all.spawn] ...`. The same `save_compat` is the author's word that saves are compatible after a spawn rebuild. A save of another pack is compared after switching to it. The built-in pack has no comparison |
| the same, but the save has no `save_compat` (made before it appeared) | `! Cannot load saved game <save>: it was made on another all.spawn than the one of the location pack '<id>' (the GUID of the spawn differs and the save has no save_compat of the pack to compare)`, no load |
| the save has no pack key (made before packs appeared) | the save loads as before; if a non-built-in pack is active — only when its `all.spawn` is the same as the save's, otherwise `! Cannot load saved game <save>: it was made on another all.spawn than the one of the location pack '<id>' (the GUID of the spawn differs; the save has no location pack key - it is of other content)`, no load |

If a rebuild of `all.spawn` breaks old saves (different object ids, smart terrains, squads), raise `save_compat`: then old saves will not load, with a clear message, instead of loading onto a foreign spawn.

Together with the pack, the `save_bound` slot providers from the save are switched (see "[Slots and saves](../slots/#slots-and-saves)").

## Pack files

A pack replaces files entirely: a file the pack does not have, the game takes from the base game — with the base game's level and smart terrain names. For a world with a different set of levels, the pack overrides everything that describes the base game's levels. Of the whole list, the engine checks only the three Faction Editor files (see "[Files the game writes](#files-the-game-writes)"); other omissions are visible from the game's behavior or from the log lines below. Some base game scripts still contain base game level names; moving them into pack data is not finished.

The list and consequences are derived from code (the engine, scripts, the `gw_eoc` plugin); they have not been tested in the game on a pack with a different set of levels. The files in the tables below, except `level_pack.ltx`, are read from the new set after a pack switch: `system.ltx` and `game.ltx` are re-read, Lua restarts, and the `gw_eoc` plugin re-reads its files by the new config generation (see "[Pack switch: what is re-read](#pack-switch-what-is-re-read)").

The geometry of a pack's levels is built against the GW material base (`gamemtl.xr`): an unknown material in a level is a level load error.

### Required files

Paths are from the pack's `gamedata\`; `configs\` is omitted from config paths.

| File | What it is, who reads it | Without the pack's own file |
|---|---|---|
| `spawns\all.spawn` | the spawn; the world graph is in it too (a chunk written by xrAI) | no file — the addon is not a pack (`~ [level_pack] addon '<id>' (type = location) has no gamedata\spawns\all.spawn ...`). No graph in the spawn — the engine looks for `game.graph` in `$game_data$` (`! [ALife] Embedded game graph chunk missing in [all.spawn] ...`); GW has none: `! [ALife] No game graph in [all.spawn] and no $game_data$\game.graph — rebuild all.spawn / xrAI.` and a crash `Spawn version mismatch - REBUILD SPAWN!` |
| `levels\<level>\` | the spawn's levels; the engine builds the level list from the `levels\` folders | the spawn's level has nothing to load |
| spawn object sections: the `system.ltx` tree (`misc\squad_descr.ltx` with `squad_descr_<level>.ltx`, `creatures\spawn_sections.ltx` with `spawn_sections\*`) | every section that `all.spawn` names is created when the spawn loads | no section — a crash (`Can't create entity` or `Can't open section '<section>'`). Extra base game sections do no harm |
| `misc\simulation_objects_props.ltx` | smart terrain properties (`simulation_objects.script`, smart terrain registration) | a pack smart terrain without its own section — a crash `FATAL! добавь смарт террейн <smart> в файл gamedata\configs\misc\simulation_objects_props.ltx` |
| `misc\simulations\default_custom.ltx`, `misc\simulation_objects_props_custom.ltx`, `creatures\game_relations_custom.ltx` | Faction Editor data | reading and writing base game files, the line `~ [level_pack] '<id>' does not ship ...` (see "[Files the game writes](#files-the-game-writes)") |
| `game_maps_single.ltx` (the `game.ltx` tree) | PDA maps: `[global_map]`, `[level_maps_single]`, level sections with `global_rect`, `weathers`, `music_tracks` | the PDA builds the base game's level maps. A level with no section in `game.ltx` gets the `[default]` weather (`level_weathers.script`); without `music_tracks` — no music. The `[level_maps_single]` key without its own section — a crash (`R_ASSERT`) |
| `misc\simulations\*.ltx` | squads at start: sections are smart terrain names (`sim_brain.fill_start_position`) | smart terrains that are not in the spawn are silently skipped: no starting squads |
| `plugins\new_game_start_locations\*.ltx` | faction start smart terrains (the faction window) | the list has the base game's smart terrains; the actor starts at the spawn point: `! [ALife] the start smart terrain '<name>' is not in [all.spawn]: the actor starts at the position of the spawn`. No faction section — the error `ui_mm_fe_no_start_location_list` |
| `misc\level_pack\level_links.ltx` | level links, see [below](#level_linksltx) | the base game's links by level names |
| `scripts\gw_location_pack_data.script` | level tables: `level_names_s`, `uniqueSmarts`, `mutants_tier_by_lvl`, `anomaly_zone_spots`, `active_levels`, `labs`, `level_offsets`, and others (through `sim_tables`, `sim_brain`, `sim_smart`, `pda`) | `active_levels`, `labs`, `level_offsets` hold graph level ids: with base game data they point to foreign levels. No errors, the data is wrong |

### Desirable files

| File | Who reads it | Without the pack's own file |
|---|---|---|
| `misc\smart_terrain_masks.ltx` | `sim_squad_scripted` | the pack's smart terrain has no location type |
| `misc\smart_names.ltx` (`[levels]` — the level list, `[<level>]` `<smart> = <string id>`) and the strings `text\<language>\st_smart_names_*.xml` | `smart_names` | the smart terrain object name instead of a title |
| `misc\surge_manager.ltx` | `surge_manager` | the base game's shelters are not found: no surge shelters |
| `settings\allowed_respawn.ltx` | `sim_brain.allowed_respawn` (looks for the level name as a substring in the faction's `level`) | no respawn on the pack's levels |
| `sr_teleport_sections.ltx` | `se_zones` | unknown names are skipped |
| `plugins\faction_quick_travel.ltx` | `fast_travel` | the pack's smart terrains are not found |
| `misc\task_manager.ltx` with `tasks\tasks_by_level\` | `task_manager` | quests about base game objects (consequences not analyzed) |
| `configs\scripts\<level>\` | smart terrain logic: the path is written by the smart terrain's `custom_data` in the pack's spawn | the base game's folders are not needed if the spawn does not name them |
| `game_story_ids.ltx`, `game_spawn_story_ids.ltx` | the spawn's story ids (`alife_simulator_script`) | extra base game ids do no harm; you need the ids that are in the pack's spawn |
| `text\<language>\` strings: level names (`st_levels.xml`, `st_level_name_*`), the pack name | the string table | the string id instead of text |
| map textures: `textures\ui\ui_global_map*.dds` (`[global_map] texture`), the level map — `[level_map]` in `levels\<level>\level.ltx` | the PDA | the base game's global map; a level without `[level_map]` — `! default LevelMap used for level[<level>]` |

`game_levels.ltx`, `game_graphs.ltx`: in the game only the property editor code reads them (a non-`MASTER_GOLD` build); the graph for the game is in `all.spawn`. The level list (`Level_Scan`) is built from the `levels\` folders, not from `game_levels.ltx`.

### level_links.ltx

`configs\misc\level_pack\level_links.ltx` — the pack's level links: from which levels smart terrains take cross-level targets. Without links, the war goes on only within a level.

```ini
[level_links]
; <level> = <linked levels, comma-separated>
; names - as in the all.spawn graph (the level name in game.graph), not ids
my_village = my_swamp, my_factory
my_swamp   = my_village
my_factory = my_village, my_lab
my_lab     = my_factory
```

- The key is a level, the value is its neighbors, comma-separated. A link does not have to be mutual: a line describes only the neighbors of its own level. A link of a level to itself and repeats are ignored.
- Neighbors are usually taken from the transitions between levels (this is how the base game file works), but that is not a rule: a link only means "smart terrains of this level look for targets there too".

Who reads it:

- the `gw_eoc` plugin (`find_targets`) — through layers, that is, the file of the active pack. It reads on the first target selection in a session and after configs are re-read. The smart terrains of linked levels are candidates for cross-level targets (except arena mode). A far search walks levels in rings along the same links: its own level, the linked ones, the ones linked to the linked. In the log:

  ```
  [gw_eoc] find_targets: N level(s) with M link(s) from misc\level_pack\level_links.ltx
  [gw_eoc] find_targets: [level_links] of misc\level_pack\level_links.ltx: levels not in the game graph ignored: <names>
  [gw_eoc] find_targets: no misc\level_pack\level_links.ltx: the targets of the own level only
  ```

  The last line means the file is nowhere (neither in the pack nor in the base game).
- Lua: the table `gw_location_pack_data.level_links` (`{[level id] = {[linked id] = true}}`) is filled on first access, when `alife()` exists. Unknown names give the warnings `gw_location_pack_data: unknown level '<name>' in ...` and `gw_location_pack_data: <level> links unknown level '<name>' (...)`. The base game scripts do not read the table now.

A pack without its own file gets the base game's links: a level with the same name as in the base game gets the base game's neighbors (if they are in the pack's graph), new levels get no neighbors. No crash.

### level_pack.ltx

`configs\misc\level_pack\level_pack.ltx` — the passport of the **built-in** pack:

```ini
[level_pack]
; id of the built-in pack (no key - gw_base)
id      = gw_base
; version: goes into the save (gw/game/level_pack_version)
version = 1.0.0
; optional: save_compat (an integer > 0), name, description, preview -
; the same keys as [location] of an addon pack
```

The engine reads it once at launch, before packs and addons are mounted (the file is not part of the `system.ltx` tree). The launcher takes the built-in pack's id, name, description, and version from it. No file — the built-in pack's id is `gw_base`: `! [level_pack] '<path>' not found, the built-in location pack is taken as 'gw_base'`.

An addon pack does not need this file: its passport is `[addon]` (`id`, `version`) and `[location]` in `addon.ltx`. A pack's own `level_pack.ltx` is read neither by the engine nor by the launcher; Lua takes the active pack from the engine registry (`level_pack.list()`, `utils.get_level_pack()`), not from the file. Do not ship it: while the pack is active, the file at this path serves the pack's copy, and another script that reads it directly will get something other than the base game's passport.

What a pack switch re-reads and what it leaves is in the section "[Pack switch: what is re-read](#pack-switch-what-is-re-read)".

## Pack switch: what is re-read

A pack switch (like a slot provider switch) happens in the main menu with no game running, in steps:

1. The `all.spawn` smart terrain data of the previous pack (loaded in the background by the Faction Editor map and the faction selection window) is reset, and the loading is stopped.
2. Plugins on demand of the addons that are being disabled are unloaded, then the file system layers are changed.
3. Configs are re-read: `system.ltx`, `game.ltx`, `faction_editor_config.ltx` (the pack's Faction Editor data; before the `init_game_globals` data, because characters take sounds and visuals from it; the Faction Editor itself does not see the `mod_*.ltx` patches to it — it opens the file for writing, without patches), and the `init_game_globals` data (characters, dialogs, info portions, encyclopedia, factions, ranks, reputation). Then plugins on demand are loaded.
4. The string table.
5. What the engine keeps by file name: pool objects (`ObjectPool`), models, animations, texture descriptions, sounds. Weather (`CEnvironment`): the weather cycle and effect lists are rebuilt from the new layers, cycles already read are reset, and the configs of ambients, sound channels, and effects (`environment\ambients.ltx`, `sound_channels.ltx`, `effects.ltx`) are re-read — a new weather cycle of an addon or of a `world.weather` provider works. UI texture descriptions (`ui\textures_descr\*.xml` of all layers) and `color_defs` are re-read the same way `ui_restart` reads them: the pack's marks and maps and the addon's icons work without `ui_restart`. After them, the loading screen is rebuilt: the layout `ui_mm_loading_screen.xml` and its textures are taken from the layers of the new set (a pack or a slot provider can ship its own). If the loading screen is shown at that moment (level load, precache), it stays as it was: `! [level_pack] the loading screen is shown: it keeps the layout of the previous content`.
6. The level list (`Level_Scan`). The start smart terrain chosen in the faction window on the previous content and the start graph vertices are reset: they belong to the previous pack's graph, and the faction window of the new menu will choose them again.
7. The content generation counter grows: engine caches that compare it re-read their files. This is how `map_spots.xml` of the Faction Editor map is re-read.
8. The pack becomes active; if it did not ship its `*_custom.ltx`, a warning goes to the log: `~ [level_pack] '<id>' does not ship ...` (see "[Files the game writes](#files-the-game-writes)"). Lua restarts (see below), and the main menu is rebuilt; the `all.spawn` smart terrain data of the new pack starts loading in the background. The log shows `* [slots] the content is applied, X sec`, then the event `addons_content_applied` arrives and `ui_main_menu.on_level_pack_applied(id, action, ok)` is called.

If the start smart terrain is not in `all.spawn` (a start list of another pack, a removed smart terrain), the actor appears where the spawn puts them, and the smart terrain name is reset so the next load does not look for it again:

```
! [ALife] the start smart terrain '<name>' is not in [all.spawn]: the actor starts at the position of the spawn
```

**Lua.** After a pack switch there is a new Lua state: modules load from scratch, a module-level `ini_file`, module caches (`utils.ini_cached`, smart terrain and level tables), and menu windows already see the new pack's files. Scripts do not need to subscribe to `addons_content_applied` to re-read their configs (the event is for plugins that survived the switch).

The `all.spawn` smart terrain data loads in the background, and a menu window can open before it is ready: then `get_spawn_smart_level_name(smart)` returns `""`. The revision of this data is given by an engine global function:

```lua
-- u32: 0 - the all.spawn smart terrain data is not loaded yet (game start, right
-- after a pack switch); another number - loaded. It changes on every new
-- data load and after a smart terrain type change (SetSmartType of the Faction Editor map)
get_spawn_smart_map_revision()
```

A window that builds labels from `all.spawn` remembers the revision and rebuilds the labels when it changes. `ui_mm_faction_select.script` does this:

```lua
function faction_ui:Update()
  CUIScriptWnd.Update(self)
  -- The window could open before the smart terrain data loaded (revision 0): the
  -- location labels then have no level name
  local rev = get_spawn_smart_map_revision()
  if rev ~= 0 and rev ~= self.smart_map_rev then
    self.smart_map_rev = rev   -- the revision the labels were built from
    -- rebuild only the labels; the list contents and the selection do not change
    self:RefreshMapLabels()
  end
  -- ...
end
```

In the same window, the fallback start point of the `vs_` mode (`pre_military_main`) is offered only if its smart terrain is in the `simulation_objects_props.ltx` of the active pack; no list of faction start locations — the localized error `ui_mm_fe_no_start_location_list`.

**What survives a switch** — only what lies outside Lua:

- ordinary (non-persistent) `data_bus` keys: a key with a level id or a smart terrain name of the previous pack stays until it is erased. When you publish such keys, erase those that are not in the new set (examples — `sim_smart.publish_unique_smarts`, `sim_smart.publish_mutant_rules`: it erases the keys `gw_eoc/mutants/<level id>` of levels that are not in the pack);
- files in appdata, for example `axr_options.ltx` (`[character_creation]`: the start smart terrain of the last new game);
- the base game's `*_custom.ltx`: a pack that did not ship them reads the base game's Faction Editor data with the smart terrains of the base levels. So a pack ships them itself, even empty (see "[Files the game writes](#files-the-game-writes)"); an omission is visible in the log as the line `~ [level_pack] '<id>' does not ship ...`.

**What a pack switch does not re-read** (see also "[Limitations](../troubleshooting/#what-is-not-picked-up-or-needs-a-restart)"):

- the `gamemtl.xr` materials, fonts, and textures that the menu holds;
- `init_game_globals` data that live objects hold (there are none in the main menu with no game);
- files that scripts read bypassing the file system layers: `axr_dynamic_spawn.script` (`io.open`) sees the base game's files, not the pack's. `game_relations_custom.ltx` is read through layers by both `game_relations.script` and the relations tab of the Faction Editor; the editor also writes it through layers — with a pack, into its writable layer (see "[Files the game writes](#files-the-game-writes)"). Comment lines of the file are not preserved on write.

## Console and Lua

| Command | What it does |
|---|---|
| `level_pack_list` | installed packs: `* [level_pack] (active) '<id>' <version>, save_compat N, built-in` |
| `level_pack_switch <id>` | switch the pack (in the main menu with no game) |
| `g_level_pack` | the pack of the next launch (`user.ltx`) |

Lua, the engine module `level_pack`:

```lua
-- { {id, version, save_compat, name, description, preview, builtin,
--    active}, ... }, the built-in one first
level_pack.list()
-- id of the active pack
level_pack.active()
-- a switch request; false - no such pack or a game is running.
-- action - a string for ui_main_menu.on_level_pack_applied(id, action, ok):
-- "new_game", "load:<save>", or ""
level_pack.switch(id, action)
-- true: the switch waits for a menu frame
level_pack.switch_pending()
-- true: the save can be loaded now; false - no (a pack switch is already
-- ordered or an error window)
level_pack.check_save(save)
```

The global function `get_spawn_smart_map_revision()` is the revision of the `all.spawn` smart terrain data (0 — not loaded yet), see "[Pack switch: what is re-read](#pack-switch-what-is-re-read)".
