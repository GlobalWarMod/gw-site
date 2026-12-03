---
title: "How the game assembles addons"
description: "What the engine does with addons from launch to exit and in what order: where the manifest is read, when a plugin is loaded, when files and patches are overlaid, when your Lua is called."
sidebar:
  label: "How the game assembles addons: from launch to save"
  order: 20
importedUpdated: 2026-11-23
---

See also: "[Glossary](../glossary/)", "[What's new in the Addons API](../changelog/)", "[How-to and FAQ](../howto/)", "[Addons](../)".

## Diagram

```
 game launch
   |
 [1] addon discovery: -addon_dir folders, then GlobalWar\addons\
   |   (by the appdata\addons.ltx list, if there is one)
 [2] manifests, api_min, depends / patches / load_after -> order
   |
 [3] plugins of regular addons: trust, sha256, api_min
   |   (plugins of packs and slot providers - later, in [5])
 [4] location packs, the slot catalog; the base game's Lua state (no addons)
   |
   v
 right after the game materials, before the interface and menu
   |   (-start / -load: at the end of engine startup, before the level)
   |
 [5] content assembly (ApplyContentSet)
   |   [conflicts] rules -> merge plan -> layers -> addons_merged
   |   layers: base game < addon:<id> < slot:<slot>:<id> < addons_merged < pack
   |   system.ltx, game.ltx with DLTX patches -> init_game_globals data
   |   plugins of packs and providers -> strings (XMLOverride) -> caches
 [6] new Lua state: _g -> on_register_classes -> on_load
   |   -> menu, settings, PDA -> on_slot_active of providers
   v
 main menu <--- slot, pack, [conflicts] change: [5] and [6] again
   |
 [7] new game / save load
   |   the save selects the pack and save_bound providers -> [5], if needed
   |   -addon_strict -> new Lua state (on_load) -> on_game_start
   |   of the base game -> on_game_start of addons -> save objects without a
   |   section are skipped -> on_save_objects_skipped -> alife_on_load
   v
 session: saving writes the pack, save_bound slots, Lua and plugin data
   |
 exit: on_unload, addons_report.json report
```

## Discovery, manifests, and order

Steps [1] and [2] of the diagram. They run once per launch, before any Lua code.

