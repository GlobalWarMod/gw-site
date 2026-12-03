---
title: "Plugin API: character - money, relations, stats"
description: "The character group: a character's money, rank, reputation, name and faction, relations (personal and between factions), creature stats, dialog; the events npc_on_before_hit, monster_on_before_hit, actor_on_before_hit_ex, relation_on_changed, relation_on_before_action."
sidebar:
  label: "Character"
  order: 63
importedUpdated: 2026-11-18
---

The `character` group: a character's money, rank, reputation, name and faction, personal relations and faction relations,
stats of living creatures (health, stamina, radiation and so on). This page also covers the events
`npc_on_before_hit`, `monster_on_before_hit`, `relation_on_changed` and `relation_on_before_action`.

All functions of the group are called only from the main thread. Functions that change the game take `self` as the first argument and answer with a code (see "[Result and errors](#result-and-errors)"); query functions return a value. The functions are described below by section: money, rank and name, personal relations, factions, creature stats, dialog.

Availability check: `GWP_API_HAS(api, creature_change_condition)`; `character_start_dialog` — `GWP_API_HAS(api, task_async)` (the 2026-11-14 step, see "[Versions and compatibility](../versioning/)").

Related functions from other groups: the faction of an online character (`character_community`), a creature's relation to
another creature (`creature_relation`), health (`creature_health`, `creature_psy_health`) — in
"[NPC state](../npc/#character_community)";
the rank and faction of an offline character (`alife_object_rank`, `alife_object_community`) — in
"[Server objects](../alife/)".

## Who counts as a character

- A **character** is an inventory owner with a profile: the actor, a stalker, a trader. In A-Life it is a server "trader" object
  (`CSE_ALifeTraderAbstract`): mutants do not have one.
- A **mutant is not a character**, even if it has an inventory: it has no character profile. Money
  (`character_money`, `character_give_money`, `character_transfer_money`), reputation (`character_reputation`) and
  the overall attitude (`character_attitude`) do not accept a mutant: write functions answer
  `GWP_ERROR_INVALID_ARGUMENT`, read functions return the "none" value. The exception is reading the rank: a mutant has one
  (from its ltx).
- A **creature** (`creature_*`) is any living creature: the actor, a stalker, a mutant.
- For an unsuitable id, query functions return the "none" value from the table above and write nothing to the log. A call not from the main thread: a query function returns the same value and writes `! [character] <function> called outside the main thread, ignored`, a write function returns `GWP_ERROR_NOT_MAIN_THREAD`.
- Functions that change the game take `self` first and answer with a code (see "[Result and errors](#result-and-errors)").

## Money

```c
uint32_t  character_money(GwpObjectId id);
GwpResult character_give_money(const GwpPlugin* self, GwpObjectId id, int32_t amount);
GwpResult character_transfer_money(const GwpPlugin* self, GwpObjectId from, GwpObjectId to, uint32_t amount);
```

- **Online** characters only: the actor, a stalker, a trader. For everything else `character_money` is `0`; writing for a mutant (it is not a character) gives `GWP_ERROR_INVALID_ARGUMENT`.
- `character_give_money` is `obj:give_money(amount)`. A negative `amount` takes money away. If the character has less
  than is taken — `GWP_ERROR_INVALID_STATE`, the amount does not change. An amount larger than 32 bits — `GWP_ERROR_INVALID_ARGUMENT`.
- `character_transfer_money` is `from:transfer_money(amount, to)`. `from` has less than `amount` —
  `GWP_ERROR_INVALID_STATE`; `from == to` or an overflow of the amount at `to` — `GWP_ERROR_INVALID_ARGUMENT`.
- The new amount reaches the server object through a network event and stays in the save.
- For a character with infinite money (a story trader) the amount does not decrease — that is how the engine itself works.

## Rank, reputation, name and faction

```c
int32_t   character_rank(GwpObjectId id);
int32_t   character_reputation(GwpObjectId id);
uint32_t  character_name(GwpObjectId id, char* out, uint32_t cap);
GwpResult character_set_rank(const GwpPlugin* self, GwpObjectId id, int32_t rank);
GwpResult character_set_reputation(const GwpPlugin* self, GwpObjectId id, int32_t reputation);
GwpResult character_set_name(const GwpPlugin* self, GwpObjectId id, const char* name);
GwpResult character_set_community(const GwpPlugin* self, GwpObjectId id, const char* community);
```

**Reading works for online objects only.** `character_rank` / `character_reputation` are `obj:character_rank()` /
`character_reputation()`. A mutant has a rank too — from its ltx, but no reputation: `character_reputation` for a
mutant is `INT32_MIN`. `INT32_MIN` means not online or not a character (the rank of an offline object is `alife_object_rank`). `character_name` is `obj:character_name()`: the name that the
game shows; it writes no more than `cap - 1` bytes and a zero to `out`, and returns the full length without the zero (`out` can be `NULL`).
It accepts any online inventory owner, mutants too; `0` means not online or not an inventory owner.

**Writing works online and offline.**

- An online character is changed the same way as Lua `set_character_rank` / `set_character_reputation` /
  `set_character_name`, and its server object is changed along with it: the value stays in the save and at the next spawn.
- An offline character is changed on its server object. The engine sets an offline character's rank and reputation when its
  profile is first chosen, so the function first chooses the profile and then writes the value — it will not be overwritten later.
