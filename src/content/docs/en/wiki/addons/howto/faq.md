---
title: "Addon FAQ"
description: "Short answers to common questions from addon authors."
sidebar:
  label: "FAQ"
  order: 113
importedUpdated: 2026-11-20
---

## Where is the game log?

`GlobalWar\appdata\logs\openxray_<имя пользователя>.log`. The file holds several last launches, and each starts with the line `========== Game started: <время> ==========` — read from the last one. Addon lines are marked `[addon:<id>]`; the `*` prefix is information, `~` is a warning, and `!` is an error. `utils.debug` debug lines are written only when the game is launched with `-logs` (or `-dbgdev`). Next to it is the report `addons_report.json`: the addons, layers, and conflicts of the last launch.

More: "[Where to look](../../troubleshooting/#where-to-look)".

## An addon does not load. Where do I look?

Open the console and run `addon_list`: addons in load order, the state, `reason=`, and a legend of states under the list. If the addon is not in the list, its folder is deeper than one level, there is no `addon.ltx`, or `-addon_dir` points at the addon folder itself (the engine hints at this with a `~ [addons] ...` line at the start of the log).

```
addon_list
- [addons] legend:
-   addon  active      works, with its plugin or without it
-   addon  failed      does not work: a manifest error, a dependency, a required plugin (see reason)
-   addon  disabled    switched off in appdata/addons.ltx or not listed there (enable it in the launcher, or run the game with -addon_dir)
```

- `disabled`, `not listed in appdata/addons.ltx` — turn the addon on in the launcher or connect it with `-addon_dir`.
- `failed` — a manifest, dependency, or `api_min` error: the reason is in `reason=`.

More: "[Common problems](../../troubleshooting/#common-problems)".

## What does "manifest has no [addon] type" mean?

`[addon]` has no `type` field (or it is empty). The engine does not reject such an addon and treats it as `content`, but the catalog will not accept a version without `type` (`manifest_no_type`). Write the type by the addon's main purpose: `content`, `graphics`, `audio`, `script`, `ui`, `localization`, `library`, `location`. The engine treats only `location` specially (a location pack, if it has `gamedata\spawns\all.spawn`). The other types are needed by the catalog and the launcher's filters.

More: "[Addon types](../../../plugins/manifest/#addon-types)".

## Do I need api_min?

Only an addon with code (`[lua]`, `.script` / `.lua` files, `[plugin]`): `api_min = 0.1.0`. A content-only addon does not need the field.

More: "[Does my addon need api_min?](../dependencies/#does-my-addon-need-api_min)"; for the current API version and what changed in it, see "[Which api_min to write](../../changelog/#which-api_min-to-write)".

## Can I save files in cp1251?

