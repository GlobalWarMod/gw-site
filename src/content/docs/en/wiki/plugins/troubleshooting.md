---
title: "Plugins: diagnostics and errors"
description: "Line prefix: * — information, ~ — warning, ! — error."
sidebar:
  label: "Diagnostics and errors"
  order: 40
importedUpdated: 2026-11-20
---

## Where to look

- **The game log:** `GlobalWar/appdata/logs/openxray_<user name>.log`. The file keeps several last runs (5 by default, the `-log_history N` key, at most 50), each starts with the line `========== Game started: <time> ==========`: read the log from the last such line. Search for `[addons]`, `[addon:`, `[plugin:` and, if a plugin crashed, `[crash]`.
- **The `addon_list` command** in the game console: the list of addons, plugin states (including `crashed`) and the reason for a refusal or crash; under the list there is a legend `- [addons] legend:` explaining the states shown (texts — "[Addon and plugin states](../loading/#addon-and-plugin-states)").
- **The `script_call_list` command**: how many times and for how long plugins call Lua (`script_call`) and Lua calls plugins (`plugins.call`), by function; `script_call_list reset` zeroes the counters.
- **The `-addon_debug` launch key:** host debug messages (which roots are scanned, which folders with several addons inside are not loaded) and plugin messages of the `GWP_LOG_DEBUG` level.
- **The `-addon_rehash` launch key:** the SHA-256 of plugin libraries is computed anew, the hash cache of the previous run (`appdata\cache\plugins\<id>\<name>_<size>_<time>.sha256`) is not read. Needed if you suspect the cache lies (for example, a library file was replaced with the same size and time); see "[Library check](../loading/#library-check-plugin_sha256-and-plugin_consent)".
- **The Visual Studio Error List** — for build errors.

## Log tags

| Tag | Who writes | Example |
|---|---|---|
| `[addons]` | the engine addon host, general messages | `* [addons] 2 addon(s) found, 2 active, 1 plugin(s) loaded` |
| `[addon:<id>]` | the host, messages about a specific addon; Lua errors in addon callbacks that the base game calls under protection (`! [addon:<id>] <what failed> failed:` with a stack, see "[Protected callback calls](../../addons/lua/#protected-callback-calls)") | `* [addon:my_first_plugin] plugin 'my_first_plugin' loaded (built with Plugin API 0.1.0, engine 0.1.0): ...` |
| `[plugin:<id>]` | the plugin itself through `log` | `* [plugin:my_first_plugin] hello from my first plugin` |
| `[events]` | the engine event bus | `~ [events] Lua: emit of undeclared event 'my_event' (...)` |
| `[data]` | the engine data bus | `! [data] data_bus.set: the key must be a string "<owner>/<name>", got speed` |
| `[timers]` | engine timers | `! [timers] timer_bus.start: the key must be a string "<owner>/<name>", got visitor` |
| `[ini]` | reading configs by plugins | `~ [ini] ini_read_string: the section handle is stale (its file was closed or the configs were reloaded), resolve it again` |
| `[console]` | console variables and commands of plugins | `! [plugin:my_addon] cvar_register_int('speed'): the name of a console variable must start with 'my_addon_'` |
| `[callbacks]` | engine decisions: enemy filters, path extrapolation | `! [callbacks] enemy_filter_register called outside the main thread, ignored` |
| `[goap]` | native evaluators and planners of plugins | `- [goap] 1 native evaluator(s):` |
| `[npc]`, `[script]` | NPC state and calling Lua from a plugin | `! [script] script_call called outside the main thread, ignored` |
| `[plugins]` | calling plugin functions from Lua (`plugins.call`); C++ exceptions thrown out of plugin functions | `! [plugins] plugins.call: no exported function 'my_addon.distance' (logged once)` |
| `[crash]` | the engine crash handler; for a plugin — a hardware exception inside its library (the game goes on) | `! [crash] reason: plugin library my_addon_123_456.dll crashed in enemy filter; caught, the game goes on without the plugin` |
| `[npc_body]`, `[npc_sight]`, `[npc_anim]`, `[inventory]`, `[smart_cover]` | stalker control from a plugin | `! [npc_sight] npc_set_sight_object called outside the main thread, ignored` |

Line prefix: `*` — information, `~` — warning, `!` — error.

Before loading each library the engine writes `Loading module: <path to the copy in the cache>`. If the OS could not load the file, `! Failed to load module:` follows with the system reason.

## Host messages and what to do about them

### Manifest errors

The addon is marked `failed`, and the log has `! [addon:<folder name>] <reason>: <path to addon.ltx>`. If the addon is listed in the launcher list `appdata/addons.ltx`, the tag has the id from the list instead of the folder name.

| Reason | What to do |
|---|---|
| `cannot read manifest` | check the file permissions and that it is a regular file, not a folder |
| `manifest syntax error: <what> (line N)` | fix the given line: close the `[`, remove the text after `]`; `#include` and `[a]:b` inheritance are not supported (any line with `#` at the start is an error), values must be inside a section |
| `manifest has no [addon] id` | add an `[addon]` section with the `id` field; an empty value `id =` counts as missing |
| `invalid [addon] id '...' (allowed: a-z 0-9 _ , up to 64 chars)` | leave only lowercase Latin letters, digits and `_` in `id` |
| `invalid [addon] depends: '...': ...` | fix `depends` according to the syntax in "[Addon manifest](../manifest/#dependencies-depends)" |
| `missing dependency '<id>'`, `dependency '<id>' is disabled`, `dependency '<id>' failed (...)`, `dependency '<id>' is version ...`, `dependency cycle among: ...` | install or enable the needed addon of a suitable version; the log line is `! [addon:<id>] failed: <reason>` |
| `[plugin] section has no name` | add `name` to the `[plugin]` section |
| `invalid [plugin] name '...'` | the library name is only `a-z`, `0-9`, `_`; rename the target in `CMakeLists.txt` and the file |
| `invalid [plugin] api_min '...' (expected MAJOR.MINOR.PATCH)` / `invalid [addon] api_min '...' (expected MAJOR.MINOR.PATCH)` | write the version as `0.1.0`: from one to three numbers separated by dots, with no other characters (`1.2x`, `1..2`, `+0.1.0`, `0x2`, `1 2` are errors), `MAJOR` and `MINOR` up to 1023, `PATCH` up to 4095. An empty `api_min =` is not an error: there is no requirement. See "[The plugin section](../manifest/#the-plugin-section)" |
| `needs Addons API <api_min>, engine has <version>` | `[addon] api_min` is newer than the engine with the same major: update the game or lower `api_min` if the addon does not use new functions; the log line is `! [addon:<id>] failed: <reason>` |
| `built for Addons API <major>.x, engine has <version>` | the addon is made for another Addons API major (before 1.0 the major is the pair `0.x`): you need a version of the addon for this engine; the addons that depend on it get `dependency '<id>' failed (...)` |

An unknown `type` is not an error, but the warning `~ [addon:<id>] unknown [addon] type '...' (known: ...), treated as content`: the addon works as `content`. Fix the value if it is a typo.

Other manifest warnings. The addon works with them:

