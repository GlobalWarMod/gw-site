---
title: "Addons"
description: "This section covers addons without C++: content, configs, XML, strings, and Lua scripts that plug into the game without touching its files. Native plugins (.dll) are described in the section…"
sidebar:
  order: 0
  label: "Section overview"
importedUpdated: 2026-11-27
---

This section covers **addons without C++**: content, configs, XML, strings, and Lua scripts that plug into the game without touching its files. Native plugins (`.dll`) are described in the section "[Plugins](../plugins/)".

## What an addon is

An addon is a folder with an `addon.ltx` manifest. The engine finds it at startup, checks the manifest and dependencies, and mounts its contents on top of the game. The game files stay unchanged: turn the addon off and the game is back to what it was.

What an addon can do without C++:

| Task | How | Page |
|---|---|---|
| Add or replace files: models, textures, sounds, configs, scripts | the addon's `gamedata\` folder is overlaid on the game | "[File replacement and conflicts](files/)" |
| Give a model its own texture without touching the base game's texture of the same name | `[private]` and the `@<id>` alias | same page |
| Change a few keys of someone else's section without copying the whole file | DLTX patch `mod_<file>_*.ltx` | "[Config, XML, and string patches](patches/)" |
| Change an XML interface node or a translation string | XMLOverride `mod_<file>_*.xml` | same page |
| Run your own Lua code at startup, add a menu button, a PDA tab, a settings option, a logic condition, a key binding | `[lua] entry` and the `addons.*` functions | "[The Lua part of an addon](lua/)", "[addons.* reference](lua_api/)" |
| Add your own achievements or an event source for them | file `configs\gw_achievements\<addon id>.ltx`, registries `addons.register_achievement*`, `addons.achievements.*` | "[Achievements](achievements/)" |
| Change the behavior of a base game function without copying its script | hooks `addons.hook*` | "[addons.* reference](lua_api/#hooks)" |
| Offer an alternative for a whole subsystem (main menu, weather, PDA) that the player chooses | slot provider `[slot.<slot>]` | "[Slots](slots/)" |
| Replace the game world: spawn, levels, simulation data | location pack `type = location` | "[Location packs](location_packs/)" |

You need a plugin when Lua is not fast enough or does not give enough access to the engine. An addon with a plugin is still an addon: everything described here works in it too.

## Minimal addon

```
GlobalWar\addons\
  my_tweaks\                       addon folder; the folder name can differ
                                   from the id, but it is simpler this way
    addon.ltx                      manifest: without it the folder is not an addon
    gamedata\                      overlaid on the game's gamedata
                                   while the addon is running
      configs\
        mod_system_my_tweaks.ltx   patch of the system.ltx tree: edits other
                                   sections, does not touch system.ltx itself
        text\rus\st_my_tweaks.xml  addon strings (Russian locale)
        text\eng\st_my_tweaks.xml  addon strings (English locale)
      scripts\
        my_tweaks_main.script      Lua part: the engine calls it by itself,
                                   see [lua] entry
```

```ini
; addon.ltx - manifest. Format and all fields - in the wiki, page "Addon manifest"
[addon]
; unique id: only a-z 0-9 _; the addon is visible by it in the log
; ([addon:my_tweaks]) and in the console
id      = my_tweaks
; MAJOR.MINOR.PATCH: other addons write conditions in depends against this version
version = 1.0.0
; the main purpose of the addon; the list of types is in the manifest. The catalog
; requires this field; without it the engine treats the addon as content (with a warning in the log)
type    = content
; needed by addons with code ([lua], scripts, [plugin]): the minimum version of
; the Addons API. Not set for a content-only addon (textures, DLTX)
api_min = 0.1.0

[lua]
; module gamedata\scripts\my_tweaks_main.script: the engine will call its
; on_load(ctx)
entry   = my_tweaks_main
```

```ini
; gamedata\configs\mod_system_my_tweaks.ltx - DLTX patch. It lies next to
; system.ltx (in configs\), so it applies to the whole system.ltx tree,
; including files from #include.
; "!" - edit of an existing section, not a new section
![wpn_ak74]
; set or replace a key; the other keys of the section stay as in the base game
cost = 15000
```

```lua
-- gamedata\scripts\my_tweaks_main.script
-- The engine calls on_load in every new Lua state (menu, start of a
-- session) before the menu, settings, and PDA are built. Registrations only
-- here; it is too early to touch the game world - it does not exist yet.
function on_load(ctx)
  -- ctx.id, ctx.version - from addon.ltx; utils.debug writes to the log only
  -- when the game is started with -logs / -dbgdev.
  -- Formats work like string.format: %s, %d, %i, %f, %g, %e, %x, %X
  -- with flags, width, and precision (%5.2f), %% - the % sign
  utils.debug("[addon:%s] %s loaded", ctx.id, ctx.version)
end
```

