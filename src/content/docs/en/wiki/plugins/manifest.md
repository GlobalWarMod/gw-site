---
title: "Plugins: addon manifest"
description: "The addon manifest is the addon.ltx file in the root of the addon folder. The engine looks for addons by this file: a folder without addon.ltx is not an addon. One manifest format is used for addons with and without a plugin…"
sidebar:
  label: "Addon manifest"
  order: 7
importedUpdated: 2026-11-23
---

## Where the manifest is

The addon manifest is the `addon.ltx` file in the root of the addon folder. The engine looks for addons by this file: a folder without `addon.ltx` is not an addon. One manifest format is used for addons with and without a plugin: this page describes all its sections, and how an addon without C++ is built and connected to the game is in the section "[Addons](../../addons/)".

The format is simplified LTX:

- UTF-8 encoding, a BOM at the start of the file is allowed;
- sections `[name]`, the section name is case-insensitive;
- lines `key = value`, the key name is case-insensitive; a value can be put in quotes (they are removed only if the value both starts and ends with `"`); a line without `=` is a key without a value (this is how `[private]` masks are written);
- comments from `;` or `//` to the end of the line. The comment is cut off before the quotes are removed, so quotes do not protect `;` and `//`: `name = "a;b"` is read as `"a` — these characters must not appear in manifest values;
- if a key is repeated, the first non-empty value is used; an empty value (`key =`) counts as a missing key. A repeated section (`[addon]` a second time further down) is not an error: its lines are appended to the first section with the same name;
- section inheritance (`[a]:b`) and `#include` directives are **not supported**: the manifest is read by a separate strict parser, not by the game's general config loader. Any line that starts with `#` (not only `#include`) is a syntax error. A syntax error in a manifest does not crash the game, the addon is just marked `failed` with the line number.

The plugin is looked up relative to the manifest, so an addon folder can be moved between search roots as a whole.

## Example

```ini
; My addon with a plugin. Everything after ";" is a comment.

[addon]                    ; the addon description - required
id       = my_first_plugin ; unique name, only a-z 0-9 _
version  = 0.1.0           ; the addon version: three numbers MAJOR.MINOR.PATCH
; the addon type from the list below; the catalog does not accept an addon without it,
; the engine treats an addon without it as content (with a warning in the log)
type     = library
; requires Addons API 0.1.0 or newer within 0.1.x (optional;
; needed by addons with code: Lua or a plugin)
api_min  = 0.1.0
; the game releases the addon is made for: without this line the launcher does not install it
game     = Global-War-Dev
; this addon will not start without the gw_npc addon (optional)
depends  = gw_npc

[plugin]                   ; only addons with a plugin have it
; the file bin/<OS>/<architecture>/my_first_plugin.dll next to this manifest
name     = my_first_plugin
; requires Plugin API 0.1.0 or newer within 0.1.x, otherwise the plugin
; does not start; without this line [addon] api_min applies
api_min  = 0.1.0
; false: no plugin - the addon keeps working; true: the addon is switched off
required = false
```

## The addon section

Describes the addon itself. Required.

