---
title: "How to: events, timers, saves, and debugging"
description: "Short answers about subscribing to game events, timers, addon data in the save, performance, and Lua debugging. The entry point, hooks, conditions, binders, and quests are in \"How to:…"
sidebar:
  label: "Events, timers, saves, and debugging"
  order: 88
importedUpdated: 2026-11-20
---

The entry point, hooks, conditions, binders, and quests are in "[How to: Lua mechanics](../lua_gameplay/)".

## How do I react to a game event?

Use `RegisterScriptCallback(<событие>, fn)` in `on_game_start` of your module — the same as in base game scripts. The subscription goes next to the base game's subscriptions, and the base game script does not change.

```lua
-- gamedata\scripts\my_mech_main.script
local function on_death(victim, who)             -- who can be nil
  if who and who:id() == db.actor:id() then
    utils.debug("[addon:my_mech] the actor killed %s", victim:section())
  end
end

function on_game_start()
  -- a stalker's death
  RegisterScriptCallback("npc_on_death_callback", on_death)
  -- a mutant's death, the same arguments
  RegisterScriptCallback("monster_on_death_callback", on_death)
end
```

- Subscriptions live until the end of the Lua state (a new game, a load) and are removed automatically; subscribing the same function again does not create a second subscription.
- An error in a handler does not disturb the game or other subscribers: the log gets the line `! Script callback [<событие>] failed: ...`.
- Event names and arguments are in the "Schema" column in the event list.
- Events for quests are a smart terrain attack, a faction leader's death, the start and end of an emission, a trade deal, and a service squad (trader) at a smart terrain: "[Events for quests](../../lua_api/#events-for-quests-smart-terrain-attack-leader-death-surge-deal)".

