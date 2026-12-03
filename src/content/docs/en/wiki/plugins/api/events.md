---
title: "Plugin API: events"
description: "The event bus lets a plugin learn what happens in the game: game start, level load, save, NPC death, item pickup, and so on. A plugin can also declare and send its own events…"
sidebar:
  label: "Events"
  order: 44
importedUpdated: 2026-11-20
---

This group is available since version **0.1**.

The event bus lets a plugin learn what happens in the game: game start, level load, save, NPC death, item pickup, and so on. A plugin can also declare and send its own events, which Lua scripts and other plugins can subscribe to.

For the list of events with their arguments, see the page "[Event list](../events_list/)".

## How the bus works

The engine has **one** event bus, shared by Lua scripts and plugins. An event is sent once, and all subscribers receive it: both Lua functions and plugin handlers.

Where events come from:

| Source | How it sends | Examples |
|---|---|---|
| Lua scripts | `SendScriptCallback(name, ...)` → `axr_main.make_callback` → `event_bus.emit`, or `event_bus.emit` directly | `save_state`, `load_state`, `squad_on_update` |
| Engine | built-in events (lifecycle, saves, data bus) and object events (six groups) are sent from C++, see "[Event source](#event-source-lua-or-the-engine)" | `alife_on_start`, `level_on_frame`, `alife_on_before_save`, `npc_on_death_callback`, `actor_on_reinit` |
| Plugins | `api->event_emit` | the plugin's own events |

The Lua functions `RegisterScriptCallback` / `UnregisterScriptCallback` / `SendScriptCallback` and `axr_main.callback_set` / `callback_unset` / `make_callback` are thin wrappers over the bus. Because of this:

- a plugin receives script events exactly like Lua subscribers do, with no changes in the scripts;
- a Lua script can subscribe to a built-in engine event or to a plugin event with a plain `RegisterScriptCallback`.

Dispatch is **synchronous**: `emit` returns when all subscribers have finished.

## Event names and ids

An event is identified by its **name** (`"actor_on_reinit"`, `"level_on_frame"`). The name is a non-empty string up to 256 bytes long.

The engine converts the name to a numeric `GwpEventId` once. The `event_id` function returns the id for a name and registers the name if it did not exist yet:

```c
GwpEventId event_id(const char* name); // 0 (GWP_INVALID_EVENT_ID) - only for a NULL, empty or too long
                                       // name and for a call not from the main thread
```

- The id does not change while the game is running. Get it once (for example, in `gwp_plugin_init`) and send the event by id afterwards.
- The id can be different between game launches: do not store the id in files or in a save, store the name.
- Subscription uses the name (`event_subscribe`), sending uses the id (`event_emit`).

## Subscribe and unsubscribe

```c
GwpSubscriptionId event_subscribe(const GwpPlugin* self, const char* name, GwpEventHandler handler, void* user);
void              event_unsubscribe(const GwpPlugin* self, GwpSubscriptionId subscription);
```

`event_subscribe` subscribes `handler` to the event `name` and returns the subscription id. The engine passes the `user` pointer back to the handler on every call.

| Return value | When |
|---|---|
| subscription id (not 0) | the subscription was created |
| `GWP_INVALID_SUBSCRIPTION_ID` (0) | the call is not from the main thread, `self` or `handler` is `NULL`, or the name is empty or too long. The reason is written to the log |

Details:

- You can subscribe **to an event that is not declared yet** and **before Lua starts**, right in `gwp_plugin_init`: the bus remembers the name. This is how you subscribe to script events that `axr_main.script` will declare later.
- The same handler can be subscribed several times: each call is a separate subscription, and the handler is called as many times as there are subscriptions. (Lua subscribers work differently: subscribing the same function to the same event with the same `object` again keeps a single subscription — it changes its parameters and returns the same id, see "[Lua API](#lua-api-the-event_bus-table)".)
- A subscription made with `event_subscribe` calls the handler on every dispatch. Throttling (at most once per interval) and delivery in batches once per frame are available through `event_subscribe_ex`, see "[Subscription with options](#subscription-with-options-throttling-and-batches-event_subscribe_ex)".

`event_unsubscribe` removes a subscription by its id. An unknown id and a foreign subscription (from another plugin) are silently ignored. You can unsubscribe at any time, including from the handler of the same event.

### Through gwp::Plugin

A C++ plugin based on the `gwp::Plugin` class subscribes with the `subscribe(name, fn)` method. The handler is a lambda (or a class method) that receives a `gwp::EventView`. You do not need a function with `GWP_CALL`, a `user` pointer or a state structure: the state lives in class fields, and the lambda captures `this`. The class keeps the handler until unload, so you do not need to remove the subscription. It returns `false` if the engine refused (empty or too long name). For details, see "[The gwp::Plugin class: events](../plugin/#events-subscribe-and-subscribe_batch)". A working example is the sample `GlobalWar/addons/examples/gw_sample_events`.

```cpp
#include <gwp/gwp.hpp>

class MyPlugin : public gwp::Plugin
{
    uint32_t deaths = 0; // state is a class field; the object lives from gwp_plugin_init to on_unload

    GwpResult on_init() override
    {
        // Subscribe by name, the handler is a lambda with this. The engine event level_on_start is already declared,
        // but you can also subscribe to a name that is not known yet (a script event that axr_main will declare later).
        if (!subscribe("level_on_start", [this](const gwp::EventView& e) {
                // level_on_start(level_name): the first argument is a string with the level name.
                // string_view points into engine memory and lives only until the handler returns.
                log().info("level started: {}", e.string(0));
            }))
        {
            log().error("cannot subscribe to level_on_start");
            return GWP_ERROR; // the engine removes the subscriptions already made and unloads the DLL
        }

        // npc_on_death_callback(victim, killer): death of an online NPC, the event is sent by the engine (stage B).
        // object(1) returns GWP_INVALID_OBJECT_ID if there is no killer (NIL).
        subscribe("npc_on_death_callback", [this](const gwp::EventView& e) {
            ++deaths;
            log().info("npc {} killed by {} (total {})", object_name(e.object(0)), object_name(e.object(1)), deaths);
        });
        return GWP_OK;
    }
};

GWP_DEFINE_PLUGIN(MyPlugin)
```

The class catches exceptions from the handler and writes them to the log. The subscriptions stay in place (see "[Exceptions in handlers](../plugin/#exceptions-in-handlers)").

### Without the wrapper

Example: subscribing in the entry point on the raw C interface.

```cpp
#include <gwp/gwp.hpp>

namespace
{
struct PluginState
{
    const GwpEngineApi* api = nullptr; // table of engine functions
    const GwpPlugin* self = nullptr;   // our descriptor
    gwp::Logger log;                   // formatted log
    GwpSubscriptionId frame_sub = GWP_INVALID_SUBSCRIPTION_ID; // frame subscription id: useful for unsubscribing
};

PluginState g_state; // all plugin state; a pointer to it goes to the handlers through user

// Event handler. One signature for all events: user is what we passed to event_subscribe,
// event is the event data (name, arguments, result). Called on the main thread.
void GWP_CALL on_level_start(void* user, const GwpEvent* event)
{
    auto* state = static_cast<PluginState*>(user); // get our state back
    const gwp::EventView view(event);             // typed access to the arguments
    // level_on_start(level_name): the first argument is a string with the level name.
    // string_view points into engine memory and lives only until the handler returns.
    state->log.info("level started: {}", view.string(0));
}
} // namespace

GWP_PLUGIN_INIT
{
    // ... version check and filling out, as in the plugin template (entry_point.md) ...

    g_state.api = api;
    g_state.self = self;
    g_state.log.reset(api, self);

    // Subscribe by name. The last argument is user: the engine returns it to the handler.
    // The engine event level_on_start is already declared, but you can also subscribe to a name that is not known yet.
    if (api->event_subscribe(self, "level_on_start", &on_level_start, &g_state) == GWP_INVALID_SUBSCRIPTION_ID)
    {
        g_state.log.error("cannot subscribe to level_on_start");
        return GWP_ERROR; // the engine removes the subscriptions already made and unloads the DLL
    }
    return GWP_OK;
}
```

## Subscription with options: throttling and batches (event_subscribe_ex)

```c
GwpSubscriptionId event_subscribe_ex(const GwpPlugin* self, const char* name, const GwpSubscribeOptions* options,
                                     GwpEventHandler handler, void* user);
```

`event_subscribe_ex` is the same subscription as `event_subscribe`, but with options. The options give two modes:

- **throttling**: the handler is called at most once per `throttle_ms` milliseconds, like `throttle_ms` for Lua subscribers;
- **batches** (`GWP_SUBSCRIBE_BATCH`): the engine does not call the plugin on every dispatch. It collects the events and hands them over in **one call** at the start of the next frame.

Why you need this. The most frequent script events arrive once per object: `npc_on_update` for each living NPC (about every 0.8 / 1.5 / 3.5 s depending on the distance to the actor), `monster_on_update` for each monster every 100–250 ms, `squad_on_update` for each squad (see "[Event list](../events_list/)"). A normal subscription to such an event means tens or hundreds of plugin calls per second. In batch mode the plugin receives all the updates in one call per frame.

The function is added at the end of the `GwpEngineApi` table, after the timer functions. If the plugin must also work on an engine without it, check for it with `GWP_API_HAS(api, event_subscribe_ex)` and fall back to the plain `event_subscribe` when it is missing (see "[Versions and compatibility](../versioning/)").

### GwpSubscribeOptions options

```c
typedef struct GwpSubscribeOptions
{
    uint32_t size;        /* sizeof(GwpSubscribeOptions) of the plugin */
    uint32_t flags;       /* GWP_SUBSCRIBE_* */
    uint32_t throttle_ms; /* at most once per interval, ms; 0 - on every dispatch */
    uint32_t max_batch;   /* batches only: how many records to collect between deliveries; 0 = 4096 */
    GwpEventBatchHandler batch_handler; /* batches only, required */
    GwpObjectId object;   /* only with GWP_SUBSCRIBE_OBJECT: the object, it must be online */
    uint16_t reserved;    /* 0 */
    uint32_t reserved2;   /* 0; fills the tail that alignment would leave on a 64-bit platform */
    int32_t priority;     /* order among subscribers of its kind: higher - earlier; 0 - default */
    uint32_t reserved3;   /* 0; fills the tail on a 64-bit platform */
} GwpSubscribeOptions;

typedef void (GWP_CALL* GwpEventBatchHandler)(void* user, uint32_t count, const GwpEvent* events, uint32_t stride);

#define GWP_SUBSCRIBE_BATCH 0x1u
#define GWP_SUBSCRIBE_OBJECT 0x2u
```

| Field | Meaning |
|---|---|
| `size` | `sizeof(GwpSubscribeOptions)` in the plugin. Required |
| `flags` | `GWP_SUBSCRIBE_BATCH` — batch mode; `GWP_SUBSCRIBE_OBJECT` — only events of one object (see "[Subscribing to events of one object](#subscribing-to-events-of-one-object-gwp_subscribe_object)"); the flags can be combined. `0` — normal calls, one event at a time |
| `throttle_ms` | without batches: call the handler at most once per the given number of milliseconds. With batches: the minimum interval between deliveries. `0` — no limit |
| `max_batch` | only with `GWP_SUBSCRIBE_BATCH`: how many records the subscription collects between deliveries; `0` — 4096 |
| `batch_handler` | only with `GWP_SUBSCRIBE_BATCH`: the batch handler, required |
| `object` | only with `GWP_SUBSCRIBE_OBJECT`: the object id; the object must be online at the moment of subscription |
| `reserved` | `0`; any other value is a refusal |
| `reserved2` | `0`; any other value is a refusal (if `size` covers the field). Fills the alignment tail that would remain at the end of the first version of the structure on a 64-bit platform |
| `priority` | call order among subscribers of its kind: higher — earlier, `0` — default (all subscriptions made without the field have it). Negative values are allowed. See "[Subscriber priority](#subscriber-priority-priority)". Added to the end of the structure later: an engine without the field does not read it |
| `reserved3` | `0`; any other value is a refusal (if `size` covers the field). Fills the alignment tail after `priority` |

**The `size` rule.** Zero the whole structure (`GwpSubscribeOptions options{};` in C++, `= {0}` or `memset` in C) and set `size = sizeof(options)`. The engine copies only the first `size` bytes from the plugin's structure and treats the other fields as zero. This lets future versions append fields to the structure: a plugin with an old header passes a smaller `size`, and the new fields are zeros for it. Fields that the engine does not know, it simply does not read.

- `options == NULL` — a normal subscription, like `event_subscribe` (`handler` is required).
- `size` smaller than the end of the `object` field (the fields of the first version of the structure are required) — refusal.
- An unknown bit in `flags` (a flag from a newer API version that this engine does not know) — refusal, not silent ignoring: otherwise the plugin would think the flag works. Only `GWP_SUBSCRIBE_BATCH` and `GWP_SUBSCRIBE_OBJECT` are known.
- `reserved != 0` — refusal: the field is reserved for future versions.
- `reserved2 != 0`, if `size` covers this field entirely (`size >= offsetof(GwpSubscribeOptions, reserved2) + 4`) — refusal for the same reason. For a structure of a smaller size (from an earlier header) the field is not checked: the engine treats it as zero.
- `reserved3 != 0`, if `size` covers this field entirely — refusal for the same reason. A structure from a header without `priority` and `reserved3` (smaller `size`) is accepted: its `priority` is `0`.

Every refusal is written to the log. A refusal because of the options (`size`, `flags`, `reserved*`, no `batch_handler`) produces the line `! [plugin:<id>] event_subscribe_ex '<name>': <reason>, the subscription is not made`. The other lines are: `! [plugin:<id>] event_subscribe '<name>': no handler, the subscription is not made` (for batches, `batch_handler (GWP_SUBSCRIBE_BATCH)` instead of `handler`), `! [plugin:<id>] event_subscribe: invalid event name '<name>'`.

| Return value | When |
|---|---|
| subscription id (not 0) | the subscription was created |
| `GWP_INVALID_SUBSCRIPTION_ID` (0) | the call is not from the main thread; `self` is `NULL`; `options->size` is smaller than the end of the `object` field; an unknown bit in `flags`; `reserved != 0`; `reserved2 != 0` or `reserved3 != 0` (if `size` covers them); without `GWP_SUBSCRIBE_BATCH`, `handler` is `NULL`; with `GWP_SUBSCRIBE_BATCH`, `batch_handler` is `NULL`; with `GWP_SUBSCRIBE_OBJECT`, the `object` is not online (the log shows `! [plugin:<id>] event_subscribe_ex '<name>': object <N> is not online`); the name is empty or too long |

Everything else is the same as for `event_subscribe`: you can subscribe to an event that is not declared yet, and right in `gwp_plugin_init`; the subscription is removed with the same `event_unsubscribe`; after `on_unload` the engine removes it by itself.

### Throttling

With `throttle_ms > 0` and without `GWP_SUBSCRIBE_BATCH`, the handler is called at most once per `throttle_ms` milliseconds. It works the same way as `throttle_ms` for Lua subscribers:

- the time is `time_global` (in the engine, `Device.dwTimeGlobal`), in milliseconds;
- the first dispatch after subscribing always goes through. After that, a dispatch is skipped if less than `throttle_ms` has passed since the last call;
- skipped dispatches are **lost**: the engine does not remember them and does not deliver them later;
- the interval is counted **per subscription**, not per object.

The last point matters for "per object" events. A subscription to `npc_on_update` with `throttle_ms = 1000` gets one update of one NPC per second and skips the updates of all other NPCs during that second. Throttling suits "once per frame" events (`actor_on_update_slow`, `level_on_frame`), when you need logic that runs less often than every frame. To see all objects, use batches.

### Subscriber priority (priority)

