---
title: "Plugins: build"
description: "CMake and Ninja come from Visual Studio 2022 (the \"C++ CMake tools for Windows\" component). The build script finds Visual Studio itself and passes the full paths to the tools. So other…"
sidebar:
  label: "Build"
  order: 37
importedUpdated: 2026-11-09
---

## Tools

| What | Value |
|---|---|
| Language | C++20, same as the engine; a plugin can also be written in C (`.c` sources, only `gwp/gwp_api.h`) |
| Compiler | MSVC v143 from Visual Studio 2022 — Windows; zig 0.15.2 — Linux and macOS (see "[Build for Linux and macOS](#build-for-linux-and-macos)") |
| Build description | CMake |
| Builder | Ninja: rebuilds only changed files |
| CRT | Windows: `/MD` (`/MDd` in Debug), same as the engine |

CMake and Ninja come from Visual Studio 2022 (the "C++ CMake tools for Windows" component). The build script finds Visual Studio itself and passes the full paths to the tools. So other `cmake` and `ninja` in `PATH`, for example from Strawberry Perl, do not interfere.

If you also have a newer Visual Studio, the script still picks 2022: the engine solution requires its toolset.

## Structure of the addons folder

```
GlobalWar/addons/
  README.md               what is in the folder, which addons there are and how to build
                          for each platform
  CMakeLists.txt          super-build: finds all folders with addon.ltx
                          and CMakeLists.txt by itself
  CMakePresets.json       presets for opening the folder in Visual Studio or VS Code
  cmake/GwPlugin.cmake    the gw_add_plugin function and common settings
  cmake/toolchains/zig.cmake
                          toolchain file: build for Linux and macOS
                          with the zig compiler
  sdk/include/gwp/        the Plugin API headers (gwp_api.h, gwp.hpp):
                          a copy of the engine's, ships with the game
  ci/build-all.ps1        build for all OSes and architectures on one
                          Windows machine
  ci/sync-sdk.ps1         copies the Plugin API headers of the engine into sdk/
  ci/pack-bins.ps1        packs the built libraries of all addons into one zip
                          (-WithSymbols adds debug files)
  ci/split-debug.sh       CI: moves Linux / macOS debug information
                          into .debug / .dSYM
  ci/package.sh           CI: collects the libraries of all platforms into one archive
  .gitlab-ci.yml          GitLab CI: build for all platforms and the release archive
  .gitignore              excludes the bin/ folders, CMakeUserPresets.json
                          and temporary build folders (build/, .zig/, .sdk/, dist/)
  .gitattributes          sources are stored with LF line endings;
                          .dll/.pdb/.so/.dylib are binary
  shared/                 shared plugin code, compiled into the DLL:
                          gw_shared (headers only); not addons
  examples/               sample addons; they are built, but in the game they load
                          only with -addon_dir
    gw_sample_hello/      a minimal plugin on gwp::Plugin
    gw_sample_events/     events: subscribe, EventView, event result,
                          subscribe_batch batches
    gw_sample_save/       data in the save with a format version, the data bus
                          through gw_shared
    gw_sample_timers/     timers: a persistent one on game time and a one-shot one
                          on level time
    gw_sample_config/     reading addon ltx configs and console variables
    gw_sample_world/      the level around the actor, game time, info portions
    gw_sample_binders/    object binders, the db.storage storage from C++,
                          engine decisions, subscription to an object
  gw_npc/                 official plugin: NPC logic in C++
  gw_eoc/, gw_release/    the other official addons with a plugin
  <аддон>/
    addon.ltx             the addon manifest
    CMakeLists.txt        gw_add_plugin(...)
    src/                  plugin sources
    bin/<ОС>/<арх>/       build result (not in git)
```

The `GlobalWar/addons` folder is a git submodule of the `GlobalWar` repository: the repository is `git@gitlab.com:great-war/addons.git`, branch `master`. After cloning or `pull` on another machine, run `git submodule update --init addons` in `GlobalWar`. The built `bin/` folders are not in git: you have to build them yourself. The release and patch archives carry this folder to the player (the plugin sources, `cmake/`, `shared/` and the `sdk/` headers), so an addon builds without the engine repository as well.

