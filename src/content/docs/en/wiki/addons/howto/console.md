---
title: "How to: author console commands"
description: "A cheat sheet of console commands and launch keys an addon author needs: check loading, files, and patches, reload code, switch a slot or pack. Detailed descriptions are in…"
sidebar:
  label: "Author console"
  order: 112
importedUpdated: 2026-11-23
---

A cheat sheet of console commands and launch keys an addon author needs: check loading, files, and patches, reload code, switch a slot or pack. Detailed descriptions are in the "[Console commands](../../troubleshooting/#console-commands)" table.

## How do I open the console and where do I see the response?

The `~` (tilde) key opens the console in the menu and in the game. `Tab` completes a command name, and the up and down arrows scroll the history. A command's response is printed in the console and written to the log.

```
addon_list
```

- A long response is easier to read in the log: `GlobalWar\appdata\logs\openxray_<пользователь>.log`, the end of the file.
- A command called without arguments it needs prints a hint and a list (for example, `slot_select` prints the list of slots).

## Which commands show addons and their files?

```
addon_list
  addons in order: state, type, plugin, reason for refusal
addon_files my_ak
  the addon's files in layers; addon_files my_ak all - the shared ones too
addon_resource textures\wpn\wpn_ak74.dds
  which layer (addon or game) currently provides this file
addon_conflicts
  the layer stack, player rules, file conflicts
addons_report
  rewrite appdata\logs\addons_report.json
```

- `addon_resource` also understands paths without an extension (`wpn\wpn_ak74`) and the `@<id>\...` alias.
- The `active` / `failed` / `disabled` states are explained in the legend under the `addon_list` list.

