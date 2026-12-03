---
title: "Plugin API: object storage"
description: "db.storage[id] is a Lua table that the Lua binder creates for every online object and where scripts keep its state: the active logic section, the enemy, the danger flag, scheme subtables, and so on."
sidebar:
  label: "Object storage"
  order: 55
importedUpdated: 2026-11-18
---

The group is available since version **0.1**.

`db.storage[id]` is a Lua table that the Lua binder creates for every online object and where scripts keep its state: the active logic section, the enemy, the danger flag, scheme subtables. For a Lua modder it is an ordinary table, and it stays that way. A plugin sees a **fixed list of scalar fields** from it (the mirrored fields): a write to such a field from Lua reaches the plugin without entering Lua, and a write by the plugin reaches Lua. The rest of the entry's content (tables, objects) stays in Lua only.

`gwp::Plugin` has no wrapper for this group: the plugin calls the raw functions through `api()` (see "[Example](#example)").

## What this is and what it isn't

There is one list of fields, and the mirror is **symmetric**: a write from Lua is copied into the engine; a write by the plugin goes both into the engine and into the Lua table. There is no snapshot for worker threads: all the group's functions are called only from the main thread. Splitting fields between owners is a rule, not a mechanism (see "[Writing](#writing)").

The engine side is `xray-16/src/xrGame/addon_storage.cpp`, and the Lua side is `GlobalWar/gamedata/scripts/npc_storage_bridge.script`.

## Mirrored fields

The list is `kKeys` in `addon_storage.cpp`; the Lua bridge takes the same list from `_gw_internal.npc_storage.keys()`. The plugin refers to a field by its index in this list and gets the index by name at run time (`storage_key_index`), so a new field changes nothing for built plugins. The fields are defined by the mod's scripts, and the list is outside the ABI guarantee (see "[What is outside the ABI guarantee](../versioning/#what-is-outside-the-abi-guarantee)"): for a removed or renamed field, `storage_key_index` returns `-1`, so the plugin checks the index and, without the field, disables what depends on it. A field of the form `sub.field` lives in the scheme subtable `db.storage[id].sub`. Right now the list has 110 fields.

Who writes a field is based on the GlobalWar scripts at the time the page was written. The type is the one the scripts put there; a field that a script hasn't set yet or has cleared is read as `GWP_T_NIL`.

Fields of the entry itself:

| Field | Type | What it is | Who writes it |
|---|---|---|---|
| `active_scheme` | string | the active logic scheme (`walker`, `camper`, ...) | `xr_logic.script`, `axr_logic.script`, `xr_effects.script` |
| `active_section` | string | the active logic section | `xr_logic.script`, `axr_logic.script` |
| `section_logic` | string | the object's `[logic]` section | `xr_logic.script`, `axr_logic.script`, `xr_effects.script` |
| `gulag_name` | string | the smart terrain job prefix (`job.prefix_name`) | `xr_logic.script` |
| `stype` | number | the script object type: `modules.stype_stalker` (0), `stype_mobile` (1), ... | `xr_logic.script` |
| `activation_time` | number | `time_global()` when the section was turned on | `xr_logic.script` |
| `enemy_id` | number | the id of the enemy chosen by the script | `xr_combat_ignore.script`, `heli_combat.script` |
| `danger_flag` | bool | the result of the script danger assessment | `xr_danger.script` |
| `heli_enemy_flag` | bool | the object is a helicopter target (`true` or `nil`) | `bind_heli.script`, `heli_combat.script`, `axr_radio_in_heli.script`, `axr_companions.script`, `xr_motivator.script` |
| `death_by_id` | number | the killer's id | `xr_motivator.script`, `bind_monster.script` |
| `script_combat_type` | string | the script combat type (`camper`, `monolith`, `zombied`, ...) or `nil` | `xr_combat.script` |
| `__update_lane` | string | the binder update lane: `near` / `far` | `xr_motivator.script` |
| `victim_surrender` | number | the id of whom the object surrendered to, or `MAX_COUNT_ID_SIZE` | `xrs_kill_wounded.script`, `xr_wounded.script` |
| `corpse_already_selected` | number | the id of the NPC that chose this corpse; it is cleared when that NPC has looted the corpse, left the looting action, changed its logic section, died, went offline, or has looting turned off (`release_corpse_booking`) | `xr_corpse_detection.script` (`try_commit_nearest`, `native_commit`) |
| `wounded_already_selected` | number | the id of the NPC that is going to help this wounded one | `xr_help_wounded.script` |
| `rx_dont_shoot` | bool | the no-shooting ban from `rx_ff` | `rx_ff.script` |
| `plugin_note` | any scalar | **reserved for plugins**: a scalar that the plugin passes to Lua; no script writes it | plugins |
| `panicked` | bool | the NPC is running in panic (`true` or `nil`); read by `axr_npc_vs_heli.script`, `rx_ff.script` | `axr_stalker_panic.script` |
| `heli_dead` | bool | the helicopter is shot down (`true` or `nil`): the wreck stays online, but it is already removed from `db.heli`; by this field the native `gw_npc` evaluators remove it from their helicopter list | `bind_heli.script`, `heli_die` |

