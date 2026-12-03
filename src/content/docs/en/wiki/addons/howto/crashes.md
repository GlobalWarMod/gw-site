---
title: "How to: investigate a crash"
description: "Where to look for the cause of a crash or error, how to read error blocks in the log, and what common fatal errors mean. Addon load errors and conflicts are in \"Limitations and diagnostics\"."
sidebar:
  label: "Investigating a crash"
  order: 111
importedUpdated: 2026-11-09
---

Addon load errors and conflicts are in the "[Limitations and diagnostics](../../troubleshooting/#common-problems)" section.

## Where is the log and how do I find the last launch?

The log is `GlobalWar\appdata\logs\openxray_<имя пользователя>.log`. It holds several last launches in a row, and each starts with a `Game started` line. Search for it from the end of the file and read below it. Otherwise, it is easy to mistake an error from a previous launch for the current one.

```
========== Game started: 2026-11-07 21:16:17 ==========
```

After a crash, the engine puts a report archive in `GlobalWar\appdata\crashreports\`:

```
crash_2026-10-30_10-50-34_062.zip
  minidump.dmp       a process dump for a debugger
  <log>              the log of this launch
  memory_stats.txt   a memory summary
```

- With `heap corruption`, only `crash_<дата>.dmp` may appear without an archive: building an archive on a corrupted heap is dangerous.
- Addon lines in the log are marked `[addon:<id>]`. The `!` prefix is an error, and `~` is a warning.

More: [Where to look](../../troubleshooting/#where-to-look), [Log tags](../../troubleshooting/#log-tags).

## How do I read a FATAL ERROR block?

This is how the engine reports a check that failed (`R_ASSERT`, `FATAL`): wrong data in a config or XML. A window with the same text opens at the same time.

```
FATAL ERROR

[error] Expression    : !fatal
[error] Function      : CUIXmlInitBase::InitWindow
[error] File          : ...\src\xrUICore\XML\UIXmlInitBase.cpp
[error] Line          : 68
[error] Description   : XML node not found
[error] Argument 0    : tab_gameplay:track_axr_1
[error] Argument 1    : ui\ui_mm_opt_16.xml

stack trace:

xrUICore.dll+0x000A0E6E CUIXmlInitBase::InitWindow()+0x8E [...]
xrGame.dll+0x0076B4EB CScriptXmlInit::InitTrackBar()+0x6B [...]
LuaJIT.dll+0x00002C80 lj_BC_FUNCC()+0x42
```

| Line | What it holds |
|---|---|
| `Description` | **the main one**: what is wrong (`XML node not found`, `Can't find section ...`) |
| `Argument 0`, `Argument 1` (or `Arguments`) | details: here, the node and file that were not found |
| `Function`, `File`, `Line` | the place in the engine code: used to find who ran the check |
| `stack trace` | the call chain; `LuaJIT.dll` and `luabind` in it mean the call came from a script |

- Window buttons: `Continue` skips the error once, `Ignore always` skips it until the end of the session, and `Exit game` closes the game and saves a report. After `Continue`, the game may crash later: if you continued, save to a new slot.
- In the example above, a script creates a slider from the node `tab_gameplay:track_axr_1`, but the 16:9 variant of the window (`ui_mm_opt_16.xml`) does not have the node. Search for the name from `Argument 0` in scripts and XML.

## How do I read a [crash] block?

This is what a process crash looks like (a memory access error, a stack overflow, heap corruption): every line starts with `! [crash]`.

```
! [crash] ===================== UNHANDLED EXCEPTION =====================
! [crash] reason: heap corruption
! [crash] code: 0xC0000374 STATUS_HEAP_CORRUPTION
! [crash] address: 0x00007FFE687BF9B5 (ntdll.dll+0x0010F9B5)
! [crash] thread: 0x3450 "Primary thread"
! [crash] build: 10135, commit c1e7c7f8..., branch globalwar
! [crash] modules:
! [crash]   xrGame.dll           base=0x00007FFD96B70000 size=0x01264000
! [crash] stack trace:
! [crash]   #05 ntdll.dll+0x000418BF RtlFreeHeap()+0xCF
! [crash]   #08 xrGame.dll+0x0042A567 ...ApplyContentSet()+0x1B7 [...]
! [crash] lua stack:
! [crash]   ...
! [crash] ===============================================================
```