More: [An addon does not load. Where do I look?](../faq/#an-addon-does-not-load-where-do-i-look)

## How do I check patches and file merging?

```
dltx_conflicts
  conflicts of ltx, XML, and string patches (two addons - one key)
dltx_conflicts all
  all patched keys and nodes, not only conflicts
addon_merges
  files merged from several addons, conflicts
addon_merges my_ak
  the same, only for one addon
addon_merge_show scripts\ranks.script
  one merged file: sides, atoms, line map
addon_merge_rebuild
  erase the merge cache and rebuild the content
```

- To choose a conflict winner, use `addon_file_winner`, `addon_pair`, `addon_atom_winner`. The rules are saved in `appdata\addons.ltx`.

More: [How do I choose whose function or key to take from a merged file?](../conflicts/#how-do-i-choose-whose-function-or-key-to-take-from-a-merged-file)

## How do I reload an addon or plugin without restarting the game?

```
addon_reload my_mech
  on the next frame: on_unload, unloading modules and registrations,
  loading Lua again, on_load, and in a session on_game_start and load_state
plugin_reload my_scan
  unload the plugin DLL and load the rebuilt one
```

- `addon_reload` works only in development mode: an addon from `-addon_dir`, with `trust = local`, or the game launched with `-addon_debug`. Configs, XML, strings, and textures are not re-read.
- Not during level loading or while writing a save: the command refuses and writes the reason to the log.

More: [Reloading an addon: addon_reload](../../lua/#reloading-an-addon-addon_reload), [Reloading with the plugin_reload command](../../../plugins/loading/#reload-with-the-plugin_reload-command).

## How do I switch a slot or location pack?

`slot_select`: in the main menu, the change applies on the next menu frame and the content is rebuilt (a live interface slot needs no Lua restart). During the game, a live slot changes immediately, the others wait until you exit to the main menu, and `save_bound` is refused (more: "[Live slot change](../../slots/#live-slot-switching-and-choosing-during-the-game)"). Location pack commands work only in the main menu, with no game running.

```
slot_list
  slots, their providers, the selected and the active one
slot_select ui.main_menu my_menu
  choose a slot provider; core - return the game's own
level_pack_list
  installed location packs and the active one
level_pack_switch my_world
  switch the location pack
g_level_pack
  the pack that will be chosen at the next launch (user.ltx)
```

- If a provider cannot be selected, look at `slot_list` and the `[slots]` lines in the log: the addon is not `active`, `files` is wrong, or the slot is `save_bound` during a game.

More: [Choosing a provider](../../slots/#choosing-a-provider), [Location pack](../location_pack/).

## How do I run Lua from the console?

`run_string` runs a Lua string, and `run_script` runs a whole script. In a session, the code runs on the nearest level script update.

```
run_string my_mech_main.debug_dump()
  call your own function (module name = .script file name)
run_string utils.debug("%s", tostring(addons.is_loaded("my_mech")))
  check anything; output goes to the log (utils.debug - with -logs)
run_script my_mech_test
  run gamedata\scripts\my_mech_test.script (in a session)
dump_lua
  all engine exports to Lua -> appdata\ScriptBindings_<N>.txt
```

- `run_string`, `run_script`, `g_spawn`, `g_spawn_to_inventory` (and `jump_to_level`, `g_no_clip`, `time_factor`) exist only in builds without `MASTER_GOLD` (Debug, Release). They are not in Release Master Gold (`console_commands.cpp`, `#ifndef MASTER_GOLD`). If a command is missing, test through your own code or a bind.
- `run_string` is case-sensitive, and spaces inside the string are allowed.

More: [How do I debug a Lua addon?](../lua_events/#how-do-i-debug-a-lua-addon)

## How do I quickly test my item?

In a session: `g_spawn` puts the object next to the actor, and `g_spawn_to_inventory` puts it straight into the inventory. If the section does not exist, you get the line `! Section [<секция>] doesn't exist...` instead of a crash.

```
g_spawn_to_inventory my_ak
g_spawn my_ak
```

- With the `-dbg` launch key, the item's section is visible next to its name in the item description.

More: [Why did the item not appear or show its id as the name?](../items_npc/#why-did-the-item-not-appear-or-show-its-id-as-the-name)

## Which commands show events, timers, and plugins?

```
event_list
  events with subscribers: number of Lua / plugin subscriptions, dispatches
event_trace npc_on_death_callback on
  write every dispatch of the event to the log (off - turn off)
timer_list
  all timer_bus and plugin timers
data_list my_mech/
  data bus values with this prefix
script_call_list
  plugin -> Lua and Lua -> plugin calls: count, errors, time
plugin_cvar_list
  plugin variables and where the value comes from
```

- Also for plugins: `binder_list`, `callback_list`, `evaluator_list`, `storage_list`, `ini_list` — described on the Plugin API group pages.

More: [Plugin diagnostics and errors](../../../plugins/troubleshooting/).

## How do I see the latest lines in the log file right away?

The log is written to the file through a buffer. `flush` writes the buffer to the file now. This is handy when the log is open in an editor during the game.

```
flush
```

- The time since game start at the beginning of every line is the `-log_time` launch key: `[+12.345] ...`.

## Which launch keys does an author need?

Keys are written in the additional arguments field on the launcher's "Mod Launch Parameters" screen, or after `xrEngine.exe` in a shortcut.

| Key | What it does |
|---|---|
| `-addon_dir "<папка>"` | connect addons from a folder (one level below it), without the launcher list; can be repeated |
| `-addon_debug` | verbose addon host log, `addon_reload` for any addon |
| `-addon_strict` | do not start a level with unresolved merge conflicts |
| `-logs` | write `utils.debug` lines to the log |
| `-dbgdev` | the same as `-logs`, plus debug branches of some scripts; also turns on everything from `-dbg` (keys are matched by substring) |
| `-dbg` | script debug mode (the "Enable spawner (-dbg)" checkbox in the launcher), the item section in its description |
| `-fatal` | stop the game on `utils.error` and on a timer error instead of writing a log line |
| `-log_time` | time since game start at the beginning of every log line: `[+12.345]` |
| `-level_pack <id>` | location pack for this launch (the same as `-slot world=<id>`) |
| `-slot <слот>=<провайдер>` | slot provider for this launch; can be repeated |
| `-load "<сейв>"` | load a save right away, bypassing the menu |
| `-actor_binder_profile`, `-npc_update_profile`, `-npc_cpp_profile`, `-lua_profiler` | speed measurements, see "[How to: a fast addon](../performance/)" |
| `-gamespy` | turn on the GameSpy network (off by default); addons do not need it |

```bat
rem a folder with addons in development, debug log, strict mode
xrEngine.exe -addon_dir "D:\work\my_addons" -logs -addon_strict
```

More: [How do I develop an addon without touching the launcher list?](../publish_install/#how-do-i-develop-an-addon-without-touching-the-launcher-list), [Starting straight into a level](../../saves/#launching-straight-into-a-level).

## Can I add my own console command?

Yes. From Lua, use `addons.register_command(name, fn, help)` in `on_load`. The command appears in the console (with `Tab` completion and a hint), and `fn(args)` receives the string after the name. A working example is in "[Can I add my own console command?](../lua_gameplay/#can-i-add-my-own-console-command)".

- The name is `a-z 0-9 _`, 2–63 characters, and the first one is a letter or `_`. Start it with the addon id. You cannot replace an engine or plugin command (`false, "exists"`).
- `addon_reload my_addon` removes the addon's commands and registers them again with its `on_load`. Edit the function and reload without restarting the game.
- A Lua error in a command is the line `! [addon:<id>] console command '<имя>' failed:` with a stack in the log.
- To get all addon commands, use `run_string printf("%s", #addons.list_commands())`, or `addons.list_commands()` from your own code.
- To find out that the player ran any command, use the `on_console_execute(name, args)` event.

A plugin can create its own console variables with the addon's prefix (`cvar_register_int` / `cvar_register_float`). Their values are stored in `appdata\plugins.ltx`.

More: [Addon console commands](../../lua_api/#addon-console-commands), [Your own plugin variables](../../../plugins/api/console/#the-plugins-own-variables), [Settings window options](../../lua_api/#settings-window-options).
