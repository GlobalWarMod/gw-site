---
title: "Addons: the Lua part of an addon"
description: "Scripts are in the addon's gamedata\\scripts\\ and are visible to the game the same way as base game scripts:"
sidebar:
  label: "Lua part of an addon"
  order: 11
importedUpdated: 2026-11-23
---

## Addon scripts

Scripts are in the addon's `gamedata\scripts\` and are visible to the game the same way as base game scripts:

- the file `scripts\my_addon_util.script` is the module `my_addon_util`; its functions are available everywhere as `my_addon_util.func()` (the module is loaded on first access);
- a script with the name of a base game script **replaces** it entirely (see "[File replacement and conflicts](../files/)"). Instead of copying a base game script, set a hook on the function you need ("[Hooks](../lua_api/#hooks)"), subscribe to events from your own module (`RegisterScriptCallback`, see "[Events](#events)"), and change configs with DLTX patches ("[Config, XML and string patches](../patches/)"). Replacements of one script by different addons are merged by atoms (functions, top-level `local`s), but **top-level** code (calls, `if … end`) is not merged line by line: if two addons added different code at the same place of a base game script, only the code of one of them stays in the game (see "[Top-level Lua code](../files/#top-level-lua-code)"). A hook or a subscription from your own module does not cause such a conflict. Ready-made scenarios are in "[Recipes](../recipes/)";
- start the names of your scripts with `<addon id>_`: then they will not clash with base game scripts and scripts of other addons;
- when a game starts, `on_game_start()` is called for every module in the root of `scripts\` that has such a function, and this includes addon scripts. Base game modules are called by the base game (`[alife] start_game_callback`). Addon modules (files in the root of the addon's `scripts\` that do not replace a base game script) are called by the engine **after** the whole `start_game_callback` (after the base game modules, `sim_board`, `task_manager`, etc.), with one protected call per module, see "[Errors](#errors)";
- files in subfolders of `scripts\` do not become modules automatically: they are connected with `require`.

Write logs with `utils.debug(...)` (printed when the game runs with `-logs` / `-dbgdev`) and `utils.warn(...)`; start the line with `[addon:<id>]` so that it is easy to find in the log next to engine messages. The format string of these functions (and of `strformat`, `printf`, `sprintf`) understands `%s` (any value through `tostring`, flags and width, `%-10s`), `%d %i %f %g %e %x %X` with flags, width and precision, as in `string.format` (`%5.2f`, `%03d`; width and precision are up to two digits, `%123d` stays text), and `%%` → `%`. A non-numeric argument of a numeric format is printed through `tostring` (`%d` of `nil` gives `nil`, without an error). Other `%` (`50% done`, `%c`) stay as they are and take no argument.

## Entry point: [lua] entry

```ini
; addon.ltx
[lua]
; module gamedata\scripts\my_addon_main.script (in the root of scripts\)
entry = my_addon_main
```

The requirements for the name and the error messages are in "[The lua section](../../plugins/manifest/#the-lua-section)" of the manifest. Without `[lua]` the addon scripts work too, but nothing can call them except `on_game_start` at game start, while the menu, settings and PDA are built earlier. So buttons, tabs and options must be registered from `on_load`.

```lua
-- gamedata\scripts\my_addon_main.script