| Line | What it holds |
|---|---|
| `reason`, `code` | the kind of crash: `EXCEPTION_ACCESS_VIOLATION (read of address ...)`, `EXCEPTION_STACK_OVERFLOW`, `STATUS_HEAP_CORRUPTION` |
| `address` | the module where it crashed: `xrGame.dll`, a plugin DLL, or a system library |
| `build` | the build number and commit — include them in a bug report |
| `stack trace` | the first lines from game modules (not `ntdll`, `ucrtbase`) are closest to the cause |
| `lua stack` | which Lua code was running at the moment of the crash (if any was) |

- A plugin module in `address` or in the stack means a crash in plugin code, see "[Plugin crash and restart](../../../plugins/loading/#plugin-crash-and-restart)".

## What do common fatal errors mean?

| Text in `Description` | Cause | What to do |
|---|---|---|
| `XML node not found`, arguments are a node and a file | a window's XML was replaced or patched without a node the code looks for; often only 4:3 or only `_16.xml` was edited | restore the node; patch both window variants (`mod_<окно>_<id>.xml` and `mod_<окно>_16_<id>.xml`) |
| `XML node not found in file map_spots.xml`, the argument is a spot type | a script places a map spot of a type that does not exist | add the spot type (below) |
| `Duplicate section '<имя>' found.` | a section is declared twice in the config tree: copied from the base game into your own file connected by `#include`, or repeated in one file | edit a base game section with a `![<имя>]` patch, not with a copy |
| `Can't find section '<имя>'.` | the section is missing: a typo in the parent (`[my_ak]:wpn_ak74x`), the item's section is not connected to the tree, or an item is given by a deleted section | check the name and that the file is connected (`#include` or a patch) |
| `Can't find variable <ключ> in [<секция>]` | the section lacks a required key | add the key, or inherit the section from a complete base game section |
| `wrong size for table in section`, argument `communities_sympathy` | there are more factions in `communities` than lines in `[communities_sympathy]` | one line per faction (below) |
| `Check localization.ltx! Current language: <код>` | a language is selected whose folder is not in the game's `configs\text\` | one addon cannot add a new language, only a `rus` / `eng` translation |
| `Invalid max distance.` | the `.ogg` has no X-Ray ogg comment | add the comment, like the sound you replace has |

- The engine does not write the file name in `Duplicate section` and `Can't find section`: search for the section name in the `gamedata` of your addon and the game.

