---
title: "How to: spawn in the world without a location pack"
description: "Short answers for an addon that places its own squads, stashes and objects in the game world without rebuilding all.spawn. Squad and NPC sections are described with DLTX patches, and objects are created…"
sidebar:
  label: "Spawn in the world"
  order: 97
importedUpdated: 2026-11-15
---

Short answers for an addon that places its own squads, stashes and objects in the game world without rebuilding `all.spawn`. Squad and NPC sections are described with DLTX patches, and objects are created from Lua.

## What can be done without a pack, and what only in a pack?

| What | Without a pack |
|---|---|
| your own squad on an existing smart terrain | yes: a squad section + a patch of the starting layout or Lua |
| a stash, an item, an NPC at a level point | yes: `alife():create` from Lua |
| paths (`patrol`), smart terrains, base game restrictors by name | yes, read and use them |
| a new smart terrain without its own paths | yes: `alife():create` of your own smart terrain section from Lua, with jobs as `beh` points from a job provider, see "[A smart terrain from an addon](../runtime_smart/)" |
| a new patrol path | yes: a `[patrol@<level>@<name>]` section in ltx - on spawn load through the DLTX `![gw_patrol_files]` or from Lua `level.patrol_paths_load`, see "[Level layout](../../lua_api/#level-layout-addonslayout_)" |
| a new restrictor zone, a new level | no: this is `all.spawn` data, a pack is needed |

- Patrol paths from the spawn cannot be replaced or deleted, but you can add your own: with a file from `[gw_patrol_files]` (read on spawn load, before NPCs go online) or with a runtime path `level.patrol_paths_load(text)` (lives until the next game load). For how, see "[Level layout: how to](../level_layout/)". A smart terrain from an addon has no path-based jobs (`<smart>_guard_1_walk` and so on) - only point ones.
- Smart terrain names and graph vertices exist only in the base game world. A location pack has none of them: check that the smart terrain was found (examples below).