Scheme subtables (read by the native `gw_npc` evaluators):

| Field | Type | Who writes it |
|---|---|---|
| `meet.meet_set` | bool | `xr_meet.script` |
| `meet.gtfo` | bool | `xr_meet.script` |
| `meet.dtimer` | number | `xr_meet.script` |
| `meet.commander_threat` | bool | `xr_meet.script` |
| `danger.danger_time` | number | `xr_danger.script` |
| `danger.inertion` | number | `xr_danger.script` |
| `danger.type` | number | `xr_danger.script` |
| `help_wounded.selected_id` | number | `xr_help_wounded.script` |
| `gather_items.selected_id` | number | `xr_gather_items.script` |
| `corpse_detection.selected_corpse_id` | number | `xr_corpse_detection.script` |
| `kill_wounded.selected_id` | number | `xrs_kill_wounded.script` |
| `turn_on_campfire.selected_id` | number | `axr_turn_on_campfire.script` |
| `overrides.min_post_combat_time` | number | `xr_logic.script`, `cfg_get_overrides` |
| `overrides.max_post_combat_time` | number | `xr_logic.script`, `cfg_get_overrides` |
| `smartcover.cover_name` | string | `xr_smartcover.script`, `set_scheme`; read by `state_mgr_smartcover.script` |
| `smartcover.loophole_name` | string | `xr_smartcover.script`, `set_scheme` |
| `combat.enabled` | bool | the combat scheme is on for the NPC: `xr_combat.script`, `setup_generic_scheme` and `disable_scheme` |
| `wounded.wound_state` | string | the wound state of the `xr_wounded` scheme, `"nil"` means not wounded: `xr_wounded.script`, `Cwound_manager:update`, called by `update_wound_state` from the binder |
| `wounded.wound_fight` | string | whether the wounded NPC is fighting: `"true"` / `"false"`; written in the same place |
| `wounded.wounded_set` | bool | the `xr_wounded` scheme is on for the NPC (`true` or `nil`): `xr_wounded.script` |
| `combat.script_combat_type` | string | the combat type chosen by the `xr_combat` scheme (read by `evaluator_check_combat`; the entry field `script_combat_type` is also written by `set_combat_type` from the `overrides` of the active section): `xr_combat.script` |
| `danger.danger_result` | bool | the danger check answer read by the danger evaluators: `xr_danger.script`, `update_danger` from the binder |
| `danger.script_danger_result` | bool | the script danger check answer: same place |
| `meet.commander_threat_active` | bool | the result of the commander threat check per pass (`true` or `nil`): `xr_meet.script`, `update_contact` from the binder |
| `meet.contact_distance` | number | the contact distance for the `meet_contact` evaluator: `xr_meet.script`, `Cmeet_manager:sync_distance` |
| `rx_ff.__result` | bool | the answer of `eva_dont_shoot` (don't shoot: a friendly is in the line of fire): `rx_ff.script`, `update_dont_shoot` from the binder |
| `rx_ff.__enemy_id` | number | the enemy for which `rx_ff.__result` was computed: same place |
| `corpse_detection.analse_mode` | string | `"true"` / `"false"` from the scheme's condlist: `xr_corpse_detection.script`, `update_scan` from the binder |
| `corpse_detection.enabled` | string | `"true"` / `"false"` from the scheme's condlist: same place |
| `corpse_detection.cstackprevent` | bool | the corpse scanner's re-entry guard (`true` or `nil`): `xr_corpse_detection.script`, `scan_corpse` |
| `gather_items.items_enabled` | string | `"true"` / `"false"` from the scheme's condlist: `xr_gather_items.script`, `update_scan` from the binder |
| `gather_items.cstackprevent` | bool | the item scanner's re-entry guard (`true` or `nil`): `xr_gather_items.script`, `scan_item` |
| `help_wounded.help_wounded_enabled` | string or bool | the value of `help_wounded_enabled` from the logic section, `true` if it is absent: `xr_help_wounded.script`, `reset_generic_scheme` |
| `danger.__danger_eval_expire` | number | until which `time_global()` (ms) `danger.danger_result` is fresh: the recalculation time + `npc_perf_danger_eval_ttl_ms` (150 by default). The binder recalculates every ~180–1500 ms, so a danger evaluator (Lua and native), on seeing an expired deadline or `nil`, calls `update_danger` itself (the native one through `xr_danger.update_danger_for` via `script_call`) and reads the answer again: `xr_danger.script`, `update_danger` |
| `danger.__script_danger_eval_expire` | number | the same for `danger.script_danger_result`, the TTL is `npc_perf_script_danger_eval_ttl_ms`: same place |
| `post_combat_wait.timer` | number or nil | the wait timer after combat: `post_combat_idle.script` (`__init`, `update_combat_enemy`, `arm_post_combat_timer`) |
| `post_combat_wait.anim_active` | bool | the wait animation after combat is playing: `action_post_combat_wait` (`initialize` / `finalize`) |
| `abuse.abused_until` | number | until which `time_global()` (ms) the NPC considers that the actor is pestering it: `CAbuseManager:addAbuse` / `clearAbuse` |
| `camper.radius` | number | the camper scheme radius: `xr_camper.script`, `set_scheme` |
| `camper.locked` | bool | the camper's close combat latch: `xr_camper.script` |
| `patrol.patrol_commander` | bool | the NPC commands its patrol: `xr_patrol.script` |
| `animpoint.am_i_reached` | bool | the NPC has reached the animation point: `xr_animpoint.script` |
| `animpoint.reach_distance` | number | the squared distance from which the point counts as reached |
| `animpoint.point_x` | number | the animation point position (`calculate_position`), X |
| `animpoint.point_y` | number | the same, Y |
| `animpoint.point_z` | number | the same, Z |
| `animpoint.current_action` | string or nil | the current action at the animation point |
| `facer.target_id` | number or false | the facer scheme target, a mirror of the pstor `facer_target`: `xrs_facer.script` |
| `facer.check_time` | number | the time of the facer's next check |
| `facer.abtime` | number | the time of the facer's return hit |
| `fight_from_cover.fight_from_point` | number or false | the point of fighting from cover, a mirror of the pstor `fight_from_point` |
| `kill_wounded.scan_enabled` | bool | the finishing-off scheme is on for the NPC: `xrs_kill_wounded.script` (read by the native scanners) |
| `help_wounded.scan_enabled` | bool | the help-the-wounded scheme is on for the NPC: `xr_help_wounded.script` |
| `wounded.not_for_help` | bool | nobody helps this wounded one: `xr_wounded.script` |
| `kill_wounded.vertex_id` | number | the vertex of the chosen finishing-off victim: `xrs_kill_wounded.script` |
| `kill_wounded.timer` | number | `time_global()` (ms) when the victim was chosen: `xrs_kill_wounded.script` |
| `wounded.__hp_gate` | number or false | the largest of the first thresholds of the `hp_state`, `hp_fight`, `hp_victim` tables (`xr_wounded.hp_gate_of`, on a ×100 scale), `false` means all three are empty; written by `xr_wounded.init_wounded` once per section, read by the native `gw_npc_input_wounded` |
| `wounded.__psy_gate` | number or false | the same for `psy_state` |
| `meet.__last_update` | number | `time_global()` (ms) of the last `update` of the meet manager; written by `Cmeet_manager:update` (`xr_meet.script`, whoever calls it), read by the native `gw_npc_input_meet`: a fresh marker lets it skip the catch-up call |
| `state_target` | string | the target state of the native state manager (`gw_npc`): the only writer is the native `StateManager::set_state` (on every switch; the initial `"idle"` is written when the manager is created), read by the Lua shim `state_mgr_native.script` as `shim.target_state` (the shim no longer has its own field: the native action `act_state_mgr_to_idle` of the main planner switches the state without entering Lua) and by future native readers through `storage_get` |
| `state_mgr_skip_until` | number or nil | `time_global()` (ms) until which the last pass of the native state manager (`gw_npc`) was idle and can be skipped; `0` / `nil` means call every time. Written only by the native `StateManager::update` (an NPC with a Lua manager has no such field), read by `xr_motivator.script` (`native_medium_skip`) |
| `wounded.enable_talk` | bool | talking to the wounded is allowed by the `wounded` section config (`nil` means the config is not written, and the script reads it as false): `xr_wounded.script`, `init_wounded`; read by the native `gw_npc` usability input: the "the wounded is friendly to the actor" branch does `enable/disable_talk` itself, without entering Lua |
| `meet.use` | string | the effective `use` value of the meet manager (`"true"` / `"false"` / `"self"` or `nil`); the parsed condlist lives in `meet.use_cfg`: `xr_meet.script`, `Cmeet_manager:update` (next to the manager's own field); for the talk "tail" of the native usability input |
| `animpoint.point_gen` | number | the animation point generation: `+1` on every `xr_animpoint:calculate_position`; the native animation point actions re-read the point direction when it changes |
| `animpoint.started` | bool | the `started` flag of the animation point object, written by `animpoint:start` / `:stop` next to their own field; the native animation point step calls `start` only while it is not set |
| `danger.last_danger_type`, `danger.last_danger_time`, `danger.last_danger_object_id`, `danger.last_eval_time`, `danger.last_eval_result`, `danger.last_script_candidate` | number / bool | a snapshot of the `eval_danger` assessment as flat fields (instead of the `__danger_snapshot` subtable): the danger type, time, and object (`0` means no object), the assessment time (`time_global`, ms), its answer, and "may be a script danger"; written by `xr_danger.update_danger_snapshot` and the native `eval_danger` |
| `danger.last_script_danger_type`, `danger.last_script_danger_time`, `danger.last_script_danger_object_id`, `danger.last_script_eval_time`, `danger.last_script_eval_result` | number / bool | the 150 ms repeat window of `eval_script_danger_inner` |
| `script_danger.danger_time`, `script_danger.danger_inertion`, `script_danger.who_id`, `script_danger.pos_x`, `script_danger.pos_y`, `script_danger.pos_z` | number | the NPC's armed script danger (the module table `xr_danger.script_danger[id]`, mirrored into the subtable `db.storage[id].script_danger`): the arming time (`nil` means not armed), the inertia in ms, who, the position (`pos_x = nil` means no position); written only by `xr_danger.set_script_danger`: the native hit and sound handlers filter the events and call it to arm (the module table is read by the `action_danger_scripted` action, and only Lua can create the subtable); native only reads |
| `monster_kick`, `monster_enemy_release`, `monster_follow_mode`, `monster_follow_x` / `_y` / `_z`, `monster_follow_lvid`, `monster_follow_gvid`, `monster_follow_squad` | bool / string / number | the compute part of `bind_monster.script` (the contract is in the file itself): whether the monster can be kicked (once per life), whether there is an enemy (the engine takes over control), the mode of following the commander (`"none"` / `"release"` / `"teleport"` / `"walk"` / `"run"`), the target position and, for teleport, the vertices and the squad (`nil` means no position); written by the native monster binder, read by Lua `apply_*` |

A scheme subtable is created by `xr_logic.assign_storage_and_bind` (`db.storage[id][scheme] = {}`) when the object's logic is set up; `overrides` is created by `xr_logic` when a section is chosen (`db.storage[id].overrides = cfg_get_overrides(...)`). While the subtable doesn't exist, its fields are read as `GWP_T_NIL`, and you can't write them (see "[storage_set](#storage_set)").
## Handles and generations

```c
typedef uint32_t GwpStorageHandle;                 /* (generation << 16) | object id; 0 = no entry */
#define GWP_INVALID_STORAGE_HANDLE ((GwpStorageHandle)0u)
#define GWP_STORAGE_HANDLE_OBJECT(handle) ((GwpObjectId)((handle) & 0xFFFFu))
```

The engine reuses object ids (`GwpObjectId`, 16 bits): after an object goes offline, the same id goes to another object. So an entry is addressed not by id but by a handle with the entry's **generation** built in: a 16-bit counter that grows with every new entry for this id (after `0xFFFF` comes `1`; a live entry never has `0`). A handle saved on a previous frame either points to the same entry or is stale. `storage_valid` tells one from the other, and `storage_get` for a stale handle returns `0` and `GWP_T_NIL`, so you can't read another object's fields.

This is the same principle as with configs (`GwpIni`, the `ini_generation()` generation), see "[Interface rules and threads](../conventions/#interface-rules)", except that here each entry has its own generation, stored inside the handle. The object id from a handle is `GWP_STORAGE_HANDLE_OBJECT(handle)`.

## When an entry exists

| Moment | What happens |
|---|---|
| The Lua binder assigns `db.storage[id] = {...}` | the entry starts: the metatable of the `db.storage` map (`db.script`) passes the table to `npc_storage_bridge.install`, which makes it a proxy and takes a slot in the engine (`_gw_internal.npc_storage.acquire`): a new generation. Stalkers (`motivator_binder:reinit`, `xr_motivator.script`), monsters (`bind_monster.script`), and the actor (`bind_stalker.script`) do this in `reinit` |
| an assignment when `db.storage[id]` already exists (the binder replaced the table without `db.del_obj`) | the map's metatable catches only a **new** key: the new table goes into the map as is, with no proxy and no mirror, and the slot in the engine stays with the old table (the same handle, its fields). For the entry to start anew, call `db.del_obj(obj)` first |
| the key is removed bypassing `db.del_obj` (`db.storage[id] = nil`), the slot in the engine is still alive, and then a new table is assigned | for the map this is a new key: the old entry ends, and a new one starts with a different generation; the old handles become stale. With `-addon_debug` the log gets: `~ [storage] entry of object <id> replaced while live: new generation` |
| `db.del_obj(obj)` in Lua | the entry ends (`npc_storage_bridge.release`) |
| `net_Destroy` of the object in the engine | the entry ends **after** `on_destroy` of the plugin binders and the `npc_on_net_destroy` / `actor_on_net_destroy` events, and **before** the Lua binder's `net_destroy`. Whichever of `db.del_obj` and `net_Destroy` happens first ends the entry; the second is an empty call |
| a new Lua state (the script engine restarts) | all entries are dropped with it; the binders of the next level create them again |
| a table with a metatable (a class object) in `db.storage[id]` | no proxy is set, there is no mirror, `storage_handle` gives `0`; with debugging, the Lua log gets: `npc_storage_bridge.install: db.storage[<id>] is an object with a metatable, not mirrored` |

Relative to the plugin binder callbacks (the "[Object binders](../binders/#lifecycle-callbacks)" group): `on_reinit` arrives right after the Lua binder's `reinit`, so for objects whose Lua binder creates the entry in `reinit`, it already exists in `on_reinit`, `on_load`, `on_spawn`, and `on_update`, and it is still there in `on_save` and `on_destroy` when going offline. An object without a Lua binder, or whose binder hasn't created the table yet, has no entry: `storage_handle` returns `0`. Check the result instead of relying on the object's class.

## Reading

1. Resolve the field indexes once: `storage_key_index("active_section")` in `on_init`. `-1` means there is no such field in this engine (the plugin is built for a newer list).
2. Get the handle from the object: `storage_handle(id)`. `0` means no entry.
3. Each read is `storage_get(handle, key, &out)`: `0` means the handle is stale or the key is outside the list (`out` = `GWP_T_NIL`), `1` means the value is in `out`.

Value types in `out`:

| `out.type` | When | Where the value is |
|---|---|---|
| `GWP_T_NIL` | the field is not set or is cleared (`st.enemy_id = nil`) | — |
| `GWP_T_BOOL` | Lua `true` / `false` | `u.b` |
| `GWP_T_NUMBER` | any number: Lua numbers are always `double`, and an integer written by the plugin through `GWP_T_INT` is stored and read as `GWP_T_NUMBER` | `u.n` |
| `GWP_T_STRING` | a string; the engine's own copy (not the shared `shared_str` pool), valid until the next write of **this** field or until the object's entry ends — copy it if you need it longer. It is stored by length: `NUL` bytes inside a Lua string are preserved, take the length from `u.s.len` | `u.s` |
| `GWP_T_OBJECT` | Lua put a game object into the field | `u.id` |
| `GWP_T_LUA_REF` | Lua put a table, a vector, or a server object there — the content is not accessible | — |

## Writing

`storage_set(self, handle, key, &value)` writes the field **on both sides**: first into the entry's Lua table (scripts see the value at once, as a plain `st.field`), then into the engine's copy. Allowed types: `GWP_T_NIL` (erases the field), `GWP_T_BOOL`, `GWP_T_INT`, `GWP_T_NUMBER`, `GWP_T_STRING`, `GWP_T_BYTES`. The engine copies a string by the length `u.s.len` (`NUL` bytes inside are preserved), and a string with `u.s.ptr == NULL` counts as `GWP_T_NIL` on both sides. `GWP_T_BYTES` is the same Lua string with arbitrary bytes: it is written as a string and read back as `GWP_T_STRING`. The value's `reserved` field must be `0`. For a `sub.field` field, the `sub` subtable must already exist on the Lua side, otherwise you get `GWP_ERROR_INVALID_STATE`: the engine doesn't create scheme subtables on behalf of scripts.

**The ownership rule.** A plugin writes only its own fields. Scripts don't expect their fields (`active_section`, `enemy_id`, `danger_flag`, ...) to change under them: a write there from a plugin is a way to break the logic, not an API. The free field for a plugin is `plugin_note`: no script writes it, and Lua can read it as `db.storage[id].plugin_note`. A change of `active_section` from a plugin, like one from Lua, puts the object in the queue for a recheck of the native evaluators and GOAP actions.

## storage_handle

```c
GwpStorageHandle storage_handle(GwpObjectId id);
```

The handle of the object's live entry; `GWP_INVALID_STORAGE_HANDLE` (`0`) while there is no entry: before the Lua binder's `reinit`, for an object without a binder, after going offline, and when called from a thread other than the main thread (the log gets: `! [storage] storage_handle called outside the main thread, ignored`).

## storage_valid

```c
int storage_valid(GwpStorageHandle handle);
```

`1` if the handle points to a live entry of the same generation; `0` for `0`, for a stale handle (the entry ended, even if the id already has a new one), and when called from a thread other than the main thread (`! [storage] storage_valid called outside the main thread, ignored`).

## storage_key_index, storage_key_count, storage_key_name

```c
int32_t storage_key_index(const char* key);
uint32_t storage_key_count(void);
const char* storage_key_name(uint32_t key);
```

`storage_key_index` is the field index by name (`"active_section"`, `"meet.gtfo"`); `-1` for `NULL`, an empty string, and a name outside the list. `storage_key_count` is the list length, and `storage_key_name` is the name by index (`NULL` outside the list; the string is static). These three functions don't check the thread and are fine for walking the list at startup.

## storage_get

```c
int storage_get(GwpStorageHandle handle, uint32_t key, GwpValue* out);
```

Reads a mirrored field: `1` and the value in `out`; `0` and `out` = `GWP_T_NIL` if `out == NULL`, the key is outside the list, the handle is `0` or stale, or the call is not from the main thread (`! [storage] storage_get called outside the main thread, ignored`). A bad argument is not written to the log: the function is meant to be called in a hot loop. The value types are in the section "[Reading](#reading)".

## storage_set

```c
GwpResult storage_set(const GwpPlugin* self, GwpStorageHandle handle, uint32_t key, const GwpValue* value);
```

| Return | When |
|---|---|
| `GWP_OK` | written on both sides |
| `GWP_ERROR_NOT_MAIN_THREAD` | called from a thread other than the main thread (`! [storage] storage_set called outside the main thread, ignored`) |
| `GWP_ERROR_INVALID_ARGUMENT` | `self` or `value` is `NULL`; the key is outside the list; `value->reserved != 0` (with `-addon_debug`: `~ [plugin:<id>] storage_set '<field>': the reserved field of the value is <N>, must be 0`); a type that can't be written: a vector, an object, a server object, `LUA_REF`, an array (with `-addon_debug`: `~ [plugin:<id>] storage_set '<field>': only nil, bool, int, number, string and bytes can be written`) |
| `GWP_ERROR_NOT_SUPPORTED` | a value type from the next API version that this engine doesn't know (with `-addon_debug`: `~ [plugin:<id>] storage_set '<field>': unknown value type <N>`); the `sub` subtable is an object with its own metatable, not a bridge proxy: the engine doesn't call its metamethods (with `-addon_debug`: `~ [plugin:<id>] storage_set '<field>': the '<sub>' table of this object has a metatable of its own, not written`) |
| `GWP_ERROR_NOT_FOUND` | the handle is `0` or stale: the object has no entry (the object went offline or there was no entry; with `-addon_debug`: `~ [plugin:<id>] storage_set '<field>': stale handle 0x<handle>`). Get a new handle through `storage_handle` |
| `GWP_ERROR_INVALID_STATE` | the Lua side can't accept the write now: the entry doesn't yet have the `sub` subtable for the key `sub.field`, so the scheme is not initialized (with `-addon_debug`: `~ [plugin:<id>] storage_set '<field>': the scripts have no '<sub>' table for this object yet`); or the script engine was restarted and the entry is from the previous Lua state. Retry later |

The order is: the Lua table first, then the engine's copy. On any refusal, both sides stay as they were. Compare the result with `GWP_OK`: the next version may return a code that is not in your header.
## Lua side: the entry proxy

The `npc_storage_bridge.script` bridge makes every `db.storage[id]` entry a proxy without changing the binders and schemes:

- the entry's fields live in a separate **backing table**; reading `st.field` goes through `__index = backing`, that is, by an ordinary table lookup with no function call;
- writing `st.field = v` goes through `__newindex`: the value is put into backing, and if the key is mirrored, it goes to the engine (`_gw_internal.npc_storage.set`); non-mirrored fields just lie in backing;
- scheme subtables from the list (`st.meet`, `st.danger`, `st.overrides`, ...) are wrapped the same way at the moment of the assignment `st.meet = {}`; replacing or removing a subtable (`st.meet = nil`) zeroes its fields in the engine. Reassigning the same subtable (`st.meet = st.meet`) changes nothing; assigning an already made proxy (removed earlier or a subtable of another object) sends its current fields to the engine, but further writes into another object's proxy go to that object's mirror;
- the proxy is set on the very table the binder created: `self.st` and `db.storage[id]` are one object, as before;
- the plugin's native write goes into backing (a raw `rawset`, the scripts' metamethods are not called) and into the engine, and scripts see it as a plain `st.field`.

Proxy limitations that scripts must know:

- `pairs` / `next` over an entry see an **empty table**: nobody iterates over a single entry, but you can iterate over the `db.storage` map (it is ordinary). To clear an entry, use `_g.empty_table(t)`: it takes the fields from backing (`npc_storage_bridge.backing_of`);
- `rawget` / `rawset` on an entry bypass backing and the mirror: don't use them;
- without the `storage` group in the engine (there is no `_gw_internal.npc_storage` table), the bridge does nothing, and the tables stay ordinary.

Bridge functions for scripts: `npc_storage_bridge.handle(id)` is the live entry's handle as a number (or `nil`), to compare with what the plugin got from `storage_handle`; `npc_storage_bridge.backing_of(t)` is the proxy's backing table (or `nil` for an ordinary table). The engine table `_gw_internal.npc_storage` (`acquire` / `release` / `set` / `keys` / `handle`) is the bridge's internal interface; other scripts don't call it, and it is not an API for addons (see "[Internal Lua names](../versioning/#internal-lua-names)").

## Log messages

| Message | What happened |
|---|---|
| `! [storage] storage_handle called outside the main thread, ignored` (also `storage_valid`, `storage_get`, `storage_set`) | the function was called from a plugin worker thread; the result is `0` / `GWP_ERROR_NOT_MAIN_THREAD` |
| `~ [plugin:<id>] storage_set '<field>': <reason>` | only with `-addon_debug`: a `storage_set` refusal; the reason texts and codes are in the table above |
| `~ [storage] entry of object <id> replaced while live: new generation` | only with `-addon_debug`: the Lua binder assigned `db.storage[id]` again without `db.del_obj`; the old handles are stale |
| `! [storage] npc_storage.<function>: the object id must be a number, got <type>` / `! [storage] npc_storage.<function>: object id <n> is out of range` / `! [storage] npc_storage.acquire: the backing table is missing` | an error inside the Lua bridge (the id is not a number, is not in `0..65534`, or there is no backing table); it doesn't happen in normal operation |
| `npc_storage_bridge.install: db.storage[<id>] is an object with a metatable, not mirrored` | a Lua debug log (`utils.debug`): a class object was put into the map, and this entry has no mirror |
| `! [storage] corrupted field '<field>' (#<index>) of object <id> (generation <g>, live` / `released): <what is violated>. Found by <path> at frame <F>, time <T> ms; the slot was last found clean at frame <F0>, time <T0> ms` and then `! [storage]   field at <address> (offset <offset> in the slot at <slot address>, <size> bytes): type=<type> length=<length> number=0x<double bits> string=<pointer>; raw: <field bytes in hex>` | a mirror field was corrupted by a foreign write to memory: an invariant is broken (a pointer or string length is not under a `STRING` header, a `STRING` without a string, a `bool` that is not `0` / `1`, an `object` that is not an id, an unknown type, and so on). It is checked on a write from Lua and by a plugin, on `storage_get`, at the end of an entry, and on `storage_list`. The field is reset to `nil` (the value in the Lua table is intact, and the mirror gets it on the next write); the window `[F0, F]` is when the corruption happened. The first 32 cases are printed, then `! [storage] 32 corrupted fields reported, further ones are only counted (storage_list)` |

## Console: storage_list

`storage_list` without an argument prints the counters, and `storage_list <id>` prints the mirrored fields of one entry (only the set ones):

```
- [storage] 41 live entries, 110 mirrored key(s), 0 corrupted field(s) found
- [storage] storage_list <id> prints the mirrored fields of one entry
```

```
- [storage] 41 live entries, 110 mirrored key(s), 0 corrupted field(s) found
- [storage] object 1187, generation 3, handle 0x000304a3:
-   active_scheme                        string  'walker'
-   active_section                       string  'walker@home'
-   section_logic                        string  'logic'
-   stype                                number  0
-   activation_time                      number  1273412
-   danger_flag                          bool    0
-   __update_lane                        string  'near'
-   danger.type                          number  4
-   overrides.min_post_combat_time       number  10
-   overrides.max_post_combat_time       number  15
```

The first line shows the live entries, the length of the field list, and how many corrupted fields were found during the session (see `! [storage] corrupted field` in "[Log messages](#log-messages)"); before printing, `storage_list <id>` checks all fields of the entry. The columns are the field name, the type (`bool`, `number`, `string`, `object`, `lua`), and the value: a string in quotes (up to the first `NUL` byte, if there is one inside), a number as `%g` (`bool` is `0` / `1`, `object` is the id), and for `lua`, `(not a scalar)`. For an id without a live entry: `- [storage] object <id> has no live entry`.

## Differences from reading through Lua

| | Lua (`db.storage[id]`) | Plugin API |
|---|---|---|
| addressing | by id: after an id is reused, the table belongs to another object | a handle with a generation: a stale handle reads as "no entry" |
| which fields | all | only mirrored ones (`storage_key_name`); the rest are `GWP_T_LUA_REF` or inaccessible |
| scheme subtables | any | only the listed fields of the listed subtables |
| numbers | `number` | `GWP_T_NUMBER` (double), even if the plugin wrote `GWP_T_INT` |
| a table or object in a field | the value | `GWP_T_LUA_REF` / `GWP_T_OBJECT` (id) |
| iterating fields | `pairs` over an entry is empty (proxy); over the map it works | `storage_key_count` / `storage_key_name` is a list of fields, not entries |
| cost | a table access | a call across the boundary without entering Lua |

## Example

A binder for stalkers: the field indexes are resolved in `on_init`, `on_update` reads the active section and the enemy, and `plugin_note` gets an update counter. There is no wrapper: raw functions through `api()` and `self()` of the `gwp::Plugin` class.

```cpp
#include <gwp/gwp.hpp>

#include <span>
#include <string>
#include <string_view>

class StorageWatch : public gwp::Plugin
{
    // Indexes of mirrored fields: resolved once, -1 means the field is not in this engine.
    int32_t m_active_section = -1;
    int32_t m_enemy_id = -1;
    int32_t m_plugin_note = -1;

    struct Stalkers : gwp::Binder
    {
        StorageWatch* owner = nullptr;
        void on_update(std::span<const GwpBinderUpdate> batch) override
        {
            for (const GwpBinderUpdate& u : batch)
                owner->on_stalker_update(u.id);
        }
    } m_stalkers;

    GwpResult on_init() override
    {
        // The group may be missing from this engine: without it the indexes stay -1 and nothing is read below.
        if (!GWP_API_HAS(api(), storage_set))
        {
            log().warn("storage group is not available");
            return GWP_OK;
        }
        m_active_section = api()->storage_key_index("active_section");
        m_enemy_id = api()->storage_key_index("enemy_id");
        m_plugin_note = api()->storage_key_index("plugin_note");

        m_stalkers.owner = this;
        bind("AI_STL_S", nullptr, m_stalkers);
        return GWP_OK;
    }

    void on_stalker_update(GwpObjectId id)
    {
        // We take the handle for every read: 0 means the entry doesn't exist yet (or anymore), for example for an object without a Lua binder.
        const GwpStorageHandle h = api()->storage_handle(id);
        if (h == GWP_INVALID_STORAGE_HANDLE || m_active_section < 0)
            return;

        GwpValue section;
        if (api()->storage_get(h, static_cast<uint32_t>(m_active_section), &section) && section.type == GWP_T_STRING)
        {
            // The string lives until the next write of this field: enough for a log, to store it - only a copy.
            const std::string_view text(section.u.s.ptr, section.u.s.len);
            if (text.starts_with("combat"))
                log().info("stalker {} in section {}", id, text);
        }

        GwpValue enemy;
        if (m_enemy_id >= 0 && api()->storage_get(h, static_cast<uint32_t>(m_enemy_id), &enemy) &&
            enemy.type == GWP_T_NUMBER)
            log().info("stalker {} enemy {}", id, static_cast<GwpObjectId>(enemy.u.n)); // Lua numbers are double

        if (m_plugin_note < 0)
            return; // the field is not in this list (the mod removed it): nowhere to write
        // plugin_note is the only field a plugin can write without looking at the scripts.
        // Lua will read it as db.storage[id].plugin_note. An integer is saved as a number.
        GwpValue note;
        if (api()->storage_get(h, static_cast<uint32_t>(m_plugin_note), &note) && note.type == GWP_T_NUMBER)
            note = gwp::Value::number(note.u.n + 1.0);
        else
            note = gwp::Value::number(1.0);
        api()->storage_set(self(), h, static_cast<uint32_t>(m_plugin_note), &note);
    }
};

GWP_DEFINE_PLUGIN(StorageWatch)
```

You can hold a handle between frames (for example, put it into the binder state in `on_spawn`). Then `storage_get` itself checks it before reading: `0` means the entry has ended. `storage_valid` is needed when you want to tell "there is no entry" from "the entry changed" without reading a field.

A ready-made sample addon is `GlobalWar/addons/examples/gw_sample_binders`: every 10 seconds it reads `active_section`, `active_scheme`, `enemy_id`, and `meet.gtfo` of one stalker, writes `plugin_note` to it, and checks the value read back.

## Group functions

| Function | Thread | Description |
|---|---|---|
| `storage_handle(id)` | main | the handle of the object's live entry; `0` means no entry |
| `storage_valid(handle)` | main | `1` if the handle points to a live entry of the same generation |
| `storage_key_index(key)` | main | the index of a mirrored field by name; `-1` means not in the list |
| `storage_key_count()` | main | how many mirrored fields there are |
| `storage_key_name(key)` | main | the field name by index; `NULL` outside the list |
| `storage_get(handle, key, out)` | main | read a field: `1` and the value, `0` means a stale handle or a wrong key |
| `storage_set(self, handle, key, value)` | main | write a field on both sides; `GWP_ERROR_INVALID_ARGUMENT`, `GWP_ERROR_NOT_FOUND`, `GWP_ERROR_INVALID_STATE`, `GWP_ERROR_NOT_SUPPORTED`: see above |

Types: `GwpStorageHandle` (`0` = `GWP_INVALID_STORAGE_HANDLE`), the macro `GWP_STORAGE_HANDLE_OBJECT(handle)`.

The functions are in `GwpEngineApi` after `object_class_id`, version 0.1. Group availability check: `GWP_API_HAS(api, storage_set)`.