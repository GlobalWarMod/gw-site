---
title: "Player starting spawn"
description: "The Lua functions set_start_position_from_smart, set_start_position, set_start_game_vertex_id, set_start_game_level_id: start a new game at the point you need."
sidebar:
  order: 32
importedUpdated: 2026-11-09
---

## What it is

The GW engine exports Lua functions that override the start point of a new game. You can specify a smart terrain (the game then loads the right location right away) or set the coordinates and graph vertices by hand.

This is the start of a **new game**, not a teleport of a living actor. You can start from any position and right on the target location, without an extra load of the default starting level.

## Lua API

```lua
set_start_position_from_smart("pre_basa1")
set_start_position(vector():set(123.0, 4.5, 678.0))
set_start_game_vertex_id(181)
set_start_game_level_id(310937)
```

All four functions are global (`xray-16/src/xrGame/alife_simulator_script.cpp`). Only one set of start values is stored: if you write them again before the game starts, the last ones are used.

| Function | What it does |
|---|---|
| `set_start_position_from_smart(name)` | Remembers the smart terrain name (up to 63 characters). When loading the spawn data, the engine looks for a smart with this `name_replace()` and takes its position (`o_Position`), `game_vertex_id` (`m_tGraphID`), and `level_vertex_id` (`m_tNodeID`). |
| `set_start_position(vector)` | The world start position. |
| `set_start_game_vertex_id(id)` | The start `game_vertex_id`. |
| `set_start_game_level_id(id)` | The start `level_vertex_id` (despite the function name). Required for manual mode. |

## Start through a smart terrain

The main and most convenient way: it fills in the position and both IDs by itself.

1. Lua calls `set_start_position_from_smart("имя_smart")`.
2. When the spawn registry loads (`CALifeSpawnRegistry::load_spawn_position_from_smart`), the engine finds the smart with the same `name_replace()` and fills in the start values. After that, the name is reset.
3. When the actor is created (`CALifeGraphRegistry::update`), the start values are put into its server entity.
4. `setup_current_level()` takes the actor's new `game_vertex_id` and loads the level that the smart belongs to. After that, `game_vertex_id` and `level_vertex_id` are reset to `-1`.

The name must be the name of a smart terrain from the spawn/simulation data, not a location name or a config section. The position is taken from the smart terrain's `o_Position`, not from an arbitrary point inside the base.

If there is no smart with this name in `all.spawn` (a different location set, a removed smart), a line is written to the log, and the actor starts where the spawn puts it:

```
! [ALife] the start smart terrain '<имя>' is not in [<spawn>.spawn]: the actor starts at the position of the spawn
```

## Manual start by coordinates

For debugging and custom modes. You need all three values:

```lua
set_start_position(vector():set(266.99, 0.00, -131.07))
set_start_game_vertex_id(181)
set_start_game_level_id(310937)
```

The override is applied only if both `game_vertex_id` and `level_vertex_id` are set (neither is `-1`). If only `game_vertex_id` and the position are set, the actor stays at the default start point.

## Example in the project

The new game menu, `GlobalWar\gamedata\scripts\ui_mm_faction_select.script`:

1. Writes the chosen parameters to `axr_main.config`.
2. `read_start_location_coords()` takes `new_game_map` from the `character_creation` section and saves it as `start_smart`.
3. Calls `set_start_position_from_smart(start_smart)`.
4. Starts the game through `self.owner:StartGame()`.

Then `se_actor:on_register()` calls `SIMBOARD:fill_start_position()`, and `sim_board.script` sends the Lua callback `fill_start_position` (handled by `sim_brain.script`). This is accompanying squad placement logic: the engine does the start position override.

## Notes

- Changing the content (the set of addons/slots) resets the start values: the start choice belongs to the game graph of the previous set, and the menu of the new set sets it again.
- If there are no calls, a new game starts at the default point.
- If the needed functions are missing in Lua, `_g.script` writes a warning: the wrong engine build is running (a foreign engine is in `bin`).

## Troubleshooting

**A new game starts at the old place.** Lua did not call `set_start_position_from_smart(...)`, or in manual mode `set_start_game_level_id(...)` was not called. Or the smart name didn't match `name_replace()` (look in the log for the line `the start smart terrain ... is not in`).

**The location didn't switch.** The correct `game_vertex_id` and `level_vertex_id` are not set: without both, the override is not applied.

**The coordinates are set, but the player appears in the wrong place.** Check that the `vector` is correct and that `game_vertex_id` and `level_vertex_id` belong to the same location.
