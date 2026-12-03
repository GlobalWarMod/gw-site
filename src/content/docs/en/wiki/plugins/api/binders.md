---
title: "Plugin API: object binders"
description: "Plugin binders: callbacks for spawn, update, going offline and save state for every online object, matched by class and section mask."
sidebar:
  label: "Object binders"
  order: 54
importedUpdated: 2026-11-18
---

The group is available since version **0.1**.

A binder is a set of plugin callbacks for the life of every online object whose class or section matches a condition: the object appeared on the level, was updated by the scheduler, went offline. It is the native analogue of a Lua binder (`script_binding` in ltx, `bind_stalker.script`, `motivator_binder` in `xr_motivator.script`), but it lives **next to** it, not instead of it: `script_binding` in the configs does not change, and the object's Lua binder works as before.

For a C++ plugin on `gwp::Plugin` it is simpler: the `gwp::Binder` class with virtual methods `on_reinit` / `on_spawn` / `on_destroy` / `on_update` (and `saves_state` / `on_save` / `on_load` for the object's state in the save) and `bind(class_id, section_mask, binder)` — see "[Through gwp::Plugin](#through-gwpplugin)". The engine functions below are described as a reference.

## How it works

- The plugin calls `binder_register` with a condition (the object's class and/or a section mask) and a table of callbacks `GwpBinderVTable`. The engine copies the table and returns a `GwpBinderId`.
- The condition is checked once for each object — at its spawn (for objects that are already online — at binder registration). If it matches, the object is "attached" to the binder and gets its callbacks until it goes offline.
- Objects are passed by id (`GwpObjectId`). Nothing is stored inside the engine object; the plugin keeps per-object state itself (for example, `std::unordered_map<GwpObjectId, State>`) and cleans it in `on_destroy`.
- Any number of binders from different plugins can be attached to one object. At each point the object's Lua binder runs first, then plugin binders in the order of engine slots (except `on_destroy`, see below). Usually this is the registration order, but a slot freed by `binder_unregister` is taken by the next registered binder, and it is called earlier than binders registered before it.
- Updates do not come one per object but as a **batch**: one `on_update` call per binder per frame with an array of `{id, dt_ms}`.
- All callbacks are called on the main thread. Any of them can be `NULL`.

## Who a binder sees: class and section mask

```c
GwpBinderId binder_register(const GwpPlugin* self, const char* class_id, const char* section_mask,
                            const GwpBinderVTable* vtable, void* user);
```

The condition is two arguments; `NULL` (or an empty string) means "any". At least one of the two is required; if both are set, the object must match both.

**`class_id`** is the object's class as **text**, up to 8 characters: the one under which the engine registers the class. It is the `class` value in the object's ltx section (`class = AI_STL_S` in `m_person.ltx`) and the third argument of `cs_register` in `GlobalWar/gamedata/scripts/class_registrator.script`. The comparison is exact, with the case as in the configs (uppercase there). The number `obj:clsid()` from Lua does not fit here: it is an index in the factory's class list and changes with the set of mods.

| Class | What it is | Where it is registered |
|---|---|---|
| `AI_STL_S` | a stalker (NPC) | `class_registrator.script`, `creatures/m_person.ltx` |
| `S_ACTOR` | the actor in single player | `class_registrator.script`, `creatures/actor.ltx` |
| `SMRTTRRN` | a smart terrain | `class_registrator.script`, `system.ltx` |
| `SM_RAT`, `SM_DOG_P`, `SM_DOG_F`, `SM_DOG_S`, `SM_BLOOD`, `SM_BOARW`, `SM_FLESH`, `SM_P_DOG`, `SM_BURER`, `SM_CAT_S`, `SM_CHIMS`, `SM_CONTR`, `SM_IZLOM`, `SM_POLTR`, `SM_GIANT`, `SM_ZOMBI`, `SM_SNORK`, `SM_TUSHK` | mutants (rat (`CTushkano`), psy dog, psy dog phantom, blind dog, bloodsucker, boar, flesh, pseudodog, burer, cat, chimera, controller, izlom, poltergeist, pseudogiant, zombie, snork, tushkano) | `class_registrator.script` |

`O_ACTOR` is the engine's built-in actor class; in GlobalWar it is used only in multiplayer (`mp/mp_actor.ltx`). The class of any other object: `object_class_id(id, out, cap)` (the group "[Game objects](../objects/#object_class_id)") for an online object, or the `class` line in its ltx section. The engine pads a short id with spaces to 8 characters, so for `binder_register` (and the `alife_objects` filter) `"S_ACTOR"` and `"S_ACTOR "` are the same class. `object_class_id`, on the other hand, always returns text without trailing spaces: compare it with `"S_ACTOR"`, `strcmp` with `"S_ACTOR "` will not match.

**`section_mask`** is a mask of the object's ltx section (`object_section`): `*` — any sequence of characters, including an empty one; `?` — exactly one character; case does not matter (ltx sections are case-insensitive). There are no character classes (`[abc]`). Examples: `"wpn_*"` — all weapons, `"stalker_bandit_?"` — sections with one character after the underscore, `"sim_default_*"` — simulation NPCs. The mask length is up to 64 characters.

## Lifecycle: callbacks

```c
typedef struct GwpBinderVTable
{
    uint32_t size;     /* the plugin's sizeof(GwpBinderVTable): fields can be added in later versions */
    uint32_t reserved; /* 0, otherwise binder_register refuses */
    void(GWP_CALL* on_reinit)(void* user, GwpObjectId id);
    void(GWP_CALL* on_spawn)(void* user, GwpObjectId id, const char* section);
    void(GWP_CALL* on_destroy)(void* user, GwpObjectId id);
    void(GWP_CALL* on_update)(void* user, uint32_t count, const GwpBinderUpdate* updates, uint32_t stride);
    uint32_t(GWP_CALL* on_save)(void* user, GwpObjectId id, void* out, uint32_t cap);
    void(GWP_CALL* on_load)(void* user, GwpObjectId id, const void* data, uint32_t size);
} GwpBinderVTable;

#define GWP_BINDER_VTABLE_MIN_SIZE /* offsetof(GwpBinderVTable, on_save): the table up to and including on_update */
#define GWP_BINDER_SAVE_MAX_SIZE 65536u /* the on_save limit for one object */
```

Zero the structure, fill in `size = sizeof(GwpBinderVTable)` and the callbacks you need; leave the rest `NULL`. `user` is the pointer from `binder_register`, it comes to every callback. `reserved` must be `0`. `on_save` and `on_load` save the object's state to the save, see "[Object state in the save](#object-state-in-the-save)".

| Callback | When it comes | What matters |
|---|---|---|
| `on_reinit(user, id)` | the object was reset before spawn (the engine's `reinit`), right after the Lua binder's `reinit` | always before the same object's `on_spawn`. It does not come to objects that were online when the binder was registered |
| `on_spawn(user, id, section)` | the object is online: the Lua binder's `net_spawn` has already passed | `section` is the object's ltx section, the string lives while the object is online. An object that was online at registration gets `on_spawn` immediately, inside `binder_register`; an object whose `net_Spawn` is still running (the binder was registered from `on_reinit` or `npc_on_net_spawn`) — when its spawn finishes |
| `on_update(user, count, updates, stride)` | once per frame after the scheduler pass, only if there is at least one record | one batch per binder: all its objects updated by the scheduler since the last call; records go with a step of `stride` bytes. See "[Update batch](#update-batch-and-throttling)" |
| `on_destroy(user, id)` | the object goes offline: **before** the Lua binder's `net_destroy` (the object's `db.storage` still exists) | the last call for this id. It also comes from `binder_unregister` — for every attached object |
| `on_save(user, id, out, cap)` | writing a save (for every attached online object) and right before `on_destroy` | return the size of the object's state in bytes, `0` — nothing to keep |
| `on_load(user, id, data, size)` | before `on_spawn` (after `on_reinit`), if state is saved for the object | comes once; `data` lives until return |

The order for one object: `on_reinit` → `on_load` (if there is saved state) → `on_spawn` → `on_update` batches while the object is in the scheduler → `on_save` → `on_destroy`. `on_destroy` comes only to objects that got `on_spawn`; an object whose spawn failed gets neither.

After `on_destroy` the id is free: the next object with the same id is a different object, and it starts with `on_reinit` / `on_spawn`. So delete per-id state in `on_destroy`, do not keep it "until the next spawn".

All callbacks are on the main thread, in the same engine call as the Lua binder (an object's spawn and destruction are inside `net_Spawn` / `net_Destroy`). You can call `binder_register` and `binder_unregister` from a callback, including removing your own binder: the engine deletes it after the callback exits. The exception is `on_save` during a save write: there both calls are rejected (see "[Object state in the save](#object-state-in-the-save)").

## Update batch and throttling

```c
typedef struct GwpBinderUpdate
{
    GwpObjectId id;    /* the object */
    uint16_t reserved;
    uint32_t dt_ms;    /* milliseconds since the object's previous scheduled update */
} GwpBinderUpdate;
```

- During the object scheduler pass the engine collects a `{id, dt_ms}` record for every attached object whose `shedule_Update` reached the binder call. After the pass, on the same thread, each binder gets one `on_update` with all its records. An empty batch is not delivered.
- Records lie in an array with a step of `stride` bytes (`stride` is the engine's record size, not less than `sizeof(GwpBinderUpdate)` in your header). Walk the array **with this step**, not by index `updates[i]`: in the next version a record may grow, and an engine of a new version will pass an old plugin a larger `stride`. An example is in "[Example without the wrapper](#example-without-the-wrapper)".
- The `updates` array lives only until the callback returns. If you need to remember it, copy it.
- Objects that went offline during the pass are removed from the batch: their `on_destroy` was the last call for that id.
- Throttling is inherited from the Lua binder: a record is collected in the same `run_binder` block in `CGameObject::shedule_Update` where the Lua binder's `update` is called. So the same rules apply to a native binder: living objects near the camera — no more often than `npc_perf_binder_near_interval_ms` (180 ms by default) plus a per-id spread; far ones (farther than `npc_perf_binder_far_dist`, 300 m) — no more often than `npc_perf_binder_far_throttle_ms` (450 ms) and only in their own phase out of `npc_perf_binder_far_phases` (6) slots of `npc_perf_binder_far_interval_ms` (250 ms); dead NPCs and mutants — in addition to these intervals only every sixth frame, and `npc_perf_long_dead_skip_binder_ms` (5000 ms) after death — not at all; smart terrains — without throttling, on every `shedule_Update`. The variables can be changed in the console and in `user.ltx`.
- The interval a Lua binder asks for itself (`game_object:set_binder_interval(ms)` — an engine export for Lua, not Plugin API) does **not** apply to a native binder: only the Lua binder's call is skipped, while the `{id, dt_ms}` record, `npc_on_update` and `actor_on_update*` go as before. The interval is up to 10 000 ms (0 — on every update, as by default), it is reset on `net_Spawn` and not written to the save; `game_object:binder_interval()` is the current value. It is set by idle restrictors and camps (`bind_restrictor.script`, `bind_camp.script`); the availability check is `obj.set_binder_interval ~= nil`.
- `dt_ms` is the `dt` of the object's scheduled update, not the interval between two records: updates skipped by throttling are not included in it.

## Object state in the save

An analogue of the Lua binder's `save` / `load`: the plugin gives the engine the bytes of the object's state, the engine keeps them while the object is offline and writes them to the game save. When the object goes online again (in the same game or after loading a save), the bytes come back in `on_load`.

```c
uint32_t on_save(void* user, GwpObjectId id, void* out, uint32_t cap);
void on_load(void* user, GwpObjectId id, const void* data, uint32_t size);
```

**When the engine calls `on_save`:**

- when writing a save — for every attached online object (inside writing the A-Life stream, after the `alife_on_before_save` event);
- when the object goes offline — right before `on_destroy`;
- from `binder_unregister` — before `on_destroy` of every attached object (including on plugin unload through `gwp::Plugin`, which removes its binders itself: the state survives `plugin_reload`).

**`on_save` must not change the world while a save is being written.** It is called inside assembling the A-Life stream (after the objects are written, before the plugin blocks): creating or deleting an object, or changing binders, would make the save inconsistent. So, while the engine polls `on_save` during a save:

- `binder_register` returns `GWP_INVALID_BINDER_ID` (`! [plugin:<id>] binder_register refused: called from on_save while the game is being saved`), `binder_unregister` returns `GWP_ERROR_INVALID_STATE` (`! [plugin:<id>] binder_unregister refused: called from on_save while the game is being saved`), and the binder stays as it was;
- functions that change A-Life (`alife_create`, `alife_create_ammo`, `alife_release`, teleport, switching online, `object_kill`, squad functions) return `GWP_ERROR_INVALID_STATE` (`! [plugin:<id>] <function>: refused inside binder on_save while the game is being saved`);
- Lua code that spawns or deletes objects (`alife():create`, `alife():release` through `script_call` and so on) is not intercepted by the engine — do not call it from `on_save`.

`on_save` only hands over bytes. If you need to react to a save, subscribe to `alife_on_before_save`: it comes before the stream is assembled, and all of this is allowed there. `on_save` when an object goes offline and from `binder_unregister` runs outside a save write, and the restrictions do not apply to it.

**The `on_save` protocol.** Write the state into `out` and return its size. `0` — nothing to keep: the object's previously saved state is deleted. If the state is larger than `cap`, write nothing and return the needed size: the engine will call `on_save` again with a buffer of that size. The first call gets 256 bytes, so small state fits in one call. More than `GWP_BINDER_SAVE_MAX_SIZE` (64 KB) per object is not saved.

**`on_load`** comes before `on_spawn` (after `on_reinit`), only if the object has saved state. An object that was online when the binder was registered also gets `on_load` before its `on_spawn` inside `binder_register`. The engine hands over the state once: while the object is online, its state is with the plugin; the engine will ask `on_save` again on a save or when the object goes offline. A binder with `on_save` but without `on_load` simply discards the state when the object goes online.

**If a binder disappeared without `on_save`.** The plugin crashed or was unloaded without removing its binder (`on_destroy` and `on_save` do not come in this case). So that the state of online objects is not lost, the engine keeps a copy of the last bytes of every attached object of a binder with `on_save`: handed to `on_load` or received from `on_save` at the last save. When a binder disappears this way, these bytes become the object's saved state, as if `on_save` had handed them over before `on_destroy`: they go into the next save (including an autosave on a transition) and into `on_load` of a binder registered again with the same class and mask (after `plugin_reload` or a save load). Changes after the last save are lost. The copy does not resurrect what the plugin deleted itself: an `on_save` that returned `0` deletes the copy too; it also does not survive deleting the server object or loading another save. With `-addon_debug` the log has: `~ [plugin:<id>] binder #<N> is gone without on_save: the last saved state of <K> bound object(s) is kept`.

**The storage key** is the plugin's addon, the binder's class and mask (`binder_register(self, "AI_STL_S", NULL, ...)` → `<addon>`, `AI_STL_S`, any section; the mask is case-insensitive), plus the object id. The binder id is not part of the key: it is new in every session, while the registration is the same. So:

- after a save load, the state goes to the binder registered with the same class and mask;
- two binders of one plugin with the same class and mask cannot both have `on_save` / `on_load` — the second `binder_register` will refuse;
- the state of an addon that is not installed or loaded right now is not lost: it is rewritten into the following saves as is.

**Someone else's object id.** An object id is released when its server object is deleted from A-Life (`alife():release`, death with the corpse cleaned up and so on), and can then go to another object. The engine deletes the saved state of such an object at the moment the server object is deleted, and `on_save` is not called for an online object that is being deleted. In addition, the state is stored together with the object's section: if an object with this id goes online with a different section, the state is discarded (with `-addon_debug`: `~ [plugin:<id>] binder #<N>: the saved state of object <id> was kept for section '<section>', the object is '<section>' now: dropped`).

**Saves.** The state lies in a separate chunk of the A-Life stream. A save without this chunk (made before `on_save` appeared) loads as usual — there are simply no saved states. A new game resets everything saved.

Example: a stalker binder that remembers how many times the stalker went online and carries this number through offline and the save.

```c
#include <gwp/gwp_api.h>

#include <string.h>

/* One stalker's state on the plugin side. We write it to the save as bytes, so the structure has no
   pointers, and the format version is the first field: this way the plugin can read old saves too if the
   format changes. */
typedef struct StalkerState
{
    uint32_t format;  /* 1 - the current byte format */
    uint32_t spawns;  /* how many times the stalker went online */
} StalkerState;

static StalkerState g_stalkers[65536]; /* by object id; format == 0 - no entry */

/* Bytes from the save (or from the previous going offline) come BEFORE on_spawn: here we only restore the
   entry, and on_spawn will count the spawn. We always check the size: the bytes may have come from another
   version of the plugin. */
static void GWP_CALL on_load(void* user, GwpObjectId id, const void* data, uint32_t size)
{
    StalkerState state;
    (void)user;
    if (size != sizeof(state))
        return; /* a foreign or damaged format: start from a clean slate */
    memcpy(&state, data, sizeof(state));
    if (state.format == 1)
        g_stalkers[id] = state;
}

static void GWP_CALL on_spawn(void* user, GwpObjectId id, const char* section)
{
    (void)user;
    (void)section;
    g_stalkers[id].format = 1;
    ++g_stalkers[id].spawns;
}

/* A save or going offline. The state is small, the 256 bytes of the first call are always enough; but we
   follow the protocol: if there is not enough room - write nothing and return the needed size. */
static uint32_t GWP_CALL on_save(void* user, GwpObjectId id, void* out, uint32_t cap)
{
    (void)user;
    if (g_stalkers[id].format == 0)
        return 0; /* nothing to keep: the engine will delete the object's old state if there was one */
    if (cap < sizeof(StalkerState))
        return sizeof(StalkerState);
    memcpy(out, &g_stalkers[id], sizeof(StalkerState));
    return sizeof(StalkerState);
}

/* on_save has already handed the state to the engine (on_save always goes right before on_destroy), so the
   plugin's entry can be deleted: the id may soon go to another object. */
static void GWP_CALL on_destroy(void* user, GwpObjectId id)
{
    (void)user;
    memset(&g_stalkers[id], 0, sizeof(g_stalkers[id]));
}

static GwpBinderId register_stalkers(const GwpEngineApi* api, const GwpPlugin* self)
{
    GwpBinderVTable vtable;
    memset(&vtable, 0, sizeof(vtable)); /* reserved and unneeded callbacks - zeros */
    vtable.size = sizeof(vtable);
    vtable.on_spawn = &on_spawn;
    vtable.on_destroy = &on_destroy;
    vtable.on_save = &on_save;
    vtable.on_load = &on_load;
    /* The storage key is (addon, "AI_STL_S", any section): after a save load the state goes to the binder
       registered the same way. */
    return api->binder_register(self, "AI_STL_S", NULL, &vtable, NULL);
}
```

State that does not belong to a specific object (settings, plugin counters) should be kept in the plugin block — the group "[Data in the save](../save/)".

## binder_register

```c
GwpBinderId binder_register(const GwpPlugin* self, const char* class_id, const char* section_mask,
                            const GwpBinderVTable* vtable, void* user);
```

Registers a binder and attaches it to all matching objects that are already online: each of them gets `on_spawn` right inside the call (without `on_reinit`). Exceptions: an object that is currently inside its `net_Spawn` (registration from `on_reinit`, `npc_on_net_spawn`) is attached without a call, and `on_spawn` comes to it when its spawn finishes; an object that is currently dispatching `on_destroy` (registration from `on_destroy`) is not attached. The `vtable` table is copied — you can keep it on the stack. Only the part the plugin knows by `size` is copied: a plugin with an old, shorter table gets `NULL` in the callbacks it does not have; a field that `size` covers only partly is not taken either. The smallest `size` is `GWP_BINDER_VTABLE_MIN_SIZE` (the table up to and including `on_update`, version 0.1); `reserved` must be `0` — so that this field can get a meaning in later versions.

You can call it at any moment from the main thread: in `gwp_plugin_init` / `on_init` (there is no level yet, nothing to attach to) or later, for example in `actor_on_spawn`. The binder id is unique within a game session.

It returns `GWP_INVALID_BINDER_ID` (0) with a message in the log:

| Message | Reason |
|---|---|
| `! [plugin:<id>] binder_register: vtable is missing` | `vtable == NULL` |
| `! [plugin:<id>] binder_register: vtable size <N> is below <M>, set size = sizeof(GwpBinderVTable)` | `size` is less than `GWP_BINDER_VTABLE_MIN_SIZE` (usually it was not filled in) |
| `! [plugin:<id>] binder_register: vtable reserved field is <N>, must be 0` | `reserved != 0` (the table was not zeroed) |
| `! [plugin:<id>] binder_register: binder #<N> of this plugin has the same class id and mask and saves its objects too (on_save / on_load): the saved state would be shared` | the plugin already has a binder with the same class and mask and with `on_save` / `on_load` (see "[Object state in the save](#object-state-in-the-save)") |
| `! [plugin:<id>] binder_register: a class id or a section mask is required` | both conditions are `NULL` or empty |
| `! [plugin:<id>] binder_register: class id '<class>' is longer than 8 characters` | the class is longer than 8 characters |
| `! [plugin:<id>] binder_register: section mask is longer than 64 characters` | the mask is longer than 64 characters |
| `! [plugin:<id>] binder_register refused: the plugin crashed in a binder callback earlier` | the plugin crashed in a binder callback and is not unloaded yet (see "[Errors and crashes](#errors-and-crashes)") |
| `! [plugin:<id>] binder_register: all 64 binder slots are taken` | 64 binders are taken across all plugins |
| `! [plugin:<id>] binder_register refused: called from on_save while the game is being saved` | a call from `on_save` during a save write (see "[Object state in the save](#object-state-in-the-save)") |
| `! [binders] binder_register called outside the main thread, ignored` | a call not from the main thread |
| `! [addon:<id>] plugin '<name>' crashed in binder on_spawn and is stopped, ...` | a crash in `on_spawn` while attaching to already online objects; the whole plugin is stopped. Inside `gwp_plugin_init` there is no such line: the plugin does not load, and the reason is `crashed in binder on_spawn during gwp_plugin_init` |

With `self == NULL` it is also `GWP_INVALID_BINDER_ID`; the log gets `! [binders] binder_register: self is NULL, refused`.

With the `-addon_debug` switch a successful registration writes `* [plugin:<id>] binder #<N> registered: class '<class>', mask '<mask>', <K> object(s) online` (`*` in place of an unset condition).

## binder_unregister

```c
GwpResult binder_unregister(const GwpPlugin* self, GwpBinderId binder);
```

Removes a binder: every attached object gets `on_save` (if it exists) and `on_destroy` (the plugin deletes its state by id), then the binder is forgotten. You can remove only your own binder.

| Return | When |
|---|---|
| `GWP_OK` | the binder was removed (with `-addon_debug`: `* [plugin:<id>] binder #<N> unregistered`) |
| `GWP_ERROR_INVALID_ARGUMENT` | `self == NULL` or `binder == GWP_INVALID_BINDER_ID` |
| `GWP_ERROR_NOT_FOUND` | there is no such binder: an unknown id or one already removed (with `-addon_debug`: `~ [plugin:<id>] binder_unregister: no binder #<N>`) |
| `GWP_ERROR_ACCESS_DENIED` | another plugin's binder (with `-addon_debug`: `~ [plugin:<id>] binder_unregister: binder #<N> belongs to another plugin`) |
| `GWP_ERROR_INVALID_STATE` | a call from `on_save` during a save write: the binder was not removed (`! [plugin:<id>] binder_unregister refused: called from on_save while the game is being saved`) |
| `GWP_ERROR_CRASHED` | the plugin crashed in the `on_save` / `on_destroy` that this call dispatched: the binder is removed anyway, together with all the plugin's binders (see "[Errors and crashes](#errors-and-crashes)") |
| `GWP_ERROR_NOT_MAIN_THREAD` | a call not from the main thread |

Compare the result with `GWP_OK`: the next version may return a code that is not in your header.

Every attached object gets its `on_save` and `on_destroy` exactly once, including an object that is already marked for destruction in this frame but has not yet gone through `net_Destroy`, and an object that is currently dispatching `on_destroy` (another binder being removed from its `on_destroy`).

On plugin unload the engine removes its binders itself, **silently**: `on_save` and `on_destroy` do not come, and the saved state of online objects becomes their last bytes known to the engine (see "[If a binder disappeared without on_save](#object-state-in-the-save)"). If you need to free per-object state through `on_destroy`, or hand the engine fresh state through `on_save`, remove the binders in `on_unload` (`gwp::Plugin` does it itself, see below).

## binder_object_count

```c
uint32_t binder_object_count(GwpBinderId binder);
```

How many online objects the binder is attached to right now; `0` for an unknown binder. It does not take `self`: the answer does not depend on who asks.

## Errors and crashes

Binder callbacks are protected like the plugin's other functions: a C++ exception or (on Windows) a hardware exception inside the plugin library is caught, and the game continues. A crash in a callback stops the **whole plugin** — not only its binders are removed, but also subscriptions, engine callbacks, evaluators, exports; the library is unloaded in the next frame and loaded again on the next save load. Details, with log lines, are in "[Plugin crash and restart](../../loading/#plugin-crash-and-restart)".

As for binders:

- in the host's common line, `<what>` is `binder on_spawn` (or `binder on_reinit`, `binder on_destroy`, `binder on_update`, `binder on_save`, `binder on_load`);
- **all** binders of this plugin are removed without `on_save` and `on_destroy`; undelivered batches are discarded; the state of online objects in the save is not lost — the last bytes known to the engine stay (see "[Object state in the save](#object-state-in-the-save)");
- until the crashed plugin is unloaded, `binder_register` refuses it: `binder_register refused: the plugin crashed in a binder callback earlier`; after a reload, binders are registered as usual;
- other plugins' binders and the object's Lua binder keep working.

This is softer than the engine's policy for a Lua binder: on an exception `CScriptBinder` does `clear()` and unbinds the object for good. Catch exceptions inside callbacks; `gwp::Binder` does this for you.

The group's functions never crash the game because of arguments: a bad argument is `GWP_INVALID_BINDER_ID` or a `GWP_ERROR*` code and a line in the log (see the tables above).

## Limits

| What | Limit |
|---|---|
| binders in the engine (all plugins together) | 64 |
| length of `class_id` | 8 characters |
| length of `section_mask` | 64 characters |
| one object's state from `on_save` | `GWP_BINDER_SAVE_MAX_SIZE` = 64 KB; more is not saved, the log gets `! [plugin:<id>] binder #<N> on_save of object <id>: <size> bytes, more than 65536, not kept` |
| `on_save` asks for more room on the second call than it named in the first | the state is not saved, the log gets `! [plugin:<id>] binder #<N> on_save of object <id> asked for <A> bytes, then for <B>: not kept` |

## Through gwp::Plugin

The `gwp::Binder` class from `gwp.hpp` has virtual methods with the same semantics as the `GwpBinderVTable` callbacks; override the ones you need:

```cpp
namespace gwp
{
class Binder
{
public:
    virtual ~Binder() = default;
    virtual void on_reinit(GwpObjectId id) {}
    virtual void on_spawn(GwpObjectId id, std::string_view section) {}
    virtual void on_destroy(GwpObjectId id) {}
    virtual void on_update(std::span<const GwpBinderUpdate> updates) {}

    // Object state in the save (see "Object state in the save" above). It is enabled only when
    // saves_state() returns true: bind() reads it once and then puts on_save / on_load into the table.
    virtual bool saves_state() const { return false; }
    virtual void on_save(GwpObjectId id, BinaryWriter& out) {}
    virtual void on_load(GwpObjectId id, BinaryReader& in) {}
};
}
```

The `gwp::Plugin` methods:

| Class method | What it does |
|---|---|
| `bind(class_id, section_mask, binder)` | `binder_register` with trampolines to the methods of `binder` (`gwp::Binder&`); returns a `GwpBinderId`, `GWP_INVALID_BINDER_ID` — an engine without binders, or it refused (the reason is in the log) |
| `unbind(id)` | `binder_unregister`: `on_save` (for a binder with `saves_state()`) and `on_destroy` for attached objects, the binder is forgotten; `false` — the plugin has no such binder, or the engine refused (a call not from the main thread or from `on_save` during a save write), and then the binder stays |
| `bound_count(id)` | `binder_object_count`; `0` for an unknown binder and on an engine without binders |
| `has_binders()` | whether the engine table has the binder group (`GWP_API_HAS(api, binder_object_count)`) |

- The `gwp::Binder` object must live as long as the binder is attached: until `unbind` or until the plugin unloads. The natural place is a field of the plugin class.
- Before `on_unload` the class removes all its binders (`unbind_all`): every attached object gets `on_destroy` while the plugin's fields are still alive. Without this, the engine would remove the binders silently after `on_unload`.
- An exception from a `gwp::Binder` method is caught by the class trampoline: `! [plugin:<id>] binder on_spawn failed: <text>` goes to the log (or `on_reinit` / `on_destroy` / `on_update` / `on_save` / `on_load`), the engine does not see a crash, and the binders stay.
- `section` in `on_spawn` is a `std::string_view` over an engine string: valid while the object is online; `updates` is a `std::span` over an engine array: valid until the method exits. The trampoline handles the record step (`stride`) itself: if the engine's record has another size, it copies the batch into records of the plugin's header.
- State in the save: `saves_state()` → `true`, `on_save(id, out)` writes bytes through `gwp::BinaryWriter` (nothing written — the object's state is deleted; more than `GWP_BINDER_SAVE_MAX_SIZE` — a line in the log, nothing is stored), `on_load(id, in)` gets them before `on_spawn`. The "buffer too small — call again" protocol is handled by the trampoline itself, and `on_save` is called once. A binder without `saves_state()` does not register the save table, so several such binders for one class and mask in one plugin are allowed, while one that stores state is allowed only once per class and mask.

Example: a counter of stalker updates.

```cpp
#include <gwp/gwp.hpp>

#include <span>
#include <string_view>
#include <unordered_map>

// Per-object state lives in the binder, the key is the object id. on_destroy is the last call for an id,
// after it the id may go to another object, so we delete the entry right away.
struct StalkerCounter : gwp::Binder
{
    std::unordered_map<GwpObjectId, uint32_t> updates;

    void on_spawn(GwpObjectId id, std::string_view /*section*/) override { updates[id] = 0; }
    void on_destroy(GwpObjectId id) override { updates.erase(id); }
    void on_update(std::span<const GwpBinderUpdate> batch) override
    {
        // One batch per frame: all this binder's stalkers updated by the scheduler since the last call.
        for (const GwpBinderUpdate& u : batch)
            ++updates[u.id];
    }
};

class BindersPlugin : public gwp::Plugin
{
    StalkerCounter m_stalkers; // must outlive the binder: a plugin field fits
    GwpBinderId m_binder = GWP_INVALID_BINDER_ID;

    GwpResult on_init() override
    {
        // You can register right away: there is no level yet, objects will come through on_reinit / on_spawn.
        // "AI_STL_S" is the stalker class (class in m_person.ltx); nullptr - any section.
        m_binder = bind("AI_STL_S", nullptr, m_stalkers);
        if (m_binder == GWP_INVALID_BINDER_ID)
            log().warn("binders are not available"); // an engine without the group or a refusal, the reason is in the log

        subscribe("actor_on_spawn", [this](const gwp::EventView&) {
            log().info("stalkers online: {}", bound_count(m_binder));
        });
        return GWP_OK;
    }

    // You do not need to remove the binders: the class does unbind_all before on_unload, and m_stalkers
    // gets on_destroy for every stalker while the field is still alive.
    void on_unload() override { log().info("tracked {} stalkers at exit", m_stalkers.updates.size()); }
};

GWP_DEFINE_PLUGIN(BindersPlugin)
```

A ready sample addon is `GlobalWar/addons/examples/gw_sample_binders`: a stalker counter by the `AI_STL_S` class, a weapon watcher by the `wpn_*` mask, the console variable `gw_sample_binders_enabled` for unbinding and binding on the fly, and a report every 10 seconds where the plugin's stalker count is checked against the engine's `bound_count`.

Example: a stalker's state that survives going offline and saving the game.

```cpp
// How many times the stalker has been updated over all time, not only during the current online stay.
struct StalkerMemory : gwp::Binder
{
    std::unordered_map<GwpObjectId, uint32_t> updates;

    // Without this the engine will not ask on_save / on_load: the save trampolines are set only on true.
    bool saves_state() const override { return true; }

    // Before on_spawn: what on_save wrote earlier (in this game or in the loaded save).
    // A block with a tag: the next plugin version can add its own tags, and this one will skip them.
    void on_load(GwpObjectId id, gwp::BinaryReader& in) override
    {
        uint32_t tag = 0;
        gwp::BinaryReader body;
        while (in.next_chunk(tag, body))
            if (tag == gwp::make_tag("UPDS"))
                updates[id] = body.read_or<uint32_t>(0);
    }

    // on_spawn comes after on_load: do not overwrite the restored value.
    void on_spawn(GwpObjectId id, std::string_view) override { updates.try_emplace(id, 0u); }

    // Called when writing a save and before on_destroy (offline, unbind): the engine keeps the bytes itself.
    void on_save(GwpObjectId id, gwp::BinaryWriter& out) override
    {
        const auto it = updates.find(id);
        if (it == updates.end() || it->second == 0)
            return; // nothing written - the engine will delete the object's previous state
        out.chunk(gwp::make_tag("UPDS"), [&](gwp::BinaryWriter& w) { w.write<uint32_t>(it->second); });
    }

    // on_destroy goes after on_save: we free the plugin's memory, the state is already with the engine.
    void on_destroy(GwpObjectId id) override { updates.erase(id); }

    void on_update(std::span<const GwpBinderUpdate> batch) override
    {
        for (const GwpBinderUpdate& u : batch)
            ++updates[u.id];
    }
};
```

## Example without the wrapper

The same counter in C: the callback table is filled in by hand, and the state is in a structure that the engine returns through `user`.

```c
#include <gwp/gwp_api.h>

#include <stdio.h>
#include <string.h>

/* The plugin's state: engine functions, the descriptor and a counter by object id (the id is 16 bits). */
typedef struct PluginState
{
    const GwpEngineApi* api;
    const GwpPlugin* self;
    GwpBinderId binder;
    uint32_t updates[65536]; /* 0 - the object is not attached */
} PluginState;

static PluginState g_state;

static void log_info(const PluginState* s, const char* text) { s->api->log(s->self, GWP_LOG_INFO, text); }

/* The object is online. section lives while the object is online, - here we only print it. */
static void GWP_CALL on_spawn(void* user, GwpObjectId id, const char* section)
{
    PluginState* s = (PluginState*)user;
    char text[128];
    s->updates[id] = 1;
    snprintf(text, sizeof(text), "stalker %u (%s) online", (unsigned)id, section);
    log_info(s, text);
}

/* The last call for this id: reset the counter, the id will soon go to another object. */
static void GWP_CALL on_destroy(void* user, GwpObjectId id)
{
    PluginState* s = (PluginState*)user;
    s->updates[id] = 0;
}

/* One batch per frame. The updates array is valid only until return.
   We step through the array with a step of stride, not updates[i]: stride is the engine's record size. An engine
   of the next version may pass a record longer than our GwpBinderUpdate, and the index updates[i] would land in the
   middle of someone else's record. The fields our header knows are at the start of a record of any version. */
static void GWP_CALL on_update(void* user, uint32_t count, const GwpBinderUpdate* updates, uint32_t stride)
{
    PluginState* s = (PluginState*)user;
    const unsigned char* record = (const unsigned char*)updates;
    uint32_t i;
    for (i = 0; i < count; ++i, record += stride)
        ++s->updates[((const GwpBinderUpdate*)record)->id];
}

/* GWP_PLUGIN_INIT is the header of the gwp_plugin_init entry point; it also exports gwp_plugin_api_built */
GWP_PLUGIN_INIT
{
    GwpBinderVTable vtable;
    /* abi_major alone is not enough (it does not tell 0.1 from 0.2): GWP_API_FITS checks the table version */
    if (!GWP_API_FITS(api, GWP_API_VERSION) || out == NULL)
        return GWP_ERROR_VERSION_MISMATCH;

    memset(&g_state, 0, sizeof(g_state));
    g_state.api = api;
    g_state.self = self;

    out->abi_major = GWP_API_VERSION_MAJOR;
    out->size = sizeof(GwpPluginDesc);
    out->api_min = GWP_API_VERSION;   /* the version of the headers the plugin was built with */
    out->api_built = GWP_API_VERSION;
    out->reserved = 0;
    out->on_unload = NULL;
    out->user = &g_state;

    /* The group may be missing in an old engine: check by the group's last function. */
    if (!GWP_API_HAS(api, binder_object_count))
        return GWP_OK;

    /* Zero the table, fill in size and the callbacks you need; on_reinit is not needed - it stays NULL.
       The engine copies the table, so it can be on the stack. */
    memset(&vtable, 0, sizeof(vtable));
    vtable.size = sizeof(vtable);
    vtable.on_spawn = &on_spawn;
    vtable.on_destroy = &on_destroy;
    vtable.on_update = &on_update;

    /* The class "AI_STL_S" is stalkers, any section. Objects already online would get on_spawn right here. */
    g_state.binder = api->binder_register(self, "AI_STL_S", NULL, &vtable, &g_state);
    if (g_state.binder == GWP_INVALID_BINDER_ID)
        log_info(&g_state, "binder_register refused, see the log above");
    return GWP_OK;
}
```

On plugin unload the engine will remove the binder itself (without `on_destroy`). If you need `on_destroy` on unload, call `api->binder_unregister(self, g_state.binder)` in `on_unload`.

## Differences from the Lua binder

| | Lua binder (`script_binding`) | Plugin binder |
|---|---|---|
| how many per object | one slot: binding again overwrites the previous binder | any number, from different plugins |
| how it is attached | the `script_binding` line in the ltx section, a class derived from `object_binder` | `binder_register` by class and/or section mask; the configs do not change |
| order | first | after the Lua binder in `reinit`, `net_spawn`, `update`; `on_destroy` — **before** Lua `net_destroy` |
| update | `update(delta)` for every object | one `{id, dt_ms}` batch per binder per frame after the scheduler pass |
| throttling | the `run_binder` rules in `shedule_Update` | the same rules, the record is collected in the same block |
| an exception in a handler | `CScriptBinder::clear()`: the object is unbound from its binder for good | all of this plugin's binders are removed; the Lua binder and other plugins keep working, and `binder_register` is no longer given to the plugin |
| object state | `db.storage[id]` and binder fields | on the plugin side by id; delete in `on_destroy` |
| object save | the binder's `save` / `load` into the object's `net_Save` stream | `on_save` / `on_load`: the engine stores bytes by (addon, class, mask, object id), in its own save chunk |
| how long the binding lives | until the object's `net_destroy` | until `on_destroy`, `binder_unregister` or plugin unload |

## Console: binder_list

The `binder_list` command prints all binders to the log:

```
- [binders] 2 binder(s), 62 slot(s) free, saved state kept for 12 object(s):
-   #1    gw_sample_binders        class=AI_STL_S mask=*                        bound=37    spawns=41 updates=1184 batches=296
-   #2    my_addon                 class=*        mask=wpn_*                    bound=512   spawns=530 updates=0 batches=0
```

The header says how many objects currently have saved state in the engine (`on_save` while offline, from a loaded save and not yet handed to `on_load`, or left over from a binder that disappeared without `on_save`); copies of the bytes of online objects held by live binders are not counted here. The columns: `#` is the binder id, then the addon id, `class` and `mask` are the condition (`*` — not set), `bound` is how many online objects are attached now, `spawns` is how many `on_spawn` were sent in the session, `updates` is how many `{id, dt_ms}` records were delivered, `batches` is how many `on_update` calls there were.

## Profiling

Batch delivery is the `addon/binder_update` stage in the `-npc_cpp_profile` report (see "[Console and profile](../console/#profiling)"): it is the total time of all `on_update` calls of all plugins over the interval. `on_reinit`, `on_spawn` and `on_destroy` are not part of it: they run inside object spawn and destruction. For your own measurements inside callbacks, use `profile_stage` / `profile_add` of the same group.

## Group functions

`binder_register`, `binder_unregister` and `binder_object_count` (all main thread only) are described above. The object's class as text for `class_id` is given by `object_class_id` — "[Game objects](../objects/#object_class_id)". Types: `GwpBinderId` (`0` = `GWP_INVALID_BINDER_ID`), `GwpBinderVTable`, `GwpBinderUpdate`; constants `GWP_BINDER_VTABLE_MIN_SIZE`, `GWP_BINDER_SAVE_MAX_SIZE`. The functions are in `GwpEngineApi` after `object_direction`, version 0.1. The group availability check: `GWP_API_HAS(api, binder_object_count)`.
