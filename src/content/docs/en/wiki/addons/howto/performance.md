---
title: "How to: a fast addon"
description: "What costs frames in a Lua addon, how to call heavy code less often and how to measure its cost. A short list of rules is in \"How do I avoid FPS drops?\"."
sidebar:
  label: "Addon performance"
  order: 78
importedUpdated: 2026-11-20
---

What costs frames in a Lua addon, how to call heavy code less often and how to measure its cost. A short list of rules is in "[How do I avoid FPS drops?](../lua_events/#how-do-i-avoid-dropping-fps)".

## What is the most expensive thing in an addon?

Code that is called often: its cost is multiplied by the number of calls. For event frequency, see the "[Event list](../../../plugins/api/events_list/)".

| Where the code is | How often |
|---|---|
| `level_on_frame`, `actor_on_frame` | every frame |
| `actor_on_update`, `actor_on_update_fast`, `actor_on_update_slow` | about 5 times per second: the actor binder is throttled (`npc_perf_binder_near_interval_ms`, 180 ms) |
| `on_key_hold` | every frame while the key is held |
| `monster_on_update` | for **every** monster every 100-250 ms |
| `npc_on_update` | for **every** live NPC about 0.8 / 1.5 / 3.5 s, depending on the distance to the actor |
| condlist conditions, object binders | often, for many objects at once |
| a hook on a base game function | on every call of the function: a protected `before` / `after` ~30 ns, `around` ~150 ns on top of the code itself |

- The call of a subscriber itself is cheap. What is expensive is what the handler does: iterating over objects, reading configs, building strings, new tables on every call.
- Rare events (`npc_on_death_callback`, `actor_on_item_take`, timers) need no saving.

