---
title: "Plugins: search and loading"
description: "Plugins are loaded once at game start, before the main menu is shown, earlier than any Lua script, including G.script."
sidebar:
  label: "Search and loading"
  order: 38
importedUpdated: 2026-11-27
---

## When plugins are loaded

Plugins are loaded **once at game start, before the main menu is shown**, earlier than any Lua script, including `_G.script`.

At that moment there is **no level, no ALife, no actor and no game objects yet**. They appear later, when the player starts a new game or loads a save. The engine then restarts Lua, while plugins stay loaded and are not initialized again. The exceptions are a restart after a crash and the `plugin_reload` command (see "[Plugin crash and restart](#plugin-crash-and-restart)").

What this means for a plugin:

- in `gwp_plugin_init` you can only prepare: read settings, allocate memory, register handlers;
- you must not touch the game world in `gwp_plugin_init`, it does not exist yet;
- addon content (configs, strings, dialogs, factions) is mounted later. At game start — right after the game materials, before the interface and the main menu are created (the log has `- [level_pack] the content of the start is mounted before init_game_globals, the UI and the menu are built on it`); when starting straight into a level (`-start`, `-load`) — at the end of engine startup, before the level. The content is rebuilt when a slot provider or a location pack is changed in the menu. Data read in `gwp_plugin_init` is base game data. After every content build the `addons_content_applied` event arrives (the build at startup reports itself on the first frame of the main menu): the plugin re-reads its cache of such data on it. A plugin that was loaded by the content change itself (the plugin of the selected provider) also gets it after its initialization;
- a plugin learns about game start, level load and a Lua restart from events: you can subscribe to them right in `gwp_plugin_init`, see "[Events](../api/events/)".

Loading happens on the main thread. All engine functions are called only from it, unless the reference says otherwise.

## Where the engine looks for addons

