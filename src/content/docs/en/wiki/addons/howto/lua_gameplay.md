---
title: "How to: Lua mechanics"
description: "Short answers about an addon's Lua part: the entry point, hooks on base game functions, logic conditions and effects, binds, binders, quests. Events, timers, saves, and debugging are in \"How to:…"
sidebar:
  label: "Lua mechanics"
  order: 86
importedUpdated: 2026-11-20
---

Events, timers, saves, and debugging are in "[How to: events, timers, saves, and debugging](../lua_events/)". A complete working sample is the addon [`gwd_quests`](https://github.com/Global-War-Addons/gwd_quests) (`addons_gwd\gwd_quests`): an example of quests in addons.

## How do I make a minimal Lua addon?

You need an `addon.ltx` with `api_min` and a `[lua]` section, and an entry point module with an `on_load(ctx)` function. Name the module `<id аддона>_...`: a script with a base game script's name would replace it entirely.

```
D:\work\my_addons\my_mech\
  addon.ltx
  gamedata\scripts\my_mech_main.script
```

```ini
; addon.ltx
[addon]
id      = my_mech
version = 0.1.0
type    = script       ; gameplay in Lua
api_min = 0.1.0        ; the addon has code - the minimum Addons API version is needed
[lua]
entry   = my_mech_main ; gamedata\scripts\my_mech_main.script
```

```lua
-- gamedata\scripts\my_mech_main.script
-- on_load: in every new Lua state (main menu, session start or load),
-- before the menu, settings, and PDA
function on_load(ctx)
  -- visible in the log when launched with -logs
  utils.debug("[addon:%s] on_load %s", ctx.id, ctx.version)
end

-- on_game_start: on session start or load - the world is already being created,
-- subscriptions to game events go here
function on_game_start()
  RegisterScriptCallback("actor_on_first_update", function()
    utils.debug("[addon:my_mech] the actor is on the level")
  end)
end
```

- Launch in development: `xrEngine.exe -addon_dir "D:\work\my_addons"`; to check, use the console command `addon_list`: the addon is `active`, `lua=my_mech_main`.
- `api_min` is needed only for addons with code; do not set it for an addon with only textures and DLTX.

More: [Entry point: \[lua\] entry](../../lua/#entry-point-lua-entry), [Recipe 3](../../recipes/#recipe-3-a-lua-mechanic-with-an-option-and-saving).

## What do I do in on_load, and what in on_game_start?

| | `on_load(ctx)` | `on_game_start()` |
|---|---|---|
| when | every Lua state, including the main menu | only session start or load |
| world | none: `alife()` is `nil`, no actor | being created; the actor appears by `actor_on_first_update` |
| what to do | registrations: buttons, tabs, options, hooks, conditions, effects, binds | subscriptions to game events |

- Both functions are called in a protected way: an error does not close the game, and the addon is marked `failed`; on an error in `on_load`, everything it managed to register is removed.
- Registrations live until the end of the Lua state; you do not need to remove them — in a new state, `on_load` is called again.

More: [Entry point module functions](../../lua/#functions-of-the-entry-point-module); for the order of steps from `on_load` to `on_game_start`, see "[How the game builds addons](../../pipeline/#lua-state-with-addons)" (and "[Session start and saves](../../pipeline/#session-start-and-saves)").

## How do I change a base game function without copying its script?

With a hook. `addons.hook_before` runs code before the call, `addons.hook_after` after it (you can replace the result), and `addons.hook` wraps it: you decide whether to call the original function through `next`. The target is the string `"модуль.функция"` or `"модуль.Класс.метод"`.

```lua
function on_load(ctx)
  -- before: fn(...) receives the call arguments; the result of fn is discarded
  addons.hook_before("xr_effects.give_actor", function(actor, npc, params)
    utils.debug("[addon:my_mech] give_actor: %s", params and params[1])
  end)

  -- after: fn(result, ...); if it returns a non-nil value, it replaces
  -- the first result
  addons.hook_after("xr_conditions.is_day", function(result, actor, npc)
    return nil                                   -- nil - the result stays as it was
  end)

  -- around: fn(next, ...); next(...) calls the next link
  -- (at the end - the original function)
  addons.hook("xr_conditions.is_day", function(next, actor, npc)
    if level.rain_factor() > 0.5 then
      -- in a downpour there is no "day" for the logic; the original function is not called
      return false
    end
    return next(actor, npc)
  end)
end
```

- Hooks of several addons on one function work together; the order is `opts.order` (smaller — outer).
- References saved before the hook are not intercepted: `local f = module.func` and functions already passed to `RegisterScriptCallback`.
- Do not copy a whole base game script into an addon: the copy has to be merged with other addons and carried over to every game version.

More: [Hooks](../../lua_api/#hooks); the sample is `GlobalWar\addons\tests\test_hooks`.

## How do I replace a base game function entirely?

`addons.hook(target, fn, { replace = true })`: the hook takes the place of the original function and gets it as `next` — you can call it or not. Of several `replace` on one target, one works (with the bigger `order`), and the log has a conflict with the owners' names. So a regular `around` without `replace` is usually enough.

```lua
-- my_lib.calc_price - a function of another addon's or the base game's module (an example)
addons.hook("my_lib.calc_price", function(next, item, base)
  -- your own formula; we do not call the original
  return math.floor(base * 1.5)
end, { replace = true })
```

More: [Hooks: opts](../../lua_api/#hooks).

## What happens if my hook crashes?

An addon hook is called in a protected way: the error is written to the log as `! [addon:<id>] <вид> hook on '<цель>' (...) failed:` with a stack, and the function keeps working — `before` as without the hook, `after` with the previous result, `around` / `replace` call the next link with the original arguments (or return what `next` already returned). An error from inside `next` (in the base game itself) is not a hook error; it goes on as usual.

```lua
addons.hook("xr_effects.give_actor", function(next, actor, npc, params)
  -- only if you really need to catch a base game error
  local ok, res = pcall(next, actor, npc, params)
  if not ok then
    utils.warn("[addon:my_mech] give_actor failed")
    -- rethrow: the text and stack do not change
    error(res, 0)
  end
  return res
end)
```

- The project rule for mod scripts is no `pcall`; the engine protects addon callbacks. The example above is only for when a base game error must be handled.
- The first 3 errors of one hook are written in full, then a counter (the 10th, 100th...). The addon is not marked and not removed.

More: [Protected callback calls](../../lua/#protected-callback-calls).

## How do I add my own condition or effect for the logic?

Use `addons.register_condition` / `addons.register_effect` in `on_load`: the function goes into `xr_conditions` / `xr_effects`, and you can write it in the cond lists of any configs — NPC logic, quests, dialogs.

```lua
function on_load(ctx)
  -- {=my_mech_is_rainy} / {!my_mech_is_rainy}; fn(actor, npc, params) -> bool
  addons.register_condition("my_mech_is_rainy", function(actor, npc, params)
    return level.rain_factor() > 0.1
  end)
  -- %=my_mech_pay(500)%; params - an array of arguments from the parentheses
  -- (numbers arrive as numbers, the rest as strings)
  addons.register_effect("my_mech_pay", function(actor, npc, params)
    db.actor:give_money(tonumber(params and params[1]) or 0)
  end)
end
```

```ini
; a cond list in a quest section (a DLTX patch of misc\task_manager.ltx):
; {condition} %effect%
on_complete = {=my_mech_is_rainy} %=my_mech_pay(500)%
```

- Start names with `<id аддона>_`. A base game name cannot be replaced by registration — use the hook `addons.hook("xr_conditions.<имя>", fn)` for that.
- An error in a condition makes the condition `false`, and in an effect the effect does not fire; a log line, and the game goes on. A condition is checked often — keep it cheap.
- Your own logic scheme (sections `my_mech_guard@...`) is `addons.register_scheme(name, module, stype)`.

More: [Conditions, effects, schemes, binds, classes](../../lua_api/#conditions-effects-schemes-keybinds-classes).

## How do I attach an action to a key?

`addons.register_keybind(name, key, fn)`. `key` is a key `"DIK_F7"` (the player can change it in `axr_options.ltx`) or an engine action `"kCUSTOM12"`...`"kCUSTOM15"` — then a row appears in Options → Controls, in the "Addons" group.

```lua
function on_load(ctx)
  -- fn(state): 1 - pressed, 0 - released, 2 - held
  addons.register_keybind("my_mech_scan", "kCUSTOM12", function(state)
    if state == 1 then
      utils.debug("[addon:my_mech] scan")
    end
  end, { label = "st_my_mech_kb_scan" }) -- the label string id in "Controls"
end
```

- Binds work in the game, not in the main menu. `kCUSTOM11` is taken by the base game's quick knife.
- A key matching someone else's bind is only a warning: both will fire.

More: [Conditions, effects, schemes, binds, classes](../../lua_api/#conditions-effects-schemes-keybinds-classes); the sample is `GlobalWar\addons\tests\test_ui_paging`.

## Can I add my own console command?

Yes: `addons.register_command(name, fn, help, opts)` in `on_load`. The command appears in the console (with `Tab` completion and the `help` hint), and `fn(args)` receives the string after the name (`""` — no arguments). It returns `true` or `false, причина`.

```lua
-- gamedata\scripts\my_mech_main.script (the entry point module)
function on_load(ctx)
  -- my_mech_count stalker: type the command name and an argument in the console
  local ok, why = addons.register_command("my_mech_count", function(args)
    -- args - everything the player typed after the command name: "stalker"
    -- ("" - the command was typed without arguments)
    if not db.actor then
      -- the console works in the main menu too, where there is no session (and no squads)
      utils.debug("[addon:my_mech] my_mech_count: no game")
      return
    end
    local faction = args ~= "" and args or "actor"
    -- ids of the faction's squads with fighters ("actor" - the player's faction)
    local ids = addons.squads.list(faction)
    -- in the log (with -logs): [addon:my_mech] squads of stalker: 12
    utils.debug("[addon:my_mech] squads of %s: %d", faction, #ids)
  end, "st_my_mech_cmd_count_help") -- the console hint: a string id or text
  if not ok then
    -- why: "bad name", "exists" (an engine or plugin command), "owner",
    -- "limit", "no console", "not supported" (an old engine)
    utils.warn("[addon:my_mech] my_mech_count is not registered: %s", why)
  end
end
```

- The name is `a-z 0-9 _`, 2–63 characters, and the first one is a letter or `_`; start it with `<id аддона>_`. You cannot replace an engine or plugin command.
- `addon_reload <id>` removes the addon's commands, and the new `on_load` registers them again.
- A Lua error in `fn` is the line `! [addon:<id>] console command '<имя>' failed:` with a stack; the game goes on.
- Your own console variables (values in `appdata\plugins.ltx`) can be declared only by the addon's native plugin.
- For debugging, you can call your function from the console even without registration: `run_string my_mech_main.debug_dump()` — only in builds without `MASTER_GOLD`, see "[How do I run Lua from the console?](../console/#how-do-i-run-lua-from-the-console)".

More: [Addon console commands](../../lua_api/#addon-console-commands), [Plugin API: your own plugin variables](../../../plugins/api/console/#the-plugins-own-variables).

## How do I attach my own binder to my own item or object?

A binder is a Lua class derived from `object_binder`, and it is set by the key `script_binding = <модуль>.<функция>` in the object's section. For your own section, write the key in its config (a DLTX patch).

```ini
; the section of your own item - where the addon declared it
; (for example, in the DLTX patch configs\mod_system_my_mech.ltx)
[my_mech_beacon]
; ... the item's other keys
; module.function: the engine calls it for every object of this section
script_binding = my_mech_binder.init
```

```lua
-- gamedata\scripts\my_mech_binder.script
-- the engine calls it when a client object is created
function init(obj)
  obj:bind_object(my_mech_beacon_binder(obj))
end

class "my_mech_beacon_binder"(object_binder)

function my_mech_beacon_binder:__init(obj)
  super(obj)
end

-- often, while the object is online: only light code
function my_mech_beacon_binder:update(delta)
  object_binder.update(self, delta)
end
```

- `script_binding` on a base game section replaces its binder (`bind_physic_object.init` and others) — the object's base logic disappears.
- `addon_reload` does not update binders of already created objects: new code works after a save is loaded.
- Your own object class (`clsid`) is `addons.register_class` in `on_register_classes(ctx)`.

More: [Entry point module functions](../../lua/#functions-of-the-entry-point-module), [DLTX patches](../../patches/#dltx-ltx-patches).

## How do I make a quest?

Describe the quest with a Lua table and register it in `on_load`: `addons.register_task(id, def)`. You do not need a section in `misc\task_manager.ltx`, your own cond list conditions, a quest functor, or `save_state` for it. The offer in the stock "Got any work?" dialog, a refusal, cancellation, stages and objectives, markers, a time limit, turn-in, the reward, and the save are all handled by the quest API.

```lua
-- gamedata\scripts\my_mech_main.script - the entry point ([lua] entry = my_mech_main)
function on_load(ctx)
  -- the quest name has the addon id: it is the quest id in the PDA and the key of its state in the save
  addons.register_task("my_mech_hunt", {
    -- string ids from the addon's text\<язык>\, not text
    title = "st_my_mech_task_name",
    descr = "st_my_mech_task_descr",
    -- offered by any trader of the player's faction; turn-in and cancellation are
    -- at any of them (turn_in and cancel by default are the same NPCs)
    givers = {role = "trader", faction = "actor"},
    -- an objective with progress: under the description in the PDA - "Bandits: 1/5"
    objectives = {{id = "kill", text = "st_my_mech_obj_kill", count = 5}},
    -- a bus event: the handler is called only while the quest is issued
    events = {
      squad_on_npc_death = function(task, squad, se_npc, killer)
        -- the player (the actor's id is 0) killed a fighter of a bandit squad - +1
        if killer and killer.id == 0 and squad and squad.player_id == "bandit" then
          -- when it reaches count - the quest is "ready to turn in", a "go back" marker
          -- on the trader (the API does this itself)
          task:add_progress("kill", 1)
        end
      end
    },
    time_limit = 24 * 60 * 60,                      -- a game day, then failure
    reward = {money = 10000, items = {medkit = 3}}  -- on turn-in
  })
end
```

- Your own issue data goes in `task.data` (saved automatically); for time, use `task:mark_time` / `task:since`.
- The title and description can be functions `function(task) ... end`: the API calls them once every 0.5–1 s, so the text can show progress ("killed 1 of 3") and a live objective. The map marker is the objective's `target` (the `id` of an object, for example a squad; a story id; a smart terrain name, or a function).
- In the PDA's "Current missions" list, the engine shows only the title, and the description is in the tooltip on hover: it is convenient to keep progress in the title.
- A quest on top of your own `task_manager.ltx` section and your own `title_functor` / `status_functor` functors — `addons.register_task_functor` / `register_task_status_functor`; you do not need to put functions into `task_functor` by hand.
- A full working example — a squad objective with a map marker, finding the next objective, a kill counter, turn-in to any trader, a reward, an option: the "Hunt" quest of the addon [`gwd_quests`](https://github.com/Global-War-Addons/gwd_quests) (`addons_gwd\gwd_quests`, `gwd_quests_hunt.script`).

More: "[How to: quests](../quests/)", [Recipe 3](../../recipes/#recipe-3-a-lua-mechanic-with-an-option-and-saving).

## How do I check that another addon is loaded?

`addons.is_loaded("my_lib")` is `true` if the `on_load` of the addon `my_lib` has already run in this Lua state. For it to have run by your `on_load`, `my_lib` must come earlier in the order: for a required one, use `depends = my_lib`; for an optional one, `load_after = my_lib` plus an `is_loaded` check.

More: "[Can I make an optional dependency?](../dependencies/#can-i-make-an-optional-dependency)", [Lua parts of addons](../../lua_api/#addon-lua-parts).

## How do I split code into several files?

Each file in the root of `scripts\` is a module: `scripts\my_mech_util.script` is available from anywhere as `my_mech_util.func()`. Files in subfolders are connected through `require`, and they return a table.

```lua
-- gamedata\scripts\my_mech\helper.script: runs in globals,
-- so everything is local and it returns a table
local M = {}
function M.sum(a, b) return a + b end
return M
```

```lua
-- in any addon module
local helper = require("my_mech.helper")       -- dots are folder separators
```

- Modules from subfolders do not get `on_game_start` and are not reloaded by `addon_reload`.

More: [require: modules from subfolders](../../lua/#require-modules-from-subfolders).
