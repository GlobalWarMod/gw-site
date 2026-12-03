---
title: "How to: NPCs and dialogs"
description: "Short answers for addons with characters and conversations. Base game files are not copied: your own XML files are appended to the system.ltx lists with a DLTX patch, and base game XML is edited with XMLOverride patches.…"
sidebar:
  label: "NPCs and dialogs"
  order: 103
importedUpdated: 2026-11-15
---

Short answers for addons with characters and conversations. Base game files are not copied: your own XML files are appended to the `system.ltx` lists with a DLTX patch, and base game XML is edited with XMLOverride patches. Names, lines and hints are string ids in `text\rus\` and `text\eng\`, see "[How do I add my own translation strings?](../configs_strings/#how-do-i-add-my-own-translation-strings)".

## How do I make my own unique NPC?

You need a profile (`<character>`), a character description (`<specific_character>`) and a `system.ltx` patch. The patch appends both files to the `[profiles]` lists and declares the section that is used to create the NPC in the world. The lists are reread on every content build, so new ids work.

```xml
<?xml version="1.0" encoding="utf-8"?>
<!-- gamedata\configs\gameplay\my_npc_profile.xml -->
<!-- profile id: the NPC section's character_profile refers to it -->
<xml>
  <character id="my_npc">
    <class>my_npc</class>
    <specific_character>my_npc</specific_character>
  </character>
</xml>
```

```xml
<?xml version="1.0" encoding="utf-8"?>
<!-- gamedata\configs\gameplay\my_npc_character.xml -->
<xml>
  <!-- no_random: the character will not go to a random NPC -->
  <specific_character id="my_npc" no_random="1">
    <!-- name and biography - string ids, not text -->
    <name>st_my_npc_name</name>
    <bio>st_my_npc_bio</bio>
    <!-- portrait, model and voice - from the base game -->
    <icon>ui_inGame2_nimble</icon>
    <visual>actors\stalker_neutral\stalker_nimble</visual>
    <snd_config>characters_voice\human_01\stalker\</snd_config>
    <map_icon x="1" y="0"/>
    <class>my_npc</class>
    <community>stalker</community>
    <terrain_sect>stalker_terrain</terrain_sect>
    <rank>9000</rank>
    <reputation>0</reputation>
    <money min="2000" max="2000" infinitive="0"/>
    <supplies>
      [spawn] \n
      wpn_knife \n
    </supplies>
    <!-- the player's dialogs with him; actor_break_dialog - "See you" -->
    <actor_dialog>my_npc_dialog</actor_dialog>
    <actor_dialog>actor_break_dialog</actor_dialog>
  </specific_character>
</xml>
```

```ini
; gamedata\configs\mod_system_my_npc.ltx
![profiles]
>files                     = my_npc_profile
>specific_characters_files = my_npc_character
![dialogs]
>files = my_npc_dialogs                     ; gameplay\my_npc_dialogs.xml
![info_portions]
>files = my_npc_info                        ; gameplay\my_npc_info.xml

; NPC section: it is used to create him in the world
[my_npc]:stalker
character_profile = my_npc                  ; the profile's <character> id
spec_rank         = veteran
community         = stalker
story_id          = my_npc                  ; scripts find the NPC by it
```

```xml
<?xml version="1.0" encoding="utf-8"?>
<!-- gamedata\configs\text\rus\st_my_npc.xml (UTF-8) -->
<string_table>
  <string id="st_my_npc_name"><text>Тень</text></string>
  <string id="st_my_npc_bio"><text>Торговец-одиночка.</text></string>