| Field | Required | Default | Description |
|---|---|---|---|
| `id` | yes | — | The unique addon identifier. Only `a-z`, `0-9`, `_`, up to 64 characters. It is used in the log (`[addon:<id>]`, `[plugin:<id>]`), in the cache folder name, in the `depends` of other addons and in the launcher addon list `appdata/addons.ltx`. Console variable names `<id>_...` belong to the addon, even while its plugin is not loaded. |
| `version` | not for the engine, yes for the catalog | `0.0.0` | The addon version: three numbers separated by dots, `MAJOR.MINOR.PATCH` (`1.4.0`, `2026.10.3`). Suffixes like `1.0.0-beta` are not allowed. The plugin reads the string as is through `addon_version`. A version in another form is only a log warning for now, but the version conditions in the `depends` of other addons (see below) are never met for such an addon. The catalog does not accept an addon without `version` (the validator error `manifest_no_version`). |
| `type` | not for the engine, yes for the catalog | `content` | The addon type, one value from the list below (case does not matter). The type determines which extra actions the engine and the launcher perform for the addon. An addon without `type` (or with an empty `type =`) works as `content`, with the log warning `~ [addon:<id>] manifest has no [addon] type, treated as content (set type = <one of: ...>; the catalog requires it)`; the catalog does not accept an addon without `type` (`manifest_no_type`). An unknown value (for example, a type from a newer engine version) gives a log warning, and the addon works as `content`; `addon_list` shows the type written in the manifest. |
| `depends` | no | — | Addons without which this addon does not work: ids separated by commas, each can have a version condition. See "[Dependencies: depends](#dependencies-depends)". |
| `load_after` | no | — | A soft order: go after the listed addons, if they are installed. See "[Order: load_after](#order-load_after)". |
| `patches` | no | — | The addon is a compatibility patch for these addons (ids separated by commas): it works only while all of them are active, and loads after them. See "[Compatibility patch: patches](#compatibility-patch-patches)". |
| `game_version` | no | — | The release tag of the game on which whole-file replacements of base files were made (`v1.3.0`). The merge needs it so as not to roll back base changes that came later. See "[Game version: game_version](#game-version-game_version)". |
| `game` | no, but without it the launcher does not install the addon | — | The game releases the addon is made for: release tags with `*` masks and a lower patch bound, separated by commas (`Global-War-Dev`, `0.5*-Beta, Global-War-Dev`, `Global-War-Dev >= 0.5.5-patch3`). The catalog and the launcher check it; the engine does not read the field. No field — the addon is visible in the catalog but is not installed, and the validator warns `manifest_no_game`. See "[Game releases: game](#game-releases-game)". |
| `api_min` | no | `0.0.0` | The minimum Addons API version needed by the whole addon (the manifest, the `addons.*` Lua functions), `MAJOR.MINOR.PATCH`. There is one version for Lua and plugins, currently `0.1.0`; in the log and `addon_list` it is called `Plugin API` (`* [addons] Plugin API 0.1.0, platform ...`) — it is the same number. An addon is compatible if its `api_min` has the same "major" as the engine and is not newer than the engine. "Major" is per semver: for `1.x.y` and above it is the first number, for `0.x.y` it is the pair `0.x` (before 1.0, an increase of the second number counts as breaking). An incompatible addon is `failed` (the reasons — "[Manifest errors](../troubleshooting/#manifest-errors)"). No field, an empty value (`api_min =`) or `0.0.0` means no requirement. The grammar, the limits and the warning about the short form (`1`, `1.2`) are the same as for `[plugin] api_min` (see "[The plugin section](#the-plugin-section)"); write three numbers: the catalog accepts only that form. It is checked before dependencies and only for found addons (not for switched-off and skipped ones). For an addon with a plugin without its own `[plugin] api_min`, this value also acts as the plugin version: one line in `[addon]` is enough. The catalog warns (`manifest_no_api_min`) if the addon has code (`[lua]`, `.script` / `.lua` scripts, `[plugin]`) but no `api_min`. |
| `conflicts` | no | — | Addons with which this addon is incompatible; the syntax is the same as for `depends`. It is enforced by the **launcher**: it rejects the installation (from the catalog or from a folder) with `ADDONS_ERR_CONFLICT` if an addon from the new addon's `conflicts` is already installed or if the new addon is listed in the `conflicts` of an installed one; the catalog validator checks the syntax. The engine loads both addons of the pair and switches nobody off: it shows the pair in `addon_list`, in `addons_report.json` and with a log warning. See "[Incompatible addons: conflicts](#incompatible-addons-conflicts)". |

If two addons with the same `id` are found, the first one found works, and the second is skipped with a log warning.

### Addon types

| `type` | What the addon contains | Example |
|---|---|---|
| `content` | new items, weapons, NPCs, traders | a weapon pack |
| `graphics` | textures, models, shaders | a location retexture |
| `audio` | sounds, music | a replacement of sound schemes |
| `script` | gameplay mods in Lua and/or plugins | a new mechanic, balance |
| `ui` | interface, HUD | a new HUD, a PDA mod |
| `localization` | translations | an alternative localization |
| `library` | a library for other addons, changes nothing by itself | a shared utility plugin |
| `location` | new locations | a location with transitions and simulation |
| `total_conversion` | a big conversion; reserved for the future | |

Choose the type by the main purpose of the addon. A plugin can be in an addon of any type. The engine treats only `location` specially: such an addon with `gamedata\spawns\all.spawn` is a location pack, its files, plugin and Lua part work only while the pack is active (without `all.spawn` it is a regular addon, with a warning) (see "[Location packs](../../addons/location_packs/)"). The engine only validates the other values for now.

## Dependencies: depends

`depends` is a list of addons without which your addon cannot work: a library with a plugin, shared content, the base addon of a series.

```ini
[addon]
id      = my_weapons_pack
version = 1.0.0
type    = content
; Comma-separated. Each dependency can have one or several
; version conditions separated by spaces:
;   gw_npc               - the gw_npc addon of any version is needed
;   my_lib >=1.2.0       - my_lib version 1.2.0 or newer is needed
;                          (the needed functions appeared in 1.2.0)
;   my_textures >=2 <3   - any 2.x.x is needed: in 3.0.0 the author will rename files,
;                          and the addon will not work with it
depends = gw_npc, my_lib >=1.2.0, my_textures >=2 <3
```

