---
title: "Plugin API: game graph, weather, and time"
description: "The world around objects that is not in the \"Level and world\" group: the game graph of all levels and level names, moving an online object and turning the actor's camera, an explosion, weather, and writing the game time…"
sidebar:
  label: "Game graph, weather, and time"
  order: 62
importedUpdated: 2026-11-18
---

The group is available since version **0.1**.

The world around objects that is not in the "[Level and world](../level/)" group: the game graph of all levels and level names, moving an online object and turning the actor's camera, an explosion, weather, and writing the game time. Lua does the same through `game_graph()`, `alife():level_name`, `obj:set_actor_position` / `set_npc_position` / `force_set_position`, `obj:set_actor_direction`, `obj:explode`, `level.set_weather*`, and `level.change_game_time` / `level.set_time_factor`.

There is no `gwp::Plugin` wrapper for this group: the plugin calls the raw functions through `api()` (see "[Example](#example)").

## General rules

- Main thread only. From another thread the function returns the "none" of its type (`GWP_ERROR_NOT_MAIN_THREAD` for the changing ones) and writes `! [world] <function> called outside the main thread, ignored`.
- Functions that change the world take `self` as the first argument and work only on a loaded level: without a level — `GWP_ERROR_INVALID_STATE`.
- Reads return the documented "none" without writing to the log: `-1` for a level id, `GWP_INVALID_GAME_VERTEX` / `GWP_INVALID_LEVEL_VERTEX` for vertices, `0` and an empty string for the rest.
- Strings going out are `(char* out, uint32_t cap)`: the result is the full length without the terminating zero, `out` can be `NULL` (to learn the length), and the string is truncated to `cap - 1` characters.
- Every successful change with the `-addon_debug` key writes the line `~ [plugin:<id>] <function>: ...`.

## Game graph and levels

The game graph is the vertices of all levels at once; the ALife simulation moves objects along them offline and between levels. Do not confuse it with the level's AI graph (level vertex, the `level` group): that exists only for the current level, while every game graph vertex has its "own" AI vertex on its own level. A game graph vertex id is the same number as in `alife_object_game_vertex` and `object_game_vertex`.

```c
uint32_t graph_vertex_count(void);
int32_t  graph_vertex_level_id(uint32_t game_vertex);
uint32_t graph_vertex_level_vertex(uint32_t game_vertex);
int      graph_vertex_position(uint32_t game_vertex, float out_xyz[3]);
uint32_t graph_vertex_by_level_vertex(uint32_t level_vertex);
uint32_t level_name_by_id(int32_t level_id, char* out, uint32_t cap);
int32_t  level_id_by_name(const char* name);
int32_t  level_current_id(void);
```

