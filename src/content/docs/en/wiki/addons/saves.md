---
title: "Addons: saves and launching straight into a level"
description: "What an addon leaves in a save, what happens when you load a save without the addon, how to clean your own data by object id, and how to launch the game straight into a level (-load)."
sidebar:
  label: "Saves and launching straight into a level"
  order: 16
importedUpdated: 2026-11-20
---

## What an addon leaves in a save

| What | Where in the save | Without the addon |
|---|---|---|
| objects of the addon's sections (items, NPCs, squads from its DLTX or ltx) | ALife objects | skipped on load, see below |
| data of Lua modules (`save_state` / `load_state`) | the shared script table | stay as keys in the table; nobody reads them |
| plugin data (`save_write`, up to 64 MiB per addon) | the plugin block — its own chunk in the save's ALife stream, by addon id | the block is not lost: the engine keeps it as is and writes it into every following save, and when the addon is enabled again it finds its data. See "[Data in the save](../../plugins/api/save/)" |
| location pack | keys `gw/game/level_pack*` | the save does not load, see "[Location packs](../location_packs/#the-pack-and-saves)" |
| `save_bound` slot providers | keys `gw/slots/<slot>` | the save does not load, see "[Slots and saves](../slots/#slots-and-saves)" |
| new game mode or challenge of the addon | keys `gw/game/game_mode_addon`, `gw/game/challenge_addon` (and `*_title*`, `game_mode_info`, `challenge_id`) | the save does not load until the addon is installed and running: a "Delete" / "Cancel" window appears; on the old engine, the game exits to the menu on the first update, see "[New game modes](../lua_api/#the-save-and-blocking-a-load-without-the-addon)" |

Save time and timers in your own data with `utils.CTime_to_table` / `utils.CTime_from_table`, not with a `CTime` object directly.

Data saved through `addons.state(id, opts)` lives in the block `m_data.gw_addon_state[<id>]` with a format number. The base game writes the block of a disabled addon back into every following save as is, so when the addon is enabled again it finds its data ("[Saving addon data in the save](../lua_api/#addon-data-in-the-save)"). Faction relation changes made through `addons.relations` are also saved (`m_data.gw_relations`); the engine does not save a direct `relation_registry.set_community_relation` ("[Faction relations](../lua_api/#faction-relations)").

`marshal` writes the script data. If it cannot write a value (userdata without a working `__persist`, a C function, a coroutine, a function with such an upvalue, such a table key), the save is still written: the value is removed from `m_data` — the whole module key, and in the object state tables (`se_object`, `game_object`, `actor_contacts`) the state key of that single object. The log shows `ERROR! [save] save <save>: m_data[<key>] cannot be saved (<reason> at m_data[<key>]...), it is dropped from the save`. The same rule applies to data carried over by `addon_reload`.

## Objects of a disabled addon

If, when a save loads, an object's section no longer exists (the addon that added it is disabled or removed) or its class is unknown, the engine does not crash. It skips the object:

```
* Loading objects...
~ [save] object 5123 'my_addon_item5123' of unknown section 'my_addon_item' skipped
~ [save] object 5200 'bread5200' of section 'bread' skipped: it is inside the skipped object 5180
~ [save] object 5301 '...' of section '...' skipped: its parent 5123 is not loaded
~ [save] 3 of 41250 saved objects skipped: 1 of unknown sections or classes, 2 inside them
* 41247 objects are successfully loaded
```