The super-build checks the folders on every build. A new addon with `addon.ltx` and `CMakeLists.txt` is picked up without restarting CMake by hand.

**The shared files in the root of `addons/` do not change when you add an addon.** They are shared by all addons:

| File | What it is for | When to change |
|---|---|---|
| `CMakeLists.txt` | the build entry point: finds all folders with `addon.ltx` and `CMakeLists.txt` and connects them | almost never: only when the common folder traversal rules change |
| `cmake/GwPlugin.cmake` | the `gw_add_plugin` function and common compiler settings: C++20, warnings, where to put the DLL, the path to the Plugin API headers | when the build rules change for all plugins at once |
| `CMakePresets.json` | presets to open `GlobalWar/addons` as a CMake project in Visual Studio or VS Code without the engine solution | when you need a new configuration, for example Linux |

Addons without a plugin (only configs, textures, scripts) can be in the same folder: without its own `CMakeLists.txt` the build simply skips them.

The Plugin API headers are in `sdk/include/gwp/` (`gwp_api.h`, `gwp.hpp`): a copy of `xray-16/src/xrAddonHost/include/gwp/`. It ships with the game together with the addon sources, so an addon builds without an engine checkout. The engine stays the source of truth; `ci/sync-sdk.ps1` updates the copy. In a C++ plugin, include `#include <gwp/gwp.hpp>`: this is the C interface `gwp_api.h` plus C++ helpers — the base class `gwp::Plugin`, `gwp::Logger`, `gwp::EventView`, `gwp::BinaryWriter` / `gwp::BinaryReader`. `gw_add_plugin` adds the path to the headers.

## The gw_add_plugin function

```cmake
gw_add_plugin(<цель>                # CMake target name; by default it is also the DLL name
    SOURCES src/a.cpp src/b.cpp     # plugin sources (required)
    # optional: a different DLL name, if it differs from the target name
    [OUTPUT_NAME <имя>]
    # optional: shared code from addons/shared/ that goes into this DLL
    [LIBRARIES gw_shared ...])
```

| Parameter | Description |
|---|---|
| `<target>` | the CMake target name |
| `SOURCES` | plugin sources, required: `.cpp` and/or `.c` (a plugin in C includes only `gwp/gwp_api.h`, example — "[Without the wrapper](../api/entry_point/#without-the-wrapper-c-and-manual-control)") |
| `OUTPUT_NAME` | the library name, by default the same as the target; it must match `[plugin] name` in `addon.ltx` |
| `LIBRARIES` | shared code libraries from `addons/shared/` — header-only or static (see "[Shared plugin code](#shared-plugin-code)"); an unknown name is a build error |

What the function does:

- builds a dynamic library without the `lib` prefix;
- puts the library (`.dll`, `.so` or `.dylib`) and, with MSVC, the `.pdb` into `<addon>/bin/<OS>/<architecture>/`; intermediate files stay in the build directory;
- hides all symbols except those declared `GWP_EXPORT`: the entry point `gwp_plugin_init` and the constant `gwp_plugin_api_built` (both come from the `GWP_PLUGIN_INIT` macro);
- with MSVC enables `/W4 /utf-8`, for C++ sources also `/permissive- /Zc:__cplusplus /EHsc`, and for non-Debug configurations disables incremental linking; with clang, gcc and zig — `-Wall -Wextra`;
- adds debug information in Release too (the option `GW_PLUGINS_RELEASE_DEBUG_INFO`, see "[Settings and overrides](#settings-and-overrides)");
- checks that the library name matches `[plugin] name` in the manifest; the name is read the same way the engine reads it (the case of the section and key does not matter, BOM and `;` / `//` comments are skipped, for a repeated key the first non-empty value is taken);
- reads `api_min` like the engine: `[plugin] api_min`, and if it is missing (empty or `0.0.0`) — `[addon] api_min` (grammar — "[The plugin section](../manifest/#the-plugin-section)"). When CMake is configured, it checks **both** fields separately against the `gwp/gwp_api.h` header the plugin is built with: a valid `[plugin] api_min` does not save a broken or foreign `[addon] api_min`, because the engine will not load such an addon at all:
  - a value that does not follow the grammar — a configuration error `invalid [<section>] api_min '...' in <addon.ltx> (expected MAJOR.MINOR.PATCH): the engine rejects this manifest`;
  - a short form (`1`, `0.1`) — a warning `[<section>] api_min '...' in <addon.ltx> is not MAJOR.MINOR.PATCH, read as <version> (the engine reads it so and warns)`, the missing parts are `0`;
  - a major that differs from the header's (before 1.0 the major is the pair `0.x`) — a configuration error `[<section>] api_min = <version> is of another major than the Plugin API <header version> of gwp/gwp_api.h the plugin is built with, so no engine would load it ...` (for `[addon]` — `... would load the addon ...`): no engine will load such a plugin or addon;
  - newer than the header — a warning `[<section>] api_min = <version> is newer than the Plugin API <header version> of gwp/gwp_api.h the plugin is built with: ...` (for `[addon]` — `the addon requires a newer engine than its header, whose functions the plugin cannot call`), the build goes on;
