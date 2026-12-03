---
title: "How to: an addon with a plugin"
description: "Short answers for an author who needs more than Lua: a plugin is a C/C++ library (.dll / .so / .dylib) inside a regular addon. Everything about the Plugin API is in the \"Plugins\" section."
sidebar:
  label: "Addon with a plugin"
  order: 91
importedUpdated: 2026-11-09
---

Short answers for an author who needs more than Lua: a plugin is a C/C++ library (`.dll` / `.so` / `.dylib`) inside a regular addon. Everything about the Plugin API is in the "[Plugins](../../../plugins/)" section.

## When do I need a plugin, and when is Lua enough?

You need a plugin when Lua is not enough in speed (hot code on every frame or every NPC: NPC logic, simulation) or in access to the engine. Story, dialogs, interface, content and config edits are easier and simpler with Lua and DLTX. They can be published in the catalog, and plugins are not accepted there yet.

| Task | What to use |
|---|---|
| new items, config edits, XML, strings | files and patches, no code |
| mechanics, quests, menu buttons, options, reacting to events | Lua (`[lua] entry`, `addons.*`) |
| heavy calculation on every frame, your own NPC logic, native evaluators | a plugin (+ Lua for the interface) |

- A plugin runs with the full rights of the game process: the player has to trust it (see the note on consent below).