More: [When do I need a pack, and when is a regular addon enough?](../location_pack/#when-do-i-need-a-pack-and-when-is-a-regular-addon-enough)

## How do I describe my own squad?

A squad section from `online_offline_group` and its NPC sections from a base game NPC. Both go in a patch of the `system.ltx` tree.

```ini
; gamedata\configs\mod_system_my_squad.ltx - a patch of the system.ltx tree
; squad NPC: own section; profile, rank and faction come from a base game NPC
; (creatures\spawn_sections\spawn_sections_sim_default_stalker.ltx)
[my_squad_stalker]:sim_default_stalker_2

; The squad. The parent online_offline_group is required: it is the squad class.
; The _veteran suffix is a squad power bonus, as in base game squads
[my_squad_veteran]:online_offline_group
faction      = stalker
; random NPCs from the list; npc = a, b, c - the exact composition
npc_random   = my_squad_stalker
npc_in_squad = 3, 4              ; from 3 to 4 people
```

- You need your own NPC section so that when the addon is disabled, the NPCs themselves leave the world, not only the squad.
- Without `npc` and `npc_random` the squad is empty. An NPC with its own `custom_data` does not fit squads: the log has `INCORRECT npc_spawn_section USED`.
- Do not put `_leader` in the name: the base game marks leader squads with it. Squad power is `15 + 2 × NPCs` plus a bonus for the rank suffix (`configs\plugins\gw_eoc\squad_power.ltx`).

More: [DLTX: syntax](../../patches/#syntax).

## How do I place a squad in the world on a new game?

The starting squad layout is `configs\misc\simulations\<mode>.ltx`: the section is a smart terrain name, and a line is `squad = count, faction`. It is read only once, at the start of a new game. If the player opened the bases tab of the Faction Editor, its copy `default_custom.ltx` is read instead of `default.ltx`. So patch both files.

```ini
; gamedata\configs\misc\simulations\mod_default_my_squad.ltx
; and the same mod_default_custom_my_squad.ltx next to it
; a base game smart terrain where free stalkers already stand
![esc_smart_terrain_derevnya]
my_squad_veteran = 1, stalker    ; 1 squad, the stalker faction
```

- The squad is created only if its faction is playable in the Faction Editor. Otherwise the line is skipped.
- The faction from the line becomes the owner of the smart terrain. Place the squad where this faction already stands.
- The "against a faction" modes have their own files `vs_<faction>.ltx`. This way does not add a squad to a game already in progress; for that use Lua (the next question).

More: [File name and location of a patch](../../patches/#patch-file-name-and-location).

## How do I add a squad to a game in progress from Lua?

`sim_squad.create_squad(smart, nil, nil, <section>, nil, 1)` creates a squad on a smart terrain and gives it a target. A smart terrain by name is `SIMBOARD.smarts_by_names[<name>]`. A flag in the save does not let the squad be created a second time.

```lua
-- gamedata\scripts\my_squad_main.script (the addon's [lua] entry)
local done = false              -- the squad was already created in this session

local function on_first_update()
  if done then
    return
  end
  local smart = SIMBOARD.smarts_by_names["esc_smart_terrain_derevnya"]
  if not smart then
    return                      -- a pack without this smart terrain is active
  end
  -- nil: not enough free ids; we will try on the next load
  if sim_squad.create_squad(smart, nil, nil, "my_squad_veteran", nil, 1) then
    done = true
  end
end

function on_game_start()
  RegisterScriptCallback("actor_on_first_update", on_first_update)
  RegisterScriptCallback("save_state", function(m_data)
    m_data.my_squad = { done = done }
  end)
  RegisterScriptCallback("load_state", function(m_data)
    done = m_data.my_squad and m_data.my_squad.done or false
  end)
end
```

- `actor_on_first_update` arrives on every load and level transition: without the flag the squad would multiply.
- If the squad died, the flag stays and the squad does not return. For an "eternal" squad, store its id and check it, as in the stash question.
- Where the squad goes next is decided by the simulation. It does not stand still.

More: [How do I save addon data in the save?](../lua_events/#how-do-i-save-an-addons-data-in-the-save)

## How do I make a stash?

Your own box section from `inventory_box`. The box is created at a point, items are created with its id as the parent, and the marker is `level.map_add_object_spot_ser`.

```ini
; gamedata\configs\mod_system_my_stash.ltx
; own box: the model and class come from the base game box (misc\devices.ltx)
[my_stash_box]:inventory_box
```

```lua
-- gamedata\scripts\my_stash_main.script
local box_id = nil               -- the box id, stored in the save

local function box_exists()
  local se = box_id and alife():object(box_id)
  -- the id might have gone to another object while the addon was disabled
  return se ~= nil and se:section_name() == "my_stash_box"
end

local function create_stash()
  local smart = SIMBOARD.smarts_by_names["esc_smart_terrain_lost_home"]
  if not smart then
    return
  end
  local box = alife():create("my_stash_box", smart.position,
    smart.m_level_vertex_id, smart.m_game_vertex_id)
  local lv, gv = box.m_level_vertex_id, box.m_game_vertex_id
  -- the last argument is the parent id: the item is put in the box
  alife():create("medkit", box.position, lv, gv, box.id)
  create_ammo("ammo_9x18_fmj", box.position, lv, gv, box.id, 30)
  -- a map marker: the hint is a translation string, not text
  level.map_add_object_spot_ser(box.id, "treasure",
    GetString("st_my_stash_hint"))
  box_id = box.id
end

function on_game_start()
  RegisterScriptCallback("actor_on_first_update", function()
    if not box_exists() then
      create_stash()
    end
  end)
  RegisterScriptCallback("save_state", function(m_data)
    m_data.my_stash = { box_id = box_id }
  end)
  RegisterScriptCallback("load_state", function(m_data)
    box_id = m_data.my_stash and m_data.my_stash.box_id
  end)
end
```

```xml
<?xml version="1.0" encoding="utf-8"?>
<!-- gamedata\configs\text\rus\st_my_stash.xml; the same ids go in text\eng\ -->
<string_table>
	<string id="st_my_stash_hint"><text>Тайник у старого дома</text></string>
</string_table>
```

- The box is not destroyed, so the `box_exists` check will return the stash only after the addon is disabled: an emptied box stays.
- The smart terrain center is a rough point. For an exact place, use coordinates (the next question).

More: [Objects of a disabled addon](../../saves/#objects-of-a-disabled-addon).

## How do I place an object or NPC at an exact point?

Stand at the place and record the position, the level vertex and the graph vertex: a function in your own module, called from the console with `run_string my_stash_main.dump_pos()` (non-MASTER_GOLD builds, the log with `-logs`).

```lua
-- in gamedata\scripts\my_stash_main.script: the point where the actor stands
function dump_pos()
  local p = db.actor:position()
  utils.debug("[addon:my_stash] %s, %s, %s lv=%s gv=%s", p.x, p.y, p.z,
    db.actor:level_vertex_id(), db.actor:game_vertex_id())
end

-- create at the recorded point (the numbers are an example, take them from the log)
local function create_at_point()
  local pos = vector():set(-205.3, -19.8, -152.1)
  alife():create("my_stash_box", pos, 41537, 85)
end
```

- The vertices are valid only for this level of this world build. In a location pack the same numbers point elsewhere: create the object only if the base game world is active and a smart terrain near the point was found.
- NPCs in the simulation live in squads. Make a lone NPC a squad of one (`npc = my_squad_stalker`) and create it as a squad.

More: [Location packs](../../location_packs/#what-a-location-pack-is).

## What happens to objects if the player disables the addon?

On a save load, objects of the addon's sections are skipped, and the game does not crash. Everything inside them disappears with them (the stash items), and the map markers of these objects are removed. Objects with **base game** sections stay in the world. So give your own sections to boxes, squads and NPCs.

- The addon's data (`m_data.my_stash`) stays in the save. When the addon is enabled, it reads them: check by section that the object with this id is still yours.
- Clean up `[id] = ...` tables on the `on_save_objects_skipped` event.

More: [Objects of a disabled addon](../../saves/#objects-of-a-disabled-addon), [The addon's own data by object ids](../../saves/#your-addons-own-data-by-object-id).

## Will my squad respawn?

By itself, no. Smart terrain respawn (`respawn_params` in smart terrain logic) is removed in GW. Faction squads are created by the faction economy, and their section is always `<faction>_sim_squad_<rank>`. The rank is chosen by weights from `misc\faction_squad_spawn_logic\<rank mode>\<faction>.ltx`. For your NPCs to appear in respawns, append them to the composition of base game squads:

```ini
; gamedata\configs\misc\squad_descr\mod_stalker_default_squads_my_squad.ltx
![stalker_sim_squad_advanced]
>npc_random = my_squad_stalker   ; append to the list: the base game NPCs stay
```

- The player can override squad sizes in the Faction Editor (`misc\squad_descr\custom\<faction>.ltx`). The `npc_random` composition is taken from the config.

More: [What can DLTX do?](../configs_strings/#what-can-dltx-do)

## Can I add a player start point?

In all modes except the regular one (`vs_<faction>`, `empty`), it is `configs\plugins\new_game_start_locations\<mode>.ltx`, lines `smart terrain = level` in a faction section. In the regular mode (`default`) the list is built by itself: bases and camps where the faction stands in `default(_custom).ltx`.

```ini
; gamedata\configs\plugins\new_game_start_locations\mod_vs_army_my_start.ltx
![stalker]
esc_smart_terrain_derevnya = l01_escape
```

- A line `squad = 1, stalker` on a base in a `default.ltx` patch (the question above) adds this base to the start points of stalkers in the regular mode.

More: [DLTX: syntax](../../patches/#syntax).

## Why did the squad not appear?

| Symptom | Cause |
|---|---|
| the `default.ltx` patch did not work | the game is not new; or the player opened the bases editor, and `default_custom.ltx` is read without your patch |
| the squad line is skipped | the faction is not playable in the Faction Editor |
| the log has `skip missing squad section` (with `-logs`) | a typo in the squad section name |
| Lua created nothing | a smart terrain with this name was not found: a typo, or a location pack is active |
| the squad was created but left | it is controlled by the simulation, and the squad's place is not fixed |

More: [Where to look](../../troubleshooting/#where-to-look).