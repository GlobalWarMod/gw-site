---
title: "Addon glossary"
description: "Short definitions of the words used in the \"Addons\" section. Each term ends with a link to a detailed page."
sidebar:
  label: "Glossary"
  order: 19
importedUpdated: 2026-11-23
---

See also: "[How the game assembles addons](../pipeline/)", "[What's new in the Addons API](../changelog/)", "[How-to and FAQ](../howto/)", "[Addons](../)".

## Addon and manifest

- **Addon** — a folder with an `addon.ltx` manifest. The engine finds it at startup and overlays its `gamedata\` on top of the game without changing the game files. Turn the addon off and the game is back to what it was. More: "[Addons](../#what-an-addon-is)".
- **Manifest `addon.ltx`** — a file in the root of the addon folder with the sections `[addon]`, `[lua]`, `[private]`, `[slot.<slot>]`, `[location]`, `[plugin]`, and others. Without it the folder is not an addon. More: "[Addon manifest](../../plugins/manifest/)".
- **id** — the unique name of the addon in `[addon] id`: only `a-z`, `0-9`, `_`, up to 64 characters. The addon is visible by it in the log (`[addon:<id>]`), in the `depends` of other addons, and in the launcher list. More: "[The addon section](../../plugins/manifest/#the-addon-section)".
- **type** — the main purpose of the addon: `content`, `graphics`, `audio`, `script`, `ui`, `localization`, `library`, `location`, `total_conversion`. The catalog requires this field; without it the engine treats the addon as `content` (with a warning). The engine handles `location` (a location pack) and addons that have a slot provider in a special way. More: "[Addon types](../layout/#addon-types)".
- **api_min** — the minimum Addons API version as `MAJOR.MINOR.PATCH`, currently `0.1.0`. Needed by addons with code (`[lua]`, scripts, `[plugin]`); it is not set for a content-only addon. More: "[What's new: version policy](../changelog/#versioning-policy)".
- **depends** — a hard dependency: without the required addon (or with a wrong version) your addon is `failed`. The dependency is placed earlier in the order. More: "[Dependencies: depends](../../plugins/manifest/#dependencies-depends)".
- **load_after** — a soft order: "if these addons are installed, go after them". A missing addon is not an error. More: "[Dependencies and load_after](../layout/#dependencies-and-load_after)".
- **Addon order (load order)** — one list for everything: loading plugins, file layers, applying patches, calling `on_load`. An addon lower in the list lies higher and wins for the same file. The console `addon_list` shows it. More: "[Addon order](../layout/#addon-order)".
- **Addon state** — `active` (working), `failed` (an error in the manifest, a dependency, or a required plugin), `skipped` (a duplicate id or a compatibility patch without its addons), `disabled` (turned off in the launcher list or not added to it). Visible in `addon_list`. More: "[Discovery and loading](../../plugins/loading/)".
- **`appdata\addons.ltx`** — a file next to `user.ltx`: the addon list from the launcher (`[addons]`, `[addon.<id>]`), the choice of providers `[slots]`, and the player's rules `[conflicts]`. If it contains an addon list, only the listed addons from `GlobalWar\addons\` work. More: "[The appdata\addons.ltx file](../layout/#the-appdataaddonsltx-file)".
- **`-addon_dir`** — the launch key `-addon_dir "<folder>"`: the engine looks for addons in this folder too. Such addons are always enabled; the launcher list does not apply to them. Handy for development. More: "[Where addons live](../layout/#where-addons-live)".

## Files and conflicts

- **Layer** — a folder that the engine mounts on top of the game file system. From bottom to top: base game → shared addon content `addon:<id>` → provider sets `slot:<slot>:<id>` → merged files `addons_merged` → location pack. A file in the upper layer hides the file with the same name in the lower one. More: "[File system layers](../files/#file-system-layers)".
- **Winner** — the layer that provides the file in a file conflict, that is, when one path lies in the layers of two different addons (console `addon_conflicts`). The reason for winning (`resolved_by`): `player`, `slot`, `pack`, `pair`, `load_after`, `order`, and `merge` for a merged file. More: "[Who wins](../files/#who-wins)".
- **Rules `file:` / `pair:` / `atom:`** — the player's rules in `[conflicts]` of the `appdata\addons.ltx` file. `file:` gives the file to the specified addon or to the base game (`core`), `pair:` puts one addon above another in all shared files, `atom:` chooses the winner of one atom of a merged file. Console: `addon_file_winner`, `addon_pair`, `addon_atom_winner`. More: "[Player rules: \[conflicts\]](../files/#player-rules-conflicts)".
- **`[private]`** — a manifest section with file masks. Such files do not hide base game files with the same name and are visible only under the `@<id>` alias. Works for textures and models. More: "[Private files](../files/#private-files-private)".
- **Alias `@<id>`** — a second name for the addon's textures and models: `textures\@<id>\...`, `meshes\@<id>\...`. The addon model takes its own textures through the alias; base game models take the base textures. More: "[Alias @&lt;id&gt;](../files/#alias-id)".

## Merging

- **Merge of replacements (merge)** — if two or more addons replace one base game `.ltx`, `.xml`, or `.script` file entirely, the engine builds a file with the edits of all of them. Merged files lie in the `addons_merged` layer (the `<appdata>\addons_merged\` folder). An addon built for a previous game version (`game_version`) is first transferred to the current base game by the delta `.gw_merge\delta.json`. Textures, models, and sounds are not merged. More: "[Merging replacements of one file](../files/#merging-replacements-of-one-file)", "[Delta](../files/#an-addon-on-a-previous-game-version-delta)".
- **Three-way merge** — comparing each addon's copy with the common ancestor, the base game file: you can see what each one changed, and edits in different places add up. Inside a function or a multiline value that both changed, the edits are merged line by line (diff3 with the base game). More: "[Atoms](../files/#atoms)".
- **Atom** — the smallest part of a file that the merge takes whole: an ltx section key, an XML node, attribute, or text, a top-level Lua statement (a function, `local`). Different atoms from different addons are merged; one atom with different edits is a conflict. More: "[Atoms](../files/#atoms)".
- **Strict mode** — the `-addon_strict` key: with unresolved merge conflicts, a new game or a save load does not start, and the menu shows a list. More: "[Unresolved conflicts and strict mode](../files/#unresolved-conflicts-and-strict-mode)".
- **gw_merge** — a console utility on the same merge library as the engine. It ships with the game release: `<game>\bin\gw_merge.exe`. It merges files, makes a draft of a compatibility patch, and checks the addon build without starting the game. More: "[How to make a patch: gw_merge](../patches/#how-to-make-a-patch-gw_merge)".
- **Plan (`gw_merge plan`)** — the `gw_merge plan` command: the same decisions as the engine makes, but on folders and without starting the game. Which addons work and in what order, the layer stack, what is merged. The result is JSON. More: "[Merging outside the game: gw_merge plan](../files/#merging-outside-the-game-gw_merge-plan)".

## Patches

- **Patch (`mod_*`)** — a file `mod_<target name>_<anything>.<extension>` in the same folder as the target under `configs\`. It contains only changes. Patches from different addons to one file are all applied, in addon order. More: "[Patch file name and location](../patches/#patch-file-name-and-location)".
- **DLTX** — ltx patches: `![section]` edits an existing section, `!![section]` deletes it, `>key` and `<key` append and remove list items. It applies to the whole root tree (`system.ltx`, `game.ltx`) together with files from `#include`. More: "[DLTX: ltx patches](../patches/#dltx-ltx-patches)".
- **XMLOverride** — XML patches: the same root and tag path as the target; the `override` attribute says what to do with the node (`replace`, `add`, and others). Works for UI, `gameplay\`, and string tables. More: "[XMLOverride: XML patches](../patches/#xmloverride-xml-patches)".
- **Compatibility patch (`patches=`)** — a separate small addon with `[addon] patches = <a>, <b>`. It works only while all the listed addons are active, loads after them, and resolves the atom conflicts of their merge. More: "[Compatibility patches](../patches/#compatibility-patches-addon-patches)".
- **Patch fragment (`merge\`)** — a file `merge\gamedata\<base game file path>` of a compatibility patch. It holds only the needed atoms (functions, keys, nodes) in their resolved form. The `merge\` folder is not mounted; only the merge reads it. More: "[Fragments](../patches/#fragments)".

## Slots and location packs

- **Slot** — a subsystem in which exactly one variant works: the main menu, weather, the game world, and others. Base game slots are declared in `configs\misc\slots\slots.ltx`; an addon declares its own slots in `[slots_declare]`. More: "[What a slot is](../slots/#what-a-slot-is)".
- **Provider** — a variant of a slot. An addon becomes a provider with the `[slot.<slot>]` section. The base game is the `core` provider of every slot. The player chooses in the settings (the "Appearance" section of the "Interface", "Sound", and "Weather" tabs), in the launcher, or with the console `slot_select`. More: "[Slot provider](../slots/#slot-provider)".
- **Slot set** — the addon's `slots\<slot>\gamedata\` folder (or the folder from the `files` key). It is overlaid only while the provider is selected and lies above the shared content of any addon. More: "[Slots](../slots/#what-a-slot-is)".
- **`save_bound`, `restart`, and `live`** — slot flags. `save_bound`: the provider is written to the save, and on load the save's provider is enabled. `restart`: the choice takes effect from the next game launch. `live`: the slot changes immediately, both in the menu and during the game, without restarting Lua (only a set of interface files). More: "[Slots and saves](../slots/#slots-and-saves)", "[Live slot change](../slots/#live-slot-switching-and-choosing-during-the-game)".
- **Provider panel** — the provider's own controls in the details window (the "Details" button on the slot row in the settings) in place of the preview and description: the key `[slot.<slot>] panel = <module>` and `addons.register_appearance_panel`. More: "[Provider panel](../slots/#provider-panel)".
- **Location pack** — an addon `type = location` with `gamedata\spawns\all.spawn`: it replaces the game world (spawn, levels, simulation data). It is a provider of the `world` slot; exactly one pack is active. The built-in pack is `gw_base`. More: "[Location packs](../location_packs/#what-a-location-pack-is)".
- **save_compat** — `[location] save_compat`, an integer greater than zero. The pack does not load saves with a different `save_compat`. Raise it when `all.spawn` or the levels change so that old saves break. More: "[Pack and saves](../location_packs/#the-pack-and-saves)".

## Lua

- **Lua entry (`[lua] entry`)** — a module `gamedata\scripts\<module>.script` whose `on_load(ctx)` the engine calls. Without it there is nowhere to register buttons, tabs, and options: the menu is built before the session starts. More: "[Entry point: \[lua\] entry](../lua/#entry-point-lua-entry)".
- **Lua state** — the game's Lua machine. It is recreated entirely after mounting content, when a slot, pack, or rules are changed in the menu, when a new game starts, and when a save is loaded. In a new state all registrations start from zero. More: "[Lua states and when on_load is called](../lua/#lua-states-and-when-on_load-is-called)".
- **on_load / on_unload** — the engine calls `on_load(ctx)` in every Lua state, before the menu, settings, and PDA are built: only registrations here. `on_unload(ctx)` is called at the end of the state. More: "[Entry module functions](../lua/#functions-of-the-entry-point-module)".
- **on_game_start** — a module function in the root of the addon's `scripts\`. The engine calls it when a session starts or loads, after `on_game_start` of the base game modules, as a separate protected call per module. The world already exists here: subscriptions to game callbacks. More: "[Addon scripts](../lua/#addon-scripts)".
- **Registry (`gw_registry`)** — a list of entries that the base game and addons register: PDA tabs, menu buttons and music, Faction Editor tabs, "Appearance" panels, conditions, effects, schemes, key bindings, classes. An addon calls the `addons.register_*` facade, not the internal module. With the same name the first registration wins. The owner of an entry is `opts.owner`, otherwise the addon whose `on_load` is running now, otherwise `unknown`. More: "[General rules](../lua_api/#general-rules)".
- **Hook** — changing a function of the base game or another addon without copying the script: `addons.hook` (around), `addons.hook_before`, `addons.hook_after`, replacement — `opts.replace = true`. Several hooks on one function work together. More: "[Hooks](../lua_api/#hooks)".
- **Protected call** — the base game calls an addon function (a hook, a condition, a bind, a button, an option callback, a tab) so that a Lua error is written to the log with a stack trace, while the game gets a safe value and goes on. More: "[Protected callback calls](../lua/#protected-callback-calls)".
- **Event bus** — one engine bus for Lua and plugins. `RegisterScriptCallback` and `SendScriptCallback` are wrappers over it. All subscribers receive an event; delivery is synchronous. More: "[How the bus works](../../plugins/api/events/#how-the-bus-works)".

## Plugins

- **Plugin** — a native library (`.dll`, `.so`, `.dylib`) of an addon in `bin\<OS>\<architecture>\`, declared by the `[plugin]` section. Needed when Lua is not fast enough or does not give enough access to the engine. More: "[Plugins](../../plugins/)".
- **Plugin API** — the engine's C interface for plugins (`gwp_api.h`). It has one version with the Addons API; the log prints it as `Plugin API 0.1.0`. More: "[Plugin API: versions and compatibility](../../plugins/api/versioning/)".
- **trust and consent (sha256)** — the trust level of an addon, written by the launcher in `appdata\addons.ltx`. Plugins of `index` addons (from the catalog) are not loaded yet. A `local` plugin loads only with the player's consent `plugin_consent`, which is the SHA-256 of the library. If `plugin_sha256` is set, the library hash must match. With `-addon_dir` there are no checks. More: "[Library check](../../plugins/loading/#library-check-plugin_sha256-and-plugin_consent)".
- **Plugin shadow copy** — the engine loads not the library from `bin\` but its copy `appdata\cache\plugins\<id>\<name>_<size>_<time>_<12 digits of SHA-256>.dll`: the original can be rebuilt while the game is running and reloaded with the `plugin_reload` command. Next to it is the hash cache `.sha256`; the `-addon_rehash` launch key does not read it and computes the hashes again. More: "[Shadow copy](../../plugins/loading/#shadow-copy)".
- **`-addon_debug`** — a launch key: debug lines of the addon and plugin host, allows development commands (`plugin_reload` of any plugin, `addon_reload`) and ImGui tools with `dev_only`. More: "[Diagnostics and errors](../../plugins/troubleshooting/#where-to-look)".

## Catalog and launcher

- **Catalog** — the GitHub organization `Global-War-Addons`; each addon has its own repository `<id>`. A version is a GitHub Release with the tag `v<version>`. The catalog CI finds new releases by itself, usually within 15 minutes. More: "[How a version gets into the catalog](../publishing/#how-a-version-gets-into-the-catalog)".
- **Validator** — checking an addon against the catalog rules: manifest, layout, the `catalog/` card, limits. The same validator is in the catalog CI, in the launcher, and in the author tool `gw_addon_tool.pyz check` (exit code 0 — ready, 1 — there are errors, 2 — startup failure). More: "[Checking without the launcher: gw_addon_tool](../publishing/#checking-without-the-launcher-gw_addon_tool)".
- **Author mode** — a launcher window (the "Addons" view → "Author mode"): checking, packing, and publishing a release on GitHub without Python and `gh`. More: "[Author mode step by step](../publishing/#author-mode-step-by-step)".

## Game data

- **Trader roles `supplies_addons_*`** — empty sections in `configs\misc\trade\supplies_addons.ltx` (`supplies_addons_all`, `supplies_addons_weapons`, and others). Trader assortments inherit them. With a single patch `mod_supplies_addons_<id>.ltx` an item reaches all traders of the role. More: "[How to add an item to a trader](../howto/items_npc/#how-do-i-add-an-item-to-a-trader)".
- **Team number** — the second number of the pair in `communities` of the `game_relations` and `monster_communities` sections. It must be unique. 0..85 (factions), 106..127 (mutants), and 255 are taken. 86..105 are free, and with an engine built after 2026-11-08, 128..254 as well. Add a new faction only to the end of the list. More: "[Limits and diagnostics](../troubleshooting/#what-is-not-picked-up-or-needs-a-restart)".