-- on_load is called by the engine. ctx:
--   ctx.id, ctx.version, ctx.type - from [addon] of the manifest (as written);
--   ctx.path  - the addon folder (UTF-8, with "\" at the end);
--   ctx.entry - the name of this module.
function on_load(ctx)
  utils.debug("[addon:%s] on_load %s", ctx.id, ctx.version)

  -- Registrations only: at game start on_load runs before the simulation is created,
  -- alife() returns nil, there is no actor and no level yet.
  addons.register_menu_button{
    -- unique button id
    id       = "my_addon_hello",
    -- id of a string from the addon's gamedata\configs\text\<language>\
    caption  = "st_my_addon_hello",
    -- position in the column: lower - higher
    order    = 200,
    -- in which main menu: "start" - before the game starts, "game" - on Esc
    -- in the game, "both" - in both (same without the field)
    menu     = "both",
    on_click = function(menu)
      utils.warn("[addon:my_addon] button pressed")
    end
  }
end

-- on_game_start of addon modules is called by the engine when a game
-- starts or loads - after on_game_start of the base game modules, with a separate protected call:
-- an error here does not close the game, it marks the addon failed.
-- The world already exists here: subscribe to game callbacks. They are placed after
-- the base game subscribers.
function on_game_start()
  RegisterScriptCallback("actor_on_first_update", function()
    utils.debug("[addon:my_addon] the actor is here")
  end)
end
```

## Lua states and when on_load is called

The game's Lua state is recreated entirely several times per launch; in each new state the engine calls `on_load` of the active addons, once each:

| Moment | Are addons present |
|---|---|
| game launch, before the menu | the addon content is not mounted yet: `on_load` is **not called** |
| game launch, after the content is mounted, the game interface (fonts, UI textures) is created, and the factions, profiles and dialogs are loaded, **before** the main menu is built | yes. `gw_slots.on_slots_applied` / `on_merge_report` and the event `addons_content_applied` (`"startup"`) arrive later, on the first frame of the main menu |
| a change of a slot provider, a location pack or a `[conflicts]` rule in the main menu | yes, with the new set of addons (also when switching to a provider without files, if at least one provider or pack changed; a rule that changed nothing in the layers does not restart Lua) |
| a new game starts or a save loads | yes |

The call goes right after the shared scripts and plugins, **before** the scripts build the main menu, the settings window and the PDA. The order is the addon order (`addon_list`).

Whose `on_load` is called: an addon that works (`active`, its required plugin did not fail), whose content is mounted, and, for a slot provider, at least one of its providers is active; for a location pack, the pack is active. If an addon was disabled or switched away, it is not called in the new state.

Registrations (buttons, tabs, options, hooks, conditions) live until the end of the Lua state. In a new state everything starts from zero, and `on_load` registers again. You do not need to remove registrations.

When a Lua state ends (a new game starts, a save loads, the content changes in the main menu, the game exits), the engine calls `on_unload(ctx)` of the addons whose `on_load` passed in it, in reverse addon order. Leaving a game to the main menu does **not** end the state: the menu works in the same Lua state until the next restart, and `on_unload` will come then. The end of a game is the event bus event `alife_on_end`. `on_unload` is also called before a console reload of an addon (see "[Reloading an addon](#reloading-an-addon-addon_reload)").

The list of the Lua parts of the current state is `addons.lua_entries()`, the summary in the log is `* [addons] Lua entries: N of M loaded`.

## Functions of the entry point module

| Function | Who calls it and when |
|---|---|
| `on_load(ctx)` | the engine, in every Lua state (see above) |
| `on_unload(ctx)` | the engine, optional: the end of a Lua state (see above) and `addon_reload` (there, after the `save_state` of the addon modules has handed over its data). `ctx` is the same as in `on_load`. The game may be gone already (`alife()`, `db.actor` are `nil`): do only your own things: files, external resources, the data of your plugin. When the game exits, the main menu is already destroyed by this time: do not touch menu windows and buttons. You do not need to remove registrations |
| `on_register_classes(ctx)` | the engine right after the registration of base game classes (`class_registrator.register`), **before** `on_load`, for the same addons and in the same order, with one protected call per addon. `addons.register_class(def)` works only here: the classes go to the object factory when `on_register_classes` returns, and the `clsid` table is built right after all addons. `ctx` is the same as in `on_load` |
| `on_game_start()` | the engine when a game starts, like for any addon module in the root of `scripts\`: after `on_game_start` of the base game modules, with one protected call per module (see "[Errors](#errors)"). For the entry point module only if the Lua part of the addon is loaded in this state: if `on_load` failed, the provider is not selected or the pack is not active, `on_game_start` of the module is skipped, even when its file is in the shared `gamedata\`. If the Lua part of the addon is `failed` in this state, `on_game_start` of all its modules is skipped |
| `on_slot_active(slot, provider)` | only for the entry point of a slot provider (`[slot.<slot>] entry`), see "[Slots](../slots/#provider-entry-point)" |

```lua
-- Your own object class: client - an engine C++ class or a Lua class
-- "<module>.<class>", server - the server class; clsid - up to 8 characters,
-- script_clsid - the name for clsid.<name> in scripts.
function on_register_classes(ctx)
  addons.register_class{ client = "CPhysicObject",
                         server = "my_addon_objects.se_my_thing",
                         clsid = "MY_THING", script_clsid = "my_thing_s" }
end
```

In `on_register_classes` do only `register_class`: the entry point module is loaded at this moment, earlier than the shared base game scripts. A Lua error here does not close the game, but the addon classes are not registered (see "[Errors](#errors)").

## require: modules from subfolders

`require` looks for modules through the game file system, so it sees addon layers and archives. Dots in the name are folder separators. The candidates in order:

1. `$game_data$\<name>.script`: `require("scripts.my_addon.sub.counter")` → `gamedata\scripts\my_addon\sub\counter.script`;
2. `$game_scripts$\<name>.script`: `require("my_addon.helper")` → `gamedata\scripts\my_addon\helper.script`;
3. the same with the `.lua` extension.

Names with `/`, `\` or `:` are not handled by this search.

```lua
-- gamedata\scripts\my_addon\helper.script
-- A module loaded by require runs without its own namespace - in the globals of
-- the Lua state. So keep everything in local and return a table:
-- otherwise the functions would become global.
local M = {}

function M.sum(a, b)
  return a + b
end

return M
```

```lua
-- gamedata\scripts\my_addon_main.script
function on_load(ctx)
  -- The module body runs once per Lua state; a repeated require
  -- takes the table from package.loaded
  local helper = require("my_addon.helper")
  utils.debug("[addon:%s] 2 + 3 = %s", ctx.id, helper.sum(2, 3))
end
```

A module from a subfolder does not become an autoloaded module (`my_addon.helper.sum` without `require` will not work) and does not get `on_game_start` from the base game. Sample: `GlobalWar\addons\tests\test_require`.

## Errors

An error in one addon does not stop the others:

- no entry point module, or no `on_load` in it: `WARNING! [addon:<id>] [lua] entry ...: no module ...` / `... has no function on_load(ctx)`;
- a Lua error inside `on_load`: the engine catches it and writes `! [addons] Lua error in gw_addons_entry.load_addon: ...` with a stack and `! [addon:<id>] [lua] <entry>.on_load failed (the stack is above)`; then the `on_load` of the next addons runs;
- an addon whose `on_load` failed is considered not loaded in this Lua state (`addons.lua_entries()`: `state = "failed"`, `reason`), its `on_slot_active` and the `on_game_start` of its modules are not called. The next Lua state tries the addon again;
- everything the addon managed to register in `on_load` before the error is removed: event subscriptions, hooks, options, registry entries (PDA tabs, menu buttons and tracks, conditions, effects, schemes, keybinds), the `CreateTimeEvent` timers of its modules: `WARNING! [addon:<id>] [lua] on_load failed: its registrations are removed - ...` with the numbers. In `addons.list_registrations()` such entries have `state = "refused"`, `reason = "failed"`. No half-working addon is left;
- if the Lua part of a dependency (`[addon] depends` or `patches`) is `failed` in this state, the addon's `on_load` is not called: `WARNING! [addon:<id>] [lua] <entry>.on_load is not called: the Lua part of its dependency <id> did not load (...)`, and the addon is `failed` with the reason `dependency <id> failed`;
- a Lua error in the `on_game_start` of an addon module: the engine catches it for each module separately: `! [addons] Lua error in gw_addons_entry.run_next_game_start: ...` with a stack and `WARNING! [addon:<id>] [lua] <module>.on_game_start failed: ...`; the other modules and the game go on, the summary is `! [addons] on_game_start of N module(s) of the addons failed (the stacks are above), the game goes on`. The addon is marked `failed` (`addons.lua_entries()`: `state = "failed"`, `reason = "on_game_start of <module>: ..."`), while `addons.is_loaded(id)` stays `true`: `on_load` passed, its registrations are not removed;
- an error in a `CreateTimeEvent` timer function: the engine catches it, the timer is removed after the first error, the other timers of the frame go on. In the log it is the same as for protected callbacks (see below): `! [addon:<id>] time event [<ev_id>][<act_id>] (<module>.script) (it is removed after its error) failed:` and a message with a stack; for a function from a base game module or not from a module, it is `[addon:core]`, without `(<module>.script)`. The first 3 errors of the timers of one module are written in full (the third one with `failed (the next failures of time events (<module>.script) are counted, not logged in full):`), then one line for the 10th, 100th… error: `! [addon:<id>] time events (<module>.script) failed <N> times (the first errors with the stack are above): <first line>`. The errors of all timers of a module are counted together, including base game timers. With `-fatal` the game stops on the error (`ProcessEventQueue: Error in callback: ...`);
- an error in the provider's `on_slot_active`: `! [slots] on_slot_active of a slot provider failed: ...`, the other providers are called;
- a Lua error inside `on_register_classes`: the engine catches it for each addon separately: `! [addons] Lua error in gw_registry.run_addon_class: ...` with a stack and `! [addon:<id>] [lua] <entry>.on_register_classes failed (the stack is above): its classes are not registered, its Lua part does not load in this Lua state`. No class of this addon is taken, even one registered before the error (in `addons.list_registrations("class")`: `state = "refused"`, `reason = "failed"`), and the addon is considered `failed`: its `on_load` and `on_slot_active` are not called in this state. The classes of the other addons are registered; the summary is `* [addons] classes of the addons: on_register_classes of N addon(s) done, M failed`. Samples: `GlobalWar\addons\tests\test_b_classes` and `test_b_classes_ok`.

The callbacks that an addon gives to the base game (hooks, conditions, effects, keybinds, buttons, tabs, option callbacks) are also called under protection, see "[Protected callback calls](#protected-callback-calls)". The `on_game_start` of base game modules is not protected, including a script of an addon that **replaces** a base game script (it is a base game module): its error is a fatal error of the game start.

A syntax error in a module file is visible in the log above the `no module` line.

An error in `on_unload` does not stop the others either: `! [addons] Lua error in gw_addons_entry.unload_addon: ...` with a stack and `! [addon:<id>] [lua] <entry>.on_unload failed (the stack is above)`; the summary is `* [addons] Lua entries: on_unload of N addon(s) done, M failed`.

### Protected callback calls

A function that an addon passed to the base game is called by the base game **under protection** if the owner of the registration is not `core` (the owner is determined by the general rule, see "[General rules](../lua_api/#general-rules)"). A Lua error in such a function does not go into base game code: the engine writes it to the log with a stack, the calling code gets a safe value, and the game goes on.

| What failed | What the game does instead of the result |
|---|---|
| a condition (`register_condition`) | `false`: the condlist condition is not met, like for an unknown function |
| an effect (`register_effect`) | nothing: the effect did not run |
| a keybind (`register_keybind`) | nothing: this key press did nothing |
| `create` of a PDA tab (`register_pda_tab`) | `nil`: there is no addon window, the engine shows its own tab with this id or nothing |
| `visible` of a menu button (`register_menu_button`) | `false`: the button is hidden |
| `on_click` of a menu button | nothing |
| a `before` hook | the call goes on, as without the hook |
| an `after` hook | the result passes unchanged |
| an `around` or `replace` hook, error **before** the `next` call | the next link (for `replace`, the original function) is called with the original arguments, and its result is returned |
| an `around` or `replace` hook, error **after** the `next` call | what `next` returned is returned; the link is not called a second time |
| a callback of an option row or patch: `on_change`, `on_accept`, `on_set_values`, `on_init`, `on_check`, `on_click`, `on_db_click`, `on_select`, `on_list_item_select`, `on_build` | nothing: the settings window, the other rows and the callbacks of other owners in the same chain work |
| `create` of a settings window tab (`options.register_tab`) | `nil`: the window builds a generic tab from the registry rows |
| `build` of a Faction Editor tab (`register_faction_editor_tab`) | the tab is not in this editor window: its controls are hidden, there is no button |
| `refresh`, `discard`, the `ctx.on` callback of a Faction Editor tab | nothing: the editor goes on working |
| `save` of a Faction Editor tab | nothing; the tab stays changed: "Cancel" asks for confirmation, the next "Save" calls `save` again |

In the log:

```
! [addon:my_addon] condition 'my_addon_is_rainy' of xr_conditions (false) failed:
<error message and Lua stack>
```

- After `[addon:<id>]` comes what failed, and in parentheses what the game did instead. Other examples: `around hook on 'xr_conditions.is_day' (the call goes on without it)`, `after hook on '<target>' (the result goes unchanged)`, `effect '<name>' of xr_effects (nothing)`, `keybind '<name>' (nothing)`, `PDA tab '<id>' create (no window)`, `menu button '<id>' visible (hidden)`, `menu button '<id>' on_click (nothing)`, `option '<tab:id>' on_change (nothing)`, `option tab '<id>' create (the generic tab)`, `faction editor tab '<id>' build (the tab is not shown)`, `faction editor tab '<id>' refresh (nothing)`, `faction editor tab '<id>' callback '<name>' (nothing)`. If the error is in a merged script, there is a `comes from` line below, like for any Lua error (see "[Limitations and diagnostics](../troubleshooting/#common-problems)").
- The first 3 errors of one callback per Lua state are written in full, with a stack; the third one is marked `failed (its next failures are counted, not logged in full):`. After that there is one line for the 10th, 100th, 1000th… error: `! [addon:<id>] <what failed> failed <N> times (the first errors with the stack are above): <first line of the error>`. Errors are counted per pair "owner + `<what failed>` text", not per function. A new Lua state resets the counters.
- The addon is not marked in any way: it does not become `failed`, its registrations are not removed, and the next call goes into the addon function again. A broken condition that is checked on every update will keep failing; the counter only prevents it from flooding the log.
- A registration without `opts.owner` outside `on_load` gets the owner `unknown` and is protected too, but the log will have `[addon:unknown]`, so pass `opts.owner`.

**An error from inside `next` is not a hook error.** If an `around` or `replace` hook called `next` and the base game (or an unprotected hook below) failed, the error goes on as it would without the hook: it is not swallowed and is not written to the log on behalf of the hook. Its stack is the stack of the error place; no second stack is appended. For `before` and `after`, the original function is called outside the hook's protection, and its error goes as usual.

- An addon's `pcall` around `next` inside a hook gets the `next` error as a string with a message and a stack (a table error arrives as the string `(a Lua error without a message)` with a stack). The hook can handle it and return its own result; then the call does not fail.
- To rethrow the `next` error, use `error(e, 0)`: the text does not change. `error(e)` is also recognized as the same `next` error (level 1 only appends the hook position to the text).
- A hook caught the `next` error and failed itself with a different error: it is written to the log on behalf of the hook, and the call fails with the `next` error: the link already ran and failed, and it is not called a second time.

**What is not protected:**

- logic schemes (`register_scheme`): the base game and the engine scheduler call the scheme module by name from many places, and a half-executed `set_scheme` has no safe result. A hook on a function of a scheme module is protected like any hook;
- classes (`register_class`): `on_register_classes` is already a protected engine call (see above), and objects of the classes are created by the engine;
- option fields whose result is used: `get_value`, `default`, `precondition`, `on_init_texture` and other function fields of a row, except the callbacks from the table: there is no safe value for them;
- registrations of the base game (owner `core`) and hooks with `opts.unsafe = true`;
- everything, if the engine is older than the scripts and has no protected call: then the functions are called directly, as before.

**Cost and `opts.unsafe`.** Measured on the engine's `LuaJIT.dll`, hook protection costs: `before` ~30 ns per call, `after` ~30 ns on top of packing the results, `around` ~150 ns (the hook and `next` are two protected calls, the arguments and results of `next` are packed). The wrapper of a condition, effect and other registry entries is made once at registration: per call it is one C function call and `lua_pcall`, with no memory allocation. For a hook on a function that the game calls very often, you can turn protection off: `opts.unsafe = true` means the hook is called directly, and its error becomes an error of the function itself. For an example, see "[Hooks](../lua_api/#hooks)". `addons.list_hooks(target)` shows the `protected` field of every hook.

**Coroutines.** A protected call is a C function with `lua_pcall` inside, and `yield` does not pass through it: a coroutine that yields inside a protected hook gets the error `attempt to yield across C-call boundary`, and it is handled like any Lua error in this place (by the rules above). This applies to the body of any protected hook, and for `around` and `replace` also to whatever is called through `next`. A coroutine that the hook itself created and resumed inside itself works. An `around` or `replace` hook on a function that is called inside a coroutine and yields (and any hook that yields itself) needs `opts.unsafe = true`.

**Too many results.** If a callback returned more values than fit on the Lua stack (thousands), its results are dropped: `the results of the callback do not fit on the Lua stack: it ran, its results are dropped`. For the calling code it is a callback error with the safe value from the table above.

**Why not `pcall` in Lua.** The project rule forbids `pcall` in mod scripts, so the protection is made in the engine: the base game calls an addon function through `_gw_internal.protected_call` (`lua_pcall` in C++), and the error is written by the engine log, with a stack and a `comes from` line for merged scripts. `_gw_internal` is an internal table, not an API for addons.

## Reloading an addon: addon_reload

```
addon_reload <addon id>
```

A console command for development: the addon is unloaded and loaded again without restarting the game, both in the main menu and in a game. The Lua modules of the addon and its plugin are reloaded; configs, XML, strings and textures are not. The command runs at the start of the next frame; repeating the command for the same addon before that does not queue a second reload, and different addons are reloaded one after another. If the main menu is changing the content at that moment (a change of a slot provider, a pack, a `[conflicts]` rule), the reload waits for the end of the change and runs in the new Lua state.

**When it is allowed.** Only in development mode: the addon has `trust = local` in `appdata\addons.ltx`, or the addon is not in this list (the folder is connected through `-addon_dir`, or there is no list at all), or the game runs with `-addon_debug` (then any addon). A refusal comes at once, when the command is entered: `! [addons] addon_reload <id>: <reason>`: the addon is disabled (`the addon is disabled: ...`), skipped (`the addon is skipped: <skip reason>`), has a manifest or dependency error (`the addon failed: ...`), it is not development mode, a level is loading, a save is being written. If the level loading or save writing started after the command, the refusal comes on the next frame: `! [addon:<id>] addon_reload: refused: <reason>`; repeat the command when the level has loaded.

**What happens, step by step:**

1. In a game (`alife()` exists), the data for the save: the `save_state` handlers of the addon modules get a copy of the save's `m_data` and write into it, as when a save is written. The keys they added or replaced go through `marshal` (as in a save; a value that a save cannot write is dropped with an error, see "[Saves](../saves/#what-an-addon-leaves-in-a-save)") and are kept in memory. If at least one handler failed, the data is not carried over.
2. `on_unload(ctx)` of the entry point, if its `on_load` passed. It runs **after** step 1, as in the game: a save is written before the Lua state ends. So in `on_unload` you can reset your tables: the data to carry over has been taken already.
3. Everything the addon modules registered is removed: event subscriptions (`RegisterScriptCallback`, `event_bus.subscribe`), hooks, tabs, option rows and patches, PDA tabs, menu buttons and tracks, Faction Editor tabs (the editor window is rebuilt on the next opening), conditions, effects, schemes and keybinds (in `addons.list_registrations()`: `state = "removed"`). Whose registration it is: the owner is the addon id, or the registration function is declared in an addon module (this also finds registrations without `opts.owner` outside `on_load`, with the owner `unknown`). The `CreateTimeEvent` timers with functions of the addon modules are removed too; the new modules set them again. Also removed:
   - handlers of `addons.timer.on` and non-persistent Lua timers of `timer_bus` with the key `"<addon id>/..."` (your own and those set through `addons.timer`). Persistent (`PERSISTENT`) ones stay, as in a save: the new `on_load` sets the handler again. The timers of the addon plugin are reloaded by the plugin itself;
   - providers of base game modules whose function is from an addon module: smart terrain jobs (`gulag_general.register_job_provider`), squad spawn points (`smart_terrain.register_spawn_point_provider`), map spot menu items (`pda_pda_flagger.register_menu_provider`), smart terrain titles (`utils.register_smart_title_provider`); surge cover areas (`surge_manager.register_cover_area`), by the module from which they were registered. Job types (`register_job_type`) stay: NPC jobs hold them; a repeated registration with the same `owner` is allowed;
   - menu tracks without `opts.owner` (owner `unknown`), by the module from which `register_menu_track` was called.

   Not removed: the values of the `data_bus` data bus (this is data; new code overwrites its keys, see "data_bus keys on reload" below) and the `event_bus.declare` event declarations (a repeated declaration breaks nothing). A provider whose function is declared in a `require` module (its environment is the globals) is not removed. A cover area or a track registered by a tail call (`return surge_manager.register_cover_area(def)`, `return addons.register_menu_track{...}`) or from a `require` module cannot be found by module: they have no addon function, the module is taken from the stack, and the caller's frame is no longer there.

   Old modules and everything removed stay in memory until the end of the Lua state: a PDA tab window or another Lua window that the engine still holds is not deleted by the garbage collector.
4. The addon modules leave the Lua state: the next access loads the file again. The addon modules are the `*.script` files in the root of the addon's `scripts\` that its layer currently serves. A file that replaces a script of the base game or of another addon is a base game module: it is not reloaded (`~ [addon:<id>] addon_reload: scripts\<file> replaces a script of the base or of another addon - its module is not reloaded`).
5. The addon plugin works like `plugin_reload` (see "[Reloading with the plugin_reload command](../../plugins/loading/#reload-with-the-plugin_reload-command)"): `on_unload`, a new copy of the library, all the checks, including `plugin_sha256`. The plugin carries its own state over itself: `save_write` in `on_unload`, `save_read` in `gwp_plugin_init`. If the required plugin did not load, the addon is `failed` and the Lua part is not loaded. The plugin of a location pack or of a slot provider that is not active now is not touched.
6. Hooks of other addons on functions of the addon modules move to the new modules.
7. `on_load(ctx)`: the entry point module is loaded from the file again; then `on_slot_active`, if the addon is a slot provider.
8. In a game: `on_game_start` of the addon modules (the modules are loaded as at game start), then the `load_state` handlers of the addon modules get the full `m_data`, as on a save load: the current `m_data` of the save (the keys of the base game and other addons) with the keys of step 1 laid on top. If a level is loaded, their `on_game_load` and `actor_on_first_update` handlers run.
9. An open main menu is built again (the new buttons are visible).

**data_bus keys on reload.** `addon_reload` does not erase data bus keys, even temporary ones (`persistent = false`) and ones written from Lua: other addons and plugins may read them between the unload and the load, and a cache that was expected to survive the reload would be lost. Usually the new code overwrites its keys itself. If the addon stopped writing some key (it was renamed, the function was removed) or the key must not survive the reload, the addon erases its own keys itself in `on_unload`:

```lua
-- The entry point of the addon my_addon. The addon writes all its bus keys with the prefix "my_addon/": this way they can be found
-- with data_bus.keys(prefix), and they do not clash with the keys of other addons.
function on_unload(ctx)
  -- on_unload comes both before addon_reload and at the end of a Lua state (new game, save load, exit):
  -- in both cases it is safe to erase your temporary keys.
  for _, key in ipairs(data_bus.keys("my_addon/")) do
    local info = data_bus.info(key)   -- nil (the key is already gone) | {persistent = bool, writer = "lua" | "plugin:<id>" | ...}
    -- We do not touch persistent keys: they go into the save and the new code needs them after the reload.
    -- The keys written by the addon plugin ("plugin:my_addon") are carried over by the plugin itself (save_write / save_read).
    if info and not info.persistent and info.writer == "lua" then
      data_bus.erase(key)
    end
  end
end
```

`data_bus.info` is in the "[reference](../lua_api/#who-wrote-a-data_bus-key-data_businfo)". A key without the addon prefix cannot be found this way: create keys with the prefix `<addon id>/`.

For an addon without `[lua] entry`, the modules are reloaded (steps 1, 3, 4 and 8), its plugin (step 5), and `on_slot_active` is called if the addon is a slot provider; there is no `on_unload` and `on_load`.

In the log (`*` are the steps, details come with `-logs`):

```
- [addons] addon 'test_reload' is reloaded at the next frame
* [addon:test_reload] addon_reload: start ([lua] entry: test_reload_main, plugin: none)
* [addon:test_reload] addon_reload: its modules: test_reload_main,test_reload_scheme,test_reload_state
* [addon:test_reload] addon_reload: unloaded (on_unload: ok, save data: ok)
* [addon:test_reload] addon_reload: done
```

An error in any step does not close the game: the call of addon code in each step is a separate protected call (`! [addon:<id>] addon_reload: a call of the phase '<phase>' failed (the stack is above)`), and the others go on. If `on_load` failed, there is no entry point module or the required plugin did not load, the log gets `! [addon:<id>] addon_reload: done with errors ...`, and the Lua part of the addon is `failed` in this state with a reason (`addons.lua_entries()`); fix the file and run the command again, or load a save.

**What a reload does not change:**

- new files added to the addon folder after the game started are not visible (the file list is built at mounting); changed files are read;
- configs, XML, strings, textures, sounds: only a game restart (or a content change in the menu);
- the classes of the object factory (`on_register_classes`) stay the same until the new Lua state;
- old functions and tables that someone else holds keep working with the old code: copies in the `local`s of other scripts (`local f = my_addon.f`), object binders (`script_binding`), active logic schemes of NPCs, windows that are already created (an open PDA, the settings window), `CreateTimeEvent` timers with functions not from addon modules, `level.add_call`. They get the new code after a save load;
- modules from subfolders (`require`) are not unloaded (their environment is the globals, their subscriptions are not removed);
- in a game a reload is not a load: `alife_on_start`, `level_on_start` and binder callbacks do not arrive;
- a PDA tab in a PDA that is already open in this game may move to another slot button or appear only with the next PDA window.

The sample and the test scenario are `GlobalWar\addons\tests\test_reload` (the tests README).

## Events

An addon subscribes to base game events with `RegisterScriptCallback`, the same way base game scripts do. The ones related to addons:

| Event | Arguments | When |
|---|---|---|
| `on_save_objects_skipped` | `{ [id] = section }` | when loading a save, the engine skipped objects whose section no longer exists (an addon was disabled). The table must not be changed. See "[Saves](../saves/#objects-of-a-disabled-addon)" |
| `main_menu_on_init` | menu window | the main menu is created |
| `opt_menu_on_init` | settings window | the settings window is created |
| `opt_menu_on_set_values` | settings window, options | the control values are set |
| `opt_menu_on_accept` | settings window, options, console | "Apply" in the settings |
| `ui_on_slot_live_applied` | `slot` (string, slot id), `provider` (string, provider id), `ok` (`bool`, the provider became active) | a slot with `apply = live` changed its provider without a Lua restart: the interface files are different, and the HUD, PDA, inventory and cursor are built again. It comes after the change, once for each request |

The full list of event bus events, including engine events (`engine_on_script_start` and others), is in the "[Event list](../../plugins/api/events_list/)".

The callbacks of a content change in the menu are called through base game modules: `gw_slots.on_slots_applied(action, ok)` and `ui_main_menu.on_slots_applied(action, ok)` after providers change, and `ui_main_menu.on_level_pack_applied(pack, action, ok)` after a pack change. For its own reaction, an addon can just use `on_load` / `on_slot_active` of the new state; if you need the exact moment of the change, put a hook on one of these functions.

A live slot change (`apply = live`, both in the menu and during a game) does **not** restart the Lua state: `on_load` and `on_slot_active` are not called again. This change is reported by the event `ui_on_slot_live_applied(slot, provider, ok)` (it is sent by `gw_slots.on_slots_live_applied`, which the engine calls). Subscribe to it if the addon has its own windows over the HUD: after the change the engine interface is built again, but a Lua window keeps the old picture until it is recreated. See "[Slots: live switching](../slots/#live-slot-switching-and-choosing-during-the-game)".

## Addon files from Lua

Addon files are read with the regular game file system functions (`getFS()`, `ini_file`, `CScriptXmlInit`): they see layers. `io.open` with a path from `getFS():update_path(...)` does **not** see layers: `update_path` gives a path in the gamedata of the base game.

If a library needs a real path to a file on disk:

```lua
-- The physical file that the name is currently served by (taking addon layers into account).
-- "" - there is no file, an unknown alias, or the file is in a .db archive.
local path = getFS():physical_path("$game_sounds$",
  "music\\my_addon\\track.ogg")
if path ~= "" then
  local f = io.open(path, "rb")
  -- ...
end
```

The addon's own folder is `ctx.path` in `on_load`.