The engine goes through the **search roots** and in each of them looks for folders with an `addon.ltx` file one level deep: `<root>/<folder>/addon.ltx`. Nested folders deeper are not scanned, but if a root folder has no `addon.ltx` and **one** of its subfolders has (an archive was unpacked into a folder with the same name: `<root>\x\x\addon.ltx`), the engine gives a hint: `~ [addons] folder <folder> has no addon.ltx, but <subfolder> has: addon.ltx is read only directly in the folder of an addon, one level below a search root - move the contents of <subfolder> up into <folder>`. If several subfolders have `addon.ltx` (a folder with addons, for example the `examples\` of the sources), it is not an error: the line `[addons] folder <folder> has no addon.ltx: the N addons inside it are not loaded from here (to load them, run the game with -addon_dir "<folder>")` is written only with `-addon_debug`. For an addon from the launcher list whose folder has no `addon.ltx`, the same hint is appended to the `failed` reason (see "[What the engine does](#what-the-engine-does)"). Folders whose name starts with a dot (`.staging`, `.trash` — launcher work folders for installing and removing, `.git`) are skipped in any root: they are not considered addons and do not get into the `not listed in appdata/addons.ltx` report. An addon in such a folder is loaded only if the launcher list points to it with an explicit `path`.

The search roots, in order:

1. **The command-line key `-addon_dir <path>`.** It can be given several times. Put a path with spaces in quotes (on all OSes); Cyrillic in the path is allowed (the command line is read as UTF-8). A relative path is counted from the current folder of the process, not from the game folder: when you start with F5 from Visual Studio this is the debugger working folder, so an absolute path is more reliable. It is handy for connecting a development folder outside the game:

   ```
   xrEngine.exe -addon_dir "D:\work\my_plugins"
   ```

   Addons from these folders are always on, the launcher list does not apply to them, and their `trust` is `local`. Their plugins are loaded without a hash check and without the player's consent, with a warning in the log (see "[Library check: plugin_sha256 and plugin_consent](#library-check-plugin_sha256-and-plugin_consent)").

   The exception is an `-addon_dir` that points to the game's addons folder itself (the same path as `$game_addons$`, allowing for a different spelling and junctions): it stays the game folder and is read after the other `-addon_dir` keys, and if there is a launcher list, by that list. In the log: `~ [addons] -addon_dir <folder> is the addons folder of the game: read as the game folder (...)`.

   `-addon_dir` is a folder **with addons**: addons are looked for one level below it. If you point to the addon folder itself (it contains `addon.ltx`), this addon will not be found, and the log gets the hint `~ [addons] -addon_dir <path> is the folder of an addon itself (it has addon.ltx), and addons are looked for one level below -addon_dir, so this one is not loaded: point -addon_dir at its parent folder, "<parent folder>"`. A nonexistent folder gives `~ [addons] -addon_dir <path> does not exist or is not a folder: no addon is loaded from it`.

2. **The shared addons folder `GlobalWar\addons\`.** It is set by an alias in `GlobalWar/fsgame.ltx`, like the other game paths:

   ```
   ; alias name   = recurse| notif| root     | subfolder
   $game_addons$ = false|   false| $fs_root$| addons\
   ;  recurse = false: the engine does not put addon contents (bin/, sources)
   ;  into its file system, it looks for addons itself by addon.ltx.
   ;  $fs_root$ - the game folder (GlobalWar\).
   ```

   If the line is missing, for example in an old `fsgame.ltx`, the same folder `<game>\addons\` is used.

   If there is an addon list from the launcher `appdata/addons.ltx`, the folder is scanned by it: only the addons listed there and enabled work, in its order. Folders that are not in the list are shown in `addon_list` as `disabled` with the reason `not listed in appdata/addons.ltx`. See "[The addon list from the launcher](#the-addon-list-from-the-launcher)".

Identical roots are counted once. A nonexistent root is skipped; with the `-addon_debug` key it is written to the log.

So we keep addons in `GlobalWar\addons\`, and connect development folders outside the game with the `-addon_dir` key: the engine finds the addon by its manifest.

You cannot set several shared folders through `fsgame.ltx`: one line is one alias and one path, and the engine treats a repeated alias name as file corruption and closes the game.

The engine reads only regular files on disk. An addon inside a `.db` archive will not be found: the operating system cannot load a library from an archive.

### Addon files in the game appdata folder: -user_data

This is not a search root, but a data folder: files that an addon keeps outside `gamedata` and saves (`addons.user_data` in Lua, `user_data_*` for plugins — "[Files in the user profile](../api/user_data/)"). By default the root is the appdata folder of the game itself (`$app_data_root$` from `fsgame.ltx`, `<game folder>\appdata\`, where the logs and saves are too); each addon has the subfolder `addons\<id>\`, that is, `<game folder>\appdata\addons\<id>\`. Each copy of the game has its own folder; simultaneously running instances of one copy share it. The `-user_data <folder>` key replaces the root — for tests (a clean profile, two copies of the game on a shared folder) and for a portable installation:

```
xrEngine.exe -user_data "D:\GW test data"
```

A path with spaces goes in quotes, Cyrillic is allowed, a relative path is counted from the current folder of the process. The root is written to the log on first use: `* [addons] user data: the root is <path> (-user_data)`, and without the key — `* [addons] user data: the root is <path> ($app_data_root$ of the game)`.

The base game's own storages (for example, achievement progress) are not here, but in the user profile, and are not available to addons.

## The addon list from the launcher

The file `appdata/addons.ltx` (in the game `appdata` folder, next to `user.ltx`) is the addon list written by the launcher. It decides which addons from the game addons folder work, in what order and with what trust level. The engine only reads the addon list, once at startup; changes take effect at the next game start (the engine itself writes only the `[slots]` and `[conflicts]` sections to this file).

If the file does not exist, all addons found in the search roots are enabled.

If the file exists but cannot be read (an access error, a folder in its place, a syntax error, not a single section in the file), addons are still searched in the roots, but **no plugin is loaded**: hashes and player consents come only from the list, and a broken list must not turn into loading without a check. See "[What the engine does](#what-the-engine-does)".

### Format

Simplified LTX, like the `addon.ltx` manifest: sections `[name]`, lines `key = value`, comments from `;` or `//`. UTF-8 encoding, a BOM is allowed. A line that starts with `#` (`#include` and any other) is a syntax error: the whole list becomes unreadable, and plugins are not loaded (see "[What the engine does](#what-the-engine-does)").

```ini
; appdata/addons.ltx - the addon list.
; Written by the launcher, read by the engine at game start.

[addons]
format = 1                    ; the file format version: the engine understands 1

; One section per addon: [addon.<addon id>]. The section order is the load order.
[addon.gw_npc]
; the addon folder (addon.ltx is in it): relative to the game folder
path          = addons\gw_npc
enabled       = true          ; the addon is enabled
trust         = first_party   ; an official GW addon
; the hash of gw_npc.dll
plugin_sha256 = 9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08

[addon.my_weapons_pack]
; path is not set: the game addons folder + the id,
; that is <game>\addons\my_weapons_pack\
enabled = false               ; the player switched the addon off: the engine does not load it
trust   = index               ; the addon was installed from the catalog

[addon.my_dev_tools]
path    = D:\work\my_dev_tools ; an absolute path: a developer folder outside the game
; a manual installation; enabled is not set - so it is enabled
trust   = local
; the player agreed to load the plugin: the launcher wrote the library hash to both keys
plugin_consent = 2c26b46b68ffc68ff99b453c1d30413413422d706483bfa0f98a5e886266e7ae
plugin_sha256  = 2c26b46b68ffc68ff99b453c1d30413413422d706483bfa0f98a5e886266e7ae
```

The `[addons]` section:

| Key | Required | Default | Description |
|---|---|---|---|
| `format` | no | `1` | The file format version, a decimal number. The engine still reads a file with another number or with a non-number (`1abc`, `1.0`), with a log warning: unfamiliar keys and sections are skipped. The launcher raises the number only if it changes the meaning of existing keys. |

The addon section `[addon.<id>]`: `<id>` is the same id as in `[addon] id` of the manifest in this folder (`a-z`, `0-9`, `_`). The section name is read case-insensitively: `[addon.My_Addon]` is the addon `my_addon`.

| Key | Required | Default | Description |
|---|---|---|---|
| `path` | no | `<game addons folder>\<id>\` | The addon folder that contains `addon.ltx`. You can give: a path relative to the game folder (where `fsgame.ltx` is), for example `addons\gw_npc`; an absolute path; a path from an `fsgame.ltx` alias — `$game_addons$gw_npc\`. Separators are `\` or `/`. The characters `;` and `//` are not allowed in the path: a comment starts with them (quotes do not help). The path must be UTF-8: a path in another encoding (the file saved as "ANSI") makes the addon `failed` with the reason `listed in appdata/addons.ltx, but its folder cannot be resolved: path is not UTF-8 (...)`. |
| `enabled` | no | `true` | `true`, `yes`, `on` or `1` — the addon is enabled; any other non-empty value (`false`, `no`, `0`, a typo) — disabled. An empty value (`enabled =`) counts as a missing key: the addon is enabled. |
| `trust` | no | `local` | The trust level: `first_party` — official GW addons, `index` — addons from the catalog, `local` — a manual installation or a developer folder. Plugin loading depends on it: `index` — the plugin is not loaded (the catalog does not build plugins yet); `local` — the plugin is loaded only with the player's consent (`plugin_consent`); `first_party` — it is loaded, the hash is checked against `plugin_sha256` if it is set. Details — "[Library check](#library-check-plugin_sha256-and-plugin_consent)". It is shown in `addon_list`. An unfamiliar value gives the warning `unknown trust '...' (first_party, index, local), taken as local` and counts as `local`. |
| `plugin_sha256` | no | — | The SHA-256 of the plugin library for the current platform: the file `<addon folder>\bin\<OS>\<architecture>\<[plugin] name>.<extension>` (OS `windows`/`linux`/`macos` with the extension `.dll`/`.so`/`.dylib`, architecture `x64`/`x86`/`arm64`), 64 hexadecimal digits (case does not matter). If the key exists, the library must have this hash before every load, at any `trust`. A value that is not 64 digits is a hash that will not match any library: the warning `~ [addons] appdata/addons.ltx: [addon.<id>]: plugin_sha256 is not 64 hex digits: the plugin of the addon is not loaded`, and the plugin gets the refusal `plugin hash mismatch: plugin_sha256 in appdata/addons.ltx is not 64 hex digits`. An empty value (`plugin_sha256 =`) is the same as no key. |
| `plugin_consent` | no | — | The player's consent to load the plugin of a local addon: the SHA-256 of the same library at the time of consent, 64 hexadecimal digits. Needed only by an addon with `trust = local` from the list: without the key or with another hash its plugin is not loaded. It is not used for `first_party` and `index`: not 64 digits for them gives the warning `... plugin_consent is not 64 hex digits, ignored (the trust of the addon does not use it)`. For `local`, not 64 digits gives the warning `... plugin_consent is not 64 hex digits: the plugin of the addon is not loaded` and the refusal `plugin_consent in appdata/addons.ltx is not 64 hex digits: taken as a consent to another library (the launcher asks again)`. An empty value is the same as no key. |

Unfamiliar keys in an addon section are skipped silently: this way a new launcher can add fields, and an old engine will not notice them. A corrupted value of a check key (`plugin_sha256`, `plugin_consent`) never leads to loading without a check: the plugin gets a refusal.

The same file holds the `[slots]` sections (selected slot providers) and `[conflicts]` (player rules for file conflicts) — see "[The appdata\addons.ltx file](../../addons/layout/#the-appdataaddonsltx-file)". A file that has neither `[addons]` nor `[addon.<id>]` (only `[slots]` or `[conflicts]`) is not considered an addon list: addon folders are scanned as without the file. And a file without a single section (0 bytes, only comments, empty lines or a BOM) is considered **damaged**, not an empty list: this is what a write interrupted by a power failure looks like. It is unreadable (plugins are not loaded), and the game writes nothing to such a file — the launcher writes it anew. The game flushes its own records (`[slots]`, `[conflicts]`) to disk before renaming the temporary file over the old one.

### What the engine does

| Situation | Result |
|---|---|
| the file does not exist | addons are searched in the roots, as without the launcher; with `-addon_debug` the log gets `no appdata/addons.ltx, the addon folders are scanned` |
| the file exists but is not read: its state cannot be determined, something other than a file is in its place, a read error, a syntax error, not a single section (`the file has no section (empty, or only comments): it is damaged, start the launcher to write it again`) | `! [addons] appdata/addons.ltx: <error>; the addon folders are scanned as without the file, plugins are not loaded`. Addons are searched in the roots, as without the file: their content and Lua work. Plugins are not loaded for any addon, including those connected through `-addon_dir`: the reason is `appdata/addons.ltx cannot be read: plugins are not loaded` (in `addon_list` and `addons_report.json`), an addon with `required = true` is `failed`. `addon_list` repeats this line right under the header |
| `[slots]` or `[conflicts]` are being written (menu, console), but the file exists and is not read | `! [addons] appdata/addons.ltx: cannot read the file, [<section>] <key> is not saved` — the file is not recreated, the choice is not saved. A file without sections: `! [addons] appdata/addons.ltx: the file has no section (damaged), [<section>] <key> is not saved: start the launcher to write it again` |
| a section with a wrong id, a repeated section, an unfamiliar section | the warning `~ [addons] appdata/addons.ltx: ...`, the section is skipped (for a repeat, the first one applies) |
| `enabled = false` | the manifest is not read; the state is `disabled`, the reason `disabled in appdata/addons.ltx`; the log gets `* [addon:<id>] disabled in appdata/addons.ltx` |
| the folder has no `addon.ltx` or the path cannot be resolved | `failed`, the reason `listed in appdata/addons.ltx, but the folder has no addon.ltx` or `listed in appdata/addons.ltx, but its folder cannot be resolved: <why>`. If `addon.ltx` is in the only subfolder, ` (it lies one level deeper, in <subfolder>: move the contents of that folder up)` is appended to the first reason |
| the id in `addon.ltx` does not match the section id | `failed`, the reason `appdata/addons.ltx lists this folder as '<section id>', its addon.ltx has id '<manifest id>'` — the list is out of date |
| the folder is in `<game>\addons\` but not in the list | `disabled`, the reason `not listed in appdata/addons.ltx (enable it in the launcher; while developing, keep the addon in a folder of your own and run the game with -addon_dir <that folder>)`; the log gets `~ [addon:<id>] not listed in appdata/addons.ltx (...), not loaded: <folder>`. The manifest is read silently: the version and type are visible in `addon_list` |
| an addon with the same id is connected through `-addon_dir` | the copy from `-addon_dir` works; the enabled list entry is skipped as a duplicate (`skipped`), a disabled one stays `disabled` |

At the start of the log you can see that the list was read:

```
* [addons] Plugin API 0.1.0, platform windows/x64, 1 search root(s), list appdata/addons.ltx
* [addons] appdata/addons.ltx: 3 addon(s) listed
```

### What the launcher does

A memo for implementing the addon manager:

1. Find addons: the folders `<game>\addons\*\addon.ltx` one level deep, except folders with a dot at the start of the name (`.staging`, `.trash`: the engine skips them too). Read `[addon] id`, `version`, `type`, `depends`, `api_min` and `[plugin] name` from the manifest.
2. Write all known addons to the file, enabled and disabled, in load order. A new folder that is not in the list yet is appended to the end; whether to enable it at once is up to the launcher (while it is not in the list, the engine does not load it).
3. Put a dependent addon's dependencies before it. The engine will load the dependency earlier by itself, but the order in the file must match what the player sees. When enabling an addon whose dependency is disabled or not installed, warn the player: the engine marks such an addon `failed`.
4. `trust` is assigned only by the launcher: `first_party` for official addons, `index` for those installed from the catalog, `local` for everything else. There is no trust in the addon manifest. The GW launcher considers an addon official if both conditions are met:
   - the folder is in `<game>\addons\` and has a `.gw_addon.json` marker with `source = "game"` and the same id (the launcher packer puts it in the release archive);
   - the id is in `first_party_addons` of the installed release manifest or its patches.

   Having the `gw_` prefix in the id does not make an addon official: a folder without the marker is `local`.
5. `plugin_sha256` and `plugin_consent` are the SHA-256 of the file `bin/<OS>/<architecture>/<[plugin] name>.<extension>` for the platform the launcher runs on, in lowercase hexadecimal digits. If there is no plugin or no build for the platform, do not write the key. What the GW launcher writes:
   - `first_party` — `plugin_sha256` with the library hash **from the game manifest**, not from disk: the `first_party_plugins` list of the installed release manifest, then the records of installed patches along the chain from the index (a patch replaces the hashes of the libraries it brings, matched by the path `addons/<folder>/bin/<OS>/<architecture>/<file>`). It is updated on every write of the list and before every game launch (a game patch could have replaced a DLL). If the hash is unknown (an old manifest without `first_party_plugins`, an installed patch that is not in the index or the index is unavailable — offline without its cache), the key is not written, and the engine loads the plugin without a check. An official DLL replaced by hand will be rejected by the engine: its hash will not match the manifest. `plugin_consent` is not written;
   - `index` — both keys are removed: the engine does not load the plugin of such an addon anyway;
   - `local` — the keys are written only with the player's consent (the launcher consent window; in the launcher code it is the backend command `addons_plugin_consent`, there is no such command in the game console): both keys get the current library hash; a refusal removes both. If the library changed, the consent no longer applies, and the player must be asked again.
   - Before the **first creation** of the list, the GW launcher shows one window with all local addons that have a plugin (the checkboxes are off by default; "Cancel" cancels the whole operation): before the list existed, the engine loaded their plugins without a check, with the list — only with consent. When such an addon is enabled later, the launcher asks: "Allow" or "Without plugin".
6. **Protection from an old release (`ADDONS_ERR_GAME_TOO_OLD`).** If the launcher cannot tell the official addons of the installation — the release manifest and the index entry do not name `first_party_addons`, or official folders exist but none has the `source = "game"` marker — it does not create or change `appdata\addons.ltx`. A list written in this state would make `gw_*` local: their plugins would wait for consent, and the required `gw_release` would become `failed`. Installing, removing, enabling and disabling, ordering and plugin consent get a refusal, hash updates before launch and reviews are skipped, and the "Addons" view opens read-only with the banner "update the game". A developer's game folder (no markers on disk) falls here too: the list is not created, and everything works as without the launcher.
7. `path` — better relative to the game folder (`addons\<id>`): the game folder can be moved. For an addon in `<game>\addons\<id>\` the key can be omitted.
8. Write the file in UTF-8 without BOM, as a whole: to a temporary file next to it, flushing it to disk (`fsync`), and then by renaming over the old one, while the game is not running. The engine treats an interrupted write without a single section as a damaged list (see above); the GW launcher shows the banner "the list is damaged" for such a file and overwrites it at the next change. The GW launcher also does not start the game while an addon operation is in progress: the launch gets the refusal `addons_busy`.
9. When overwriting, keep the `[slots]` and `[conflicts]` sections and all unfamiliar sections: they are written by the game.
10. In `[conflicts]`, write one line per key. The game recognizes a line by the normalized key: for `pair:<id>` the id is lowercase and without spaces; for `file:<path>` — without spaces at the edges, `/` → `\`, without a leading separator, lowercase on Windows. The game removes repeated lines of the same key when writing, keeping the first one. The game does not apply a `pair:` rule that closes a cycle through several addons (it writes to the log), and the `addon_pair` console command removes only the direct reverse rule — the launcher should check for a cycle itself. Details — "[Player rules: \[conflicts\]](../../addons/files/#player-rules-conflicts)".

## Load order

The order in which plugins are loaded:

1. The base is the order in which addons were found: first the folders from `-addon_dir` (in key order, inside a folder — by subfolder name); then, if there is a launcher list, the order of its sections, and without a list — the subfolders of `<game>\addons\` by name.
2. Then the engine takes `[addon] depends` into account: a dependency is loaded before the addon that depends on it. The rest of the order is kept: from those ready to load, the one earlier in the base is always taken.
3. Then `[addon] load_after`: the addon goes after the listed addons, if they are loaded; `depends` is stronger, and on a cycle the addon goes first among the waiting ones with a warning. See "[Order: load_after](../manifest/#order-load_after)".
4. If an `id` is repeated, the first found addon works and the others are skipped with a warning.

Only one thing is guaranteed: **a dependency from `depends` is loaded before** the dependent addon and unloaded after it. `load_after` is a soft rule, and the `gwp_plugin_init` order between addons not linked through `depends` is not guaranteed: the player changes it in the launcher, and it may change between engine versions. If your plugin needs another addon, list it in `depends`.

The same addon order sets the order of file layers, patches and addon Lua parts — see "[Addon order](../../addons/layout/#addon-order)".

Dependencies are checked before the first plugin is loaded (what exactly is checked — "[Dependencies: depends](../manifest/#dependencies-depends)"). Even earlier, every found addon is checked for `[addon] api_min` (see "[The addon section](../manifest/#the-addon-section)"): an incompatible one gets `failed` (`needs Addons API ...` or `built for Addons API ...`), and the addons that depend on it get `dependency '<id>' failed (...)`. Before loading each addon the check is repeated: if a dependency has meanwhile become `failed` (its plugin with `required = true` did not load), the dependent addon is `failed` too, and its plugin is not loaded.

`addon_list` prints addons in load order, and those that were not loaded (`failed` before loading, `skipped`, `disabled`) — after them, in discovery order.

The load order does not set the order of calling event handlers: the order of event subscribers is not guaranteed.

## How a plugin is loaded

For each addon with a `[plugin]` section, in load order:

0. The addon's `[addon] api_min` is checked (the same Addons API major and not newer than the engine), then the dependencies from `[addon] depends` (see "[Load order](#load-order)"). If `appdata/addons.ltx` exists but is not read, the plugin is not checked further: the reason is `appdata/addons.ltx cannot be read: plugins are not loaded` (see "[What the engine does](#what-the-engine-does)").
1. The `trust` from the launcher list is checked: the plugin of a catalog addon (`trust = index`) is not loaded — the reason is `plugins of catalog addons are not loaded yet (trust = index)`. The catalog does not build plugins from source yet, so their libraries are not loaded at all. This is decided right at game start, and for an "on demand" plugin (of a location pack or a slot provider) too: an addon with `required = true` becomes `failed` even before the pack or provider is selected.
2. `[plugin] api_min` is checked: it must have the same major as the engine Plugin API (for `1.x.y` and above the first number, for `0.x.y` the pair `0.x`), and must not be newer than the engine. Otherwise the reason is `plugin requires Plugin API <api_min>, engine has <version>` (the same major, newer than the engine) or `plugin built for Plugin API <major>, engine has <version>` (another major, for example `0.2.x` with engine `0.1.0`). No field, an empty value or `0.0.0` — `[addon] api_min` is checked by the same rule and with the same refusal reasons; if it is missing too, there is no requirement.
3. The file `<addon folder>/bin/<OS>/<architecture>/<name>.<extension>` is looked up. If there is no file, the reason is `no build for <OS>/<architecture> (<path>)`.
4. The file is copied to the cache (see "[Shadow copy](#shadow-copy)").
5. The library is checked against the launcher list: the SHA-256 against `plugin_sha256` and `plugin_consent` (see "[Library check](#library-check-plugin_sha256-and-plugin_consent)"). The copy whose hash is checked stays open until step 6, and it cannot be replaced between the check and the load.
6. The copy is loaded, and the function `gwp_plugin_init` is taken from it (if it is missing, the reason is `entry point 'gwp_plugin_init' not exported`). Then, **before the first call of plugin code**, the engine reads the exported constant `gwp_plugin_api_built` — the version of the headers the plugin was built with (it is declared by `GWP_PLUGIN_INIT` and `GWP_DEFINE_PLUGIN`):
   - the constant exists and its major matches the engine major (before 1.0 — the pair `0.x`) — go on;
   - a different major — the refusal `version mismatch: the plugin is built with Plugin API <version> (<major>), the engine has <version> (<major>): rebuild the plugin with the headers of this engine, or install the version of the addon made for it`, `gwp_plugin_init` is not called;
   - there is no constant (the entry point is written without `GWP_PLUGIN_INIT` or built with an old header), but the manifest has `[plugin] api_min` (or `[addon] api_min`, which applies by default) — the plugin is loaded as before: its version is set by the manifest checked at step 2;
   - neither a constant nor `api_min` — the refusal `the Plugin API the plugin is built for is unknown: the library exports no gwp_plugin_api_built and addon.ltx has no api_min ([plugin] or [addon]), so it is not run (...)`.

   Code that the OS runs itself when loading a library (`DllMain`, constructors of static objects) runs **before** this check — also for a plugin that will then get a refusal. Do nothing in it that needs the engine or the game: do all the work in `gwp_plugin_init`.
7. The engine calls `gwp_plugin_init`, passing the function table, the plugin handle and an empty `GwpPluginDesc` description. If the function returned something other than `GWP_OK`, the reason is `gwp_plugin_init returned <code> (the plugin refused to load: its lines above in the log may say why)`; for code `2` (`GWP_ERROR_VERSION_MISMATCH`: the plugin itself refused the engine version, as `gwp::Plugin::init` does) — `gwp_plugin_init returned 2 (GWP_ERROR_VERSION_MISMATCH): the plugin refuses Plugin API <version> of the engine (its line above may say why) - rebuild it with the headers of this engine, or install the version of the addon made for it`.
8. If the function returned `GWP_OK`, the description is checked: `size` is not less than 12 bytes and not more than `GWP_PLUGIN_DESC_MAX_SIZE`, `abi_major` matches the first number of the engine version, `api_built` is filled in (`size` covers the field and it is not `0`) and has the engine major (before 1.0 — the same pair `0.x`), the plugin's `api_min` does not exceed the engine version (`api_min = 0` means the version `api_built` the plugin was built with), and the `reserved` field is `0` (if `size` covers it). Otherwise the reason is `plugin header mismatch: abi ..., requires api ..., engine api ...` (with a non-zero `reserved`, with the addition `, non-zero reserved field`; without `api_built` — with the addition `, no api_built (built with a pre-release header: rebuild the plugin)`; with `api_built` of another major — with the addition `, built with Plugin API 0.1.0 (0.1.x), engine 0.2.x: rebuild the plugin`), and `on_unload` is not called. More — "[GwpPluginDesc](../api/entry_point/#gwpplugindesc-the-plugin-descriptor)".
9. The plugin is considered loaded, and the log gets `plugin '<name>' loaded (built with Plugin API <api_built>, engine <engine version>): <library path>`. The `api_built` version is always in this line: a plugin without it does not pass step 8.

If any step fails, the library is unloaded, and then the `[plugin] required` rule from the manifest applies: with `required = false` the addon stays `active` without the plugin (`~ [addon:<id>] works without plugin '<name>': <reason>`), with `required = true` it is `failed` (`! [addon:<id>] failed, required plugin '<name>' unavailable: <reason>`), and the addons that depend on it get `failed` too.

Steps 1–9 are the same for any plugin load: at game start, on-demand loading (the plugin of a slot provider or a pack selected in the menu), the `plugin_reload` command and the automatic restart after a crash.

### Library check: plugin_sha256 and plugin_consent

Before loading, the engine computes the SHA-256 of the library from the addon folder and copies it to `appdata\cache\plugins\<addon id>\`: the copy is what gets loaded. The copy name contains the first 12 digits of the library hash (see "[Shadow copy](#shadow-copy)"), so a copy with such a name is a copy of exactly this build: it is not hashed again. A freshly made copy is compared with the library once.

When there is nothing to compare the hash with (the plugin is loaded without a check, see the table below), the engine takes it from the cache of the previous run — the file `<name>_<size>_<modification time>.sha256` next to the copy (one line of 64 digits), and does not read the library again. When the hash is compared with `plugin_sha256` or `plugin_consent`, it is always computed anew: a rebuilt library with the same size and time must not get the hash of the previous build. The command-line key `-addon_rehash` turns off reading this cache: the hashes of all plugin libraries are computed anew.

```
xrEngine.exe -addon_dir "D:\work\my_plugins" -addon_rehash
```

The copy is opened before the check and stays open until the library is loaded; a freshly made copy is hashed through the same handle — this way exactly the bytes that were checked are loaded (protection against replacement between the check and the load, TOCTOU):

- **Windows** — the copy is opened read-only with read-only shared access: while it is open, nobody can write, rename, delete or replace it. If another program already holds the copy open for writing or deletion, it cannot be opened — the refusal `cannot open the copy of the plugin library in the cache for the check (...)`.
- **Linux, macOS** — there are no mandatory locks: the hash is computed through an open handle, but the loader opens the file by path again. The residual risk: only the same user can replace the copy between the check and the load, and that user can change anything the game runs anyway.

Then the rules:

| Addon | What is checked |
|---|---|
| not in the launcher list: there is no `appdata/addons.ltx` list or the addon is connected through `-addon_dir` | nothing: the plugin is loaded without a check, the log gets `~ [addon:<id>] plugin '<name>' is loaded unchecked: the addon is not in appdata/addons.ltx (-addon_dir or no launcher list), so neither plugin_sha256 nor plugin_consent applies` |
| in the list, `trust = first_party` without `plugin_sha256` | nothing: `~ [addon:<id>] plugin '<name>' is loaded unchecked: appdata/addons.ltx gives no plugin_sha256` |
| in the list, `plugin_sha256` is set (any `trust`) | the library hash must match `plugin_sha256` |
| in the list, `trust = local` | additionally `plugin_consent` equal to the library hash is needed |
| in the list, `trust = index` | does not reach the check: the plugin is not loaded at step 1 |
| the `appdata/addons.ltx` list exists but is not read | does not reach the check: plugins are not loaded for any addon, including `-addon_dir` (step 0) |

The refusal reasons (the `reason` field in `addon_list`: `plugin hash mismatch`, `the player did not agree ...`, `the plugin library changed after the player agreed`, library read and copy errors) and what to do about them — in "[The plugin did not load](../troubleshooting/#the-plugin-did-not-load)".

A refusal is handled like any failed step: `[plugin] required` decides. With the `-addon_debug` key a successful check is written to the log: `plugin '<name>': SHA-256 <hash> matches appdata/addons.ltx (plugin_sha256)` (or `plugin_consent`, `plugin_sha256, plugin_consent`).

> **For a plugin developer.** If the addon has `plugin_sha256` in the `appdata/addons.ltx` that the launcher wrote, a rebuilt DLL will not load: neither at the next start, nor with the `plugin_reload` command, nor on a restart after a crash. For official addons (`gw_eoc`, `gw_release` — with `required = true`) this means the addon becomes `failed` right in the middle of a session. For development, connect the folder with the `-addon_dir` key or work in a game installation without a launcher list (without `appdata/addons.ltx`) — plugins are loaded there without a check. In a developer's game folder (there are no `.gw_addon.json` markers with `source = "game"` in `addons\`) the GW launcher does not create the list at all: see "[What the launcher does](#what-the-launcher-does)", item 6. But if `appdata/addons.ltx` exists and is corrupted, plugins will not load at all, even from `-addon_dir`: fix or delete the file.

## Shadow copy

The engine loads not the source file, but its copy:

```
appdata\cache\plugins\<addon id>\<name>_<size>_<modification time>_<first 12 digits of SHA-256>.dll
```

Why:

- the source DLL is not locked, you can rebuild it while the game is running;
- a rebuilt plugin can be loaded without restarting the game with the `plugin_reload` command (see "[Reload with the plugin_reload command](#reload-with-the-plugin_reload-command)"), if the launcher list does not set `plugin_sha256` for it (see "[Library check](#library-check-plugin_sha256-and-plugin_consent)").

The last part of the name is the beginning of the library SHA-256: a copy of another build (even with the same file size and time) gets a different name, so a copy that already lies in the cache under the needed name is a copy of exactly this library. The copy is made under a temporary name (`<copy name>.<PID>.tmp`) and renamed, so under its own name it is always complete. Next to it lies the hash cache `<name>_<size>_<modification time>.sha256` (see "[Library check](#library-check-plugin_sha256-and-plugin_consent)").

Only the library itself `<name>.<extension>` is copied to the cache. Other DLLs lying next to it in `bin/<OS>/<architecture>/` are not copied, not checked by hash, and the OS loader will not find them next to the copy (on Windows — error 126, on Linux `$ORIGIN` points to the cache). Link dependencies statically (like the shared code from `addons/shared/`) or load them yourself by a full path from `addon_dir()`.

Old copies of the same plugin (the `<name>_*` files in its cache folder, except the current copy and its `.sha256`) are deleted at the next load; a copy that another running instance of the game holds open cannot be deleted — it stays until next time. The `<name>.pdb` that earlier engine versions put in the cache is deleted too. You can delete the `appdata\cache\plugins` folder at any time when the game is closed.

The debugger finds the symbols of the source PDB by itself: the path to it is embedded in the library.

For the stack in the log when a plugin crashes, the engine adds to the symbol search paths (dbghelp) the folder of the source library (`bin/<OS>/<architecture>/`) and the folder of the copy in the cache. The PDB is **not copied** to the cache (for a debug build it weighs tens of megabytes): function names are taken from the `<name>.pdb` lying next to the source library. Then the stack shows the plugin's function names; without the PDB — only the module and the offset (they can be resolved later with the PDB of the same build). The PDB exists for Debug, RelWithDebInfo and Release builds (for Release — with the CMake option `GW_PLUGINS_RELEASE_DEBUG_INFO` enabled by default, see "[Build](../build/#settings-and-overrides)").

## Addon and plugin states

The `addon_list` command in the game console prints every found addon:

```
- [addons] Plugin API 0.1.0, platform windows/x64, 3 addon(s):
-   gw_npc                   0.5.0      active     type=script plugin=gw_npc (loaded) lua=- trust=first_party dir=...\addons\gw_npc\
-   my_weapons_pack          1.0.0      failed     type=content plugin=- (none) lua=my_weapons_pack_main trust=index dir=...\addons\my_weapons_pack\ reason=missing dependency 'my_lib'
-   old_hud                  -          disabled   type=- plugin=- (none) lua=- trust=local dir=...\addons\old_hud\ reason=disabled in appdata/addons.ltx
- [addons] legend:
-   addon  active      works, with its plugin or without it
-   addon  failed      does not work: a manifest error, a dependency, a required plugin (see reason)
-   addon  disabled    switched off in appdata/addons.ltx or not listed there (enable it in the launcher, or run the game with -addon_dir)
-   plugin loaded      loaded and running
-   plugin none        the addon has no plugin
```

The line format: `<id> <version> <state> type=<type> plugin=<name> (<plugin state>) lua=<[lua] entry> trust=<trust> dir=<folder>[ reason=<reason>]`. After the list comes the legend `- [addons] legend:`: one line for each addon and plugin state present in the list above (states not shown are not in it); the legend texts are in the last columns of the tables below. For an addon without `type` in the manifest you see `type=content` (the engine treats it as `content`). `trust` is taken from the launcher list; without a list and for folders from `-addon_dir` it is `local`. For an addon with `enabled = false` the manifest is not read, so there is no version or type; for an addon that is `not listed in appdata/addons.ltx` the manifest is read (silently), and the version and type are visible.

Addon states:

| State | Meaning | `addon_list` legend |
|---|---|---|
| `active` | the addon works: with a plugin or without it | `works, with its plugin or without it` |
| `failed` | the addon does not work: a manifest error, a dependency from `depends` is not met, a plugin with `required = true` did not load, a launcher list entry points to the wrong folder | `does not work: a manifest error, a dependency, a required plugin (see reason)` |
| `skipped` | the addon is skipped: a repeated `id` or a compatibility patch whose addons from `patches` are not active | `not loaded: a duplicate id, or a patch whose addons are not active (see reason)` |
| `disabled` | the addon is switched off in the launcher list `appdata/addons.ltx` or is not in it | `switched off in appdata/addons.ltx or not listed there (enable it in the launcher, or run the game with -addon_dir)` |
| `discovered` | the addon is found but not processed yet | `found, not processed yet` |

Plugin states:

| State | Meaning | `addon_list` legend |
|---|---|---|
| `none` | the addon has no plugin | `the addon has no plugin` |
| `loaded` | the plugin is loaded and running | `loaded and running` |
| `inactive` | an "on demand" plugin (of a location pack or a slot provider) is waiting: it loads only while its pack or provider is active (at startup the log has `* [addon:<id>] plugin '<name>' loads while its location pack is active` or `... while one of its slot providers is active`) | `loads while its location pack / slot provider is active` |
| `unavailable` | the plugin is declared but not loaded: a catalog addon (`trust = index`), a wrong Plugin API major, no build for the platform, the hash or consent check failed, a `gwp_plugin_init` error; the reason is in the `reason` field | `declared, but not loaded (see reason)` |
| `crashed` | the plugin was stopped after a crash; the `reason` field has `crashed in <what>`. See "[Plugin crash and restart](#plugin-crash-and-restart)" | `stopped after a crash (plugin_reload <id>)` |

## Unloading

On exit from the game, plugins are unloaded in the reverse order of loading. Before unloading a library the engine calls `on_unload`, if the plugin set it. This happens after Lua is stopped, so a plugin always outlives the Lua scripts.

`on_unload` is called under the same protection as the other plugin functions. A crash in it does not prevent unloading, and the log gets `! [addon:<id>] plugin '<name>' crashed in on_unload, unloaded anyway`.

Together with the library, the engine removes everything the plugin registered: subscriptions, binders, callbacks, ALife offline update hooks (`alife_update_hook_register`: squads and smart terrains return to the Lua update), evaluators and actions (the properties return to Lua), planners, exports for Lua, console variables and open ini files. The values of console variables are saved in `appdata/plugins.ltx` and return at the next load.

A crashed plugin is unloaded earlier, without waiting for the exit from the game: at the start of the next frame, when there is no plugin code on the stack. The order is the same: `on_unload`, then removal of everything else. The log gets `~ [addon:<id>] plugin '<name>' unloaded after its crash`.

## Plugin crash and restart

The engine calls plugin functions under protection: event and batch handlers, binder callbacks, enemy filter and patrol extrapolate, native evaluators, native action steps, planner callbacks, exports for Lua, `gwp_plugin_init` and `on_unload`.

- A **C++ exception** thrown out of a plugin function is always caught, on all platforms.
- A **hardware exception** (access to a wrong address, division by zero, etc.) is caught only on Windows and only if it happened **inside the plugin's own library**. A crash of engine code under a plugin function goes to the game's regular crash handler. Breakpoints are not caught, the debugger works as usual.

### What the engine does

Any crash stops the **whole plugin**, not only the group in which it happened:

- all event subscriptions, binders (without `on_destroy`), engine callbacks and exports for Lua are removed;
- native evaluators and actions return to Lua: proxies call the Lua evaluator, and the native action that was running at the time of the crash is handed to the Lua action;
- the plugin's planners no longer call its functions, `planner_create` refuses it;
- the plugin state in `addon_list` is `crashed`, the reason is `crashed in <what>`;
- at the start of the next frame the library is unloaded (see "[Unloading](#unloading)").

Until unloading, `planner_create` refuses the crashed plugin, and `binder_register` does too if the crash was in a binder callback. After a reload these bans are lifted.

### What is in the log

The crash block, the host lines (`crashed in <what> and is stopped ...`) and the stack analysis are on the page "[Diagnostics and errors](../troubleshooting/#plugin-crash)". Plugin function names are visible in the stack if a PDB lies next to the source library (see "[Shadow copy](#shadow-copy)").

### Automatic restart

A crashed plugin is loaded again at the next game start — loading a save, a new game or moving to another level — right before the `alife_on_start` event, so it gets `alife_on_start` as at a regular start. Before loading the log gets:

```
* [addon:<id>] plugin '<name>' is loaded again (it crashed in <what>; restart N of 2)
```

The automatic restart is done no more than 2 times per game run. After that the plugin stays stopped:

```
! [addon:<id>] plugin '<name>' stays stopped: it crashed after 2 automatic restart(s) in this run (console: plugin_reload <id>)
```

A plugin does not restart itself in the middle of a frame or in the middle of a session. While it is stopped, Lua scripts that worked through its exports get `nil` from `plugins.call` (the log gets once `no exported function '<name>' (logged once)`). NPCs that the plugin already controlled may behave strangely until a save is loaded.

### What a plugin must be able to do

- Survive unloading and reloading in one process: the library's static data is initialized anew on a new load, and `gwp_plugin_init` is called again.
- Stop its threads in `on_unload`: the library is unloaded after it.
- Not rely on the protection: a crash can leave corrupted memory (the CRT heap is shared with the engine). The restart is insurance against the game crashing, not a guarantee that everything will work afterwards. Catch C++ exceptions inside your own functions.

A crash in `gwp_plugin_init` is a failed load, not a stop: the plugin is not loaded, and the reason in `reason` is `gwp_plugin_init crashed` or `crashed in <what> during gwp_plugin_init` (for example, in the `on_spawn` of a binder registered right in `gwp_plugin_init`). See "[Entry point](../api/entry_point/)".

## Reload with the plugin_reload command

```
plugin_reload <addon id>
```

Unloads the addon's plugin (if it is loaded) and loads it again at the start of the next frame. The library copy is made anew, so the rebuilt DLL is picked up — you can rebuild and reload a plugin without restarting the game. The load goes through all checks, including the hash check: if the launcher list sets `plugin_sha256` for the addon (or `plugin_consent` for a local one), the rebuilt DLL gets the refusal `plugin hash mismatch: ...`, and an addon with `required = true` becomes `failed`. For development use `-addon_dir` (see "[Library check](#library-check-plugin_sha256-and-plugin_consent)").

Who is allowed:

| Addon | What is allowed |
|---|---|
| a developer folder: `trust = local` in the launcher list, an addon from `-addon_dir` or a launch without the `appdata\addons.ltx` list | reload any plugin: a running one, a crashed one, one that did not load at start |
| any addon when launched with `-addon_debug` | the same |
| the others — catalog and GW addons (`trust = index` / `first_party`) without `-addon_debug` | only restart a crashed plugin (the `crashed` state in `addon_list`): "the plugin crashed — load it again without leaving the game". Anything else is the refusal `only a crashed plugin of this addon may be reloaded (its plugin is <state>); ...` |

The rule is the same as for `addon_reload` (a shared check in the engine), only the player restarts a crashed plugin themselves.

The command also brings back a plugin stopped by a crash, including after the automatic restarts are used up. It does not spend the automatic restart counter. It also tries to load a plugin that did not load at start (for example, it was built after the game started). It does not load addons that never reached their plugin: a disabled one (`disabled`), a skipped one (`skipped`: a duplicate or a patch without its addons), an addon with a manifest error or an unmet dependency from `depends` — then the refusal has the reason from `addon_list`. It also does not touch an "on demand" plugin while its location pack or slot provider is not active (the `inactive` state): it is loaded by a set change in the menu.

In the log:

| Message | When |
|---|---|
| `- [addons] plugin of '<id>' is reloaded at the next frame` | the command is accepted |
| `! [addons] plugin_reload <id>: <reason>` | a refusal: `no addon id`, `the addon has no plugin`, `no such addon (addon_list shows them)`, `the addon is disabled: <reason>`, `the addon is skipped: <reason>`, `the addon failed: <reason>` (a manifest error or a dependency), `its plugin loads only while its location pack / slot provider is active (and works)`, `only a crashed plugin of this addon may be reloaded (its plugin is <state>); the reload of any plugin is a development command: allowed for an addon with trust = local, one not in appdata/addons.ltx (-addon_dir, no launcher list) or with -addon_debug; this one has trust = <trust>` (not a developer's addon, the plugin did not crash) |
| `* [addon:<id>] plugin_reload: reloading plugin '<name>'` | the reload starts at the next frame |
| `~ [addon:<id>] plugin '<name>' reloaded inside a game: it got no alife_on_start of this game. The objects online keep what the old instance gave them, unless the plugin sets them up again itself (gw_npc does); otherwise load a save` | the reload was during a game |

A plugin reloaded inside a game does not get the `alife_on_start`, `level_on_start` and `actor_on_spawn` of the current session. Binders get `on_spawn` for already online objects when registered, and native evaluators are put on online stalkers. State that the plugin created for objects through calls from Lua is lost for objects that went online under the old instance: such a plugin must restore it itself, otherwise load a save.

You can reload the whole addon — the Lua part and the plugin together — with the `addon_reload <addon id>` command (for development only: `trust = local`, `-addon_dir` or `-addon_debug`). The plugin is reloaded in it by the same path and with the same checks, but between unloading the addon's Lua part (the entry point `on_unload`, removing its subscriptions and registrations) and loading it: the Lua wrapper in `on_unload` can still call the plugin, and `on_load` already sees the new one. The plugin carries its state over itself: `save_write` in `on_unload`, `save_read` in `gwp_plugin_init` (the `save_write` data survives unloading). The refusals are the same as for `plugin_reload` (`the addon is skipped: <reason>`, etc.); an inactive "on demand" plugin is not reloaded: `~ [addon:<id>] addon_reload: its plugin '<name>' is not reloaded: it loads only while its location pack / slot provider is active`, while the Lua part is reloaded. Details — "[Addon reload](../../addons/lua/#reloading-an-addon-addon_reload)".

`gw_npc` restores itself. In the first frame after loading inside a game it calls the Lua function `xr_motivator.native_resync`: for each live online stalker the native state manager and the movement core are created anew (`state_mgr_native.recreate`, `move_mgr.recreate`), and the current logic section is restarted (`xr_logic.restart_section`), and the scheme passes its paths and fields to the plugin again. The log gets: `* [plugin:gw_npc] loaded inside a game: <N> online NPC(s) set up again (xr_motivator.native_resync)`. A started animation and a path point are lost: NPCs start the current scheme anew.

## Player addons

For addons that players install through the launcher, the load path is the same: the `appdata/addons.ltx` list (order, enabling, trust) — "[The addon list from the launcher](#the-addon-list-from-the-launcher)"; plugins of catalog addons (`trust = index`) are not loaded, plugins of local addons from the list — only with the player's consent (`plugin_consent`); the library is checked against `plugin_sha256` before every load — "[Library check](#library-check-plugin_sha256-and-plugin_consent)".

Later, loading plugins from the catalog will appear — only those built by the catalog server from source, with build signatures.