- A mutant's rank comes from ltx: `character_set_rank` for a mutant gives `GWP_ERROR_INVALID_ARGUMENT`.
- `character_set_name` with an empty name — `GWP_ERROR_INVALID_ARGUMENT`.
- `character_set_community` is Lua `set_character_community(community)` with the current squad and group: the
  faction and the engine team (`team`) change, the squad and group stay. Only a living character's team changes; for a dead one
  only the faction changes. For an offline character the faction and team of the server object change: it will come
  online already in the new faction and team. An unknown faction — `GWP_ERROR_INVALID_ARGUMENT`.

## Personal relations

```c
int32_t   character_goodwill(GwpObjectId from, GwpObjectId to);
GwpResult character_set_goodwill(const GwpPlugin* self, GwpObjectId from, GwpObjectId to, int32_t goodwill);
GwpResult character_force_goodwill(const GwpPlugin* self, GwpObjectId from, GwpObjectId to, int32_t goodwill);
int32_t   character_attitude(GwpObjectId from, GwpObjectId to);
GwpResult character_set_relation(const GwpPlugin* self, GwpObjectId from, GwpObjectId to, uint32_t relation);
```

A personal relation is stored in the A-Life relation registry by id, so it works for online and offline characters:
the actor, stalkers, traders. The numbers are the same as in `configs\creatures\game_relations.ltx`.

- `character_goodwill` is `from:goodwill(to)`: the personal relation of `from` to `to`. `0` (neutral) — it has not been set yet.
- **Allowed values for writing** are `-1000000 .. 1000000`; outside these bounds — `GWP_ERROR_INVALID_ARGUMENT`. This is
  much wider than the config limits and exists so that the sums the engine computes do not overflow (the overall attitude
  adds up five numbers).
- `character_set_goodwill` is `from:set_goodwill(value, to)`. The value is clamped to the
  `personal_goodwill_limits` limits.