More: [Events](../../lua/#events), [Event list](../../../plugins/api/events_list/).

## How do I subscribe once, or only to a specific NPC?

`event_bus.subscribe(name, fn, options)`: `once = true` — remove after the first call, `object = npc` — only dispatches where the first argument is this object, `priority = N` — the call order (see below). It returns a subscription id for `event_bus.unsubscribe(id)`.

`priority = N` is a number, and a fractional one is rounded down to an integer. Among the event's **Lua subscribers**, a bigger number goes earlier, equal ones go in subscription order, and the default is `0`. Plugins are called after all Lua subscribers anyway. Subscribing the same function again with a different `priority` moves it to the new place (and a repeated `RegisterScriptCallback` — with only a number — resets the priority to `0`).

```lua
-- an event with a result: the last writer wins. Our handler
-- must see the outcome of the other Lua subscribers, so the priority is low
event_bus.subscribe("actor_on_before_hit", function(hit, bone, flags)
  if flags.ret_value == false then
    utils.debug("[addon:my_mech] hit cancelled by another script")
  end
end, { priority = -100 })
```

```lua
-- the first hit on this NPC; the subscription is removed by itself both after the hit
-- and if the NPC goes offline
local function watch_first_hit(npc)
  -- nil - the object is no longer online, there is no subscription
  return event_bus.subscribe("npc_on_hit_callback",
    function(victim, amount, dir, who)
      utils.debug("[addon:my_mech] first hit of %s", victim:name())
    end,
    { object = npc, once = true })
end
```

More: [Lua API: the event_bus table](../../../plugins/api/events/#lua-api-the-event_bus-table).

## How do I declare and send my own event?

Declare the event with an argument schema (`event_bus.declare`) and send it with `SendScriptCallback`. Other addons and plugins subscribe to it like to any event.

```lua
function on_game_start()
  -- "Ns": a number and a string. Without a declaration, a subscription writes
  -- "subscription of undeclared event" to the log
  event_bus.declare("my_mech_on_scan", "Ns")
end

local function do_scan()
  -- collect expensive arguments only if someone listens to the event
  if event_bus.has_subscribers("my_mech_on_scan") then
    SendScriptCallback("my_mech_on_scan", 42, "zone_a")
  end
end
```

- Start the event name with `<id аддона>_`. Schema codes: `N` number, `I` integer, `s` string, `b` boolean, `o` object, `t` table, `?` after a code — can be `nil`.

More: [Schema in Lua: event_bus.declare](../../../plugins/api/events/#schema-in-lua-event_busdeclare-and-event_busschema).

## How do I run code after N seconds?

`CreateTimeEvent(ev_id, act_id, секунды, fn, ...)` works by the level's real time and does not go into the save. If the function returned `true`, the event is removed; otherwise it is called again every frame.

```lua
-- after 5 seconds, one message to the log; extra arguments are passed to the function
CreateTimeEvent("my_mech", "hello", 5, function(name)
  utils.debug("[addon:my_mech] hello, %s", name)
  return true                                    -- true - do not call anymore
end, "stalker")
```

- A repeat with the same `ev_id` / `act_id` while the event is alive is ignored; to remove it, use `RemoveTimeEvent("my_mech", "hello")`.
- An error in the function removes this event, and the others go on; the log has `! [addon:<id>] time event [...] ... failed:`.

More: [Errors](../../lua/#errors) (`CreateTimeEvent` timers), [Comparison with CreateTimeEvent](../../../plugins/api/timers/#comparison-with-createtimeevent).

## How do I make a timer that survives saving?

Use `timer_bus.start(key, event, секунды, period, flags)` with the `timer_bus.PERSISTENT` flag: it runs on game time, is stored in the save, and sends an event when it expires. Set it when the game is already running (`actor_on_first_update`): in `on_game_start` it returns `false`.

```lua
-- "<owner>/<name>": the owner is the addon id
local TIMER_KEY = "my_mech/visitor"
local TIMER_EVENT = "my_mech_on_timer"

-- name - "visitor", key - the whole key
local function on_timer(name, key)
  if key == TIMER_KEY then
    utils.debug("[addon:my_mech] two game hours passed")
  end
end

local function on_first_update()
  -- no timer: it did not come back from the save - set it
  if timer_bus.remaining(TIMER_KEY) == nil then
    -- period nil - one-shot
    timer_bus.start(TIMER_KEY, TIMER_EVENT, 7200, nil, timer_bus.PERSISTENT)
  end
end

function on_game_start()
  -- the timer event's arguments: name, key
  event_bus.declare(TIMER_EVENT, "ss")
  RegisterScriptCallback(TIMER_EVENT, on_timer)
  RegisterScriptCallback("actor_on_first_update", on_first_update)
end
```

- For level time instead of game time, use the `timer_bus.REAL_TIME` flag. The timer list is the console command `timer_list`.
- To stop a timer, use `timer_bus.stop(key)` (`true` if it existed); all of an addon's timers are `timer_bus.list("my_mech/")`.

It is simpler with the `addons.timer` facade: the key is `"<id аддона>/<имя>"`, the base game makes the event, its declaration, and the subscription itself, and `addon_reload` removes the addon's handlers and non-persistent timers. The same timer as above:

```lua
-- we set the handler in on_load: a persistent timer from the save can
-- fire earlier than on_game_start arrives
function on_load(ctx)
  -- name - "visitor" (the name without the addon prefix)
  addons.timer.on("visitor", function(name)
    -- in the log (with -logs): [addon:my_mech] two game hours passed
    utils.debug("[addon:my_mech] two game hours passed")
  end)
  RegisterScriptCallback("actor_on_first_update", function()
    -- the timer came back from the save - do not set it again
    if addons.timer.remaining("visitor") == nil then
      -- 7200 game seconds, persistent - written to the save
      addons.timer.start("visitor", 7200, {persistent = true})
    end
  end)
end
```

More: [Lua API: the timer_bus table](../../../plugins/api/timers/#lua-api-the-timer_bus-table), [Addon timers: addons.timer](../../lua_api/#addon-timers-addonstimer).

## How do I save an addon's data in the save?

Use the events `save_state(m_data)` and `load_state(m_data)`: `m_data` is a shared table of all scripts, and your key in it is the addon id. Time (`CTime`) is an engine userdata: it is written to the save through `utils.CTime_to_table` and read with `utils.CTime_from_table`.

```lua
local state = { kills = 0, started_at = nil }    -- started_at - a CTime or nil

function on_game_start()
  RegisterScriptCallback("save_state", function(m_data)
    -- key = the addon id: do not overwrite someone else's data
    m_data.my_mech = {
      kills = state.kills,
      started_at = state.started_at
        and utils.CTime_to_table(state.started_at) or nil
    }
  end)
  RegisterScriptCallback("load_state", function(m_data)
    local d = m_data.my_mech or {}               -- a save without the addon - there is no data
    state.kills = d.kills or 0
    state.started_at = d.started_at
      and utils.CTime_from_table(d.started_at) or nil
  end)
end
```

- Write only numbers, strings, booleans, and tables of them: a value the save cannot write is dropped with an error in the log (`m_data[<ключ>] cannot be saved`).
- If the addon is turned off, its key stays in the save and nobody reads it; the save loads.

The data format will change between addon versions — use `addons.state(id, opts)`: the base game stores the addon's block with a format version, calls `migrate` for an old save, and does not lose data if the migration fails.

```lua
local st -- the addon's save object, one per Lua state

function on_load(ctx)
  st = addons.state(ctx.id, {
    version = 1,                                 -- the data FORMAT version, not the addon's
    default = {kills = 0},                       -- a new game or a save without the addon's block
  })
end

local function on_death(victim, who)
  if who and who:id() == db.actor:id() then
    -- take data() every time: after a save load it is a different table
    local data = st:data()
    data.kills = data.kills + 1
    -- in the log (with -logs): [addon:my_mech] kills: 3
    utils.debug("[addon:my_mech] kills: %d", data.kills)
  end
end

function on_game_start()
  RegisterScriptCallback("npc_on_death_callback", on_death)
end
```

More: [What an addon leaves in the save](../../saves/#what-an-addon-leaves-in-a-save), [Saving an addon in the save](../../lua_api/#addon-data-in-the-save).

## How do I store data by object ids?

A `[id] = данные` table under your own save key, plus a subscription to `on_save_objects_skipped`: if objects of a turned-off addon are skipped on load, their ids are freed and may go to new objects — such records must be deleted.

```lua
local marks = {}                                 -- [object id] = data

function on_game_start()
  RegisterScriptCallback("on_save_objects_skipped", function(skipped)
    -- skipped = { [id] = section }; do not modify the table
    for id in pairs(skipped) do
      marks[id] = nil
    end
  end)
  RegisterScriptCallback("save_state", function(m_data)
    m_data.my_mech_marks = marks
  end)
  RegisterScriptCallback("load_state", function(m_data)
    marks = m_data.my_mech_marks or {}
  end)
end
```

More: [Addon's own data by object ids](../../saves/#your-addons-own-data-by-object-id).

## How do I avoid dropping FPS?

- Do not do heavy work every frame. `level_on_frame` and `actor_on_frame` run every frame, and `actor_on_update` about 5 times per second (the actor binder is throttled, ~180 ms), but its handler is also called constantly — add throttling: `RegisterScriptCallback("actor_on_update", fn, 500)` (no more than once per 500 ms). Only things that follow the camera need every frame — `actor_on_frame` ("[Every frame: actor_on_frame](../../lua_api/#every-frame-actor_on_frame)").
- For "once every N seconds", a timer (`timer_bus` with `period`) is better than checking time in a per-frame event.
- Cond list conditions and object binders are called often — only cheap checks, no iterating over objects.
- A hook costs time: a protected `before` / `after` is ~30 ns, and `around` is ~150 ns per call. For a function the game calls thousands of times per frame, there is `opts.unsafe = true` (no protection: a hook error becomes an error of the function).
- Collect expensive arguments for the log only if the log is on: `if utils.debug_enabled() then ... end`.

More: [Protected callback calls: the cost](../../lua/#protected-callback-calls), [Hooks](../../lua_api/#hooks).

## How do I debug a Lua addon?

Write to the log with `utils.debug(...)` (visible when launched with `-logs`) and `utils.warn(...)`, starting the line with `[addon:<id>]`. The log is `GlobalWar\appdata\logs\openxray_<пользователь>.log`; it holds several launches, so read from the last `========== Game started: ...` line.

```bat
rem a folder with addons in development + debug log
xrEngine.exe -addon_dir "D:\work\my_addons" -logs
```

| What to check | With what |
|---|---|
| the addon is loaded, the Lua part is `loaded` | the console command `addon_list`; in the log `* [addons] Lua entries: N of M loaded` |
| conditions, effects, binders are accepted | `addons.list_registrations()` (from code or through `run_string`) — each record has `state` and `reason`; a refusal is immediately visible as a warning in the log |
| hooks are in place | `addons.list_hooks("<цель>")` |
| timers | the console command `timer_list` |
| events and subscribers | the console command `event_list` |

- You can call your own function from the console: `run_string my_mech_main.debug_dump()` (only in builds without `MASTER_GOLD`, see "[How do I run Lua from the console?](../console/#how-do-i-run-lua-from-the-console)").
- The `-addon_debug` key gives verbose addon loader messages.

More: [Where to look](../../troubleshooting/#where-to-look), [Console commands](../../troubleshooting/#console-commands).

## How do I reload Lua without restarting the game?

Use the console command `addon_reload <id>` — in the menu and in a session, in development mode: an addon from `-addon_dir`, with `trust = local`, or the game launched with `-addon_debug`. All the addon's registrations and subscriptions are removed, modules are loaded from files again, `on_load` and (in a session) `on_game_start` run again, and `save_state` data is carried over.

- Configs, XML, strings, and textures are not reloaded — only a game restart does that. New files added after launch are not visible.
- Old code stays where it is held: object binders, open windows, `local` copies of functions in other people's scripts — until a save is loaded.

More: [Reloading an addon: addon_reload](../../lua/#reloading-an-addon-addon_reload).

## What happens if my code has an error?

The game does not crash: the engine catches the error, writes it to the log with a stack and the `[addon:<id>]` tag, and goes on.

| Where the error is | What happens |
|---|---|
| `on_load` | the addon is `failed` in this Lua state, and everything it managed to register is removed |
| the module's `on_game_start` | the addon is `failed`, the other modules and the game go on |
| a hook, condition, effect, binder, button, tab, option callback | a safe value (a condition — `false`, a hook — the call without it), the addon keeps working |
| an event handler | the line `Script callback [...] failed`, the other subscribers receive the event |
| a `CreateTimeEvent` function | the event is removed after the first error |
| file syntax | the module does not load; the error is in the log above the `no module` line |

- Not protected: logic schemes (`register_scheme`), option fields `get_value` / `default` / `precondition`, hooks with `unsafe = true`, and `on_game_start` of an addon script that **replaces** a base game script.
- With the `-fatal` key, the game stops on a timer error, as before.

More: [Errors](../../lua/#errors), [Protected callback calls](../../lua/#protected-callback-calls).