Syntax:

- list items are separated by commas, spaces around commas do not matter, an empty item (a trailing comma) is skipped;
- an item starts with an addon id (`a-z`, `0-9`, `_`), followed by zero or more conditions;
- a condition is an operator and a version, a space between them is allowed: `>=1.2.0` and `>= 1.2.0` are the same;
- operators: `>=`, `>`, `<=`, `<`, `=` (`==` is the same);
- in a condition the version can be shortened: `1.2` means `1.2.0`, `2` means `2.0.0`;
- all conditions of an item must be met.

A `depends` syntax error (capital letters in an id, an unknown operator, a version that is not numbers) and an addon depending on itself are manifest errors: the addon is `failed`. This way an addon written for a newer syntax does not start blindly.

What the engine checks at startup, before loading any plugin:

| Situation | Result for the addon | Reason in `addon_list` |
|---|---|---|
| the dependency is not found | `failed` | `missing dependency '<id>'` |
| the dependency is switched off in the launcher list or not in it | `failed` | `dependency '<id>' is disabled` |
| the dependency itself is `failed`: a manifest error, its own dependency, its plugin with `required = true` did not load | `failed` | `dependency '<id>' failed (<its reason>)` |
| the dependency version does not meet the condition | `failed` | `dependency '<id>' is version 1.1.0, needed: my_lib >=1.2.0` |
| a condition is set, and the dependency version is not in the `MAJOR.MINOR.PATCH` form | `failed` | `dependency '<id>' has version '<string>' (not MAJOR.MINOR.PATCH), needed: ...` |
| addons depend on each other in a cycle | `failed` for all participants and for those that depend on them | `dependency cycle among: a, b, ...` |

The check goes along the chain: if addon `a` is `failed`, then all addons that depend on it are `failed` too.

Load order: a dependency is loaded **before** the addon that depends on it — its `gwp_plugin_init` has already run when yours is called. The exception is an "on demand" plugin (of a location pack or a slot provider): it loads only when its pack or provider is active, that is, later than yours, and is unloaded when the set changes; the engine warns about it with the line `~ [addon:<id>] depends on '<dependency>', whose plugin loads only while its location pack / slot provider is active: the services and exports of that plugin come and go`. On exit from the game the order is reversed: your plugin is unloaded before the dependency. The order between addons not linked through `depends`, `patches` or `load_after` is not guaranteed. More — "[Load order](../loading/#load-order)".

What `depends` does not check:

- whether the dependency's **plugin** loaded. If the dependency has `[plugin] required = false` and its plugin did not load, it stays `active`, and your addon loads too. If you cannot work without its plugin, check it yourself at startup;
- the type of the dependency addon and the game version.

## Order: load_after

`load_after` is a list of addons **after** which your addon must go in the addon order, if they are installed. Their absence is not an error. The addon order is the order of plugin loading, file layers (the lower addon wins for the same file), DLTX / XMLOverride patches and `on_load` calls.

```ini
[addon]
id         = my_balance
version    = 1.0.0
type       = content
; Go after these addons, if they are present and working:
; in shared files and patches my_balance will win
load_after = realism_pack, weapons_overhaul
```

- ids are comma-separated; a wrong id or the addon's own id gives the warning `~ [addon:<id>] [addon] load_after '<x>': ..., ignored`;
- only addons that are loaded are taken into account (not `failed`, not `disabled`, not `skipped`);
- `depends` is stronger: on a cycle the addon goes first among the waiting ones, with the log line `~ [addon:<id>] [addon] load_after = ... does not hold: ...`;
- the player's `pair:` rule in `appdata\addons.ltx [conflicts]` is stronger than `load_after`.

Details — "[Addon order](../../addons/layout/#addon-order)".

## Incompatible addons: conflicts

`conflicts` lists addons with which your addon does not work. The syntax is the same as for `depends`: ids separated by commas, each with optional version conditions.

```ini
[addon]
id        = my_weather
version   = 1.0.0
type      = content
; Incompatible with another weather mod of any version
; and with an old library (before 2.0.0): from 2.0.0 there is no conflict
conflicts = other_weather, old_lib <2.0.0
```

Who does what:

- the **launcher** does not let you install an incompatible pair: it rejects an installation from the catalog or from a folder with `ADDONS_ERR_CONFLICT`. Both sides are checked — the `conflicts` of the new addon and the `conflicts` of the already installed ones;
- the **catalog validator** checks the syntax (`manifest_bad_conflicts`);
- the **engine** loads both addons of the pair and switches nobody off — the launcher decides, that is, the player. A pair assembled bypassing the launcher (manual installation, `-addon_dir`) is shown by the engine:
  - in the log at startup, if both addons are active: `~ [addon:<id>] [addon] conflicts: '<other id>' <version> is active too (rule '<rule>'). Both are loaded: the engine switches neither off, the launcher decides - switch one of them off there (addon_list, addons_report.json: conflicts)`;
  - in `addon_list` — a line under the addon: `conflicts with: other_weather 1.2.0 (active, rule 'other_weather' of this addon)`; the line has `~` if both are active;
  - in `appdata\logs\addons_report.json` — the `conflicts` field of the addon (see below).