The `priority` field sets the call order of subscriptions to one event:

- higher `priority` — earlier; equal values — in subscription order. `0` is the default: `event_subscribe` and `event_subscribe_ex` subscriptions made without the field have it. Negative values are allowed;
- priority works **within its own kind** of subscribers: on every send, Lua subscribers are called first (their order is set by the `{priority = N}` option in `event_bus.subscribe`, see "[Lua API](#lua-api-the-event_bus-table)"), then plugins. This order is kept: a plugin with any priority never goes before a Lua subscriber;
- subscriptions in batch mode (`GWP_SUBSCRIBE_BATCH`): priority sets the order of their deliveries of one event within a frame;
- a subscription made during a dispatch of this event takes effect from the next dispatch. It takes its place by priority after the current dispatch ends.

Why you need this. For events with a result (`npc_on_before_hit`, `actor_on_before_hit_ex`, and others, see "[Event result](#event-result)"), the last one to write wins. A plugin that needs the final value after all the others subscribes with a low priority. A plugin whose change must go first, so that others can correct it, subscribes with a high priority.

**Old engine.** The `priority` field came in the same API step as `task_async`. An engine without this step reads only the first fields of the structure (by `size`), accepts the subscription, and treats `priority` as zero. If the order matters, check `GWP_API_HAS(api, task_async)` (see "[Versions and compatibility](../versioning/)").

```cpp
#include <gwp/gwp.hpp>

namespace
{
struct HitStats
{
    double total_force = 0; // sum of the final hit forces on NPCs
    uint32_t cancelled = 0; // how many hits were cancelled by other subscribers
};
HitStats g_stats;

// npc_on_before_hit: the result is the final hit force after all subscribers called before us.
void GWP_CALL on_final_hit(void* user, const GwpEvent* event)
{
    auto* stats = static_cast<HitStats*>(user);
    if (event->result == nullptr)
        return; // no result (this does not happen for this event, but the check is cheap)
    const GwpValue& r = *event->result;
    if (r.type == GWP_T_BOOL && r.u.b == 0)
    {
        ++stats->cancelled; // someone wrote false - the hit is cancelled completely
        return;
    }
    // NUMBER - the new force; true or NIL - someone returned the original force, it is in the second argument of the event
    const gwp::EventView e(event);
    stats->total_force += r.type == GWP_T_NUMBER ? r.u.n : e.number(1);
}
} // namespace

// In gwp_plugin_init or on_init:
void subscribe_final_hit(const GwpEngineApi* api, const GwpPlugin* self)
{
    GwpSubscribeOptions options{}; // everything is zeroed, including reserved3
    options.size = sizeof(options); // size of the new structure: the engine will read priority too
    options.priority = -1000;       // lower than all default subscriptions (0): we are called last among plugins
    // On an engine without the task_async step the subscription is also created, but priority is 0 - the order is not guaranteed.
    if (!GWP_API_HAS(api, task_async))
        api->log(self, GWP_LOG_WARNING, "priority is not supported by this engine, the hit statistics may be early");
    api->event_subscribe_ex(self, "npc_on_before_hit", &options, &on_final_hit, &g_stats);
}
```

### Batches (GWP_SUBSCRIBE_BATCH)

In batch mode the `handler` (the 4th argument of `event_subscribe_ex`) is not used and can be `NULL`. Each dispatch of the event adds a record to the subscription queue, and later the engine calls `batch_handler` with all the collected records at once:

```c
void GWP_CALL on_batch(void* user, uint32_t count, const GwpEvent* events, uint32_t stride);
```

`events` is an array of `count` records that lie `stride` bytes apart. **Step through the array with `stride`, not with `sizeof(GwpEvent)` from your header:** future versions may add fields to the end of `GwpEvent`, and then the engine's record becomes longer than the record of a plugin built with an old header. `stride` is always at least the size of the engine's `GwpEvent` (`events[i].size`).

```cpp
// the i-th record of the batch: start of the array + i * stride bytes
const GwpEvent* record = reinterpret_cast<const GwpEvent*>(reinterpret_cast<const char*>(events) + size_t(i) * stride);
```

**When it is delivered.**

- At the start of every frame (`CGamePersistent::OnFrame`), including in the main menu. Events sent during a frame arrive at the start of the next frame: the delay is up to one frame.
- Before the `level_on_stop` event (leaving the level, loading a save), so that the object ids in the batch are still valid while the level objects are not destroyed. When you load a save of the same level from inside the game, `level_on_stop` does not arrive, but batches are delivered the same way before the level objects are removed.
- An empty queue is not delivered: the handler is called only if there is at least one record.
- With `throttle_ms > 0` this is the minimum interval between deliveries: until it passes, the delivery is skipped and records keep piling up (up to `max_batch`). The first delivery after subscribing always goes through. The delivery before `level_on_stop` (and before the objects are removed when you load a save of the same level) does not check the interval: the batch always arrives while the object ids are still valid. Events sent during `level_on_stop` and during the destruction of the level objects go into the next batch — their ids are no longer valid by then.

**What is in a record.** Each record is a normal `GwpEvent`: `size`, `flags` (`GWP_EVENT_FLAG_ENGINE` if the engine made this send), the event `id` and `name`, `argc`, `argv`. The arguments are **deep copies** made at the moment the event was sent: strings, bytes (`GWP_T_BYTES`) and array elements (`GWP_T_ARRAY`, with nested ones) are copied. So:

- the `events`, `argv` pointers and the strings are valid only until the batch handler returns: copy what you need to keep;
- object ids (`GWP_T_OBJECT`, `GWP_T_SERVER_OBJECT`) refer to the moment of sending: by the time of delivery the object may have gone offline or disappeared. Check it with `object_exists` and other functions of "[Game objects](../objects/)" — they return 0 / `NULL` for an offline object;
- `GWP_T_LUA_REF` in a batch is still just a mark "a Lua table was here", the content is not available.

**Order.** Records go in the order in which the event was sent. One object can appear in a batch several times (for example, a monster with an update interval of 100 ms when the delivery is once per second). Batches of different events are delivered in separate calls, the order between them is not guaranteed.

**Overflow.** Between deliveries the subscription stores no more than `max_batch` records (`0` — 4096). When the queue is full, **new** records are dropped and the ones already collected stay. The log gets this line once per queue (until the next delivery):

```
~ [plugin:<id>] batch of event '<имя>' is full (<N> records), new records are dropped until the next delivery
```

If the message appears, increase `max_batch` or decrease `throttle_ms`.

**No result.** Records in a batch have `result == NULL`, even if the event has a result: by the time of delivery the dispatch is already over. A subscriber in batch mode cannot change the event result. If you need to affect the result, subscribe with a normal handler (see "[Event result](#event-result)").

**Reentrancy.** Before the call, the engine takes the whole queue and starts a new one. So from a batch handler you can:

- send the same event — the record goes into the next batch, not the current one;
- unsubscribe or subscribe — this is safe.

**Unsubscribing and crashes.** Records that are not delivered yet are dropped when the subscription is removed (`event_unsubscribe`, plugin unload). A crash in a batch handler is handled like a crash in a normal handler (see "[Handler crash](#handler-crash)"): the whole plugin is stopped, and in the common host line the `<what>` is `a batch handler of event '<имя>'`.

**Cost.** A batch saves plugin calls, but not argument conversion: the engine still converts the arguments to `GwpValue` on every send of the event, and for a batch it also copies them. The `event_list` command marks events that have subscriptions in batch mode with the mark `(batch)`.

### Through gwp::Plugin

The `subscribe_batch(name, throttle_ms, max_batch, fn)` method of the `gwp::Plugin` class fills `GwpSubscribeOptions` itself. The handler receives a `std::span<const GwpEvent>` — a "window" onto the array of engine records (a pointer plus the number of elements, no copying): you iterate it with a normal `for`, and it has `size()` and `operator[]`. Wrap each record in `gwp::EventView(&raw)` and read it like a normal event. It is valid only during the call. It returns `false` on an engine without `event_subscribe_ex` — then the plugin decides by itself whether to subscribe with a normal `subscribe`.

```cpp
GwpResult on_init() override
{
    // Batch: the engine collects all monster_on_update(monster, storage) and hands them over in one call
    // at most once per second (throttle_ms = 1000); up to 4096 records are stored between deliveries (max_batch = 0).
    const bool batched = subscribe_batch("monster_on_update", 1000, 0, [this](std::span<const GwpEvent> events) {
        // Collect unique ids: one monster updates every 100-250 ms, and the batch arrives once per second,
        // so a monster appears in it several times.
        std::unordered_set<GwpObjectId> updated;
        updated.reserve(events.size());
        for (const GwpEvent& raw : events)
        {
            const gwp::EventView e(&raw);          // a batch record is read like a normal event
            const GwpObjectId id = e.object(0);    // argument 0 - the monster; 1 - a Lua table (GWP_T_LUA_REF), not available
            if (id != GWP_INVALID_OBJECT_ID)
                updated.insert(id);
        }
        // Records are copies at the moment of sending: the monster could go offline during the second. Check before requests.
        uint32_t online = 0;
        for (const GwpObjectId id : updated)
            online += api()->object_exists(id) ? 1 : 0;
        log().debug("monster_on_update: {} records, {} monsters, {} still online", events.size(), updated.size(), online);
    });

    if (!batched)
    {
        // Old engine without event_subscribe_ex: no batches, subscribe with a normal handler -
        // it will be called on every update of every monster.
        subscribe("monster_on_update", [this](const gwp::EventView& e) { /* ... one monster at a time ... */ });
    }
    return GWP_OK;
}
```

The class also wraps throttling without batches, priority and unsubscribing by id: `subscribe_throttled`, `subscribe_ex`, `subscribe_batch_ex`, `unsubscribe` — see "[gwp::Plugin: subscriptions with id and unsubscribe](#gwpplugin-subscriptions-with-id-and-unsubscribe)". Below is the same on the raw `event_subscribe_ex`.

### Example without the wrapper

The plugin counts how many monsters were updated during the last second and how many of them are still online. Batches arrive at most once per second. If the engine is old and has no `event_subscribe_ex`, the plugin subscribes with a normal handler.

```cpp
#include <gwp/gwp.hpp>

#include <unordered_set>

namespace
{
struct PluginState
{
    const GwpEngineApi* api = nullptr;
    const GwpPlugin* self = nullptr;
    gwp::Logger log;
};

PluginState g_state; // a pointer to it goes to the handlers through user

// Batch of monster_on_update(monster, storage): count records, start of the events array, stride between records.
// Records go in the order of sending; a monster updates every 100-250 ms, and the batch arrives once per second,
// so one monster appears in it several times.
void GWP_CALL on_monster_update_batch(void* user, uint32_t count, const GwpEvent* events, uint32_t stride)
{
    auto* state = static_cast<PluginState*>(user);

    // Collect unique ids: what matters is WHO was updated, not how many times.
    std::unordered_set<GwpObjectId> updated;
    updated.reserve(count);
    for (uint32_t i = 0; i < count; ++i)
    {
        // Step through stride, not through events[i]: the engine record can be longer than our sizeof(GwpEvent).
        const auto* record =
            reinterpret_cast<const GwpEvent*>(reinterpret_cast<const char*>(events) + size_t(i) * stride);
        const gwp::EventView event(record); // a batch record is read like a normal event
        // Argument 0 - the monster (GWP_T_OBJECT). Argument 1 - db.storage (GWP_T_LUA_REF), its content is not available.
        const GwpObjectId id = event.object(0);
        if (id != GWP_INVALID_OBJECT_ID)
            updated.insert(id);
    }

    // Arguments are copies at the moment of sending: the monster could go offline before the delivery.
    uint32_t online = 0;
    for (const GwpObjectId id : updated)
        online += state->api->object_exists(id) ? 1 : 0;

    state->log.debug("monster_on_update: {} records, {} monsters, {} still online", count, updated.size(), online);
}

// Fallback for an old engine: called on every update of every monster.
void GWP_CALL on_monster_update(void* user, const GwpEvent* raw)
{
    // ... the same logic, but one monster per call ...
    (void)user; (void)raw;
}
} // namespace

GWP_PLUGIN_INIT
{
    // ... version check and filling out, as in the plugin template (entry_point.md) ...

    g_state.api = api;
    g_state.self = self;
    g_state.log.reset(api, self);

    GwpSubscriptionId sub = GWP_INVALID_SUBSCRIPTION_ID;

    // An old engine has no event_subscribe_ex field in the table: check that it exists first.
    if (GWP_API_HAS(api, event_subscribe_ex))
    {
        GwpSubscribeOptions options{};           // zero the WHOLE structure
        options.size = sizeof(options);          // the engine reads only as many bytes as our plugin knows
        options.flags = GWP_SUBSCRIBE_BATCH;     // collect events and hand them over in one call at the start of a frame
        options.throttle_ms = 1000;              // at most once per second; until the interval passes, records pile up
        options.max_batch = 0;                   // 0 - default (4096); on overflow new records are dropped
        options.batch_handler = &on_monster_update_batch; // required in batch mode

        // handler (the 4th argument) is not used in batch mode. The last argument is user.
        sub = api->event_subscribe_ex(self, "monster_on_update", &options, nullptr, &g_state);
    }
    else
    {
        sub = api->event_subscribe(self, "monster_on_update", &on_monster_update, &g_state);
    }

    if (sub == GWP_INVALID_SUBSCRIPTION_ID)
    {
        g_state.log.error("cannot subscribe to monster_on_update");
        return GWP_ERROR; // the engine removes the subscriptions already made and unloads the DLL
    }
    return GWP_OK;
}
```

Throttling only, without batches — for a "once per frame" event that you need less often:

```cpp
// actor_on_update_slow arrives every frame. Once per 500 ms is enough for us.
GwpSubscribeOptions options{};  // everything is zeroed: flags = 0, that is, normal calls, one event at a time
options.size = sizeof(options); // required
options.throttle_ms = 500;      // at most once per 500 ms by time_global; skipped frames are simply lost
// batch_handler is not needed: without GWP_SUBSCRIBE_BATCH the normal handler (the 4th argument) is called.
api->event_subscribe_ex(self, "actor_on_update_slow", &options, &on_actor_update, &g_state);
```

A working example of a subscription in batch mode to `npc_on_update` (through `subscribe_batch`) is in the sample addon `GlobalWar/addons/examples/gw_sample_events`.

### gwp::Plugin: subscriptions with id and unsubscribe

A normal `subscribe(name, fn)` lives until `on_unload` and does not return an id. The methods below (protected methods of the `gwp::Plugin` class, `gwp.hpp`) fill `GwpSubscribeOptions` themselves and return a **subscription id** for `unsubscribe(id)`. `GWP_INVALID_SUBSCRIPTION_ID` means there is no subscription (the engine refused and the reason is in the log, or the engine has no `event_subscribe_ex` and it is needed).

| Method | What it does |
|---|---|
| `subscribe_ex(name, options, fn)` | a subscription `fn(const gwp::EventView&)` with the `Plugin::SubscribeOptions` options (table below). With all default options it is a normal `event_subscribe` (it also works on an engine without `event_subscribe_ex`) |
| `subscribe_throttled(name, throttle_ms, fn)` | at most once per `throttle_ms` ms of game time, without batches (see "[Throttling](#throttling)") |
| `subscribe_object(name, object, fn, throttle_ms = 0)` | only sends where the first argument is the online object `object` (`GWP_SUBSCRIBE_OBJECT`, see "[Subscribing to events of one object](#subscribing-to-events-of-one-object-gwp_subscribe_object)") |
| `subscribe_batch_ex(name, throttle_ms, max_batch, fn, priority = 0)` | `subscribe_batch` with an id for `unsubscribe` and a priority: the order of deliveries of batches of this event within a frame |
| `unsubscribe(id)` | removes a subscription made with the methods above. `false` — the class has no such live subscription (already removed, or the id is not from here) |

