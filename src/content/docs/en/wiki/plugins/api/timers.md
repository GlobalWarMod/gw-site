---
title: "Plugin API: timers"
description: "Timers are a native analog of the Lua function CreateTimeEvent and of hand-written game-time timers (like leveltimers in simlevels.script). A plugin sets a timer with a name and a delay,…"
sidebar:
  label: "Timers"
  order: 49
importedUpdated: 2026-11-18
---

The group is available since version **0.1**.

Timers are a native analog of the Lua function `CreateTimeEvent` and of hand-written game-time timers (like `level_timers` in `sim_levels.script`). A plugin sets a timer with a name and a delay, the engine counts the time itself, and when it expires it sends an **event** chosen by the plugin. You don't need to count time in `level_on_frame` yourself, and persistent timers are saved in the save and come back on load.

The same timers are available to Lua scripts through the global table `timer_bus` (see [Lua API](#lua-api-the-timer_bus-table)).

For a C++ plugin on `gwp::Plugin` it is simpler: `timer_start(name, delay, period, flags)` without an event name, expired timers arrive in the `on_timer(name)` handler, and `timer_start_if_missing` doesn't touch a timer that came back from the save; see "[Through gwp::Plugin](#through-gwpplugin)". The engine functions below are described as a reference.

## How it works

- A timer belongs to an **addon** and has a name that is unique within the addon. Two addons can have timers with the same names, and they don't interfere with each other.
- `timer_start` with an existing name **replaces** the timer: a new delay, period, event, and flags.
- When a timer expires, the engine sends the event `event` with these arguments: 0 is the **timer name** (`GWP_T_STRING`), 1 is the full key `"<addon id>/<name>"` (`GWP_T_STRING`), and from the 2nd on are the **user arguments** passed to `timer_start` (up to 16, see "[Timer arguments](#timer-arguments)"). The plugin subscribes to this event with an ordinary `event_subscribe`. You can use one event for all of an addon's timers and tell them apart by name.
- The event is declared automatically on `timer_start`, and there will be no warning about an undeclared event. You can't specify a built-in engine event (`level_on_frame`, `actor_on_spawn`, and others from the "[Event list](../events_list/)"): they have their own arguments. Name the event with the addon id prefix (`my_addon_on_timer`) so it doesn't collide with someone else's. The `gwp::Plugin` class uses exactly such a name, `"<addon id>_on_timer"`, for all of the plugin's timers.
- Why an event and not a function pointer: a persistent timer comes back from the save, and pointers to plugin functions are not kept between game launches. The event subscription is made again in `gwp_plugin_init`, and the restored timer finds the handler on its own.
- Timers work only inside the game: ALife is created and a new game or save is already loaded. Earlier (the main menu, Lua `on_game_start`, the built-in `alife_on_start`), `timer_start` returns `GWP_ERROR_INVALID_STATE` for both time bases.
- Timers of an addon whose plugin is not loaded (the addon is disabled, the plugin didn't build) **wait**: they don't fire, but they are kept and carried into new saves. When the plugin loads again, an overdue timer fires on the first frame. Timers set from Lua always fire.

## Game time and level time

| Base | Flag | Unit | What it accounts for |
|---|---|---|---|
| game time (the default) | — | game seconds | the time factor (`time_factor`, usually 10: a game hour ≈ 6 real minutes), sleep, and time skip |
| level time | `GWP_TIMER_REAL_TIME` | real seconds | only frames of the active level without pause; the time factor has no effect |

Both kinds are on pause in the main menu and during loading. Timers are checked every frame of the active level, so the accuracy is one frame.

Game time is the same as `game.get_game_time()` in Lua. If the time jumped forward (sleep, a script moved the clock), a one-shot timer fires on the nearest frame. A repeating timer fires **once**, and the missed periods are discarded: the next firing is one period from the current moment.

## timer_start

```c
GwpResult timer_start(const GwpPlugin* self, const char* name, const char* event, double delay_seconds,
    double period_seconds, uint32_t flags, uint32_t argc, const GwpValue* argv);
```

Sets or replaces the timer `name` of this addon.

- `name` is the timer name, 1 to 256 bytes.
- `event` is the name of the event that is sent on expiry (1 to 256 bytes).
- `delay_seconds` is after how many seconds to fire, `>= 0`. Zero means on the nearest frame.
- `period_seconds` is `0` for a one-shot timer; greater than zero means the timer repeats with this period (at least 1 ms) until `timer_stop` stops it. A one-shot timer is deleted before the event is sent, so the handler can set it again right away.
- `flags` is `GWP_TIMER_REAL_TIME` (level time instead of game time) and `GWP_TIMER_PERSISTENT` (save in the save). You can combine them with `|`.
- `argc`, `argv` are the user arguments: they arrive in the event after the name and the key. `argv` can be `NULL` when `argc == 0`. Details are below.

| Return | When |
|---|---|
| `GWP_OK` | the timer is set |
| `GWP_ERROR_INVALID_STATE` | there is no game (the main menu, ALife not loaded yet, multiplayer); a game-time timer during a save load, before the save's game time is read (for example, from `load_state`), with a log message, see "[Save, new game, and level change](#save-new-game-and-level-change)" |
| `GWP_ERROR_INVALID_ARGUMENT` | an invalid `self`, an empty or too long name or event, a built-in engine event, a negative, NaN, or greater than 100 years time, an unknown flag; invalid user arguments (more than 16, `argv == NULL` with `argc > 0`, a value that fails the `GwpValue` check, including a string longer than 1 MiB and `GWP_T_LUA_REF`, including inside an array); for arguments there is a log message |
| `GWP_ERROR_NOT_MAIN_THREAD` | called from a thread other than the main thread |

### Timer arguments

An analog of the `CreateTimeEvent(id, name, delay, func, arg1, arg2, ...)` arguments: the values the handler needs travel with the timer, and you don't have to store them separately by timer name.

- Up to **16** `GwpValue` values of any type except `GWP_T_LUA_REF`: numbers, bool, strings, bytes, vectors, objects (as ids), and arrays of such values (up to 4096 elements, up to 8 nesting levels, at most 65,536 values and 16 MiB of strings in one argument including nested ones; a string that lies in several places is counted in each).
- A string or bytes are at most **1 MiB** (1,048,576 bytes) long, including inside an array: this is the limit the engine reads from the save. A longer one gives `GWP_ERROR_INVALID_ARGUMENT` (`timer_bus.start` gives `false`) with a log message.
- The engine **copies** them inside `timer_start` (strings, bytes, array elements): after the call you can free the buffers.
- When the timer fires, they arrive in the event from index 2: `event.value(2)`, `event.value(3)`, ... (the name is 0, the key is 1). A Lua handler gets them as the next parameters after `name, key`. A repeating timer sends the same arguments on every firing; new ones come only through a new `timer_start`.
- A persistent timer (`GWP_TIMER_PERSISTENT`) saves the arguments in the save and comes back with them. Objects are saved as ids: after a load, the id points to the same object if it still exists, so check it (`object_exists`, `alife_object` in Lua).
- A `timer_start` with the same name replaces the arguments too.

## timer_stop

```c
GwpResult timer_stop(const GwpPlugin* self, const char* name);
```

Deletes the timer `name` of this addon. The event is not sent. It returns `GWP_OK` if the timer existed and `GWP_ERROR_NOT_FOUND` if there is no such timer; `GWP_ERROR_INVALID_ARGUMENT` means an invalid `self` or name; `GWP_ERROR_NOT_MAIN_THREAD` means a call from a thread other than the main thread.

## timer_remaining

```c
GwpResult timer_remaining(const GwpPlugin* self, const char* name, double* out_seconds);
```

How many seconds are left until the timer fires, in the timer's time base (game or real seconds). An overdue timer that hasn't fired yet (for example, the addon was disabled) gives `0`.

- `GWP_OK` means the timer exists and `*out_seconds` is filled.
- `GWP_ERROR_NOT_FOUND` means there is no such timer.
- `GWP_ERROR_INVALID_STATE` means the timer exists but there is no game (ALife is already destroyed, an exit to the menu): its time doesn't run.
- `GWP_ERROR_INVALID_ARGUMENT`, `GWP_ERROR_NOT_MAIN_THREAD` are as for `timer_stop`.

`*out_seconds` is `0` on any error.

It is handy as a "is the timer already set?" check, an analog of the `CreateTimeEvent` behavior, which doesn't touch an existing timer (see "[Example without the wrapper](#example-without-the-wrapper)").

## game_time_ms and game_time_factor

```c
uint64_t game_time_ms(void);      // the ALife game time in milliseconds; 0 outside the game
double   game_time_factor(void);  // game seconds per real second; 0 outside the game
```

`game_time_ms` is the absolute game time, the same clock that game-time timers run on. You need it, for example, to remember the moment of an event and later compute how much game time has passed.

After a time skip (sleep, fast travel, `game_time_advance`), the clock jumps at once, and game-time timers fire on the nearest check by the final clock: the check runs once per frame, and there is none inside the catch-up steps of offline movement. Inside the `alife_on_time_skip_step` handler, `game_time_ms` answers with the time of the catch-up **step**, not the final time: this way a plugin can compute by game time what would have happened along the skip. Details are in "[Time skip: step-by-step catch-up](../world/#skipping-time-catching-up-in-steps)".

## Save, new game, and level change

| Moment | A normal timer | `GWP_TIMER_PERSISTENT` |
|---|---|---|
| new game | deleted | deleted |
| saving | not written | written into the save |
| loading a save | deleted | replaced by the timers from the save |
| level change | deleted | restored (a level change goes through an autosave and a load) |

This is the same behavior as the Lua queue `CreateTimeEvent`: it lives in Lua, and Lua restarts on a new game, a load, and a level change. The difference is that persistent timers survive all three cases.

- Game-time timers save the firing **moment**: the game time is stored in the save, so after a load the timer fires at the same game moment.
- Level-time timers save the **remainder**: after a load, the countdown continues from the same place.
- Timers are stored in chunk `0x0102` of the same save file as the "[plugin data](../save/)". A save without this chunk simply means "no timers". In the chunk format (currently 3), before each timer's arguments the size of their block is written: if one timer's arguments can't be read, only that timer is skipped (`! [timers] save data: the arguments of timer <owner>/<name> cannot be read ..., the timer is skipped`), and the others load. Saves of formats 1 and 2 are read (format 1 timers arrive without arguments); a format 3 save is not read by an older engine, so the timers of such a save are lost there.
- Restored timers appear before the `alife_on_load` event. So it is convenient to set a persistent timer that doesn't exist yet in `actor_on_spawn`: by then the load has already finished, and `timer_remaining` honestly tells whether the timer exists. `actor_on_spawn` arrives on every load: a new game, a save load, a level change, and a load from within the game of a save of the same level, when `level_on_start` doesn't arrive (the level doesn't reload).
- You can also save a timer by hand: in `save_state` (or `alife_on_before_save`), write the remainder from `timer_remaining` into your data through `save_write`, and on load read it through `save_read` and set the timer again. **You can't set a game-time timer in `load_state`**: ALife reads the save's game time after this event, and the delay would count from a wrong "now". So the engine rejects such a call: `timer_start` returns `GWP_ERROR_INVALID_STATE` (`timer_bus.start` returns `false`), and the log gets `! [timers] <owner>/<name>: a game-time timer cannot be started while a save is loading (the game time of the save is not read yet); start it from alife_on_load or actor_on_spawn`. Read the remainder in `load_state` and set the timer in `alife_on_load` or `actor_on_spawn`.
- Set timers when the game is already running: in `actor_on_spawn` or later; you can't in `alife_on_start` and earlier. A persistent timer set during a save load before the timers are read from it is replaced by the save's timers.

## Firing order

- Timers are checked at the end of the level frame on the main thread (`CLevel::OnFrame`). The `level_on_frame` event is sent on the game logic thread and arrives **after** the timers of the same frame.
- All timers that have expired by this frame fire in this same frame, from the earliest to the latest; at equal time, by addon name and timer name.
- A handler can set, replace, and stop any timers of its addon. A timer stopped or replaced by the previous timer's handler no longer fires in this frame. A new timer with zero delay fires on the next frame.
- A handler crash is handled by the event bus as usual: the plugin is stopped entirely (see "[Handler crash](../events/#handler-crash)"). The timers themselves remain, but until the plugin is loaded again they don't fire and wait, like the timers of an unloaded plugin.

## Comparison with CreateTimeEvent

| | `CreateTimeEvent` (Lua) | `timer_start` (plugin) |
|---|---|---|
| time | real (`time_global`) | game or level time |
| save | no | with `GWP_TIMER_PERSISTENT` |
| repeat | if the function returns not `true`, it is called every frame | `period_seconds > 0` means once per period |
| a timer with the same name | the call is ignored | the timer is replaced; "don't touch an existing one" is done through `timer_remaining` |
| what is called | a Lua function with arguments | an event with the timer name and key and the `timer_start` arguments (up to 16) |

## Through gwp::Plugin

The `gwp::Plugin` class removes the choice of event and the subscription to it from working with timers:

| Class method | What it does |
|---|---|
| `timer_start(name, delay_seconds, period_seconds = 0.0, flags = 0, args = {})` | like the engine function, but without `self` and without the event name: the class fills in the event `"<addon id>_on_timer"` itself and subscribes to it on the first call. `args` is a `std::span<const GwpValue>` of timer arguments. `true` means the timer is set |
| `timer_start_if_missing(name, delay_seconds, period_seconds = 0.0, flags = 0, args = {})` | sets the timer only if it doesn't exist yet; a persistent timer that came back from the save stays with the remainder and the arguments it had. `true` means the timer exists after the call |
| `timer_stop(name)` | deletes the timer; `false` means there is no such timer |
| `timer_remaining(name)` | seconds until firing; a negative number means there is no timer |
| `has_timers()` | whether the timer group is in the engine table; without it all methods return `false` |
| `on_timer(name)` | an overridable handler: all of the plugin's timers arrive here, `name` is the name from `timer_start` |
| `on_timer_event(name, event)` | the same with the event itself: `event.string(1)` is the key, `event.value(2)` and further are the timer arguments. By default it calls `on_timer(name)`; override it if you use timers with arguments |

The event `"<addon id>_on_timer"` is an ordinary bus event: a Lua script can subscribe to it with `RegisterScriptCallback` and gets the timer name, the full key, and the arguments. In `timer_list` it is visible in the event column.

A timer with arguments, for example "in 30 game seconds return the NPC to camp", where the NPC and the camp name travel with the timer:

```cpp
// In the plugin class. The engine copies the arguments inside timer_start: you can pass a local array as is.
void schedule_return(GwpObjectId npc, std::string_view camp)
{
    const GwpValue args[] = {
        gwp::Value::object(npc),   // arrives as an id (index 2); in Lua - a game_object, or nil if the NPC went offline
        gwp::Value::string(camp),  // index 3; the string is copied, camp can be temporary
    };
    // The timer name includes the NPC id: each NPC has its own timer, and a repeated call for the same NPC replaces it.
    // GWP_TIMER_PERSISTENT: the timer goes into the save together with its arguments.
    const std::string name = "return_" + std::to_string(npc);
    if (!timer_start(name.c_str(), 30.0, 0.0, GWP_TIMER_PERSISTENT, args))
        log().warn("timer {} not started (no game yet?)", name);
}

// We read timers with arguments here, not in on_timer(name): it has no arguments.
void on_timer_event(std::string_view name, const gwp::EventView& event) override
{
    if (!name.starts_with("return_"))
        return on_timer(name); // the other timers - as usual
    const GwpObjectId npc = event.object(2);          // GWP_INVALID_OBJECT_ID if the type is different
    const std::string_view camp = event.string(3);    // lives until the handler exits
    // The timer could have come back from the save: the object with this id could have disappeared by now
    if (npc != GWP_INVALID_OBJECT_ID && api()->object_exists(npc))
        log().info("npc {} goes back to {}", npc, camp);
}
```

The example is the `GlobalWar/addons/examples/gw_sample_timers` sample: once per game hour it does something (a persistent timer that survives saves), and 5 real seconds after the actor appears it writes a greeting (a one-shot level-time timer).

```cpp
#include <gwp/gwp.hpp>

class TimersPlugin : public gwp::Plugin
{
    GwpResult on_init() override
    {
        // Timers are set only inside the game, when its time is known: on_init and on_game_start are too early.
        // actor_on_spawn arrives on every game start: a new game, a save load, a level change, and a load
        // from within the game of a save of the same level (the level doesn't restart, and level_on_start wouldn't arrive).
        subscribe("actor_on_spawn", [this](const gwp::EventView&) {
            // Game time: 3600 game seconds = a game hour (about 6 real minutes at the usual
            // time factor of 10). period 3600: repeat until timer_stop stops it.
            // GWP_TIMER_PERSISTENT: the timer is written into the save, so after a load it already exists -
            // timer_start_if_missing leaves it as is, with the remainder it had.
            // A plain timer_start here would replace the restored timer and start counting the hour anew.
            timer_start_if_missing("hour", 3600.0, 3600.0, GWP_TIMER_PERSISTENT);

            // Level time (real seconds of the game without pause), one-shot (period 0), not in the save:
            // 5 seconds after the actor appears. timer_start replaces an existing timer with the same name -
            // on every actor appearance the countdown starts anew.
            timer_start("greeting", 5.0, 0.0, GWP_TIMER_REAL_TIME);
        });
        return GWP_OK;
    }

    // All of the plugin's timers arrive here; the name says which one. The event "gw_sample_timers_on_timer"
    // was declared and subscribed by the class itself on the first timer_start.
    void on_timer(std::string_view name) override
    {
        if (name == "hour")
            log().info("one more game hour passed (game time {} ms)", api()->game_time_ms()); // the same clock as the timer's
        else if (name == "greeting")
            log().info("5 seconds on the level");
    }
};

GWP_DEFINE_PLUGIN(TimersPlugin)
```

Restored persistent timers appear before `alife_on_load`, so by the time of `actor_on_spawn`, `timer_start_if_missing` already sees them. A one-shot timer is deleted before the event is sent: after the next load, `actor_on_spawn` sets `greeting` again, which is what we need.
## Example without the wrapper

The same pair of timers on the raw API: our own event, our own subscription to it, and "don't touch an existing one" through `timer_remaining`.

```cpp
#include <gwp/gwp.hpp>

#include <string_view>

namespace
{
struct PluginState
{
    const GwpEngineApi* api = nullptr;
    const GwpPlugin* self = nullptr;
    gwp::Logger log;
};
PluginState g_state;

// Timer names are unique within our addon.
constexpr const char* kHourTimer = "hour";
constexpr const char* kGreetingTimer = "greeting";
// The event the engine sends when any of the timers expires.
// The prefix is the addon id, so the name doesn't collide with someone else's event.
constexpr const char* kTimerEvent = "my_addon_on_timer";

// actor_on_spawn(actor): the actor appeared on the level. Arrives on every load: a new game, a save load,
// a level change, and a load from within the game of a save of the same level (level_on_start doesn't arrive there:
// the level doesn't reload). The game is already created, and the save (if this is a load) and its game time are already read.
void GWP_CALL on_actor_spawn(void* user, const GwpEvent* /*event*/)
{
    auto* s = static_cast<PluginState*>(user);
    double left = 0.0;
    // The persistent timer came back from the save by itself. It doesn't exist on a new game or in a save made
    // before the addon was installed: then timer_remaining returns GWP_ERROR_NOT_FOUND - we set the timer.
    if (s->api->timer_remaining(s->self, kHourTimer, &left) != GWP_OK)
    {
        // The first firing in 3600 game seconds, then every 3600.
        // GWP_TIMER_PERSISTENT: the timer is saved in the save and survives a load and a level change.
        // argc 0, argv NULL: the timer has no arguments.
        s->api->timer_start(s->self, kHourTimer, kTimerEvent, 3600.0, 3600.0, GWP_TIMER_PERSISTENT, 0, nullptr);
    }

    // A one-shot (period 0) level-time timer: 5 real seconds of the game without pause.
    // If the timer is already set, it just restarts with the new delay.
    s->api->timer_start(s->self, kGreetingTimer, kTimerEvent, 5.0, 0.0, GWP_TIMER_REAL_TIME, 0, nullptr);
}

// my_addon_on_timer(timer_name, key): one event for all timers, the timer name is in the first argument,
// the full key "my_addon/<name>" is in the second (not needed here).
void GWP_CALL on_timer(void* user, const GwpEvent* raw)
{
    auto* s = static_cast<PluginState*>(user);
    const gwp::EventView event(raw);
    const std::string_view name = event.string(0); // an empty string if the argument is not a string
    if (name == kHourTimer)
    {
        // game_time_ms is the same clock the timer runs on.
        s->log.info("game hour {}", s->api->game_time_ms() / (3600u * 1000u));
    }
    else if (name == kGreetingTimer)
    {
        s->log.info("5 seconds on the level");
    }
}
} // namespace

// In gwp_plugin_init (subscriptions are made before the game starts, the bus remembers the names):
//   api->event_subscribe(self, "actor_on_spawn", &on_actor_spawn, &g_state);
//   api->event_subscribe(self, kTimerEvent, &on_timer, &g_state);
```

## Lua API: the timer_bus table

The global table `timer_bus` exists in every Lua state from the very start, before scripts load. These are the same timers as the plugins have: a common store, a common save, a common `timer_list`.

| Function | What it does | Returns |
|---|---|---|
| `timer_bus.start(key, event, delay [, period [, flags [, ...]]])` | sets or replaces a timer. `delay`, `period` are seconds (`nil` = 0), `flags` is the sum of the constants below (`nil` = 0). Values after `flags` (up to 16) are the timer arguments: they arrive in the handler after `name, key` | `true` means set; `false` means there is no game or the arguments are invalid (written to the log) |
| `timer_bus.stop(key)` | deletes the timer, the event is not sent | `true` if the timer existed |
| `timer_bus.remaining(key)` | how many seconds are left in the timer's time base | a number; `nil` if there is no timer (or no game) |
| `timer_bus.list([prefix])` | a list of timers whose key starts with `prefix` (all without `prefix`), in ascending key order | an array of tables, see below |
| `timer_bus.REAL_TIME` | a constant: level time instead of game time (`GWP_TIMER_REAL_TIME`) | |
| `timer_bus.PERSISTENT` | a constant: save in the save (`GWP_TIMER_PERSISTENT`) | |

- The key is the string `"<owner>/<name>"`, as in the "[data bus](../data/)". The owner is a script or addon name. The event handler gets the name (the part after the first `/`) and the whole key separately. An invalid key writes to the log `! [timers] timer_bus.<function>: the key must be a string "<owner>/<name>", got ...`.
- Lua can access any key, including plugin timers (`timer_bus.remaining("my_addon/hour")`). A plugin sees only the timers of its own addon. If Lua sets a timer with the key of a plugin's timer (or a plugin sets one with the key of a Lua timer), the timer is replaced, and the log gets `~ [timers] <key> replaces a timer of a plugin: the same key started from Lua` (or the other way around).
- Flags can be added: `timer_bus.REAL_TIME + timer_bus.PERSISTENT` (or `bit.bor`).
- Timer arguments from Lua: `nil`, boolean, a number, a string, a `vector`, a `game_object`, and a server object (stored as ids), a table with keys exactly `1..n` of such values (an array; nested arrays up to 8 levels, at most 65,536 values and 16 MiB of strings including nested ones). A string is at most 1 MiB, including inside a table. A table with other keys, a function, other userdata, or a too long string gives `false` and a log message. To pass arguments, specify `period` and `flags` explicitly (they can be `nil`): `timer_bus.start(key, event, 10, nil, nil, npc:id(), "camp")`. The values are copied: changing a table after `start` doesn't change the timer; the handler gets new tables. A `game_object` comes back as a `game_object`, or `nil` if the object is not online; for reliability, pass the `id` as a number.

An element of the `timer_bus.list` array:

| Field | Type | What it is |
|---|---|---|
| `key` | string | `"<owner>/<name>"` |
| `owner`, `name` | string | the parts of the key before and after the first `/` |
| `event` | string | the event that will be sent |
| `remaining` | number or `nil` | seconds until firing in the timer's time base; `nil` outside the game |
| `period` | number | the period in seconds; `0` means one-shot |
| `persistent` | boolean | `GWP_TIMER_PERSISTENT` |
| `real_time` | boolean | `GWP_TIMER_REAL_TIME` (level time) |
| `lua` | boolean | set from Lua |
| `waiting` | boolean | the timer of a plugin that is not loaded now: it doesn't fire, it waits |
| `arg_count` | number | how many arguments the timer has (the arguments themselves are not returned) |

The list is a snapshot: changing the tables doesn't change the timers.
- Subscribing to a timer event is an ordinary `RegisterScriptCallback(event, func)`. Lua subscriptions disappear when Lua restarts (a new game, a load, a level change), so, like all the others, they are made in the script's `on_game_start`. A persistent timer will be restored from the save before the first frame. `timer_bus.start` itself in `on_game_start` returns `false`: the game is not loaded yet.

Example: a persistent timer 2 game hours after appearing on the level. Unlike `CreateTimeEvent`, it survives a save, a load, and a level change and runs on game time.

```lua
-- The timer key: "<owner>/<name>". The owner is our script's name, so we don't collide with someone else's timers.
local TIMER_KEY = "my_script/visitor"
-- The event the engine sends when the timer expires. The name also has the script prefix.
local TIMER_EVENT = "my_script_on_timer"

-- The timer event handler: name is the timer name ("visitor"), key is the whole key ("my_script/visitor"),
-- then come the arguments passed to timer_bus.start after flags (this timer has none).
local function on_timer(name, key)
  if key == TIMER_KEY then
    utils.debug("my_script: two game hours passed")
  end
end

-- actor_on_first_update: the actor is already on the level and the game is running - timer_bus.start won't return false because there is no game.
local function actor_on_first_update()
  -- remaining == nil: there is no timer. If it came back from the save, we don't restart it.
  if timer_bus.remaining(TIMER_KEY) == nil then
    -- 7200 game seconds, period nil - one-shot, PERSISTENT - saved in the save.
    timer_bus.start(TIMER_KEY, TIMER_EVENT, 7200, nil, timer_bus.PERSISTENT)
  end
end

function on_game_start()
  -- Subscriptions are made again on every Lua start; the timer itself lives in the engine.
  RegisterScriptCallback(TIMER_EVENT, on_timer)
  RegisterScriptCallback("actor_on_first_update", actor_on_first_update)
end
```

A one-shot timer is deleted before the handler is called, so after the next load `actor_on_first_update` sets it again. If you need "once per game", remember the fact of firing, for example in the "[data bus](../data/)" with the persistent flag.

An example with arguments, a replacement for `CreateTimeEvent(id, name, delay, func, npc_id, smart_name)` that also survives a save:

```lua
local RETURN_EVENT = "my_script_on_return"

-- The handler gets name, key, and then the arguments in the same order as in timer_bus.start.
local function on_return(name, key, npc_id, smart_name, points)
  -- npc_id is a number (we passed an id, not a game_object: the object could have gone offline, and a number doesn't vanish)
  local npc = level.object_by_id(npc_id)
  if not npc then
    return -- the NPC is not online (or already deleted): the timer could have come back from the save some time later
  end
  -- points is a new table {1..n}, a copy of the one passed to start
  utils.debug("my_script: %s returns to %s, %s points", npc:name(), smart_name, #points)
end

function schedule_return(npc, smart_name)
  -- One timer per NPC: the key has the id, and a repeated call for the same NPC replaces the timer (and its arguments).
  local key = "my_script/return_" .. npc:id()
  -- delay 30 game seconds, period nil (one-shot), flags PERSISTENT; then the timer arguments.
  -- The table {1, 2, 3} is an array: it is saved together with the timer. You can't pass a table with named fields.
  if not timer_bus.start(key, RETURN_EVENT, 30, nil, timer_bus.PERSISTENT, npc:id(), smart_name, { 1, 2, 3 }) then
    utils.debug("my_script: return timer not started")
  end
end

-- All your own timers - for example, for debugging or to stop them all at once.
function stop_all_returns()
  for _, timer in ipairs(timer_bus.list("my_script/return_")) do
    utils.debug("my_script: stop %s (%s s left, %s args)", timer.key, timer.remaining, timer.arg_count)
    timer_bus.stop(timer.key)
  end
end

function on_game_start()
  RegisterScriptCallback(RETURN_EVENT, on_return)
end
```

## Console: timer_list

The `timer_list` command prints all timers to the log:

```
- [timers] timers (p = persistent, l = started from Lua, x = its plugin is not loaded, the timer waits; args = user arguments):
-   p  gw_sample_timers/hour                    game  in 2140.500 s     every 3600.000 s   -> gw_sample_timers_on_timer (0 args)
-      gw_sample_timers/greeting                level in 3.250 s        once               -> gw_sample_timers_on_timer (0 args)
-   pl my_script/visitor                        game  in 6900.000 s     once               -> my_script_on_timer (0 args)
- [timers] 3 timer(s)
```

The columns are the flags (`p` is persistent, `l` is set from Lua, `x` means the addon's plugin is not loaded and the timer waits), the key `<owner>/<timer name>`, the time base (`game` is game time, `level` is level time), the time left, the period, the event, and the number of arguments.

Messages on save load: `! [timers] save data is truncated, the rest is ignored`, `! [timers] save data is corrupted, the rest is ignored`, or `! [timers] save data: the arguments of a timer are truncated or corrupted, the rest is ignored` mean the timer chunk is damaged, and the timers before the error point are loaded; `! [timers] save data: format N is not supported, ignored` means the chunk is in another format, and no timers are loaded from it. With the `-addon_debug` key, `[timers] save data: N timer(s) loaded` is written.

Messages about arguments: `! [plugin:<id>] timer_start '<name>': <reason>` (plugin) and `! [timers] timer_bus.start(<key>): <reason>` (Lua). The reasons are `more than 16 arguments` / `N arguments, at most 16`, `an invalid argument value (...)` (including a string longer than 1 MiB, more than 65,536 values or 16 MiB of strings in an argument), and `an argument without a native form (a Lua table that is not an array, a function, a userdata)`. The timer is not set in this case.

## Group functions

| Function | Thread | Description |
|---|---|---|
| `timer_start(self, name, event, delay_seconds, period_seconds, flags, argc, argv)` | main | set or replace a timer with arguments; `GWP_ERROR_INVALID_STATE` means no game |
| `timer_stop(self, name)` | main | delete a timer; `GWP_ERROR_NOT_FOUND` means there is no such timer |
| `timer_remaining(self, name, out_seconds)` | main | how many seconds are left; `GWP_ERROR_NOT_FOUND` means there is no such timer, `GWP_ERROR_INVALID_STATE` means no game |
| `game_time_ms()` | main | the game time in milliseconds; 0 outside the game |
| `game_time_factor()` | main | the game time factor; 0 outside the game |

`timer_start` flags: `GWP_TIMER_REAL_TIME`, `GWP_TIMER_PERSISTENT`. Lua: `timer_bus.start/stop/remaining/list`, the constants `timer_bus.REAL_TIME`, `timer_bus.PERSISTENT`.

The functions are in `GwpEngineApi` right after the `data` group, version 0.1. Availability check: `GWP_API_HAS(api, game_time_factor)`.