- passes the found `api_min` to the code: the definition `GW_PLUGIN_API_MIN=<number>u` — the version packed like `GWP_MAKE_VERSION` — and a target property of the same name `GW_PLUGIN_API_MIN` with the text as written in the manifest (`0.1.0`). Without `api_min` in both sections there is neither the definition nor the property.

This way `api_min` is written in one place — in `addon.ltx` — and the plugin description takes it from there:

```cpp
// my_plugin.cpp
#include <gwp/gwp.hpp>

class MyPlugin : public gwp::Plugin
{
    // ...
};

// GW_PLUGIN_API_MIN is set by gw_add_plugin from the api_min of the manifest
// ([plugin], otherwise [addon]).
// The second argument of GWP_DEFINE_PLUGIN is the minimum engine version that
// the plugin writes to GwpPluginDesc::api_min and checks itself
// in gwp::Plugin::init. This way the version in the manifest and in the plugin
// description never diverge.
#ifdef GW_PLUGIN_API_MIN
GWP_DEFINE_PLUGIN(MyPlugin, GW_PLUGIN_API_MIN)
#else
// There is no api_min in the manifest: by default the plugin requires the version of the headers
// it was built with (GWP_API_VERSION)
GWP_DEFINE_PLUGIN(MyPlugin)
#endif
```

The target property is read with a regular CMake command, for example to print the version during configuration:

```cmake
# The api_min text as written in addon.ltx ("0.1.0"). If api_min
# is not set, there is no property and the variable gets the value
# "_my_api_min-NOTFOUND" (this is how get_target_property reports its absence)
get_target_property(_my_api_min my_plugin GW_PLUGIN_API_MIN)
message(STATUS "my_plugin: api_min = ${_my_api_min}")
```

Additional target settings are made with regular CMake commands after the call, for example:

```cmake
# First declare the plugin - we get a regular CMake target my_plugin...
gw_add_plugin(my_plugin SOURCES src/my_plugin.cpp)

# ...and then tune it with standard CMake commands,
# like any other target.
# your own #define for the plugin sources
target_compile_definitions(my_plugin PRIVATE MY_FEATURE=1)
# an additional folder with headers
target_include_directories(my_plugin PRIVATE src/third_party)
```

## Shared plugin code

Helpers needed by several plugins (typed wrappers over the engine API, math, strings) are moved into a shared library in the `GlobalWar/addons/shared/` folder. A plugin connects it with the `LIBRARIES` parameter, and the library code is **compiled into the plugin DLL**: for a header-only library the plugin gets the path to the headers, for a static one — also its object files at link time.

- during the game, plugins do not depend on each other: the load order does not matter, and removing one addon does not break the others;
- inside the library you can freely use C++ classes, templates and the STL: everything is built by one compiler with the same settings together with the plugin;
- each plugin has its own copy of the code and its own static variables. There is no shared state between plugins through such a library: for exchanging data there are the [data bus](../api/data/) and [events](../api/events/).

Binary buffers for a save block — `gwp::BinaryWriter` / `gwp::BinaryReader` — are part of the SDK (`gwp.hpp`), and a shared library is not needed for them. The `binary_io.hpp` header is kept for old code: it contains the aliases `gw::shared::BinaryWriter` / `BinaryReader` for the SDK classes. In new code use `gwp::` directly — see "[Data in the save](../api/save/#binarywriter-and-binaryreader)".