- `graph_vertex_count` — the number of vertices (`0` without a game). Valid ids are `0 .. count - 1`.
- `graph_vertex_level_id` — the vertex's level (`game_graph():vertex(id):level_id()`), `-1` for a bad id.
- `graph_vertex_level_vertex` — the AI vertex of its level (`:level_vertex_id()`).
- `graph_vertex_position` — the vertex's point on its level (`:level_point()`). These are the world coordinates of the level the engine teleports to; `game_point()` — the coordinates of the shared map, for distances between levels and the PDA — is not returned here.
- `graph_vertex_by_level_vertex` — which game graph vertex an AI vertex of the **current** level belongs to (the `cross_table` table, which is also how the engine sets an object's `game_vertex`). It is needed to get a game vertex from a position on the level: `level_vertex_at_position(xyz)` of the `level` group, then this function.
- `level_name_by_id` / `level_id_by_name` — the level name from the game graph header (`alife():level_name(id)`) and back; `0` / `-1` for an unknown one.
- `level_current_id` — the id of the level the game is on (`alife():level_id()`); `-1` without a level. The current level's name is given by `level_name` of the `level` group.

## Moving an object and the actor's camera

```c
GwpResult object_teleport(const GwpPlugin* self, GwpObjectId id, const float position[3]);
GwpResult actor_set_direction(const GwpPlugin* self, const float dir[3]);
```

**`object_teleport`** moves an online object to a point of the current level at once, with the same methods as Lua:

| Object | How | Lua |
|---|---|---|
| actor | `ForceTransform` with the new position | `db.actor:set_actor_position(pos)` |
| stalker, mutant | resets the path and animation movement, `ForceTransform` | `npc:set_npc_position(pos)` |
| a physics object with a shell, a corpse | wakes the shell (for a corpse, the ragdoll), moves it | `obj:force_set_position(pos, true)` |

`GWP_ERROR_NOT_FOUND` — there is no such online object; `GWP_ERROR_INVALID_ARGUMENT` — `position == NULL` or non-finite numbers, the object is in an inventory; `GWP_ERROR_INVALID_STATE` — the actor is in a vehicle or at a stationary machine gun; `GWP_ERROR_NOT_SUPPORTED` — an object of another kind (a physics object without a shell, and so on). The object takes its AI vertex itself on the next update. Moving to another level and moving an offline object is `alife_teleport` of the [alife](../alife/#teleport-alife_teleport) group; the actor's transition to another level is `actor_change_level` (below).

**`actor_set_direction`** turns the actor's camera so that it looks along `dir` (yaw and pitch, roll — 0). The vector does not have to be a unit vector. The Lua method `set_actor_direction(yaw)` takes only the yaw, with the sign opposite to `dir:getH()`; here you do not need to compute the sign. `GWP_ERROR_INVALID_ARGUMENT` — `dir == NULL`, a vector with NaN or infinity, a zero or vertical vector (it has no yaw); `GWP_ERROR_INVALID_STATE` — there is no actor, or it is in a vehicle / at a machine gun (the vehicle then controls the camera).

## The actor's transition to another level

```c
GwpResult actor_change_level(const GwpPlugin* self, uint32_t game_vertex, uint32_t level_vertex,
    const float position[3], const float angles[3]);
GwpResult actor_change_level_to(const GwpPlugin* self, const char* level_name);
```

Since 2026-11-14. Moves the actor to another level — or to another place on its own — with an ordinary level change, like Lua's `game.jump_to_level`. The call only sends a request and returns at once; the change starts on the frame's next network update: autosave, `on_level_changing`, a new ALife load (`alife_on_start` with the reason `"level_change"`), and `level_on_start` of the new level. Do not call the function again until the change has passed.

- **`actor_change_level`** — to the game graph vertex `game_vertex` of any level (see `graph_vertex_*`). `level_vertex = GWP_INVALID_LEVEL_VERTEX` — the AI vertex of this game vertex (your own AI vertex must be a vertex of the same level: the engine will not check it before the level loads); `position = NULL` — the game vertex point; `angles = NULL` — `(0, 0, 0)`: the camera's yaw, pitch, and roll in radians. `GWP_ERROR_INVALID_ARGUMENT` — a bad game vertex, NaN or infinity in `position` / `angles`.
- **`actor_change_level_to`** — to the level `level_name` (a name from the game graph, `"l01_escape"`): to the game vertex of it that the graph path from the actor reaches first; if there is no path — to the nearest one. `GWP_ERROR_INVALID_ARGUMENT` — `level_name` is `NULL` or empty; `GWP_ERROR_NOT_FOUND` — there is no such level.
- Both: `GWP_ERROR_INVALID_STATE` — there is no level, game (ALife), or living actor.
- The plugin's state survives a level change as usual: timers without `GWP_TIMER_PERSISTENT` are reset, subscriptions stay.

```cpp
// An escort across levels (the E3 idea): when the scientist reaches the transition, we move
// the actor to the neighboring level. Step by step - with detailed comments.
#include "gwp/gwp.hpp"

static const GwpEngineApi* g_api = nullptr;
static const GwpPlugin* g_self = nullptr;

static void go_to_next_level()
{
    // These functions exist only in the new engine: on an old one - we do not call
    if (!GWP_API_HAS(g_api, actor_change_level_to))
        return;
    // Only a request: the change starts on the next frame. The result code
    // tells whether the request was accepted, not whether the change has passed.
    const GwpResult r = g_api->actor_change_level_to(g_self, "l02_garbage");
    if (r == GWP_ERROR_NOT_FOUND)
        g_api->log(g_self, GWP_LOG_ERROR, "no level l02_garbage in this game graph");
    // Then the plugin learns about the new level from level_on_start (and timers
    // without GWP_TIMER_PERSISTENT have already been reset by that moment)
}
```

## Explosion

```c
GwpResult object_explode(const GwpPlugin* self, GwpObjectId id);
```

Detonates an explosive online object — a grenade, a barrel, a canister (`obj:explode()` in Lua): the engine sends an explosion event in the name of the object itself with the ground normal under it, and the explosion itself (damage, effects, destruction) happens when the event is processed, on the nearest network update. The object must be lying in the world. `GWP_ERROR_NOT_FOUND` — there is no online object; `GWP_ERROR_INVALID_ARGUMENT` — the object does not explode or is in an inventory; `GWP_ERROR_INVALID_STATE` — it is already exploding.

## Weather

```c
uint32_t  weather_get(char* out, uint32_t cap);
GwpResult weather_set(const GwpPlugin* self, const char* name, int forced);
GwpResult weather_fx_start(const GwpPlugin* self, const char* name, float time_left);
GwpResult weather_fx_stop(const GwpPlugin* self);
int       weather_fx_playing(void);
float     weather_fx_time(void);
float     weather_rain_factor(void);
```

The mod's weather is chosen by the script `level_weathers.script` at every game hour change and on load. The weather set by `weather_set` holds **until the nearest hour change**. To make it hold longer, the plugin locks the cycle with `weather_lock` (see "[Weather lock](#weather-lock-and-the-weather_on_changed-event)") — you do not need to repeat `weather_set` on a timer.

- `weather_get` — the current weather (`level.get_weather()`); while an effect is playing — the effect name.
- `weather_set` — a weather cycle (a file from `environment\weathers`, `level.set_weather(name, forced)`): `forced = 1` switches at once, `0` transitions smoothly. While an effect is playing, the cycle is picked up after it (`forced` then has no effect). `GWP_ERROR_NOT_FOUND` — there is no such cycle, `GWP_ERROR_INVALID_ARGUMENT` — the name is `NULL` or empty (for an unknown name the engine only writes to the log, for an empty one it stops the game; here both cases are filtered out).
- `weather_fx_start` — a weather effect (`environment\weather_effects`: a blowout, a psi-storm, ...). `time_left = 0` — the whole effect (`level.set_weather_fx`); `time_left > 0` — continue an effect that has this many **game** seconds left (`level.start_weather_fx_from_time`; the engine runs an effect on a countdown, which is how the mod saves and restores it through `weather_fx_time`), at most 86400; a negative, non-numeric, or larger `time_left`, like an empty name, gives `GWP_ERROR_INVALID_ARGUMENT`. `GWP_ERROR_INVALID_STATE` — another effect is already playing (the engine would quietly return `false`), or the weather is not set up yet after loading, or the engine refused to start the effect; `GWP_ERROR_NOT_FOUND` — there is no such effect (the engine crashes on an unknown name).
- `weather_fx_stop` — stop the effect; `GWP_ERROR_INVALID_STATE` if it is not playing (without a check the engine would substitute stale weather).
- `weather_fx_playing` / `weather_fx_time` — whether an effect is playing and how many **game** seconds are **left** for it (`0` if it is not playing). The pair `weather_fx_time` → `weather_fx_start(name, time_left)` restores an effect after loading the same way `level_weathers.script` does.
- `weather_rain_factor` — the rain density of the current weather, `0..1` (`level.rain_factor()`).

### Weather lock and the weather_on_changed event

```c
GwpResult weather_lock(const GwpPlugin* self, const char* name, int forced);
GwpResult weather_unlock(const GwpPlugin* self);
uint32_t  weather_locked(char* out, uint32_t cap);
```

Presence check: `GWP_API_HAS(api, weather_locked)`.

At every hour change and on load, `level_weathers.script` chooses the weather itself. It sets a locked cycle **instead of** its own choice, so the weather holds until the lock is removed.

- `weather_lock` — sets the cycle at once, like `weather_set` (`forced = 1` — switch, `0` — smoothly; while an effect is playing, the cycle is picked up after it), and locks it. There is one lock for all plugins and Lua (`level.weather_lock`): another owner's lock gives `GWP_ERROR_ACCESS_DENIED`. You can re-lock your own lock to another cycle. `GWP_ERROR_NOT_FOUND` — there is no such cycle, `GWP_ERROR_INVALID_ARGUMENT` — the name is `NULL` or empty, `GWP_ERROR_INVALID_STATE` — there is no level.
- `weather_unlock` — remove your own lock. `GWP_ERROR_NOT_FOUND` — there is no lock, `GWP_ERROR_ACCESS_DENIED` — the lock is someone else's. The weather stays until the next `level_weathers` choice (the hour change).
- `weather_locked` — the locked cycle (a string by the group's rules), `0` — there is no lock.
- The lock survives a level change. It is removed automatically when the plugin stops (unload, crash, `plugin_reload`) and when a new game starts or a save loads: it is not written to the save, so lock again in `alife_on_start` / `level_on_start`.

The bus event `weather_on_changed(weather, previous, fx, cycle)` is sent by the engine once per frame if the weather name or the effect flag changed: `STRING` the weather (`weather_get`: the effect while it is playing), `STRING`/`NIL` the previous one (`NIL` — the level's first weather), `BOOL` whether an effect is playing, `STRING`/`NIL` the cycle under the effect. Setting the same cycle again does not produce the event.

```cpp
// An example: the "Seasons" plugin holds a winter cycle and watches weather changes.
#include <gwp/gwp.hpp>

class Seasons : public gwp::Plugin
{
    GwpResult on_init() override
    {
        // The lock is not saved in the save: we set it at every level start (new game, load, level
        // change - then it is already set, and a repeated lock by the same owner just confirms the cycle)
        subscribe("level_on_start", [this](const gwp::EventView&) { lock_winter(); });
        // The event is rare (a cycle change, the start and end of an effect): batch and throttle are not needed
        subscribe("weather_on_changed", [this](const gwp::EventView& event) {
            // argv: 0 - the weather now, 1 - the previous one or NIL, 2 - whether an effect is playing, 3 - the cycle under the effect
            if (event.boolean(2))
                log().info("weather effect {} started", event.string(0));
        });
        return GWP_OK;
    }

    void lock_winter()
    {
        const GwpEngineApi* a = api();
        if (!GWP_API_HAS(a, weather_lock))
            return; // the engine is older than the change: only weather_set, which holds until the hour change
        // forced = 1: switch at once, not by a smooth transition
        const GwpResult r = a->weather_lock(self(), "af3_dark_snow", 1);
        if (r == GWP_ERROR_ACCESS_DENIED)
        {
            char locked[64];
            a->weather_locked(locked, sizeof(locked)); // the cycle held by another addon
            log().info("weather is locked by another addon on {}", locked);
        }
    }
};

GWP_DEFINE_PLUGIN(Seasons)
```

## Writing the game time

```c
GwpResult game_time_advance(const GwpPlugin* self, uint64_t milliseconds);
GwpResult game_time_set_factor(const GwpPlugin* self, double factor);
```

- `game_time_advance` moves the game time forward by `milliseconds` (`level.change_game_time(days, hours, minutes)` in Lua: the sky and the ALife clock jump together), at most ten game years per call (`GWP_ERROR_INVALID_ARGUMENT`). Timers on game time fire at the nearest check, and the `level_on_frame` event comes as usual. Time does not go backward. The clock jumps at once, while the engine catches up the offline movement in steps — the same as after `level.change_game_time` (see "[Skipping time: catching up in steps](#skipping-time-catching-up-in-steps)").
  This is only the engine part. The mod scripts that skip time (sleep `ui_sleep_dialog`, fast travel `fast_travel`, `xr_effects`) also set `time_forwarded = true` on the blowout and psi-storm managers after `change_game_time` and call `level_weathers.get_weather_manager():forced_weather_change()` — otherwise a blowout may start at once and the weather changes smoothly. A plugin that cares about this must do the same through [`script_call`](../script/).
- `game_time_set_factor` — how many game seconds pass per real one (`level.set_time_factor`), `0 < factor <= 1e6`; any other value, NaN, or infinity gives `GWP_ERROR_INVALID_ARGUMENT`. To read the current factor use `game_time_factor` of the "[Timers](../timers/)" group; the absolute time is `game_time_ms` there too.

Both give `GWP_ERROR_INVALID_STATE` without a game (main menu, loading).

### Skipping time: catching up in steps

Sleep, anabiotic, fast travel, story `set_game_time` / `forward_game_time`, `level.change_game_time` in Lua, and `game_time_advance` move the game clock **at once**. Offline movement (squads and other offline objects on the game graph) goes not by the clock but by the **movement cursor**: after a jump the engine catches it up in steps from the old time to the new one. Without catching up, a squad would walk the whole path in one call and end up at its goal with no encounters on the way.

In order:

1. Right after the call the clock is already new (Lua and the plugin see the new time), and offline objects stand where they were before the jump.
2. On the nearest logic frame, before `level_on_frame` (or earlier — before a save or a level change), `alife_on_time_skip_begin(length ms, number of steps)` arrives.
3. A step: the cursor moves by `time_skip_step_s` game seconds (300 by default; at most `time_skip_max_steps` steps, a long skip takes a longer step). On every `time_skip_tick_steps`-th step and on the last one (the **tick step**), the engine calls the C++ update of every offline squad — goal choice and movement — without the class's Lua update and without the `alife_update_hook_*` hooks (see "[Offline update hook](../alife/#offline-update-hook-alife_update_hook_)"). Then it moves all offline objects up to the cursor. A squad that on the actor's level came closer than the online radius and can go online stops at the edge of the radius until the end of the skip. After that `alife_on_time_skip_step(step length ms, step number from 1, number of steps, tick step)` arrives.
4. After the last step — `alife_on_time_skip_end(length ms, steps done)` and the log line `* [alife] time skip ...`.

What the `alife_on_time_skip_step` handler sees:

- **The step clock.** Inside the handler (and in tick-step updates) the game time is the step cursor: `game_time_ms()`, `game.get_game_time()` in Lua, the engine clock. After the step the clock is final again. So arrival, waiting, and schedules that the plugin counts by game time inside the handler go the same way as in an ordinary game of the same length.
- The **positions** of offline objects are at the step cursor.
- The handler is called synchronously, outside passes over the ALife registries: you can spawn and remove objects (`alife_create`, `alife_release`, the "[Squads and smarts](../squads/)" group), and the next step sees the result.
- **Real time does not run during catch-up.** Timers on level time, `level_on_frame`, and everything the plugin counts by real time fire at most once per skip — after it. Timers on game time are not checked inside steps: they fire at the nearest ordinary check (once per frame), by the final clock. If the plugin needs work "along the way" of a skip, the step handler does it.

Outside steps — between the call and the first step and after the end — the clock is final, while offline positions lag behind to the cursor.

- **When.** By default (`time_skip_budget_ms = 0`) all steps go in one frame. With `time_skip_budget_ms = N` — N ms per frame, and ordinary frames (`level_on_frame`) with the final clock go between the parts.
- **Interruption.** A save and a level change first finish the remainder. The end of ALife (exit to the menu, loading a save) discards the remainder **without** `alife_on_time_skip_end`: reset your skip state on `alife_on_end` too.
- **No events.** A short jump (no longer than one step) and `time_skip_step_s = 0` (the fallback path) — the old single jump: no events, and offline objects walk the path at once. Do not expect every time change to be accompanied by events.
- **Settings** — the `[alife]` section of the file `configs/alife.ltx`; there are no console commands. `time_skip_step_s` (300 by default; `0` — turn catch-up off), `time_skip_max_steps` (288), `time_skip_tick_steps` (6), `time_skip_budget_ms` (0). The event schemas are in "[Event list](../events_list/)".

```cpp
#include <gwp/gwp.hpp>

// A "watch" plugin: once per game hour it checks offline squads near its points (its own logic, omitted here).
// In an ordinary game the check is started by level_on_frame by game time. During sleep a timer or level_on_frame
// would fire once for the whole night, after the skip - so the plugin also checks on the catch-up steps:
// there the clock shows the step time, and the squad positions are the positions of that step.
class Watch : public gwp::Plugin
{
    uint64_t m_next_check_ms = 0; // the game time of the next check; 0 - check at the first opportunity
    bool m_in_skip = false;       // a catch-up is going: between its parts level_on_frame sees the final clock

    GwpResult on_init() override
    {
        // The ordinary course: once per frame we look whether it is time. During catch-up (it can go in parts across
        // several frames) we skip the frame: the clock there is already final, but the positions are still at the cursor - the check
        // would count the whole skip at once
        subscribe("level_on_frame", [this](const gwp::EventView&) {
            if (!m_in_skip)
                poll();
        });
        subscribe("alife_on_time_skip_begin", [this](const gwp::EventView&) { m_in_skip = true; });
        // A catch-up step: game_time_ms() inside the handler is this step's time, so poll() will run
        // as many times as the game hours that would have passed in an ordinary game
        // The step arguments (number(0) - the length in ms, boolean(3) - the tick step, on which the engine updated the squads' goals)
        // are not needed by this plugin: the clock is enough for it
        subscribe("alife_on_time_skip_step", [this](const gwp::EventView&) {
            poll();
        });
        subscribe("alife_on_time_skip_end", [this](const gwp::EventView&) { m_in_skip = false; });
        // Exiting to the menu or loading interrupts the catch-up without alife_on_time_skip_end - we reset here too
        subscribe("alife_on_end", [this](const gwp::EventView&) {
            m_in_skip = false;
            m_next_check_ms = 0;
        });
        return GWP_OK;
    }

    void poll()
    {
        const uint64_t now = api()->game_time_ms(); // in a step - the step cursor, outside a step - the final clock
        if (now == 0 || now < m_next_check_ms)
            return; // there is no game, or the hour has not passed yet
        m_next_check_ms = now + 3600ull * 1000ull; // the next check - in a game hour
        check_patrols();
    }

    void check_patrols()
    {
        // alife_object_position / alife_squads_state here answer with the positions of the current step
    }
};

GWP_DEFINE_PLUGIN(Watch)
```

## Differences from Lua

| | Lua | Plugin API |
|---|---|---|
| a game graph vertex | `game_graph():vertex(id)` without an id check: a bad id is a read past the array bounds | `graph_vertex_*` check the id, a bad one gives "none" |
| a level by name | iterating `game_graph():levels()` | `level_id_by_name(name)` |
| the actor's direction | `set_actor_direction(-dir:getH())`, yaw only | `actor_set_direction(dir)`, yaw and pitch, the engine computes the sign |
| unknown weather | `set_weather` — a log line, `set_weather_fx` — the game crashes | `GWP_ERROR_NOT_FOUND` |
| an effect over an effect | `set_weather_fx` quietly returns `false` | `GWP_ERROR_INVALID_STATE` |
| moving time | days, hours, minutes | milliseconds; catching up offline movement in steps — the same for both |

## Example

A "night raid" plugin: on its own event it moves the time to the nearest midnight, sets fog, and turns the actor toward the goal. It first finds out where the goal is: a game graph vertex point and its level.

```cpp
#include <gwp/gwp.hpp>

#include <cmath>

class NightRaid : public gwp::Plugin
{
    GwpResult on_init() override
    {
        // Its own event: a Lua dialog or another plugin will send it, the argument is the goal's game vertex
        subscribe("night_raid_start", [this](const gwp::EventView& event) { start(event.integer(0)); });
        return GWP_OK;
    }

    void start(int64_t target_vertex)
    {
        const GwpEngineApi* a = api();
        // The goal must be on the current level: otherwise there is nothing to turn the actor toward
        const uint32_t vertex = static_cast<uint32_t>(target_vertex);
        if (a->graph_vertex_level_id(vertex) != a->level_current_id())
        {
            log().warn("night_raid: vertex {} is on another level", vertex);
            return;
        }

        // 1. Time: to the nearest midnight. level_time_parts (the level group) gives the hours and minutes now
        uint32_t parts[7] = {};
        if (a->level_time_parts(parts))
        {
            const uint64_t now_ms = ((parts[3] * 60ull + parts[4]) * 60ull + parts[5]) * 1000ull + parts[6];
            const uint64_t day_ms = 24ull * 60 * 60 * 1000;
            a->game_time_advance(self(), day_ms - now_ms); // the sky and the ALife clock jump together
        }

        // 2. Weather: a foggy cycle at once (forced = 1). The weather script will change it at the nearest hour -
        //    for a raid this is enough
        if (a->weather_set(self(), "af3_bright_foggy", 1) == GWP_ERROR_NOT_FOUND)
            log().warn("night_raid: no weather cycle af3_bright_foggy");

        // 3. Camera: from the actor to the vertex point. graph_vertex_position gives the world coordinates of its level
        float target[3], actor[3];
        if (a->graph_vertex_position(vertex, target) && a->object_position(a->actor_id(), actor))
        {
            const float dir[3] = { target[0] - actor[0], 0.f, target[2] - actor[2] }; // horizontal only
            a->actor_set_direction(self(), dir);
        }
    }
};

GWP_DEFINE_PLUGIN(NightRaid)
```

## Group functions

| Function | Thread | Description |
|---|---|---|
| `graph_vertex_count()` | main | the number of game graph vertices; 0 without a game |
| `graph_vertex_level_id(gv)` | main | the vertex's level; `-1` — a bad id |
| `graph_vertex_level_vertex(gv)` | main | the AI vertex of its level; `GWP_INVALID_LEVEL_VERTEX` — a bad id |
| `graph_vertex_position(gv, out)` | main | the vertex's point on its level; 0 — a bad id |
| `graph_vertex_by_level_vertex(lv)` | main | the game vertex of an AI vertex of the current level; `GWP_INVALID_GAME_VERTEX` — none |
| `level_name_by_id(id, out, cap)` | main | the level name; the full length, 0 — no level |
| `level_id_by_name(name)` | main | the level id; `-1` — none |
| `level_current_id()` | main | the current level's id; `-1` without a level |
| `object_teleport(self, id, pos)` | main | move an online object on the current level |
| `actor_set_direction(self, dir)` | main | turn the actor's camera along a vector |
| `object_explode(self, id)` | main | detonate an explosive object |
| `actor_change_level(self, gv, lv, pos, angles)` | main | move the actor to a game vertex of any level |
| `actor_change_level_to(self, level_name)` | main | move the actor to a level by name |
| `weather_get(out, cap)` | main | the current weather (or effect) |
| `weather_set(self, name, forced)` | main | a weather cycle |
| `weather_fx_start(self, name, time_left)` | main | start a weather effect (whole or with the remaining time) |
| `weather_fx_stop(self)` | main | stop a weather effect |
| `weather_fx_playing()` | main | whether an effect is playing |
| `weather_fx_time()` | main | game seconds until the effect ends |
| `weather_rain_factor()` | main | the rain density, 0..1 |
| `weather_lock(self, name, forced)` | main | set and lock a weather cycle against `level_weathers` |
| `weather_unlock(self)` | main | remove your own weather lock |
| `weather_locked(out, cap)` | main | the locked cycle; 0 — there is no lock |
| `game_time_advance(self, ms)` | main | move the game time forward |
| `game_time_set_factor(self, factor)` | main | the game time factor |

The functions are at the end of `GwpEngineApi`, version 0.1. Check for their presence like this: the group as a whole — `GWP_API_HAS(api, game_time_set_factor)`; the weather lock — `GWP_API_HAS(api, weather_locked)`; the actor's transition to another level — `GWP_API_HAS(api, actor_change_level_to)` (see "[Versions and compatibility](../versioning/)").