To check the addon, start the game, open the console, and run `addon_list` — the addon must be in the `active` state. If `appdata\addons.ltx` already has an addon list from the launcher, a new folder in `GlobalWar\addons\` will be `disabled` with the reason `not listed in appdata/addons.ltx`. Enable the addon in the launcher or, while the addon is in development, put the addon folder in your own folder outside `GlobalWar\addons\` and start the game with `-addon_dir "<the folder that contains the addon folder>"`. For details on where the engine looks for addons, see "[Layout and mounting](layout/)". For how to release a version to the addon catalog (including from the launcher, "Author mode"), see "[Publishing to the catalog](publishing/)".

Step by step, from an empty folder to the catalog, for four common tasks — replacing a texture, editing a weapon through DLTX, a Lua mechanic with an option and a save, a native plugin — see "[Recipes](recipes/)".

## Sample addons

An end-to-end sample of a Lua addon is [`gwd_quests`](https://github.com/Global-War-Addons/gwd_quests) (in the workspace — `addons_gwd\gwd_quests`): quests as a single Lua table via `addons.register_task`, with rewards, options, and rus/eng strings. Each quest is commented in detail and shows its own technique: a deadline function, `smarts` / `fetch` / `reach` goals and slot goals, events via the `events` field, `givers` as a list of roles, `fail_when` / `fail_if`, the `ammo_for` reward, stages with a return, `send_squad`, `utils.spawn_attack_squad`. Artefact rewards are in the shared module `gwd_quests_rewards`. To mount it: `-addon_dir "C:\Games\stalker\GW\addons_gwd"` (the neighboring team addons from this folder will load together with it — this does no harm).

Small test addons, one topic each, are in `GlobalWar\addons\tests\` (the description and check scenarios are in `tests\README.md`). Only some are listed here; the rest (achievements, plugins, game modes, and others) are in the README. The game does not load them by default: the engine looks for `addon.ltx` only one level deep in the `addons` folder (folders with a leading dot in the name, for example `.staging`, are skipped unless `appdata\addons.ltx` points to them with an explicit path). To mount them:

```
xrEngine.exe -addon_dir "C:\Games\stalker\GW\GlobalWar\addons\tests"
```

| Sample | What it shows |
|---|---|
| `dltx_test_a`, `dltx_test_b` | DLTX (`![sec]`, `>key`, `<key`, changing parents, `!![sec]`), XMLOverride of the main menu and strings, strings from a subfolder, a conflict between two addons |
| `test_entry` | `[lua] entry` and `on_load`: a PDA tab, a main menu button, a custom settings tab, an option in the "Gameplay" tab |
| `test_hooks` | `hook_before` hooks on a class method, `hook` on a module function, `hook_after`; a patch of another addon's option `options.patch`; main menu music tracks |
| `test_require` | `require` of addon modules from the `scripts\` subfolder |
| `test_lua_errors` | an error in `on_load` does not affect the other addons |
| `test_reload` | console `addon_reload <id>` and `on_unload`: removing registrations, unloading and loading modules, carrying game data over via `save_state` / `load_state`, an error in `on_load` during reload |
| `test_slot` | provider of the `ui.main_menu` slot and its `on_slot_active` |
| `test_loading_screen` | [Layered loading screen](slots/#layered-loading-screen) with progress and a pulsing prompt |
| `test_ui_theme` | a global theme with rules for individual windows and controls. [gw_ui interface theme](slots/#gw_ui-interface-theme) |
| `test_lua_errors_slot` | the addon's own slot (`[slots_declare]`) and an error in `on_slot_active` |
| `test_weather` | provider of the `world.weather` slot, tied to the save |
| `test_alias` | `[private]` and the `@<id>` alias: an addon model with its own version of a base texture |
| `test_conflict_a`, `test_conflict_b` | file conflict, `load_after`, `[conflicts]` rules and the console `addon_file_winner` / `addon_pair`, the `addons_report.json` report |
| `test_save_skip` | loading a save with items of a disabled addon |
| `test_reg_rules` | registry rules: owner `unknown` outside `on_load`, `radio` / `button` without `tag` — rejected, a tab with `create` gets `tab_generic`, a PDA tab after the PDA is opened |
| `test_ui_paging` | paging of settings tabs (7 of them) and PDA tabs (5 of them), a column of 14 menu buttons with scrolling and keyboard, `kCUSTOM12` / `kCUSTOM13` binds with `label` in "Controls" |
| `test_paths_cyr` (folder `test_paths_кириллица`) | an addon in a folder with Cyrillic in the name: discovery, mounting, console, and report |
| `test_globals_data` | your own dialog, info portion, profile, and character via DLTX of the `system.ltx` lists, replacement of `creatures\relations\ecolog.ltx`; warnings about unsupported `gamemtl.xr` and `mod_slots_*.ltx` |
| `test_globals_location` | `type = location` without `all.spawn`: mounted as shared content |
| `test_patch_a`, `test_patch_b` | patches with the same name in two addons, `override="add"` of an existing node, a string table named after the patch, a parent after a descendant in DLTX mode, `-dltx_force` |
| `test_a_cyr` (folder `test_a_кириллица`) | a patch with the same name as in `test_patch_a` / `test_patch_b` from a folder with Cyrillic: the lower patch is applied too |
| `test_b_classes`, `test_b_classes_ok` | a Lua error in `on_register_classes`: the classes of the failed addon are not taken, the addon is `failed`, the next addon registers the same `clsid` |
| `test_merge_a`, `test_merge_b`, `test_merge_c`, `test_merge_d` | merging replacements of one file: four addons replace `scripts\ranks.script`, `xr_help_wounded.ltx`, and `ui_st_loadscreen.xml`, edits of different atoms are merged; adjacent edits (`adjacent`), an atom conflict, the `atom:` rule, the strict mode `-addon_strict`, the `comes from` line |
| `test_merge_bad` | the merged `scripts\bind_faction.script` does not compile — rollback to the winner's file (`fallback`) |
| `test_merge_patch` | compatibility patch for the pair `test_merge_a` + `test_merge_d`: `[addon] patches`, the `merge\gamedata\` fragment, the `merge\targets.ltx` fingerprints and `patch_stale` |
| `test_merge_old` | an addon on a previous game version (`game_version`): transfer by the `.gw_merge\delta.json` delta to the current base game, `stale_delta`, a transfer conflict, a warning about an old `game_version` |