More: [Why plugins exist](../../../plugins/#why-plugins-are-needed)

## How do I make a minimal plugin?

Copy the sample `GlobalWar\addons\examples\gw_sample_hello` or repeat it: a folder of your own for addons, with copies of `CMakeLists.txt` and `cmake\` from `GlobalWar\addons\` in its root (the superbuild), and the addon folder inside.

```
D:\work\my_addons\                 the folder WITH ADDONS: it is passed
                                   to -addon_dir and to the build script
  CMakeLists.txt  cmake\           copies from GlobalWar\addons\
                                   (the gw_add_plugin function)
  my_scan\
    addon.ltx
    CMakeLists.txt
    src\my_scan.cpp
    bin\windows\x64\my_scan.dll    appears after the build; do not put it in git
```

```ini
; my_scan\addon.ltx
[addon]
id       = my_scan
version  = 0.1.0
type     = script      ; a gameplay mod; for a utility plugin - library
; the addon has code; [plugin] without its own api_min takes this value
api_min  = 0.1.0

[plugin]
name     = my_scan     ; bin\<OS>\<architecture>\my_scan.dll next to addon.ltx
; false: if it does not load, the addon works without it; true - the addon is failed
required = false
```

```cmake
# my_scan\CMakeLists.txt: gw_add_plugin builds the DLL, reads api_min
# from addon.ltx and puts the result in bin\<OS>\<architecture>\.
# The target name = [plugin] name, otherwise CMake stops with an error.
gw_add_plugin(my_scan SOURCES src/my_scan.cpp)
```

```cpp
// my_scan\src\my_scan.cpp
#include <gwp/gwp.hpp> // the whole Plugin API + the gwp::Plugin base class

class MyScan : public gwp::Plugin
{
    // When the plugin loads: before the main menu, there is no game yet -
    // only subscriptions and preparation
    GwpResult on_init() override
    {
        // in the log: * [plugin:my_scan] ...
        log().info("loaded, version {}", api()->addon_version(self()));
        // any other code - the engine unloads the DLL
        return GWP_OK;
    }
};

// The gwp_plugin_init entry point; GW_PLUGIN_API_MIN is substituted by gw_add_plugin
// from the manifest's api_min
GWP_DEFINE_PLUGIN(MyScan, GW_PLUGIN_API_MIN)
```

```bat
rem Build (from the GW folder, where xray-16 and GlobalWar are next to each other) and run
xray-16\src\gw_plugins\build_plugins.cmd Mixed x64 build D:\work\my_addons
xrEngine.exe -addon_dir "D:\work\my_addons"
```

- The log line `~ ... plugin 'my_scan' is loaded unchecked` is normal for `-addon_dir`, not an error.
- You need Visual Studio 2022 with C++ and CMake tools, and the `xray-16` (branch `globalwar`) and `GlobalWar` repositories next to each other.

More: [Quick start](../../../plugins/quick_start/), [Build](../../../plugins/build/)

## What do I write in api_min?

The version of the Plugin API whose functions the plugin needs, as three numbers - currently `0.1.0`. Write it once in `[addon]`: a `[plugin]` without its own `api_min` takes it, and so does the build. You need your own `[plugin] api_min` only if the plugin needs a newer version than the rest of the addon.

- A plugin loads if `api_min` has the same "major" as the engine (before 1.0 the major is the `0.x` pair) and `api_min` is not newer than the engine: `0.1.0` works on engine `0.1.x`, but not on `0.2.x`.
- The engine checks an incompatible `[addon] api_min` first: the whole addon is `failed` (`needs Addons API ...` or `built for Addons API ...`). Only the `[plugin] api_min` of its own is incompatible - `plugin requires Plugin API ...` (a newer game is needed) or `plugin built for Plugin API ...` (an addon version for this engine is needed); then `required` decides. Addons API and Plugin API are the same version.

More: [The plugin section](../../../plugins/manifest/#the-plugin-section), [Versions and compatibility](../../../plugins/api/versioning/)

## How do I call a Lua function from a plugin?

`script_call(self, "module.function", argc, argv, &result)`. The arguments are an array of `GwpValue`, and the result is the first returned value. A Lua error does not crash the plugin: a return code arrives, and the text is in the log.

```cpp
// Ask Lua whether an emission is in progress: xr_conditions.surge_started() with no arguments
GwpValue result{};
if (api()->script_call(self(), "xr_conditions.surge_started",
                       0, nullptr, &result) == GWP_OK)
{
    // "True" in the Lua sense: everything except nil and false
    const bool surge = result.type != GWP_T_NIL
                    && !(result.type == GWP_T_BOOL && !result.u.b);
    log().debug("surge: {}", surge); // debug is visible only with the -addon_debug key
}
```

- Only from the main thread. A call costs about a microsecond plus the Lua time - do not call it every frame for every NPC.
- A result string or array lives until this plugin's next `script_call`: copy it at once.

More: [Calling Lua](../../../plugins/api/script/#script_call)

## How do I call a plugin function from Lua?

The plugin registers a function with `script_export(self, "name", fn, user)`, and Lua calls it with `plugins.call("<addon id>.<name>", ...)`. Whether the function exists right now is answered by `plugins.has(...)`: the plugin may be unbuilt, disabled or crashed.

```cpp
// In the MyScan class: count deaths of online NPCs and give the counter to Lua
static GwpResult GWP_CALL kills(void* user, uint32_t, const GwpValue*,
                                GwpValue* result)
{
    *result = gwp::Value::number(static_cast<MyScan*>(user)->m_kills);
    // only with GWP_OK does Lua receive *result
    return GWP_OK;
}

GwpResult on_init() override // instead of on_init from the example above
{
    subscribe("npc_on_death_callback",
              [this](const gwp::EventView&) { ++m_kills; });
    // in Lua: "my_scan.kills"
    api()->script_export(self(), "kills", &kills, this);
    return GWP_OK;
}

double m_kills = 0; // since the plugin was loaded
```

```lua
-- Lua: the result, or nil and an error text ("not_found", "crashed" ...)
local n, err = plugins.call("my_scan.kills")
```

- An export lives until the plugin is unloaded, through all Lua restarts. You may export right in `on_init`.
- No more than 16 arguments from Lua.

More: [Plugin functions for Lua](../../../plugins/api/script/#plugin-functions-for-lua)

## How do I make an interface for a plugin?

Write the interface in Lua in the same addon: `[lua] entry` next to `[plugin]`. By the time `on_load` is called, the addon's plugin is already loaded. Lua registers a bind, a button or an option through `addons.*` and calls the plugin through `plugins.call`, and without the plugin a fallback path works.

```ini
; my_scan\addon.ltx - add to the example above
[lua]
entry = my_scan_main               ; gamedata\scripts\my_scan_main.script
```

```lua
-- my_scan\gamedata\scripts\my_scan_main.script
function on_load(ctx)
  -- A bind in "Options" -> "Controls", the "Addons" group;
  -- label is the caption string id. Binds work in the game
  addons.register_keybind("my_scan_show", "kCUSTOM12", function(state)
    if state ~= 1 or not plugins.has("my_scan.kills") then
      -- not a press, or no plugin (required = false): do nothing
      return
    end
    local n = plugins.call("my_scan.kills") or 0
    -- The text is a translation string with %s, not a literal in the script
    news_manager.send_tip(db.actor,
      strformat(game.translate_string("st_my_scan_kills"), n))
  end, { label = "st_my_scan_kb_show" })
end
```

```xml
<?xml version="1.0" encoding="utf-8"?>
<!-- my_scan\gamedata\configs\text\rus\st_my_scan.xml (and text\eng\) -->
<string_table>
	<string id="st_my_scan_kills">
		<text>Погибло НПС: %s</text>
	</string>
	<string id="st_my_scan_kb_show">
		<text>Показать счётчик смертей</text>
	</string>
</string_table>
```

- Put plugin configs in `gamedata\configs\plugins\<plugin name>\`. The plugin opens them with the path `"plugins\\<plugin name>\\<file>.ltx"`.
- The plugin's own console variables (`my_scan_*`) are changed by the player in the console, and the values are saved in `appdata\plugins.ltx`.

More: [The lua section](../../../plugins/manifest/#the-lua-section), [Reference of addons.*](../../lua_api/), [Where plugin configs live](../../../plugins/api/ini/#where-plugin-configs-live), [Console and profile](../../../plugins/api/console/)

## How do I distribute a plugin to players?

For now only as a zip, not through the catalog: the catalog validator rejects a package with a `bin/` folder (`package_bin`), and the engine does not load plugins of catalog addons (`trust = index`). Build the libraries for the platforms you need and pack the addon so that `addon.ltx` is in the root of the archive.

```
my_scan_0.1.0.zip
  addon.ltx
  bin\windows\x64\my_scan.dll  one folder per platform: the engine takes only its own
  bin\linux\x64\my_scan.so     (a build for all platforms -
                               GlobalWar\addons\ci\build-all.ps1)
  gamedata\...                 scripts, strings, configs;
                               sources and CMakeLists.txt are not needed
```

The player installs the archive in the launcher ("Addons" -> "Installed" -> "Install from zip") and answers "Allow plugin" / "Without plugin". The launcher records the consent - the SHA-256 of exactly this library - in `appdata\addons.ltx` (`plugin_consent`).

- **A new build means new consent:** a different hash does not match the recorded one, and the launcher asks the player again. Distribute only finished builds.
- Without consent the plugin does not load (`the player did not agree to load the plugin of a local addon`); an addon with `required = false` works without it.

More: [How to distribute a plugin now](../../../plugins/quick_start/#how-to-distribute-a-plugin-now), [Library check](../../../plugins/loading/#library-check-plugin_sha256-and-plugin_consent)

## Why did my plugin stop loading after a rebuild?

The addon is listed in `appdata\addons.ltx` (installed by the launcher): it has `trust = local`, and the consent is bound to the hash of the old library - the reason is `the plugin library changed after the player agreed` or `plugin hash mismatch`. For development, keep the addon in a folder of your own and connect it with the `-addon_dir` key: such plugins load without a hash check.

- A broken `appdata\addons.ltx` (unreadable) turns off **all** plugins, even from `-addon_dir`: fix or delete the file.

More: [How the engine loads your plugin](../../../plugins/quick_start/#how-the-engine-loads-your-plugin)

## How do I debug a plugin?

Run the game from Visual Studio (F5, the Debug or Mixed configuration) with `-addon_dir` in the arguments and set breakpoints in the plugin code: the engine loads a copy of the DLL from `appdata\cache\plugins\`, and symbols are found by the PDB path baked in. A rebuilt plugin is picked up without restarting the game by the command `plugin_reload <id>`.

```
-addon_dir "D:\work\my_addons" -addon_debug
                       launch arguments: -addon_debug turns on
                       log().debug and host debugging
addon_list             console: the addon and plugin state, the reason for a refusal
plugin_reload my_scan  console: unload and load the rebuilt DLL
script_call_list       console: plugin -> Lua and Lua -> plugin calls
```

- The log: `GlobalWar\appdata\logs\openxray_<user>.log`, read from the last line `========== Game started:`. Look for `[addon:<id>]`, `[plugin:<id>]`, `[crash]`.
- A crash of a plugin function does not close the game: the whole plugin stops (Lua gets `nil, "crashed"`) and is loaded again on the next game start, no more than 2 times per run.

More: [Debugging and rebuilding](../../../plugins/quick_start/#debugging-and-rebuilding), [Diagnostics and errors](../../../plugins/troubleshooting/)