</string_table>
```

- Start all ids (`my_npc`, strings, dialogs) with the addon id: base game profiles and characters share one namespace.

More: [How to add your own NPC](../items_npc/#how-do-i-add-my-own-npc-profile-character-dialog). A working sample is `GlobalWar\addons\tests\test_globals_data`.

## How do I place an NPC in the world?

Create it once from its section: `alife():create(section, position, level vertex, game vertex)`. The `story_id` check does not let a second one be created on the next load.

```lua
-- gamedata\scripts\my_npc_main.script
local function spawn_once()
  -- the NPC is already created (the section's story_id is registered) - exit
  if get_story_object_id("my_npc") then return end
  -- point: a smart terrain on the Cordon (the newbie village; GW smart names are
  -- sections of configs\misc\simulation_objects_props.ltx)
  local smart = SIMBOARD.smarts_by_names["esc_smart_terrain_derevnya"]
  if not smart then return end
  alife():create("my_npc", smart.position,
    smart.m_level_vertex_id, smart.m_game_vertex_id)
end

function on_game_start()
  RegisterScriptCallback("actor_on_first_update", spawn_once)
end
```

- The NPC is stored in the save. If the player disables the addon, the NPC disappears on load and the game does not crash ([Saves](../../saves/#objects-of-a-disabled-addon)).

More: an exact level point, squads, spawning on a new game - "[How do I place an object or NPC at an exact point?](../world_spawn/#how-do-i-place-an-object-or-npc-at-an-exact-point)".

## How do I make my own dialog?

A dialog is an XML file from the `[dialogs]` list (see the patch above). Lines are string ids. Conditions (`<precondition>`) and actions (`<action>`) are Lua functions `module.function`. Info portions (`has_info`, `dont_has_info`, `give_info`) need no code.

```xml
<?xml version="1.0" encoding="utf-8"?>
<!-- gamedata\configs\gameplay\my_npc_dialogs.xml -->
<game_dialogs>
  <dialog id="my_npc_dialog">
    <!-- visible while the player has no such info portion and the function returns true -->
    <dont_has_info>my_npc_paid</dont_has_info>
    <precondition>my_npc_dialogs.has_money</precondition>
    <phrase_list>
      <phrase id="0">
        <text>st_my_npc_dlg_0</text>     <!-- the player's line -->
        <next>1</next>
      </phrase>
      <phrase id="1">
        <text>st_my_npc_dlg_1</text>     <!-- the NPC's answer -->
        <action>my_npc_dialogs.pay</action>
        <give_info>my_npc_paid</give_info>
      </phrase>
    </phrase_list>
  </dialog>
</game_dialogs>
```

```xml
<?xml version="1.0" encoding="utf-8"?>
<!-- gamedata\configs\gameplay\my_npc_info.xml: the addon's info portions -->
<game_information_portions>
  <info_portion id="my_npc_paid"/>
</game_information_portions>
```

```lua
-- gamedata\scripts\my_npc_dialogs.script
-- condition: the speakers (a, b), the dialog id; return true / false
function has_money(a, b)
  return db.actor:money() >= 1000
end

-- phrase action: the NPC is whichever of the two has a non-zero id
function pay(a, b)
  local npc = dialogs.who_is_npc(a, b)
  db.actor:transfer_money(1000, npc)
end
```

- Info portions are saved in the save automatically. It is convenient to do "once per game" with them, without your own saving.
- To give a quest from a dialog, call `task_manager.get_task_manager():give_task("my_npc_task")` in `<action>`. For the quest section, see "[How do I make a quest](../lua_gameplay/#how-do-i-make-a-quest)".

More: for samples of base game conditions and actions, see `scripts\dialogs.script`. For dialogs, see `configs\gameplay\dialogs*.xml`.

## How do I add a dialog to a base game NPC without copying his file?

Use an XMLOverride patch of the character file: find `<specific_character>` by `id` and append `<actor_dialog>` with `override="add"`. The dialog itself goes in your own XML from the `[dialogs]` list.

```xml
<?xml version="1.0" encoding="utf-8"?>
<!-- gamedata\configs\gameplay\mod_character_desc_escape_my_npc.xml -->
<!-- patch of character_desc_escape.xml: the root and tag path are the same as in the target -->
<xml>
  <!-- without override - only a node lookup by id (Sidorovich) -->
  <specific_character id="esc_2_12_stalker_trader">
    <actor_dialog override="add">my_npc_sidor_dialog</actor_dialog>
  </specific_character>
</xml>
```

- `actor_dialog` has no `id` / `name`, so `add` appends a node instead of replacing an existing one.
- The character id is the `character_profile` of his section in `configs\creatures\spawn_sections\`. For the file, search for `<specific_character id="...">` in `configs\gameplay\`.
- The patch applies only to a file that the game opens itself. You cannot append dialogs from `#include "gameplay\character_dialogs.xml"` (regular `sim_default_*` NPCs) this way. For them, see the next question.

More: [XMLOverride: XML patches](../../patches/#xmloverride-xml-patches).

## How do I give a dialog to all NPCs or to NPCs by condition?

Append the dialog to the `global_dialogs` info portion. The game gives it to the player on the first update, and dialogs of the player's info portions are available with any speaker. The dialog's `<precondition>` decides who sees it.

```xml
<?xml version="1.0" encoding="utf-8"?>
<!-- gamedata\configs\gameplay\mod_info_portions_my_npc.xml -->
<game_information_portions>
  <info_portion id="global_dialogs">
    <dialog override="add">my_npc_rumor_dialog</dialog>
  </info_portion>
</game_information_portions>
```

- The "traders only" condition: `return character_community(dialogs.who_is_npc(a, b)) == "trader"`. For one base game NPC: `dialogs.who_is_npc(a, b):profile_name() == "esc_2_12_stalker_trader"`.
- It works in old saves too: the player already has the info portion, and its dialog list is read on every conversation.

More: [XMLOverride: XML patches](../../patches/#xmloverride-xml-patches).

## How do I make an NPC a trader?

The trade file is the `trade` key in the NPC's `[logic]`. The `custom_data` key of the NPC's section gives your NPC his logic. The assortment is a section from `buy_supplies`.

```ini
; gamedata\configs\scripts\my_npc\my_npc_logic.ltx
; in the [my_npc] section: custom_data = scripts\my_npc\my_npc_logic.ltx
[logic]
trade      = misc\trade\trade_my_npc.ltx   ; path from configs\
level_spot = trader                        ; trader icon on the map
```

```ini
; gamedata\configs\misc\trade\trade_my_npc.ltx
#include "profiles\profiles.ltx"
#include "supplies_addons.ltx"
[trader]
buy_condition  = buy_condition_generic      ; what he buys and at what price
sell_condition = sell_condition_generic
buy_supplies   = supplies_my_npc

; supplies_addons_* roles: goods from other addons will go to him too
[supplies_my_npc]:supplies_addons_all,supplies_addons_food
bread      = 9, 0.5                         ; item = count, chance
vodka      = 5, 1
```

- The NPC section name must not contain `_trader`, `_mechanic`, `_medic`, `_medik`, `_barmen`, `_unik`, `_leader`: `xr_logic` does not set logic from `custom_data` for such names.
- The `trade_config = <file>` key in the NPC section (system.ltx) overrides the logic's `trade` key. With it the NPC trades his own goods in any logic, including any smart terrain job (regular jobs have no `trade` key).
- Without the `trade_config` and `trade` keys, the file is chosen by role: substrings of the NPC name (`trader`, `medic`, `barmen`, `mechanic`), `level_spot`, the faction file `trade_<faction>.ltx`, otherwise `trade_generic.ltx` (`trade_manager.resolve_trade_ini`).
- To give an item to all traders of a role at once, see "[How do I add an item to a trader?](../items_npc/#how-do-i-add-an-item-to-a-trader)".

More: base game traders are in `configs\misc\trade\trade_*.ltx`, their logic is in `configs\scripts\<level>\*.ltx`.

## How do I put my own trader on smart terrains, outside faction wars?

Like the barman of "100 Rads": a single-NPC squad of the `trader` faction on a smart terrain, and the logic is the job of this smart terrain. No base game edits are needed.

```ini
; gamedata\configs\mod_system_my_addon.ltx
; the names contain no trader, mechanic, tech, medic, medik, barmen, unik, explorer, leader:
; the base game and the plugin treat a squad with such names as a service squad (the smart's trader) or give it no job logic
[my_addon_vendor]:stalker
character_profile = my_addon_vendor
community         = trader              ; neutral to everyone
; trade file in any smart job (without the key - the goods of the trader faction's trader)
trade_config      = misc\trade\trade_my_addon.ltx

[my_addon_vendor_squad]:online_offline_group
faction        = trader                 ; outside the simulation: does not fight, does not own a smart, is not removed by cleanup
npc            = my_addon_vendor
always_arrived = true
```

```lua
-- gamedata\scripts\my_addon_vendor.script
local TYPE_VENDOR = 120   -- own job type (from gulag_general.FIRST_ADDON_JOB_TYPE_ID = 100), once and forever
local SMART = "bar_bar"
local vendor_id           -- squad id; stored in the save

-- the trader's job on his smart: a point (the vertex of the smart's center), invulnerability. Trading is given by the NPC section's trade_config
local function provider(smart, gname, add)
  if gname ~= SMART then return end
  local name = gname .. "_my_addon_vendor"
  add({section = "logic@" .. name, job_type_id = TYPE_VENDOR}, table.concat({
    "[logic@" .. name .. "]",
    "active = beh@" .. name,
    "[beh@" .. name .. "]",
    "behavior_state = beh_move",
    "target = waypoint",
    "meet = meet@generic_lager",             -- exists in the logic of every smart
    "invulnerable = {=actor_enemy} false, true",
    "pt1 = " .. smart.m_level_vertex_id .. ",60000,wait_na",   -- "vertex,delay ms,animation"
    "path_end = loop"
  }, "\n"))
end

local function spawn_once()
  local se = vendor_id and alife_object(vendor_id)
  if se and se:section_name() == "my_addon_vendor_squad" then return end   -- alive: do not duplicate
  local smart = SIMBOARD.smarts_by_names[SMART]
  local squad = smart and sim_squad.create_squad(smart, nil, nil, "my_addon_vendor_squad", nil, 1)
  vendor_id = squad and squad.id
end

function on_game_start()
  sim_tables.ignore["my_addon_vendor_squad"] = true   -- nobody fights it, the simulation does not move it
  -- only the trader NPC takes the job; the priority is above the game's jobs (the smart's trader is 200)
  gulag_general.register_job_type(TYPE_VENDOR, {prior = 250, owner = "my_addon",
    precondition = function(se_obj) return se_obj:section_name() == "my_addon_vendor" end})
  gulag_general.register_job_provider("my_addon_vendor", provider)
  RegisterScriptCallback("actor_on_first_update", spawn_once)
  RegisterScriptCallback("save_state", function(m) m.my_addon_vendor = vendor_id end)
  RegisterScriptCallback("load_state", function(m) vendor_id = m.my_addon_vendor end)
end
```

- The `custom_data` logic of an NPC does not work on a smart terrain: the smart gives him the logic of his job. So the behavior goes in the job text, and trading is the `trade_config` key of the NPC section.
- A trader who lives on the smart like a regular stalker (walks, sits by the campfire, stands guard) uses the same scheme with the priority of his job below the game's jobs: `prior = 1` (the game's jobs start at 3). He takes his point only when the other jobs are busy. The game's jobs have no `invulnerable` key. Invulnerability in any job is given by cancelling the hit: `RegisterScriptCallback("npc_on_before_hit", function(npc, power, dir, who, bone, hit_type, impulse, flags) if npc:section() == "my_addon_vendor" and not xr_conditions.actor_enemy(db.actor, npc) then flags.ret_value = false end end)`.
- A random name by faction, like regular NPCs: `<name>GENERATE_NAME_stalker</name>` in `specific_character` (the engine picks a first and last name on spawn; each faction has its own pool - `default_name_alias` of the Faction Editor config).
- A map marker: `level_spot = trader` in `[logic@...]` (the game places the icon itself, online only) or your own marker type - "[How do I put a marker on the PDA map?](../pda/#how-do-i-put-a-marker-on-the-pda-map)".
- An emission and a psi-storm do not kill a squad with a story id. The `story_objects` registry is not written to the save, so register after every load: `story_objects.get_story_objects_registry():register(vendor_id, "my_addon_vendor")`.
- A base game trader buys `buy_supplies` once. Do regular restocking yourself: `npc:buy_supplies(ini, section)` once per N game hours while the NPC is online and not talking (`npc:is_talking()`).

More: a working example with several smart terrains from a config, death and restocking is `gwd_base_building_vendor.script` of the "Base Building" addon. For smart terrain jobs, see "[Jobs: register_job_type and register_job_provider](../../lua_api/#jobs-register_job_type-and-register_job_provider)".

## How do I give a quest from a trader, a leader or any NPC without my own dialog?

Base game job dialogs - "Got any work?", "I completed the task", "I want to drop it" (`dm_sim_ordered_task_*`) - exist for simulation traders, faction leaders and regular simulation NPCs. For the others (medics, mechanics, story NPCs), the base game shows a general jobs dialog with the same items - only when this NPC has something to offer, turn in or cancel. A quest registered with `addons.register_task` with the `givers` field gets into the job list of the right NPC: your own dialog and a `character_desc` patch are not needed. Who offers, and who accepts turn-in and cancel, is set by the rules `givers`, `turn_in`, `cancel` (a role, including `"regular"` for a regular NPC and `"commander"` for a squad commander, a faction, a story id, `resting`, a function; `turn_in = "giver"` turns in to the same NPC).

```lua
-- in the addon's on_load: a quest from the leader of your own faction, turn in to him or to any trader of the faction
addons.register_task("my_addon_raid", {
  title = "st_my_addon_raid_title",
  givers = {role = "leader", faction = "actor"},
  turn_in = {{role = "leader", faction = "actor"}, {role = "trader", faction = "actor"}},
  complete = function(task) return has_alife_info("my_addon_raid_done") end,
  reward = {money = 5000}
})
```

The general dialog is three dialogs of the `global_dialogs` info portion (the method from the section "[How do I give a dialog to all NPCs or to NPCs by condition?](#how-do-i-give-a-dialog-to-all-npcs-or-to-npcs-by-condition)"), so it works in old saves too. A second item next to the base game one never appears. For details, see "[A quest from any NPC: the general jobs dialog](../quests/#a-quest-from-any-npc-the-common-job-dialog)".

## How do I add an encyclopedia article, a map marker or a PDA message?

An article is a line in a category section of `configs\plugins\encyclopedia.ltx` (a DLTX patch) plus `dxr_encyclopedia.unlock_article`. A marker is your own type in `ui\map_spots.xml` and `map_spots_16.xml` (an XMLOverride patch) plus `level.map_add_object_spot_ser`. A message is `news_manager.send_tip`.

More: "[How to: PDA - encyclopedia, markers, messages](../pda/)": [encyclopedia](../pda/#how-do-i-add-an-article-to-the-pda-encyclopedia), [marker](../pda/#how-do-i-put-a-marker-on-the-pda-map), [message](../pda/#how-do-i-send-a-message-to-the-pda).