---
title: "Plugin API: server objects"
description: "Plugin API functions for ALife server objects: reading fields and iteration, spawn, release, teleport, online/offline, kill, offline update hook."
sidebar:
  label: "Server objects"
  order: 60
importedUpdated: 2026-11-18
---

This group is available since version **0.1**.

Every game object has two sides. An **online object** (`game_object` in Lua) exists while the object is near the actor and the level simulates it: it has a position in the scene, animations, a scheduler. The groups "[Game objects](../objects/)" and "[NPC state](../npc/)" work with it. A **server object** of ALife (`alife_object(id)` in Lua: `se_stalker`, `se_monster`, `sim_squad_scripted`, `se_smart_terrain`, ...) exists for as long as the object is in the game — online and offline, on any level. Squads (`sim_squad_scripted`) are server objects only: their members go online.

The functions of this group work with the server side: they read object fields and iterate the registry, create and release objects, move them across the game graph, switch online/offline and kill. For writing to squads and smart terrains, see the group "[Squads and smart terrains](../squads/)"; for the game graph and levels, see "[Game graph, weather and time](../world/)". Both sides share one id: `npc:id()` in Lua equals `alife_object(npc:id()).id`, so ids from events (`GWP_T_OBJECT`), from binders and from `GWP_T_SERVER_OBJECT` (`gwp::EventView::server_object`, the `squad_on_*` events) all work the same way.

This group has no wrappers in `gwp::Plugin`: a plugin calls the raw functions through `api()` (see "[Example](#example)").

## General rules

- An object is looked up in the ALife registry by id. It does not matter whether it is online.
- Without ALife (main menu, loading before the simulation is created), for `GWP_INVALID_OBJECT_ID` and for an id that is not in the registry, functions return the "none" value of their type (`GWP_INVALID_OBJECT_ID` for ids, `0` / `-1` / `INT32_MIN` for the rest — see each function) and write nothing to the log.
- Main thread only. From another thread, the reading functions give the same "none" answer and the line `! [alife] <function> called outside the main thread, ignored`; the modifying ones give `GWP_ERROR_NOT_MAIN_THREAD` and the same line.
- Functions that only read do not take `self`: the answer does not depend on which plugin asks. Only functions that change the game take `self` as the first argument (see "[Changing the game and error codes](../conventions/#changing-the-game-and-error-codes)").

## alife_object_squad

```c
GwpObjectId alife_object_squad(GwpObjectId id);
```

The squad the object belongs to — what Lua keeps in `alife_object(id).group_id` (`get_object_squad(obj)` from `_g.script` is built on it). It works for stalkers and monsters: on the server side they have the `group_id` field.

`GWP_INVALID_OBJECT_ID` — the object is not in a squad (in Lua `group_id == MAX_COUNT_ID_SIZE`), it is not a stalker or a monster (actor, item, the squad itself, smart terrain), or the object does not exist.

## alife_squad_commander

```c
GwpObjectId alife_squad_commander(GwpObjectId squad);
```

The squad commander — `squad:commander_id()` in Lua: the same squad member the engine gives to scripts. The commander is a regular squad member: it can be online (then the `objects` and `npc` groups work with it) or offline.

`GWP_INVALID_OBJECT_ID` — the squad has no members, `squad` is not a squad (for example, the id of an NPC itself), or the object does not exist.

## Pull accessors for squad and server object fields

The other functions of the group read **Lua fields of a server object on demand**. The mod's squads are script classes (`sim_squad_scripted`), and their state lives in Lua fields of the server object. These functions only read (some fields can be written with `alife_field_set`, see "[Fields by whitelist](#fields-by-whitelist-alife_field_get-and-alife_field_set)") and return live values, as fresh as a dot in Lua: about a microsecond per field. An object of a pure C++ class has no Lua fields — the "none" value is returned.

```c
GwpObjectId alife_squad_assigned_target(GwpObjectId squad);   /* squad.assigned_target_id */
GwpObjectId alife_squad_current_target(GwpObjectId squad);    /* squad.current_target_id */
GwpObjectId alife_squad_smart(GwpObjectId squad);             /* squad.smart_id */
int32_t     alife_squad_current_action(GwpObjectId squad);    /* squad.current_action (INT32_MIN = nil) */
GwpObjectId alife_squad_script_target(GwpObjectId squad);     /* get_script_target(): id or nil */
int         alife_squad_always_arrived(GwpObjectId squad);    /* squad.always_arrived */
int         alife_squad_is_monster(GwpObjectId squad);        /* is_squad_monster[squad.player_id] */
int         alife_squad_registered(GwpObjectId squad);        /* squad.registered_in_simultaion */
uint32_t    alife_squad_npc_count(GwpObjectId squad);         /* squad:npc_count() */
uint32_t    alife_squad_members(GwpObjectId squad, GwpObjectId* out, uint32_t max); /* squad:squad_members() */
GwpObjectId alife_object_smart(GwpObjectId id);               /* se_obj.m_smart_terrain_id */
int         alife_object_position(GwpObjectId id, float out_xyz[3]);  /* server position, online or not */
uint32_t    alife_object_game_vertex(GwpObjectId id);         /* m_tGraphID; 0xFFFFFFFF = none */
uint32_t    alife_object_level_vertex(GwpObjectId id);        /* m_tNodeID; 0xFFFFFFFF = none */
int32_t     alife_object_level_id(GwpObjectId id);            /* -1 = none/invalid vertex */
uint32_t    alife_object_class_id(GwpObjectId id, char* out, uint32_t cap);  /* CLASS_ID as text without spaces; full length */
float       alife_smart_arrive_dist(GwpObjectId smart);       /* smart.arrive_dist; -1.f = none */
uint32_t    alife_smart_owner(GwpObjectId smart, char* out, uint32_t cap);  /* smart.owning_faction; full length, 0 = nil */
uint32_t    alife_smart_targets(GwpObjectId smart, GwpObjectId* out, uint32_t max); /* keys of smart.target_smarts; full count */
int         alife_smart_global_position(GwpObjectId smart, float out_xyz[3]); /* smart.global_position; 0 = nil */
```

Conventions: the "none" value for the answer type is `GWP_INVALID_OBJECT_ID` / `0` / `-1` / `INT32_MIN` (as stated for each function). `alife_squad_script_target` **calls a Lua method** on every access, without a cache: the number of calls affects the shared `math.random` stream of the save, and the consumer must keep parity with the Lua mode (an example is the native evaluator `reached_task_location` in `gw_npc`, TTL 0). A method error gives the answer `GWP_INVALID_OBJECT_ID` and the line `! [alife] alife_squad_script_target: get_script_target: <error text>`.

`alife_object_class_id` has the same form as `object_class_id` of an online object (group "[Game objects](../objects/#object_class_id)"), but for a server object, online or offline. It is the stable class id (`CLASS_ID`) as text — `"SMRTTRRN"` / `"ON_OFF_S"` / `"S_ACTOR"` — not the name of the script class (the names are closed inside object_factory, and the class id is what lies in saves):

- the text is up to 8 characters **without padding spaces**: the engine stores the class id as 8 bytes and pads
  short ones with spaces (`"S_ACTOR "`), the function cuts them off (`"S_ACTOR"`) — compare with the name without spaces;
- the text is copied to `out` with a terminating zero and truncated to `cap - 1` characters;
- the result is the **full length** of the text without the zero, even if `out` is too small; `0` — the object does not exist (`out` then holds `""`);
- `out` may be `NULL` (with `cap = 0`) — only to get the length;
- a buffer of `GWP_CLASS_ID_SIZE` (9 bytes) holds any class id with the zero, so you do not need to ask for the length beforehand.

```cpp
// Squads, smart terrains and other server objects differ by class id: it is the same one stored in the save.
// GWP_CLASS_ID_SIZE holds any class id with the terminating zero - no truncation.
char cls[GWP_CLASS_ID_SIZE];
if (m_api->alife_object_class_id(id, cls, sizeof(cls)) == 0)
    return; // the object is already gone from the ALife registry
// Compare with the text without spaces: "ON_OFF_S" is a squad (sim_squad_scripted).
const bool is_squad = std::strcmp(cls, "ON_OFF_S") == 0;
```

This is how the `reached_task_location` evaluator of the `gw_npc` plugin counts.

### Smart terrain fields: owner, targets, global position

Three readers of Lua fields of a smart terrain (`se_smart_terrain`, class id `SMRTTRRN`), written by `sim_smart.script`. A smart terrain is looked up as a server object, online or not. For an object that is not a smart terrain of the script class, and for a missing object, the answer is the "none" value of the function.