A conflict is counted like in the launcher: the id matches and all version conditions are met (a version that is not three numbers meets no conditions). Addons switched off in `appdata\addons.ltx` (`disabled`) are not taken into account. A syntax error gives the warning `~ [addon:<id>] invalid [addon] conflicts, ignored: <error>`, and the addon works.

The `conflicts` field of an addon in `addons_report.json` is an array; for an addon without conflicts it is empty:

```json
"conflicts": [
  {
    "id": "other_weather",   // the other addon of the pair
    "version": "1.2.0",      // its version, as in the manifest
    "state": "active",       // its state, as in addon_list
    "active": true,          // whether it works
    "declared_by": "self",   // whose conflicts named the pair: self - this addon's, other - the other's, both - both
    "rule": "other_weather"  // the rule entry as written (this addon's, if declared_by is not other)
  }
]
```

The `conflicts` field was added to report format `1`: readers that do not know it (the launcher) skip it.

## Compatibility patch: patches

`patches` makes the addon a **compatibility patch** for the listed addons. Such a patch resolves merge conflicts: two addons replaced one `.ltx`, `.xml` or `.script` file as a whole and changed one atom in it (a function, a key, a node) in different ways. The patch brings a hand-merged version of these atoms — fragments in the `merge\gamedata\` folder (see "[Compatibility patches](../../addons/patches/#compatibility-patches-addon-patches)" and "[Merging replacements of one file](../../addons/files/#merging-replacements-of-one-file)").

```ini
[addon]
id      = test_merge_patch
version = 0.1.0
type    = content
; A compatibility patch for the pair test_merge_a + test_merge_d:
; both replace scripts\ranks.script and change the function parse_ranks differently.
; The fragment with the solution is merge\gamedata\scripts\ranks.script.
patches = test_merge_a, test_merge_d
```

- ids are comma-separated, spaces around commas do not matter.
- The patch works only while **all** addons in the list are active. Otherwise it is in the `skipped` state with the reason `patches: <id> is not active` — this is not an error (the player switched off one of the addons): it is visible in `addon_list` and `addons_report.json`.
- The patch loads after all addons in the list — a hard order, like `depends`. A cycle (through `depends` or `patches`) is `failed` with `dependency cycle among: ...`.
- A wrong id or the addon's own id gives the warning `~ [addon:<id>] [addon] patches '<x>': ..., ignored`, and the item is skipped.
- Each addon in `addons_report.json` has the `patches` field.

## Game version: game_version

`game_version` is the release tag of the game on which **whole-file replacements of base files** were made (an `.ltx`, `.xml` or `.script` file of the base game put in the addon's `gamedata\`). An addon without such replacements does not need the field.

```ini
[addon]
id           = my_squads
version      = 1.0.0
type         = content
; The replacement of gamedata\scripts\sim_squad.script was made on game v1.3.0.
; By this tag the catalog computes the addon delta, and the engine compares it
; with the game version (configs\gw_release.ltx).
game_version = v1.3.0
```

- The value is the game release tag as is (`v1.3.0`, `0.5.5-patch4`, `0.5.6-Beta`): an optional `v`, numbers separated by dots, an optional suffix after `-` — `patch<N>` (a release patch) or a pre-release (`Beta`, `rc.1`). The order: numbers (missing ones are `0`, `v1.4` = `1.4.0`); for equal numbers pre-release < release < patch: `0.5.5-Beta` < `0.5.5` < `0.5.5-patch4` < `0.5.6-Beta`. A tag outside this scheme is "older" than any textual difference. The full grammar — "[An addon on a past game version: delta](../../addons/files/#an-addon-on-a-previous-game-version-delta)".
- An empty value or no field means not set. An empty value gives the warning `~ [addon:<id>] [addon] game_version is empty, ignored (set the release tag of the game, v1.4.0, or remove the line)`.
- By this tag the catalog chooses the base from which it computes the addon delta. Without the field the CI guesses the version (the last release on the publication date, `"guessed": true` in the delta).
- The engine: if the addon has no file delta and `game_version` is older than the game version, it warns that the merge may roll back base changes (`ancestors: "current_base_guessed"` in the report). Details — "[An addon on a past game version: delta](../../addons/files/#an-addon-on-a-previous-game-version-delta)".
- Do not confuse it with the `game` field (the game releases the addon works on, see "[Game releases: game](#game-releases-game)"): `game_version` is one exact version on which the files were made.
- Each addon in `addons_report.json` has the `game_version` field.

## Game releases: game

`game` says which game releases the addon is made for. **The catalog and the launcher** read the field: an addon is installed only into installations of suitable releases. The engine does not read the field (it silently skips unknown `[addon]` keys), so an already installed addon loads as usual.

```ini
[addon]
id      = my_squads
version = 1.0.0
type    = content
; The addon is made for the 0.4-Alpha release (one whole tag):
game    = 0.4-Alpha