| Message | What it means | What to do |
|---|---|---|
| `~ [addon:<id>] [addon] version '<version>' is not MAJOR.MINOR.PATCH (numbers): version conditions of other addons on it never hold` | the version is not written as three numbers (`1.0`, `1.0.0-beta`, `v1`). Addons that have a version condition on this addon in `depends` get `failed` with the reason `dependency '<id>' has version '...' (not MAJOR.MINOR.PATCH), needed: ...` | write the version as three numbers: `1.0.0` |
| `~ [addon:<id>] [plugin] api_min '<string>' is not MAJOR.MINOR.PATCH, read as <version>` (also `[addon] api_min`) | a short form of `api_min` (`1`, `1.2`); the missing numbers are `0` | write three numbers: `0.1.0` (the catalog accepts only this form) |
| `~ [addon:<id>] manifest has no [addon] type, treated as content (set type = <one of: ...>; the catalog requires it)` | `[addon]` has no `type` or it is empty; the addon works as `content` | add `type` from the list in the message: without it the catalog will not accept the addon |
| `~ [addon:<id>] [addon] conflicts: '<other id>' <version> is active too (rule '<rule>'). Both are loaded: the engine switches neither off, the launcher decides - switch one of them off there (addon_list, addons_report.json: conflicts)` | both addons of an incompatible pair are enabled (manual installation, `-addon_dir`). The engine loads both and switches nobody off: the launcher decides, and it rejects such a pair at installation with `ADDONS_ERR_CONFLICT`. The pair is visible in `addon_list` (the `conflicts with:` line) and in `addons_report.json` (the `conflicts` field) | switch one of the pair off in the launcher; see "[Incompatible addons: conflicts](../manifest/#incompatible-addons-conflicts)" |
| `~ [addon:<id>] invalid [addon] conflicts, ignored: <error>` / `~ [addon:<id>] [addon] conflicts names the addon itself, that entry is ignored` | a `conflicts` syntax error (it is like `depends`) or the addon named itself; the field (entry) is not taken into account, the addon works | fix the line: `conflicts = other_addon, old_lib <2.0.0` |
| `~ [addon:<id>] [addon] game_version is empty, ignored (set the release tag of the game, v1.4.0, or remove the line)` | `game_version =` without a value: the field is not set | put in the game release tag or remove the line |
| `~ [addon:<id>] [plugin] required = '<value>' is not a boolean (true or false), taken as false` | a typo in `required` (`ture`); the plugin is considered optional | `true`/`false` (`on`/`off`, `yes`/`no`, `1`/`0` are accepted too) |
| `~ [addon:<id>] [plugin] '<key>' is not a key the engine reads (name, api_min, required), ignored` | an unfamiliar key in `[plugin]`, usually a typo (`requried`, `apimin`): its value has no effect | fix the key name |
| `~ [addon:<id>] folder '<name>' at the root of the addon is not mounted: the content of an addon lies in gamedata\ (move it to <folder>gamedata\<name>\)` | there is a content folder (`ai`, `anims`, `configs`, `levels`, `meshes`, `scripts`, `shaders`, `sounds`, `spawns`, `textures`) at the root of the addon, but the engine mounts only `<addon>\gamedata\`. The engine does not touch the folder that `files` of a `[slot.*]` section points to | move the folder into the addon's `gamedata\` |

### Addon skipped

`~ [addon:<id>] duplicate id, first found at <folder> (skipped <folder>)` — two addons with the same `id`. The first found works. Rename the `id` or delete the copy. A common cause is a working copy of an addon connected with the `-addon_dir` key and the same addon in `GlobalWar\addons\`: the roots from `-addon_dir` are scanned first, so the copy from them works.

### Addon disabled

`disabled` in `addon_list` — the addon is switched off in the launcher list `appdata/addons.ltx` (`disabled in appdata/addons.ltx`) or the folder is in `GlobalWar\addons\` but not in the list (`not listed in appdata/addons.ltx (enable it in the launcher; while developing, ...)`). Enable the addon in the launcher. Keep your addon under development in a separate folder and connect it with the key `-addon_dir <folder with addons>`: such addons are always on, the list does not apply to them. See "[The addon list from the launcher](../loading/#the-addon-list-from-the-launcher)".

### The launcher addon list

Messages about the `appdata/addons.ltx` file written by the launcher. How the engine reads it — "[The addon list from the launcher](../loading/#the-addon-list-from-the-launcher)".

| Message | What happened | What to do |
|---|---|---|
| `! [addons] appdata/addons.ltx: <error>; the addon folders are scanned as without the file, plugins are not loaded`, where `<error>` is `cannot get the status of the file: <why>`, `not a file`, `cannot read the file`, `syntax error: <what> (line N)` (including a line with `#` at the start) or `the file has no section (empty, or only comments): it is damaged, start the launcher to write it again` | the file exists but is not read, has a syntax error or has no sections (0 bytes, only comments — the write was interrupted by a failure). Addons are searched in folders as without the file (their content and Lua work), but **plugins are not loaded for any addon**, including `-addon_dir`: the reason is `appdata/addons.ltx cannot be read: plugins are not loaded`, an addon with `required = true` is `failed`. `addon_list` prints this reason as a `! [addons] ...` line under the header | fix the line from the message or delete the file and let the launcher write it anew (a file without sections is rewritten by the launcher at the next change in the "Addons" tab) |
| `! [addons] appdata/addons.ltx: cannot read the file, [<section>] <key> is not saved` / `! [addons] appdata/addons.ltx: the file has no section (damaged), [<section>] <key> is not saved: start the launcher to write it again` | the game wanted to write a choice to `[slots]` or `[conflicts]`, but the file exists and is not read or has no sections; the file is not recreated, the choice is not saved | as in the line above |
| `~ [addons] appdata/addons.ltx: format '<number>', this engine reads format 1: what it does not know is ignored` | the launcher wrote a file of another format; unfamiliar keys and sections are skipped | update the engine or the launcher |
| `~ [addons] appdata/addons.ltx: unknown section [<name>], ignored` | the section is neither `[addons]` nor `[addon.<id>]` | fix the section name |
| `~ [addons] appdata/addons.ltx: [<section>]: invalid addon id (allowed: a-z 0-9 _ , up to 64 chars), ignored` | an invalid id in `[addon.<id>]` | fix the id: the same as in `[addon] id` of the manifest |
| `~ [addons] appdata/addons.ltx: [<section>] is listed twice, the first one counts` | an addon section is repeated; the first one applies | delete the repeat |
| `~ [addons] appdata/addons.ltx: [<section>]: unknown trust '<value>' (first_party, index, local), taken as local` | an unknown trust level | `first_party`, `index` or `local` |
| `~ [addons] appdata/addons.ltx: [<section>]: plugin_sha256 is not 64 hex digits: the plugin of the addon is not loaded` (also `plugin_consent` for `trust = local`) | the hash is not written as 64 hexadecimal digits. A corrupted hash will not match any library: the plugin gets a refusal (see the reasons in "[The plugin did not load](#the-plugin-did-not-load)"), it is not loaded without a check | write the full SHA-256 of the library or let the launcher write the file anew |
| `~ [addons] appdata/addons.ltx: [<section>]: plugin_consent is not 64 hex digits, ignored (the trust of the addon does not use it)` | a corrupted `plugin_consent` for `first_party` or `index`: they do not need it, the value is dropped | delete the line |
| `~ [addon:<id>] plugin '<name>' is loaded unchecked: the addon is not in appdata/addons.ltx (-addon_dir or no launcher list), so neither plugin_sha256 nor plugin_consent applies` | the addon is not from the launcher list (there is no list or the folder is connected through `-addon_dir`): the plugin hash is not checked | nothing, if it is your development folder; otherwise install the addon through the launcher |
| `~ [addon:<id>] plugin '<name>' is loaded unchecked: appdata/addons.ltx gives no plugin_sha256` | an official addon (`trust = first_party`) in the list without `plugin_sha256`: the launcher does not know the hash of this library (a release manifest without `first_party_plugins`, an installed patch that is not in the index, offline without the index cache). The launcher takes the hash only from the game manifest, not from disk | nothing; the hash appears when the launcher gets a manifest or an index with it |
| `! [addon:<id>] listed in appdata/addons.ltx, but the folder has no addon.ltx: <folder>` (or `... no addon.ltx (it lies one level deeper, in <subfolder>: move the contents of that folder up): <folder>`) | there is no manifest in the folder from `path`; the addon is `failed`. With the second form — the manifest is in the only subfolder: an archive was unpacked into a folder with the same name | fix `path` or reinstall the addon; in the second case move the subfolder contents one level up |
| `! [addon:<id>] listed in appdata/addons.ltx, but its folder cannot be resolved: <why>` | `path` cannot be turned into a folder: it starts with `$` without a second `$`, the alias is not in `fsgame.ltx`, `path` is empty and the game addons folder is not found, or `path is not UTF-8 (...)` — the file is not saved in UTF-8; the addon is `failed` | fix `path`; save the file in UTF-8 or remove the addon in the launcher and add it again |
| `! [addon:<id>] appdata/addons.ltx lists this folder as '<section id>', its addon.ltx has id '<manifest id>': <folder>` | a different addon is in the folder than recorded in the list; the addon is `failed` | the list is out of date: let the launcher rewrite it |

Disabled and unlisted addons are described above, in "[Addon disabled](#addon-disabled)".

### The plugin did not load

If `[plugin] required = false`, the addon stays working:

```
~ [addon:<id>] works without plugin '<name>': <reason>
```

If `required = true`, the addon is switched off:

```
! [addon:<id>] failed, required plugin '<name>' unavailable: <reason>
```