The folder layout:

```
GlobalWar/addons/shared/
  CMakeLists.txt              connects each subfolder with its own CMakeLists.txt
  gw_shared/                  a library of shared helpers, namespace gw::shared;
                              headers only (header-only)
    CMakeLists.txt            gw_add_shared_library(gw_shared
                              INCLUDE_DIR include) - no SOURCES
    include/gw/shared/        headers: #include <gw/shared/...>
      binary_io.hpp           aliases gw::shared::BinaryWriter / BinaryReader
                              for gwp::BinaryWriter / BinaryReader
      data_bus.hpp            gw::shared::data: get_number / set_number / ...
                              on top of data_get / data_set
```

Connecting it in a plugin — this is done in the sample `GlobalWar/addons/examples/gw_sample_save`:

```cmake
# the addon's CMakeLists.txt
gw_add_plugin(my_plugin
    SOURCES src/my_plugin.cpp
    # the path to the gw_shared headers is added by itself; there is nothing to compile in it
    LIBRARIES gw_shared)
```

```cpp
// gwp::Plugin, gwp::BinaryWriter / gwp::BinaryReader - all in the SDK
#include <gwp/gwp.hpp>
// gw::shared::data::* - project helpers on top of data_get / data_set
#include <gw/shared/data_bus.hpp>

class MyPlugin : public gwp::Plugin
{
    uint32_t deaths = 0;

    // Data in the save: the BinaryWriter / BinaryReader buffers are created by the
    // gwp::Plugin class itself (save.md), you do not need gw_shared for them.
    void on_save(gwp::BinaryWriter& out) override { out.write(deaths); }
    void on_load(gwp::BinaryReader& in, uint32_t /*version*/) override
    {
        deaths = in.read_or<uint32_t>(0); // 0 if the data is truncated
        publish();
    }

    // Data bus: the helper itself adds the prefix "<our addon id>/"
    // to the key name; without the prefix data_set would return
    // GWP_ERROR_ACCESS_DENIED (a plugin writes only its own keys).
    // api() and self() are the raw engine pointers from the base class,
    // the helpers take exactly them.
    // the key "<addon id>/deaths"
    void publish()
    {
        gw::shared::data::set_number(api(), self(), "deaths", deaths);
    }
};

GWP_DEFINE_PLUGIN(MyPlugin)
```

A new shared library is a new subfolder in `shared/` with its own `CMakeLists.txt`:

```cmake
# addons/shared/my_utils/CMakeLists.txt
gw_add_shared_library(my_utils   # the target name: it is listed in the plugins' LIBRARIES
    # with a .cpp it is a static library: its objects are linked into each
    # plugin; without SOURCES it is header-only (INTERFACE): the plugin gets only
    # the path to the headers
    [SOURCES src/a.cpp]
    # the public headers folder, include by default
    INCLUDE_DIR include)
```

| Kind | How to declare | When it fits |
|---|---|---|
| header-only (`INTERFACE`) | `gw_add_shared_library(name INCLUDE_DIR include)` without `SOURCES` | everything is in headers: `inline` functions, templates, classes with method bodies. Nothing is compiled separately, this is how `gw_shared` works |
| static | `gw_add_shared_library(name SOURCES src/a.cpp ... INCLUDE_DIR include)` | there is a `.cpp` with an implementation. It is built with the same compiler settings as the plugins: C++20, `/MD`, hidden symbols, code for a DLL |

The engine does not read the `shared/` folder: it has no `addon.ltx`, it is only sources for the build.

You should not make a separate library plugin that other plugins call: plugins would start depending on each other (load order, versions, the player not having the needed addon), and passing C++ classes between DLLs of different builds is unsafe. If another plugin needs functions with the provider's state, the provider publishes a C interface through "[Plugin services](../api/services/)".

## Build from Visual Studio

`xray-16/src/engine.sln` has the `gw_plugins` project. The `XR_3DA` project depends on it, so:

- **F5** builds the plugins, then the engine, then starts the game;
- plugin compile errors appear in the Error List in the format `file(line): error Cxxxx`, you can jump to the source from them, and the engine build does not start;
- **Build / Rebuild / Clean** of the `gw_plugins` project work only with plugins.