; All 0.5 beta releases and Global-War-Dev (a mask and a comma-separated list):
; game  = 0.5*-Beta, Global-War-Dev

; Only Global-War-Dev with the 0.5.5-patch3 patch or newer:
; game  = Global-War-Dev >= 0.5.5-patch3
```

- Format: `game = item, item, ...`, where an item is `mask` or `mask >= patch_tag`. The addon fits if **at least one** item fits.
- A **mask** is compared with the release tag of the installation as a whole. `*` is any number of any characters; there are no other special characters. Case does not matter. Allowed characters: Latin letters, digits, `.`, `-`, `_`, `(`, `)`, `+` and `*`. Spaces at the edges of an item and around `>=` do not matter.
- **`>= patch_tag`** — the installation has this patch or a later patch of the same release. If the release has no such patch, the condition is not met.
- Limits: no more than 32 items, an item is no longer than 100 characters. An invalid character, an empty item, `>=` without a patch tag, or exceeding the limits is the validator error `manifest_bad_game`, and the version is not published.
- An empty value (`game =`) is the same as no field.

**Where to get the tags.** These are the game release tags: you can see them in the launcher (the game release selection) and in the game release index. Current ones: `0.3-Alpha`, `0.4-Alpha`, `0.5-Beta` (this is 0.5.1 Beta), `0.5.2-Beta`, `Global-War-Dev`. Patches of `Global-War-Dev`: `0.5.5-patch1` … `0.5.5-patch5`.

**If there is no field.** The addon is visible in the launcher's catalog but is not installed: the install and update buttons are disabled, and the warning "the game release is not specified" is shown. An already installed addon without `game` is not switched off and works; the launcher only marks it with a warning. The catalog validator warns: `manifest_no_game` (no field) and `manifest_empty_game` (`game =` without a value). Addons already published without the field need a new version with `game`.

- In the catalog index the condition is stored in the `games` field of the version (a string, items separated by `, `). The launcher labels and what an author should do — "[Game releases: game](../../addons/publishing/#game-releases-game)".
- `game` does not replace `api_min`: that is a separate technical check of the Addons API version.
- `game` is not `game_version`: `game_version` is one exact version on which the whole-file replacements of base files were made (for the merge), while `game` is the set of releases where the addon works. Both fields can be set together.

## The plugin section

Declares the addon's plugin. Optional: an addon without a plugin is valid too.

| Field | Required | Default | Description |
|---|---|---|---|
| `name` | yes, if the section exists | — | The library name without the extension: only `a-z`, `0-9`, `_`, up to 64 characters. The engine looks for the file `<addon folder>/bin/<OS>/<architecture>/<name>.<extension>`, for example `bin/windows/x64/my_first_plugin.dll`. It must match the target name in `gw_add_plugin`. |
| `api_min` | no | `0.0.0` | The minimum Plugin API version needed by the plugin, `MAJOR.MINOR.PATCH`. The rule is the same as for `[addon] api_min`: the same "major" as the engine (for `1.x.y` and above the first number, for `0.x.y` the pair `0.x`), and not newer than the engine. Otherwise the plugin does not load (`unavailable`), and then `required` applies (the reasons — "[The plugin did not load](../troubleshooting/#the-plugin-did-not-load)"). No field, an empty value or `0.0.0` means `[addon] api_min` applies: there is one version for the whole addon, and the engine checks it as if it were written in `[plugin]`. If it is missing too, there is no requirement. The check runs on every plugin load: at startup, on demand, on `plugin_reload` and on a restart after a crash. With the same value (its own or inherited) the engine determines the version of a library that does not export `gwp_plugin_api_built` (built without `GWP_PLUGIN_INIT` or with an old header) before the first call of plugin code; without the constant and without `api_min` in both sections such a plugin does not start: `the Plugin API the plugin is built for is unknown: the library exports no gwp_plugin_api_built and addon.ltx has no api_min ([plugin] or [addon]), so it is not run (...)` (see "[How a plugin is loaded](../loading/#how-a-plugin-is-loaded)"). `gw_add_plugin` takes `api_min` by the same rule and checks it when CMake is configured (see "[The gw_add_plugin function](../build/#the-gw_add_plugin-function)"). The grammar: from one to three numbers separated by dots, each with 1 to 9 ASCII digits, spaces at the edges are trimmed; `MAJOR` and `MINOR` up to 1023, `PATCH` up to 4095. Everything else is a manifest error: `1.2x`, `1..2`, `+0.1.0`, `0x2`, `1 2`, `1.2.3.4`, a number out of range. The short form `1` and `1.2` is read as `1.0.0` and `1.2.0` with the warning `~ [addon:<id>] [plugin] api_min '...' is not MAJOR.MINOR.PATCH, read as ...`. Write three numbers: the catalog accepts only `MAJOR.MINOR.PATCH`. |
| `required` | no | `false` | What to do if the plugin did not load. `false` — the addon keeps working without the plugin (its configs, textures and scripts are available). `true` — the whole addon is marked `failed`. "Yes" is `true`, `on`, `yes`, `1` (case does not matter), "no" is `false`, `off`, `no`, `0`. Any other value (a typo like `ture`) is taken as `false` with the warning `~ [addon:<id>] [plugin] required = '<value>' is not a boolean (true or false), taken as false`. |

The engine reads no other keys in `[plugin]`: an unfamiliar key (a typo like `requried`) gives the warning `~ [addon:<id>] [plugin] '<key>' is not a key the engine reads (name, api_min, required), ignored`.

Platform folders:

| OS | Folder | Extension |
|---|---|---|
| Windows | `windows` | `.dll` |
| Linux | `linux` | `.so` |
| macOS | `macos` | `.dylib` |

| Architecture | Folder |
|---|---|
| 64-bit x86 | `x64` |
| 32-bit x86 | `x86` |
| ARM64 | `arm64` |

One addon can hold builds for several platforms at once. If there is no build for the current platform, the log gets `no build for windows/x64` and the `required` rule applies.

## The lua section

Declares the addon's Lua part — a script that the engine starts itself. Optional. Without it the addon's scripts are still in the game (the addon's `gamedata\scripts\` folder is overlaid on the game scripts), but there is nobody to call them, except the `on_game_start` scanner when a game session starts. And the main menu, the settings window and the PDA are built earlier — buttons, options and tabs must be registered in them from `on_load`.

| Field | Required | Default | Description |
|---|---|---|---|
| `entry` | yes, if the section exists | — | The Lua module name: the file `<addon folder>/gamedata/scripts/<entry>.script`. Only `A-Z`, `a-z`, `0-9`, `_`, not starting with a digit, up to 64 characters. The name must start with `<addon id>_` (or equal the id): a module with a foreign name replaces a script of the game or of another addon, and the engine warns about it in the log. |

```ini
[addon]
id      = my_tabs
version = 1.0.0
type    = ui