More: [Common patch errors](../../patches/#common-mistakes), [Common problems](../../troubleshooting/#common-problems).

## How do I add my own map spot without "XML node not found"?

The spot type that a script passes must be a node of `configs\ui\map_spots.xml`. Add it with an XMLOverride patch — to both `map_spots.xml` and `map_spots_16.xml` — or use a base game type (`treasure`, `ui_pda2_trader_location`, and others).

For more (a patch and call example): "[How do I place a marker on the PDA map?](../pda/#how-do-i-put-a-marker-on-the-pda-map)".

## Why does "wrong size for table in section communities_sympathy" crash the game?

The engine requires in `[communities_sympathy]` (`configs\creatures\game_relations.ltx`) exactly one line for each faction from the `communities` list of the `[game_relations]` section. If you added a faction, add a line as well.

```ini
; gamedata\configs\mod_system_my_faction.ltx
![communities_sympathy]
; one line per new faction, like the base game factions
my_faction = 0.0
```

- To add the faction itself (to the end of `communities`), see "[How do I add my own NPC](../items_npc/#how-do-i-add-my-own-npc-profile-character-dialog)".

## What do I do about heap corruption (c0000374)?

`reason: heap corruption` means someone corrupted heap memory earlier, and it was noticed later, when allocating or freeing memory. The place in the stack is not the place of the bug. Lua code and configs do not corrupt the heap directly: it is a native code bug (the engine or a plugin) that your data could only provoke.

- Your addon without a plugin: collect repro steps, attach the log and the `.dmp` from `appdata\crashreports\`, and pass them to the game developers.
- An addon with a plugin: check for buffer overruns and for memory freed by the wrong side. Under the Plugin API rules, whoever allocated the memory frees it.
- If it repeats on the same action, find the addon by halving (below) and report after which addon and action it happens.

More: [Interface rules](../../../plugins/api/conventions/#interface-rules).

## How do I read a Lua error with [addon:&lt;id&gt;]?

The engine calls addon callbacks (hooks, conditions, effects, binders, buttons, timers) in a protected way: the game does not crash, and the log gets a line with `[addon:<id>]`, what failed, and a stack. An error in an event handler is a `Script callback [...] failed` line with a file and line number.

```
! [addon:my_cache] condition 'my_cache_ready' of xr_conditions (false) failed:
...\scripts\my_cache_main.script:14: attempt to index local 'obj' (a nil value)
! Script callback [actor_on_update] failed: ...\scripts\my_cache_main.script:31: attempt to call global 'update_spot' (a nil value)
```

| Message | Common cause |
|---|---|
| `attempt to index local 'obj' (a nil value)` | the object is not found: `level.object_by_id` for an offline object, `db.actor` in the main menu |
| `attempt to index global 'my_cache_utils' (a nil value)` | there is no script with this name in the root of `scripts\`, or it has a syntax error (it is in the log above) |
| `attempt to call global 'update_spot' (a nil value)` | the function is not declared, or is declared `local` below the call site |
| `attempt to call method 'section' (a nil value)` | the object has no such method: a server object instead of a game object, or vice versa |

```lua
local function on_update()
  local obj = level.object_by_id(cache_id)
  -- an offline object, or deleted: nil, exit
  if not obj then
    return
  end
  utils.debug("[addon:my_cache] %s online", obj:section())
end
```

- If the line number does not match the file, the script is merged. Look for the line `~ [merge] <скрипт>:<N> comes from <id>` below the error.

More: [Errors](../../lua/#errors), [Protected callback calls](../../lua/#protected-callback-calls).

## How do I find the addon that causes a crash?

By halving. In the launcher, turn off half of the addons and repeat the steps. If the crash remains, the culprit is in the enabled half. If it is gone, it is in the disabled half. Repeat with the suspect half until one addon remains.

```
20 addons -> turn off 10 -> crash is there -> the culprit is among the 10 enabled
10 -> turn off 5 -> no crash -> among the 5 disabled
5 -> 3 -> 2 -> 1
```

- Turn off dependencies together with the addons that depend on them. Otherwise the addons become `failed` and the test is unfair.
- If the crash goes away only when **two** addons are enabled, it is a conflict: `addon_conflicts`, `addon_merges`, `dltx_conflicts`.
- Test on a new game: a save may not load without a disabled addon (a location pack, a `save_bound` slot).

More: [How do I turn an addon on or off and change the order?](../publish_install/#how-do-i-enable-or-disable-an-addon-and-change-the-order), [How do I tell that two addons conflict?](../conflicts/#how-do-i-tell-that-two-addons-conflict).

## What do I attach to a bug report?

For a catalog addon's author, use the "Report a problem" button in the addon card in the launcher. For the game developers, attach the same set of files.

- The log: the whole last launch, from the `Game started` line to the end.
- `GlobalWar\appdata\logs\addons_report.json` — addons, order, rules, and conflicts.
- The `crash_<дата>.zip` archive (or `.dmp`) from `GlobalWar\appdata\crashreports\`, if the game crashed.
- Repro steps: what you did, on which location, new game or save; the save itself, if the crash is on load.
- The game and addon versions; the addon list is the output of the console command `addon_list`.