Not `addon.ltx` and the `catalog/` card: the catalog accepts only UTF-8 (a BOM is a warning). The engine also reads files in `gamedata\` in cp1251, but with warnings in the log. Save new files as UTF-8 without BOM. In LuaJIT, `string.len` and `string.sub` count bytes, and a Cyrillic letter in UTF-8 is two bytes.

More: "[What encoding should I use for files?](../configs_strings/#what-encoding-should-i-use-for-files)".

## Why are my Lua changes not applied?

Scripts are read when the Lua state is created: a changed file is picked up on a save load, a new game, or a content change in the menu. Without a restart, use the console command `addon_reload <id>` (only for an addon from `-addon_dir`, with `trust = local`, or with the `-addon_debug` key). A new file added after the game started is visible only after a restart. `addon_reload` does not reload a script that replaces a base game script, or modules from subfolders (`require`).

- Do registrations (buttons, tabs, options) in `on_load` of the `[lua] entry` entry point — menus and settings are built before `on_game_start`.

More: "[Reloading an addon](../../lua/#reloading-an-addon-addon_reload)"; for when the Lua state is built, see "[How the game builds addons](../../pipeline/#lua-state-with-addons)".

## Why is a changed config, XML, or string not applied?

An addon's configs, XML, strings, and textures are read when the content is built — at game launch, before the interface and main menu are created (see "[When content is applied](../../files/#when-content-is-overlaid)"). If you changed a file, restart the game or change the content in the menu (`addon_reload` does not re-read them). If a `mod_*` patch was not applied, the log has no line `<патч> patches <цель>`: check the name (`mod_<цель>_<что угодно>`) and the folder (the same as the target's). An addon does not change `gamemtl.xr` materials and the `slots.ltx` slot catalog at all.

More: "[What is not picked up or needs a restart](../../troubleshooting/#what-is-not-picked-up-or-needs-a-restart)"; for when content is built, see "[How the game builds addons](../../pipeline/#content-assembly)".

## Why does my file have no effect even though it is in the addon?

Find out who provides the file now: the console commands `addon_resource <имя>` (for example, `addon_resource item\item_food`) and `addon_conflicts <id>`. Common causes: the path does not match the path in the game (content must be in the addon's `gamedata\`), the file is provided by another addon lower in the order, the file is in `[private]`, or the file is in a `.db` archive (archives in an addon are not connected).

More: "[Console commands](../../files/#console-commands)".

## Will an error in my Lua crash the game?

Most often no: the engine calls `on_load`, `on_game_start`, and `addons.*` callbacks in a protected way — the error goes to the log with a stack, and the game continues. For example, an addon script that replaces a base game script is not protected.

More: "[What happens if my code has an error?](../lua_events/#what-happens-if-my-code-has-an-error)".

## Why does the line number in a Lua error not match my file?

The script is merged from several addons, and the number is the line of the **merged** file. Below the error, the engine writes `~ [merge] <скрипт>:<N> comes from <id>` — whose line it is. The whole merged file and the line map are in the console command `addon_merge_show <скрипт>`.

## Can an addon break saves?

An ordinary addon cannot: a save loads with any set of addons. If an addon was turned off, on load the engine skips its items, NPCs, and squads (with everything inside them), removes references to them, and resets what base game items no longer have (ammo outside `ammo_class`, a scope, an upgrade). The log has `~ [save] ... skipped` lines. The items will not come back even if you turn the addon on again. Only the save of a location pack and of a `save_bound` slot provider fails to load if they are missing (for a pack, also with a different `save_compat`).

- Clean up an addon's data by object ids on the `on_save_objects_skipped` event; save time through `utils.CTime_to_table`.
- Mark a version that breaks old saves with `breaks-saves` in the first line of the release notes.

More: "[Saves](../../saves/)".

## Do ordinary addons work together with a location pack?

Yes. The addons' shared content stays mounted, and the pack lies above all layers: with the same file, the pack wins. An addon that refers to levels, smart terrains, or spawns of the game's world may not find them in another pack's world — that is the addon author's concern.

More: "[Location packs](../../location_packs/)".

## How many addons can I install?

There is no separate limit on the number of addons. The limits are in the interface (settings and PDA tab buttons scroll; there are four shared bind lines for engine actions `kCUSTOM12..15` for all addons, while your own key group `addons.register_key_group` has no action limit) and in common sense: the more addons change the same files, the more conflicts.

More: "[Interface limits](../../troubleshooting/#interface-limits)".

## Do addons affect performance?

The game reads an addon's files (textures, models, configs) through its layers the same way as game files. Mounting happens once, at game launch (and again on a content change in the menu). Merged files are cached (`appdata\addons_merged\cache\`), and a repeat launch takes them from the cache. Speed in the game depends on your Lua code: heavy work in frequent callbacks (`actor_on_update`) costs frames. If Lua is not fast enough, use a plugin.

More: "[How do I avoid dropping FPS?](../lua_events/#how-do-i-avoid-dropping-fps)".

## Do I need the launcher for a plugin to work?

No: without an `appdata\addons.ltx` file, and for addons from `-addon_dir`, the plugin loads without a check. An addon installed by the launcher needs the player's consent (`trust = local`).

More: "[Will my addon's plugin load for a player?](../publish_install/#will-my-addons-plugin-load-for-the-player)".

## How does a player report a bug in an addon?

For a catalog addon, use the "Report a problem" button in the addon card in the launcher: it opens the Issues of the addon's GitHub repository. Attach the log (`openxray_<пользователь>.log`, the last launch) and `appdata\logs\addons_report.json` — it has the addon list, order, rules, and conflicts.

## How do addon types differ?

The type is the addon's main purpose: `content` (items, weapons, NPCs), `graphics` (textures, models, shaders), `audio`, `script` (mechanics in Lua and plugins), `ui`, `localization`, `library` (a library for other addons), `location` (a location pack). The engine treats only two kinds specially. For a location pack (`location` with `all.spawn`), the whole `gamedata\`, Lua, and plugin work only while the pack is active. For a slot provider (`[slot.<слот>]`), Lua and plugin work while its provider is selected, and the shared `gamedata\` is always applied. A plugin can be in an addon of any type.

More: "[Addon types](../../layout/#addon-types)".

## Can I release a patch for someone else's addon?

Yes: a separate addon with DLTX / XMLOverride patches to that addon's sections and files, with the order set by `depends`, `load_after`, or `patches`, so your patch is applied after it.

More: "[Can I patch another addon's file?](../configs_strings/#can-i-patch-another-addons-file)".

## How do I translate an addon?

Add your own string tables in the addon's `gamedata\configs\text\rus\` and `text\eng\` with the same ids. A string that is missing in the current language is taken from the fallback language (`fallback_language`, in the game it is `eng, rus`), see "[String tables](../../patches/#string-tables)". A separate translation addon (`type = localization`) is the same string files, placed after the translated addon in the order.

More: "[How do I add my own translation strings?](../configs_strings/#how-do-i-add-my-own-translation-strings)", "[How do I make a translation addon?](../sounds_localization/#how-do-i-make-a-translation-addon)".

## How do I test several addons together?

Put them in one or several folders and launch the game with `-addon_dir` (the key can be repeated; the order is by keys, and inside a folder by subfolder name) and `-addon_strict`, then look at `addon_list`, `addon_conflicts`, `addon_merges`, `dltx_conflicts`.

More: "[How do I check an addon setup for conflicts before the game?](../conflicts/#how-do-i-check-an-addon-setup-for-conflicts-before-the-game)".

## Will an addon made on an older game version work?

An addon without whole-file replacements of game files (patches, hooks, its own content) usually works as is, if `api_min` fits. An addon that replaced a game `.ltx`, `.xml`, or `.script` file entirely may roll back the new game version's edits in that file. The catalog carries such replacements by the delta (the launcher puts it in `.gw_merge\`); specify `game_version` in the manifest — the tag of the game the replacements were made on. It is better to rewrite the replacement as a patch or a hook.

More: "[An addon on an older game version: the delta](../../files/#an-addon-on-a-previous-game-version-delta)".

## Can I name the folder differently from the id?

You can: the engine takes the id from `addon.ltx`. But the launcher installs addons into `addons\<id>`, and in `appdata\addons.ltx` the `[addon.<id>]` section without `path` points exactly at `addons\<id>\` — for a folder with a different name you need `path`. It is simpler to name the folder like the id.

## Can I put a .db archive in an addon?

No: `.db` / `.xdb` archives inside an addon are not connected (`! FS: layer '<слой>': archives are not mounted from a layer, skipped`), and the catalog does not accept them. Put files loose in `gamedata\`.

## Can paths and folders have Cyrillic characters?

Yes: the game folder, addon folders, `-addon_dir`, and save names in `-start` / `-load` can contain Cyrillic. An addon id is only `a-z 0-9 _`.

## What does the -addon_debug key do?

It turns on a verbose addon host log: which folders are scanned, whether `appdata\addons.ltx` exists, and which folders with several addons inside are not loaded. It also allows `addon_reload` for any addon.
