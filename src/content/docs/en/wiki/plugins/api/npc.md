---
title: "Plugin API: NPC state"
description: "What an NPC knows right now: its best enemy, the most serious danger, when and where it last saw, heard, or got hit by another object, its faction. The functions go through…"
sidebar:
  label: "NPC state"
  order: 58
importedUpdated: 2026-11-18
---

The group is available since version **0.1**.

What an NPC knows right now: its best enemy, main danger, when and where it last saw, heard, or got hit by another object, its faction, the item in its hands, touches, wounding, smart cover, visibility, relations, health, talk flags.

The functions return **the same** as the Lua methods `npc:best_enemy()`, `npc:best_danger()`, `npc:memory_time(obj)`, `npc:see(obj)`, and others, with the same filters for dead and offline objects. There is one difference: for an object of the "wrong kind", Lua raises a script error, while the function quietly returns a "none" value (details in the table [Differences from Lua](#differences-from-lua)).

There is no `gwp::Plugin` wrapper for this group: the plugin calls the raw functions through `api()` (see "[Example](#example)").

## Name prefixes

The name prefix tells you **which object the function accepts**: `object_` — any online object, `creature_` — actor, stalker, or mutant, `character_` — an inventory owner with a profile (stalker, actor, trader, mutant), `inventory_` — the inventory of such an owner, `npc_` — stalker or mutant (stalker only where stated), `alife_` — a server object. The group has functions that do not start with `npc_`: the group is assembled by meaning. The full rule is in "[Interface rules: function names](../conventions/#function-names)".

## What counts as an NPC

- `npc_best_enemy`, `npc_best_danger`, `npc_memory_time`, `npc_memory_position`, `npc_memory_visible_objects`, `npc_best_danger_dependent`, `npc_critically_wounded` — online stalkers and mutants; `npc_current_enemy` — living online stalkers and mutants.
- `character_community`, `inventory_active_item`, `character_is_talking`, `character_enable_talk`, `character_disable_talk`, `character_stop_talk`, `character_is_talk_enabled` — online inventory owners (`CInventoryOwner`): stalkers, the actor, traders, and mutants (in this engine a mutant is also an inventory owner).
- `npc_feel_touch` — any online object with a touch list: stalkers, mutants, the actor, anomalies, detectors, PDAs.
- `npc_in_smart_cover`, `npc_wounded`, `npc_main_action` — online stalkers only (`npc_main_action` — living ones only).
- `npc_see` — living online stalkers, mutants, and the actor (for the actor, its visual memory).
- `creature_relation`, `creature_health`, `creature_psy_health` — online creatures: stalkers, mutants, the actor (for `creature_relation`, both objects).
- `object_set_tip_text` — any online object.

General rules:

- Functions that only read return `0` / `GWP_INVALID_OBJECT_ID` / `NULL` for any other id (offline, not an NPC, `GWP_INVALID_OBJECT_ID`) (`creature_relation` — `-1`, `creature_health` and `creature_psy_health` — `-1.f`) and write nothing to the log.
- Functions that change the game (`character_enable_talk`, `character_disable_talk`, `character_stop_talk`, `object_set_tip_text`) take `self` as the first argument — the plugin handle, so the log of a refusal names the plugin — and return `GwpResult` (see "[Talk calls](#talk-calls-character_enable_talk-and-others)" and "[Changing the game and error codes](../conventions/#changing-the-game-and-error-codes)").
- All functions are main thread only. A read from another thread returns the default value and writes `! [npc] <function> called outside the main thread, ignored`. A changing function returns `GWP_ERROR_NOT_MAIN_THREAD` and writes `! [plugin:<id>] [npc] <function> called outside the main thread, ignored`.

## Time

All times in the group are in the `level_time_ms()` base (the "[Level and world](../level/#level-time-level_time_ms)" group): this is Lua's `time_global()`, level milliseconds; on pause they stand still, and they start over when a level loads. Time elapsed since an event is `level_time_ms() - time`.

## npc_best_enemy

```c
GwpObjectId npc_best_enemy(GwpObjectId npc);
```

The NPC's best enemy — `npc:best_enemy()`. Returns the id of a living online enemy, or `GWP_INVALID_OBJECT_ID` if there is no enemy, it is dead, or it went offline. Who can become an enemy is decided by the engine, the Lua callback `set_enemy_callback`, and plugin filters (the "[Engine decisions](../callbacks/)" group).

The current enemy is a different function:

```c
GwpObjectId npc_current_enemy(GwpObjectId npc);
```

Lua's `obj:get_enemy()`: the enemy the NPC is working with right now. For a mutant this is the mutant's enemy manager, not the memory choice that `npc_best_enemy` returns, so the answers can differ. `GWP_INVALID_OBJECT_ID` if there is no enemy, the NPC is dead (Lua then raises a script error), or it is not an online NPC. The mutant binder uses it to decide whether to hand control back to the engine.

## npc_best_danger and GwpDanger

```c
int npc_best_danger(GwpObjectId npc, GwpDanger* out);

typedef struct GwpDanger
{
    uint32_t size;       /* plugin's sizeof(GwpDanger): later versions may append fields at the end */
    uint32_t type;       /* GWP_DANGER_*: danger_object.* in Lua */
    uint32_t time;       /* when the danger was noticed, level_time_ms() */
    GwpObjectId object;  /* who caused it; GWP_INVALID_OBJECT_ID - nobody */
    uint16_t reserved;
    float position[3];
} GwpDanger;
```

The most serious danger the NPC currently remembers — `npc:best_danger()`. Before the call, zero the structure and set `size = sizeof(GwpDanger)`: the engine writes `min(size, its own sizeof)` bytes and stores that number in `size` (a plugin newer than the engine can see which fields are not filled).

Returns `1` and fills `out`, or `0`: there is no danger, `npc` is not an NPC, `out == NULL`, or `size` is smaller than needed for `type` (then nothing is written to `out`). On `0` with the correct `size`, the structure is zeroed and `object` = `GWP_INVALID_OBJECT_ID`. A forgotten `size` (`GwpDanger danger{};` without it) is `0` for any danger: the function quietly answers "no danger".

| Field | Lua (`danger_object`) |
|---|---|
| `type` | `bd:type()` |
| `time` | `bd:time()` |
| `object` | `bd:object()` — an id here |
| `position` | `bd:position()` |

`perceive_type()` and `dependent_object()` are not part of the structure; `npc_best_danger_dependent` returns `dependent_object()`.

| Constant | Value | Lua |
|---|---|---|
| `GWP_DANGER_BULLET_RICOCHET` | 0 | `danger_object.bullet_ricochet` |
| `GWP_DANGER_ATTACK_SOUND` | 1 | `danger_object.attack_sound` |
| `GWP_DANGER_ENTITY_ATTACKED` | 2 | `danger_object.entity_attacked` |
| `GWP_DANGER_ENTITY_DEATH` | 3 | `danger_object.entity_death` |
| `GWP_DANGER_FRESH_ENTITY_CORPSE` | 4 | `danger_object.entity_corpse` |
| `GWP_DANGER_ATTACKED` | 5 | `danger_object.attacked` |
| `GWP_DANGER_GRENADE` | 6 | `danger_object.grenade` |
| `GWP_DANGER_ENEMY_SOUND` | 7 | `danger_object.enemy_sound` |

The values match Lua's `danger_object.*` and are frozen: you can compare them with numbers from scripts without translation (see "[Interface rules: constant values](../conventions/#constant-values)").

## npc_memory_time

```c
uint32_t npc_memory_time(GwpObjectId npc, GwpObjectId other);
```

When the NPC last saw or heard `other`, or got hit by it — `npc:memory_time(other)`, in the `level_time_ms()` base. `0` — it does not remember, or one of the two is not online (the Lua method also requires an online object).

## npc_memory_position

```c
int npc_memory_position(GwpObjectId npc, GwpObjectId other, float out_xyz[3]);
```

Where the NPC last saw or heard `other`, or got hit by it — `npc:memory_position(other)`. Returns `1` and the position, or `0` and a zero vector: the NPC does not remember `other` (`npc_memory_time` = `0`), one of the two is not online, or `out_xyz == NULL`. For an unknown object Lua returns the same zero vector, so code ported from Lua may ignore the function result (`gw_npc` does this).

## character_community

```c
const char* character_community(GwpObjectId id);
```

The character's faction — `npc:character_community()`: `"stalker"`, `"bandit"`, `"zombied"`, and so on. It accepts any inventory owner: a stalker, the actor, a trader, and a mutant — on spawn the engine sets a mutant's faction to `"monster"` (it exists in the mod's `game_relations.ltx`), and Lua returns the same. `NULL` — the object is not online or is not an inventory owner (an item, a physics object). The string lives while the character is online: keep a copy, not the pointer.

## inventory_active_item

```c
GwpObjectId inventory_active_item(GwpObjectId owner);
```

The item in the character's hands — `npc:active_item()`: the id of the item in the active inventory slot. `GWP_INVALID_OBJECT_ID` — the hands are empty, the object is not online, or it is not an inventory owner (an item, a physics object). To find out what the item is, use the "[Game objects](../objects/)" group (`object_section`, `object_class_id`).

## npc_feel_touch

```c
uint32_t npc_feel_touch(GwpObjectId npc, GwpObjectId* out, uint32_t max);
```

The objects the object is touching right now — the same list that `npc:iterate_feel_touch(func)` walks: whatever is close enough to use, open, or pick up. The order is the engine's order.

The "how many fit / how many in total" protocol (`npc_memory_visible_objects` works the same way):

- the function writes at most `max` ids to `out` and **returns how many there are in total**;
- a result greater than `max` means `out` holds only the first `max`: grow the array to the result and call again;
- `out == NULL` or `max == 0` — nothing is written, only the count;
- `0` — nothing there (or the object is not online, or it has no list).

```cpp
// From NpcVsBox::box_near (gw_npc): the buffer lives in the class, to avoid allocating memory on every call.
uint32_t count = m_api->npc_feel_touch(npc, m_touch.data(), static_cast<uint32_t>(m_touch.size()));
if (count > m_touch.size())
{
    m_touch.resize(count); // did not fit: grow the array to the full count and ask again
    count = std::min<uint32_t>(m_api->npc_feel_touch(npc, m_touch.data(), count), count);
}
for (uint32_t i = 0; i < count; ++i)
{
    const GwpObjectId id = m_touch[i]; // an online object near the NPC
    // ... object_visual(id), object_position(id, ...) ...
}
```

## npc_critically_wounded

```c
int npc_critically_wounded(GwpObjectId npc);
```

`1` if the NPC is "critically wounded" right now — `npc:critically_wounded()`: a stalker or mutant took a critical hit and falls for a moment. This is not the `xr_wounded` scheme wounding (the NPC lies down and asks for a medkit) — that state lives in the storage fields `wounded.wound_state` / `wounded.wound_fight` (see "[Object storage](../storage/#mirrored-fields)") and in `npc_wounded`. `0` — no, or the object is not an online stalker or mutant.

`IsWounded` from `_g.script` does **not** count a critically wounded NPC as wounded: this is one of the checks it makes first.

## npc_in_smart_cover

```c
int npc_in_smart_cover(GwpObjectId npc);
```

`1` if the stalker is in a smart cover right now — `npc:in_smart_cover()`. `0` — no, or the object is not an online stalker. For a non-stalker the Lua method raises a script error (`CAI_Stalker : cannot access class member in_smart_cover_mode!`) and returns **`true`** (in the engine it does `return ("")`, a string converted to `bool` is true), so `if obj:in_smart_cover()` fires for a mutant. The function answers `0` in this case.

## npc_see

```c
int npc_see(GwpObjectId npc, GwpObjectId other);
```

`1` if the NPC sees the online object `other` right now — `npc:see(other)`: the object is in its visual memory as currently visible. For the actor, the same applies to the actor's visual memory. `0` — it does not see it, `npc` or `other` is not online, or the NPC is dead.

The Lua method raises a script error and returns `false` in two cases: for a dead NPC (`CScriptGameObject : cannot check visibility of dead object!`) and for an object that is neither an NPC nor the actor (`CScriptGameObject : cannot access class member CheckObjectVisibility!`). In both cases the function answers `0` without a message.

## npc_main_action

```c
uint32_t npc_main_action(GwpObjectId npc);
```

The action the NPC's main planner is executing now — `npc:motivation_action_manager():current_action_id()` in Lua. This is the planner where schemes put their evaluators and actions (`stalker_ids.action_combat_planner`, `xr_actions_id.alife`, and others). `GWP_INVALID_ACTION_ID` — the planner has not been updated yet (`initialized()` in Lua gives `false`), the NPC is dead, or the object is not an online stalker. For a planner that has not been updated, the Lua method `current_action_id()` trips an engine check; in this case the function answers `GWP_INVALID_ACTION_ID`.

The consumer is the native state manager `gw_npc`: the `state_mgr_end` evaluator checks the `combat` and `alife` flags against it.

## npc_memory_visible_objects

```c
uint32_t npc_memory_visible_objects(GwpObjectId npc, GwpObjectId* out, uint32_t max);
```

The objects in the NPC's visual memory — what `for o in npc:memory_visible_objects() do ... o:object() ... end` walks: what the NPC has seen and still remembers, whether it sees them now or not (that is answered by `npc_see`). As in Lua, the list belongs to the engine group the NPC is a member of (team, squad, group), and it holds what the group's members have seen. The order is the engine's order. The protocol is the same as for `npc_feel_touch`; `0` — the memory is empty, the object is not an online stalker or mutant, or the NPC is not in an engine group (there is no list).

A memory record can outlive its object until the visual memory drops it: in this case Lua returns `o:object()` of an already removed object. The function skips such records — `out` holds only ids of online objects, and the count includes only them.

```cpp
// Corpse scanner, as in xr_corpse_detection.script: walks the NPC's visual memory.
// The buffer lives in the class, to avoid allocating memory on every call.
uint32_t count = m_api->npc_memory_visible_objects(npc, m_seen.data(), static_cast<uint32_t>(m_seen.size()));
if (count > m_seen.size())
{
    m_seen.resize(count); // did not fit: grow the array to the full count and ask again
    count = std::min<uint32_t>(m_api->npc_memory_visible_objects(npc, m_seen.data(), count), count);
}
for (uint32_t i = 0; i < count; ++i)
{
    const GwpObjectId id = m_seen[i]; // an online object the NPC or its group has seen
    if (m_api->object_death_time(id)) // not 0 - this is a corpse
    {
        // ... corpse: check the section, position, vertex accessibility (npc_accessible) ...
    }
}
```

## creature_relation

```c
int creature_relation(GwpObjectId id, GwpObjectId other);
```

How the creature `id` regards `other` — `npc:relation(other)`:

| Value | Lua |
|---|---|
| `0` | `game_object.friend` |
| `1` | `game_object.neutral` |
| `2` | `game_object.enemy` |
| `3` | "worst enemy" from the mutant community relation table: there is no constant in Lua, but Lua gets the same `3` |
| `-1` | `id` or `other` is not an online creature |

When a stalker asks about another character (a stalker, the actor), the relation registry answers — personal sympathies and faction relations; the other cases (a mutant, a stalker asking about a mutant) are decided by the mutant community table. Both objects must be online creatures: a stalker, mutant, or actor. For another object the Lua method raises a script error (`... cannot access class member GetRelationType!` or `... cannot apply GetRelationType method for non-alive object!`) and returns `game_object.dummy`; the function answers `-1` without a message.

## npc_wounded

```c
int npc_wounded(GwpObjectId npc);
```

`1` if the stalker has the wounded flag — `npc:wounded()`. The `xr_wounded` scheme sets the flag (`npc:wounded(true)` when the NPC lies down wounded) and clears it when the NPC gets up; this is not the critical hit of `npc_critically_wounded`. `0` — no flag, or the object is not an online stalker; in this case the Lua method raises a script error (`CAI_Stalker : cannot access class member wounded!`) and returns `false`.

## npc_best_danger_dependent

```c
GwpObjectId npc_best_danger_dependent(GwpObjectId npc);
```

The second object of the NPC's main danger — `npc:best_danger():dependent_object()`, of the same danger that `npc_best_danger` returns. The engine fills it only for `GWP_DANGER_GRENADE`: this is the grenade itself, and `GwpDanger::object` is the one who threw it. `GWP_INVALID_OBJECT_ID` — there is no danger, it has no second object, the object is not online, or `npc` is not an NPC.

```cpp
// A grenade nearby: run from the grenade itself, not from whoever threw it.
GwpDanger danger{};             // zero it entirely: fields the engine does not fill stay zero
danger.size = sizeof(danger);   // required: without size the engine writes nothing and the function answers 0
if (m_api->npc_best_danger(npc, &danger) && danger.type == GWP_DANGER_GRENADE)
{
    const GwpObjectId grenade = m_api->npc_best_danger_dependent(npc);
    float grenade_pos[3];
    if (grenade != GWP_INVALID_OBJECT_ID && m_api->object_position(grenade, grenade_pos))
    {
        // ... the grenade's point; if the grenade is already gone - danger.position ...
    }
}
```

## creature_health and creature_psy_health

```c
float creature_health(GwpObjectId id);
float creature_psy_health(GwpObjectId id);
```

A creature's health and psy health — the `npc.health` and `npc.psy_health` properties in Lua: `0..1`, whatever currently sits in its state. The health of a dead creature is `0` or slightly below (down to `-0.01`): the engine kills at zero. `-1.f` — the object is not an online creature (stalker, mutant, actor): Lua gets the same, but with a script error. So tell a dead creature from a "non-creature" by comparing with `-1.f`, not by checking `< 0`.

## character_is_talking

```c
int character_is_talking(GwpObjectId id);
```

`1` if the object is in a dialog now — `npc:is_talking()`: a flag the dialog sets. `0` — no dialog, or the object is not an online inventory owner; in this case the Lua method returns `false` (without a script error, like here). The flag lives from `run_talk_dialog` to the end of the dialog; the `meet` scheme and `xr_meet.update_contact` read it so as not to touch the speaker.

## Talk calls: character_enable_talk and others

```c
GwpResult character_enable_talk(const GwpPlugin* self, GwpObjectId id);
GwpResult character_disable_talk(const GwpPlugin* self, GwpObjectId id);
GwpResult character_stop_talk(const GwpPlugin* self, GwpObjectId id);
int       character_is_talk_enabled(GwpObjectId id);
GwpResult object_set_tip_text(const GwpPlugin* self, GwpObjectId id, const char* text);
```

Talk calls with which the `meet` scheme (`xr_meet`) controls whether a dialog is available. Each function is the same engine method that the Lua export calls (`CInventoryOwner::EnableTalk` / `DisableTalk` / `StopTalk` / `IsTalkEnabled`, `CGameObject::set_tip_text`):

| Function | Lua | What it does |
|---|---|---|
| `character_enable_talk` | `npc:enable_talk()` | allows a dialog with the object |
| `character_disable_talk` | `npc:disable_talk()` | forbids a dialog (zombied, wounded enemies) |
| `character_stop_talk` | `npc:stop_talk()` | breaks the current dialog |
| `character_is_talk_enabled` | `npc:is_talk_enabled()` | `1` — a dialog is allowed, `0` — no, or the object is not an online inventory owner |
| `object_set_tip_text` | `npc:set_tip_text(text)` | the hint text above the use crosshair; `NULL` and `""` — an empty string (like `""` in `xr_meet`) |

`character_*` work only with inventory owners, `object_set_tip_text` — with any online object. Enabling and disabling are separate functions, as in Lua.

The three changing `character_*` functions and `object_set_tip_text` take `self` as the first argument: the log of a refused call names the plugin. Return value:

| Return value | When |
|---|---|
| `GWP_OK` | the call was made |
| `GWP_ERROR_NOT_MAIN_THREAD` | the call is not from the main thread (`! [plugin:<id>] [npc] <function> called outside the main thread, ignored`) |
| `GWP_ERROR_INVALID_ARGUMENT` | `self == NULL` (`! [npc] <function> called without the plugin handle (self), ignored`); for `character_*` — an online object that is not an inventory owner (an item, a physics object) |
| `GWP_ERROR_NOT_FOUND` | there is no online object with this id: offline, not in the game, `GWP_INVALID_OBJECT_ID` |
| `GWP_ERROR_INVALID_STATE` | there is no level (main menu, loading) |

The refusals `GWP_ERROR_INVALID_ARGUMENT` for an object of another class, `GWP_ERROR_NOT_FOUND`, and `GWP_ERROR_INVALID_STATE` are not written to the normal log (often this is just an NPC that went offline). With the `-addon_debug` key the log gets the line `~ [plugin:<id>] <function>: object <id> is not online` or `... is not a character (an inventory owner)`.

For an object that is not an inventory owner, the Lua methods quietly do nothing and return `false`; here such a call gets a code, and `character_is_talk_enabled` answers `0`. The order of codes and the general rule are in "[Changing the game and error codes](../conventions/#changing-the-game-and-error-codes)".

```cpp
// The "zombied" branch of the usability step of the meet manager (xr_meet): you cannot talk to a zombied NPC.
// A method of the plugin class (gwp::Plugin): self() is this plugin's handle, required by every function that changes the game.
void block_talk_with_zombied(GwpObjectId npc)
{
    // character_community reads the faction; NULL - not a character or no longer online.
    const char* community = api()->character_community(npc);
    if (!community || std::strcmp(community, "zombied") != 0)
        return;

    // Forbid the dialog and remove the hint above the crosshair, like Lua: npc:disable_talk(); npc:set_tip_text("").
    const GwpResult talk = api()->character_disable_talk(self(), npc);
    if (talk == GWP_ERROR_NOT_FOUND)
        return; // the NPC went offline between the check and the call: nothing more to do, this is not an error

    // Compare the result only with GWP_OK: the list of codes may grow.
    if (talk != GWP_OK)
        log().warn("disable_talk refused for {}: code {}", npc, talk);
    api()->object_set_tip_text(self(), npc, ""); // NULL also clears the hint
}
```

These calls are used by the fast path `gw_npc_input_usability` (see "[NPC planner](../goap/)"): the "zombied" and "wounded and hostile to the actor" branches of the usability step are a bare `disable_talk`, and they run natively; the meet manager's condlists stay in Lua.

## Luminosity and visibility: object_luminosity and npc_visibility_of

```c
GwpResult object_luminosity(GwpObjectId id, float* out);
GwpResult npc_visibility_of(GwpObjectId npc, GwpObjectId target, float* out);
```

How lit an object is and how close an NPC is to noticing it — the basis for stealth mechanics.

- `object_luminosity` — the light on the object now, normally `0..1`: the illumination that the renderer keeps for every rendered object (Lua `obj:get_luminocity()`). NPC visual memory and the actor's visibility icon in the HUD use the same value.
- `npc_visibility_of` — how far the visual memory of `npc` (a stalker or mutant) has progressed toward seeing `target`, `0..1`: `1` — it sees it (the target is among the objects the NPC currently sees, like `npc_see`); less — the share the NPC has already accumulated toward its threshold (the same calculation as the stealth HUD "eye" for the actor); `0` — not noticed at all.
- In case of any error, `out` is set to `0`.

| Code | `object_luminosity` | `npc_visibility_of` |
|---|---|---|
| `GWP_OK` | the value is in `out` | the value is in `out` |
| `GWP_ERROR_NOT_FOUND` | there is no such online object | `npc` or `target` is not online |
| `GWP_ERROR_INVALID_STATE` | there is no level; the object is not rendered (no light data yet) | there is no level |
| `GWP_ERROR_INVALID_ARGUMENT` | `out == NULL` | `out == NULL`; `npc` is not a creature with a visual memory (an item, the actor) |
| `GWP_ERROR_NOT_MAIN_THREAD` | the call is not from the main thread | the call is not from the main thread |

```cpp
// Stealth hint: how deep in shadow the actor is and how close the NPC is to noticing it.
// Both functions only read, so they do not need self
void StealthHint(const GwpEngineApi* api, GwpObjectId npc)
{
    if (!GWP_API_HAS(api, npc_visibility_of)) // step 2026-11-14
        return;
    const GwpObjectId actor = api->actor_id();

    float light = 0.f;
    // INVALID_STATE - the actor has not been rendered yet (first frames of the level): skip the hint
    if (api->object_luminosity(actor, &light) != GWP_OK)
        return;

    float seen = 0.f;
    // npc must be a stalker or mutant: they have a visual memory. For an item - INVALID_ARGUMENT
    if (api->npc_visibility_of(npc, actor, &seen) != GWP_OK)
        return;

    // seen == 1 - the NPC already sees the actor; 0..1 - the "eye" is filling: the darker (the smaller light),
    // the slower the value grows. Here the plugin decides, for example, whether to show a warning
    const bool warn = seen > 0.5f && seen < 1.f;
    (void)light;
    (void)warn;
}
```

## Differences from Lua

| | Lua | Plugin API |
|---|---|---|
| enemy | `npc:best_enemy()` — `game_object` or `nil` | `npc_best_enemy` — an id or `GWP_INVALID_OBJECT_ID` |
| danger | `npc:best_danger()` — `danger_object` or `nil`, one method per field | `npc_best_danger` — one structure per call |
| memory on a non-NPC | `memory_time` / `memory_position` raise a script error (`cannot access class member memory!`) | `0`, the log is not cluttered |
| faction on a non-inventory-owner | `npc:character_community()` — a script error and `nil` | `NULL` |
| item in hands on a non-inventory-owner | `npc:active_item()` — a script error | `inventory_active_item` — `GWP_INVALID_OBJECT_ID` |
| touches | `npc:iterate_feel_touch(func)` — `func(id)` for each object | `npc_feel_touch` — an array of ids per call, returns the full count |
| smart cover on a non-stalker | `npc:in_smart_cover()` — a script error and `true` | `npc_in_smart_cover` — `0` |
| critical wounding on a non-NPC | `npc:critically_wounded()` — a script error and `false` | `npc_critically_wounded` — `0` |
| visibility on a dead NPC | `npc:see(obj)` — a script error and `false` | `npc_see` — `0` |
| action of the main planner | `npc:motivation_action_manager():current_action_id()`, with `initialized()` before it | `npc_main_action` — `GWP_INVALID_ACTION_ID` while the planner has not been updated |
| visual memory | `npc:memory_visible_objects()` — an iterator of records, `o:object()` may return an already removed object; on a non-NPC — a script error, followed by `NODEFAULT` in the engine (a crash) | `npc_memory_visible_objects` — an array of ids of online objects only; on a non-NPC `0` |
| relation to a non-creature | `npc:relation(obj)` — a script error and `game_object.dummy` | `creature_relation` — `-1` |
| wounding on a non-stalker | `npc:wounded()` — a script error and `false` | `npc_wounded` — `0` |
| talk calls on a non-inventory-owner | `npc:enable_talk()` and others — no-op / `false`, no script error | `character_enable_talk` and others — `GWP_ERROR_INVALID_ARGUMENT` (in the log only with `-addon_debug`); `character_is_talk_enabled` — `0` |
| danger grenade | `npc:best_danger():dependent_object()` — `game_object` or `nil` | `npc_best_danger_dependent` — an id or `GWP_INVALID_OBJECT_ID` |
| health on a non-creature | `npc.health`, `npc.psy_health` — a script error and `-1` | `creature_health`, `creature_psy_health` — `-1.f` |
| time | `time_global()` | `level_time_ms()` — the same value |
| luminosity | `obj:get_luminocity()` | `object_luminosity` — a code instead of a value for an unrendered object |
| visibility | only "sees / does not see" (`npc:see(obj)`) and the threshold `npc:visibility_threshold()` | `npc_visibility_of` — the accumulated share toward the threshold, `0..1` |

## Example

A piece of `NpcVsHeli::compute` from the official plugin `GlobalWar/addons/gw_npc` (see "[NPC planner](../goap/#example-gw_npc-and-eva_npc_vs_heli)"): an enemy the NPC saw less than 10 seconds ago within 10 meters matters more than the helicopter — the NPC fights instead of hiding. The same condition in Lua is `get_cached_enemy_memory_data` in `axr_npc_vs_heli.script`.

```cpp
const uint32_t now = m_api->level_time_ms();
const GwpObjectId enemy = m_api->npc_best_enemy(npc);
if (enemy != GWP_INVALID_OBJECT_ID)
{
    const uint32_t seen = m_api->npc_memory_time(npc, enemy); // 0 - does not remember
    float seen_pos[3] = {};                                   // as in Lua: a zero vector for an unknown object
    m_api->npc_memory_position(npc, enemy, seen_pos);
    const float dx = npc_pos[0] - seen_pos[0];
    const float dy = npc_pos[1] - seen_pos[1];
    const float dz = npc_pos[2] - seen_pos[2];
    if (now - seen < 10000 && std::sqrt(dx * dx + dy * dy + dz * dz) < 10.f)
        return false;
}

// A grenade nearby, and the danger scheme has already raised the flag: running from it matters more.
GwpDanger danger{};
danger.size = sizeof(danger); // the size of our header's structure: the engine writes no more than that
if (m_api->npc_best_danger(npc, &danger) && danger.type == GWP_DANGER_GRENADE && danger_flag)
    return false;
```

## Group functions

| Function | Thread | Description |
|---|---|---|
| `npc_best_enemy(npc)` | main | best enemy; `GWP_INVALID_OBJECT_ID` — none |
| `npc_current_enemy(npc)` | main | current enemy (`get_enemy`; for a mutant, its enemy manager); `GWP_INVALID_OBJECT_ID` — none |
| `npc_best_danger(npc, out)` | main | main danger: `1` and `GwpDanger`, `0` — none |
| `npc_memory_time(npc, other)` | main | when the NPC last perceived `other`; `0` — does not remember |
| `npc_memory_position(npc, other, out_xyz)` | main | where the NPC last perceived `other`; `0` — does not remember |
| `character_community(id)` | main | the character's faction; `NULL` — none |
| `inventory_active_item(owner)` | main | the item in hands; `GWP_INVALID_OBJECT_ID` — none |
| `npc_feel_touch(npc, out, max)` | main | objects the NPC touches: writes up to `max` ids, returns how many there are in total |
| `npc_critically_wounded(npc)` | main | `1` — fell from a critical hit |
| `npc_in_smart_cover(npc)` | main | `1` — the stalker is in a smart cover |
| `npc_see(npc, other)` | main | `1` — the NPC sees `other` now |
| `npc_main_action(npc)` | main | the main planner's action now, `GWP_INVALID_ACTION_ID` — not updated |
| `npc_memory_visible_objects(npc, out, max)` | main | visual memory objects: writes up to `max` ids, returns how many there are in total |
| `creature_relation(id, other)` | main | relation: `0` friend, `1` neutral, `2` enemy, `3` worst enemy; `-1` — not creatures |
| `npc_wounded(npc)` | main | `1` — the `wounded` scheme's wounded flag |
| `npc_best_danger_dependent(npc)` | main | the main danger's grenade; `GWP_INVALID_OBJECT_ID` — none |
| `creature_health(id)` | main | health `0..1`; `-1.f` — not a creature |
| `creature_psy_health(id)` | main | psy health `0..1`; `-1.f` — not a creature |
| `character_is_talking(id)` | main | `1` — the object is in a dialog now |
| `character_enable_talk(self, id)` | main | allow a dialog with the object; `GwpResult` |
| `character_disable_talk(self, id)` | main | forbid a dialog with the object; `GwpResult` |
| `character_stop_talk(self, id)` | main | break the current dialog; `GwpResult` |
| `character_is_talk_enabled(id)` | main | `1` — a dialog is allowed |
| `object_set_tip_text(self, id, text)` | main | the use hint text; `NULL`/`""` — empty; `GwpResult` |
| `object_luminosity(id, out)` | main | the object's luminosity now, normally `0..1`; `GwpResult` |
| `npc_visibility_of(npc, target, out)` | main | how close the NPC is to seeing `target`, `0..1` (`1` — sees it); `GwpResult` |

Types: `GwpDanger`. Constants: `GWP_DANGER_*`. Time is `level_time_ms()` of the "[Level and world](../level/#level-time-level_time_ms)" group.

The functions are at the end of `GwpEngineApi`, version 0.1. Check for their presence like this (details in "[Versions and compatibility](../versioning/)"):

| Functions | `GWP_API_HAS(api, ...)` |
|---|---|
| `npc_best_enemy`, `npc_best_danger`, `npc_memory_time`, `npc_memory_position`, `character_community` | `character_community` |
| `inventory_active_item`, `npc_feel_touch` | `npc_feel_touch` |
| `npc_critically_wounded`, `npc_in_smart_cover` | `npc_in_smart_cover` |
| `npc_see` | `npc_see` |
| `npc_main_action` | `npc_main_action` |
| `npc_memory_visible_objects`, `creature_relation`, `npc_wounded`, `npc_best_danger_dependent`, `creature_health`, `creature_psy_health` | `creature_psy_health` |
| `character_is_talking` | `character_is_talking` |
| `character_enable_talk`, `character_disable_talk`, `character_stop_talk`, `character_is_talk_enabled`, `object_set_tip_text` | `object_set_tip_text` |
| `npc_current_enemy` | `npc_current_enemy` |
| `object_luminosity`, `npc_visibility_of` | `task_async` (plugin group step, 2026-11-14) |