| Reason | What happened | What to do |
|---|---|---|
| `plugins of catalog addons are not loaded yet (trust = index)` | the addon was installed from the catalog: plugins of such addons are not loaded yet (the catalog does not build them from source) | nothing: the addon works without the plugin, and with `required = true` it does not work until the catalog starts building plugins |
| `plugin requires Plugin API X, engine has Y` | `[plugin] api_min` (and if it is missing, `[addon] api_min`, which applies instead) gives a version newer than the engine's, with the same major | update the engine or lower `api_min` if the plugin does not use new functions |
| `plugin built for Plugin API 0.2.x, engine has 0.1.0` | `[plugin] api_min` (or the inherited `[addon] api_min`) is of another major (before 1.0 the major is the pair `0.x`): the plugin is made for another Plugin API version | you need a version of the addon for this engine (or a game for this addon) |
| `plugin hash mismatch: appdata/addons.ltx has plugin_sha256 <12 digits>..., the library has <12 digits>... (reinstall or update the addon in the launcher; two game folders sharing one appdata folder are not supported)` | the library differs from the one whose hash the launcher recorded: it was replaced or rebuilt. It also triggers on `plugin_reload` and on a restart after a crash. Another cause is two game folders with one shared `appdata` folder: each copy of the game must have its own | for a player — verify the game files in the launcher (the launcher takes the hash of official addons from the release manifest and patches, so a DLL replaced by hand will not load); for a developer — connect the working folder through `-addon_dir`, see "[Library check](../loading/#library-check-plugin_sha256-and-plugin_consent)" |
| `the player did not agree to load the plugin of a local addon (no plugin_consent in appdata/addons.ltx): start the game from the launcher and allow the plugin when it asks; while developing, ...` | a local addon (`trust = local`) from the list, and the player did not agree to load its plugin | give consent in the launcher; during development — keep the addon in your own folder and run the game with `-addon_dir <this folder>` |
| `the plugin library changed after the player agreed: plugin_consent <12 digits>..., the library has <12 digits>... (the launcher asks again)` | the library of a local addon changed after the player's consent. The GW launcher writes `plugin_consent` together with `plugin_sha256` with the same hash, so in its list `plugin hash mismatch` triggers earlier | give consent in the launcher again |
| `plugin hash mismatch: plugin_sha256 in appdata/addons.ltx is not 64 hex digits` | the `plugin_sha256` value in the list is corrupted | let the launcher write the file anew or fix the value |
| `plugin_consent in appdata/addons.ltx is not 64 hex digits: taken as a consent to another library (the launcher asks again)` | the `plugin_consent` value of a local addon is corrupted | give consent in the launcher again |
| `appdata/addons.ltx cannot be read: plugins are not loaded` | the launcher list exists but is not read: see the first row of the table "[The launcher addon list](#the-launcher-addon-list)" | fix or delete `appdata/addons.ltx` |
| `cannot read the plugin library to check its SHA-256` | the library could not be read to compute the hash | check the file permissions and whether another program holds it |
| `cannot open the copy of the plugin library in the cache for the check (<path>): another program has it open for writing or deleting` | the copy in `appdata\cache\plugins\<id>\` is held open for writing or deletion by another program (an antivirus, folder sync). The copy is open from the hash check until loading, so that it cannot be replaced | close the program that holds the file; with the game closed you can delete `appdata\cache\plugins` |
| `the copy of the plugin library in the cache differs from the library (<path>), its SHA-256 is not checked` | the freshly made copy in `appdata\cache\plugins\<id>\` did not match the library by hash (the library was changed during copying, a disk failure) | close the game, delete `appdata\cache\plugins` and start again |
| `cannot read the copy of the plugin library in the cache to check its SHA-256 (<path>)` | the freshly made copy could not be read for comparison | check whether an antivirus holds the file; with the game closed delete `appdata\cache\plugins` |
| `no build for windows/x64 (<path>)` | there is no library file for the current platform | build the plugin (F5 or `build_plugins.cmd`); check that `[plugin] name` matches the file name |
| `cannot stat plugin library` | the file exists but is not accessible | check the file permissions |
| `cannot create plugin cache directory` / `cannot copy plugin library to cache` | could not write to `appdata\cache\plugins\` | check the free space and the permissions of the `appdata` folder |
| `cannot load library <path>` | the OS did not load the DLL; the system reason is the line above, after `Failed to load module` | most often a dependent DLL is missing (for example, the Debug runtime `vcruntime140d.dll` outside a developer machine) or the library is built for another architecture. Neighbor DLLs from `bin/<OS>/<architecture>/` will not be found next to the copy (error 126): only `<name>.dll` itself is copied to the cache. Link dependencies statically (like the shared code from `addons/shared/`) or load them yourself by a full path from `addon_dir()`; see "[Shadow copy](../loading/#shadow-copy)" |
| `entry point 'gwp_plugin_init' not exported` | the library has no entry point | declare the function with the `GWP_PLUGIN_INIT` macro; do not rename it |
| `version mismatch: the plugin is built with Plugin API <version> (<major>), the engine has <version> (<major>): rebuild the plugin ...` | the constant `gwp_plugin_api_built` exported by the plugin (the version of the headers of the build) has another major than the engine (before 1.0 the major is the pair `0.x`). The engine checks it right after loading the library and does not call `gwp_plugin_init` | rebuild the plugin with the `gwp_api.h` of this engine or install the addon version made for it |
| `the Plugin API the plugin is built for is unknown: the library exports no gwp_plugin_api_built and addon.ltx has no api_min ([plugin] or [addon]), so it is not run (...)` | the entry point is written without `GWP_PLUGIN_INIT` / `GWP_DEFINE_PLUGIN` (or with an old header), and the manifest has no `api_min` in `[plugin]` or `[addon]`: there is no way to learn the plugin version | declare the entry point with the macro and rebuild the plugin, or put in `api_min` (in `[plugin]` or in `[addon]`) — the Plugin API version it was built with |
| `gwp_plugin_init crashed` / `crashed in <what> during gwp_plugin_init` | `gwp_plugin_init` crashed (a C++ exception or a hardware exception inside the library) or a plugin function that the engine called from inside it crashed (for example, a binder's `on_spawn`); `on_unload` is not called | analyze the stack higher in the log, see "[Plugin crash](#plugin-crash)" |
| `gwp_plugin_init returned N (the plugin refused to load: its lines above in the log may say why)` | the plugin itself refused to load, `N` is the `GwpResult` code | look at the `[plugin:<id>]` messages above: a plugin usually writes the reason itself |
| `gwp_plugin_init returned 2 (GWP_ERROR_VERSION_MISMATCH): the plugin refuses Plugin API <version> of the engine (its line above may say why) - rebuild it ...` | the plugin itself refused the engine version: `GWP_API_FITS` in its `gwp_plugin_init` (as `gwp::Plugin::init` does) did not pass — another major or the engine is older than the plugin's `api_min`. In the line above `gwp::Plugin` writes `! [plugin:<id>] Plugin API mismatch, the plugin does not load: built with Plugin API ..., needs ... or newer of the same major (before 1.0: the same 0.MINOR), the engine has .... Rebuild the plugin with the headers of this engine` | rebuild the plugin with the headers of this engine or install the addon version made for it (or update the game if the plugin requires a newer one) |
| `plugin header mismatch: abi ..., requires api ..., engine api ...` (sometimes with `, non-zero reserved field`, `, no api_built (built with a pre-release header: rebuild the plugin)` or `, built with Plugin API 0.1.0 (0.1.x), engine 0.2.x: rebuild the plugin`) | the plugin did not fill in `GwpPluginDesc`, is built for another major version (`abi_major` or the `api_built` major; before 1.0 the major is the pair `0.x`), gave a `size` greater than `GWP_PLUGIN_DESC_MAX_SIZE`, an `api_min` in the description newer than the engine version, a non-zero `reserved` field, or there is no `api_built` (`size` does not cover the field or it is `0`: the plugin is built with a pre-release header, with a different layout of `GwpEvent` / `GwpExportFn`) | fill in `abi_major`, `size`, `api_min`, `api_built`, zero `reserved`; rebuild the plugin with the current `gwp_api.h`. In this case `on_unload` is not called |

### Calls not from the main thread

Engine functions are called only from the main thread. A call from a plugin worker thread is ignored, and the log gets the line `! [<tag>] <function> called outside the main thread, ignored`; the tag is the function group. For functions that change the game, the addon id may come first: `! [plugin:<id>] [npc_body] npc_set_movement_type called outside the main thread, ignored`. The function returns `GWP_ERROR_NOT_MAIN_THREAD` or a default answer (for example, `0`). What to do: call engine functions only from the main thread.

| Line in the log | Which functions |
|---|---|
| `! [plugin:<id>] <function> called outside the main thread, ignored` | functions of the `events` group |
| `! [plugin:<id>] data_set called outside the main thread, ignored` | `data_set`, `data_erase` |
| `! [plugin:<id>] timer_start called outside the main thread, ignored` | `timer_start`, `timer_stop`, `timer_remaining` |
| `! [ini] <function> called outside the main thread, ignored` | reading configs |
| `! [console] <function> called outside the main thread, ignored` | working with the console |
| `! [binders] binder_register called outside the main thread, ignored` | `binder_register`, `binder_unregister`, `binder_object_count` |
| `! [storage] storage_handle called outside the main thread, ignored` | `storage_handle`, `storage_valid`, `storage_get`, `storage_set` |
| `! [callbacks] enemy_filter_register called outside the main thread, ignored` | `enemy_filter_register`, `patrol_extrapolate_register`, `callback_unregister`, `npc_enemy_filter_reset` |
| `! [goap] evaluator_register called outside the main thread, ignored` | `evaluator_register`, `evaluator_unregister`, `evaluator_set_mode`, `evaluator_stats` |
| `! [goap] planner_create called outside the main thread, ignored` | `planner_create` and the other `planner_*` |
| `! [script] script_call called outside the main thread, ignored` | `script_call` |
| `! [npc] npc_best_enemy called outside the main thread, ignored` | the other functions of the `npc` group |
| `! [objects] object_visual called outside the main thread, ignored` | `object_visual`, `object_level_vertex` |
| `! [alife] alife_object_squad called outside the main thread, ignored` | `alife_object_squad`, `alife_squad_commander` |
| `! [npc_body] npc_set_movement_type called outside the main thread, ignored` | the groups `npc_body`, `npc_sight`, `npc_anim`, `inventory`, `smart_cover` (the tag is the function group) |

### Event bus messages

| Message | What happened | What to do |
|---|---|---|
| `~ [events] <who>: subscription of undeclared event '<name>' ...` / `... emit of undeclared event ...` | a subscription from Lua or sending of an event that nobody declared; written once per event | check the name for a typo; declare your own event: `event_declare` in a plugin, `event_bus.declare` in Lua or a line in `intercepts` in `axr_main.script` |
| `! [events] exception 0x<code> at <file.dll>+0x<offset> in a plugin function (<what>)` | a hardware exception (a memory access error, etc.) inside the plugin library in any of its functions; Windows only. Before it there is a `[crash]` block with a stack, after it — the host line `crashed in ... and is stopped`. The tail `: a stack overflow, no stack trace` means a stack overflow, there is no stack block | find the place in the plugin by the stack and offset, see "[Plugin crash](#plugin-crash)" |
| `! [addon:<id>] plugin '<name>' crashed in a handler of event '<name>' and is stopped, ...` | a C++ exception was thrown out of the handler or a hardware exception happened inside the plugin library; the whole plugin is stopped: subscriptions, binders, callbacks, ALife offline update hooks, evaluators and exports are removed | debug the handler; catch exceptions inside. See "[Plugin crash](#plugin-crash)" and "[Handler crash](../api/events/#handler-crash)" |
| `! [addon:<id>] plugin '<name>' crashed in a batch handler of event '<name>' and is stopped, ...` | the same in a batch handler (`event_subscribe_ex` with `GWP_SUBSCRIBE_BATCH`); undelivered records are dropped | debug the batch handler; remember that object ids in records may refer to objects that are already offline — check them with `object_exists`. Details — "[Batches](../api/events/#batches-gwp_subscribe_batch)" |
| `~ [plugin:<id>] batch of event '<name>' is full (<N> records), new records are dropped until the next delivery` | a batch-mode subscription accumulated `max_batch` records before the next delivery; new records are dropped until the next delivery. Written once until the next delivery | raise `max_batch` in `GwpSubscribeOptions` (`0` — 4096) or lower `throttle_ms` so that batches are delivered more often |
| `! [plugin:<id>] event_subscribe_ex '<name>': object <N> is not online` | a subscription with `GWP_SUBSCRIBE_OBJECT` to an object that is not on the level; `GWP_INVALID_SUBSCRIPTION_ID` was returned | subscribe while the object is online — for example, in a binder's `on_spawn`. See "[Subscribing to events of a single object](../api/events/#subscribing-to-events-of-one-object-gwp_subscribe_object)" |
| `! [events] event '<name>': nested emits deeper than 32, dispatch skipped` | handlers send events from each other more than 32 levels deep, usually infinite recursion | find the handler that sends its own event again |
| `! [events] event <id> '<name>' emitted outside the game logic thread, ignored` | the event was sent not from the game logic thread (a plugin's or the engine's own thread) | send events only from the main thread (see "Threads" in [Conventions](../api/conventions/)) |
| `~ [events] '<name>' sent from <Lua\|engine>: arguments (<arguments>) do not match the schema '<schema>'` | schema checking is on (`-addon_debug` or `gw_event_schema_check 1`), and the arguments of a send did not match the event schema: another type, an extra argument or `nil` where the schema does not allow it. `engine` is a send from the engine or a plugin. Written once per event; the event is still delivered as is | compare the actual arguments from the message with the event schema ("[Event list](../api/events_list/)"). If the schema is wrong — fix it (`intercepts` in `axr_main.script` or the plugin declaration), if the sender is wrong — fix the code that sends the event. See "[Argument schema](../api/events/#argument-schema)" |
| `~ [events] <who>: schema '<new>' of '<name>' ignored, the event already has '<old>'` | the event was declared a second time with another schema (`<who>` is `Lua`, `engine` or `plugin:<id>`); the first schema stays. Written once per event, after it the `do not match the schema` warnings are not written for this event | bring the schemas to one; for a script event the schema is set in `intercepts` in `axr_main.script`, you do not need to declare it again |
| `! [events] <who>: invalid schema '<schema>' of '<name>' (codes b I N s v o O t *, '?' = may be nil)` | the schema string in `event_bus.declare` contains an unknown code; the event is declared without a schema | fix the string: only the listed codes are allowed, `?` goes right after a code. For a plugin, `event_declare_ex` with such a schema returns `GWP_ERROR_INVALID_ARGUMENT` without a message |
| `~ [events] Lua emit of engine-sourced event '<name>' dropped (the engine sends it; ...)` | a stage B event that the engine now sends was sent from Lua (`SendScriptCallback` / `event_bus.emit`); the send is dropped so that subscribers do not get the event twice. Written only with `-addon_debug`, once per event, followed by a Lua stack; without the key the send is dropped silently | find the sending script by the stack and remove the send: the event comes from the engine anyway. For a check you can switch the group off with the `gw_event_engine_sources` command (see "[Event source](../api/events/#event-source-lua-or-the-engine)") |
| `! [events] Lua adapter of '<name>' failed: <error>` | the Lua adapter of event arguments (`_gw_internal.event_bus_set_lua_adapter` in `axr_main.script`) crashed; Lua subscribers of this send got the original engine arguments. Written once (again after the adapter is registered again) | fix the adapter function by the error text. See "[Lua argument adapter](../api/events/#lua-argument-adapter)" |
| `! [events] gw_event_engine_sources: unknown group '<name>' (known: actor, input, monster, physic, npc, lifecycle)` | a typo in the group name in the `gw_event_engine_sources` command; the value did not change | give `all`, `none` or groups from the list, comma-separated |
| `! [events] event_trace: invalid event name '<name>'` | `event_trace` without an event name or with a name that is too long | give a name: `event_trace <name> [on\|off]` |
| `! Script callback [<name>] failed: <error>` | an error in a Lua event handler; the other subscribers are still called | fix the Lua handler by the error text |
| `! [addons] plugin save data: format N is not supported, ignored` | the plugin data chunk is written in another format | plugin data from this save is not loaded, `save_read` returns `GWP_ERROR_NOT_FOUND` |
| `! [addons] plugin save data is truncated, the rest is ignored` / `plugin save data of '<id>' is truncated, the rest is ignored` | the plugin data chunk in the save is truncated or damaged | the blocks up to the break are loaded, for the other addons `save_read` returns `GWP_ERROR_NOT_FOUND`. Details — "[Data in the save](../api/save/)" |

The `event_list` console command shows events that have subscribers or were sent: the number of Lua and native subscriptions, the source (`lua` / `engine`), the number of sends and the schema; events with batch-mode subscriptions are marked `(batch)`. The `event_trace <name>` command writes every send of the event with its arguments to the log. Details — "[Bus console commands](../api/events/#event-bus-console-commands)".

### Data bus messages

| Message | What happened | What to do |
|---|---|---|
| `! [data] <who>: value of '<key>' is invalid (type <N>, reserved <N>, a NULL pointer, a string over 1 MiB, an array over its limits, more than 65536 values or 16 MiB of strings in total)` | the value did not pass the general `GwpValue` check; the possible reasons are listed in the message itself. `<who>` is `plugin:<id>` or `Lua`. The write is rejected: `data_set` returned `GWP_ERROR_INVALID_ARGUMENT`, `data_bus.set` — `false` | fix the value; split a long string into several keys |
| `! [data] <who>: value of '<key>' cannot be stored: <reason>` | the value is correct, but the bus does not store it. The reason: `a Lua table or userdata without a native form (GWP_T_LUA_REF)` (including inside an array), `a string longer than 1 MiB` (a string or bytes), `arrays nested too deep`. The write is rejected | store simple values (bool, number, string, `vector`, object, an array of them); break a table into keys or serialize it into a string |
| `! [data] data_bus.<function>: the key must be a string "<owner>/<name>", got <key or type>` | a non-string key, a key without `/`, with an empty part before or after the first `/`, or longer than 256 bytes was passed to `data_bus.get` / `set` / `erase` / `has` | fix the key: `"<owner>/<name>"` |
| `! [data] save data: format N is not supported, ignored` | the data bus chunk in the save is written in another format | persistent values from this save are not loaded |
| `! [data] save data is truncated or corrupted, the rest is ignored` | the data bus chunk in the save is truncated or damaged | the values up to the break are loaded, the others are not |
| `  [data] save data: N value(s) loaded` | only with `-addon_debug`: how many persistent values were read from the save | — |

The `data_list [prefix]` console command prints the data bus values. Details — "[Data bus](../api/data/)".

### Timer messages

| Message | What happened | What to do |
|---|---|---|
| `! [timers] timer_bus.<function>: the key must be a string "<owner>/<name>", got <key or type>` | a non-string key, a key without `/`, with an empty part before or after the first `/`, or with a part that is too long (over 256 bytes) was passed to `timer_bus.start` / `stop` / `remaining` | fix the key: `"<owner>/<name>"` |
| `! [timers] timer_bus.start(<key>): the event name must be a non-empty string` | the event name was not passed | pass the event name as the second argument |
| `! [timers] timer_bus.<function>: delay must be a number of seconds from 0 to 100 years` / `period ...` | the delay or period is not a number, a negative number or too large | pass a number of seconds `>= 0` or `nil` |
| `! [timers] timer_bus.start(<key>): '<event>' is an event of the engine, use an own event` | a built-in engine event is given (`level_on_frame`, etc.) | come up with your own event with a script or addon prefix |
| `! [timers] timer_bus.start(<key>): unknown flags <number>` | `flags` is not a number or not a sum of `timer_bus.REAL_TIME` and `timer_bus.PERSISTENT` (a non-number is shown as `-1`) | use only these constants |
| `! [timers] save data: format N is not supported, ignored` | the timer chunk in the save is written in another format | persistent timers from this save are not loaded |
| `! [timers] save data is truncated, the rest is ignored` / `... is corrupted, ...` | the timer chunk in the save is truncated or damaged | the timers up to the error are loaded, the others are not |
| `  [timers] save data: N timer(s) loaded` | only with `-addon_debug`: how many persistent timers were read from the save | — |

`timer_start` returned `GWP_ERROR`, `timer_bus.start` — `false` with no message in the log: there is no game (the main menu, or the game is still loading, for example in Lua `on_game_start` or the built-in `alife_on_start`). Set timers when the game is already running: in `actor_on_spawn` or later (`level_on_start` does not arrive when a save of the same level is loaded from inside a game).

### Config and console messages

| Message | What happened | What to do |
|---|---|---|
| `! [plugin:<id>] ini_open: file '<path>' not found` | there is no file at this path; a relative path is looked up in `$game_config$` | check the path; for a file of your own addon build the path from `addon_dir()` |
| `~ [ini] <function>: the section handle is stale (its file was closed or the configs were reloaded), resolve it again` | the section handle is stale: the configs were reloaded (`reload_system_ini`) or its file was closed (`ini_close`, plugin unload); the default value was returned | compare `ini_generation()` and get handles anew; after `ini_close` do not use the section handles of this file |
| `! [plugin:<id>] cvar_register_int('<name>'): the name of a console variable must start with '<id>_'` | the plugin's own variable is named without the addon prefix | rename it: `<addon id>_<name>` |

`cvar_register_*` returned `GWP_ERROR` without a message — there is no console yet (too early); `cvar_set_*` returned `GWP_ERROR` — the plugin did not create such a variable or it has another type.

The values of plugin variables are stored in the `appdata/plugins.ltx` file (details — "[Where values are stored](../api/console/#where-values-are-stored-pluginsltx)"):

| Message | What happened | What to do |
|---|---|---|
| `! [console] plugins.ltx: the saved value '<value>' of '<name>' is not an integer in [<min>, <max>], the default is used` (for a floating-point variable — `is not a number`) | the value in the file has the wrong type or is out of bounds (for example, a new plugin version narrowed the range) | nothing: the variable got the default value, the file will be rewritten; set the needed value in the console |
| `! [console] plugins.ltx:<N>: not a 'name value' line, dropped: '<line>'` | the line was edited by hand and is not in the `name value` format | fix the line with the game closed; otherwise it will disappear at the next write |
| `~ [console] '<path>' is read-only: the values of plugin variables are not saved` | the file is read-only | remove the attribute if the values must be saved |
| `! [console] cannot write '<path>': ...` / `cannot open '<path>': ...` | no permissions for `appdata` or the file is held by another program | check the permissions; on a read error the engine does not overwrite the file |

If a variable was not kept between runs — `plugin_cvar_list` shows where the value came from: `default` means the line was not in the file or did not fit.

The `timer_list` console command prints all timers. A timer with the `x` flag is waiting: the plugin of its addon is not loaded. Details — "[Timers](../api/timers/)".

### Binder messages

| Message | What happened | What to do |
|---|---|---|
| `! [plugin:<id>] binder_register: vtable is missing` / `binder_register: vtable size <N> is below <N>, set size = sizeof(GwpBinderVTable)` / `binder_register: vtable reserved field is <N>, must be 0` | `NULL` was passed to `binder_register` instead of the callback table, the `size` field is not filled in or `reserved` is not zeroed; `GWP_INVALID_BINDER_ID` was returned | zero `GwpBinderVTable` and set `size = sizeof(GwpBinderVTable)` |
| `! [plugin:<id>] binder_register: a class id or a section mask is required` | both conditions are empty | set a class (`"AI_STL_S"`) and/or a section mask (`"wpn_*"`) |
| `! [plugin:<id>] binder_register: class id '<class>' is longer than 8 characters` | the class is longer than 8 characters | an object class is up to 8 characters, like `class` in its ltx section; you can find it through `object_class_id` |
| `! [plugin:<id>] binder_register: section mask is longer than 64 characters` | the section mask is longer than 64 characters | shorten the mask |
| `! [plugin:<id>] binder_register: all 64 binder slots are taken` | the engine already has 64 binders across all plugins | remove unneeded binders (`binder_unregister`) or merge conditions; the list is `binder_list` |
| `! [addon:<id>] plugin '<name>' crashed in binder on_spawn and is stopped, ...` (also `on_reinit`, `on_destroy`, `on_update`) | a C++ exception was thrown out of a binder callback or a hardware exception happened inside the plugin library; the whole plugin is stopped, binders are removed without `on_destroy` | debug the callback; catch exceptions inside callbacks (the `gwp::Binder` class does it itself). See "[Plugin crash](#plugin-crash)" |
| `! [plugin:<id>] binder_register refused: the plugin crashed in a binder callback earlier` | the plugin crashed in a binder callback and is not unloaded yet; `binder_register` returned `GWP_INVALID_BINDER_ID` | find the message `crashed in binder on_...` higher in the log and fix that callback |
| `~ [plugin:<id>] binder_unregister: no binder #<N> of this plugin` | only with `-addon_debug`: `binder_unregister` with a foreign or already removed id; `GWP_ERROR_INVALID_ARGUMENT` was returned | remove only your own binders, and only once |
| `* [plugin:<id>] binder #<N> registered: class '<class>', mask '<mask>', <K> object(s) online` / `binder #<N> unregistered` | only with `-addon_debug`: the binder is registered (`K` is how many online objects got `on_spawn` at once) or removed | — |