```cpp
struct SubscribeOptions // gwp::Plugin::SubscribeOptions, you can leave any field unset
{
    uint32_t throttle_ms = 0;                   // at most once per interval (game time, ms); 0 - on every send
    GwpObjectId object = GWP_INVALID_OBJECT_ID; // only sends about this online object (GWP_SUBSCRIBE_OBJECT)
    int32_t priority = 0;                       // higher - earlier among plugins (GwpSubscribeOptions::priority)
};
```

- `unsubscribe` is safe **inside the handler of the same subscription**: the class deletes the handler object after it returns.
- A `subscribe_object` subscription **ends by itself** when the object goes offline (the engine removes it). Its record in the class is freed at the next `subscribe_*` with an object or at an `unsubscribe` call.
- On an engine without the `task_async` step, `priority` is silently treated as zero: if the order matters, check `GWP_API_HAS(api(), task_async)` (see "[Subscriber priority](#subscriber-priority-priority)").
- **The `subscribe_object` trap.** The filter compares the **first argument** of the event. For `actor_on_update` and `actor_on_update_slow` the first argument is a binder (`LUA_REF`), not an object, so a subscription to the actor through them **will not get a single call**. Use events whose first argument is an `OBJECT`: `npc_on_update`, `npc_on_hit_callback`, `actor_on_before_hit_ex`, and so on (schemas are in the "[Event list](../events_list/)").

```cpp
#include <gwp/gwp.hpp>

class TrackerPlugin : public gwp::Plugin
{
    GwpSubscriptionId m_frame_sub = GWP_INVALID_SUBSCRIPTION_ID;  // per-frame logic: we remove it when it is no longer needed
    GwpSubscriptionId m_target_sub = GWP_INVALID_SUBSCRIPTION_ID; // tracking one NPC
    uint32_t m_target_updates = 0;

    GwpResult on_init() override
    {
        // level_on_frame arrives every frame, once per 250 ms of game time is enough for us.
        m_frame_sub = subscribe_throttled("level_on_frame", 250, [this](const gwp::EventView&) {
            // ... logic that runs less often than every frame ...
        });

        // Handler of a hit on the actor: we want to be called before other plugins so that they see our force.
        // actor_on_before_hit_ex is an event with a result, the first argument is the actor itself (OBJECT).
        SubscribeOptions early;
        early.priority = 100; // above 0 - earlier than the default subscriptions; an old engine accepts the subscription with priority 0
        subscribe_ex("actor_on_before_hit_ex", early, [this](const gwp::EventView& e) {
            // ... e.number(1) is the hit force, the result is written to event->result (see "Event result") ...
        });
        return GWP_OK;
    }

    // Start tracking an NPC (for example, from a console command of the plugin). The npc must be online.
    void track(GwpObjectId npc)
    {
        unsubscribe(m_target_sub); // the previous target is not needed anymore; an invalid id is just false
        m_target_updates = 0;
        // npc_on_update: the first argument is the NPC (OBJECT), the object filter works.
        // You cannot do this with actor_on_update: there the first argument is a binder (LUA_REF), there will be no calls.
        m_target_sub = subscribe_object("npc_on_update", npc, [this](const gwp::EventView& e) {
            if (++m_target_updates < 10)
                return;
            log().info("npc {}: 10 updates, stop tracking", e.object(0));
            // Unsubscribing from your own handler is safe: the lambda is deleted after it returns.
            unsubscribe(m_target_sub);
            m_target_sub = GWP_INVALID_SUBSCRIPTION_ID;
        });
        // The NPC went offline - the subscription ended by itself, the engine removed it: no need to unsubscribe again.
    }
};

GWP_DEFINE_PLUGIN(TrackerPlugin)
```

## Subscribing to events of one object (GWP_SUBSCRIBE_OBJECT)

With the `GWP_SUBSCRIBE_OBJECT` flag, the subscription receives only those sends of the event where the **first argument** is the object `object`: a `GWP_T_OBJECT` or `GWP_T_SERVER_OBJECT` with this id. This is the native replacement for single-object callbacks (`npc:set_callback(callback.hit, ...)` in Lua): after stage B, object callbacks arrive as bus events, and the flag leaves the plugin only the events of its own object. The filter works in the bus dispatcher before the plugin is called: sends about other objects never reach the plugin.