- `alife_smart_owner` — `smart.owning_faction`, the owner faction (`"stalker"`, `"dolg"`, ...). For a smart terrain without an owner, Lua stores the string `"none"` (`sim_smart.reset_owner`) — the function returns the text `"none"` as is. Before the first update of the smart terrain the field is `nil` — the answer is `0` and `""` in `out`. Scripts read it as `smart.owning_faction or "none"`, so for a plugin `0` and `"none"` mean the same: no owner. The text is copied to `out` with a terminating zero and truncated to `cap - 1`; the result is the full length (`out = NULL`, `cap = 0` — length only).
- `alife_smart_targets` — the keys of the table `smart.target_smarts` (`{[smart id] = true}`, filled by `sim_smart.set_targets`): only numeric keys in the object id range (0..65534) with a Lua-truthy value, in ascending id order (Lua `pairs` has no order, and a plugin needs the same answer every time). No more than `max` are written to `out`, and the result is the full number of targets (`out = NULL`, `max = 0` — count only). The counter `smart.target_smart_count` is not read separately: `set_targets` recalculates it itself.
- `alife_smart_global_position` — `smart.global_position`: the position of the smart terrain in the shared space of all levels (the server position plus the level offset from `sim_tables.level_offsets`, `sim_smart.get_smart_global_position`). `1` and the vector in `out_xyz`; `0` and `out_xyz` untouched while the field is `nil` (before the first update of the smart terrain).

```c
#include <gwp/gwp_api.h>
#include <string.h>

/* A piece of target scoring in the spirit of gm_find_tardets_for_smarts.find_targets: how interesting
   the smart terrain `other` is as a target for the smart terrain `smart`. Returns 0 if other is not suitable, otherwise a weight (more is better). */
static float score_target(const GwpEngineApi* api, GwpObjectId smart, GwpObjectId other)
{
    char owner[64];
    float a[3], b[3];
    float dx, dy, dz, dist_sqr, priority;
    GwpObjectId targets[64];
    uint32_t count, i;

    /* The functions were added to the end of GwpEngineApi: an engine without them will not fill the slots, so
       first check for the last of the three (GWP_API_HAS compares the size of the engine table) */
    if (!GWP_API_HAS(api, alife_smart_global_position))
        return 0.f;

    /* Owner. 0 - the field is still nil (the smart terrain was not updated) or this is not a smart terrain; for scripts this is also "none",
       so we reduce both cases to one text. The 64-byte buffer is larger than any faction name;
       if a name did not fit, the text would be truncated to 63 characters, and the result would show the full length */
    if (api->alife_smart_owner(other, owner, sizeof(owner)) == 0)
        strcpy(owner, "none");
    priority = strcmp(owner, "none") == 0 ? 2.f : 1.f; /* a free smart terrain is easier to capture */

    /* The global position appears on the first update of the smart terrain. In this case Lua itself calls
       get_smart_global_position; without it a plugin cannot compute the distance and just skips the smart terrain */
    if (!api->alife_smart_global_position(smart, a) || !api->alife_smart_global_position(other, b))
        return 0.f;

    /* other already targets us - we answer it: a priority bonus (other.target_smarts[smart.id] in Lua).
       set_targets keeps fewer than 10 targets, a buffer of 64 is enough; if there were more targets, the buffer
       would hold the first 64 ids in ascending order, and count would show the full number */
    count = api->alife_smart_targets(other, targets, 64);
    for (i = 0; i < count && i < 64; ++i)
    {
        if (targets[i] == smart)
        {
            priority += 7.f;
            break;
        }
    }

    /* Squared distance, like distance_to_sqr in Lua: no root is needed for comparison */
    dx = a[0] - b[0];
    dy = a[1] - b[1];
    dz = a[2] - b[2];
    dist_sqr = dx * dx + dy * dy + dz * dz;
    return priority / (dist_sqr + 1.f); /* +1: a smart terrain against itself or coinciding points do not divide by 0 */
}
```

This is how the native `find_targets` of the `gw_eoc` plugin looks for targets.

### Squad in the simulation: alife_squad_registered

```c
int alife_squad_registered(GwpObjectId squad);
```

`squad.registered_in_simultaion` (the field name is as in scripts, with the typo) with Lua truthiness: `1` — the squad is accounted for by the simulation, `0` — the field is `nil` or `false`. The field is set by `init_squad` in the `sim_squad_scripted` constructor (except for squads with the faction `"trader"` and `"monster"` at that moment), written by `sim_squad` and `sim_brain`, cleared by `remove_squad`; it does not go into the save. All garrison counters of `sim_smart` (`npc_count`, `squad_count`, `get_squad_count_without_unique`, ...) skip squads without this flag, so a native counter must check it the same way. `0` also for an object that does not exist, one that is not a squad (class id `ON_OFF_S`), and for a squad of a pure C++ class.

The value is live: the function reads the field on every call, and a plugin must not cache it — there is no event for its change.

```c
#include <gwp/gwp_api.h>
#include <string.h>

/* How many fighters the faction `faction` has in passive squads from the list `squads` - the same as
   sim_smart.npc_count(faction) counts over the squads of a smart terrain: the squad is in the simulation, current_action == 1
   (stands in the smart terrain) and its faction matches. Returns 0 if the engine is old. */
static uint32_t passive_npc_count(const GwpEngineApi* api, const GwpObjectId* squads, uint32_t count,
    const char* faction)
{
    char community[64];
    uint32_t total = 0, i;

    /* alife_squad_registered is the last slot of the table: an engine without it will not fill the slot,
       so before the first call we check that the engine table contains it */
    if (!GWP_API_HAS(api, alife_squad_registered))
        return 0;

    for (i = 0; i < count; ++i)
    {
        /* Lua does not count a squad outside the simulation (for example, a trader or a squad after remove_squad) */
        if (!api->alife_squad_registered(squads[i]))
            continue;
        /* current_action: 1 - stands in the smart terrain, 0 - goes to the target, INT32_MIN - nil (no action yet) */
        if (api->alife_squad_current_action(squads[i]) != 1)
            continue;
        /* squad_community reads squad_community_by_behaviour[player_id] without calling Lua; 0 - not a squad or
           player_id has no faction. 64 bytes is larger than any faction name */
        if (api->squad_community(squads[i], community, sizeof(community)) == 0 ||
            strcmp(community, faction) != 0)
            continue;
        total += api->alife_squad_npc_count(squads[i]); /* squad:npc_count() */
    }
    return total;
}
```

This is how garrisons are counted in the `gw_eoc` plugin.

### Many squads in one call: alife_squads_state

```c
typedef struct GwpSquadState
{
    uint32_t size;          /* input (first element): the plugin's sizeof(GwpSquadState); output: how many bytes the engine filled */
    uint32_t found;         /* 1 - the squad is in ALife; 0 - no object or not a squad: the other fields are "none" */
    int32_t level_id;       /* GWP_SQUAD_STATE_LEVEL: like alife_object_level_id; -1 - none */
    uint32_t npc_count;     /* GWP_SQUAD_STATE_NPC_COUNT: like alife_squad_npc_count; 0 - none */
    int32_t current_action; /* GWP_SQUAD_STATE_ACTION: like alife_squad_current_action; INT32_MIN - nil or none */
    int32_t registered;     /* GWP_SQUAD_STATE_REGISTERED: like alife_squad_registered (1 / 0) */
} GwpSquadState;

GwpResult alife_squads_state(const GwpObjectId* ids, uint32_t count, GwpSquadState* out, uint32_t stride,
    uint32_t fields);
```

The same fields as the accessors above, but for many squads in one call. Each accessor separately looks up the object in the ALife registry and casts it to its class (Lua fields also need a cast to a Lua object); when walking thousands of squads this is expensive. `alife_squads_state` does **one** lookup, one cast and one access to the Lua object per squad (only if a Lua field is requested). It is needed where a plugin walks all squads on every tick (this is how `gw_eoc` counts levels).

- `out[i]` is the state of `ids[i]`. Elements lie `stride` bytes apart: for a plain array `stride =
  sizeof(GwpSquadState)`, for your own structure whose first field is `GwpSquadState`, its `sizeof`.
- `fields` — which fields to read (the `GWP_SQUAD_STATE_*` bits). A field that was not requested holds its "none" value. The cheap fields without
  Lua are `LEVEL` and `NPC_COUNT`; `ACTION` and `REGISTERED` read Lua fields of the squad (one table read per field).
- Each field is **exactly the answer of its accessor** for the squad (the same rules for `nil`, Lua truthiness and an invalid vertex).
  If the object does not exist or is not a squad (class id is not `ON_OFF_S`), `found = 0`, all fields are "none", and the call goes on.
- The structure size works as in other structures with `size`: the plugin writes its `sizeof(GwpSquadState)` **into the first element**,
  the engine fills `min(size, its own sizeof)` bytes in each element and writes that number into the `size` of each element. A plugin
  built with a longer structure (fields of a future version) sees from `size` that the tail is not filled.
- It changes nothing and does not call Lua (it only reads fields), so the order of the call relative to other reads does not matter.

Codes (on an error nothing is written):

| Code | When |
|---|---|
| `GWP_OK` | all `count` elements are filled; `count = 0` — nothing to do |
| `GWP_ERROR_NOT_SUPPORTED` | `fields` has an unknown bit (a field of a later version) |
| `GWP_ERROR_INVALID_ARGUMENT` | `ids` or `out` is `NULL`; `out[0].size` is smaller than the `size` and `found` fields (8 bytes); `stride` is smaller than `out[0].size` |
| `GWP_ERROR_INVALID_STATE` | no ALife (main menu, loading before the simulation is created) |
| `GWP_ERROR_NOT_MAIN_THREAD` | called not from the main thread (and the line `! [alife] alife_squads_state called outside the main thread, ignored`) |