The `binder_list` console command prints all binders: id, addon, class and mask, how many objects are attached, how many `on_spawn`, records and `on_update` batches were sent. The batch delivery time is the `addon/binder_update` stage in the `-npc_cpp_profile` report. Details — "[Object binders](../api/binders/)".

### Object storage messages

| Message | What happened | What to do |
|---|---|---|
| `~ [plugin:<id>] storage_set '<field>': only nil, bool, int, number, string and bytes can be written` | only with `-addon_debug`: a vector, an object, a server object, an array or `GWP_T_LUA_REF` was passed to `storage_set`; `GWP_ERROR_INVALID_ARGUMENT` was returned | write only scalars |
| `~ [plugin:<id>] storage_set '<field>': stale handle 0x<handle>` | only with `-addon_debug`: the handle is `0` or its entry has already ended (the object went offline or a Lua binder created the entry anew); `GWP_ERROR_INVALID_ARGUMENT` was returned | get the handle anew through `storage_handle(id)`; do not write after `on_destroy` |
| `~ [plugin:<id>] storage_set '<field>': the scripts have no '<sub>' table for this object yet` | only with `-addon_debug`: a key like `sub.field`, but the entry has no scheme subtable (`meet`, `overrides`, ...) yet; `GWP_ERROR` was returned | scheme subtables are created by scripts (`xr_logic.assign_storage_and_bind`); wait for them or write a field of the entry itself (`plugin_note`) |
| `~ [storage] entry of object <id> replaced while live: new generation` | only with `-addon_debug`: a Lua binder assigned `db.storage[id]` anew without `db.del_obj`; the old handles of this entry are stale | this is normal; a plugin that holds a handle sees `storage_valid` = `0` and takes a new one |
| `! [storage] npc_storage.<function>: the object id must be a number, got <type>` / `! [storage] npc_storage.<function>: object id <n> is out of range` / `! [storage] npc_storage.acquire: the backing table is missing` | an error in a call of the internal Lua interface `npc_storage` (only `npc_storage_bridge.script` calls it) | does not occur in normal work; if it appeared — some script called `npc_storage` directly or put a non-table into `db.storage` under a non-numeric key |