1. The engine reads `appdata\addons.ltx`. In the log: `* [addons] Plugin API 0.1.0, platform ..., N search root(s), list appdata/addons.ltx`.
2. It looks for folders with `addon.ltx` one level deep: first in each `-addon_dir`, then in `GlobalWar\addons\`. If `addons.ltx` has a list, only the listed and enabled addons work from the game folder; the rest are `disabled`.
3. It reads the manifest of each addon and checks `api_min`. An error — the addon is `failed`, a duplicate id — `skipped`.
4. It builds the addon order: the base is the discovery order, `depends` and `patches` place the needed addons earlier, `load_after` is a soft "after".

The order is the same for everything that follows: plugins, layers, patches, `on_load`.

More: "[Where addons live](../layout/#where-addons-live)", "[Addon order](../layout/#addon-order)", "[Discovery and loading](../../plugins/loading/)".

## Plugins

Step [3]. In addon order the engine checks the dependencies and `patches` targets once more (a dependency could have failed on its own plugin) and loads the plugins.

- Before loading: `trust` from the launcher list (`index` — not loaded), `plugin_sha256` and `plugin_consent`, a match of the `api_min` major. For addons from `-addon_dir` the hash is not checked.
- The plugin of a location pack or slot provider is only marked here. It is loaded in [5], while its pack or provider is active.
- A plugin with `required = true` failed to load — the addon is `failed`.
- The result in the log: `* [addons] N addon(s) found, M active, K plugin(s) loaded`.

More: "[Library check](../../plugins/loading/#library-check-plugin_sha256-and-plugin_consent)".

## Packs, slots, and the first Lua state

Step [4].

- Among the active addons the location packs are found, and the slot catalog `configs\misc\slots\slots.ltx` and the addons' `[slots_declare]` are read.
- The first Lua state is created. The addon content is not mounted yet: it sees only the base game, `on_load` is not called in it, and right after the content assembly [5] it is recreated.
- What to mount is chosen: the pack (`-level_pack`, `-slot world=`, `g_level_pack`) and the providers (`-slot`, `[slots]`).
- The engine reads the `gamemtl.xr` materials even earlier, at startup. The slot catalog is also read before mounting. So replacing them and patches from an addon have no effect.

More: "[When content is overlaid](../files/#when-content-is-overlaid)", "[Choosing a provider](../slots/#choosing-a-provider)", "[Choosing the active pack](../location_packs/#choosing-the-active-pack)".

## Content assembly

Step [5] is done by a single procedure (`ApplyContentSet` in the code). At game start it runs right after the game materials, before the interface and the main menu are created (the log has `- [level_pack] the content of the start is mounted before init_game_globals, ...` before it): the interface and menu are built already on the addon layers, Lua is restarted after the interface is created and the factions, profiles, and dialogs are loaded (before the menu), and `gw_slots.on_slots_applied`, `gw_slots.on_merge_report`, and the `addons_content_applied` event (`"startup"`) arrive on the first frame of the main menu. When starting straight into a level (`-start`, `-load`) the procedure runs at the end of engine startup, before the level; a change in the menu — on the next menu frame. In the log: `* [slots] applying the content of the start: world '...' -> '...'`.

1. Background file reads and sounds are stopped.
2. The plugins of the packs and providers that are being turned off are unloaded.
3. Layers. First the player's `pair:` and `file:` rules are applied. Then the merge plan is built: which `.ltx`, `.xml`, `.script` files are merged, with which deltas and compatibility patches. Then the layers are mounted, and the merged files go into the `addons_merged` layer. Conflicts go to the log and to `addon_conflicts`.
4. `system.ltx` and `game.ltx` are reread, and DLTX patches are applied while reading. Then `faction_editor_config.ltx` and the `init_game_globals` data: dialogs, info portions, profiles, factions, ranks. Then the plugins of the active packs and providers are loaded. If a required one failed to load, its pack or provider is rolled back to the base game, and the step is repeated.
5. The string table is recreated. XMLOverride patches are applied on every XML read: for strings here, for UI when the window is built.
6. The model, texture, and sound caches are reset; the weather and UI textures are reread.
7. The levels are scanned, the pack becomes active, and the choice is written to `user.ltx` (`g_level_pack`).
8. Lua is restarted (see below), the `addons_report.json` report is written, and the `addons_content_applied` bus event is sent. In the log: `* [slots] the content is applied, N sec`.

If there is nothing to mount (no addon with content, no provider, no pack), the procedure is not run.

More: "[File system layers](../files/#file-system-layers)", "[Merging replacements of one file](../files/#merging-replacements-of-one-file)", "[Patches](../patches/)", "[Changing the pack: what is reread](../location_packs/#pack-switch-what-is-re-read)".

## Lua state with addons

Step [6]. Every new Lua state is built the same way:

1. The old state ends: the addons' `on_unload` in reverse order.
2. The shared scripts (`_g.script` and others), registration of the base game classes, then the addons' `on_register_classes`.
3. The `engine_on_script_start` bus event: plugins see the new state.
4. `on_load(ctx)` of the active addons in order. Here are the registrations in the registries (`addons.register_*`), hooks, options. In the log: `* [addons] Lua entries: N of M loaded`.
5. The scripts build the main menu, the settings window, and the PDA from the registries.
6. `on_slot_active(slot, provider)` of the active providers, then `ui_main_menu.on_slots_applied`.

An error in `on_load` removes the registrations of that addon; the other addons go on.

More: "[Lua states and when on_load is called](../lua/#lua-states-and-when-on_load-is-called)", "[Entry module functions](../lua/#functions-of-the-entry-point-module)", "[Provider entry point](../slots/#provider-entry-point)".

## Changing a slot or pack in the menu

A choice in the settings (the "Appearance" section), `slot_select`, `level_pack.switch`, and `[conflicts]` rules from the console trigger the same assembly [5] and a new Lua state [6]. This happens on the next menu frame and only with no session loaded. Layers shared by the old and the new set are not remounted. A `restart` slot only writes the choice until the next launch.

**An exception is a live slot** (`apply = live`, interface slots: PDA, HUD, minimap, inventory, cursor, and others), if the set of the old and new provider consists only of files from `configs\ui\`, `textures\ui\`, `textures\map\`, without `entry` and a plugin. It changes on the next frame both in the menu and **during the game**, without a new Lua state: the layers are rebuilt, the interface is built again, then `gw_slots.on_slots_live_applied` is called and the `ui_on_slot_live_applied` event arrives. The other slots chosen during the game wait for the exit to the main menu and go through a regular change (items [5], [6] above).

More: "[Choosing a provider](../slots/#choosing-a-provider)".

## Session start and saves

Step [7].

- **Loading a save.** The save remembers the pack and the `save_bound` slot providers. A different installed pack or provider is turned on before loading ([5] again). If it is not installed, the load is canceled. A different `save_compat` of the pack also cancels the load.
- **`-addon_strict`.** With unresolved merge conflicts, a new game and a load do not start. The check runs on the set the save will be loaded with.
- **Lua.** A new Lua state, the addons' `on_load`: there is no simulation yet, `alife()` is `nil`. Then the base game's `start_game_callback`, inside it — `on_game_start` of the base game modules. After it — `on_game_start` of the addon modules, one protected call per module.
- **Save objects.** An object whose section no longer exists is skipped together with its contents. References to it are removed, and references to vanished ammo, scopes, and upgrades are reset. Then the `on_save_objects_skipped` event (Lua), `alife_objects_skipped` (plugins), then `alife_on_load`.
- **Saving.** The engine writes the pack and `save_bound` slot keys. A `save_state` value that `marshal` cannot write is removed from the save with an error in the log; the rest is saved.
- **Exit.** `on_unload`, the `addons_report.json` report (`exit`).

More: "[Saves](../saves/)", "[Pack and saves](../location_packs/#the-pack-and-saves)", "[Slots and saves](../slots/#slots-and-saves)", "[Strict mode](../files/#unresolved-conflicts-and-strict-mode)".

## What this means for the author

- In `on_load` — registrations only: the world does not exist yet. Subscriptions to game callbacks go in `on_game_start`.
- You must register in every Lua state: that is why `on_load` is called every time.
- Configs, XML, and strings are reread only during content assembly. To apply a file edit made during the game, restart the game or change the content in the menu.
- An addon lower in the order wins in files and patches, but in the Lua registries the first registration wins for the same name.
- What is read before mounting (`gamemtl.xr`, `slots.ltx`) cannot be changed by an addon.
- To check the order and layers without the game: `gw_merge plan`; in the game: `addon_list`, `addon_conflicts`.