[lua]
entry   = my_tabs_main   ; gamedata\scripts\my_tabs_main.script of this addon
```

```lua
-- gamedata\scripts\my_tabs_main.script
-- The engine calls on_load once in each Lua state: at game start
-- (after the addon content is mounted), after the addon set changes
-- in the main menu (location pack, slot provider) and at the start or load
-- of a game session. This happens before the scripts build the main menu,
-- the settings window and the PDA.
function on_load(ctx)
  -- ctx.id, ctx.version - from the manifest [addon]; ctx.type - the addon type;
  -- ctx.path - the addon folder (UTF-8, with "\" at the end);
  -- ctx.entry - the name of this module
  utils.debug("[addon:%s] %s loaded", ctx.id, ctx.version)

  -- A button in the main menu.
  -- The caption is a string id from the addon's gamedata\configs\text\<language>\.
  -- The owner (opts.owner) is not needed: inside on_load it becomes this addon.
  addons.register_menu_button{
    id = "my_tabs_hello",
    caption = "st_my_tabs_hello",
    order = 100,
    -- in which main menu: "start" - before the game starts, "game" - on Esc in the game,
    -- "both" (or the field is omitted) - in both; details - addons\lua_api.md, "Main menu buttons"
    menu = "both",
    on_click = function(menu) utils.debug("[my_tabs] menu button") end
  }
end
```

When the engine calls `on_load`:

- the addon's plugin (`[plugin]`) is already loaded by then: the Lua part always sees its native part;
- `on_load` is for registrations only: at game session start it runs before the simulation is created (`alife()` returns `nil`, and there is no actor or level yet). Do your work with the game in the module's `on_game_start` or in callbacks (`RegisterScriptCallback`);
- addons are called in the addon list order (`addon_list`), each once per Lua state;
- an addon that does not work (`failed`, `disabled`) is not called;
- a location pack (`type = location` with `all.spawn`) — only while it is active;
- a slot provider addon (`[slot.<slot>]`) — only while at least one of its providers is active. The slot entry point `<slot entry>.on_slot_active(slot, provider)` is called after `on_load`;
- if the addon was switched off or switched to another pack/provider, its `on_load` is not called in the new Lua state. Registrations of the old state disappear with it, you do not need to remove them.

Errors do not crash the game and do not disturb other addons. If there is no module, no `on_load` function, or a Lua error inside it, a line with the `[addon:<id>]` tag is written to the log (with a stack for a Lua error), the addon's Lua part is considered not loaded in this Lua state (`addons.lua_entries()`: `state = "failed"`), and its `on_slot_active` is not called. The next Lua state tries the addon again. The declared `entry` of each addon (including an inactive one) is shown by the `lua=` column in the `addon_list` console command; which Lua parts are loaded in the current Lua state is shown by `addons.lua_entries()`; the total in the log is `* [addons] Lua entries: N of M loaded`.

When a Lua state ends (a new game starts, a save is loaded, content changes in the menu, exit from the game) and before `addon_reload`, the engine calls the optional `on_unload(ctx)` of the addons whose `on_load` ran in it, in reverse order. Details — "[The addon Lua part](../../addons/lua/)".

Details about the Lua part (addon scripts, `on_register_classes`, `require`, events) and the `addons.*` functions — "[The addon Lua part](../../addons/lua/)" and "[addons.* reference](../../addons/lua_api/)".

## The private section

Masks of addon files that do not enter the game's shared file system: they are visible only to the models of the addon itself through the alias `@<id>`. Optional.

```ini
[private]
; one mask per line - a key without a value; a path from the addon's gamedata\;
; "*" - any characters, "?" - one
textures\item\item_food.dds
textures\my_addon\*
```

A value after `=` is discarded with a warning. The masks apply to all layers of the addon (shared content, provider sets, the pack). Details — "[Private files](../../addons/files/#private-files-private)".

## Slots: slot and slots_declare

`[slot.<slot>]` makes the addon a slot provider: its file set is overlaid only while the provider is selected. There can be several sections.

| Field of `[slot.<slot>]` | Default | Description |
|---|---|---|
| `name` | the addon id | the string id of the provider name |
| `description` | — | the string id of the description |
| `preview` | — | the preview texture without `.dds`: shown in settings, in the slot row, and in the details window; put it in the addon's shared `gamedata\`; if the file is missing, there is noise |
| `files` | `slots\<slot>\` | the set folder inside the addon (with `gamedata\` in it): no drive, leading `\` or `..` |
| `entry` | — | a Lua module with the function `on_slot_active(slot, provider)` |
| `panel` | — | the Lua module of the provider panel in the details window ("Details" in the slot row in settings, the "Appearance" section; the function `appearance_panel(slot, provider)`); it lies in the addon's shared `gamedata\scripts\`, not in the set. See "[Provider panel](../../addons/slots/#provider-panel)" |

`[slots_declare]` declares the addon's own slots: `<addon id>.<name> = <string id>[, save_bound][, restart][, live]`. The `live` flag makes the slot live: providers whose set consists only of the files `configs\ui\`, `textures\ui\`, `textures\map\`, without `entry` and without a plugin in the addon, change without a Lua restart, both in the menu and in the game. `save_bound` is incompatible with `live` and `restart`, and `restart` with `live` too (`live` is dropped). More — "[Live slot change](../../addons/slots/#live-slot-switching-and-choosing-during-the-game)".

```ini
; The addon is a provider of the slot ui.main_menu (its own main menu look).
; Its file set is overlaid only while the player has selected this provider.
[slot.ui.main_menu]
name    = st_my_menu_name   ; the string id with the provider name in the selection window
entry   = my_menu_slot      ; the Lua module, its on_slot_active(slot, provider)
                            ; is called when the provider becomes active
; files is not set: the set is in slots\ui.main_menu\gamedata\ of this addon

; The addon's own slot: <addon id>.<name> = <name string id>[, flags]
[slots_declare]
my_menu.theme = st_my_menu_theme_slot
; with the live flag the slot changes at once, without a Lua restart (only for
; providers with a set of interface files, without entry and a plugin)
my_menu.skin = st_my_menu_skin_slot, live
```

Details, with the catalog of base slots and the selection rules — "[Slots](../../addons/slots/)".

## The location section

The location pack passport; it is read for addons with `type = location`.

| Field | Default | Description |
|---|---|---|
| `save_compat` | `1` (with a warning) | an integer greater than 0; saves of the pack with another value are not loaded |
| `name` | `st_level_pack_<id>` | the string id of the pack name |
| `description` | — | the string id of the description |
| `preview` | — | the preview texture without `.dds` |

```ini
; A location pack: type = location and the file gamedata\spawns\all.spawn in the addon
[addon]
id      = my_zone_pack          ; the pack id = the addon id
version = 1.0.0
type    = location

[location]
save_compat = 1                 ; an integer > 0; raise it when old saves
                                ; of the pack stop fitting
name        = st_my_zone_pack   ; the string id of the pack name in the menu
description = st_my_zone_descr ; the string id of the description (optional)
preview     = ui\my_zone_prev   ; the preview texture without .dds (optional)
```

Without `gamedata\spawns\all.spawn` the addon is not considered a pack: its `gamedata\` is mounted as shared content of a regular addon. Details — "[Location packs](../../addons/location_packs/)".

## Reserved fields

The following fields are described in the project, but the engine does not act on them yet. Do not use these names for your own purposes: when support appears, the value will be read in the meaning described here. Some of them already work in the launcher and the catalog — see the last column.

| Section | Field | Purpose | What the engine does now | Launcher and catalog |
|---|---|---|---|---|
| `[capabilities]` | `fs_write`, `ffi`, `os_exec` | a declaration of dangerous capabilities of Lua code, for a check on publication | does not read | **required for the catalog** if the addon scripts use such a capability: without a declaration, the publication error `caps_undeclared` |

The `trust` level is not written in the manifest: it is assigned by the launcher in `appdata/addons.ltx`, and an addon cannot raise its own trust. The `gw_` prefix in `id` gives nothing either: the launcher considers an addon official (`first_party`) only if it is installed with the game release (a `.gw_addon.json` marker with `source = "game"` in the folder) and named in `first_party_addons` of the release manifest. See "[The addon list from the launcher](../loading/#the-addon-list-from-the-launcher)".

## Common errors

A manifest error is written to the log as the line `! [addon:<folder name>] <reason>: <path to addon.ltx>` (for an addon from the launcher list `appdata/addons.ltx` the tag has the id from the list), and the addon gets `failed`.

| Message in the log | Reason |
|---|---|
| `cannot read manifest` | the `addon.ltx` file does not open: no permissions or it is not a regular file |
| `manifest syntax error: ... (line N)` | the error text after the colon: `section header without ']'` — an unclosed `[`; `unexpected text after section header (inheritance is not supported)` — text after `]` (including `[a]:b` inheritance); `empty section name` — `[]`; `directives such as #include are not supported` — a line starting with `#` (`#include` and any other); `value outside of any section` — a line before the first section; `empty key` — a line like `= value` |
| `manifest has no [addon] id` | there is no `[addon]` section or no `id` field, or the value is empty |
| `invalid [addon] id '...'` | the `id` has capital letters, a hyphen, a space or Cyrillic |
| `invalid [addon] depends: '...': ...` | a `depends` syntax error; the text after the colon says what is wrong |
| `[addon] depends names the addon itself` | the addon is listed in its own `depends` |
| `missing dependency '...'`, `dependency '...' is disabled`, `dependency '...' failed (...)`, `dependency '...' is version ...` | a dependency is not met, see "[Dependencies: depends](#dependencies-depends)" |
| `[plugin] section has no name` | the `[plugin]` section exists, but the `name` field is missing or empty |
| `invalid [plugin] name '...'` | the library name has invalid characters; a path like `..\..\x` does not pass |
| `! ... [lua] entry '...' is not a Lua module name ...` | the `entry` has invalid characters or is empty; the addon works without the Lua part |
| `~ ... [lua] entry '...' does not start with '<id>_' ...` | a warning: a module name without the addon prefix may collide with a script of the game or of another addon |
| `~ ... [addon] load_after '...': ..., ignored` | a warning: `load_after` has not an addon id or the addon's own id |
| `~ ... [addon] patches '...': ..., ignored` | a warning: `patches` has not an addon id (`not an addon id`) or the addon's own id (`the addon itself`) |
| `* ... skipped: patches: <id> is not active (...)` | not an error: the compatibility patch waits for all addons from `patches`, and `<id>` is not installed or is switched off |
| `~ ... [private] '... = ...': a mask is a line of its own, the value is ignored` | a warning: a `[private]` mask has a value |
| `WARNING! [addon:<id>] [lua] entry ...: no module ...` / `has no function on_load(ctx)` | the file `gamedata\scripts\<entry>.script` is not in the addon, it has a syntax error (it is higher in the log) or there is no `on_load` function |
| `! [addon:<id>] [lua] <entry>.on_load failed (the stack is above): what it registered is removed` | a Lua error inside `on_load`; the stack is higher in the log |

Messages about `api_min`, `type`, `version`, `required`, unfamiliar `[plugin]` keys, plugin load refusals and build errors are on the page "[Diagnostics and errors](../troubleshooting/#manifest-errors)".