The `storage_list` console command prints the number of live entries and mirrored fields, `storage_list <id>` — the exposed mirrored fields of one entry with its generation and handle (`- [storage] object <id> has no live entry` if there is no entry). Details — "[Object storage](../api/storage/)".

### Engine decision messages

| Message | What happened | What to do |
|---|---|---|
| `! [addon:<id>] plugin '<name>' crashed in enemy filter and is stopped, ...` (also `patrol extrapolate callback`) | a C++ exception was thrown out of the callback or a hardware exception happened inside the plugin library; the crashed call is counted as "yes", the whole plugin is stopped | debug the callback, catch exceptions inside. See "[Plugin crash](#plugin-crash)" |
| `* [plugin:<id>] enemy_filter_register registered as #<N>` (also `patrol_extrapolate_register`) | only with `-addon_debug`: the callback is registered | — |
| `! [plugin:<id>] alife_update_hook_register: class <class> is taken by addon '<id>'` | the offline update hook of this class (`ON_OFF_S` or `SMRTTRRN`) is already held by another plugin (or this one): there is one hook per class | agree with the hook owner; a second plugin cannot take the update of the same class. Who holds it — `callback_list` |
| `! [plugin:<id>] alife_update_hook_register: class '<class>' is not supported ("ON_OFF_S" or "SMRTTRRN")` / `...: unknown mode (mode 0x...)` / `...: a flag bit in mode (mode 0x...)` / `...: no function` | an offline update hook is requested for another class, with an unknown mode or a flag bit, without a function | a hook exists only for squads and smart terrains; the mode is `GWP_UPDATE_LUA` / `_NATIVE` / `_SHADOW` |
| `! [addon:<id>] plugin '<name>' crashed in alife update hook and is stopped, ...` | an exception in an offline update hook function; the plugin's hooks are removed, squads and smart terrains get the Lua update again | debug the hook function; see "[Offline update hook](../api/alife/#offline-update-hook-alife_update_hook_)" |
| `* [plugin:<id>] alife update hook #<N>: class <class>, mode <mode>` / `... mode <was> -> <became>` | the hook is registered / changed its mode (always written) | — |