```cpp
#include <gwp/gwp_api.h>

#include <unordered_map>
#include <vector>

// How many fighters go to a target (current_action == 0) on each level - over the list of squads `squads`.
// New engine: one alife_squads_state call for the whole list. Old engine: one accessor per field, as before.
std::unordered_map<int32_t, uint32_t> moving_npc_by_level(const GwpEngineApi* api,
    const std::vector<GwpObjectId>& squads)
{
    std::unordered_map<int32_t, uint32_t> result;
    // The function was added to the end of GwpEngineApi: an engine older than it will not fill the slot, so first check
    // the size of the engine table (GWP_API_HAS). Without it - the old path: three object lookups per squad
    if (!GWP_API_HAS(api, alife_squads_state))
    {
        for (const GwpObjectId squad : squads)
        {
            const int32_t level = api->alife_object_level_id(squad);
            if (level >= 0 && api->alife_squad_current_action(squad) == 0)
                result[level] += api->alife_squad_npc_count(squad);
        }
        return result;
    }
    if (squads.empty())
        return result;

    // Keep the array outside the tick loop (here it is local for brevity): allocating memory on every tick costs more
    // than the call itself. The plugin's structure size goes into the first element: the engine fills no more than that many bytes
    std::vector<GwpSquadState> states(squads.size());
    states[0].size = sizeof(GwpSquadState);
    // Only the needed fields: registered is not needed - it would cost an extra Lua read per squad
    const uint32_t fields = GWP_SQUAD_STATE_LEVEL | GWP_SQUAD_STATE_NPC_COUNT | GWP_SQUAD_STATE_ACTION;
    if (api->alife_squads_state(squads.data(), static_cast<uint32_t>(squads.size()), states.data(),
            sizeof(GwpSquadState), fields) != GWP_OK)
        return result; // no game, another thread or an argument error: nothing was written

    for (const GwpSquadState& state : states)
    {
        // found = 0 (the squad is already removed) gives level_id = -1 - a separate found check is not needed here
        if (state.level_id >= 0 && state.current_action == 0)
            result[state.level_id] += state.npc_count;
    }
    return result;
}
```

## Fields by whitelist: alife_field_get and alife_field_set

```c
GwpResult alife_field_get(GwpObjectId id, uint32_t field, GwpValue* out);
GwpResult alife_field_set(const GwpPlugin* self, GwpObjectId id, uint32_t field, const GwpValue* value);
```

Shared access to Lua fields of squads (`sim_squad_scripted`, class id `ON_OFF_S`) and smart terrains (`se_smart_terrain`, `SMRTTRRN`) instead of a separate function for every field. A field is given by a `GWP_FIELD_*` number: the number determines the Lua field name, its type and the object class. Numbers are never reused, new versions only add them: a new field is a new constant, not a new table slot.

- **Read** — like a dot in Lua (about a microsecond), for an online object or not. The value is live: a plugin must not cache it, there are no events for changes of these fields.
- **Write** — only for fields marked rw, and it is a **pure assignment** `squad.field = value`: no Lua function of the mod is called, nothing else changes, and scripts see the new value on the next read. So only fields where the assignment in Lua is the whole change are writable. Fields with side effects are read-only: the owner of a smart terrain is changed by the Lua functions `sim_smart.set_owner` / `reset_owner` (the field, the map mark, the owner state of the `gw_eoc` plugin — the export `gw_eoc.smart_owner_set` and the event `gw_eoc_smart_owner_changed`; the news and priorities — `sim_smart.apply_owner`; they are called through `script_call`), the smart terrain of a squad — `squad_assign_smart` (group "[Squads and smart terrains](../squads/)"), the registration in the simulation — the `sim_squad` functions; `idle_time` and `max_population` come from ltx.

