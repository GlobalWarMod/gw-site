---
title: "Addons: achievements"
description: "How to add your own achievements to the game: an ltx file or Lua registries, your own event sources, the addons.achievements.* functions, the gw_achievements_on_unlock event, and the built-in sources."
sidebar:
  label: "Achievements: your own achievements and sources"
  order: 13
importedUpdated: 2026-11-27
---

## What this is

"Achievements" is a part of the game (the scripts `gw_achievements_*.script`), not a separate addon: the former addon `gwd_achievements` was moved into the base game. The "Achievements" section of the start menu is always visible. Progress is shared by all playthroughs and copies of the game and is stored in the OS user profile, outside the saves.

An addon can:

- add **its own** achievements (an ltx file or Lua registries);
- create **its own source** of events (`addons.register_achievement_source`) and count by it;
- advance counters and unlock achievements from code (`addons.achievements.*`);
- learn when an achievement is unlocked (the event `gw_achievements_on_unlock`).

You do not need to enable anything separately: it is enough that the addon is loaded.

## How it works: three kinds of records

| Record | What it is |
|---|---|
| category (`category`) | a group in the window: a label and an order |
| counter (`counter`) | WHAT we count: the source, filters, how to combine playthroughs |
| achievement | which counter, how much is needed, how to show it; or `trigger = true` — an achievement without a counter, unlocked by code |

The playthrough counter value is stored in the save and rolls back with it; the playthrough record goes into the shared progress. The counter total is the sum (`agg = sum`) or the maximum (`agg = max`) over all playthroughs without cheats. An achievement is unlocked when the total is `>= goal`.

## Option 1: an ltx file

The addon file: `gamedata\configs\gw_achievements\<addon id>.ltx`. The game itself reads the base: it collects all `configs\gw_achievements\*.ltx` of all layers, except the `mod_*.ltx` patches. The old folder `configs\gwd_achievements\` is **not supported**. The game's own definitions are in `GlobalWar\gamedata\configs\gw_achievements\core.ltx`: its header has the full format and all built-in sources, and below are ready examples.

To change someone else's record (the goal, the icon, the order), use a DLTX patch `configs\gw_achievements\mod_core_<addon id>.ltx` with a section `![<achievement id>]`, see "[Patches for configs, XML, and strings](../patches/)".

A comment runs from `;` to the end of the line. Do not write `//`: the engine cuts it as a comment everywhere.

```ini
; gamedata\configs\gw_achievements\my_fishing.ltx
; The file of the addon my_fishing. Sections of three kinds: category., counter., achievement.

; --- Category: a group in the achievements window. Optional: without it the group
; is shown with the id instead of a label and is placed at the end of the list.
; You can take the shared base category misc or addons, then you do not need your own.
[category.my_fishing]
; id of the group label string (a string in configs\text\<language>\ of your addon)
name  = st_my_fishing_cat
; order of the group in the category list, ascending
order = 9000

; --- Counter. The id is global: start it with the addon id. The ids updated and tainted
; are taken (they are fields of the progress file).
[counter.my_fishing_clicks]
; source of values. custom — from code only: addons.achievements.add / raise
source = custom
; how to combine playthroughs: sum — the sum (default), max — the best playthrough
agg    = sum

; --- Achievement by a counter. The section id is the achievement id, which is global: also
; with the addon prefix.
[my_fishing_clicks_3]
; counter id without the "counter." prefix
counter  = my_fishing_clicks
; goal: the counter total >= goal — the achievement is unlocked
goal     = 3
; group in the window (section [category.<id>]); addons by default
category = my_fishing
; order inside the group, ascending; with equal values — by id
order    = 100
; icon: a texture id from textures_descr or a path from textures\ without .dds.
; If not set — the default base game icon
icon     = ui_achivments_kill_1_leaders
; id of the name string
name     = st_my_fishing_clicks_3_name
; id of the description string; {goal} in the text is replaced with the number from goal
desc     = st_my_fishing_clicks_3_desc
; true — the window shows "???" until it is unlocked
hidden   = false

; --- Trigger achievement: there is no counter, code unlocks it
; addons.achievements.unlock("my_fishing_trigger")
[my_fishing_trigger]
; true instead of counter / goal
trigger  = true
category = my_fishing
order    = 110
name     = st_my_fishing_trigger_name
desc     = st_my_fishing_trigger_desc
```