`enemy_filter_register` / `patrol_extrapolate_register` returned `GWP_INVALID_CALLBACK_ID` with the message `! [plugin:<id>] <function>: no plugin handle or no function` — `NULL` was passed instead of a function or `self`. NPCs stopped fighting someone — check the enemy filters first: `callback_list` shows for each the number of calls and "no" answers (`vetoes`). Details — "[Engine decisions](../api/callbacks/)".

### NPC planner messages

| Message | What happened | What to do |
|---|---|---|
| `! [plugin:<id>] evaluator_register: property <N> is taken by addon '<id>'` | this "planner + property" pair is already registered by this or another plugin; `GWP_INVALID_EVALUATOR_ID` was returned | one property is one registration across all plugins; agree whose native is installed, or remove the old registration (`evaluator_unregister`) |
| `! [plugin:<id>] evaluator_register: no function` / `evaluator_register: unknown mode` | `fn == NULL` / the mode is greater than `GWP_EVALUATOR_SHADOW` (`no plugin handle` — `self == NULL`) | pass a function and the mode `GWP_EVALUATOR_LUA`, `_NATIVE` or `_SHADOW` |
| `! [addon:<id>] plugin '<name>' crashed in its native evaluator of property <N> and is stopped, ...` | a C++ exception was thrown out of a native evaluator or a hardware exception happened inside the plugin library; Lua answered this call, the whole plugin is stopped, properties and actions returned to Lua | debug the function, catch exceptions inside (like the `gw_npc` trampoline). See "[Plugin crash](#plugin-crash)" |
| `! [addon:<id>] plugin '<name>' crashed in the execute of its action '<name>' (id <N>) and is stopped, ...` (also `initialize`, `finalize`, `pre_execute`, `post_execute`) | a step of a native action (`action_register`) crashed; the whole plugin is stopped, the run that was in progress is handed to the Lua action | debug the step, catch exceptions inside |
| `* [plugin:<id>] native evaluator #<N> registered: property <P>, planner main, lua '<name>', mode <M>` / `native evaluator #<N>: mode <old> -> <new>` | only with `-addon_debug`: a registration or a mode change | — |

The plugin's own planners (`planner_*`):

| Message | What happened | What to do |
|---|---|---|
| `! [plugin:<id>] planner_add_action '<name>': property <N> has no evaluator` | the action's conditions or effects have a property that has no evaluator in this planner; `GWP_ERROR_INVALID_ARGUMENT` was returned, the action is not added | first add all evaluators (`planner_add_evaluator`), then actions |
| `! [addon:<id>] plugin '<name>' crashed in the evaluator of its planner #<N> and is stopped, ...` (`action` instead of `evaluator` for action steps) | a C++ exception was thrown out of a planner callback or a hardware exception happened inside the plugin library; the whole plugin is stopped, all its planners are stopped, `planner_update` returns `GWP_ERROR`, `planner_create` until the plugin is unloaded returns `GWP_INVALID_PLANNER_ID` | debug the callback, catch exceptions inside; after a reload the plugin creates planners anew. See "[Plugin crash](#plugin-crash)" |
| `! [plugin:<id>] planner_create: more than 65535 planners` | there are more than 65535 plugin planners — usually they are not deleted | delete planners (`planner_destroy`) or create one per object |

`planner_update` / `planner_add_*` / `planner_set_goal` / `planner_destroy` returned an error code without a message: `GWP_ERROR_NOT_FOUND` — the planner is foreign or deleted (the object went offline), `GWP_ERROR_INVALID_STATE` — the call came from a callback of the same planner. Details — "[The plugin's own planners](../api/goap/#a-plugins-own-planners)".

The native is not installed (`installed=0` in `evaluator_list`, `skipped` grows): run the game with `-addon_debug` — each skip goes to the log as the line `~ [goap] native evaluator #<id> '<name>' (property <N>) skipped for '<NPC>' (<id>): <reason>`. Check the Lua evaluator name (`lua_name` — the second argument of the constructor in the script), the property id and the planner (`GWP_PLANNER_MAIN` or the id of a sub-planner action). Dead NPCs are always skipped. For zombified ones the property holds a scheme constant: the engine waits until it is replaced, and the native is not installed on them. NPCs whose logic is raised late (a smart terrain did not find work at spawn) and schemes that appear only in their own section (`camper`, `patrol`, `walker`, `animpoint`) get the native on an `active_section` change: the engine queues the NPC once more. Many `mismatches` in the `shadow` mode mean the native answers differently from Lua; a small number at a state change happens because of different caches. Details — "[NPC planner](../api/goap/)".

### Calling Lua messages

| Message | What happened | What to do |
|---|---|---|
| `! [plugin:<id>] script_call '<name>': no such function` | there is no script or function with this name; `GWP_ERROR` was returned | check the name: `"module.function"` for a script function, `"function"` for a global one. The absence is remembered until Lua restarts |
| `! [plugin:<id>] script_call '<name>': <Lua error text>` / `... error without a message` | the function threw an error; `GWP_ERROR` was returned | fix the Lua function or the arguments (an object is passed as `GWP_T_OBJECT`, an id as a number — `GWP_T_NUMBER`) |
| `! [plugin:<id>] script_call '<name>': calls nested too deep` | `script_call` nesting is more than 16: usually "plugin → Lua → plugin" recursion | break the cycle |
| `... (further errors of this function are not logged)` | the fifth error of this function in a game run; after that errors of it are not written to the log (the count is shared by all plugins), `GWP_ERROR` is still returned | fix the first error in the log |
| `! [plugin:<id>] script_export '<name>': the name must be 1-64 characters a-z 0-9 _, and a function is needed` | a wrong export name or `fn == NULL`; `GWP_ERROR_INVALID_ARGUMENT` was returned | the name is 1 to 64 characters `a-z`, `0-9`, `_`, without the addon id (the engine adds it itself) |
| `! [plugins] plugins.call: no exported function '<name>' (logged once)` (`(not a string)` instead of the name) | Lua called a function that does not exist: the plugin is not loaded, the name is without `<addon id>.` or has an error, the plugin is stopped after a crash (until it is loaded again); `nil` was returned. Written once per name | in the Lua facade check `plugins.has(name)` and choose the Lua path |
| `! [addon:<id>] plugin '<name>' crashed in its exported function '<name>' and is stopped, ...` | a C++ exception was thrown out of an exported function or a hardware exception happened inside the plugin library; Lua got `nil`, the whole plugin is stopped, exports are removed | debug the function, catch exceptions inside. See "[Plugin crash](#plugin-crash)" |

Details — "[Calling Lua](../api/script/)" (exports — "[Plugin functions for Lua](../api/script/#plugin-functions-for-lua)"), "[NPC state](../api/npc/)" and "[Server objects](../api/alife/)".

### NPC control messages