| Constant | Lua field | Class | Value type | Access | What it is |
|---|---|---|---|---|---|
| `GWP_FIELD_SQUAD_SCRIPTED_TARGET` (1) | `scripted_target` | squad | `GWP_T_STRING` | rw | scripted target: `"actor"`, a smart terrain name or `""`; read by `get_script_target` |
| `GWP_FIELD_SQUAD_ARRIVE_TIME` (2) | `arrive_time` | squad | `GWP_T_INT`, game ms | rw | when the squad arrived (CTime in Lua); not saved |
| `GWP_FIELD_SQUAD_WAIT_TIME` (3) | `wait_time` | squad | `GWP_T_NUMBER`, game seconds | rw | how long to wait after arrival (`math.random(10, 60)`) |
| `GWP_FIELD_SQUAD_ASSIGNED_TARGET` (4) | `assigned_target_id` | squad | `GWP_T_SERVER_OBJECT` | rw | the assigned target (smart terrain, squad, actor) |
| `GWP_FIELD_SQUAD_COMBAT_TARGET` (5) | `combat_target_id` | squad | `GWP_T_SERVER_OBJECT` | rw | the enemy of the offline fight (`sim_combat_manager`) |
| `GWP_FIELD_SQUAD_CURRENT_ACTION` (6) | `current_action` | squad | `GWP_T_INT` | rw | `0` — goes to the target, `1` — stands at it; `nil` — no action |
| `GWP_FIELD_SMART_TARGETS` (7) | `target_smarts` | smart terrain | `GWP_T_ARRAY` of `GWP_T_SERVER_OBJECT` | rw | attack targets `{[smart id] = true}` (`sim_smart.set_targets`) |
| `GWP_FIELD_SMART_MAX_POPULATION` (8) | `max_population` | smart terrain | `GWP_T_NUMBER` | r | the squad limit of the smart terrain (from `simulation_objects_props.ltx`) |
| `GWP_FIELD_SQUAD_CURRENT_TARGET` (9) | `current_target_id` | squad | `GWP_T_SERVER_OBJECT` | rw | the target the squad stands at |
| `GWP_FIELD_SQUAD_LATEST_TARGET` (10) | `latest_target_id` | squad | `GWP_T_SERVER_OBJECT` | rw | the last assigned target (`generic_update`) |
| `GWP_FIELD_SQUAD_STAY_TIME` (11) | `stay_time` | squad | `GWP_T_INT`, game ms | rw | since when the squad has stood at the target (CTime in Lua) |
| `GWP_FIELD_SQUAD_IDLE_TIME` (12) | `idle_time` | squad | `GWP_T_NUMBER`, game seconds | r | how long to stand at the target (ltx or random at creation) |
| `GWP_FIELD_SQUAD_LOCKED` (13) | `__lock` | squad | `GWP_T_BOOL` | rw | `generic_update` no longer looks for a target (set when there is no target) |
| `GWP_FIELD_SQUAD_REGISTERED` (14) | `registered_in_simultaion` | squad | `GWP_T_BOOL` | r | the squad is accounted for by the simulation (like `alife_squad_registered`, but `nil` and `false` are told apart) |
| `GWP_FIELD_SQUAD_SMART` (15) | `smart_id` | squad | `GWP_T_SERVER_OBJECT` | r | the smart terrain of the squad; changed by `squad_assign_smart` |
| `GWP_FIELD_SQUAD_DISABLED` (16) | `disabled` | squad | `GWP_T_BOOL` | r | the squad is switched off from the simulation (the level is not linked to the actor's level) |
| `GWP_FIELD_SMART_OWNER` (17) | `owning_faction` | smart terrain | `GWP_T_STRING` | r | the owner faction, `"none"` — no owner (like `alife_smart_owner`) |
| `GWP_FIELD_SMART_DISABLED` (18) | `disabled` | smart terrain | `GWP_T_BOOL` | r | the smart terrain is switched off |
| `GWP_FIELD_SQUAD_RUSH_TO_TARGET` (19) | `rush_to_target` | squad | `GWP_T_BOOL` | rw | fighters run to the target (`sim_squad` sets `current_action == 0`; read by `xr_reach_task` and dialogs) |
| `GWP_FIELD_SQUAD_PROTECT` (20) | `protect` | squad | `GWP_T_BOOL` | rw | the squad is sent to protect the target; on arrival Lua sets `nil` |
| `GWP_FIELD_SQUAD_DIST_TO_ACTOR` (21) | `dist_to_actor` | squad | `GWP_T_NUMBER`, meters | rw | the distance to the actor, updated by the squad update; read by quests (`task_functor`) and `get_help_target_id` |
| `GWP_FIELD_SQUAD_META_COMBAT_SMART` (22) | `meta_combat_smart_id` | squad | `GWP_T_SERVER_OBJECT` | rw | the smart terrain of a meta fight with a packed garrison (`sim_offline_control`); `nil` — no fight |

**Read** (`alife_field_get`):

- `nil` in Lua — `GWP_T_NIL` and `GWP_OK`.
- A value of another type (an id field holds a string, a time field holds a number) — also `GWP_T_NIL`, and the line
  `! [alife] alife_field_get: field <number> (<name>) of object <id> holds a Lua <type>, answered as nil (logged once)` is written to the log once per field.
- An id is a Lua number `0..65534` without a fractional part (`0` is the actor, a valid id).
- Time is a Lua CTime converted to game milliseconds: the same scale as `game_time_ms` (group
  "[Timers](../timers/)"). `diffSec` from Lua is
  `(game_time_ms() - value) / 1000.0`.
- The string and the array elements live until the next `alife_field_get` call (from any plugin): copy them if you need them longer.
- `GWP_FIELD_SMART_TARGETS` — the keys of the table with a Lua-truthy value, only object ids, in ascending order (like `alife_smart_targets`), no more than 4096; an empty table is an array of 0 elements.

**Write** (`alife_field_set`):

| Field type | What is accepted | `GWP_T_NIL` |
|---|---|---|
| string | `GWP_T_STRING` up to 1 MiB (`ptr = NULL`, `len = 0` — also `nil`) | `nil` |
| time | `GWP_T_INT` ≥ 0, game ms: a new CTime is put into the field | `nil` |
| number | `GWP_T_NUMBER` (finite) or `GWP_T_INT` | `nil` |
| id | `GWP_T_SERVER_OBJECT` or `GWP_T_OBJECT` with the id of an object that exists in ALife | `nil` |
| `current_action` | `GWP_T_INT` `0` or `1` | `nil` |
| boolean | `GWP_T_BOOL` | `nil` |
| `target_smarts` | `GWP_T_ARRAY` of up to 4096 smart terrain ids that exist in ALife (repeats are allowed) | the table is cleared |

`target_smarts` is changed **in place**: exactly the array keys with the value `true` stay in the same table. Other
Lua code may hold a reference to this table, and `sim_smart.set_targets` walks it without a `nil` check, so the field
never becomes `nil`. If there is no table yet (the smart terrain was not updated), a new one is created.

**Codes** (both functions):

| Code | When |
|---|---|
| `GWP_ERROR_NOT_SUPPORTED` | an unknown field number (a field of a later version) |
| `GWP_ERROR_ACCESS_DENIED` | writing a read-only field |
| `GWP_ERROR_NOT_FOUND` | no object with this id in ALife (and `GWP_INVALID_OBJECT_ID`) |
| `GWP_ERROR_INVALID_ARGUMENT` | an object of another class (a squad field on a smart terrain) or of a pure C++ class (no Lua fields); `out` / `value` is `NULL`; a value of the wrong type or out of range; a non-zero `reserved` |
| `GWP_ERROR_INVALID_STATE` | no game; for writing also inside `server_object_on_register` / `_on_unregister` and in a binder `on_save` while saving (the same ban as for the other modifying functions of the group, see "[Registration events](#registration-events)") |
| `GWP_ERROR_CRASHED` | the assignment in Lua raised an error (the line in the log is `! [plugin:<id>] alife_field_set: field ...`) |
| `GWP_ERROR_NOT_MAIN_THREAD` | called not from the main thread |

With `-addon_debug`, every rejected write logs the reason: `~ [plugin:<id>] alife_field_set: <reason>`.

```cpp
#include <gwp/gwp.hpp>

// A piece of a native squad update: the squad reached the assigned target. Lua does the same in
// sim_squad_scripted:specific_update - current_target_id = assigned_target_id, current_action = 1,
// stay_time = game.get_game_time(). Here these are three pure field assignments: no Lua function is called,
// so everything that goes alongside in Lua (on_after_reach of the smart terrain) the plugin does itself or calls through script_call.
// Returns false if the engine is old or the squad is already gone.
static bool mark_arrived(const GwpEngineApi* api, const GwpPlugin* self, GwpObjectId squad)
{
    // The functions were added to the end of GwpEngineApi: an engine without them will not fill the slots
    if (!GWP_API_HAS(api, alife_field_set))
        return false;

    // Read the assigned target. GWP_T_NIL - no target (the field is nil): the squad has nowhere to "arrive"
    GwpValue target{};
    if (api->alife_field_get(squad, GWP_FIELD_SQUAD_ASSIGNED_TARGET, &target) != GWP_OK ||
        target.type != GWP_T_SERVER_OBJECT)
        return false;

    // current_target_id = assigned_target_id: the same value, the same type GWP_T_SERVER_OBJECT
    if (api->alife_field_set(self, squad, GWP_FIELD_SQUAD_CURRENT_TARGET, &target) != GWP_OK)
        return false; // INVALID_STATE - inside a registry or save event: try again on the next update

    // current_action = 1 (stands at the target). Any other number - INVALID_ARGUMENT
    GwpValue action{};
    action.type = GWP_T_INT;
    action.u.i = 1;
    api->alife_field_set(self, squad, GWP_FIELD_SQUAD_CURRENT_ACTION, &action);

    // stay_time = now. A new CTime goes into the field: Lua later compares it with idle_time through diffSec
    GwpValue stay{};
    stay.type = GWP_T_INT;
    stay.u.i = static_cast<int64_t>(api->game_time_ms());
    api->alife_field_set(self, squad, GWP_FIELD_SQUAD_STAY_TIME, &stay);
    return true;
}

// Whether the wait at the target has elapsed (the condition of sim_squad_scripted:generic_update: stay_time + idle_time).
// No stay_time (nil) - the squad has not stood yet: the wait has not started, we treat it as elapsed, like Lua.
static bool stay_elapsed(const GwpEngineApi* api, GwpObjectId squad)
{
    GwpValue stay{}, idle{};
    if (api->alife_field_get(squad, GWP_FIELD_SQUAD_STAY_TIME, &stay) != GWP_OK || stay.type != GWP_T_INT)
        return true;
    if (api->alife_field_get(squad, GWP_FIELD_SQUAD_IDLE_TIME, &idle) != GWP_OK || idle.type != GWP_T_NUMBER)
        return true;
    // diffSec in Lua = (now - stay_time) in seconds; both values are in game milliseconds
    const double waited_s = static_cast<double>(api->game_time_ms() - static_cast<uint64_t>(stay.u.i)) / 1000.0;
    return waited_s >= idle.u.n;
}
```

```cpp
// Attack targets of a smart terrain: read, remove one, write back (what set_targets does with
// smart.target_smarts[id] = nil). The table is changed in place: references to it in Lua stay valid.
static void drop_target(const GwpEngineApi* api, const GwpPlugin* self, GwpObjectId smart, GwpObjectId target)
{
    GwpValue targets{};
    if (api->alife_field_get(smart, GWP_FIELD_SMART_TARGETS, &targets) != GWP_OK || targets.type != GWP_T_ARRAY)
        return; // not a smart terrain, no game, or no table yet (the smart terrain was not updated)

    // The elements of the answer live until the next alife_field_get: copy them before calling anything else
    GwpValue kept[64];
    uint32_t count = 0;
    for (uint32_t i = 0; i < targets.u.a.count && count < 64; ++i)
    {
        if (targets.u.a.items[i].u.id != target)
            kept[count++] = targets.u.a.items[i]; // GWP_T_SERVER_OBJECT, reserved = 0
    }

    // Array: every element is the id of a smart terrain that exists in ALife, otherwise the whole write is rejected (INVALID_ARGUMENT)
    GwpValue value{};
    value.type = GWP_T_ARRAY;
    value.u.a.items = count ? kept : nullptr;
    value.u.a.count = count;
    api->alife_field_set(self, smart, GWP_FIELD_SMART_TARGETS, &value);
}
```

## Offline update hook: alife_update_hook_*

```c
typedef int (*GwpAlifeUpdateFn)(void* user, GwpObjectId id, uint32_t phase);

GwpUpdateHookId alife_update_hook_register(const GwpPlugin* self, const char* class_id, GwpAlifeUpdateFn fn,
    void* user, uint32_t mode);
GwpResult alife_update_hook_set_mode(const GwpPlugin* self, GwpUpdateHookId hook, uint32_t mode);
GwpResult alife_update_hook_unregister(const GwpPlugin* self, GwpUpdateHookId hook);
```

A plugin takes over the **offline update** of all squads (`class_id = "ON_OFF_S"`) or all smart terrains (`"SMRTTRRN"`) — the one that the ALife scheduler (`CALifeScheduleRegistry`) performs in turn for offline objects. Without a hook, the scheduler calls the virtual `update()` of the object: the luabind wrapper calls the Lua update of the class (`sim_squad_scripted:update` / `se_smart_terrain:update`), and that first of all calls the C++ update of the class (`cse_alife_online_offline_group.update(self)`: the brain and position of the squad; for a smart terrain the C++ update is empty). The hook does not see online objects: an online smart terrain is updated by the Lua binder, and an online squad is not updated by the scheduler at all.

| Mode | What happens on an object update |
|---|---|
| `GWP_UPDATE_LUA` (0) | as without a hook: the Lua update, `fn` is not called. The hook is registered but costs nothing |
| `GWP_UPDATE_NATIVE` (1) | `fn(id, GWP_UPDATE_PHASE_QUERY)`: the answer `GWP_UPDATE_HANDLE` (1) — the C++ update of the class, then `fn(id, GWP_UPDATE_PHASE_RUN)`, the Lua update is **not run**; any other answer (`GWP_UPDATE_FALLBACK` (0), garbage, a crash of `fn`) — the normal Lua update |
| `GWP_UPDATE_SHADOW` (2) | the normal Lua update, then `fn(id, GWP_UPDATE_PHASE_SHADOW)`: the plugin only watches (checks its own decision against Lua) |

Rules:

- **One hook per class** (for all plugins at once): a second `alife_update_hook_register` for the same class is rejected. Stalkers and monsters are not supported: they have no Lua update that could be replaced.
- **The QUERY answer — by names only.** The update is taken only by `GWP_UPDATE_HANDLE` (1); everything else, including 0 and an unfilled answer, is `GWP_UPDATE_FALLBACK` (0). Return and compare the names, not `0` / `1` and not truthiness: this way a bug in a plugin hands the update to Lua instead of taking it.
- **QUERY changes nothing** — it only decides "take / do not take". The work goes in the RUN phase, which comes after the C++ update of the class (the position and brain of the squad are fresh).
- **A squad without fighters** in `NATIVE` mode always gets the Lua update, `fn` is not asked: Lua itself releases the empty squad (`remove_squad`) or skips the already released one (`__gw_released`).
- **Frame budget.** `fn` runs inside the pass of the ALife scheduler and its frame budget: the time of `fn` is counted the same way the time of the Lua update was counted before, and a heavy `fn` will reduce the number of objects per frame. Keep QUERY cheap (a decision from your own data, no Lua calls). An object released in this update is deleted after the pass: its id in `fn` is still valid, but API functions already answer "no object" for it.
- **Crash.** `fn` is called under the same protection as event handlers and binders: a crash stops the whole plugin (its hooks are removed, objects get the Lua update again). The object on which QUERY crashed gets the Lua update this time; a crashed RUN leaves the object without the rest of the update this time (the C++ part is already done).
- **A mode change from `fn`** applies from the next update. A hook removed in QUERY is not called again: the object gets the Lua update.
- **Without a hook the cost is the same as before**: the scheduler checks one counter of active hooks (the `NATIVE` and `SHADOW` modes); a hook in `LUA` mode also costs nothing.
- **Thread.** `fn` is called on the game logic thread (see "[Threads](../conventions/#threads)"), from the pass of the ALife scheduler. API functions from `fn` follow the usual main thread rules.
- **Time skip.** While the engine catches up with offline movement after a clock jump (sleep, fast travel, `game_time_advance`; see "[Time skip](../world/#skipping-time-catching-up-in-steps)"), on every step-tick it calls the C++ update of every offline squad itself, **without a hook and without the Lua update of the class**: `fn` is not called in the steps, and smart terrains are not updated. A plugin that took the update (`NATIVE`) does its part of the work for the skip itself — in the handler of the event `alife_on_time_skip_step` on a step with `tick = true` (this is what `gw_eoc` does). After the catch-up, the hook is called again in the scheduler's turn.
- **A squad that just went offline** gets an update right away, in the nearest part of the ALife pass, not in its own turn (which would come in tens of seconds): the hook is called in this update as usual.

Codes and refusals:

| Function | Refusal | When |
|---|---|---|
| `alife_update_hook_register` | `GWP_INVALID_UPDATE_HOOK_ID` and the line `! [plugin:<id>] alife_update_hook_register: ...` | `fn == NULL` (`no function`); the class is not `ON_OFF_S` / `SMRTTRRN` (`class '<class>' is not supported`); the class is taken (`class <class> is taken by addon '<id>'`); an unknown mode or flag bit (`unknown mode` / `a flag bit in mode`; `GWP_MODE_FLAGS_MASK`, as in "[NPC scheduler](../goap/#the-mode-argument-mode-and-flags)"). `self == NULL` is also a refusal, with the line `! [alife] alife_update_hook_register called without the plugin handle (self), ignored` |
| `alife_update_hook_set_mode` | `GWP_ERROR_NOT_FOUND` / `GWP_ERROR_ACCESS_DENIED` / `GWP_ERROR_NOT_SUPPORTED` | no such hook / a hook of another plugin / an unknown mode or flag bit |
| `alife_update_hook_unregister` | `GWP_ERROR_NOT_FOUND` / `GWP_ERROR_ACCESS_DENIED` | no such hook / a hook of another plugin |

Registration and a mode change write to the log `* [plugin:<id>] alife update hook #<n>: class <class>, mode <mode>` and `... mode <was> -> <now>`. A call not from the main thread is a refusal (`GWP_INVALID_UPDATE_HOOK_ID` / `GWP_ERROR_NOT_MAIN_THREAD`) with the line `! [plugin:<id>] [alife] <function> called outside the main thread, ignored`; `set_mode` / `unregister` without `self` give `GWP_ERROR_INVALID_ARGUMENT`. The hook counters (`queries`, `handled`, `fallbacks`, `shadows`, the time of `fn`) are printed by the console command `callback_list`.

```cpp
#include <gwp/gwp.hpp>

// A native offline update of a smart terrain: the plugin itself does what se_smart_terrain:update did
// for an offline smart terrain, and returns to Lua only what it cannot know.
class SmartUpdate : public gwp::Plugin
{
    GwpUpdateHookId m_hook = GWP_INVALID_UPDATE_HOOK_ID;

    GwpResult on_init() override
    {
        // The hook is at the end of GwpEngineApi: an old engine does not have it, and then the old Lua update works
        if (!GWP_API_HAS(api(), alife_update_hook_unregister))
            return GWP_OK;
        // SHADOW first: Lua works as before, the plugin checks its decisions against Lua in the log.
        // Switch to NATIVE by your own cvar, without a restart (alife_update_hook_set_mode)
        m_hook = api()->alife_update_hook_register(self(), "SMRTTRRN", &SmartUpdate::thunk, this, GWP_UPDATE_SHADOW);
        if (m_hook == GWP_INVALID_UPDATE_HOOK_ID)
            log().warn("smart update hook refused (see the line above)"); // the class is taken by another plugin
        return GWP_OK;
    }

    // The engine calls a static C ABI function: we get to the plugin object through user
    static int GWP_CALL thunk(void* user, GwpObjectId id, uint32_t phase)
    {
        return static_cast<SmartUpdate*>(user)->on_smart_update(id, phase);
    }

    int on_smart_update(GwpObjectId smart, uint32_t phase)
    {
        if (phase == GWP_UPDATE_PHASE_QUERY)
        {
            // Only a decision, no changes to the world. Answer by name: the update is taken only by GWP_UPDATE_HANDLE,
            // any other value (including 0) is treated by the engine as GWP_UPDATE_FALLBACK.
            // A disabled smart terrain shows a map mark (self:show()),
            // this is Lua content: give such an update to Lua
            GwpValue disabled{};
            if (api()->alife_field_get(smart, GWP_FIELD_SMART_DISABLED, &disabled) == GWP_OK &&
                disabled.type == GWP_T_BOOL && disabled.u.b)
                return GWP_UPDATE_FALLBACK;
            return GWP_UPDATE_HANDLE;
        }
        if (phase == GWP_UPDATE_PHASE_RUN)
        {
            // The C++ update of the class is already done by the engine, the Lua update is skipped: here is the plugin's work
            // (spawn decisions, timers, targets), applying content - through script_call of Lua functions
            evaluate(smart);
            return GWP_UPDATE_FALLBACK; // the engine does not read the RUN answer
        }
        // GWP_UPDATE_PHASE_SHADOW: Lua has already worked; compute our own decision and only compare
        compare_with_lua(smart);
        return GWP_UPDATE_FALLBACK; // the engine does not read the SHADOW answer either
    }

    void evaluate(GwpObjectId) { /* ... */ }
    void compare_with_lua(GwpObjectId) { /* ... */ }

    void on_unload() override
    {
        // The engine removes a plugin's hooks itself; explicit removal is so that smart terrains return to Lua at once
        if (m_hook != GWP_INVALID_UPDATE_HOOK_ID)
            api()->alife_update_hook_unregister(self(), m_hook);
    }
};

GWP_DEFINE_PLUGIN(SmartUpdate)
```

## Reading and iterating objects

```c
int         alife_present(void);
uint32_t    alife_free_ids(void);
int         alife_object_exists(GwpObjectId id);
uint32_t    alife_object_section(GwpObjectId id, char* out, uint32_t cap);
uint32_t    alife_object_name(GwpObjectId id, char* out, uint32_t cap);
GwpObjectId alife_object_parent(GwpObjectId id);
int         alife_object_online(GwpObjectId id);
int         alife_object_alive(GwpObjectId id);
uint32_t    alife_object_community(GwpObjectId id, char* out, uint32_t cap);
int32_t     alife_object_rank(GwpObjectId id);
GwpObjectId alife_object_by_name(const char* name);
uint32_t    alife_objects(GwpObjectId* out, uint32_t max, const GwpAlifeFilter* filter);
```

- `alife_present` — the simulation is created and loaded (a game is running). Without it, all functions of the group answer "none".
- `alife_free_ids` — how many object ids are free (`alife():get_free_ids()`). When ids run out, the engine stops the game, so a spawn is rejected while fewer than 64 are left (squads — fewer than 256).
- `alife_object_exists` — the id is in the ALife registry.
- `alife_object_section` / `alife_object_name` — the ltx section and the unique name (`se_obj:name()`: the name from the level editor or `<section><id>` for spawned ones, `"esc_smart_terrain_2_12"`, `"wpn_ak74_13075"`). Strings are `(out, cap)`: the result is the full length without the zero, `out` may be `NULL`.
- `alife_object_parent` — who holds the object in an inventory or a box (`se_obj.parent_id`); `GWP_INVALID_OBJECT_ID` — the object lies in the world.
- `alife_object_online` / `alife_object_alive` — the object is online now (`se_obj.online`); a living creature (`se_obj:alive()`, `0` for everything that is not a creature).
- `alife_object_community` / `alife_object_rank` — `se_obj:community()` and `se_obj:rank()` of a stalker and the actor. A monster has a rank but no faction. "None" is `0` / `INT32_MIN`.
- `alife_object_by_name` — an object by its unique name (`alife():object(name)` in Lua). This iterates the whole registry: use it for rare lookups, not every frame.
- `alife_objects` — ids of objects that passed the filter, in ascending id order. No more than `max` are written to `out`, and the result is how many passed in total (`out = NULL` — count only). It also iterates the whole registry (tens of thousands of objects, about a millisecond) and replaces the Lua loop `for id = 1, 65534 do alife_object(id) ... end`.

The `GwpAlifeFilter` filter (`NULL` — all objects):

```c
GwpAlifeFilter filter = {0};           // zero it, then fill what you need
filter.size = sizeof(filter);          // fields may be appended in new versions
filter.flags = GWP_ALIFE_STALKER | GWP_ALIFE_ALIVE | GWP_ALIFE_OFFLINE;
filter.level_id = -1;                  // -1 - any level
filter.section_mask = "sim_default_*"; // '*' and '?', case-insensitive; NULL - any section
filter.class_id = NULL;                // class id text ("AI_STL_S"), trailing spaces do not matter; NULL - any
```

| Flag | Object |
|---|---|
| `GWP_ALIFE_STALKER` | stalker |
| `GWP_ALIFE_MONSTER` | monster (a creature that is not a stalker or the actor) |
| `GWP_ALIFE_ACTOR` | actor |
| `GWP_ALIFE_ITEM` | inventory item (on the ground or in an inventory) |
| `GWP_ALIFE_SQUAD` | squad |
| `GWP_ALIFE_SMART` | smart terrain |
| `GWP_ALIFE_ONLINE` / `GWP_ALIFE_OFFLINE` | online now / offline now |
| `GWP_ALIFE_ALIVE` / `GWP_ALIFE_DEAD` | a living / dead creature (creatures only) |
| `GWP_ALIFE_NO_PARENT` | lies in the world, not in an inventory or a box |

Kind flags (the first six) are combined with "or": an object passes if it is of any of the marked kinds; with no kind flags, all objects pass. State flags must all be satisfied. `level_id` is the level of the object's game vertex (for a level id, see `level_id_by_name` of the `world` group). An unknown flag or a non-zero `reserved` gives the result `0` and (once per run) the line `! [alife] alife_objects: unknown filter flags ...`. `filter->size` smaller than the `flags` field also gives `0`, without a log line.

## Story objects

```c
GwpObjectId story_object_id(const char* name);
uint32_t    object_story_id(GwpObjectId id, char* out, uint32_t cap);
```

The mod's story id is a **Lua registry** `story_objects.script`: a name → an object id, filled by `se_*:on_register` from the object's `[story_object]` custom data and the `story_id` lines of sections, plus the dynamic story ids of `axr_dynamic_spawn`. The functions call `get_story_object_id(name)` / `get_object_story_id(id)` from `_g.script`, so they answer exactly like Lua.

The engine's numeric story id (`alife():story_object(n)`, the `[story_ids]` table in game.ltx) is not used by the mod's scripts, and this registry does not match it — so the API does not return it.

- `story_object_id` — the id of the object with this story name; `GWP_INVALID_OBJECT_ID` — none.
- `object_story_id` — the story name of an object; the full length without the zero, `0` — the object has none.

The registry is not saved: it is rebuilt when objects are registered, and after a save is loaded it is full by the event `alife_on_after_load`.

## Spawn: alife_create

```c
GwpResult alife_create(const GwpPlugin* self, const char* section, const float position[3],
    uint32_t level_vertex, uint32_t game_vertex, GwpObjectId parent, GwpObjectId* out_id);
GwpResult alife_create_ammo(const GwpPlugin* self, const char* section, const float position[3],
    uint32_t level_vertex, uint32_t game_vertex, GwpObjectId parent, uint32_t count, GwpObjectId* out_id);
```

Creates an object like `alife():create(section, pos, lvid, gvid, parent)` in Lua and writes its id to `out_id` (may be `NULL`).

- **Where.** `position` is a point; `NULL` is allowed only with `parent` (the owner's place is used). `level_vertex` / `game_vertex` = `GWP_INVALID_LEVEL_VERTEX` / `GWP_INVALID_GAME_VERTEX` — take them from the position on the **current** level (the AI vertex under the point and its game vertex); with `parent` — the owner's vertices. For another level, pass a game vertex (the AI vertex is taken from it if not set). A point outside the AI graph without vertices gives `GWP_ERROR_INVALID_ARGUMENT`.
- **To whom.** `parent` is a character (actor, stalker, trader) or a box, online or offline: the item appears in its inventory. The object must then be an item. `GWP_INVALID_OBJECT_ID` — in the world.
- **When online.** The server object exists right after the call: the id works for the functions of this group, and `server_object_on_register` arrives. The game (online) object appears **a few frames later**: an object near the actor will be brought online by ALife on the nearest pass, an item of an online owner — by a network update. To catch the moment, use the binder `on_spawn` (`binder_register` with a mask that covers the section) or the `objects` group functions (`object_exists`) on the next frames. See the example "[below](#example-spawn-and-appearing-online)".
- **Ammo.** `alife_create_ammo` — a box with `count` rounds (`alife():create_ammo`), `count` from 1 to the section's `box_size`; otherwise, as for a section that is not an ammo box, `GWP_ERROR_INVALID_ARGUMENT` (Lua crashes on too large a `count`).

Errors: `GWP_ERROR_NOT_FOUND` — no such section or it has no server class; `GWP_ERROR_INVALID_ARGUMENT` — a bad owner, a non-item given to an owner, a squad section (squads go through `squad_create`, otherwise the squad stays empty and outside the simulation's accounting), vertices cannot be found; `GWP_ERROR_INVALID_STATE` — no game, fewer than 64 free ids, a call from a `server_object_on_register` / `_on_unregister` handler or from a binder `on_save` while saving; `GWP_ERROR` — the engine did not create the object. The `-addon_debug` key logs every spawn: `~ [plugin:<id>] alife_create: '<section>' id=<id>` (for ammo — `alife_create_ammo`).

## Release: alife_release

```c
GwpResult alife_release(const GwpPlugin* self, GwpObjectId id);
```

Removes an object from the game (`alife():release(se_obj, true)`). An offline object goes away at once, and its `server_object_on_unregister` arrives inside the call. An online object is destroyed through a network event (`GE_DESTROY`): the server object still exists until the next frame, and the event arrives then. Items in an inventory are deleted together with the owner.

Rejected (`GWP_ERROR_INVALID_ARGUMENT`): the actor, a squad (only `squad_remove` — it cleans up the simulation accounting), a smart terrain (`SIMBOARD` and the logic of its inhabitants depend on it). `GWP_ERROR_NOT_FOUND` — no such object; `GWP_ERROR_INVALID_STATE` — no game or a call from a registration event handler.

## Teleport: alife_teleport

```c
GwpResult alife_teleport(const GwpPlugin* self, GwpObjectId id, uint32_t game_vertex,
    uint32_t level_vertex, const float position[3]);
```

Moves a simulation object to a game graph vertex of **any level**: `TeleportObject` from `_g.script` — it resets the vertex caches of the scripts (`db.offline_objects`, `db.spawned_vertex_by_id`) and calls `alife():teleport_object`. An online object first goes offline and comes back by the normal switch if the new place is near the actor. `level_vertex = GWP_INVALID_LEVEL_VERTEX` — the AI vertex of the game vertex itself; `position = NULL` — its point (`graph_vertex_position`).

Teleporting the **actor** is not supported (`GWP_ERROR_NOT_SUPPORTED`, to any level): on its own level it is moved by `object_teleport` of the [world](../world/#moving-an-object-and-the-actors-camera) group, to another level — by `actor_change_level`. `GWP_ERROR_NOT_SUPPORTED` also when the game has no Lua function `TeleportObject` (the mod's scripts are not loaded). `GWP_ERROR_INVALID_ARGUMENT` — an item in an inventory, a squad or a squad fighter (`squad_teleport` moves the squad with its fighters; a fighter moved alone would live apart from its squad), a bad vertex. An error inside `TeleportObject` gives `GWP_ERROR_CRASHED` (the text is in the log).

## Online and offline

```c
GwpResult alife_set_switch_online(const GwpPlugin* self, GwpObjectId id, int value);
GwpResult alife_set_switch_offline(const GwpPlugin* self, GwpObjectId id, int value);
GwpResult alife_switch_offline(const GwpPlugin* self, GwpObjectId id);
```

- `alife_set_switch_online` / `_offline` — whether the ALife switcher may bring the object online / send it offline (`alife():set_switch_online(id, value)` / `set_switch_offline`). Both are allowed by default; the switch itself happens on the nearest pass of the switcher, based on the distance to the actor.
- `alife_switch_offline` — send an online object offline right now (the engine does this on a teleport; for a squad it sends the fighters too). The game object is destroyed through network events. On the next pass the object comes back if it is near the actor — to keep it offline, first call `alife_set_switch_online(id, 0)`. This is how Lua removes an online squad before releasing it (`force_release_alife_object`).

All three functions are rejected with `GWP_ERROR_INVALID_ARGUMENT` for the actor, an item in an inventory and a squad fighter: a squad switches its fighters itself and expects both flags to be on for every fighter (the engine checks this in `try_switch_online` / `try_switch_offline`) — set the flags on and switch the squad itself. `alife_switch_offline` for an offline object gives `GWP_ERROR_INVALID_STATE`; an object missing from the registry gives `GWP_ERROR_NOT_FOUND`.

**A rule for Lua classes of server objects (addons and mods).** The methods `can_switch_online`, `can_switch_offline` and `keep_saved_data_anyway` of a script class (`se_stalker`, `se_item`, `sim_squad_scripted` and other descendants from `class_registrator.script`) must **only answer**: not change the world, not spawn, not count calls. The ALife switcher calls them not on every pass and not always both: `keep_saved_data_anyway` — only if the object has saved client data; of the `can_switch_*` pair, the one needed by the distance to the actor is asked first, and the second is often not asked; a method that the Lua class did not override is answered by the engine itself, without Lua. A method with a side effect is therefore called less often and in a different order. To forbid or allow a switch, set the flags (`alife_set_switch_online` / `_offline`, in Lua — `alife():set_switch_online` / `set_switch_offline`) or answer from the method based on your own state.

## Kill: object_kill

```c
GwpResult object_kill(const GwpPlugin* self, GwpObjectId id, GwpObjectId who);
```

Kills a creature through the engine's normal death path; `who` is the killer (`GWP_INVALID_OBJECT_ID` — the object itself).

- **Online** — `obj:kill(who)` in Lua: the death event goes through the network, and then everything is as with a death from a bullet — the events `npc_on_death_callback` / `monster_on_death_callback`, Lua callbacks, the corpse, the server `on_death`. For the actor, `actor_on_before_death` can cancel the death; in god mode — `GWP_ERROR_INVALID_STATE` (Lua silently does nothing).
- **Offline** — health is set to zero where the object stands (like `se_obj:kill()` in the mod's scripts), and then what the server does on death: the server object's `on_death` — Lua `se_stalker:on_death` / `se_monster:on_death`, `squad_on_npc_death`, the smart terrain frees the slot. The corpse stays in place with its whole inventory. There are no callbacks of online objects (`npc_on_death_callback`): there is no online object. `alife():kill_entity` (death in an offline fight) is not used here: on a creature with items it stops the game and moves the corpse to the death point.
- **The killer** of an online victim must be an online object: the server looks for the killer among online entities and does not carry out the death without it. An offline `who` is replaced by the victim itself.

`GWP_ERROR_INVALID_ARGUMENT` — not a creature (or a creature that has no offline, for example a crow); `GWP_ERROR_INVALID_STATE` — already dead or the object is going online right now (online on the server, no game object yet).

## Registration events

| Event | Arguments | When |
|---|---|---|
| `server_object_on_register` | `SERVER_OBJECT` id, `STRING` section, `STRING` class id | the object is registered in ALife, right after its `on_register` (the Lua binder `se_*` has already run): a spawn, the fighters of a squad, and on loading a save and on a new game — every object, between `alife_on_load` and `alife_on_after_load` |
| `server_object_on_unregister` | the same | the object leaves ALife (`alife_release`, `alife():release`, destruction of an online object, removal of an extra object by the simulation): before its `on_unregister`, while the object is still in the registries and the group functions still answer for it; children — before the parent |

The class id is text of up to 8 characters without padding spaces (`"AI_STL_S"`, `"ON_OFF_S"`, `"S_ACTOR"`), like for `alife_object_class_id` and `object_class_id`. Exiting to the menu, loading another save and a level change do not give `server_object_on_unregister`: ALife is destroyed as a whole (`alife_on_end`). Events are sent only if they have subscribers. When a save is loaded, this is tens of thousands of calls: keep the handler cheap (filter by section or class at the start).

The registry must not be changed inside handlers of these events: `alife_create`, `alife_create_ammo`, `alife_release`, teleport, switching, `object_kill`, `alife_field_set` and the modifying functions of the `squads` group return `GWP_ERROR_INVALID_STATE` and write `! [plugin:<id>] <function>: refused inside server_object_on_register / _on_unregister` — at that moment the engine may be iterating the registry (the registration loop on load). This applies to Lua subscribers too: `alife():create`, `create_ammo`, `release`, `register`, `clone_weapon` inside these events write a script error and do nothing (`create` returns `nil`).

In the same way (`GWP_ERROR_INVALID_STATE`, the log line `! [plugin:<id>] <function>: refused inside binder on_save while the game is being saved`) these functions are rejected when called from a binder `on_save` while a save is being written: the ALife stream is being assembled at that moment, see "[Object binders: object state in the save](../binders/#object-state-in-the-save)". The engine does not stop Lua in `on_save` — do not call spawn and release from it.

Two more details of the event moment: an ammo box spawned offline arrives still full (`alife_create_ammo` sets the round count right after registration); an item given into an online inventory has no parent yet (`alife_object_parent` is `GWP_INVALID_OBJECT_ID`, it comes with the network event). If you need to react, defer it: a [timer](../timers/) with zero delay or a flag until `level_on_frame`.

## Differences from Lua

| | Lua | Plugin API |
|---|---|---|
| the squad of an object | `alife_object(id).group_id`; "no squad" is `MAX_COUNT_ID_SIZE` (65535) | `alife_object_squad(id)`; "no squad" is `GWP_INVALID_OBJECT_ID` (the same number `0xFFFF`) |
| the commander of an empty squad | `squad:commander_id()` — `65535` | `GWP_INVALID_OBJECT_ID` |
| the object itself | `alife_object(id)` — an object table with all fields | only separate fields through the group functions (squad, commander, squad fields, position, vertices, class) |
| iterating objects | `for id = 1, 65534 do local se = alife_object(id) ... end` or `alife():iterate_objects(f)` | `alife_objects(out, max, filter)` with a filter by kind, state, level, section, class |
| spawn with a bad section | a game crash (`Cannot find item with section`) | `GWP_ERROR_NOT_FOUND` |
| not enough ids | a game crash (`Not enough IDs`) if the caller did not check `has_enough_ids` | `GWP_ERROR_INVALID_STATE` with < 64 free ids |
| `create_ammo` with `count` larger than the box | a crash (`THROW`) | `GWP_ERROR_INVALID_ARGUMENT` |
| release of a squad / smart terrain | goes through, the `SIMBOARD` accounting diverges | rejected: `squad_remove` for a squad |
| `set_switch_online` with a bad id | `VERIFY` / access to `nullptr` | `GWP_ERROR_NOT_FOUND` |
| a kill offline | `se_obj:kill()` — no `on_death`, the Lua accounting does not know about the death; `alife():kill_entity` — crashes on a creature with items | `object_kill` — health to zero and the server `on_death`, the corpse stays in place |
| story id | `get_story_object_id(name)` / `get_object_story_id(id)` | `story_object_id` / `object_story_id` — the same Lua functions |

## Example

A piece of `RadioInHeli::compute` from the official plugin `GlobalWar/addons/gw_npc` (see "[NPC scheduler](../goap/#example-gw_npc-and-eva_npc_vs_heli)"): only the squad commander can call a helicopter by radio. The same condition in Lua is `get_radio_squad_snapshot` in `axr_radio_in_heli.script`.

```cpp
// The NPC must be in a squad and be its commander. Both functions look at server objects,
// so the answer is correct even if part of the squad is offline right now.
const GwpObjectId squad = m_api->alife_object_squad(npc);
if (squad == GWP_INVALID_OBJECT_ID || m_api->alife_squad_commander(squad) != npc)
    return false;
```

## Example: spawn and appearing online

A "stash" plugin: on its own event it puts a medkit and a box of ammo into a stash box by its story name, and spawns a barrel next to the actor and blows it up as soon as it appears online. It shows how to wait for an online object after `alife_create`: the server object exists at once, the game object comes a few frames later, and a binder catches its arrival.

```cpp
#include <gwp/gwp.hpp>

#include <unordered_set>

class Stash : public gwp::Plugin
{
    // ids of the barrels we spawned and are waiting for online: the binder sees ALL barrels of this section,
    // and only ours must be blown up
    std::unordered_set<GwpObjectId> m_pending;

    GwpResult on_init() override
    {
        subscribe("stash_fill", [this](const gwp::EventView&) { fill(); });

        // A binder by section mask: on_spawn comes for every online barrel, ours are among them.
        // Do not use an object online before the binder: until on_spawn its game side does not exist
        static const GwpBinderVTable vtable = make_vtable();
        api()->binder_register(self(), nullptr, "explosive_barrel", &vtable, this);
        return GWP_OK;
    }

    static GwpBinderVTable make_vtable()
    {
        GwpBinderVTable v{};
        v.size = sizeof(v);
        v.on_spawn = [](void* user, GwpObjectId id, const char*) { static_cast<Stash*>(user)->on_barrel(id); };
        return v;
    }

    void fill()
    {
        const GwpEngineApi* a = api();
        // The box is found by the story name from the Lua registry story_objects (the box's [story_object] custom data)
        const GwpObjectId box = a->story_object_id("esc_stash_box");
        if (box == GWP_INVALID_OBJECT_ID)
            return;

        // Into the box's inventory: the position and vertices are taken from the owner (position = NULL)
        a->alife_create(self(), "medkit", nullptr, GWP_INVALID_LEVEL_VERTEX, GWP_INVALID_GAME_VERTEX, box, nullptr);
        // A partial box: count is no more than the section's box_size, otherwise GWP_ERROR_INVALID_ARGUMENT
        a->alife_create_ammo(self(), "ammo_9x18_fmj", nullptr, GWP_INVALID_LEVEL_VERTEX, GWP_INVALID_GAME_VERTEX,
            box, 12, nullptr);

        // A barrel two meters in front of the actor: vertices from the position on the current level
        float pos[3], dir[3];
        if (!a->object_position(a->actor_id(), pos) || !a->object_direction(a->actor_id(), dir))
            return;
        pos[0] += dir[0] * 2.f;
        pos[2] += dir[2] * 2.f;
        GwpObjectId barrel = GWP_INVALID_OBJECT_ID;
        const GwpResult r = a->alife_create(self(), "explosive_barrel", pos, GWP_INVALID_LEVEL_VERTEX,
            GWP_INVALID_GAME_VERTEX, GWP_INVALID_OBJECT_ID, &barrel);
        if (r == GWP_OK)
            m_pending.insert(barrel); // the server object already exists, we wait for the game one
        else
            log().warn("stash: barrel spawn failed: {}", r); // INVALID_ARGUMENT: the point is outside the AI graph
    }

    void on_barrel(GwpObjectId id)
    {
        // Someone else's barrel is not our concern; ours went online - blow it up
        if (m_pending.erase(id))
            api()->object_explode(self(), id);
    }
};

GWP_DEFINE_PLUGIN(Stash)
```

## Group functions

| Function | Thread | Description |
|---|---|---|
| `alife_object_squad(id)` | main | the squad of a stalker or monster; `GWP_INVALID_OBJECT_ID` — not in a squad or not a stalker/monster |
| `alife_squad_commander(squad)` | main | the squad commander; `GWP_INVALID_OBJECT_ID` — an empty squad or not a squad |
| `alife_squad_assigned_target(squad)` | main | the Lua field `assigned_target_id`; "none" is `GWP_INVALID_OBJECT_ID` |
| `alife_squad_current_target(squad)` | main | the Lua field `current_target_id` |
| `alife_squad_smart(squad)` | main | the Lua field `smart_id` |
| `alife_squad_current_action(squad)` | main | the Lua field `current_action`; `INT32_MIN` = nil |
| `alife_squad_script_target(squad)` | main | calls `squad:get_script_target()`; an id or "none" (no cache — RNG parity on the consumer) |
| `alife_squad_always_arrived(squad)` | main | the Lua field `always_arrived` (Lua truthiness) |
| `alife_squad_is_monster(squad)` | main | `is_squad_monster[squad.player_id]` |
| `alife_squad_registered(squad)` | main | the Lua field `registered_in_simultaion` (Lua truthiness); 0 — `nil`/`false` or not a squad |
| `alife_squad_npc_count(squad)` | main | `squad:npc_count()`; 0 — not a squad |
| `alife_squad_members(squad, out, max)` | main | the fighter ids in the order of `for k in squad:squad_members()` (ascending id, the commander first), no more than `max` in `out`; the result is the full number of fighters (`out = NULL`, `max = 0` — count only); 0 — not a squad |
| `alife_object_smart(id)` | main | `m_smart_terrain_id` of a stalker/monster; "no smart terrain" is `GWP_INVALID_OBJECT_ID` |
| `alife_object_position(id, out)` | main | the server position (3 floats); 0 — failed, `out` is zeroed |
| `alife_object_game_vertex(id)` | main | the game vertex of the se object; `0xFFFFFFFF` = none |
| `alife_object_level_vertex(id)` | main | the level vertex of the se object; `0xFFFFFFFF` = none |
| `alife_object_level_id(id)` | main | the level id of the vertex; `-1` = none/invalid |
| `alife_object_class_id(id, out, cap)` | main | the class id as text without padding spaces in `out` (truncated to `cap - 1`, `GWP_CLASS_ID_SIZE` holds any); the result is the full length, `0` — no object; `out = NULL` — length only |
| `alife_smart_arrive_dist(smart)` | main | `smart.arrive_dist` from ltx; `-1.f` = none |
| `alife_smart_owner(smart, out, cap)` | main | `smart.owning_faction` as text (`"none"` — no owner); the result is the full length, `0` — the field is `nil` or not a smart terrain; `out = NULL` — length only |
| `alife_smart_targets(smart, out, max)` | main | ids of the targets from `smart.target_smarts` in ascending order, no more than `max` in `out`; the result is the full number; 0 — no targets or not a smart terrain |
| `alife_smart_global_position(smart, out)` | main | `smart.global_position` (3 floats); 0 — the field is `nil` (before the first update) or not a smart terrain, `out` is untouched |
| `alife_squads_state(ids, count, out, stride, fields)` | main | the `GWP_SQUAD_STATE_*` fields (level, fighter count, `current_action`, `registered_in_simultaion`) of many squads in one call: one object lookup per squad; the answer of each field is like its accessor's |
| `alife_field_get(id, field, out)` | main | a Lua field of a squad or smart terrain by the `GWP_FIELD_*` whitelist into `GwpValue`; `GWP_T_NIL` — `nil` |
| `alife_field_set(self, id, field, value)` | main | a pure assignment of a Lua field marked rw; no Lua function is called |
| `alife_update_hook_register(self, class_id, fn, user, mode)` | main | the offline update of all squads (`ON_OFF_S`) or smart terrains (`SMRTTRRN`) through a plugin: `LUA` / `NATIVE` / `SHADOW`; one hook per class |
| `alife_update_hook_set_mode(self, hook, mode)` | main | change the hook mode (from the next update) |
| `alife_update_hook_unregister(self, hook)` | main | remove the hook: objects get the Lua update again |
| `alife_present()` | main | a game is running (ALife is created and loaded) |
| `alife_free_ids()` | main | free object ids |
| `alife_object_exists(id)` | main | the id is in the ALife registry |
| `alife_object_section(id, out, cap)` | main | the ltx section; the full length, 0 — no object |
| `alife_object_name(id, out, cap)` | main | the unique name (`se_obj:name()`) |
| `alife_object_parent(id)` | main | the owner (inventory, box); `GWP_INVALID_OBJECT_ID` — in the world |
| `alife_object_online(id)` | main | the object is online |
| `alife_object_alive(id)` | main | a living creature |
| `alife_object_community(id, out, cap)` | main | the faction of a stalker or the actor |
| `alife_object_rank(id)` | main | the rank; `INT32_MIN` — none |
| `alife_object_by_name(name)` | main | an object by its unique name (registry iteration) |
| `alife_objects(out, max, filter)` | main | object ids by the `GwpAlifeFilter` filter; the result is the full number |
| `story_object_id(name)` | main | an object by the mod's story name; `GWP_INVALID_OBJECT_ID` — none |
| `object_story_id(id, out, cap)` | main | the story name of an object; 0 — none |
| `alife_create(self, section, pos, lv, gv, parent, out_id)` | main | create an object; online — a few frames later |
| `alife_create_ammo(self, section, pos, lv, gv, parent, count, out_id)` | main | create an ammo box with `count` rounds |
| `alife_release(self, id)` | main | delete an object (not the actor, a squad or a smart terrain) |
| `alife_teleport(self, id, gv, lv, pos)` | main | move an object to a vertex of any level |
| `alife_set_switch_online(self, id, value)` | main | allow or forbid going online |
| `alife_set_switch_offline(self, id, value)` | main | allow or forbid going offline |
| `alife_switch_offline(self, id)` | main | send an online object offline now |
| `object_kill(self, id, who)` | main | kill a creature through the normal death path (online and offline) |

The functions are at the end of `GwpEngineApi`, version 0.1. Check for presence with `GWP_API_HAS(api, <function>)` — take the last function of the part you need:

| What you use | Check |
|---|---|
| `alife_object_squad`, `alife_squad_commander` | `alife_squad_commander` |
| pull accessors of a squad and an object | `alife_smart_arrive_dist` |
| `alife_squad_members` (declared later than the accessors) | `alife_squad_members` |
| reading, iteration, story objects, spawn, release, teleport, switching, `object_kill` | `object_kill` |
| `alife_smart_owner` / `_targets` / `_global_position` | `alife_smart_global_position` |
| `alife_squad_registered` | `alife_squad_registered` |
| `alife_field_get` / `alife_field_set` | `alife_field_set` |
| the offline update hook | `alife_update_hook_unregister` |
| `alife_squads_state` (added last) | `alife_squads_state` |

An unknown `fields` bit of `alife_squads_state` gives `GWP_ERROR_NOT_SUPPORTED`; so does an unknown field number of `alife_field_get` / `_set`: the field presence check is the call itself. The events `server_object_on_register` / `_on_unregister` are available since the same version (see "[Event list](../events_list/)").