The engine configurations map to CMake configurations:

| Engine | Plugins |
|---|---|
| Debug | Debug |
| Mixed | RelWithDebInfo |
| Release, Release Master Gold | Release |

The `x64` and `Win32` platforms are supported, ARM is skipped.

Before building plugins (except Clean), `build_plugins.cmd` regenerates two wiki pages right in `gw-site/src/content/docs/wiki/plugins/api/`: "[Full API list](../api/all/)" from the Plugin API headers (`gen_plugin_api_index.py`) and "[Event list](../api/events_list/)" from the engine sources, `axr_main.script` and the descriptions in `xray-16/src/gw_plugins/events_meta.json` (`gen_events_list.py`). This needs Python (`python` or `py -3` in `PATH`): without it the step is skipped with a warning, and without a `gw-site` folder next to `xray-16` (for example, on the engine CI) the generator itself skips the page. An API function without `@group` / `@thread` tags or an event without a description in `events_meta.json` stops the build with a `GWPDOC` error, see "[Plugin API reference](../api/)".

The plugin build step runs on every F5. If nothing changed, it takes a couple of seconds: Ninja answers `no work to do`.

Plugin sources, manifests and CMake files are visible in Solution Explorer inside the `gw_plugins` project. IntelliSense knows the path to `gwp_api.h`.

## Build from the console

```bat
xray-16\src\gw_plugins\build_plugins.cmd <Конфигурация> <Платформа> ^
  [build|rebuild|clean] [папка_плагинов]
```

Examples:

```bat
rem A regular development build: rebuilds only changed files.
xray-16\src\gw_plugins\build_plugins.cmd Mixed x64

rem A full rebuild of the Debug version: first deletes the results of the previous build.
xray-16\src\gw_plugins\build_plugins.cmd Debug x64 rebuild

rem A Release build of plugins from another folder, for example from a working copy outside the game.
xray-16\src\gw_plugins\build_plugins.cmd Release x64 build D:\work\my_plugins
```

The script sets up the MSVC environment itself, so you can run it from a regular console. The build directory is `xray-16/build/plugins/<arch>-<Configuration>/`. If you change the plugins folder, the build directory is recreated automatically.

`[папка_плагинов]` (the plugins folder) is a folder **with addons**, and its root must contain `CMakeLists.txt` and the `cmake` folder from `GlobalWar\addons` (the super-build). Without the root `CMakeLists.txt` the script:

- ends with the error `[gw_plugins] error: "<папка>" is an addon folder, not a folder of addons: pass the folder that holds it` if the addon folder itself is given (it has `addon.ltx`);
- ends with the error `[gw_plugins] error: "<папка>" holds addons with plugins, but has no CMakeLists.txt: copy the CMakeLists.txt and the cmake folder of GlobalWar\addons into it` if it contains an addon with a `CMakeLists.txt` or with a `[plugin]` section;
- prints `[gw_plugins] no plugins at "<папка>", skipping` and ends successfully only if there are no plugins in it.

## Open the plugins folder as a CMake project

You can open `GlobalWar/addons` in Visual Studio (File → Open → Folder) or in VS Code with the CMake Tools extension. `CMakePresets.json` has the presets `x64-debug`, `x64-relwithdebinfo`, `x64-release`. This is a convenient way to work with plugins without opening the engine solution.

## Build for Linux and macOS