- `character_force_goodwill` is `from:force_set_goodwill(value, to)`: the personal relation is picked so that
  together with the faction parts (the relation of `from`'s faction to `to` and the faction-to-faction relation) the result is
  `value`. Both must be A-Life characters. It is **not clamped** by the `personal_goodwill_limits` limits — only by the
  `-1000000 .. 1000000` range above.
- `character_attitude` is `from:general_goodwill(to)`: the sum the engine uses to decide "friend / enemy": the personal
  relation + reputation + rank + the faction's relation to the character + the faction-to-faction relation. **Online**
  characters only (the actor, a stalker, a trader); for a mutant and everything else — `0`.
- `character_set_relation` is `from:set_relation(relation, to)`: the personal relation becomes the value
  `goodwill_friend` / `goodwill_neutal` / `goodwill_enemy` from `game_relations.ltx` (the name `goodwill_neutal` is spelled that way in
  the config itself). `relation` is `GWP_RELATION_FRIEND` (0), `GWP_RELATION_NEUTRAL` (1), `GWP_RELATION_ENEMY` (2).
  `GWP_RELATION_WORST_ENEMY` (3) is rejected: Lua crashes on it. It works for offline characters too.
- `from == to` — `GWP_ERROR_INVALID_ARGUMENT`.

The `GWP_RELATION_*` numbers are the same as `creature_relation` returns and as Lua `game_object.friend` / `neutral` /
`enemy`. `GWP_RELATION_WORST_ENEMY` appears only in answers about mutants.

Every real change is a [`relation_on_changed`](#relation_on_changed) event.

## Factions

```c
int       community_exists(const char* community);
int32_t   community_goodwill(const char* community, GwpObjectId who);
GwpResult community_set_goodwill(const GwpPlugin* self, const char* community, GwpObjectId who, int32_t goodwill);
GwpResult community_change_goodwill(const GwpPlugin* self, const char* community, GwpObjectId who, int32_t delta);
int32_t   community_relation(const char* from, const char* to);
GwpResult community_set_relation(const GwpPlugin* self, const char* from, const char* to, int32_t goodwill);
```

Factions are given by names from `game_relations.ltx`: `"stalker"`, `"dolg"`, `"actor_dolg"` and so on.

**Store the faction name, not its number.** The list of factions is re-read on every content build in the main menu: an addon can add a faction or change the order, and the engine's internal indexes will be different after the content changes. So keep your own "per faction" tables keyed by name and build them at the start of a session (`alife_on_start`), not in `on_load`: a plugin loaded at game start goes through `on_load` still on base data, before the addons are mounted.

```cpp
// Our own reward multipliers per faction. The key is the name: the engine understands it with any set of addons,
// while a faction number in the list may point to a different faction after the content changes.
std::unordered_map<std::string, float> g_bounty;

// kBountyConfig - pairs "faction name, multiplier" read from the plugin's own ltx
void OnAlifeStart()                                    // from a subscription to alife_on_start: the session content is already built
{
    g_bounty.clear();                                  // the set of factions may have changed since the previous session
    for (const auto& [name, factor] : kBountyConfig)
        if (api()->community_exists(name.c_str()))     // the faction may be absent in this set of addons
            g_bounty[name] = factor;
}
```

- `community_exists` — `1` for a known name.
- `community_goodwill` is `relation_registry.community_goodwill(community, who)`: how the faction treats the character (online or offline). `0` — an unknown faction, or the relation has not been set.
- `community_set_goodwill` / `community_change_goodwill` are `set_community_goodwill` / `change_community_goodwill`. The result is clamped to the `community_goodwill_limits` limits. `who` must be an A-Life character. The value and the increment are in the `-1000000 .. 1000000` range, otherwise `GWP_ERROR_INVALID_ARGUMENT`.
- `community_relation` is `relation_registry.community_relation(from, to)`. The relation is **directional**: `(a, b)` and `(b, a)` are different values. `0` — an unknown name.
- `community_set_relation` is `set_community_relation`: sets one direction `from → to`. The value is in the `-1000000 .. 1000000` range, otherwise `GWP_ERROR_INVALID_ARGUMENT`.
- **There is no data until faction data is loaded.** Plugins load at start earlier than the engine reads factions, their relations, ranks and profiles. So in `on_init` of a plugin loaded at start, `community_exists`, `community_goodwill` and `community_relation` return `0`, and `community_set_relation`, `community_set_goodwill`, `community_change_goodwill` and `character_set_community` return `GWP_ERROR_INVALID_STATE`. Read factions on the `addons_content_applied` event or later (`alife_on_start`).

**The engine does not save the "faction to faction" table.** It is built from configs (together with addon files) on every content build — at game start before the menu is built, on a slot or pack change in the menu — and lives in process memory: loading a save does not restore it, and only `relation_registry.reset_relations_to_default()` returns it to the configs (the `relation_on_changed` event with the `reset` kind). A plugin that changes this table keeps its changes itself (`save_write`, see "[Data in the save](../save/)") and repeats them after every load — see "[Example: faction relations in the save](#example-faction-relations-in-the-save)".

Mod scripts keep their own table the same way: `game_relations.set_factions_community_num_save` writes pairs to the actor's save variables, and the Lua event `on_game_load` (it comes on the actor's spawn, after `alife_on_after_load`) restores them. If a plugin changes the same pairs, repeat your values later — in `actor_on_spawn`. On a new game `util_relations` resets the table to the configs on the actor's first update and applies its own again. Lua addons use `addons.relations.*` for this ("[Faction relations](../../../addons/lua_api/#faction-relations)"): the base game saves their entries and drops an entry when someone else changes the pair (on `relation_on_changed`, a plugin included).

A faction's relations to a character (`community_goodwill`) are stored in the A-Life relation registry and are saved with it.

## Creature stats

```c
float     creature_condition(GwpObjectId id, uint32_t condition);
GwpResult creature_set_condition(const GwpPlugin* self, GwpObjectId id, uint32_t condition, float value);
GwpResult creature_change_condition(const GwpPlugin* self, GwpObjectId id, uint32_t condition, float delta);
```

| Constant | Number | What it is | Lua |
|---|---|---|---|
| `GWP_COND_HEALTH` | 0 | health, `-0.01 .. GWP_COND_HEALTH_MAX`; at `0` the creature dies | `obj.health` |
| `GWP_COND_POWER` | 1 | stamina, `0 .. GWP_COND_POWER_MAX` | `obj.power` |
| `GWP_COND_RADIATION` | 2 | radiation dose, `0 ..` the creature's maximum (`1` by default) | `obj.radiation` |
| `GWP_COND_BLEEDING` | 3 | the bleeding rate of all open wounds; the only thing you can write is closing the wounds | `obj.bleeding` |
| `GWP_COND_PSY_HEALTH` | 4 | psy health, `0 .. 1` | `obj.psy_health` |
| `GWP_COND_MORALE` | 5 | morale, `0 .. 1` | `obj.morale` |
| `GWP_COND_SATIETY` | 6 | satiety, `0 .. 1`, actor only | `obj.satiety` (always `1`, see below) |
| `GWP_COND_ALCOHOL` | 7 | intoxication, `0 .. 1`, actor only | — |
| `GWP_COND_HEALTH_MAX` | 8 | the upper bound of health, `0 < max <= 1` (`1` if nothing lowered it); not saved | — |
| `GWP_COND_POWER_MAX` | 9 | the upper bound of stamina, `0.1 .. 1`; not saved | — |

`GWP_COND_COUNT` (10) is the number of stats.

**Upper bounds are not saved.** `GWP_COND_HEALTH_MAX` and `GWP_COND_POWER_MAX` live only in the online object: on the
creature's next spawn (going online) and on a save load they return to the values from ltx. A plugin that
needs a persistent bound keeps it itself (`save_write`) and sets it again after the spawn.

**creature_condition** is the value right now. `-1.f` — an unknown stat, not an online creature, satiety and
intoxication of a non-actor. Satiety is the actor's **real** satiety: Lua `obj.satiety` always returns `1` (an
engine defect: the base condition class is read, not the actor's conditions).

**creature_set_condition** is an absolute value, applied immediately, clamped to the range:

- health — like Lua `set_health_ex`: at `0` and below the creature dies on its next update;
- bleeding — only `0`: all wounds are closed. Any other value is `GWP_ERROR_NOT_SUPPORTED`: wounds appear
  only from hits;
- `GWP_COND_HEALTH_MAX` — `0 < max <= 1`, otherwise `GWP_ERROR_INVALID_ARGUMENT`;
- `GWP_COND_POWER_MAX` — clamped to the `0.1 .. 1` range;
- whatever hits and Lua changed in this frame is added on top at the creature's next update.

**creature_change_condition** works the way Lua properties work: in Lua `obj.health = x` does **not set** health but
adds `x`, and the increment is applied at the creature's next condition update (`UpdateCondition`). The function does
the same:

- health, stamina, radiation, psy health, morale — `delta` is added at the next update. A negative
  health increment for an invulnerable creature (god mode) is ignored, as in Lua;
- bleeding — a negative `delta` closes wounds by `|delta|` (Lua `obj.bleeding = amount` heals by `amount`);
  `0` does nothing; a positive one — `GWP_ERROR_NOT_SUPPORTED`;
- satiety, intoxication and both upper bounds change immediately. Intoxication is clamped to the `0 .. 1` range immediately:
  a read right after the call is already in range. The new health bound (current + `delta`) must be within
  `0 < max <= 1`, otherwise `GWP_ERROR_INVALID_ARGUMENT` and the bound does not change; the stamina bound is clamped to the
  `0.1 .. 1` range.

Both write functions refuse a dead creature (`GWP_ERROR_INVALID_STATE`), and for satiety and intoxication of a non-actor —
`GWP_ERROR_INVALID_ARGUMENT`. NaN and infinity — `GWP_ERROR_INVALID_ARGUMENT`.

## Dialog: character_start_dialog

```c
GwpResult character_start_dialog(const GwpPlugin* self, GwpObjectId npc, int disable_break);
```

The actor starts a dialog with an online character — like a player pressing "use" on them, or Lua
`db.actor:run_talk_dialog(npc, disable_break)`. The talk window opens only when both can talk: the actor
is alive and not already in a dialog, and the character is alive and has talking enabled (`character_is_talk_enabled`). The character may
refuse.

- `disable_break = 1` — the player cannot leave the dialog with Esc, only with a phrase.
- `GWP_OK` — the dialog started (the window is open).
- `GWP_ERROR_INVALID_STATE` — no level or no living actor; the actor is already in a dialog; the character refused (talking
  is off, dead).
- `GWP_ERROR_NOT_FOUND` — there is no online object with this id; `GWP_ERROR_INVALID_ARGUMENT` — it is not a character (or the
  actor itself).
- An NPC line with voice — a sound at the head bone: `sound_play_attached(self, path, npc, "bip01_head", ...)` from the group
  "[Sound, particles and effectors](../effects/#sound-at-an-objects-bone-sound_play_attached)".

```cpp
// A stalker starts talking to the actor when the actor comes closer than 3 m (the distance check is in the calling code).
// npc - the id of an online stalker, self() - the plugin descriptor: the function changes the game and takes it first
void Approach(gwp::Plugin& plugin, GwpObjectId npc)
{
    const GwpEngineApi* api = plugin.api();
    if (!GWP_API_HAS(api, character_start_dialog))
        return; // an old engine: a dialog only by the player's key

    // disable_break = 0: the player can leave the conversation with Esc - a forced dialog must not lock the player in
    const GwpResult r = api->character_start_dialog(plugin.self(), npc, 0);
    if (r == GWP_ERROR_INVALID_STATE)
        return; // the actor is already talking, dead, or the stalker does not want to talk - try again on the next approach
    // GWP_OK - the window is open; dialog events (phrases) go on the usual way, as with a player's dialog
}
```

## Events

### npc_on_before_hit and monster_on_before_hit

A hit on a **living** stalker (`CAI_Stalker::Hit`) or mutant (`CBaseMonster::Hit`) before the engine started
processing it. They are sent only if the event has subscribers.

| # | Type | What |
|---|---|---|
| 0 | `OBJECT` | the stalker / mutant that was hit |
| 1 | `NUMBER` | the hit power — the **raw** weapon power |
| 2 | `VEC3` | the hit direction in world coordinates |
| 3 | `OBJECT` or `NIL` | who dealt the hit |
| 4 | `INT` | the bone that was hit, `-1` — no bone |
| 5 | `INT` | the hit type `GWP_HIT_*` (the Lua `hit.*` numbers, see "[object_hit](../objects/#object_hit)") |
| 6 | `NUMBER` | the hit impulse |

- **Stalker:** the event comes before rank immunity and bone armor, before the wound sound, hit memory, the Lua callback
  `hit` and `npc_on_hit_callback`. The power is the one that came from the weapon, still without the NPC's protection. For an **invulnerable** stalker
  the event does not come: the engine discards its hits anyway.
- **Mutant:** before skin armor, a critical wound, damage and `monster_on_hit_callback`. It does not come for an invulnerable
  mutant and for a collision hit that the mutant ignores.
- **A mutant whose own `Hit` intercepts the hit before `CBaseMonster::Hit`** does not get the event: the burer's shield,
  the psy dog's phantom, a bloodsucker with collision hits turned off. Rats and crows are not `CBaseMonster`, they have no events
  at all.
- A poltergeist's hit reaction and a zombie's fake death trigger **even when the hit is cancelled**: they sit in the mutant
  code around the `CBaseMonster::Hit` call and do not account for the cancellation.
- Traders (`CAI_Trader`) and the actor do not get these events. For the actor — `actor_on_before_hit_ex` with the same schema
  (see [below](#actor_on_before_hit_ex)) and the script `actor_on_before_hit`.

**The result.** Before dispatch the result is a `NUMBER`, the hit power. A handler can write:

| Result after dispatch | What the engine will do |
|---|---|
| a finite `NUMBER` greater than `0` | the new hit power; above `FLT_MAX` — clamped to `FLT_MAX` |
| an `INT` greater than `0` | the new hit power |
| `NUMBER` or `INT` `<= 0` | the hit is **cancelled entirely**, like `false` |
| `BOOL` `false` | the hit is **cancelled entirely**: no damage, no impulse, no callbacks |
| `BOOL` `true` | the hit with the original power (argument 1) |
| `NIL`, NaN, infinity, another type | the hit with the original power (argument 1) |

**Why `0` is a cancellation and not "a hit without damage".** After the event the engine adds damage itself: finishing off a wounded
stalker is power `1000`, and for a mutant with skin armor `powerMonster` is added to the power. A hit with power `0` would still
deal damage, so "no damage" happens only when there is no hit at all. A negative number is not
turned into `0` either, it cancels the hit.

**The result is shared, the last writer wins.** Lua subscribers change the result first, then native
plugins; the next one sees what the previous one wrote. `true` or `nil` return the original power and **cross out** the
number written by the previous subscriber. So read the current result value, not argument 1, if
you want to combine your adjustment with someone else's, and do not write `true` to "let the hit through" — just write nothing.

- A native subscriber reads and changes the result through `gwp::EventView` (`result_number`, `set_result_number`,
  `set_result(false)`) or directly through `*event->result` (the `GwpValue` structure, see
  "[Event result](../events/#event-result)").
  `set_result` accepts only `bool`: a call with a number will not compile (`set_result(T) = delete`), the new power is
  written with `set_result_number`.
- A Lua subscriber gets the table `{ret_value = power}` as the last argument and changes `flags.ret_value`.
- A batch subscription (`GWP_SUBSCRIBE_BATCH`) does not see the result: batch records have `result == NULL`.
- The base game itself is subscribed to `npc_on_before_hit` from Lua: the resists of the player's companions (`axr_companions.script`, priority
  `-100`, by default bullets ×0.7, explosions ×0.6) reduce the hit power against a companion squad member. The plugin is called
  after all Lua subscribers and sees the power already with the resist, while argument 1 is without it. See "[Companion damage
  resists](../../../addons/lua_api/#companion-damage-resistances)".

### actor_on_before_hit_ex

A hit on a **living** actor in a readable form — a replacement for `actor_on_before_hit` for plugins. In the script
`actor_on_before_hit` the hit reaches a plugin as a `LUA_REF` (the Lua `hit` userdata, its fields cannot be read); here it comes as numbers,
following the `npc_on_before_hit` schema. It is sent only if the event has subscribers. Added 2026-11-14 (the
`GWP_API_HAS(api, task_async)` step); the event row is in the "[Event list](../events_list/)".

| # | Type | What |
|---|---|---|
| 0 | `OBJECT` | the actor |
| 1 | `NUMBER` | the hit power **after** belt artefacts and the Lua `actor_on_before_hit` handlers |
| 2 | `VEC3` | the hit direction in world coordinates |
| 3 | `OBJECT` or `NIL` | who dealt the hit |
| 4 | `INT` | the bone that was hit, `-1` — no bone |
| 5 | `INT` | the hit type `GWP_HIT_*` |
| 6 | `NUMBER` | the hit impulse |

- **Order.** First `_G.CActor__BeforeHitCallback` (the Lua event `actor_on_before_hit`); if it let the hit through —
  `actor_on_before_hit_ex`; then the Lua callback `hit` and `actor_on_hit_callback`. A hit cancelled by Lua does not
  come here. The old `actor_on_before_hit` event does not change.
- It does not come in god mode (invulnerability) and for a dead actor.
- **The result is like `npc_on_before_hit`** (the table above): before dispatch the `NUMBER` power; a subscriber writes a new
  power, and `false` or a power `<= 0` cancels the hit entirely (no damage, no callbacks); `true`, `nil` and another type —
  the original power. The result is shared, Lua subscribers go first, then plugins, and the last writer wins.
- `GWP_SUBSCRIBE_OBJECT` with the actor object works here: the first argument is an `OBJECT` (for `actor_on_update` the first
  argument is a `LUA_REF` of the binder, and the object filter never triggers there).

```cpp
// A subscription in on_init(). "Lucky" armor: every fifth bullet hit on the actor is weakened by 25 %
subscribe("actor_on_before_hit_ex", [this](const gwp::EventView& e) {
    // The hit type is argument 5; bullet wounds are GWP_HIT_FIRE_WOUND
    if (e.integer(5, -1) != GWP_HIT_FIRE_WOUND)
        return;
    if (++m_bullet_hits % 5 != 0) // uint32_t m_bullet_hits - a member of the plugin class
        return;
    // Take the power from the result, not from argument 1: another subscriber (Lua or a plugin) may have changed it already,
    // and our adjustment must combine with theirs, not cross it out
    const double power = e.result_number(e.number(1));
    e.set_result_number(power * 0.75);
});
```

### relation_on_changed

A real change of a relation in the registry. It is sent only if the event has subscribers. Writing the same
value does not produce an event.

| # | `goodwill` | `community_goodwill` | `community_relation` | `reset` |
|---|---|---|---|---|
| 0 | `STRING` `"goodwill"` | `STRING` `"community_goodwill"` | `STRING` `"community_relation"` | `STRING` `"reset"` |
| 1 | `INT` the id of the one whose relation it is (`from`) | `STRING` faction | `STRING` the `from` faction | `NIL` |
| 2 | `INT` the id of the one the relation is toward (`to`) | `INT` character id | `STRING` the `to` faction | `NIL` |
| 3 | `NUMBER` previous value | `NUMBER` previous value | `NUMBER` previous value | `NIL` |
| 4 | `NUMBER` new value | `NUMBER` new value | `NUMBER` new value | `NIL` |

- `goodwill` — a personal relation: `character_set_goodwill`, `character_force_goodwill`, `character_set_relation`,
  Lua `set_goodwill`, `change_goodwill`, `force_set_goodwill`, `set_relation`, and changes the engine makes
  itself (relation registry actions on hits, kills, help). For `force_set_goodwill` the new value is the personal part,
  not the total that was requested.
- `community_goodwill` — a faction's relation to a character: `community_set_goodwill`, `community_change_goodwill`,
  Lua `set_community_goodwill`, `change_community_goodwill` and engine actions.
- `community_relation` — a faction's relation to a faction: `community_set_relation`, Lua `set_community_relation`.
- `reset` — `relation_registry.reset_relations_to_default()` returned the faction table to the configs. It comes on
  **every** call, even if the table was already as in the configs and nothing changed. Separate
  `community_relation` events for each pair do not come in this case.
- The new value of `set_goodwill` / `set_community_goodwill` is already after clamping to the limits from
  `game_relations.ltx`. `force_set_goodwill` (`character_force_goodwill`) has no limits: the value is not clamped.
- Ids come as numbers (`INT`), not objects: the character may be offline.
- **Be careful about changing relations inside a handler.** A handler that changes a relation itself (for example,
  rolls back someone else's change) triggers `relation_on_changed` again, inside itself. A rollback that changes
  the value again sends the event in a loop up to the bus nesting limit (32), after which the dispatch is skipped — and
  subscribers will no longer see the latest changes. Check that the value really needs changing (compare with
  argument 4), and do not roll back your own writes.

### relation_on_before_action

The engine is about to change a personal relation toward the one who acted: the actor or a stalker hit a stalker, killed them or
helped them in a fight. These are relation registry actions (`RELATION_REGISTRY::Action`), and their numbers come from the section
`[action_points]` of the file `configs\creatures\game_relations.ltx`. An event with a result: a subscriber can replace
the change or cancel it. It is sent only if the event has subscribers.

| # | Type | What |
|---|---|---|
| 0 | `STRING` | the action: `attack` (a hit the stalker survived), `kill` (a kill), `fight_help_human` / `fight_help_monster` (help in a fight with a human / a mutant) |
| 1 | `OBJECT` | who acted: the actor or a stalker |
| 2 | `OBJECT` | the stalker the action was done to (for help — the one who was helped) |
| 3 | `INT` | this stalker's relation to the one who acted before the action, `GWP_RELATION_*`; `-1` — unknown |
| 4 | `NUMBER` | the change of the personal relation that the engine calculated |
| 5 | `BOOL` | `attack`: the `danger_*` table was used (the stalker has an enemy chosen — a human hostile to the one who acted), otherwise `free_*`; for other actions `false` |
| 6 | `INT` | `attack`: the hit type `GWP_HIT_*` (a knife strike comes as `GWP_HIT_WOUND`); for other actions `-1` |
| 7 | `NUMBER` | `attack`: how much health the hit took, `0..1`; for other actions `0` |

- **Result.** Before dispatch the result is a `NUMBER`, the engine's change. A subscriber writes another number
  (`set_result_number`) or `false` (`set_result(false)`) — then the relation does not change. `0` also cancels
  the change. The result is shared: Lua subscribers get it first, then plugins, and the last writer wins.
  Read `result_number()`, not argument 4, so as not to cross out whoever changed the number earlier.
- **Who it is applied to.** The new change goes to everyone the engine was changing anyway: members of the stalker's group with the same
  team / squad / group (for `kill` — without the victim). The faction part (`Sympathy`) changes in the same proportion.
  The reputation and rank of the one who acted change as usual, the event does not touch them.
- **When it does not come.** When the engine is not changing anything anyway: a change of `0`, a stalker's hit on a stalker, a stalker
  killing one of their own faction, `attack` more often than once per `min_attack_delta_time` during continuous fire.
  A lethal hit gives only `kill`, without `attack`.
- **Order.** `kill` comes from `CEntityAlive::Die` before the Lua callback `death` and `npc_on_death_callback`.
  `fight_help_*` comes inside the hit handling, before the `attack` of the same hit. The changes the engine writes later
  come in `relation_on_changed`.
- The event is used by the `gw_npc` plugin (the `relation_guard` part, settings in `configs\plugins\gw_npc\relation_guard.ltx`): friendly fire
  in combat is softened, a squad's grudge builds up and fades with time.

Example: an explosion hit on your own side costs half as much.

```cpp
// A subscription in on_init(). Arguments and result are as in the table above
subscribe("relation_on_before_action", [this](const gwp::EventView& e) {
    // Only the actor's hits: we do not touch stalkers' relations to other stalkers
    if (e.string(0) != "attack" || e.object(1) != api()->actor_id())
        return;
    // Take the change from the result: another subscriber may have changed it already
    const double delta = e.result_number(e.number(4));
    // Only a penalty (leave a bonus and -1 against an enemy as is) and only an explosion
    if (delta < -1.0 && e.integer(6, -1) == GWP_HIT_EXPLOSION)
        e.set_result_number(delta * 0.5); // the engine rounds to an integer itself
});
```

## Result and errors

| Code | When |
|---|---|
| `GWP_OK` | the change was made |
| `GWP_ERROR_NOT_MAIN_THREAD` | a call not from the main thread; in the log `! [plugin:<addon id>] [character] <function> called outside the main thread, ignored` |
| `GWP_ERROR_INVALID_ARGUMENT` | `self == NULL` (in the log `! [character] <function> called without the plugin handle (self), ignored`); the object exists but is not a character / not a creature (a mutant for money and for writing rank, reputation, name, faction; an item and so on); `from == to`; an empty name; an unknown faction; `relation` is not `FRIEND` / `NEUTRAL` / `ENEMY`; a relation value or increment outside `-1000000 .. 1000000`; a money amount that does not fit in 32 bits; an unknown stat; satiety or intoxication of a non-actor; NaN or infinity; a health upper bound outside `0 < max <= 1` |
| `GWP_ERROR_NOT_FOUND` | there is no object with this id: for money and stats — online; for rank, reputation, name, faction and relations — neither online nor in A-Life |
| `GWP_ERROR_NOT_SUPPORTED` | bleeding: `creature_set_condition` with a non-`0` value, `creature_change_condition` with a positive `delta` |
| `GWP_ERROR_INVALID_STATE` | no game (A-Life) or level; the character has less money than is taken or transferred; the creature is dead; `character_start_dialog` — no living actor, the actor is already in a dialog, the character refused |

Refusals, except a call without `self` and a call not from the main thread, are written to the log only with the `-addon_debug` switch:
`~ [plugin:<addon id>] <function>: <reason>`.

## Example: friendly fire and bullets against veterans

The plugin cancels hits by stalkers of the same faction (friendly fire) and lowers the power of bullets against veterans by 30 %.

```cpp
#include <gwp/gwp.hpp>

#include <cstring>

// Engine handles are needed inside the handler: pass them through user
struct HitState
{
    const GwpEngineApi* api = nullptr;
    const GwpPlugin* self = nullptr;
};

// The rank from which a stalker counts as a veteran: the rating line in configs\creatures\game_relations.ltx
// (..., professional, 7000, veteran, 9000, ...) - a veteran starts at 7000
constexpr int32_t kVeteranRank = 7000;

void GWP_CALL OnNpcBeforeHit(void* user, const GwpEvent* raw)
{
    const HitState& state = *static_cast<const HitState*>(user);
    const GwpEngineApi* api = state.api;
    // EventView reads arguments and the result with a type check: a wrong type gives a fallback, not garbage from the union
    const gwp::EventView event(raw);

    // A plugin can also send the event (event_emit) with fewer arguments or without a result: check
    if (event.size() < 7 || !event.has_result())
        return;

    // Another subscriber already cancelled the hit (result = false) - do nothing.
    // result_bool(true): the fallback is true if the result is not a BOOL (usually it is a NUMBER - the power)
    if (!event.result_bool(true))
        return;

    const GwpObjectId victim = event.object(0);
    if (victim == GWP_INVALID_OBJECT_ID)
        return;
    // There may be no attacker (NIL): for example, a hit from an anomaly - then object(3) gives GWP_INVALID_OBJECT_ID
    const GwpObjectId who = event.object(3);
    const int64_t hit_type = event.integer(5, -1);

    // 1. Friendly fire: the attacker has the same faction - cancel the hit entirely.
    // character_community (npc.md) returns NULL for objects without an inventory (an anomaly), and "monster" for a mutant
    if (who != GWP_INVALID_OBJECT_ID && who != api->actor_id())
    {
        const char* victim_community = api->character_community(victim);
        const char* who_community = api->character_community(who);
        if (victim_community && who_community && std::strcmp(victim_community, who_community) == 0)
        {
            // Write BOOL false to the shared result: the engine will deal no damage and no impulse, and there will be no callbacks.
            // A plugin subscribed later can overwrite the result: the last writer wins
            event.set_result(false);
            return;
        }
    }

    // 2. Veterans: only bullets (GWP_HIT_FIRE_WOUND) and only a rank from kVeteranRank
    if (hit_type != GWP_HIT_FIRE_WOUND || api->character_rank(victim) < kVeteranRank)
        return;

    // The current power is from the result, not from argument 1: another subscriber may have changed it already.
    // result_number understands both NUMBER and INT; if there is another type (NIL from Lua), take the original power from argument 1
    const double power = event.result_number(event.number(1));

    // The power here is raw (before bone armor and rank immunity), the engine will apply them to our number.
    // Write the new power with set_result_number: set_result accepts only bool (a call with a number will not compile).
    // A number <= 0 would cancel the hit entirely - here power * 0.7 stays positive
    event.set_result_number(power * 0.7);
}

// The subscription is made from plugin initialization. state must live as long as the subscription (a static variable or a class field)
bool SubscribeHits(HitState& state, const GwpEngineApi* api, const GwpPlugin* self)
{
    state.api = api;
    state.self = self;
    return api->event_subscribe(self, "npc_on_before_hit", &OnNpcBeforeHit, &state) != GWP_INVALID_SUBSCRIPTION_ID;
}
```

The same from Lua: the flags table comes as the last argument, and the power is in `flags.ret_value`.

```lua
event_bus.subscribe("npc_on_before_hit", function(npc, power, dir, who, bone, hit_type, impulse, flags)
  -- The hit was already cancelled (false) or someone wrote a non-number - do not interfere
  if type(flags.ret_value) ~= "number" then
    return
  end
  -- The actor's bullet: who is the attacker's game_object or nil, hit_type is the hit.* numbers (bone is not needed here)
  if who and db.actor and who:id() == db.actor:id() and hit_type == hit.fire_wound then
    -- Double the current power: the engine reads flags.ret_value after all Lua handlers
    flags.ret_value = flags.ret_value * 2
  end
end)
```

## Example: faction relations in the save

The engine does not save the "faction to faction" table. The plugin remembers its changes, writes them to its save
block and repeats them after loading.

```cpp
#include <gwp/gwp.hpp>

#include <map>
#include <sstream>
#include <string>
#include <utility>

// The plugin's changes: (from, to) -> value. This is the plugin's own data, the engine does not store it
struct RelationsState
{
    const GwpEngineApi* api = nullptr;
    const GwpPlugin* self = nullptr;
    std::map<std::pair<std::string, std::string>, int32_t> changes;
};

// Change a relation and remember it: only through this function, so that nothing is lost on save
GwpResult SetCommunityRelation(RelationsState& state, const char* from, const char* to, int32_t goodwill)
{
    const GwpResult r = state.api->community_set_relation(state.self, from, to, goodwill);
    if (r == GWP_OK)
        state.changes[{ from, to }] = goodwill; // one direction: (to, from) is a different entry
    return r;
}

// Repeat all the changes: after a load the table in memory can be anything (configs or the previous session)
void ApplyAll(RelationsState& state)
{
    for (const auto& [pair, goodwill] : state.changes)
        state.api->community_set_relation(state.self, pair.first.c_str(), pair.second.c_str(), goodwill);
}

// alife_on_start: a new session - reset our own state, the save data will be read later (alife_on_load)
void GWP_CALL OnAlifeStart(void* user, const GwpEvent*)
{
    static_cast<RelationsState*>(user)->changes.clear();
}

// alife_on_before_save: write the changes as the text "from to value", one line per pair
void GWP_CALL OnBeforeSave(void* user, const GwpEvent*)
{
    RelationsState& state = *static_cast<RelationsState*>(user);
    std::ostringstream text;
    for (const auto& [pair, goodwill] : state.changes)
        text << pair.first << ' ' << pair.second << ' ' << goodwill << '\n';
    const std::string data = text.str();
    // Format version 1: if the format changes, save_read will return the number, and an old save can still be read
    state.api->save_write(state.self, 1, data.data(), static_cast<uint32_t>(data.size()));
}

// alife_on_load: read our block; GWP_ERROR_NOT_FOUND - a save without the plugin's data, this is not an error
void GWP_CALL OnLoad(void* user, const GwpEvent*)
{
    RelationsState& state = *static_cast<RelationsState*>(user);
    uint32_t version = 0;
    const void* data = nullptr;
    uint32_t size = 0;
    if (state.api->save_read(state.self, &version, &data, &size) != GWP_OK || version != 1)
        return;
    // The pointer belongs to the engine: parse it right away
    std::istringstream text(std::string(static_cast<const char*>(data), size));
    std::string from, to;
    int32_t goodwill = 0;
    while (text >> from >> to >> goodwill)
        state.changes[{ from, to }] = goodwill;
}

// actor_on_spawn: comes after every load and AFTER the Lua on_game_load, where the mod scripts
// restore their pairs. Apply our values last so that they are not overwritten
void GWP_CALL OnActorSpawn(void* user, const GwpEvent*)
{
    ApplyAll(*static_cast<RelationsState*>(user));
}

bool InitRelations(RelationsState& state, const GwpEngineApi* api, const GwpPlugin* self)
{
    state.api = api;
    state.self = self;
    // Subscriptions are made from plugin initialization; state lives as long as the plugin
    return api->event_subscribe(self, "alife_on_start", &OnAlifeStart, &state) != GWP_INVALID_SUBSCRIPTION_ID &&
        api->event_subscribe(self, "alife_on_before_save", &OnBeforeSave, &state) != GWP_INVALID_SUBSCRIPTION_ID &&
        api->event_subscribe(self, "alife_on_load", &OnLoad, &state) != GWP_INVALID_SUBSCRIPTION_ID &&
        api->event_subscribe(self, "actor_on_spawn", &OnActorSpawn, &state) != GWP_INVALID_SUBSCRIPTION_ID;
}
```

## Rules

- Change the rank, reputation, name and faction of an offline character with this group's functions: they write the server object, and the value survives until the spawn and the save. To read offline, use `alife_object_rank` / `alife_object_community`.
- "Like Lua" (`obj.health = delta`) is `creature_change_condition`; the exact value is `creature_set_condition`. Read the actor's satiety with `creature_condition(id, GWP_COND_SATIETY)`, not with Lua `obj.satiety`.
- The engine does not save the "faction to faction" table or the upper bounds of health and stamina: keep them yourself and set them again after a load or spawn.
- In `npc_on_before_hit` / `monster_on_before_hit` handlers read the current result, not argument 1, and do not overwrite another subscriber's `false`. Do not write `true` or `nil` "just in case": it returns the original power and crosses out someone else's number. Write the new power with `set_result_number` (or directly into a `GwpValue` of type `GWP_T_NUMBER`), not with `set_result`: it has only a `bool` overload.
- To make a hit deal no damage, cancel it (`false` or a power `<= 0`): there is no such thing as "a hit without damage", the engine adds damage itself after the event.
- `relation_on_changed` also comes on changes the engine makes itself (a hit, a kill): the handler must be cheap. When you change a relation inside a handler, remember re-entering the event (the nesting limit is 32).
- Relation values a plugin writes are in the `-1000000 .. 1000000` range.

## Differences from Lua

- A Lua method on an object of the wrong class writes a script error; the group's functions answer with a code or a "none" value without writing to the log.
- An unknown faction in Lua `relation_registry.community_goodwill` / `set_community_goodwill` / `community_relation` / `set_community_relation` crashes the game (`R_ASSERT` "item not found"); here it is `GWP_ERROR_INVALID_ARGUMENT` or `0`.
- `character_set_relation` with `GWP_RELATION_WORST_ENEMY` is rejected (Lua crashes on it) and works for offline characters (the Lua method works only for online objects).
- `character_set_name` writes the server object too: the name survives a save and going offline (Lua `set_character_name` changes only the client object). Rank, reputation, name and faction can also be set for an offline character; the `game_object` Lua methods exist only for online objects.
- `character_give_money` does not take the amount below zero: if there is not enough, `GWP_ERROR_INVALID_STATE`, the amount does not change.
- Lua `obj.satiety` is always `1`; `creature_condition` returns the actor's real satiety. Lua properties (`obj.health = x`) are increments at the next update: `creature_change_condition` works the same way, while `creature_set_condition` sets the absolute value immediately.
- `npc_on_before_hit` / `monster_on_before_hit` come **before** damage and let you change or cancel the hit; the Lua callbacks `npc_on_hit_callback` / `monster_on_hit_callback` come after it.