Text for the player is only string ids: create them in `gamedata\configs\text\rus\` and `...\eng\` of your addon. In the text you can write `@faction_<faction>@` — it is replaced with the faction name from the Faction Editor.

A section without `counter` and `trigger` is a template for inheritance (`[a]:b`) and does not appear in the list: it is convenient to make the tiers of one achievement by inheritance (an example is `gwd_ach_kill_npc_100` and the following ones in `core.ltx`).

**Errors** (no counter, unknown source, `goal <= 0`, no `name` / `desc` string, duplicate id, reserved counter id) are written to the log as a line `WARNING! [gw_achievements] ...`; the bad record is skipped, and the others work. A counter key that its source does not understand (a typo, a filter of another source) also gives a `WARNING`: the counter works, and such a key is ignored. An invalid `agg` (not `sum` or `max`) gives a `WARNING` and `sum`.

You can attach your own file outside `configs\gw_achievements\` by calling `addons.achievements.register_file("<path from configs\\>")` in `on_load`.

## Option 2: Lua registries

The same records as tables from `on_load` (the form shown by the test addon `GlobalWar\addons\tests\test_achievements`):

```lua
function on_load(ctx)
  -- Category: {id, name (string id), order}
  addons.register_achievement_category({
    id = "my_fishing_lua", name = "st_my_fishing_cat_lua", order = 9010
  })

  -- Counter: {id, source, agg, keep_on_load, filters and source parameters}
  addons.register_achievement_counter({
    id = "my_fishing_all", source = "custom"
  })

  -- Achievement: {id, counter | trigger = true, goal, category, order, icon,
  -- name, desc, hidden}
  addons.register_achievement({
    id = "my_fishing_5", counter = "my_fishing_all", goal = 5,
    category = "my_fishing_lua", order = 100,
    name = "st_my_fishing_5_name", desc = "st_my_fishing_5_desc"
  })
end
```

The functions return `true`, or `false, reason` (`"bad id"`, `"exists"`, `"bad agg"`). Rules:

- `id` — only `A-Z a-z 0-9 _ . -`; otherwise it is refused and a warning goes to the log;
- registering again by the same owner replaces the record; an id taken by **another** owner is refused with `"exists"`;
- an array in a field (a filter) is written as a table `{"a", "b"}` — like a comma-separated list in ltx; a boolean is `true` / `false`.

To remove a record before the addon unloads: `addons.unregister_achievement(kind, id, opts)`, where `kind` is `"achievement"`, `"counter"`, `"category"`, or `"source"`; it returns `true` or `false, "not found" | "owner"` (you cannot remove someone else's record).

## Your own event source

If no built-in source fits (for example, "fish caught"), the addon creates its own source and reports events to the base game itself:

```lua
function on_load(ctx)
  -- Source: the id must be new (you cannot take a built-in one).
  -- agg — how to combine playthroughs: "sum" (default) or "max".
  -- keys — filter keys that the counters of this source understand.
  addons.register_achievement_source({
    id = "my_fishing_fish", agg = "sum", keys = {"fish"}
  })

  -- Counter without a filter: counts any fish
  addons.register_achievement_counter({
    id = "my_fishing_fish_all", source = "my_fishing_fish"
  })
  -- Counter with a filter: pikes only (a list — comma-separated in ltx,
  -- a table in Lua)
  addons.register_achievement_counter({
    id = "my_fishing_pike", source = "my_fishing_fish", fish = "pike"
  })
end

-- Somewhere in the addon code, when a fish is caught
local function on_caught(kind)
  -- +1 to all counters of the source whose filter matches the fields.
  -- Returns the number of counters that were incremented (0 — none).
  local n = addons.achievements.emit("my_fishing_fish", 1, {fish = kind})
  utils.debug("[addon:my_fishing] caught %s, counters: %d", kind, n)
end
```

- `addons.achievements.emit(source, n, fields)` — `+n` to the counters of the source; `emit_max(source, value, fields)` — the playthrough counter becomes `max(counter, value)`.
- `fields` — a table `{key = value}`. A counter matches if **each** of its filters contains the value of the corresponding field (compared as strings). A filter with no field in `fields` does not match; a field the counter has no filter for does not interfere.
- A source not registered through `addons.register_achievement_source` (or a built-in one) is not accepted by `emit`: a warning once and the result `0`.
- Counters in ltx are written the same way: `source = my_fishing_fish`, `fish = pike`.

## The addons.achievements functions

| Function | What it does |
|---|---|
| `addons.achievements.add(counter_id, n)` | `+n` to the playthrough counter (`n` is 1 by default and must be `> 0`). `true` if accepted. Only in a running game, otherwise `false` |
| `addons.achievements.raise(counter_id, value)` | playthrough counter = `max(counter, value)`. Only in game |
| `addons.achievements.unlock(achievement_id)` | unlock an achievement with `trigger = true`. `true` — unlocked (now or earlier). An achievement with a counter cannot be unlocked this way (a warning, `false`). In a playthrough with cheats — `false` |
| `addons.achievements.get(achievement_id)` | `{value, goal, unlocked, unlocked_at}` (`unlocked_at` is unix time or `nil`), or `nil` if there is no such achievement |
| `addons.achievements.register_file(path, opts)` | attach your own definitions file (path from `configs\`); call it in `on_load`; removed when the addon unloads (the owner is `opts.owner` or the addon of the current `on_load`) |
| `addons.achievements.emit(source, n, fields)` | `+n` to the counters of your source, see above |
| `addons.achievements.emit_max(source, value, fields)` | the same, but `max` |
| `addons.achievements.open(menu)` | the achievements window on top of the main menu (`menu` is the main menu window, as in the `on_click` of a menu button) |

An unknown counter id in `add` / `raise` writes a warning once per id per Lua state (otherwise a typo would flood the log on every event).

## The gw_achievements_on_unlock event

Event bus, schema `"s"`: the argument is the id of the unlocked achievement (yours or someone else's). The progress is already written; the notification to the player follows. Test marks (`-gw_ach_count_cheats`) do not send the event. The former addon event `gwd_achievements_on_unlock` was removed.

```lua
function on_load(ctx)
  -- Subscription: the callback receives the achievement id
  RegisterScriptCallback("gw_achievements_on_unlock", function(id)
    -- you can ask for the state: {value, goal, unlocked, unlocked_at}
    local s = addons.achievements.get(id)
    utils.debug("[addon:my_fishing] unlocked %s (%s / %s)", tostring(id),
      tostring(s and s.value), tostring(s and s.goal))
  end)