The engine and a plugin communicate only through the C interface `gwp_api.h`: C++ objects are not passed through it. So the plugin compiler does not have to match the engine compiler. On Linux and macOS, plugins are built with the [zig](https://ziglang.org) 0.15.2 compiler — this is clang with its own libc++ and libc headers. It builds for these OSes from any machine, without their SDKs.

| Target | With | Result |
|---|---|---|
| `windows-x64`, `windows-x86` | MSVC (Visual Studio 2022) | `bin/windows/<arch>/<name>.dll` + `.pdb` |
| `linux-x64`, `linux-x86`, `linux-arm64` | zig, glibc 2.31+ (Ubuntu 20.04, Debian 11 and newer) | `bin/linux/<arch>/<name>.so` |
| `macos-arm64`, `macos-x64` | zig, macOS 11+ | `bin/macos/<arch>/<name>.dylib` |

**All targets on one Windows machine** — the script `GlobalWar/addons/ci/build-all.ps1`; it builds the same as the CI:

```bat
rem Run from the GlobalWar\addons folder. Without -Targets all seven
rem targets from the table above are built.
powershell -ExecutionPolicy Bypass -File ci\build-all.ps1

rem Only the targets you need - comma-separated.
powershell -ExecutionPolicy Bypass -File ci\build-all.ps1 ^
  -Targets linux-x64,macos-arm64

rem Your own zig instead of the one found in PATH or downloaded; -Clean deletes
rem the build directories and configures them again.
powershell -ExecutionPolicy Bypass -File ci\build-all.ps1 ^
  -Zig D:\tools\zig\zig.exe -Clean
```

- Windows targets are built by MSVC through the Visual Studio 2022 generator (`windows-x86` needs the MSVC x86 tools). The script takes CMake and Ninja from `PATH`, otherwise from Visual Studio 2022 (the "C++ CMake tools for Windows" component).
- zig is taken from `-Zig`, then from `PATH`; if it is missing, the script downloads zig 0.15.2 into `.zig\` and checks the SHA-256 of the archive.
- `-SdkInclude <folder>` — where `gwp\gwp_api.h` is. By default the build takes the headers of the bundle (`sdk\include`); a custom path is for building against another revision of the Plugin API. `-BuildDir` — your own build directory, by default `build\ci\<target>\` (not in git).
- Everything is built in `Release` with debug information. On Linux and macOS it stays inside the library: only the CI moves it into separate files (`ci/split-debug.sh`).
- A failure of one target does not stop the others: at the end the script prints `Failed: <targets>` and exits with code 1.

**One target through CMake** — from any machine (Windows, Linux, macOS) that has zig, CMake 3.25+ and Ninja:

```sh
# A Release build for Linux arm64 from the GW folder (GlobalWar and xray-16 are next to it).
# CMAKE_TOOLCHAIN_FILE connects zig: CMake looks for a relative path
# in the source folder too (GlobalWar/addons).
# GW_ZIG_TARGET is the zig target; the number at the end is the oldest glibc
# (or macOS) version the library will run on.
cmake -S GlobalWar/addons -B build/plugins/linux-arm64 -G Ninja \
      -DCMAKE_BUILD_TYPE=Release \
      -DCMAKE_TOOLCHAIN_FILE=cmake/toolchains/zig.cmake \
      -DGW_ZIG_TARGET=aarch64-linux-gnu.2.31
cmake --build build/plugins/linux-arm64
```

The zig targets: `x86_64-linux-gnu.2.31`, `x86-linux-gnu.2.31`, `aarch64-linux-gnu.2.31`, `aarch64-macos.11.0`, `x86_64-macos.11.0`. If zig is not in `PATH`, give its path with `-DGW_ZIG=<path>`. The `bin/<OS>/<arch>/` folder is chosen by the zig target, not by the machine the build runs on: the toolchain file sets the system and processor from the target.

Features of the zig build:

- zig's libc++ is linked into the library statically: the plugin has its own C++ runtime, which does not overlap with the engine's;
- Linux is glibc only: such libraries do not work on musl (Alpine).

Building with the native Linux compiler (GCC 13+ / Clang 17+) and macOS (Apple Clang), as well as the verification status of these platforms, are described in `GlobalWar/addons/README.md`, the sections "Linux" and "macOS".

## CI: release build

The `addons` repository (`GlobalWar/addons`) has a `.gitlab-ci.yml`: it builds plugins for all platforms on GitLab.com runners and puts them into one archive.

When it runs:

- manually: Build → Pipelines → Run pipeline, on any branch;
- on a release tag like `1.2.3` (`MAJOR.MINOR.PATCH`, the regular expression `^[0-9]+\.[0-9]+\.[0-9]+$`).

Regular pushes, merge requests and other tags do not start the CI.

| Job | Where | What it does |
|---|---|---|
| `build:windows` | the `saas-windows-medium-amd64` runner | MSVC: `windows/x64`, `windows/x86` |
| `build:zig` | the `saas-linux-small-amd64` runner, the `ubuntu:24.04` image, five parallel jobs | zig: `linux/x64`, `linux/x86`, `linux/arm64`, `macos/arm64`, `macos/x64`; then `ci/split-debug.sh` moves debug information into `.so.debug` / `.dylib.dSYM` |
| `package` | the `alpine:3.20` image | `ci/package.sh`: one archive from the libraries of all jobs |

The CI takes the Plugin API headers from the engine repository: the variables `XRAY_REPO` (by default `https://github.com/ChugunovRoman/xray-16.git`) and `XRAY_REF` (by default the `globalwar` branch); only the `src/xrAddonHost/include` folder is downloaded. To build plugins for another engine branch, set `XRAY_REF` on a manual run: a branch, a tag or a full commit hash will do. The CI does not use the headers copy in `GlobalWar/addons/sdk/include/gwp`: it is for building from the game archive; `ci/sync-sdk.ps1` updates it (see "Build from the console").

The archive is an artifact of the `package` job (kept for a year; artifacts of the build jobs are kept for a week):

```
dist/
  addons/<аддон>/bin/<ОС>/<арх>/<имя>.dll|so|dylib   unpack over
                                                      GlobalWar/addons: each
                                                      library lands next to
                                                      its addon.ltx
  symbols/<аддон>/bin/<ОС>/<арх>/...                  .pdb, .so.debug,
                                                      .dylib.dSYM - for crash
                                                      analysis, players do not
                                                      need them
  BUILD.txt                                           the version (a tag or a short
                                                      commit hash), the commit,
                                                      the engine SDK revision,
                                                      the file list
```

The samples from `examples/` are built for verification, but do not go into the archive. The link to the latest archive of a branch or tag is in `GlobalWar/addons/README.md`, the section "CI: release build".

## Settings and overrides

In the file `xray-16/src/xray.user.props` (it is not in git):

```xml
<!-- xray-16/src/xray.user.props: personal build settings,
     not in git. -->
<Project xmlns="http://schemas.microsoft.com/developer/msbuild/2003">
  <PropertyGroup>
    <!-- false - F5 builds only the engine, the plugin build step is skipped.
         Handy if you are not touching plugins right now and want to save
         a couple of seconds. -->
    <GwBuildPlugins>false</GwBuildPlugins>

    <!-- Build plugins from another folder instead of GlobalWar\addons.
         The trailing slash is optional: the project adds it itself. -->
    <GwPluginsDir>D:\work\my_plugins\</GwPluginsDir>
  </PropertyGroup>
</Project>
```

The plugins folder can also be set with the `GW_PLUGINS_DIR` environment variable.

If the plugins folder does not exist, for example on the engine build server, the step prints `no plugins ..., skipping` and ends successfully.

The super-build CMake options (`-D<option>=<value>` when configuring the build directory; the value is remembered in it):

| Option | Default | What it does |
|---|---|---|
| `GW_PLUGINS_BUILD_EXAMPLES` | `ON` | also build the samples from `examples/` |
| `GW_PLUGINS_RELEASE_DEBUG_INFO` | `ON` | debug information in `Release` too, like the engine: with MSVC — `.pdb` (`/DEBUG` together with `/OPT:REF /OPT:ICF`, so as not to lose removal of unused code), with clang, gcc and zig — `-g`. `OFF` — Release without symbols |
| `GW_PLUGINS_COMPILER_CACHE` | `OFF` | the `sccache` / `ccache` compile cache, see "[Compile cache](#compile-cache)" |
| `GWP_SDK_INCLUDE_DIR` | `sdk/include` (in `addons/`) | the folder that contains `gwp/gwp_api.h` |

## Compile cache

Ninja already rebuilds only what changed. The cache is needed to speed up the build after Clean or a branch switch. `sccache` and `ccache` are supported, off by default. It is enabled with a CMake option:

```bat
rem -S is the plugin sources folder, -B is the build directory
rem (for example xray-16\build\plugins\x64-Mixed).
rem The option is remembered in the build directory: enabling it once is enough.
cmake -S GlobalWar\addons -B <каталог_сборки> -DGW_PLUGINS_COMPILER_CACHE=ON
```

The option itself switches the MSVC debug information format to the embedded one (`/Z7`), which these tools need.