More: [Protected callback calls: the cost](../../lua/#protected-callback-calls).

## How do I call a frame handler less often?

The third argument of `RegisterScriptCallback` is "not more often than once per this many milliseconds" (real time). Subscribing the same function again changes only the interval.

```lua
-- gamedata\scripts\my_hud_main.script
local function on_update()
  -- a HUD bar: updating 4 times per second is enough for the eye
  update_bar()
end

function on_game_start()
  -- not more often than once per 250 ms instead of every frame
  RegisterScriptCallback("actor_on_update", on_update, 250)
end
```

- Do not count time with the second argument (the frame delta): with an interval it shows only the last frame. If you need the elapsed interval, store the `time_global()` of the previous call.

More: [How do I react to a game event?](../lua_events/#how-do-i-react-to-a-game-event)

## What can replace a "once per N seconds" check?

A repeating `timer_bus` timer: the engine counts the time itself and sends an event, and Lua is not called every frame. `REAL_TIME` is level seconds without pause. Without the flag, it is game time.

```lua
-- gamedata\scripts\my_scan_main.script
-- the "<owner>/<name>" key and the event carry the addon prefix
local TIMER_KEY = "my_scan/tick"
local TIMER_EVENT = "my_scan_on_tick"

local function on_tick(name, key)
  scan_nearby()                    -- a heavy check once per 2 s
end

local function on_first_update()
  -- the timer is already running (re-entering the level) - do not start it
  if timer_bus.remaining(TIMER_KEY) == nil then
    -- in 2 s, then every 2 s, by level time
    timer_bus.start(TIMER_KEY, TIMER_EVENT, 2, 2, timer_bus.REAL_TIME)
  end
end

function on_game_start()
  event_bus.declare(TIMER_EVENT, "ss")  -- arguments: name, key
  RegisterScriptCallback(TIMER_EVENT, on_tick)
  RegisterScriptCallback("actor_on_first_update", on_first_update)
end
```

- A timer can be started only in a game: in `on_game_start`, `timer_bus.start` returns `false`, so use `actor_on_first_update`.
- The list of timers is the console command `timer_list`.

More: [Lua API: the timer_bus table](../../../plugins/api/timers/#lua-api-the-timer_bus-table).

## How do I spread heavy work over several frames?

Process a portion per call: N objects, then continue from the same place on the next call. The work is the same, but there is no spike in one frame.

```lua
local ids = {}       -- ids to check (filled by events, see below)
local cursor = 1     -- which id to continue from
local BATCH = 20     -- how many ids per call

local function on_update()
  local n = #ids
  for _ = 1, math.min(BATCH, n) do
    if cursor > n then
      cursor = 1     -- reached the end of the list - go around
    end
    check_object(ids[cursor])
    cursor = cursor + 1
  end
end
```

- When you remove an id from the list, shift `cursor` or rebuild the whole list in a rare event, not on every call.

## How do I avoid iterating over all game objects?

Do not walk `alife_object(id)` from 1 to 65534 in a frequent callback. Keep your own list: add an object when it appears, remove it when it disappears.

```lua
local online = {}    -- ids of online NPCs -> true

local function on_spawn(npc, se_npc)
  online[npc:id()] = true
end

local function on_destroy(npc)
  online[npc:id()] = nil
end

function on_game_start()
  RegisterScriptCallback("npc_on_net_spawn", on_spawn)
  RegisterScriptCallback("npc_on_net_destroy", on_destroy)
end
```

- The same goes for items and the inventory: use the `actor_on_item_take` event instead of checking the inventory every frame.
- A file list (`getFS():file_list_open_ex(...)`) and a walk over all config sections (`section_for_each`) should be done once in `on_game_start`, with the result stored in a local module table.

## How do I avoid reading a config on every call?

`ini_file(path)` parses the file anew on every call. Create the object once or take a shared one via `utils.ini_cached(path)`. Read frequently needed values in `on_game_start`.

```lua
-- gamedata\scripts\my_scan_main.script
local radius = 30    -- default value

function on_game_start()
  -- one object per path for the whole game: the file is parsed once
  local ini = utils.ini_cached("my_scan.ltx")
  -- r_float_ex of ini objects remembers the value it has read
  radius = ini:r_float_ex("settings", "radius") or radius
end
```

- `utils.ini_cached` is only for files that the game does not write during play, and without `w_*`: the object is shared by everyone who took it.
- The Lua state is created anew on a new game and on a load, and the module's local tables go with it, so there are no stale values.

## How do I avoid wasting time on the debug log?

`utils.debug` writes a line only with the `-logs` (or `-dbgdev`) launch key, but the arguments are always evaluated. Compute expensive arguments (table walks, `string.format` of large data) under a check.

```lua
if utils.debug_enabled() then
  -- dump_state() builds a long string: only when the log is on
  utils.debug("[addon:my_scan] state %s", dump_state())
end
```

## How do I find out how much my event handler costs?

The `-actor_binder_profile` launch key: every 5 seconds a table goes to the log with the time of each subscriber of `actor_on_update`, `actor_on_update_fast`, `actor_on_update_slow`, `npc_on_hit_callback`, `npc_on_death_callback`, `squad_on_update`, `smart_terrain_on_update`.

```
[LUA]  actor binder Lua profile (top=<N>) use -actor_binder_profile
[LUA]    callback_hnd/actor_on_update/anon@<файл>:<строка> total=<мс>ms calls=<число> avg=<мкс>mks
```

- `anon@<file>:<line>` shows where the handler function is declared: look for your file. `total` and `calls` accumulate from the start of the run, so compare `avg`.
- How often any event is sent is shown by the console command `event_list`, in the send count column.
- The time of **all** event bus subscribers by addon (any events, Lua and plugins) is shown by the console command `addon_perf 1`, then `addon_perf_report`. The owner of a Lua handler is the addon of the file where the function is declared. `base` means the game scripts. For details, see "[Addon time on the bus: addon_perf](../../lua_api/#addon-time-on-the-bus-addon_perf)".

```
addon_perf 1               - turn measuring on (0 - turn off; "on" is also accepted). Not saved in user.ltx
addon_perf_report          - report: totals by owner and the 20 slowest rows
addon_perf_report 50       - the same, but the 50 slowest rows
addon_perf_report reset    - reset the counters (the log shows "* [addon_perf] the counters are reset")
```

Without measuring turned on, the report prints `* [addon_perf] no data: switch the measuring on with addon_perf 1`. The `draw` time of ImGui tools goes into the report as a row `imgui:<id>`.

```
* [addon_perf] by owner, ms since addon_perf 1 / reset: owner | total | lua | native | zone | calls
  my_addon                              35.20      30.10       5.10       0.00       1840
* [addon_perf] the 20 slowest rows: owner | kind | event or zone | ms | calls | avg ms | max ms
  my_addon                         lua    actor_on_update                               30.10       1200    0.025    0.410
```

## How do I measure my own function?

Wrap the code in `npc_update_profile_begin` / `npc_update_profile_end` (functions of `_g.script`) and run the game with `-npc_update_profile`: every 5 seconds the log has a line with your name. Without the key the wrapper costs almost nothing: `begin` returns `nil` at once.

```lua
local function scan_nearby()
  -- the row name in the report: with the addon prefix
  local prof = npc_update_profile_begin("my_scan/scan_nearby")
  -- ... heavy work ...
  npc_update_profile_end(prof)
end
```

```
[LUA]  npc update profile top=<N>
[LUA]    my_scan/scan_nearby total=<мс>ms calls=<число> avg=<мкс>mks
```

- A one-off measurement without the key is the engine's `profile_timer()`: `t:start()`, `t:stop()`, `t:time()` - microseconds.

## How do I find slow Lua code without changing it?

The built-in Lua profiler (from OpenXRay) is a set of console commands. The sampling mode shows where Lua spends the most time, and it disturbs the game less than the hook mode.

```
lua_profiler_start_sampling_mode
  start sampling (the argument is the sampling interval, 10 by default)
lua_profiler_log 30
  the 30 most frequent places to the log, lines with [P]
lua_profiler_save
  report to appdata\logs\<...>_sampling_profile.perf
lua_profiler_stop
  stop; lua_profiler_reset - reset
```

- `lua_profiler_start` without an argument is the hook mode: time and call count by function, but it slows down every call itself, so compare shares, not absolute milliseconds. With the `-lua_profiler` launch key (hook mode) or `-lua_sampling_profiler`, the profiler starts together with Lua.
- The temporary diagnostic variable `npc_perf_lua_spike_us <µs>` (not saved): a Lua call from the engine that takes longer than the threshold is written to the log as a `! [lua-spike]` line. For an event handler it includes `fn=<file>:<line>`. `0` turns it off.
- `-npc_cpp_profile` measures the engine and NPC logic (evaluators, actions, binders), with a report every 5 s too: it is needed if the addon adds logic schemes.

More: [Profiling](../../../plugins/api/console/#profiling).

## What if Lua is not enough?

If after all the tricks the handler is still noticeable in measurements (large data volumes, work on every NPC every frame), move the hot part into a C++ plugin and leave Lua for logic and the interface.

More: [When do I need a plugin, and when is Lua enough?](../plugins/#when-do-i-need-a-plugin-and-when-is-lua-enough)