The groups `npc_body`, `npc_sight`, `npc_anim`, `inventory`, `smart_cover` and the functions `object_level_vertex`, `object_hit` of the `objects` group.

| Message | What happened | What to do |
|---|---|---|
| `! [npc_body] npc_set_movement_type called without the plugin handle (self), ignored` (the tag is the function group) | a function that changes the game was called with `self == NULL`; `GWP_ERROR_INVALID_ARGUMENT` was returned | pass the plugin handle from `gwp_plugin_init` as the first argument (see "[Changing the game and error codes](../api/conventions/#changing-the-game-and-error-codes)") |
| `There is no animation <name> (object <NPC name>)!` | the Info level, written by the engine, as for Lua: the NPC model has no animation for `npc_add_animation` / `npc_add_animation_at`; `GWP_ERROR_NOT_FOUND` was returned | check the animation name |
| `Cannot add animation [<name>]: object [<NPC name>] is in smart_cover!` | a script error from the engine, as for Lua: an animation is set for an NPC that is in a smart cover; the animation is still queued | do not set script animations for an NPC in a cover (`npc_in_smart_cover`) |
| `CScriptGameObject : cannot access class member CheckObjectVisibility!` | a script error from the engine: `npc_see` for an object that is neither an NPC nor the actor; `0` was returned | ask `npc_see` only of NPCs and the actor |

The other wrong calls of these groups (the object is not an online stalker, the value is not from the list, no target) write nothing to the log and return `GWP_ERROR_INVALID_ARGUMENT` or a default answer — see the "Group functions" tables on the pages "[NPC movement and body](../api/npc_body/)", "[NPC sight](../api/npc_sight/)", "[NPC animations](../api/npc_anim/)", "[NPC weapons and items](../api/inventory/)", "[Smart covers](../api/smart_cover/)".

### Search roots

- The shared addons folder is set by the `$game_addons$` line in `GlobalWar/fsgame.ltx`, and without it — `<game>\addons\`. Details — "[Where the engine looks for addons](../loading/#where-the-engine-looks-for-addons)".
- `search root does not exist: <path>` (only with `-addon_debug`) — the folder does not exist. This is normal if, for example, the `addons` folder is not created yet. A wrong path in `-addon_dir` is reported by the engine without `-addon_debug` too (see below).
- The paths of roots and addon folders may contain Cyrillic and other non-ASCII characters (UTF-8, the command line too). Put an `-addon_dir` path with spaces in quotes. A relative `-addon_dir` is counted from the current folder of the process (with F5 from Visual Studio — from the debugger working folder): give an absolute path.
- `~ [addons] -addon_dir <path> is the folder of an addon itself (it has addon.ltx), ... point -addon_dir at its parent folder, "<folder>"` — `-addon_dir` points to the addon folder itself, and addons are looked for one level below: give the folder above. `~ [addons] -addon_dir <path> does not exist or is not a folder: no addon is loaded from it` — the folder does not exist.
- `~ [addons] folder <folder> has no addon.ltx, but <nested folder> has: ... move the contents of <nested> up into <folder>` — an archive was unpacked into a folder with the same name, and `addon.ltx` ended up one level deeper: move the contents one level up. The full text: `~ [addons] folder <folder> has no addon.ltx, but <subfolder> has: addon.ltx is read only directly in the folder of an addon, one level below a search root - move the contents of <subfolder> up into <folder>`.
- `[addons] folder <folder> has no addon.ltx: the N addons inside it are not loaded from here (to load them, run the game with -addon_dir "<folder>")` (only with `-addon_debug`) — the root folder holds not an addon but several addons (for example, `examples\` or `tests\` of the sources). This is not an error; to load them, connect this folder with the `-addon_dir` key.

### The addon is not in the list at all

- The file must be named exactly `addon.ltx` and lie in a first-level folder inside a root: `<root>/<folder>/addon.ltx`.
- Check the roots: `-addon_debug` shows which folders are scanned.
- Addons inside `.db` archives are not searched.
- A folder whose name starts with a dot (`.staging`, `.trash`, `.git`) is skipped: rename it or give an explicit `path` in `appdata/addons.ltx`.
- The `GlobalWar\addons\` folder is empty — the `addons` git submodule is not initialized: run `git submodule update --init addons` in `GlobalWar` and build the plugins.

## Plugin crash

A C++ exception thrown out of any plugin function, or (on Windows only) a hardware exception inside its library, does not close the game but stops the **whole** plugin: subscriptions, binders, engine callbacks, ALife offline update hooks, evaluators and actions, and exports are removed, and planners are stopped. At the start of the next frame the library is unloaded, and at the next game start (loading a save, a new game, moving to another level) it is loaded again (no more than 2 times per game run). The full policy — "[Plugin crash and restart](../loading/#plugin-crash-and-restart)".

### What is in the log

In order:

1. The exception itself:
   - a hardware one — the block `! [crash] ===================== UNHANDLED EXCEPTION =====================` with the reason `plugin library <file.dll> crashed in <what>; caught, the game goes on without the plugin`, the code, the address, the module list, the stack and the Lua stack, then the line `! [events] exception 0x<code> at <file.dll>+0x<offset> in a plugin function (<what>)`. On a stack overflow there is no block, and the line ends with `: a stack overflow, no stack trace`;
   - a C++ one — `! [plugins] C++ exception out of a plugin function (<what>): <what()>` (or `C++ exception of an unknown type out of a plugin function (<what>)`) and the stack `! [plugins] stack of the exception:`.
2. The host line: `! [addon:<id>] plugin '<name>' crashed in <what> and is stopped, what it took over goes back to Lua. The library is unloaded at the next frame and loaded again at the next game load (<N> automatic restart(s) left in this run), or now with the console command plugin_reload <id>. NPCs it already ran may misbehave until a save is loaded`.
3. At the start of the next frame: `~ [addon:<id>] plugin '<name>' unloaded after its crash` (if `on_unload` crashed too — before it `! [addon:<id>] plugin '<name>' crashed in on_unload, unloaded anyway`).
4. At the next game start (loading a save, a new game, moving to another level): `* [addon:<id>] plugin '<name>' is loaded again (it crashed in <what>; restart N of 2)` or, if the restarts are used up, `! [addon:<id>] plugin '<name>' stays stopped: it crashed after 2 automatic restart(s) in this run (console: plugin_reload <id>)`.

What is put in place of `<what>`:

| Where it crashed | In the host line | In the exception lines |
|---|---|---|
| an event / batch handler | `a handler of event '<name>'` / `a batch handler of event '<name>'` | the event name |
| a binder callback | `binder on_spawn` (`on_reinit`, `on_destroy`, `on_update`) | `binder on_spawn`, etc. |
| engine decisions | `enemy filter` / `patrol extrapolate callback` | the same |
| an ALife offline update hook | `alife update hook` | the same |
| a native evaluator | `its native evaluator of property <N>` | `native evaluator` |
| a native action step | `the <step> of its action '<name>' (id <N>)` | `native action` |
| a callback of its own planner | `the evaluator of its planner #<N>` / `the action of its planner #<N>` | `planner evaluator` / `planner action` |
| an export for Lua | `its exported function '<addon id>.<name>'` | `<addon id>.<name>` |
| `gwp_plugin_init` | there is no host line: the plugin is not loaded, the reason is `gwp_plugin_init crashed` or `crashed in <what> during gwp_plugin_init` | `gwp_plugin_init` or what crashed inside |
| `on_unload` | `crashed in on_unload, unloaded anyway` | `on_unload` |

### How to read the stack