end
```

The subscription is removed together with the addon on `addon_reload`. Plugins get the same event by name, see "[Event list](../../plugins/api/events_list/)".

## Built-in sources

Filters are comma-separated lists; with no filter, everything is counted. The full list, with counter examples, is in the header of `GlobalWar\gamedata\configs\gw_achievements\core.ltx`. The valid keys of each source are in the `SOURCE_KEYS` table in `gw_achievements_defs.script`.

| Source | What it counts | Filters and parameters |
|---|---|---|
| `kill_npc` | the actor killed a human | `community`, `rank`, `weapon` (`grenade` / `knife` / `shotgun`), `weapon_kind`, `ammo_prefix` |
| `kill_monster` | the actor killed a mutant | `species`, `section_prefix`, `weapon`, `weapon_kind`, `ammo_prefix` |
| `kill_leader` | a squad commander was killed (the squad of a faction leader does not count) | — |
| `kill_faction_leader` | a faction leader was killed | — |
| `kill_streak` | a streak of human kills | `count` (kills), `window` (seconds) |
| `kill_burst` | several humans with one projectile | `weapon` (`grenade` / `bullet`), `count`, `spread` (ms) |
| `kill_crow` | a crow was killed | — |
| `actor_death` | the actor's death | `cause` (`anomaly` / `fall` / `surge` / `psi_storm` / `radiation`), `anomaly` (`electra` / `gravi` / `fire` / `chemical` / `fuzz`), `killer_community` |
| `azazel_death` | death in Azazel mode | — |
| `actor_hit` | a hit on the actor | `section`, `section_prefix`, `hit_type` |
| `out_of_level` | the actor fell out of the map | `margin`, `ray_seconds`, `ray_range` |
| `stat` | base game statistics `xr_statistic.inc_counter(<stat>)`, `+1` per call | `stat` (required) |
| `item_use` | an item was used | `section`, `section_prefix` |
| `item_repair` | an item was repaired | `by` (`self` — repair kit / `mechanic` — technician) |
| `medic_heal` | healing at a medic in a dialog | — |
| `corpse_search` | an NPC corpse was searched (each one once) | — |
| `trade_sell` | an item was sold | `section`, `section_prefix`, `partner_profile`, `partner_story` |
| `money_peak` | the highest balance in a playthrough (`agg = max`) | — |
| `money_earned` | money earned (excluding proceeds from selling to traders) | — |
| `levels_visited` | the number of visited levels (`agg = max`) | — |
| `zone_conquest` | the whole Zone belongs to the actor's faction and its allies (0 or 1, `agg = max`) | `faction` |
| `mode_won` | a win in a mode (0 or 1, `agg = max`) | `mode` (`meatgrinder` / `survival` / `global_war` / `custom_war`), `difficulty`, `bodycam` |
| `conquest_factions` | how many different factions conquered the Zone (outside playthroughs, `agg = max`) | — |
| `achievements_unlocked` | how many achievements are unlocked (outside playthroughs, `agg = max`) | — |
| `faction_slots` | how many faction editor slots were created (outside playthroughs, `agg = max`) | — |
| `console_command` | a command typed by the player in the console (outside playthroughs, cheats also count) | `command`, `args` |
| `console_exec` | a console command executed from any source | `command`, `args` |
| `console_state` | console settings after a command (0 or 1, outside playthroughs) | `state` — `"cmd>=n, cmd2<=m"`, operations `>=` `<=` `>` `<` `=` |
| `engine_crash` | the last launch ended with an engine error (`+1` per crash) | — |
| `dialog_start` | the actor starts a conversation | — |
| `actor_sleep` | hours of sleep | — |
| `companion_hire` | an NPC became the actor's companion | — |
| `smart_capture` | the actor captured a point | `smart_type` (`base` / `resource` / `territory` / `lair` / `camp` / `point`) |
| `custom` | from code only: `addons.achievements.add` / `raise` | — |
| `<addon source>` | `addons.register_achievement_source`; values come from `emit` / `emit_max` | keys from the source's `keys` |

A counter also has the key `keep_on_load = true`: the counter is not rolled back by loading a save (this is how actor deaths are counted). An ordinary counter rolls back together with the save, and events repeated after loading do not advance the record.

Some sources get events from the game bus; their list is declared in `axr_main.script` and described in "[Event list](../../plugins/api/events_list/)" (the "achievements" section): `actor_statistic_changed`, `gw_lastline_conquest_done`, `gw_survival_finished`, `actor_companion_added`, `actor_on_item_repair`, `actor_healed_by_medic`, `crow_on_death`, `debug_cmd_on_execute`.

## Id rules

- **Ids are global** — shared by the base game and all addons: achievements (the section or `id`), counters, categories, and sources. Start them with the addon id (`my_fishing_...`): then you do not take someone else's id and do not get an `"exists"` refusal.
- The ids of base game achievements start with `gwd_ach_` — this is normal, the prefix remained from the former addon; do not name your own achievements this way.
- A counter id cannot be `updated` or `tainted` (fields of the progress file).
- You cannot take the id of a built-in source.
- Duplicate ids in different ltx files give a `WARNING`, and the duplicate record is skipped.

## Where progress is stored

The file `progress.ltx` in the base game storage: `<OS user data folder>/com.ruut.stalker/game/core/achievements/progress.ltx` (Windows — `%APPDATA%`, macOS — `~/Library/Application Support`, Linux — `$XDG_CONFIG_HOME` or `~/.config`). The launch key `-user_data <folder>` replaces the root. This is outside the game folder and outside the saves: progress is shared by all copies of the game and survives a reinstall.

The base game storage (`_gw_internal.core_user_data_open("achievements")`) is an internal function of the base game scripts: from an addon module it returns `nil, "access_denied"`. An addon stores its own data through `addons.user_data` — "[Addon files](../lua_api/#addon-files-the-games-appdata-folder)". If the folder `core/achievements/` does not exist yet, on first open the engine copies into it the files of the old `.../game/addons/gwd_achievements/` (the originals remain).

If a second copy of the game writes the same file, the progress is merged (the maximum of the records), and writing goes under an inter-process lock. With more than 200 playthroughs, the oldest are folded into an archive.

## What happens when an addon is disabled

- Unloading an addon (`addon_reload`, disabling) removes **all its records**: categories, counters, achievements, and sources from Lua, files from `register_file`, and the subscription to `gw_achievements_on_unlock` made in `on_load`. Definitions from `configs\gw_achievements\<id>.ltx` disappear together with the addon layer. The window stops showing them.
- Those already **unlocked remain** in `progress.ltx` and return to the window when the addon is enabled again; counter records are also kept.

## Cheat protection

A playthrough in which cheats were used is **not counted** toward achievements: it is marked permanently (in the save and in the file), `unlock` refuses, and counter progress does not go into the total. The mark is set by cheat console variables, a debug spawner opened on a level, and debug console commands (`-dbg`). The player sees a notification about the mark.

The launch key `-gw_ach_count_cheats` is a test mode: progress of a cheating playthrough is counted, but achievements are written to the `[unlocked_test]` section and do not go into the real total (in the window and in the notification they are marked as test; the `gw_achievements_on_unlock` event is not sent for them).

## Options and console

- The "Achievements" options tab (id `gw_achievements`, section `[gw_achievements]` in `axr_options.ltx`). Keys with the prefix `enable_`: `enable_gw_achievements_notify` (the unlock notification, on by default), `enable_gw_achievements_sound` (sound, on), `enable_gw_achievements_milestones` (25 / 50 / 75 % milestones, off). Old values from `[gwd_achievements]` are migrated once.
- Console commands: `gw_ach_test_notify` — a test notification; `gw_ach_reveal_hidden` (only with `-dbg`) — show hidden achievements in the window.
- Menu: a click on the "Achievements" tile still sends `main_menu_on_achievements_click` to subscribers, but the base game itself opens the window.

## Sample

`GlobalWar\addons\tests\test_achievements` is a test addon: an ltx file, a source and counters from Lua, console commands, an event subscription. The test scenario is in `GlobalWar\addons\tests\README.md`, the `test_achievements` section.
