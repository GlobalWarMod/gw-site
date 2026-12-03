---
title: "Plugins: quick start"
description: "This page describes the build on Windows. On Linux and macOS a plugin is built with zig, including from a Windows machine: see \"Build for Linux and macOS\"."
sidebar:
  label: "Quick start"
  order: 36
importedUpdated: 2026-11-15
---

## What you need

- A set-up environment for building the engine: Visual Studio 2022 with the components "Desktop development with C++" and "C++ CMake tools for Windows". CMake and Ninja come from this Visual Studio, so you do not need to install them separately.
- The `xray-16` (branch `globalwar`) and `GlobalWar` repositories cloned next to each other, as described in the section "[Development](../../develop/)". The `GlobalWar/addons` folder is a git submodule (repository `git@gitlab.com:great-war/addons.git`, branch `master`): after cloning or `pull`, run `git submodule update --init addons` in `GlobalWar`, otherwise the folder will be empty. You need the shared build files from it (`CMakeLists.txt`, `cmake\`), and from `xray-16` the Plugin API headers (`xray-16\src\xrAddonHost\include\gwp\`) and the build script.
- Knowledge of C++. Inside a plugin you can use C++20 and the standard library.

This page describes the build on Windows. On Linux and macOS a plugin is built with zig, including from a Windows machine: see "[Build for Linux and macOS](../build/#build-for-linux-and-macos)".

A ready-made example is in `GlobalWar/addons/examples/gw_sample_hello/`: you can copy and rename it instead of steps 1–4. Next to it there are samples by topic (the list is on the page "[Plugins](../)"). An addon without C++ (Lua, configs) — see the sample [`gwd_quests`](https://github.com/Global-War-Addons/gwd_quests) and the page "[Recipes](../../addons/recipes/)".

## How the engine loads your plugin

In short: **during development keep the addon in your own folder and run the game with the `-addon_dir` key**. You do not need to configure anything else.

Here is why. The engine looks for addons in the search roots (details — "[Where the engine looks for addons](../loading/#where-the-engine-looks-for-addons)"):

| Where the addon is | What the engine does with the plugin |
|---|---|
| in a folder from `-addon_dir` | always loads it: the launcher list `appdata\addons.ltx` does not apply to such folders, and the player's consent is not needed. The log has the warning `loaded unchecked` — this is normal for development |
| in `GlobalWar\addons\`, there is no `appdata\addons.ltx` file | loads it the same way, without a check. This happens in a developer's game folder: the launcher does not create the list there |
| in `GlobalWar\addons\`, the `appdata\addons.ltx` file exists (the game was installed by the launcher) | does not load it: the addon is not in the list — `disabled`, reason `not listed in appdata/addons.ltx`. If you add it to the list, it gets `trust = local`, and the plugin needs the player's consent (`plugin_consent`) — and the consent is bound to the SHA-256 of the library and **stops working after every rebuild** |

So do not add your addon to `appdata\addons.ltx` by hand: after the very first rebuild the plugin stops loading with the reason `the plugin library changed after the player agreed`, and `plugin_reload` refuses too. The list and the consent are the player's path, not the developer's (see "[How to distribute a plugin now](#how-to-distribute-a-plugin-now)").

## Step 1. Create the addon folder

Create your own addons folder outside the game, for example `D:\work\my_addons\`, and copy the shared build files from `GlobalWar\addons\` into its root: `CMakeLists.txt` and the `cmake\` folder. This is a super-build: it finds all addons with a plugin in the folder by itself, and you do not need to register anything.

```
D:\work\my_addons\            the folder WITH ADDONS: you will pass it
                              to -addon_dir and to the build script
  CMakeLists.txt              a copy of GlobalWar\addons\CMakeLists.txt
                              (super-build)
  cmake\                      a copy of GlobalWar\addons\cmake\
                              (the gw_add_plugin function)
  my_first_plugin\            the addon folder: the engine looks for addon.ltx
                              exactly one level below -addon_dir
    addon.ltx
    CMakeLists.txt
    src\
      my_first_plugin.cpp
```

- The addon folder name does not have to match the addon id, but it is easier to navigate that way.
- `-addon_dir` points to the folder **with addons** (`D:\work\my_addons`), not to the folder of the addon itself. If you point it to `D:\work\my_addons\my_first_plugin`, the addon will not be found, and the log will have the hint `... point -addon_dir at its parent folder, "D:\work\my_addons"`.

You can also put the addon directly in `GlobalWar\addons\` — then F5 in the engine solution builds it together with the other plugins. But it loads only if this copy of the game has no `appdata\addons.ltx` (see the table above). If the list exists, keep the addon in your own folder.

## Step 2. Write the manifest

`my_first_plugin\addon.ltx`:

```ini
; The addon manifest. This file is how the engine learns that the folder contains an addon.

[addon]                    ; the description of the addon itself (a required section)
; the unique addon name; it is shown in the log: [addon:my_first_plugin]
id       = my_first_plugin
; the addon version, the plugin can read it through api->addon_version
version  = 0.1.0
; the addon type; without it the engine treats the addon as content (with a warning
; in the log), but the catalog and the launcher require it, so always write it
type     = library
; requires an engine with Plugin API 0.1.0 or higher. It is written once here:
; [plugin] without its own api_min takes this value, and so does the build (gw_add_plugin)
api_min  = 0.1.0

; the addon has a plugin; without this section the engine will not look for the DLL
[plugin]
; the library name: the engine takes bin/windows/x64/my_first_plugin.dll
name     = my_first_plugin
; if the plugin fails to load, the addon keeps working without it
required = false
```

- `id` is the unique addon identifier: lowercase Latin letters, digits and `_`, up to 64 characters.
- `type` is the addon type from a fixed list. `library` fits a utility plugin, `script` fits a gameplay mod.
- `api_min` is the minimum Plugin API version. The engine compares it with its own before calling any plugin code; `gw_add_plugin` checks it when CMake is configured (a different MAJOR than the headers have is an error) and passes it to the code as `GW_PLUGIN_API_MIN`. Your own `api_min` line in `[plugin]` is needed only if the plugin requires a newer version than the rest of the addon.
- `[plugin] name` is the plugin library name without the extension.
- The other fields are described on the page "[Addon manifest](../manifest/)".

## Step 3. Connect the build

`my_first_plugin\CMakeLists.txt`:

```cmake
# gw_add_plugin is declared in cmake/GwPlugin.cmake (the folder you
# copied) and does all the setup by itself:
# builds the DLL, connects gwp_api.h, reads api_min from addon.ltx,
# puts the result in bin/<OS>/<architecture>/ next to addon.ltx.
# the target name = the DLL name, it must match [plugin] name
gw_add_plugin(my_first_plugin
    # all .cpp files of the plugin, separated by a space or on a new line
    SOURCES src/my_first_plugin.cpp)
```

The target name must match `[plugin] name` from the manifest, otherwise CMake stops with an error. The super-build finds the new folder by itself at the next build.

## Step 4. Write the plugin code

`my_first_plugin\src\my_first_plugin.cpp`:

```cpp
// The only header a plugin needs: the whole Plugin API (gwp_api.h)
// plus the C++ helpers: the base class gwp::Plugin, gwp::Logger
// for the formatted log, gwp::EventView for event arguments.
#include <gwp/gwp.hpp>

// A plugin is a class derived from gwp::Plugin. The base class does all
// the communication with the engine by the C interface protocol: the entry point,
// version checks, the plugin description, unloading. We only have to override
// the handlers we need. The handlers can be private:
// the base class calls them through virtual functions.
class MyFirstPlugin : public gwp::Plugin
{
    // Called when the plugin is loaded: at game start, before the main menu,
    // before any Lua scripts run (and again after plugin_reload or
    // a restart after a crash).
    // The level and game objects do not exist yet: only preparation
    // is done here - event subscriptions, reading your own files.
    GwpResult on_init() override
    {
        // log() is the formatted log bound to this plugin:
        // {} are replaced by the arguments in order, the format string is checked
        // at compile time. addon_version takes version from our addon.ltx;
        // api() is the engine function table, self() is the plugin "passport"
        // that the engine expects as the first argument.
        log().info("hello from my first plugin, version {}",
                   api()->addon_version(self()));
        // A debug message: visible only when the game is started
        // with the -addon_debug key.
        // addon_dir is the addon folder (where addon.ltx is).
        log().debug("started from {}", api()->addon_dir(self()));

        // GWP_OK - we stay loaded.
        // Any other code - the engine unloads the DLL right away.
        return GWP_OK;
    }

    // Called right before the DLL is unloaded (exit from the game, plugin crash,
    // plugin_reload). Release the plugin resources here.
    // You do not need to remove event subscriptions: the engine does it itself
    // after on_unload.
    void on_unload() override
    {
        log().info("bye"); // in the log: * [plugin:my_first_plugin] bye
    }
};

// Declares the exported entry point gwp_plugin_init, which the engine looks for
// in the DLL by name: it creates a MyFirstPlugin object, checks the API versions,
// fills in the plugin description and calls on_init.
// Written exactly once per plugin, outside namespaces.
// The second argument is the minimum Plugin API version the plugin requires
// from the engine. GW_PLUGIN_API_MIN is set by gw_add_plugin from the api_min of our
// addon.ltx: this way the version in the manifest and in the code never diverge.
#ifdef GW_PLUGIN_API_MIN
GWP_DEFINE_PLUGIN(MyFirstPlugin, GW_PLUGIN_API_MIN)
#else
// There is no api_min in addon.ltx: then the plugin requires the version of the headers
// it was built with (GWP_API_VERSION), and on an engine with an older API
// it will not load, instead of calling a function that is missing there.
GWP_DEFINE_PLUGIN(MyFirstPlugin)
#endif
```

What happens here:

- `gwp::Plugin` is the base class of a plugin. It stores the engine pointers (`api()`, `self()`), the logger (`log()`), event subscriptions, and takes over the loading and unloading protocol. Details — "[The gwp::Plugin class](../api/plugin/)".
- `GWP_DEFINE_PLUGIN` declares the exported function `gwp_plugin_init` and the constant `gwp_plugin_api_built` — the version of the headers the plugin was built with. The engine checks the manifest `api_min` before loading the DLL (an API newer than the engine is a refusal), and reads the constant right after loading, before any plugin code (a different MAJOR is a refusal). Then it calls `gwp_plugin_init`: it creates the plugin object and calls `on_init`. If a plugin requires a version lower than the headers, it checks functions newer than that version through `GWP_API_HAS` before calling them (see "[Versions and compatibility](../api/versioning/)").
- Returning `GWP_OK` from `on_init` keeps the plugin loaded. Any other code unloads it.
- `log()` is the formatted log. The syntax is like `std::format`: `{}` is a value, `{:.2f}` is two digits after the decimal point. If the format string has an error, the plugin will not build. More — "[Formatted log](../api/logger/)".
- Next, you add to the class event subscriptions (`subscribe` in `on_init`), data in the save (`on_save` / `on_load`) and timers (`timer_start` / `on_timer`) — see the samples `gw_sample_events`, `gw_sample_save`, `gw_sample_timers`.

A plugin in C, or a plugin that needs manual control of the entry point, writes `gwp_plugin_init` itself: see "[Entry point and plugin description](../api/entry_point/#without-the-wrapper-c-and-manual-control)". The full list of functions is on the page "[Plugin API reference](../api/)".

## Step 5. Build

```bat
rem Run from the GW folder (xray-16 and GlobalWar are next to it).
rem Mixed is the engine configuration (for a plugin it is RelWithDebInfo),
rem x64 is the platform, build is a regular build (only changed
rem files are rebuilt). The last argument is your folder WITH ADDONS from step 1:
rem its root must contain the copied CMakeLists.txt and cmake\,
rem otherwise the script stops with a hint.
rem The script finds Visual Studio 2022 itself and passes the build the path
rem to the Plugin API headers from xray-16.
xray-16\src\gw_plugins\build_plugins.cmd Mixed x64 build D:\work\my_addons
```

The result appears next to the manifest:

```
my_first_plugin\bin\windows\x64\my_first_plugin.dll
my_first_plugin\bin\windows\x64\my_first_plugin.pdb
```

If the addon is in `GlobalWar\addons\`, the last argument is not needed (`build_plugins.cmd Mixed x64`), and in Visual Studio it is built by F5 in `xray-16/src/engine.sln` (the `gw_plugins` project is built before the engine). The script `GlobalWar\addons\ci\build-all.ps1` builds for all platforms at once (Windows, Linux, macOS); all script keys and errors — "[Build from the console](../build/#build-from-the-console)".

Do not put the `bin\` folder in git: everyone builds it themselves.

## Step 6. Run with -addon_dir and check the log

```bat
rem Put a path with spaces in quotes.
rem The key can be repeated for several folders.
rem An absolute path is more reliable: a relative one is counted from the current folder
rem of the process, not from the game folder.
xrEngine.exe -addon_dir "D:\work\my_addons"
```

When you start from Visual Studio with F5, add `-addon_dir "D:\work\my_addons"` to the command-line arguments of the engine project (Properties → Debugging → Command Arguments).

The game log: `GlobalWar/appdata/logs/openxray_<user name>.log` (the file holds several runs in a row — read the last one). After a successful load it has these lines:

```
* [addons] Plugin API 0.1.0, platform windows/x64, 2 search root(s)
~ [addon:my_first_plugin] plugin 'my_first_plugin' is loaded unchecked: the addon is not in appdata/addons.ltx (-addon_dir or no launcher list), so neither plugin_sha256 nor plugin_consent applies
Loading module: ...\appdata\cache\plugins\my_first_plugin\my_first_plugin_38400_....
* [plugin:my_first_plugin] hello from my first plugin, version 0.1.0
* [addon:my_first_plugin] plugin 'my_first_plugin' loaded (built with Plugin API 0.1.0, engine 0.1.0): D:\work\my_addons\my_first_plugin\bin\windows\x64\my_first_plugin.dll
* [addons] 3 addon(s) found, 3 active, 3 plugin(s) loaded
```

What each line means:

1. The addon host started: the engine Plugin API version, the platform (it selects the `bin/windows/x64` folder) and the number of search roots — your folder from `-addon_dir` plus the shared `GlobalWar\addons\`. If the game has a launcher list, the line ends with `, list appdata/addons.ltx`: it still does not apply to the folder from `-addon_dir`.
2. **This is not an error.** A line with `~` is a warning: a plugin from `-addon_dir` is loaded without a hash check and without the player's consent. This is by design for development: you rebuild the DLL as often as you like, and there is nothing to check it against.
3. The engine loads the DLL. The path leads to the cache: this is a copy of your library, so that the original can be rebuilt while the game is running.
4. A message that the plugin itself wrote through `log()`. The `[plugin:...]` tag means the line was written by plugin code.
5. The host confirms that `gwp_plugin_init` returned `GWP_OK` and the plugin was accepted. In parentheses are the Plugin API version the plugin was built with and the engine API version. The `[addon:...]` tag marks engine messages about a specific addon.
6. The summary: how many addons were found, how many are working, how many plugins are loaded (the numbers depend on the addons in the game).

On exit from the game, `* [plugin:my_first_plugin] bye` appears — this is `on_unload` firing.

In the game console, the `addon_list` command shows the addon, its state, `trust=local` and the plugin state; under the list it prints a legend of the states. If the addon is not in the list or is not `active`, look in the log for loader hints (the folder one level deeper, `-addon_dir` pointing to the addon folder itself, a nonexistent `-addon_dir`) and at the page "[Diagnostics and errors](../troubleshooting/)".

## Debugging and rebuilding

A plugin is debugged in the same session as the engine:

1. Start the game from Visual Studio with F5 in the Debug or Mixed configuration, with `-addon_dir` in the arguments (see step 6).
2. Open the plugin source: if the addon is in `GlobalWar\addons\`, it is visible in Solution Explorer in the `gw_plugins` project; open a file from your own folder through File → Open.
3. Set a breakpoint, for example in `on_init` (or in `gwp_plugin_init`, which `GWP_DEFINE_PLUGIN` creates).

The engine loads not the DLL itself, but its copy from `appdata\cache\plugins\`. The debugger still finds the symbols: the PDB path is embedded in the library. Thanks to the copy you can rebuild the plugin without closing the game. The new version is picked up at the next start, or right away with the console command `plugin_reload my_first_plugin` (see "[Reload with the plugin_reload command](../loading/#reload-with-the-plugin_reload-command)"). With `-addon_dir` this works after any rebuild.

## How to distribute a plugin now

Plugins are not accepted into the official addon catalog yet: the catalog validator rejects a package with a `bin/` folder (`package_bin`), and plugins in the catalog will appear only when the catalog server builds them from source (v2). You can distribute a plugin like this:

1. **Build the libraries** for the platforms you need (`GlobalWar\addons\ci\build-all.ps1`, see "[Build](../build/#build-for-linux-and-macos)"): each platform has its own `bin/<OS>/<architecture>/` folder. The engine takes a library only from the folder of its own platform.
2. **Pack the addon into a zip** so that `addon.ltx` is in the archive root or in its only top-level folder (as in a GitHub repository zip): `addon.ltx`, `bin/...`, `gamedata/...`, if present. The player does not need the sources and `CMakeLists.txt`.
3. **The player installs it in the launcher**: "Addons" → "Installed" → "Install from zip" (or "Copy folder", if you distribute a folder). The launcher installs it to `addons\<id>` with the `local` trust.
4. **The player agrees to the plugin.** The launcher asks "Allow plugin" / "Without plugin" and writes the consent (`plugin_consent`) to `appdata\addons.ltx` — the SHA-256 of exactly this library. Without consent the game does not load the plugin of a local addon (reason `the player did not agree to load the plugin of a local addon`); the addon then works without the plugin if `required = false`.
5. **A new plugin version needs new consent.** Any other library (an update, a rebuild) does not match the recorded hash, and the launcher asks the player again. So distribute only ready builds and warn players that after an update the launcher will ask for permission once more.

A plugin runs with the full rights of the game process: a player should install plugins only from sources they trust. More on trust and consent — "[Library check: plugin_sha256 and plugin_consent](../loading/#library-check-plugin_sha256-and-plugin_consent)".