- `<file.dll>` is the plugin shadow copy, `<name>_<size>_<time>_<12 digits of SHA-256>.dll` in `appdata\cache\plugins\<addon id>\`; the offset is from the start of this library.
- The `address:` line in the `[crash]` block is the crash place. Below, in `stack trace`, are the frames from it to the calling code: first the plugin functions, then the engine that called them. `lua stack` shows Lua code if a call from Lua reached the plugin (for example, `plugins.call`).
- Plugin function names are visible in the stack if `<name>.pdb` lies next to the source library in `bin/<OS>/<architecture>/`: the engine does not copy the PDB to the cache, but adds this folder (and the copy folder) to the symbol search paths. A PDB comes with Debug, RelWithDebInfo and Release builds (in Release — with the CMake option `GW_PLUGINS_RELEASE_DEBUG_INFO` enabled by default). Without a PDB the stack has only the module and the offset — they can be resolved later with the PDB of **the same** build.
- For a C++ exception the stack is taken at the catch point, in the engine.

### What to do

- Fix the crashed function; catch C++ exceptions inside your own functions (`gwp::Plugin` does it in its trampolines).
- Rebuild the plugin and run `plugin_reload <addon id>` in the console: the new library loads at the next frame, and you do not need to restart the game. The command also brings back a plugin whose automatic restarts are used up. A running plugin can be reloaded this way only for a developer's addon (`trust = local`, `-addon_dir`, a launch without the launcher list) or with `-addon_debug`; for catalog and GW addons the command only restarts a crashed plugin (the refusal `only a crashed plugin of this addon may be reloaded ...`).
- A plugin reloaded inside a game did not get `alife_on_start` (`~ [addon:<id>] plugin '<name>' reloaded inside a game: ...`). After that `gw_npc` sets up online NPCs again by itself (`loaded inside a game: <N> online NPC(s) set up again`), and they start the current scheme anew. If NPCs still stand still or the line is missing, load a save.
- The restart is insurance, not a guarantee: a crash can corrupt memory shared with the engine. If the game behaves strangely after a restart, restart it.

## Build errors

| Message | What to do |
|---|---|
| `gwp_api.h(N): error GWPDOC: ... has no '@group <name> @thread main\|any' tags` | a function or method without tags appeared in the Plugin API header; add `@group` and `@thread` to the comment above the declaration |
| `error GWPDOC: ... unknown @group '...'` | the group is not in `GROUPS` of the script `xray-16/src/gw_plugins/gen_plugin_api_index.py`; fix the typo or add the group |
| `error GWPDOC: unrecognized declaration in GwpEngineApi` | a declaration in the engine table is not written in the accepted style `type(GWP_CALL* name)(arguments);` |
| `[gw_plugins] error: Visual Studio 2022 with C++ tools not found` | install Visual Studio 2022 with the "Desktop development with C++" component |
| `[gw_plugins] error: CMake not found ...` / `Ninja not found ...` | in the Visual Studio 2022 installer add the "C++ CMake tools for Windows" component |
| `[gw_plugins] error: "<folder>" is an addon folder, not a folder of addons: pass the folder that holds it` | `build_plugins.cmd` got the folder of the addon itself; pass the folder that holds the addons (with `CMakeLists.txt` and `cmake` from `GlobalWar\addons`) |
| `[gw_plugins] error: "<folder>" holds addons with plugins, but has no CMakeLists.txt: copy the CMakeLists.txt and the cmake folder of GlobalWar\addons into it` | the external plugins folder has no super-build: copy `CMakeLists.txt` and the `cmake` folder from `GlobalWar\addons` into its root |
| `gwp/gwp_api.h not found in GWP_SDK_INCLUDE_DIR=...` | the build folder has no `sdk\include` (for example, only `CMakeLists.txt` and `cmake\` were copied) or the path is wrong; give the folder that contains `gwp\gwp_api.h`: `-DGWP_SDK_INCLUDE_DIR=<GlobalWar>/addons/sdk/include` (the headers shipped with the game) or `-DGWP_SDK_INCLUDE_DIR=<xray-16>/src/xrAddonHost/include` (another revision of the Plugin API) |
| `gw_add_plugin(...): [plugin] name = '...' in addon.ltx does not match OUTPUT_NAME '...'` | bring the target in `CMakeLists.txt` and `[plugin] name` to one name |
| `gw_add_plugin(...): ...addon.ltx not found` | the plugin's `CMakeLists.txt` must lie next to `addon.ltx` |
| `gw_add_plugin(...): ... api_min ...` | a CMake error or warning about `api_min`: an entry that does not follow the grammar, a major that does not match the header, or an `api_min` newer than the header. The build takes `[plugin] api_min`, and without it `[addon] api_min`, but checks both fields. The message texts and what to do — "[The gw_add_plugin function](../build/#the-gw_add_plugin-function)" |
| `gw_add_plugin(...): library '...' is not defined; shared libraries live in addons/shared/<name>/ (gw_add_shared_library)` | `LIBRARIES` names a library that is not in `addons/shared/`; check the name |
| `error GWPDOC: event '...' has no entry in events_meta.json` | the event has no description for the page "[Event list](../api/events_list/)"; add it to `xray-16/src/gw_plugins/events_meta.json` |
| `error C7595: 'std::basic_format_string<...>': call to immediate function is not a constant expression` | an error in the `gwp::Logger` format string: not enough arguments, a specifier does not fit the type or a `{` is not closed; the notes breakdown is in "[Formatted log](../api/logger/#format-compile-errors)" |
| compile errors `file(line): error Cxxxx` | a regular C++ error; a double click in the Error List leads to the line |
| `GW_PLUGINS_COMPILER_CACHE=ON but neither sccache nor ccache was found` | a CMake warning: the compile cache is enabled but not found; the build goes on without it. Put `sccache` or `ccache` in `PATH` or switch the option off |
| `zig.cmake: pass -DGW_ZIG_TARGET=<target>, e.g. x86_64-linux-gnu.2.31 or aarch64-macos.11.0` | the zig toolchain file is connected without a target; pass `-DGW_ZIG_TARGET=...` (the targets are in "[Build for Linux and macOS](../build/#build-for-linux-and-macos)") |
| `zig.cmake: unsupported GW_ZIG_TARGET '...' (Linux or macOS targets only)` / `zig.cmake: unsupported architecture '...' in GW_ZIG_TARGET` | zig builds plugins only for Linux and macOS, architectures `x86_64`, `x86`, `aarch64`; Windows is built by MSVC |
| `unknown target '...' (windows-x64, windows-x86, linux-x64, linux-x86, linux-arm64, macos-arm64, macos-x64)` | a typo in `-Targets` of the `ci\build-all.ps1` script |
| `cmake not found: put it on PATH or install Visual Studio 2022 with the C++ CMake tools` (or `ninja not found: ...`) | `ci\build-all.ps1` found the tool neither in `PATH` nor in Visual Studio 2022; install the "C++ CMake tools for Windows" component |
| `zig archive checksum mismatch: <hash>` | `ci\build-all.ps1` downloaded the zig archive, and the checksum did not match; delete the `.zig\` folder and run again or pass your own zig through `-Zig` |
| `split-debug: none of '...' found` | CI: the machine has no `llvm-objcopy` or `objcopy` (Linux), `dsymutil` or `llvm-dsymutil` and `llvm-strip` (macOS) |
| `package: no addon has a bin/ folder - the build artifacts are missing` | CI: the `package` job got no libraries from the build jobs |

If the build behaves strangely after moving folders, delete the `xray-16/build/plugins/` directory — it will be recreated.

## The plugin loaded but behaves strangely

- **Changes were not applied.** The engine loads a copy from the cache. Make sure the build ran after the code change, and reload the plugin with `plugin_reload <addon id>` or restart the game. See "[Reload with the plugin_reload command](../loading/#reload-with-the-plugin_reload-command)".
- **The debugger does not stop at breakpoints.** Run the game from the solution with F5 in Debug or Mixed. Check that there is a `.pdb` next to the DLL in `bin/`.
- **The plugin stopped working in the middle of a game.** It most likely crashed: `addon_list` shows the `crashed` state, and the log has the line `crashed in <what> and is stopped`. See "[Plugin crash](#plugin-crash)".
- **The game crashes inside a plugin.** C++ exceptions from plugin functions are always caught, hardware exceptions only on Windows: inside the plugin library, and on x64 also a call through a null or dangling function pointer and a failure in the CRT (`memcpy`, `strlen`, etc. with a bad argument), if the nearest stack frame above them is the plugin. The game keeps running without the plugin. Hardware exceptions on Linux/macOS and crashes of engine code under a plugin function (for example, in an API function with a bad argument) are not caught and close the game. Catch exceptions inside your own functions.

## Profiling in Tracy

The engine is built with the Tracy client (`TRACY_ENABLE`), and the Plugin API code is marked with zones. Start the game, open the Tracy Profiler (the same version as in `xray-16/Externals/tracy`) and press Connect — the zones appear on the "Game" thread (where object updates and Lua run) and the "Primary thread". The easiest way to find them is Find zone by name.

| Zone | What it measures | Zone text |
|---|---|---|
| `events/emit` | one whole event send: schema check, log, delivery to plugins and Lua | the event name, ` (engine)` if the engine sent it |
| `events/plugin_handler` | one call of a plugin handler | `<addon_id>: <event>` |
| `events/plugin_batch` | one batch delivery (`event_subscribe_ex` with a batch) | `<addon_id>: <event> xN` — N records |
| `events/dispatch_lua` | all Lua subscribers of one send | the event name |
| `events/flush_batches` | delivery of accumulated batches once per frame | — |
| `timers/update` | the timer walk once per frame | — |

What to consider normal: `events/emit` without subscribers is a few microseconds; the time inside `events/plugin_handler` is entirely yours. The `events/dispatch_lua` zones show how much Lua subscribers of engine events cost — they show what to move into a plugin next. The nested engine zones (`sh_CGameObject_shedule/scriptBinder`, etc.) show where the event came from.

Your own zones in a plugin: `profile_zone_site` / `profile_zone_begin` / `profile_zone_end` or in C++ the `gwp::Zone` class and the `GWP_ZONE` macro — the zones appear in Tracy next to the engine zones, with the addon id instead of the function name (see [Console and profile](../api/console/#zones-in-tracy)). Sums over an interval in the `-npc_cpp_profile` report — through `profile_stage`/`profile_add`.