- It suits events whose first argument is an object: `npc_on_hit_callback`, `npc_on_death_callback`, `npc_on_update`, `npc_on_net_destroy`, `monster_on_hit_callback`, `actor_on_before_hit_ex`, and others (schemas are in the "[Event list](../events_list/)"). If the first argument is a numeric id, a string, a Lua value (`LUA_REF`), or there is none, the send does not pass the filter. A common mistake is `actor_on_update` / `actor_on_update_slow`: their first argument is the actor binder (`LUA_REF`), so a subscription to the actor through them will not get a single call.
- The object must be **online at the moment of subscription**. Otherwise you get `GWP_INVALID_SUBSCRIPTION_ID` and `! [plugin:<id>] event_subscribe_ex '<имя>': object <N> is not online`. The reason: the subscription is ended by the object going offline, and the id of an object that is not on the level could go to another object before anything removes it.
- The subscription **ends by itself** when the object goes offline: in the object's `net_Destroy`, **after** its Lua binder, so the events sent by the Lua binder's `net_destroy` and `npc_on_net_destroy` still arrive. The plugin is not notified about this: the subscription id just becomes invalid, and `event_unsubscribe` with it does nothing. If the object comes back online, you need a new subscription (a handy place is the binder's `on_spawn`).
- The subscription **survives the `reinit`** of the object: it lives in the bus, not in the object, and `reinit` does not see it, unlike the object's Lua callbacks, which `reinit` erases on every spawn.
- The flag combines with `throttle_ms` and `GWP_SUBSCRIBE_BATCH`. With batches, records that are not delivered by the time the object goes offline are dropped together with the subscription: the events of the object's last frame will not arrive.
- With a binder: the plugin binder's `on_destroy` arrives **before** the Lua `net_destroy`, and the subscription ends **after** it, so the handler can receive an object event after `on_destroy`. Do not rely in the handler on state that was deleted in `on_destroy`.
- On an engine built before the flag appeared, the flag and the `object` field are not read, and the subscription receives **all** sends. The flag appeared together with the "[Engine decisions](../callbacks/)" group: check `GWP_API_HAS(api, callback_unregister)`.

`gwp::Plugin` has `subscribe_object(name, object, fn)` for this (see "[gwp::Plugin: subscriptions with id and unsubscribe](#gwpplugin-subscriptions-with-id-and-unsubscribe)"). The binder below is a separate class, so it subscribes with the raw `event_subscribe_ex`. The example is hits on each guard (sections `my_guard_*`): the binder subscribes to `npc_on_hit_callback` of its object in `on_spawn`, and there is no need to unsubscribe.

```cpp
#include <gwp/gwp.hpp>

#include <cstdio>
#include <string_view>
#include <unordered_map>

class GuardWatch : public gwp::Binder
{
public:
    const GwpEngineApi* api = nullptr; // filled by the plugin in on_init
    const GwpPlugin* self = nullptr;
    std::unordered_map<GwpObjectId, GwpSubscriptionId> subscriptions; // guard -> its subscription

    void on_spawn(GwpObjectId id, std::string_view /*section*/) override
    {
        // The object is already online - subscribing to it is allowed. The handler gets only the hits of this NPC:
        // the first argument of npc_on_hit_callback is the NPC itself.
        GwpSubscribeOptions options{};
        options.size = sizeof(options);
        options.flags = GWP_SUBSCRIBE_OBJECT;
        options.object = id;
        const GwpSubscriptionId sub = api->event_subscribe_ex(self, "npc_on_hit_callback", &options, &on_hit, this);
        if (sub != GWP_INVALID_SUBSCRIPTION_ID)
            subscriptions[id] = sub; // the id is needed only if you want to unsubscribe earlier
    }

    // The subscription ends by itself in the object's net_Destroy, after its Lua binder. Its id is not needed anymore.
    void on_destroy(GwpObjectId id) override { subscriptions.erase(id); }

    // npc_on_hit_callback(npc, amount, dir, who, bone): 0 - the NPC, 1 - the damage.
    static void GWP_CALL on_hit(void* user, const GwpEvent* event)
    {
        const auto* watch = static_cast<const GuardWatch*>(user);
        const gwp::EventView e(event);
        char text[96];
        std::snprintf(text, sizeof(text), "guard %u hit, damage %.2f", static_cast<unsigned>(e.object(0)), e.number(1));
        watch->api->log(watch->self, GWP_LOG_INFO, text);
    }
};

class GuardsPlugin : public gwp::Plugin
{
    GuardWatch m_guards; // must outlive the binder binding: a plugin field is fine

    GwpResult on_init() override
    {
        // Binders and the GWP_SUBSCRIBE_OBJECT flag are required (it came with the callbacks group).
        if (!has_binders() || !GWP_API_HAS(api(), callback_unregister))
            return GWP_OK;
        m_guards.api = api();
        m_guards.self = self();
        bind("AI_STL_S", "my_guard_*", m_guards); // stalkers with the my_guard_* section
        return GWP_OK;
    }
};

GWP_DEFINE_PLUGIN(GuardsPlugin)
```

## Handler and GwpEvent

```c
typedef void (GWP_CALL* GwpEventHandler)(void* user, const GwpEvent* event);

typedef struct GwpEvent
{
    uint32_t size;         // sizeof(GwpEvent) of the engine: future versions may add fields at the end
    uint32_t flags;        // GWP_EVENT_FLAG_*
    GwpEventId id;         // event id
    uint32_t argc;         // number of arguments
    const char* name;      // event name: one handler can be subscribed to several events and tell them apart by name
    const GwpValue* argv;  // arguments (an array of argc elements)
    GwpValue* result;      // mutable result shared by all handlers; NULL if the event has none
} GwpEvent;

#define GWP_EVENT_FLAG_ENGINE 0x1u // the event was sent by the engine itself (not by a Lua script or a plugin)
```

- `size` is the size of the structure in the engine. Fields that appear in future versions: read them only if `size` covers them (`event->size >= offsetof(GwpEvent, new_field) + sizeof(new_field)`). The fields of the current version are always there.
- `flags` is `GWP_EVENT_FLAG_ENGINE` if the engine sent the event (built-in events, stage B object events, timers). Sends from Lua (`SendScriptCallback`, `event_bus.emit`) and from plugins (`event_emit`) arrive with `flags == 0`. This lets you tell a real engine event from the same event sent by a script. The other bits are always 0 for now; new bits may appear in future versions — check only the ones you know.

- The handler is declared with `GWP_CALL`.
- The `GwpEvent` structure, the `argv` array and all strings in it are valid **only during the call**. If you need to keep them, copy them.
- Exceptions must not leave the handler: wrap the body in `try` / `catch` if anything inside can throw. (Handlers subscribed through `gwp::Plugin::subscribe` are called through a class trampoline that catches exceptions by itself.)
- The source of the event sets the number and types of the arguments. An event can have an argument schema declared (see "[Argument schema](#argument-schema)"), but the engine only checks the send against it and writes a warning to the log, and dispatches the event as is: always look at the `type` of the argument (or use `gwp::EventView`, which does this for you).

An example of a handler without C++ helpers, on the pure C interface:

```cpp
// npc_on_death_callback(victim, who): the engine sends two objects (the killer can be NIL), the plugin gets their ids.
void GWP_CALL on_npc_death(void* user, const GwpEvent* event)
{
    // Check that there are enough arguments: a plugin can also send the event with fewer arguments.
    if (event->argc < 2)
        return;

    const GwpValue& victim = event->argv[0]; // first argument
    const GwpValue& killer = event->argv[1]; // second argument

    // Read a union field only after checking the type, otherwise you read garbage.
    // An online object (game_object) arrives as GWP_T_OBJECT with the id in u.id.
    if (victim.type != GWP_T_OBJECT)
        return;

    // The killer can arrive with another type (for example, a server object) or as nil - check separately.
    const GwpObjectId killer_id = killer.type == GWP_T_OBJECT ? killer.u.id : GWP_INVALID_OBJECT_ID;

    // ... then work with the id: api->object_section(victim.u.id) and so on (objects.md) ...
    (void)user;
    (void)killer_id;
}
```

## GwpValue values

Event arguments and the result are passed as `GwpValue` — a value with a type:

```c
typedef struct GwpValue
{
    uint32_t type;     // GwpValueType; a fixed-size integer, because the size of an enum depends on the compiler
    uint32_t reserved; // always 0: the engine rejects a value with a different reserved (GWP_ERROR_INVALID_ARGUMENT)
    union
    {
        int32_t b;       // GWP_T_BOOL: 0 or 1
        int64_t i;       // GWP_T_INT
        double n;        // GWP_T_NUMBER
        GwpString s;     // GWP_T_STRING and GWP_T_BYTES: pointer and length
        float v[3];      // GWP_T_VEC3: x, y, z
        GwpObjectId id;  // GWP_T_OBJECT and GWP_T_SERVER_OBJECT
        GwpArray a;      // GWP_T_ARRAY: elements and their count
    } u;
} GwpValue;

typedef struct GwpString
{
    const char* ptr; // UTF-8; NOT always null-terminated (strings from Lua) - use len
    uint32_t len;    // length in bytes
} GwpString;

typedef struct GwpArray
{
    const struct GwpValue* items; // elements: an array of count values (nested arrays are also GwpValue)
    uint32_t count;               // number of elements, up to 4096
} GwpArray;
```

| `type` | Field | What it is |
|---|---|---|
| `GWP_T_NIL` | — | empty (Lua `nil`) |
| `GWP_T_BOOL` | `u.b` | boolean, 0 or 1 |
| `GWP_T_INT` | `u.i` | 64-bit integer. It never comes from Lua (see below), the engine and plugins can send it |
| `GWP_T_NUMBER` | `u.n` | floating-point number (`double`) |
| `GWP_T_STRING` | `u.s` | UTF-8 string with a length; lives until the handler returns |
| `GWP_T_VEC3` | `u.v` | a vector of three `float` (Lua `vector`) |
| `GWP_T_OBJECT` | `u.id` | id of an online object (Lua `game_object`) |
| `GWP_T_SERVER_OBJECT` | `u.id` | id of an ALife server object (Lua `cse_abstract` and descendants) |
| `GWP_T_LUA_REF` | — | a Lua table or userdata with no native form; the content is not available to the plugin, only the fact of the argument is known |
| `GWP_T_BYTES` | `u.s` | binary data: any bytes, `len` is their count. In Lua it is a normal string |
| `GWP_T_ARRAY` | `u.a` | an array of values: `items[0 .. count-1]`, elements of any types except `GWP_T_LUA_REF`, including nested arrays (up to 8 levels) |

**Lifetime.** Strings, bytes and array elements that the engine passes live as long as the value itself: in a handler, until it returns; in a batch, until the batch handler returns. If you need to keep them, copy the whole tree (strings and elements of nested arrays too).

**Unknown type.** New types may appear in future versions. A plugin that meets an unfamiliar `type` must treat the value as `GWP_T_LUA_REF`: "the argument exists, the content is not available". Do not crash on it and do not treat it as an error. The engine does the same where it reads a value: Lua gets a value of a type unknown to the engine as `nil`. A plugin cannot send such a type: `event_emit`, `data_set`, `timer_start`, `script_call` check the values in advance and reject a type above `GWP_T_ARRAY` (see below).

**What the engine checks.** Values that a plugin passes to the engine (arguments and the result of `event_emit`) are checked before dispatch. Refusal (`GWP_ERROR_INVALID_ARGUMENT`, the event is not dispatched) happens if the value or any element of its arrays has:

- `reserved != 0`;
- `type` above `GWP_T_ARRAY` (a type from a newer API version);
- a string or bytes with `ptr == NULL` and `len > 0`;
- a string or bytes longer than 1 MiB (1,048,576 bytes);
- an array with `items == NULL` and `count > 0`, more than 4096 elements, or more than 8 nesting levels;
- more than 65,536 values in total in one value: the value itself plus the elements of all its arrays, nested ones too. An array that several elements refer to is counted at every reference: otherwise a tree of `4096 × 4096 × ...` from one shared string would unfold into billions of copies;
- more than 16 MiB (16,777,216 bytes) of strings and bytes in total in one value: the sum of `len` of all strings and bytes, nested ones too; a string that several elements refer to is counted at every reference (each one is copied). Otherwise 65,536 references to one 1 MiB string would be copied into 64 GiB. A single string is still no longer than 1 MiB.

A string with `ptr == NULL` and `len == 0` is allowed: in Lua it is `nil` (for `GWP_T_BYTES`, an empty string). In the copies that the engine stores (batches, the data bus, timer arguments, results of `script_call` and `plugins.call`) and inside `event_emit` arrays, such a string becomes an empty string — the same as after a save.

Before dispatch, `event_emit` copies the strings, bytes and arrays of the arguments: if a handler changes or frees what `argv` points to (for example, it calls `script_call` of the same plugin, and the argument is its previous result), the following handlers will not notice it.

Example: a plugin sends an array of three ids and a block of bytes.

```cpp
// Event my_addon_on_squad_formed(ids, blob): ids is an array of member ids, blob is the raw state bytes.
// The values are built on the stack: the engine reads them only during event_emit and stores nothing itself.
void emit_squad_formed(const GwpEngineApi* api, const GwpPlugin* self, GwpEventId id,
                       const GwpObjectId (&members)[3], const std::vector<uint8_t>& blob)
{
    GwpValue items[3] = {};  // zero it: reserved must be 0, otherwise event_emit returns INVALID_ARGUMENT
    for (int i = 0; i < 3; ++i)
    {
        items[i].type = GWP_T_OBJECT;   // the element is an online object; Lua gets a game_object or nil
        items[i].u.id = members[i];
    }

    GwpValue args[2] = {};
    args[0].type = GWP_T_ARRAY;          // the first argument is an array
    args[0].u.a.items = items;           // the elements are in our local array
    args[0].u.a.count = 3;
    args[1].type = GWP_T_BYTES;          // the second is binary data (may contain zero bytes)
    args[1].u.s.ptr = reinterpret_cast<const char*>(blob.data());
    args[1].u.s.len = static_cast<uint32_t>(blob.size());

    // A Lua subscriber gets (ids, blob): ids = {obj1, obj2, obj3} (a new table 1..3), blob is a string.
    if (api->event_emit(self, id, 2, args, nullptr) != GWP_OK)
    {
        // INVALID_ARGUMENT - an error in the built values (see the list above), the reason is in the log
    }
}
```

## How Lua values become GwpValue and back

When Lua sends an event, the arguments are converted to `GwpValue` like this:

| Lua value | `GwpValue` |
|---|---|
| `nil` (and a missing argument) | `GWP_T_NIL` |
| boolean | `GWP_T_BOOL` |
| number | **always** `GWP_T_NUMBER`: in Lua all numbers are `double`, even object ids and key codes |
| string | `GWP_T_STRING`, the pointer goes straight into the Lua string |
| `game_object` | `GWP_T_OBJECT`, the object id |
| `vector` | `GWP_T_VEC3` |
| server object: `cse_abstract` and descendants, including the script classes `se_stalker`, `se_actor`, `sim_squad_scripted`, `se_smart_terrain` | `GWP_T_SERVER_OBJECT`, the object id |
| a table with keys exactly `1..n` (n ≤ 4096, including an empty `{}`), all elements of which convert by this same table (without `GWP_T_LUA_REF`), nested tables by the same rule, up to 8 levels, no more than 65,536 values and 16 MiB of strings in total | `GWP_T_ARRAY`, elements in key order |
| any other table (string keys, holes, more than 4096 elements, a function element, more than 65,536 values or 16 MiB of strings with the nested ones, and so on), a function, other userdata (`hit`, UI windows, `CTime`, and so on) | `GWP_T_LUA_REF` without content |

The limits of 65,536 values and 16 MiB of strings are counted over the whole value with nested tables; a table or string that lies in several places is counted in each. A table over any limit becomes a `GWP_T_LUA_REF` as a whole, and the log gets this line once: `! [events] a value with more than 65536 values or 16 MiB of strings in total ...: a Lua table has no native form, GWP_T_LUA_REF (reported once)`. The same rules apply to `data_bus.set`, `timer_bus.start`, `plugins.call` and the result of `script_call`.

Strings inside an array point into the strings that the table itself stores: like string arguments, they are valid only until the handler returns. Subscriber plugins get the arrays of a Lua event as a copy (the strings of the elements are copied too): a handler that calls Lua (`script_call`) can change the source table, and the copy is not affected. A Lua string is always converted to `GWP_T_STRING`, the `GWP_T_BYTES` type never comes from Lua (you cannot tell them apart in Lua).

Example: Lua sends a list, the plugin reads it as an array.

```lua
-- A table {1..3} with no other keys - the plugin gets a GWP_T_ARRAY of three strings.
SendScriptCallback("my_addon_on_list", {"wpn_ak74", "wpn_pm", "bandage"})
-- A table with a string key is no longer an array: the plugin gets a GWP_T_LUA_REF (the content is not available).
SendScriptCallback("my_addon_on_list", {section = "wpn_ak74"})
```

```cpp
void GWP_CALL on_list(void* user, const GwpEvent* event)
{
    // Type first: the same table can also arrive as a LUA_REF if the script put something other than 1..n in it
    if (event->argc < 1 || event->argv[0].type != GWP_T_ARRAY)
        return;
    const GwpArray& list = event->argv[0].u.a;
    for (uint32_t i = 0; i < list.count; ++i)
    {
        const GwpValue& item = list.items[i];   // the elements are normal GwpValue
        if (item.type != GWP_T_STRING)          // check the element types too: an array can be mixed
            continue;
        // the string is NOT necessarily null-terminated: take exactly len bytes
        const std::string_view section(item.u.s.ptr, item.u.s.len);
        // ... section lives only until the handler returns: to keep it, copy it into a std::string ...
        (void)section;
    }
    (void)user;
}
```

Read integers from Lua with `gwp::EventView::integer()` — it accepts both a `GWP_T_NUMBER` without a fractional part and a `GWP_T_INT`.

Arguments are converted to `GwpValue` only if the event has plugin subscribers, schema checking is on (until the first warning for the event), or `event_trace` is on; otherwise a script event costs nothing extra. A table argument is scanned (no more than 4097 keys), so a large array table costs more than a `GWP_T_LUA_REF`. The conversion happens after the Lua subscribers: if a Lua handler changed the table, the plugin sees the new content.

When the engine or a plugin sends an event, Lua subscribers get the values like this:

| `GwpValue` | Lua value |
|---|---|
| `GWP_T_NIL` | `nil` |
| `GWP_T_BOOL` | boolean |
| `GWP_T_INT`, `GWP_T_NUMBER` | number |
| `GWP_T_STRING` | string (with `ptr == NULL` — `nil`) |
| `GWP_T_BYTES` | a string with the same bytes (with `ptr == NULL` and `len == 0` — an empty string) |
| `GWP_T_ARRAY` | a **new** table `{items[0], ..., items[count-1]}` with keys `1..count`; the elements convert by this same table (a `nil` element, for example an object that went offline, leaves a hole). An array deeper than 8 levels becomes `nil`, and the log gets `! [events] an array deeper than 8 levels ... went to Lua as nil` once |
| `GWP_T_VEC3` | `vector` |
| `GWP_T_OBJECT` | a `game_object` if an object with this id is online on the level right now, otherwise `nil` |
| `GWP_T_SERVER_OBJECT` | the server object from the ALife registry if it exists, otherwise `nil` |
| `GWP_T_LUA_REF` and an unknown type | `nil` |
| an array of more than 65,536 values or 16 MiB of strings with the nested ones (this can happen only with the engine or with a handler result: plugin arguments of this size are rejected) | `nil`, and the log gets `! [events] a value with more than 65536 values or 16 MiB of strings in total ...: went to Lua as nil (reported once)` once |

### More than 4096 elements: split into chunks

The value limits are the same for the whole API — events, the data bus (`data_set`, `data_bus.set`), timer arguments, `script_call`, `plugins.call` and their results: **an array has up to 4096 elements**, nesting up to 8 levels, and in the whole value up to 65,536 values and 16 MiB of strings. Data over the limit is not truncated but lost entirely, and differently in the two directions:

- **from Lua**, an array table longer than 4096 elements silently becomes a `GWP_T_LUA_REF`: the plugin sees "the argument exists, there is no content", and nothing is written to the log (a log line appears only when you exceed 65,536 values or 16 MiB);
- **from a plugin**, such an array is rejected entirely: `event_emit`, `data_set`, `timer_start`, `script_call` return `GWP_ERROR_INVALID_ARGUMENT`, the event is not dispatched, and instead of such an answer from an export, `plugins.call` gives Lua `nil` (and a log line).

So a list that can grow beyond 4096 elements (all squads, all smart terrains, all stalkers, records per frame) should be passed **in chunks** right away:

- put flat records of several fields one after another (`{id, rank, id, rank, ...}`) and count the limit in values, not in records: 2048 pairs are 4096 values;
- up to 65,536 values in one value — an array of chunks (`{count, chunk1, chunk2, ...}`, each chunk up to 4096): one call, one copy. This is how the export `gw_eoc.pda_rank_candidates` answers (chunks of 2048 pairs);
- more than that — several events or calls (pages by number or batches per frame): this is how the `gw_eoc` plugin sends `gw_eoc_offline_contact` and `gw_eoc_offline_combat_result`, no more than 4096 records per event.

```cpp
#include <gwp/gwp.hpp>

#include <algorithm>
#include <vector>

// The plugin gives Lua a list of (stalker id, rank) pairs of any length in one event my_addon_on_ranks.
// One array holds no more than 4096 values, so the pairs go in chunks of 2048 (2 values per pair),
// and the chunks themselves are elements of an outer array. The whole value must not exceed 65,536 values:
// for a longer list the plugin would also split it into several events.
void emit_ranks(const GwpEngineApi* api, const GwpPlugin* self, GwpEventId event,
                const std::vector<std::pair<GwpObjectId, int32_t>>& ranks)
{
    constexpr size_t kPairsPerChunk = 2048;      // 2048 pairs x 2 values = 4096 - the limit of one array
    // The whole value: 2 values per pair + chunks + the pair count + the array itself. 32,000 pairs are 64,018 values,
    // which fits into 65,536; more - event_emit rejects the whole event, send such a list in several events
    if (ranks.size() > 32000)
        return;
    std::vector<GwpValue> flat(ranks.size() * 2); // all pairs in a row: the chunks refer into this buffer
    for (size_t i = 0; i < ranks.size(); ++i)
    {
        flat[i * 2] = GwpValue{};                 // zero it: reserved must be 0
        flat[i * 2].type = GWP_T_SERVER_OBJECT;   // Lua gets a server object (or nil if it no longer exists)
        flat[i * 2].u.id = ranks[i].first;
        flat[i * 2 + 1] = GwpValue{};
        flat[i * 2 + 1].type = GWP_T_INT;         // in Lua - a normal number
        flat[i * 2 + 1].u.i = ranks[i].second;
    }

    // Outer array: the first element is the pair count so that Lua does not count them itself, then the chunks
    std::vector<GwpValue> outer(1);
    outer[0] = GwpValue{};
    outer[0].type = GWP_T_INT;
    outer[0].u.i = static_cast<int64_t>(ranks.size());
    for (size_t first = 0; first < ranks.size(); first += kPairsPerChunk)
    {
        const size_t pairs = std::min(kPairsPerChunk, ranks.size() - first);
        GwpValue chunk{};
        chunk.type = GWP_T_ARRAY;
        chunk.u.a.items = flat.data() + first * 2; // a chunk is a window into the shared buffer, no copy
        chunk.u.a.count = static_cast<uint32_t>(pairs * 2);
        outer.push_back(chunk);
    }

    GwpValue arg{};
    arg.type = GWP_T_ARRAY;
    arg.u.a.items = outer.data();
    arg.u.a.count = static_cast<uint32_t>(outer.size());
    // The engine reads the values only during the call: the local buffers flat and outer are fine here.
    // INVALID_ARGUMENT - the value failed the check (the reason is in the log), the event was not sent
    api->event_emit(self, event, 1, &arg, nullptr);
}
```

```lua
-- A Lua subscriber assembles the chunks back. Element 1 is the pair count, then the chunks {obj, rank, obj, rank, ...}
RegisterScriptCallback("my_addon_on_ranks", function(ranks)
	local result = {}
	for k = 2, #ranks do
		local chunk = ranks[k]
		for i = 1, #chunk, 2 do
			-- a server object that no longer exists arrives as nil - skip such a pair
			if chunk[i] then
				result[chunk[i].id] = chunk[i + 1]
			end
		end
	end
	-- ranks[1] is how many pairs the plugin sent; #result can be smaller by the objects that went away
end)
```

In the other direction it is the same: pass a big Lua table to a plugin in chunks of 4096 elements (several `plugins.call` calls or an array of chunks), otherwise the plugin gets a `GWP_T_LUA_REF`.

## Event result

Some events have a mutable result: a subscriber can, for example, cancel a hit on the actor. The plugin sees it as `event->result`; for events without a result it is `NULL`. Subscriptions in batch mode do not see the result and cannot change it: the `result` of batch records is always `NULL` (see "[Subscription with options](#subscription-with-options-throttling-and-batches-event_subscribe_ex)").

**Result lifetime.** The engine does not copy the result: it is the value of whoever sent the event, and all handlers read and change it in place until `event_emit` returns. A handler sees it until its own return. A string, bytes or an array that a handler puts into `result` must outlive its return — until the sender reads the result (for example, a literal or a plugin member buffer, but not a local `std::string` of the handler). After `event_emit`, the sender immediately copies what it needs from the result.

**Events with a flag table.** Lua subscribers get the result as a flag table in one of their arguments. The engine knows these events and links the table field with `GwpEvent::result`:

| Event | Who sends | Flag table (Lua argument) | Field | Initial value | What a change means |
|---|---|---|---|---|---|
| `actor_on_before_hit` | Lua | 3rd | `ret_value` | `true` | `false` — the hit on the actor is not applied |
| `actor_on_before_death` | engine | 2nd | `ret_value` | `true` | `false` — the script does not kill the actor |
| `level_input_on_key_press` | engine | 3rd | `ret` | `false` | `true` — the key is handled: `level_input` and the engine do not process it further |
| `level_input_on_mouse_wheel` | engine | 3rd | `ret` | `false` | `true` — the wheel is handled, the actor does not get it |
| `on_before_item_use` | engine | 3rd | `ret_value` | `true` | `false` — the rest of the item use processing is cancelled |
| `trade_on_item_price` | engine | 5th | `ret_value` | the engine price (`INT`) | a number — the new item price in trade with the actor (clamped to 1..1000000, the fractional part is dropped); not a number — the price does not change |
| `actor_on_before_trade_deal` | engine | 6th | `ret_value` | `true` | `false` — the deal is cancelled |
| `actor_on_before_item_take` | engine | 2nd | `ret_value` | `true` | `false` — the item stays on the ground |
| `actor_on_before_item_drop` | engine | 2nd | `ret_value` | `true` | `false` — the item stays in the inventory |
| `actor_on_before_item_to_ruck` | engine | 3rd | `ret_value` | `true` | `false` — the item stays where it was |
| `news_on_before_show` | engine | 6th | `ret_value` | `true` | `false` — the news is not shown |
| `surge_on_before_start` | Lua (`surge_manager`) | 3rd | `ret_value` | `true` | `false` — the surge or psi-storm is skipped |
| `actor_menu_partner_equipment_before_move` | Lua (`actor_menu_inventory`) | 6th | `ret_value` | `true` | `false` — the item stays in place |

For more on each one, see the "[Event list](../events_list/)". Built-in engine events also have a result: `npc_on_before_hit` / `monster_on_before_hit` (described below), `actor_on_before_hit_ex`, `relation_on_before_action`, `game_on_before_save`. Most other built-in events (`alife_on_*`, `level_on_*`, and so on) have no result.

How it works when Lua sends the event (`actor_on_before_hit`, `surge_on_before_start`, `actor_menu_partner_equipment_before_move`):

1. The Lua subscribers run first. Then, before calling the plugin handlers, the engine reads the field from the table: boolean → `GWP_T_BOOL`, number → `GWP_T_NUMBER`, otherwise `GWP_T_NIL`.
2. The plugin handlers read and change `*event->result`. The value is shared: the next handler sees the changes of the previous one.
3. If the plugin handlers **changed** the result, a boolean is written to the table field: for `GWP_T_BOOL` — the value itself, for `GWP_T_NUMBER` / `GWP_T_INT` — "not zero", for the other types — `false`. If the result was not changed, the table is not touched.
4. The Lua code that sent the event reads the table field as usual.

The flag table itself is **not passed** to the plugin as an argument if it is the last argument (this is so for all events in the table above): the plugin gets only the arguments before it (`argc` is one less than what Lua passed), and the value comes through `event->result`. The table is not part of the event schema either. If Lua passed more arguments after the table, the table stays among the arguments as a `GWP_T_LUA_REF`. If Lua passed something else in place of the table, `result` is `NULL`, and this argument reaches the plugin as is.

**The engine or a plugin sends the event.** If the source passed a `result` pointer to `emit`, plugin handlers get it as `event->result`, and Lua handlers get an extra **last** argument, a flag table with the current value. The table field is named as in the table above: `ret` for `level_input_on_key_press` and `level_input_on_mouse_wheel`, and `ret_value` for all other events. After the Lua handlers, the field is read back: a boolean or a number is written to the result, `nil` makes the result `GWP_T_NIL`, and values of other types are ignored.

For `npc_on_before_hit` / `monster_on_before_hit` the result is a `NUMBER`, the hit force: write another number to change the force, or `false` to cancel the whole hit. A Lua handler gets the table `{ret_value = <force>}` as the last argument. For details, see "[Character: npc_on_before_hit and monster_on_before_hit](../character/#npc_on_before_hit-and-monster_on_before_hit)".

A plugin example: a 10% markup on everything the actor buys (`trade_on_item_price`):

```cpp
// A C API handler (GwpEventHandler); the subscription is in on_load:
// api->event_subscribe(self, "trade_on_item_price", &OnItemPrice, nullptr).
// Arguments: 0 - the item, 1 - the other side of the deal, 2 - BOOL "the actor buys", 3 - the engine price.
static void GWP_CALL OnItemPrice(void* /*user*/, const GwpEvent* event)
{
    if (event->argc < 4 || !event->result || event->argv[2].type != GWP_T_BOOL || !event->argv[2].u.b)
        return; // the actor sells - do not touch the price
    // result already holds the price (of the engine or of the previous subscriber): multiply it so that the markups add up
    double price = event->result->type == GWP_T_INT ? (double)event->result->u.i : event->result->u.n;
    event->result->type = GWP_T_NUMBER;
    event->result->u.n = price * 1.1; // the engine clamps to 1..1000000 and rounds down
}
```

Example: a plugin cancels a hit on the actor if the actor is in their "safe zone".

```cpp
// Lua sends actor_on_before_hit(hit, bone_id, flags). The plugin gets two arguments:
// hit is Lua userdata (arrives as GWP_T_LUA_REF), bone_id is a number. The plugin does not get the flags table {ret_value = true}
// as an argument: its ret_value field is linked to event->result.
void GWP_CALL on_before_hit(void* user, const GwpEvent* raw)
{
    auto* state = static_cast<PluginState*>(user);
    const gwp::EventView event(raw);

    // This event always has a result when Lua passed the flag table. The check is just in case:
    // set_result without a result does nothing, but it is better not to do extra work.
    if (!event.has_result())
        return;

    // result_bool(true): the current value of the result; if it is not a bool - true is returned (the hit goes through).
    // Another subscriber (Lua or a plugin) may have already cancelled the hit - then we do nothing.
    if (!event.result_bool(true))
        return;

    // The plugin's own logic: is the actor in the safe zone? (in_safe_zone is a function of the plugin itself)
    if (in_safe_zone(state))
        event.set_result(false); // false -> after dispatch, false goes into flags.ret_value and the hit is not applied
}
```

Example: a plugin halves hits on stalkers and cancels very weak ones (`npc_on_before_hit`, the result is a `NUMBER`, the hit force).

```cpp
subscribe("npc_on_before_hit", [](const gwp::EventView& e) {
    // The result is shared by all subscribers: read the current force, not argument 1 -
    // another handler may have already changed it or cancelled the hit (then it holds false, not a number).
    if (e.result().type() == GWP_T_BOOL)
        return; // the hit is already cancelled (false) or returned to the original force (true): do not interfere
    const double power = e.result_number(e.number(1));
    if (power < 0.05)
        e.set_result(false);              // false - the engine cancels the whole hit
    else
        e.set_result_number(power * 0.5); // a number - the new hit force
    // e.set_result(power * 0.5) will not compile: numbers in set_result are forbidden (it would become true)
});
```

## Custom events: declaring and sending

```c
GwpResult event_declare(const GwpPlugin* self, const char* name, uint32_t flags);
GwpResult event_emit(const GwpPlugin* self, GwpEventId id, uint32_t argc, const GwpValue* argv, GwpValue* result);
```

`event_declare` declares an event that belongs to the plugin. The declaration lets the bus know that the event exists: subscribing from Lua and sending an **undeclared** event work, but the engine writes a warning to the log once:

```
~ [events] Lua: subscription of undeclared event 'my_addon_on_something' (declare it: axr_main intercepts, event_bus.declare, event_declare)
```

Script events are declared in the `intercepts` table in `axr_main.script`, and built-in engine events are declared by the engine itself.

To declare an event with an argument schema right away, use `event_declare_ex`, see "[Argument schema](#argument-schema)".

`flags` are the event flags, currently one: `GWP_EVENT_HAS_RESULT` (the event has a result). For now the flag is informational only: it is saved in the event registry but does not affect dispatch. An event has a result only if the sender passed a `result` pointer to `event_emit`.

| `event_declare` returns | When |
|---|---|
| `GWP_OK` | the event is declared (a repeated declaration is also `GWP_OK`, the flags are added) |
| `GWP_ERROR_INVALID_ARGUMENT` | an empty or too long name; a bit in `flags` other than `GWP_EVENT_HAS_RESULT` (a flag of a newer API version: the engine does not know it and refuses instead of silently ignoring it) |
| `GWP_ERROR_NOT_MAIN_THREAD` | the call is not from the main thread |

`event_emit` sends the event to all subscribers, Lua and plugins, synchronously. `result` can be `NULL`. Plugin handlers get such a send with `GwpEvent::flags == 0`.

| `event_emit` returns | When |
|---|---|
| `GWP_OK` | the event was dispatched (or it has no subscribers) |
| `GWP_ERROR_INVALID_ARGUMENT` | the id is 0; `argc > 0` and `argv == NULL`; an argument or the result failed the check (`reserved != 0`, an unknown type, a string or array without data, a string longer than 1 MiB, a too long or too deep array, more than 65,536 values or 16 MiB of strings in one value — see "[GwpValue values](#gwpvalue-values)"). The event is not dispatched, the reason is written to the log |
| `GWP_ERROR_NOT_FOUND` | an id that `event_id` did not issue in this launch |
| `GWP_ERROR_INVALID_STATE` | nested sends deeper than 32 levels: the dispatch is skipped (see "[Call order](#call-order-nested-events-subscribing-during-dispatch)") |
| `GWP_ERROR_NOT_MAIN_THREAD` | the call is not from the main thread; the event is not dispatched |

Compare the result with `GWP_OK`, not with a specific error code: new codes may appear in future versions.

Before building expensive arguments, you can ask whether anyone listens to the event:

```c
int event_has_subscribers(GwpEventId id); // 1 - there is a Lua or native subscriber (including in batch mode), 0 - none
```

Subscriber filters (`GWP_SUBSCRIBE_OBJECT`, `throttle_ms`) are not taken into account here: `1` means "someone is subscribed", and the send itself may still skip them (an event of another object, the throttle interval has not passed yet).

```cpp
// Build the arguments only if someone needs the event: iterating over the level objects is expensive work.
// GWP_API_HAS: the function was added to the end of the table, an old engine does not have it - then just always send.
if (!GWP_API_HAS(api, event_has_subscribers) || api->event_has_subscribers(g_zone_enter))
{
    // ... build the arguments and call event_emit ...
}
```

The answer is valid only at the moment of the call: a handler of another event may subscribe later. For an unknown or zero id and outside the main thread, it returns 0.

The engine does not copy strings in `argv`: they must live until `event_emit` returns (a local buffer or a `std::string` for the duration of the call is fine).

Start the names of your events with the addon id so they do not collide with others: `my_addon_on_zone_enter`.

Example: a plugin declares the event "the actor entered a zone" and sends it.

```cpp
namespace
{
GwpEventId g_zone_enter = GWP_INVALID_EVENT_ID; // id of our event; we get it once at load
}

GWP_PLUGIN_INIT
{
    // ... version check and filling out ...

    // Declare the event: now subscribing to it from Lua does not give a warning in the log.
    // flags = 0: the event has no result.
    if (api->event_declare(self, "my_addon_on_zone_enter", 0) != GWP_OK)
        return GWP_ERROR;

    // Name -> id once. The id does not change until the game exits, we will send by it.
    g_zone_enter = api->event_id("my_addon_on_zone_enter");
    return GWP_OK;
}

// Somewhere in the plugin logic (on the main thread, for example in a level_on_frame handler):
void notify_zone_enter(const GwpEngineApi* api, const GwpPlugin* self, GwpObjectId actor, const char* zone_name)
{
    // Build the arguments with the gwp::Value helper. The engine does not copy the string:
    // zone_name must live until event_emit returns - here it does.
    const GwpValue args[] = {
        gwp::Value::object(actor),      // Lua gets the actor's game_object
        gwp::Value::string(zone_name),  // Lua gets a string
    };
    // Dispatch is synchronous: when event_emit returns, all subscribers have already run.
    // result = nullptr: the event has no result.
    api->event_emit(self, g_zone_enter, 2, args, nullptr);
}
```

Subscribing to this event from Lua is no different from subscribing to a script event:

```lua
-- Handler function: the arguments arrive in the same order in which the plugin put them into argv.
local function on_zone_enter(actor, zone_name)
  -- actor is a game_object (or nil if the object is no longer online), zone_name is a string
  utils.debug("actor entered zone %s", zone_name)
end

function on_game_start()
  -- RegisterScriptCallback is a wrapper over event_bus.subscribe, the same bus
  RegisterScriptCallback("my_addon_on_zone_enter", on_zone_enter)
end
```

Example: a custom event with a result that other subscribers can "forbid".

```cpp
// At load: declare the event with a result.
api->event_declare(self, "my_addon_on_before_teleport", GWP_EVENT_HAS_RESULT);
g_before_teleport = api->event_id("my_addon_on_before_teleport");

// Before a teleport:
bool can_teleport(const GwpEngineApi* api, const GwpPlugin* self, GwpObjectId who)
{
    const GwpValue args[] = { gwp::Value::object(who) };   // who is being teleported
    GwpValue result = gwp::Value::boolean(true);           // the teleport is allowed by default
    // Plugins will see &result as event->result; Lua handlers - as the last argument {ret_value = true}.
    api->event_emit(self, g_before_teleport, 1, args, &result);
    // After dispatch, result holds the final value: false if someone forbade it.
    return !(result.type == GWP_T_BOOL && result.u.b == 0);
}
```

```lua
-- A Lua subscriber of an event with a result: the flag table arrives as the last argument.
local function on_before_teleport(who, flags)
  -- who is a game_object (or nil if the object is not online); db.actor is the actor's game_object
  if who and db.actor and who:id() == db.actor:id() then
    flags.ret_value = false -- forbid the actor's teleport; the plugin will read false from result
  end
end
RegisterScriptCallback("my_addon_on_before_teleport", on_before_teleport)
```

## Argument schema

A schema is a string that describes the event arguments: one code per argument, in argument order. For example, `oNvo?I` for `actor_on_hit_callback`: an object, a number, a vector, an object or `nil`, an integer. The schemas of all known events are in the "Schema" column on the page "[Event list](../events_list/)".

| Code | Which `GwpValue` fits |
|---|---|
| `b` | `GWP_T_BOOL` |
| `I` | an integer: `GWP_T_INT` or `GWP_T_NUMBER` without a fractional part (numbers from Lua are always `GWP_T_NUMBER`) |
| `N` | a number: `GWP_T_NUMBER` or `GWP_T_INT` |
| `s` | `GWP_T_STRING` |
| `v` | `GWP_T_VEC3` |
| `o` | `GWP_T_OBJECT` |
| `O` | `GWP_T_SERVER_OBJECT` |
| `t` | a Lua table or userdata: `GWP_T_LUA_REF` or `GWP_T_ARRAY` (a table with keys `1..n` arrives as an array) |
| `*` | any type, including `GWP_T_NIL` and a missing argument |
| `?` after a code | the argument can be `GWP_T_NIL` or missing |

An empty string `""` means the event has no arguments. No schema (`NULL` in C, `nil` in Lua) means the schema is not set and there is no check.

What to know:

- **The schema describes what the plugin receives**, that is, the arguments as `GwpValue`. The flag table of an event with a result is not part of the schema: it is not passed to the plugin as an argument (see "[Event result](#event-result)"). If the event has a [Lua adapter](#lua-argument-adapter), Lua subscribers may get different arguments — the schema describes the original ones.
- **Who sets the schema.** The engine sets the schemas of built-in events. The schemas of script events are values in the `intercepts` table in `axr_main.script` (`npc_on_use = "oo?"`), and the script declares them through `event_bus.declare(name, schema)`. A plugin declares its own event with a schema through `event_declare_ex`.
- **The first schema stays.** If an event is declared a second time with a different schema, the new schema is ignored, and the log gets `~ [events] <who>: schema '<new>' of '<name>' ignored, the event already has '<old>'` once. Declaring the same schema again is not an error. A malformed schema string is not accepted: from Lua with the message `! [events] Lua: invalid schema ...`, from a plugin `event_declare_ex` returns `GWP_ERROR_INVALID_ARGUMENT`.
- **Checking.** The console command `gw_event_schema_check` turns on checking every send of an event against the schema: `auto` (the default) — on only if the game is started with the `-addon_debug` key; `1` / `on` — always on; `0` — off. The value is not saved between launches. Sends from Lua, from the engine and from plugins are checked: the number of arguments (extra arguments are an error, missing ones are allowed only at places with `?` and `*`) and the type of each. On a mismatch, the engine writes **one** warning per event to the log with the actual arguments (`sent from Lua` — a send from Lua, `sent from engine` — from the engine, `sent from plugin:<id>` — from a plugin):

```
~ [events] 'npc_on_death_callback' sent from Lua: arguments (server object 1234, nil) do not match the schema 'oo?'
```

- **The check forbids nothing.** An event with mismatched arguments is dispatched as is. So the handler still checks the types (`gwp::EventView` does this itself). The warning about mismatched arguments is written once per event until the game restarts. The message about a schema conflict is counted separately (also once per event) and does not turn this warning off.

### Schema in a plugin: event_declare_ex and event_schema

```c
GwpResult   event_declare_ex(const GwpPlugin* self, const char* name, const char* schema, uint32_t flags);
const char* event_schema(GwpEventId id);
```

`event_declare_ex` is `event_declare` with a schema: it declares the event, adds the flags (`GWP_EVENT_HAS_RESULT`) and sets the schema. `schema == NULL` means declare without a schema (like `event_declare`).

| `event_declare_ex` returns | When |
|---|---|
| `GWP_OK` | the event is declared; the schema is set or already existed (a different schema is ignored with a warning in the log) |
| `GWP_ERROR_INVALID_ARGUMENT` | an empty or too long name, a malformed schema string; the event is not declared in this case |
| `GWP_ERROR_NOT_MAIN_THREAD` | the call is not from the main thread |

`event_schema` returns the event schema by id: `""` means the event has no arguments, `NULL` means there is no schema (also for an unknown id and for a call not from the main thread). The string lives while the game is running.

Both functions are added at the end of the `GwpEngineApi` table, after `event_subscribe_ex`. Check that they exist with `GWP_API_HAS(api, event_declare_ex)` and `GWP_API_HAS(api, event_schema)` (see "[Versions and compatibility](../versioning/)"). `gwp::Plugin` has no methods of its own for schemas — call the functions through `api()`.

Example: a plugin declares its own event with a schema and, before parsing the arguments of a foreign event, checks that its schema is the one the code expects.

```cpp
#include <gwp/gwp.hpp>

#include <cstring> // std::strcmp

GWP_PLUGIN_INIT
{
    // ... version check and filling out, subscribing on_script_start to engine_on_script_start ...

    // Our own event my_addon_on_zone_enter(actor, zone_name): an object and a string.
    // On an engine without event_declare_ex (an old version) declare without a schema - the event works the same,
    // the engine just cannot check the arguments.
    if (GWP_API_HAS(api, event_declare_ex))
    {
        // "os": argument 0 - a game_object (GWP_T_OBJECT), argument 1 - a string (GWP_T_STRING).
        // A malformed schema string (for example, "ox") returns GWP_ERROR_INVALID_ARGUMENT.
        if (api->event_declare_ex(self, "my_addon_on_zone_enter", "os", 0) != GWP_OK)
            return GWP_ERROR;
    }
    else if (api->event_declare(self, "my_addon_on_zone_enter", 0) != GWP_OK)
    {
        return GWP_ERROR;
    }

    // A foreign event: the argument parsing in our handler is written for the schema "oNvo?I"
    // (npc_on_hit_callback). If the schema changes, it is better to learn about it from the log than to read the wrong arguments.
    // Script schemas are declared by axr_main.script, that is, after Lua loads, not during
    // gwp_plugin_init - so we check later, for example in the engine_on_script_start handler.
    return GWP_OK;
}

// Handler of engine_on_script_start: axr_main.script is already loaded, the schemas of script events are declared.
void GWP_CALL on_script_start(void* user, const GwpEvent* /*event*/)
{
    auto* state = static_cast<PluginState*>(user);
    if (!GWP_API_HAS(state->api, event_schema))
        return; // an old engine: there are no schemas, nothing to check

    // event_id registers the name if it does not exist yet; the schema is NULL if the event is declared without one.
    const char* schema = state->api->event_schema(state->api->event_id("npc_on_hit_callback"));
    if (!schema || std::strcmp(schema, "oNvo?I") != 0)
        state->log.warn("npc_on_hit_callback: schema is '{}', the handler expects 'oNvo?I'", schema ? schema : "(none)");
}
```

### Schema in Lua: event_bus.declare and event_bus.schema

```lua
-- Declaring an event with a schema: the second argument is optional.
-- "Os" - a server object and a string. A malformed schema string writes to the log
-- "! [events] Lua: invalid schema ...", the event is still declared, but without a schema.
event_bus.declare("my_addon_on_squad_arrived", "Os")

-- Event schema: a string ("" - no arguments) or nil if the schema is not set.
local schema = event_bus.schema("npc_on_use") -- "oo?" (from intercepts in axr_main.script)
if schema ~= "oo?" then
  utils.debug("npc_on_use schema changed: %s", tostring(schema))
end
```

## Event source: Lua or the engine

Object events (`actor_on_*`, `npc_on_*`, `monster_on_*`, `physic_object_on_*`, `heli_on_hit_callback`, `on_key_*`, `level_input_on_*`, `on_before_item_use`, the actor lifecycle) are sent by the engine itself from C++, in the same place where it calls the binder's Lua callback. The event name does not change for subscribers.

Events are divided into **groups**:

| Group | Events |
|---|---|
| `actor` | actor callbacks: `actor_on_hit_callback`, `actor_on_before_death`, `actor_on_item_*`, `actor_item_to_*`, `actor_on_trade`, `actor_on_trade_deal`, `actor_on_money_change`, `actor_on_info_callback`, `on_key_press` / `_release` / `_hold`, `actor_on_weapon_*`, `actor_on_hud_animation_end`, `actor_on_torch_*`, `actor_on_*_vehicle` |
| `input` | `level_input_on_key_press`, `level_input_on_mouse_wheel`, `on_before_item_use` |
| `monster` | `monster_on_hit_callback`, `monster_on_death_callback`, `monster_on_actor_use_callback`, `monster_on_net_spawn` |
| `physic` | `physic_object_on_hit_callback`, `physic_object_on_use_callback`, `heli_on_hit_callback` |
| `npc` | `npc_on_hit_callback`, `npc_on_death_callback`, `npc_on_use`, `npc_on_item_take` / `_drop`, `npc_on_net_spawn`, `npc_on_net_destroy`, `npc_on_hear_callback` (`npc_on_update` is not in the group, see below) |
| `lifecycle` | `actor_on_init`, `actor_on_reinit`, `on_game_load`, `actor_on_net_destroy`, `actor_on_first_update`, `actor_on_update`, `actor_on_update_fast` / `_slow`, `actor_on_frame`, `on_level_changing` |

The exact list with the group of each event is the "Source" column on the page "[Event list](../events_list/)": "engine (group X)".

All six groups are implemented in this build: the event arrives right after the Lua binder has handled the callback. GW scripts no longer send these events through `SendScriptCallback`. What a subscriber needs to know:

- For the actor lifecycle events (`actor_on_init`, `actor_on_reinit`, `on_game_load`, `actor_on_net_destroy`, `actor_on_first_update`, `actor_on_update*`), the first argument is the actor binder. The plugin gets a `GWP_T_LUA_REF`, Lua subscribers get `db.actor_binder` through the [Lua adapter](#lua-argument-adapter). `actor_on_net_destroy` arrives before the Lua binder; `on_level_changing` arrives once per transition.
- `npc_on_death_callback` arrives for every death of an online NPC, including from an anomaly, a helicopter, and without a killer (`nil`). The offline death of a faction leader is a separate event, `npc_on_death_offline`.
- `npc_on_hit_callback` and `monster_on_hit_callback` do not arrive on death: death is `*_on_death_callback`. `monster_on_death_callback` also arrives without a killer (`nil`), but not for poltergeists.
- `monster_on_actor_use_callback` is for any dead mutant; `physic_object_on_*` is for physical objects, crates and lamps; `heli_on_hit_callback` arrives with all arguments (impulse and hit type).
- `npc_on_net_destroy` arrives before the Lua binder. `npc_on_hear_callback` gives the plugin the sound type as a number (the `snd_type` mask), and gives Lua subscribers a string through the adapter.
- `on_before_item_use` arrives before the item is used, and `false` in the result cancels it. `actor_on_before_death` is sent by the engine, which also finishes the death by itself.
- Numbers from the engine arrive as `GWP_T_INT`, not `GWP_T_NUMBER` (the `I` schema accepts both).
- `npc_on_update` is not in any group: the engine sends it in the binder callback phase, and Lua skips its own send (Lua sends the fallback path by itself). `gw_event_engine_sources` does not affect it, and a send from Lua is not dropped. The plugin gets a `GWP_T_LUA_REF` as the second argument, Lua subscribers get `db.storage[id]` through the adapter.

**What happens to a send from Lua.** A group is **active** if it is implemented in this build and turned on by the console command `gw_event_engine_sources`. An event of an active group is sent by the engine. If Lua sends the same event (`SendScriptCallback`, `event_bus.emit`) — for example, a third-party addon or an old mod — there would be a double dispatch, so such a send is **dropped**: subscribers do not get it. Without the `-addon_debug` key it is silent; with the key, the log gets this line once per event:

```
~ [events] Lua emit of engine-sourced event '<имя>' dropped (the engine sends it; console gw_event_engine_sources disables engine groups)
```

and the Lua stack is printed right after it — it shows which script sent the event. A send from a plugin (`event_emit`) is not dropped.

**The `gw_event_engine_sources` command** is a diagnostic tool, the value is not saved between launches:

| Value | What it does |
|---|---|
| `all` (default) | all implemented groups are active |
| `none` | no group is active: the engine does not send the events of these groups, and GW scripts no longer send them, so subscribers do not get them; a send from a third-party Lua script goes through again |
| a comma-separated list of groups, for example `actor,npc` | only the listed ones are active (of the implemented ones) |

Without an argument, the command shows the current value and the list of implemented groups, for example `all (implemented: all)`. An unknown group name is the error `! [events] gw_event_engine_sources: unknown group '<имя>' ...`, and the value does not change.

Turning a group off is a way to check what breaks without the event, not a working mode and not a rollback to Lua. One exception is made for the sake of the game: with the `actor` group off, the actor dies as usual if nobody took the `actor_before_death` callback slot (the GW binder no longer sets it). If the slot is taken by a third-party script, that script decides on the death.

## Lua argument adapter

Some events that the engine sends have arguments that exist only in Lua: for example, the actor binder object (`actor_binder`) for `actor_on_*` or the table `db.storage[id]`. The engine does not know such values and sends a stub instead. So that Lua subscribers get the same as before, `axr_main.script` registers an **adapter** with an internal bus function (it is in the `_gw_internal` table, it is not an API for addons, see "[Internal Lua names](../versioning/#internal-lua-names)"):

```lua
_gw_internal.event_bus_set_lua_adapter(name, fn) -- fn = nil removes the adapter
```

How it works:

- The adapter is called only when the **engine** sent the event and the event has Lua subscribers. A send from Lua and from a plugin (`event_emit`) does not call the adapter: Lua subscribers get the arguments as is. Without Lua subscribers, the engine calls neither the adapter nor Lua at all.
- The adapter is called **once per send**, before the Lua subscribers. It gets the original arguments (converted to Lua values the same way as for subscribers) and returns the arguments for Lua subscribers: as many as it returns, that many the subscribers get. The flag table of an event with a result is added after them, as usual.
- Plugins get the original arguments: the adapter does not affect them. The schema and its check relate to the original arguments.
- If the adapter failed with an error, Lua subscribers get the original arguments, and the log gets `! [events] Lua adapter of '<имя>' failed: <ошибка>` once (after the adapter is registered again, the message can appear again).
- Adapters are removed together with the Lua subscriptions when Lua restarts; the script registers them again on load.

Example:

```lua
-- The engine sends actor_on_first_update(binder, delta) itself and passes a stub
-- instead of binder (nil in Lua). The adapter substitutes the real actor binder so that old
-- subscribers with the signature function(binder, delta) work unchanged.
_gw_internal.event_bus_set_lua_adapter("actor_on_first_update", function(_, delta)
  -- drop the engine's first argument, return what Lua subscribers expect
  return db.actor_binder, delta
end)
```

In this build, `axr_main.script` registers adapters for the events that the engine sends: `npc_on_hear_callback` (sound type: a number from the engine — a name for Lua subscribers), `npc_on_update` (`db.storage[id]` as the second argument), `actor_on_init` / `actor_on_reinit` / `on_game_load` / `actor_on_net_destroy` (`db.actor_binder` as the first argument) and `actor_on_first_update` / `actor_on_update` / `actor_on_update_fast` / `_slow` (`db.actor_binder` and the delta).

The engine collects sounds for `npc_on_hear_callback` only while the event has subscribers (Lua or plugins) or the NPC has a Lua sound callback set. With the `gw_npc` plugin loaded, it arms the sounds, and `xr_danger.script` removes its own Lua subscription to this event.

## Call order, nested events, subscribing during dispatch

**Subscriber call order.** On any send — from Lua, the engine or a plugin — Lua subscribers are called first, then plugins; this order is kept. Within each kind, the subscription priority sets the order: `GwpSubscribeOptions::priority` for plugins (see "[Subscriber priority](#subscriber-priority-priority)"), `{priority = N}` for Lua — higher is earlier, equal ones in subscription order. Subscriptions with the same priority (by default everyone has `0`) from different plugins go in subscription order, and that depends on the plugin load order — do not build logic on it; if the order matters, set the priority explicitly.

**Nested events are allowed.** A handler can send another event or the same one. Scripts do this all the time: for example, `squad_on_switched_to_online` is sent from inside a `squad_on_update` handler. The total nesting depth of all events is limited to **32** levels — protection from infinite recursion. A deeper dispatch is skipped with a message in the log:

```
! [events] event 'my_addon_on_something': nested emits deeper than 32, dispatch skipped
```

**Subscribing and unsubscribing during dispatch** are safe:

- a subscription made during the dispatch of an event takes effect from the **next** dispatch of this event (it takes its place by priority after the current dispatch ends);
- a removed subscription is no longer called, including in the current dispatch if its turn has not come yet.

Example: a one-shot handler that unsubscribes itself.

```cpp
struct OneShot
{
    const GwpEngineApi* api = nullptr;
    const GwpPlugin* self = nullptr;
    GwpSubscriptionId sub = GWP_INVALID_SUBSCRIPTION_ID; // id of its own subscription, to remove it from the handler
};
OneShot g_first_update;

// actor_on_first_update: only the first trigger after load is needed.
void GWP_CALL on_first_update(void* user, const GwpEvent* /*event*/)
{
    auto* s = static_cast<OneShot*>(user);
    // ... one-time work ...
    // Unsubscribing from your own handler is safe: the bus does not break the current dispatch.
    s->api->event_unsubscribe(s->self, s->sub);
    s->sub = GWP_INVALID_SUBSCRIPTION_ID; // mark that there is no subscription anymore
}

// The subscription (for example, in an alife_on_load handler):
g_first_update.sub = api->event_subscribe(self, "actor_on_first_update", &on_first_update, &g_first_update);
```

## Threads

The bus works **only on the main thread**:

- all handlers are called on the main thread;
- the functions of the `events` group are called only from the main thread. A call from another thread does nothing: the functions return 0 or `GWP_ERROR_NOT_MAIN_THREAD`, and the log gets `! [plugin:<id>] event_emit called outside the main thread, ignored` (with the name of the called function; for `event_id`, `[events]` stands in place of `[plugin:<id>]`; `event_schema` returns `NULL`, and `event_has_subscribers` returns `0` without a message).
- the engine also sends events only from the game logic thread: a send from another thread is skipped, and the log gets `! [events] event <id> emitted outside the game logic thread, ignored (reported once)` once per launch.

If you need to send the result of your own thread's work as an event, pass it to the main thread (for example, through your own queue that a `level_on_frame` handler drains) and call `event_emit` from there.

The `gwp::Value` methods can be called from any thread: they only fill a structure and do not call the engine.

## Handler crash

The engine calls plugin handlers under protection:

- a **C++ exception** thrown from a handler is always caught, on all platforms;
- a **hardware exception** (access to a wrong address, division by zero, and so on) is caught only on Windows and only if it happened **inside the plugin's own library**. If engine code crashed under a plugin handler, the normal game crash handler fires. Breakpoints (`EXCEPTION_BREAKPOINT`) are not caught, so the debugger works as usual.

If an exception is caught, the game does not close, and the plugin is stopped **as a whole**, as when any of its functions crashes:

- all subscriptions of the plugin to all events are removed, as well as its binders, engine callbacks, ALife offline update hooks (squads and smart terrains get the Lua update again), evaluators, planners and exports;
- in the common host line, `<what>` is `a handler of event '<имя>'` (for a batch handler — `a batch handler of event '<имя>'`), and in the `[events]` and `[plugins]` lines about the exception itself it is the event name;
- at the start of the next frame the library is unloaded (with an `on_unload` call), and on the next save load or new game it is loaded again (no more than 2 times per game launch) and gets `alife_on_start`.

The log lines, the restart and the `plugin_reload` command are in "[Plugin crash and restart](../../loading/#plugin-crash-and-restart)".

The plugin state after a crash can be corrupted, so you cannot count on this protection: it is insurance against a game crash, not a way to handle errors. On Linux and macOS hardware exceptions are not caught — such a crash takes the game down. Catch C++ exceptions inside the handler yourself: this way the plugin decides what to do and keeps working.

For plugins on `gwp::Plugin`, a C++ exception from a handler does not reach the engine: the class trampoline catches it, writes `! [plugin:<id>] handler of <событие> failed: <текст>` and leaves the subscriptions in place. The class does not catch hardware exceptions — the engine treats them as described above. See "[Exceptions in handlers](../plugin/#exceptions-in-handlers)".

An error in a Lua handler is written to the log as `! Script callback [<name>] failed: <error text>` and does not stop the other subscribers.

## When subscriptions are removed

The engine removes the plugin's subscriptions:

- after `on_unload` when you exit the game — you do not need to unsubscribe manually in `on_unload`;
- if `gwp_plugin_init` returned something other than `GWP_OK` or the `GwpPluginDesc` header failed the check — the subscriptions made inside `gwp_plugin_init` are removed before the library is unloaded;
- after any plugin function crashed (see "[Handler crash](#handler-crash)");
- a subscription with `GWP_SUBSCRIBE_OBJECT` — when its object goes offline (see "[Subscribing to events of one object](#subscribing-to-events-of-one-object-gwp_subscribe_object)").

Undelivered records of a batch-mode subscription are dropped when it is removed.

A Lua subscription with `object` is removed by the engine when the object goes offline, and a subscription with `once = true` — before its first call (see "[Lua API](#lua-api-the-event_bus-table)").

Plugin subscriptions **survive a Lua restart**: the engine restarts Lua on a new game, a save load and a transition to another level (if the game is started without the `-keep_lua` key), but plugin subscriptions stay. Lua subscriptions are removed together with the old Lua state when Lua restarts, and scripts subscribe again.

### Reloading a plugin in the middle of a game: plugin_on_reloaded

The console commands `plugin_reload` and `addon_reload` unload a plugin and load it again (see "[Plugin crash and restart](../../loading/#plugin-crash-and-restart)"). The new instance subscribes in `gwp_plugin_init` / `on_init`, but if a game is already running, it **will not get** the `alife_on_start` of this game: the event passed long ago. Online objects keep what the old instance gave them, and the log gets `~ ... plugin '<name>' reloaded inside a game: it got no alife_on_start of this game ...`.

So after a successful reload, at the start of a frame the engine sends the built-in event `plugin_on_reloaded(addon_id, how, level)` (the schema is in the "[Event list](../events_list/)"):

| Argument | Meaning |
|---|---|
| 0: `STRING` | the id of the addon whose plugin was reloaded |
| 1: `STRING` | `plugin_reload` or `addon_reload` — which command |
| 2: `STRING` or `NIL` | the level name if a game is running; `NIL` — the main menu |

All subscribers get the event (other plugins and Lua), so filter by the id of your addon. If the third argument is not `NIL`, the plugin sets up again by itself what it usually does in `alife_on_start` (walks the online objects, re-reads the state).

```cpp
#include <gwp/gwp.hpp>

class MyPlugin : public gwp::Plugin
{
    GwpResult on_init() override
    {
        // A subscription from on_init of the new instance is in time for the event: the engine sends it after the plugin loads.
        subscribe("plugin_on_reloaded", [this](const gwp::EventView& e) {
            if (e.string(0) != addon_id())
                return; // someone else's plugin was reloaded - it is not our business
            if (e.type(2) == GWP_T_NIL)
                return; // main menu: there is no game, alife_on_start will arrive as usual
            // A game is running, we will not get alife_on_start of this game: set up by ourselves.
            log().info("reloaded by {} on level {}, setting up again", e.string(1), e.string(2));
            setup_online_objects();
        });
        return GWP_OK;
    }

    void on_game_start(std::string_view) override { setup_online_objects(); } // the normal path: alife_on_start

    void setup_online_objects()
    {
        // ... what the plugin does on game start: find the needed online objects, set up subscriptions, timers ...
    }
};

GWP_DEFINE_PLUGIN(MyPlugin)
```

The event was added together with the API step that includes `task_async` (the engine gets the whole step or nothing): on an engine without it, the event does not arrive.

## C++ helpers: gwp::EventView and gwp::Value

All three classes — `gwp::EventView`, `gwp::ValueView` and `gwp::Value` — are in `gwp.hpp`, compile into the plugin and do not affect compatibility with the engine. The plugin base class with the `subscribe` / `subscribe_batch` methods is described on a separate page, "[The gwp::Plugin class](../plugin/)".

### gwp::EventView

Typed reading of arguments inside a handler. Each method returns a default value if the index is outside `argc` or the argument has a different type, so a handler never reads the wrong union field.

| Method | What it returns |
|---|---|
| `EventView(const GwpEvent*)` | wraps the event; valid only during the handler call |
| `EventView::args(argc, argv)` | a static method, any thread: builds a `GwpEvent` record around a plain array of arguments (for example, the arguments of a `GwpExportFn`) so you can read them through `EventView`. The record has `id` equal to `GWP_INVALID_EVENT_ID`, an empty name and no result; with `argv == nullptr` there are 0 arguments |
| `name()` | the event name (`std::string_view`) |
| `size()` | the number of arguments |
| `from_engine()` | `true` if the engine itself sent the event (the `GWP_EVENT_FLAG_ENGINE` bit in `flags`); `false` — Lua or a plugin |
| `value(i)` | the argument as a `gwp::ValueView` (see below); for `i >= size()` — a missing value. The other `EventView` getters are `ValueView` getters by index |
| `type(i)` | the argument type (`GwpValueType`); `GWP_T_NIL` if `i >= size()` |
| `number(i, fallback = 0.0)` | a number from `GWP_T_NUMBER` or `GWP_T_INT` |
| `integer(i, fallback = 0)` | an integer from `GWP_T_INT` or `GWP_T_NUMBER` without a fractional part (absolute value less than `9e15`) |
| `boolean(i, fallback = false)` | the `GWP_T_BOOL` value |
| `string(i)` | a `std::string_view` from `GWP_T_STRING`, empty for other types; lives until the handler returns |
| `bytes(i)` | a `std::span<const uint8_t>` from `GWP_T_BYTES`, empty for other types; lives until the handler returns |
| `array(i)` | a `std::span<const GwpValue>` of the `GWP_T_ARRAY` elements (a Lua table with keys 1..n), empty for other types; lives until the handler returns |
| `object(i)` | the id from `GWP_T_OBJECT`, otherwise `GWP_INVALID_OBJECT_ID` |
| `server_object(i)` | the id from `GWP_T_SERVER_OBJECT`, otherwise `GWP_INVALID_OBJECT_ID` |
| `vec3(i, out)` | `true` and three coordinates in `out` for `GWP_T_VEC3`; for other types `false`, `out` is not changed |
| `has_result()` | whether the event has a result |
| `result_bool(fallback = true)` | the current result if it is a `GWP_T_BOOL`, otherwise `fallback` |
| `set_result(bool)` | write a `GWP_T_BOOL` result; does nothing without a result |
| `result_number(fallback = 0.0)` | the current result if it is a `GWP_T_NUMBER` or `GWP_T_INT`, otherwise `fallback` (the hit force in `npc_on_before_hit` / `monster_on_before_hit`) |
| `result()` | the current result as a `gwp::ValueView`; without a result — empty |
| `set_result_number(double)` | write a `GWP_T_NUMBER` result; does nothing without a result. `set_result(0.5)` does not compile: numbers in `set_result` are forbidden, otherwise `0.5` would silently become `true` |
| `set_result_value(const GwpValue&)` | write any value; a string, bytes or an array must live until the end of dispatch (a literal, a plugin field): the engine reads the result after the handler returns |

```cpp
// npc_on_hear_callback(obj, who_id, sound_type, distance_sq, power, position) - an example of parsing
// arguments of different types through EventView.
void GWP_CALL on_hear(void* user, const GwpEvent* raw)
{
    const gwp::EventView event(raw);

    const GwpObjectId listener = event.object(0);   // game_object -> id; GWP_INVALID_OBJECT_ID if it is not an object
    const int64_t who = event.integer(1, -1);       // source id: the engine sends INT, integer() reads both INT and NUMBER
    const int64_t kind = event.integer(2);          // sound type: a GWP_SOUND_* bit mask; the name ("WPN_shoot") is given only to Lua subscribers
    const double power = event.number(4);           // sound power

    float pos[3];                                   // coordinates of the sound source
    if (!event.vec3(5, pos))                        // false - the argument is not a vector: do not touch pos
        return;

    // ... plugin logic ...
    (void)user; (void)listener; (void)who; (void)kind; (void)power;
}
```

The sound type in argument 2 of the `npc_on_hear_callback` event is an engine bit mask (`ESoundTypes`, the same `snd_type` as in Lua hearing callbacks). The mask has one source bit (`WEAPON`, `ITEM`, `MONSTER`, `ANOMALY`, `WORLD`) and bits that refine the sound; a composite type is their OR: a bullet hit is `GWP_SOUND_WEAPON | GWP_SOUND_BULLET_HIT`. Lua gets the sound name through `xr_hear.get_sound_type` — a chain of checks by priority (a mask with `SHOOTING` and `BULLET_HIT` gives `"WPN_shoot"`, not `"WPN_hit"`). A plugin that needs the same names has to repeat this order.

| Constant | Value | Constant | Value |
|---|---|---|---|
| `GWP_SOUND_WEAPON` | `0x80000000` | `GWP_SOUND_RECHARGING` | `0x00040000` |
| `GWP_SOUND_ITEM` | `0x40000000` | `GWP_SOUND_DYING` | `0x00020000` |
| `GWP_SOUND_MONSTER` | `0x20000000` | `GWP_SOUND_INJURING` | `0x00010000` |
| `GWP_SOUND_ANOMALY` | `0x10000000` | `GWP_SOUND_STEP` | `0x00008000` |
| `GWP_SOUND_WORLD` | `0x08000000` | `GWP_SOUND_TALKING` | `0x00004000` |
| `GWP_SOUND_PICKING_UP` | `0x04000000` | `GWP_SOUND_ATTACKING` | `0x00002000` |
| `GWP_SOUND_DROPPING` | `0x02000000` | `GWP_SOUND_EATING` | `0x00001000` |
| `GWP_SOUND_HIDING` | `0x01000000` | `GWP_SOUND_IDLE` | `0x00000800` |
| `GWP_SOUND_TAKING` | `0x00800000` | `GWP_SOUND_OBJECT_BREAKING` | `0x00000400` |
| `GWP_SOUND_USING` | `0x00400000` | `GWP_SOUND_OBJECT_COLLIDING` | `0x00000200` |
| `GWP_SOUND_SHOOTING` | `0x00200000` | `GWP_SOUND_OBJECT_EXPLODING` | `0x00000100` |
| `GWP_SOUND_EMPTY_CLICKING` | `0x00100000` | `GWP_SOUND_AMBIENT` | `0x00000080` |
| `GWP_SOUND_BULLET_HIT` | `0x00080000` | | |

```cpp
// Checking mask bits: is this a bullet hit from a weapon?
const uint32_t mask = static_cast<uint32_t>(event.integer(2)); // argument 2 - the sound type mask
const bool is_weapon = (mask & GWP_SOUND_WEAPON) != 0;          // a sound from a weapon (source bit)
const bool is_hit = (mask & GWP_SOUND_BULLET_HIT) != 0;         // a bullet hit (refining bit)
if (is_weapon && is_hit)
{
    // The NPC heard a bullet hit nearby: for example, switch it to alert
}
```

### gwp::ValueView

Typed reading of one `GwpValue`: an event or export argument, an element of a `GWP_T_ARRAY`, an event result, a `data_get` value. As in `EventView`, each getter returns a fallback value if there is no value (`nullptr`) or it has a different type; a type unknown to the header is read as a missing value. All methods can be called from any thread; strings, bytes and elements live as long as the value itself.

| Method | What it returns |
|---|---|
| `ValueView(const GwpValue* value = nullptr)` | wraps the value; `nullptr` — a missing value |
| `type()` | the value type (`GwpValueType`); `GWP_T_NIL` if there is no value |
| `number(fallback = 0.0)` | a number from `GWP_T_NUMBER` or `GWP_T_INT` |
| `integer(fallback = 0)` | an integer from `GWP_T_INT` or `GWP_T_NUMBER` without a fractional part (absolute value less than `9e15`) |
| `boolean(fallback = false)` | the `GWP_T_BOOL` value |
| `string()` | a `std::string_view` from `GWP_T_STRING`, empty for other types |
| `bytes()` | a `std::span<const uint8_t>` from `GWP_T_BYTES`, empty for other types |
| `object()`, `server_object()` | the id from `GWP_T_OBJECT` / `GWP_T_SERVER_OBJECT`, otherwise `GWP_INVALID_OBJECT_ID` |
| `vec3(out)` | `true` and three coordinates in `out` for `GWP_T_VEC3`; for other types `false`, `out` is not changed |
| `is_array()` | `true` for `GWP_T_ARRAY` |
| `array()` | a `std::span<const GwpValue>` of the array elements, empty for other types |
| `size()` | the number of array elements; `0` for other types |
| `item(i)` | an array element as a `ValueView`, zero-based: `item(0)` is `t[1]` in Lua; outside the array — a missing value |
| `raw()` | the wrapped `const GwpValue*` (`nullptr` if there is no value) |

Example: a Lua script sends the event `my_addon_on_scores` with the table `{10, 20, 30}`, and the plugin adds up the numbers.

```cpp
// Inside on_init of a gwp::Plugin descendant class of the my_addon addon.
subscribe("my_addon_on_scores", [this](const gwp::EventView& e) {
    // The first argument as a ValueView. A Lua table with keys exactly 1..n arrives as a GWP_T_ARRAY.
    const gwp::ValueView list = e.value(0);
    if (!list.is_array()) // not an array (nil, a number, a table with other keys) - nothing to count
        return;

    double total = 0.0;
    for (uint32_t i = 0; i < list.size(); ++i) // size() is the number of elements
        total += list.item(i).number();        // item(0) is t[1]; not a number - the fallback 0.0

    log().info("scores total {}", total);
    // in the log: * [plugin:my_addon] scores total 60
});
```

### gwp::Value

Building arguments for `event_emit`. All methods are static and can be called from any thread.

| Method | Result |
|---|---|
| `Value::nil()` | `GWP_T_NIL` |
| `Value::boolean(bool)` | `GWP_T_BOOL` |
| `Value::integer(int64_t)` | `GWP_T_INT` (Lua gets a number) |
| `Value::number(double)` | `GWP_T_NUMBER` |
| `Value::string(std::string_view)` | `GWP_T_STRING`; the text is **not copied**, it must live until `event_emit` returns |
| `Value::vec3(x, y, z)` | `GWP_T_VEC3` |
| `Value::object(id)` | `GWP_T_OBJECT` (Lua gets a `game_object` or `nil`) |
| `Value::server_object(id)` | `GWP_T_SERVER_OBJECT` (Lua gets a server object or `nil`) |
| `Value::bytes(data, size)` | `GWP_T_BYTES` (Lua gets a string with these bytes); the bytes are **not copied**, they must live until the end of the call |
| `Value::array(items)` | `GWP_T_ARRAY` from a `std::span<const GwpValue>` (Lua gets a table `1..n`); the elements are **not copied**, they must live until the end of the call; an element can itself be an array, nesting up to 8 levels |

```cpp
std::string text = "anomaly"; // the string lives until the end of the function - longer than the event_emit call
const GwpValue args[] = {
    gwp::Value::object(npc_id),            // who
    gwp::Value::number(12.5),              // how much
    gwp::Value::string(text),              // string_view on text: not copied, text must live during the call
    gwp::Value::vec3(pos[0], pos[1], pos[2]), // where
};
api->event_emit(self, my_event_id, 4, args, nullptr); // 4 = the number of elements in args
```

## Lua API: the event_bus table

The engine creates the global table `event_bus` in every new Lua state before the scripts load. Scripts usually use the wrappers `RegisterScriptCallback` / `UnregisterScriptCallback` / `SendScriptCallback` from `_g.script`, but you can also call the functions directly.

| Function | What it does |
|---|---|
| `event_bus.declare(name [, schema])` | declares an event; the `schema` string is its argument schema (see "[Argument schema](#argument-schema)"). `axr_main.script` declares all names from its `intercepts` table this way, with the schemas from it |
| `event_bus.schema(name)` | the event schema: a string (`""` — no arguments) or `nil` if the schema is not set or the bus does not know such an event. The name is not registered (as in `has_subscribers` and `unsubscribe(name, handler)`): names built on the fly do not pile up in the bus |
| `event_bus.subscribe(name, handler [, options])` | subscribes `handler`: a function or a table/userdata with a method named like the event (called as `handler[name](handler, ...)`). Returns the **subscription id** (a number) or `nil` if the subscription was not created (a wrong name or `handler`, the object is not online). `options` is the number `throttle_ms` or a table, see below |
| `event_bus.unsubscribe(id)` | removes a subscription by the id that `subscribe` returned. Returns `true` if the subscription existed and was removed |
| `event_bus.unsubscribe(name, handler)` | removes **all** subscriptions of `handler` to the event `name`, with any `object` (the old way, used by `UnregisterScriptCallback`). Returns `true` if at least one subscription existed and was removed |
| `event_bus.emit(name, ...)` | synchronously dispatches the event to all subscribers, Lua and plugins. An event that the engine is currently sending is dropped (see "[Event source](#event-source-lua-or-the-engine)") |
| `event_bus.has_subscribers(name)` | `true` if the event currently has at least one subscriber, Lua or plugin (like `event_has_subscribers` for plugins). Subscription filters (`object`, `throttle_ms`) are not taken into account: `true` does not mean that a specific dispatch will reach anyone |
| `event_bus.list()` | a table of all events the bus knows (an array in id order): each has `name`, `declared` (whether it is declared), `schema` (a string or `nil`), `lua_subscribers`, `native_subscribers` (plugin subscriptions, batches included), `batch_subscribers`, `builtin` (a built-in engine event), `engine` (the engine currently sends the event, stage B), `emits` (how many times it was sent since the game started). The same data as the `event_list` console command |

**Subscription options.** The third argument of `subscribe`:

| Value | Meaning |
|---|---|
| none, `nil`, `0` | call on every dispatch |
| a number `N > 0` | `throttle_ms`: at most once per `N` ms by `time_global` (skipped dispatches are lost, the interval is per subscription) |
| a table `{throttle_ms = N, object = obj, once = true, priority = N}` | any field can be omitted. `throttle_ms` is as the number above. `object` is a `game_object`, a server object or an id: the subscription gets only dispatches where the **first argument** is this object (like `GWP_SUBSCRIBE_OBJECT` for plugins); the object must be online at the moment of subscription, otherwise the subscription is not created (`nil` and a line in the log), and when the object goes offline, the subscription is removed by itself. `once = true` — the subscription is removed before the first call: the handler fires exactly once. `priority` is a number (a fraction is rounded down to an integer, a non-number is `0`): the order among the event's **Lua subscribers**, higher is earlier, equal ones in subscription order; plugins are still called after all Lua subscribers |

**Repeated subscription.** Subscribing the same function (the same handler object) to the same event with the same `object` (or again without `object`) **does not create a second subscription**: the options of the existing one are replaced (`throttle_ms`, `once`, `priority` — those passed now; the ones not passed are reset) and the same id is returned. With a different `priority`, the subscription moves to a new place in the call order (a repeated `RegisterScriptCallback` of the same function passes only a number and resets its priority to `0`). This is done because the mod scripts call `RegisterScriptCallback` repeatedly (for example, on every load), and the handler must not start firing twice. A different `object` (or a subscription without `object` when one with `object` already exists, and vice versa) is a **separate** subscription with its own id: one function can follow several objects, and an ordinary repeated registration does not turn a `{object = npc, once = true}` subscription into a permanent one. `event_bus.unsubscribe(name, handler)` removes all of them; remove a single one by its id. For plugins: every `event_subscribe` call is a separate subscription.

The `object` filter compares the first argument **before** the Lua argument adapter: for engine events with an adapter (for example, `npc_on_update`), this is the object from the native arguments.

```lua
-- A one-shot subscription to a hit on a specific NPC: only hits where the first argument is this npc,
-- and only the first of them. The subscription is removed by itself both after the hit and if the NPC goes offline earlier.
local function watch_first_hit(npc)
  local id = event_bus.subscribe("npc_on_hit_callback", function(victim, amount, dir, who)
    utils.debug("first hit of %s: %s", victim:name(), tostring(amount))
  end, {object = npc, once = true})
  -- id == nil: the object is no longer online (or the event name is wrong) - there is no subscription
  return id
end

-- A throttled subscription and unsubscribing by id: an id is handier than keeping the function itself.
local frame_sub = event_bus.subscribe("level_on_frame", function(dt)
  -- ... logic once per 200 ms ...
end, {throttle_ms = 200})

function stop_frame_logic()
  if frame_sub and event_bus.unsubscribe(frame_sub) then
    frame_sub = nil  -- removed; a repeated unsubscribe by the same id returns false
  end
end

-- Send an expensive event only if someone listens to it.
if event_bus.has_subscribers("my_addon_on_scan") then
  SendScriptCallback("my_addon_on_scan", collect_scan_results())
end

-- A list of events with subscribers - to the log (for example, from a debug console).
for _, e in ipairs(event_bus.list()) do
  if e.lua_subscribers + e.native_subscribers > 0 then
    utils.debug("%s: lua %d, native %d, schema %s", e.name, e.lua_subscribers, e.native_subscribers, e.schema or "-")
  end
end
```

The bus service functions for GW scripts — the argument adapter (`_gw_internal.event_bus_set_lua_adapter`, see "[Lua argument adapter](#lua-argument-adapter)") and the event source check (`_gw_internal.event_bus_is_engine_source`) — are not in `event_bus` but in the internal `_gw_internal` table: this is not an API for addons, and the names and arguments can change in any build (see "[Internal Lua names](../versioning/#internal-lua-names)").

Wrappers from `_g.script`:

| Wrapper | Calls |
|---|---|
| `RegisterScriptCallback(name, handler, throttle_ms)` | `axr_main.callback_set` → `event_bus.subscribe` (the third argument is only a number; the wrapper does not return the subscription id) |
| `UnregisterScriptCallback(name, handler)` | `axr_main.callback_unset` → `event_bus.unsubscribe` |
| `SendScriptCallback(name, ...)` | `axr_main.make_callback` → `event_bus.emit`; then, if the event is declared in `intercepts` and `axr_main` has a function with this name, it calls that too |

```lua
-- Subscribing to a built-in engine event from Lua: level_on_frame(dt) arrives every frame
-- of the active level without pause; dt is the frame time in seconds.
local function on_frame(dt)
  -- ... per-frame script logic ...
end

-- A normal script handler: npc_on_update(npc, storage).
local function on_npc_update(npc, st)
  -- ... per-NPC logic ...
end

-- Subscribing with an object: the table has a method named like the event, the bus will call tracker:alife_on_after_save(save_name).
local tracker = {}
function tracker:alife_on_after_save(save_name)
  utils.debug("saved: %s", save_name)
end

function on_game_start()
  RegisterScriptCallback("level_on_frame", on_frame)            -- a function
  RegisterScriptCallback("alife_on_after_save", tracker)        -- an object with a method
  RegisterScriptCallback("npc_on_update", on_npc_update, 1000)  -- at most once per second for this handler
end
```

## Event bus console commands

All commands are available in all engine builds and write to the game log. The values of `gw_event_schema_check`, `gw_event_engine_log` and `gw_event_engine_sources` are not saved between launches.

| Command | What it does |
|---|---|
| `event_list` | a list of events that have subscribers or that were sent, see below |
| `event_trace <name> [on\|off]` | a log of every send of the event with arguments, see below |
| `gw_event_schema_check 0\|1\|auto` | checking arguments against the schema, see "[Argument schema](#argument-schema)" |
| `gw_event_engine_log 0\|1\|auto` | a log of every send of the events moved to the engine (stage B), with arguments: `  [events] engine emit 'name' #number: arguments`. One event is written at most once per 500 ms, skipped sends are counted (`+N not logged`). `auto` (the default) — on with `-addon_debug`. Built-in engine events (`level_on_frame`, and so on) are not included |
| `gw_event_engine_sources all\|none\|<groups>` | which event groups the engine sends, see "[Event source](#event-source-lua-or-the-engine)" |

### event_list

`event_list` prints the events that have subscribers or that were sent at least once since the game started. Example output (the numbers are illustrative):

```
- [events] events with subscribers or emits: name, lua / native subscribers, who emitted it (engine = C++ of the engine or the host, lua, plugin; before any emit: the declared source), emits, schema
-   npc_on_death_callback                      9 / 1   engine              37  oo?
-   npc_on_update                             14 / 1   lua               5210  ot (batch)
-   level_on_frame                             2 / 0   engine            8120  N
-   npc_on_script_animation_end                0 / 40  engine            3738  oI
-   my_addon_ready                             0 / 1   plugin               1  -
-   opt_menu_on_accepted                       1 / 0   lua                  0  ()
-   my_addon_on_zone_enter                     1 / 0   lua+plugin           3  - (undeclared)
- [events] 140 event(s) known, 131 declared, 57 with subscribers, 51 moved to the engine (stage B)
```

| Column | Meaning |
|---|---|
| name | the event name |
| `lua / native` | the number of Lua subscriptions and plugin subscriptions (batch-mode subscriptions are counted as native) |
| who emitted it | who actually sent the event since the game started: `engine` — the engine C++ or the plugin host (stage B events, built-in events such as `level_on_frame`, the end of a script animation, plugin timers), `lua` — `event_bus.emit` / `SendScriptCallback`, `plugin` — a plugin's `event_emit`; several sources are joined with `+`. While the event has never been sent, the column shows the declared source: `engine` for built-in and active stage B events, otherwise `lua` |
| emits | how many times the event was sent since the game started (from Lua, the engine and plugins; dropped sends from Lua are not counted). The counter is not reset on a save load |
| schema | the argument schema; `()` — no arguments, `-` — no schema set |

Marks after the schema: `(batch)` — the event has at least one plugin subscription in batch mode (see "[Subscription with options](#subscription-with-options-throttling-and-batches-event_subscribe_ex)"); `(trace)` — `event_trace` is on for the event; `(undeclared)` — the event is not declared: check the name for a typo or add a declaration.

The summary line shows how many event names the bus knows, how many of them are declared, how many have subscribers, and how many stage B events the engine currently sends (`moved to the engine (stage B)`; built-in events are not included).

### event_trace

`event_trace <name>` or `event_trace <name> on` (also `1`) turns on a log of every send for the event, and `event_trace <name> off` (any other second word) turns it off. The command replies `- [events] trace of '<name>': on` / `off`. Tracing works until it is turned off or the game exits, and a Lua restart does not remove it. The name can be not yet known: the bus remembers it. The error `! [events] event_trace: invalid event name '<name>'` is only for an empty or too long name.

Every send is written as a line (even if the event has no subscribers):

```
  [events] trace 'npc_on_use' from Lua: object 4521, object 0
```

`from Lua` is a send from Lua, `from engine` — from the engine, `from plugin:<id>` — from a plugin (`event_emit`). The arguments are shown as the plugin gets them (without the flag table of an event with a result). A send from Lua of an event that the engine currently sends is dropped before tracing and does not reach the log. Tracing helps to find a double dispatch: the same event arrives both `from Lua` and `from engine`.

Example: turn on tracing of hits on NPCs, repeat the situation in the game, turn it off.

```
event_trace npc_on_hit_callback
event_trace npc_on_hit_callback off
```

## Group functions

| Function | Thread | Description |
|---|---|---|
| `event_id(name)` | main | the event id by name; registers a new name |
| `event_subscribe(self, name, handler, user)` | main | subscribe to an event by name |
| `event_unsubscribe(self, subscription)` | main | remove your own subscription |
| `event_declare(self, name, flags)` | main | declare your own event |
| `event_emit(self, id, argc, argv, result)` | main | synchronous event dispatch |
| `event_subscribe_ex(self, name, options, handler, user)` | main | subscription with options: throttling, batches, events of one object, priority |
| `event_declare_ex(self, name, schema, flags)` | main | declare your own event with an argument schema |
| `event_schema(id)` | main | the event argument schema or `NULL` |
| `event_has_subscribers(id)` | main | 1 if the event has a Lua or native subscriber; subscription filters (`GWP_SUBSCRIBE_OBJECT`, `throttle_ms`) are not taken into account |

Where the functions stand in the `GwpEngineApi` table. If the plugin must also work on an engine without them, check that they exist with `GWP_API_HAS(api, <function>)` (see "[Versions and compatibility](../versioning/)"):

- `event_id`, `event_subscribe`, `event_unsubscribe`, `event_declare`, `event_emit` — right after the base functions (the `core` group), version 0.1;
- `event_subscribe_ex` — added later, at the end of the table, after the timer functions;
- `event_declare_ex`, `event_schema` — right after `event_subscribe_ex`;
- `event_has_subscribers` — after the functions of the `services` group (`service_get`);
- the `GwpSubscribeOptions::priority` field and the `plugin_on_reloaded` event — with the same API step as `task_async`: `GWP_API_HAS(api, task_async)`.

Error codes of the group functions:

| Function | Error | When |
|---|---|---|
| `event_declare`, `event_declare_ex` | `GWP_ERROR_INVALID_ARGUMENT` | a wrong name, a wrong schema (`event_declare_ex`), an unknown `flags` bit |
| `event_emit` | `GWP_ERROR_INVALID_ARGUMENT` | id 0, `argv == NULL` with `argc > 0`, a wrong argument or result value |
| `event_emit` | `GWP_ERROR_NOT_FOUND` | an unknown id |
| `event_emit` | `GWP_ERROR_INVALID_STATE` | send nesting deeper than 32 |
| all with `GwpResult` | `GWP_ERROR_NOT_MAIN_THREAD` | the call is not from the main thread |
| `event_subscribe`, `event_subscribe_ex` | `GWP_INVALID_SUBSCRIPTION_ID` | see the return tables above; the reason is written to the log |