- Everything that was inside the object (inventory, box contents) is skipped with it.
- The game loads; the addon's items are neither in the inventory nor in the world. A save made after that loads with the addon too — the items do not come back.
- An object with a **base game** section that the addon changed with a patch is not skipped: it loads with the base game section. The engine resets save references to things that no longer exist when the item goes online: an ammo type outside `ammo_class` — the first one is taken; a scope outside `scopes` — removed; an underbarrel grenade type outside `grenade_class` — the first one; a fire mode outside `fire_modes` — the last one; an upgrade that is not in the upgrade tree — removed from the item and its ALife object. Each case writes a line `~ [save] <name> [<section>] (id N): ... - dropped`, for example `~ [save] wpn_ak74_5123 [wpn_ak74] (id 5123): its ammo type 3 is not in ammo_class of now (2 types) - dropped, the first one is loaded`.
- The engine removes references to skipped objects itself: squad members, smart terrain binding (and the smart terrain's records of NPCs heading to it), personal relations in both directions, saved state of plugin binders, PDA marks of the skipped ids (`~ [save] N map location(s) of the skipped objects removed`). This happens before the Lua event `on_save_objects_skipped` and the plugin event `alife_objects_skipped`, so handlers see an already clean state, and a new object with the same id inherits nothing.

For a sample, see `GlobalWar\addons\tests\test_save_skip` (the scenario is in `tests\README.md`).

## Your addon's own data by object id

The ids of skipped objects are freed, and a new object can get the same id. If your addon stores data by object id (a table `[id] = ...` in `save_state`), you must delete it. Otherwise it "sticks" to someone else's object.

For this, after `load_state` and before the loaded objects are registered, the base game sends the event `on_save_objects_skipped` (only if something was skipped). Base game modules with such tables are already subscribed to it.

```lua
-- Addon data by object id: saved into the save, cleaned
-- after objects are skipped
local marks = {}  -- [object id] = data

local function on_save_objects_skipped(skipped)
  -- skipped = { [id] = section } - objects the engine skipped
  -- on load.
  -- Do not modify the table: other subscribers receive it too.
  for id in pairs(skipped) do
    marks[id] = nil
  end
end

function on_game_start()
  RegisterScriptCallback("on_save_objects_skipped", on_save_objects_skipped)
  RegisterScriptCallback("save_state", function(m_data)
    m_data.my_addon_marks = marks
  end)
  RegisterScriptCallback("load_state", function(m_data)
    marks = m_data.my_addon_marks or {}
  end)
end
```

The same list is available at any moment after loading as `alife_save.skipped_objects()` (`{ [id] = section }` of the last load). For a table keyed by ids there is `utils.table_drop_keys(t, skipped)`.

Plugins get the same list through the engine event `alife_objects_skipped` (save name, array of ids, array of their sections). It fires right after the Lua event `on_save_objects_skipped`, before `alife_on_load`, and only if objects were skipped. A plugin uses it to reset its data for those ids — see "[Event list](../../plugins/api/events_list/)".

## Packs and slot providers in the save

- **A location pack** is written into every save. A save of another installed pack loads with a pack switch; a save of a pack that is not installed, or with a different `save_compat`, does not load — "[Pack and saves](../location_packs/#the-pack-and-saves)". `save_compat` in the save must be a whole number ≥ 1, otherwise the save is considered incompatible (`! Cannot load saved game <save>: its save_compat of the location pack '<id>' is not a whole number >= 1`).
- **The pack spawn.** For an active (non-built-in) pack, the engine compares the spawn GUID in the save with the GUID of the pack's `.spawn` (`all.spawn`). If the GUID differs but `save_compat` is the same, the save loads: the engine treats an identical `save_compat` as the author's word that saves survive a spawn rebuild. Once per load attempt a warning is written: `~ [level_pack] saved game <save> was made on another <spawn>.spawn of the location pack '<id>' (the GUID of the spawn differs) with the same save_compat N: loading it. ...` (followed by the base game line `! [ALife] Save spawn GUID does not match ...`). The load is cancelled if there is nothing to compare with: the save with the pack key has no `save_compat` (made before it appeared) or has no pack key at all (made before packs appeared) — `! Cannot load saved game <save>: it was made on another <spawn>.spawn than the one of the location pack '<id>' (the GUID of the spawn differs ...)`. The built-in pack follows the base game rule: a log line, and the load proceeds. For a pack author: if you rebuilt `all.spawn` in a way that breaks old saves, raise `save_compat`.
- **`save_bound` slots** (`world.weather` and addons' own slots with this flag) record the provider: another installed provider is enabled before loading, and if the provider is not installed, the load is cancelled — "[Slots and saves](../slots/#slots-and-saves)". The engine writes the pack and slot keys when saving.
- Other slots and ordinary addons are not checked in the save: the save loads with any set, missing objects are skipped, and save references to missing ammo, scopes, and upgrades are reset (see above).
- With `-addon_strict`, unresolved merge conflicts are checked against the set the save will be loaded with: if the pack or provider must be switched, after the switch (see "[Strict mode](../files/#unresolved-conflicts-and-strict-mode)").

## Launching straight into a level

You can launch the game straight into a level, bypassing the main menu:

```
xrEngine.exe -load "my save"
xrEngine.exe -start server(my_save/single/alife/load) client(localhost)
xrEngine.exe -start server(all/single/alife/new) client(localhost)
```

- `-load <save>` is the short form of the second line; the name is in quotes or runs until the next ` -` key. If `-start` is also on the command line, `-load` is ignored: `! -load <save>: -start is on the command line too, -load is ignored`.

Addon content is mounted **before the level** (the log shows `- [level_pack] a level load waits from the command line: the content of the start is applied before it`) — the same as on a normal launch and when you change the set in the menu:

- new game — by the launch choice: `-level_pack`, `-slot`, `g_level_pack`, `[slots]`;
- loading a save — the save's pack and the providers of its `save_bound` slots replace the launch choice, as when loading from the menu.

If the save cannot be loaded (the pack or provider is not installed, a different `save_compat`, the content did not mount), the level is not created: `! [level_pack] the start of the command line (...) is refused: the main menu shows the reason`. The main menu opens with a window showing the reason.

What this means for Lua:

- Lua restarts without building the main menu: `on_load` and `on_slot_active` run in a state **with no menu windows**. If your code needs windows, check that they exist;
- `ui_main_menu.on_level_pack_applied` is not called; `gw_slots.on_slots_applied` is called;
- when the level is created, Lua restarts once more: `on_load` and `on_slot_active` are called again, as on a normal start of a session.
