---
title: "Plugin API: base functions"
description: "All engine functions reach the plugin in one table: the api parameter of gwp_plugin_init. The table header is the same in all versions, and the group functions follow it."
sidebar:
  label: "Base functions"
  order: 41
importedUpdated: 2026-11-18
---

The group is available since version **0.1**.

## The GwpEngineApi table

All engine functions reach the plugin in one table: the `api` parameter of `gwp_plugin_init`. The table header is the same in all versions, and the group functions follow it. New functions are added only at the end.

```c
// The engine fills this table and passes it to gwp_plugin_init. The plugin calls functions through it:
//   api->log(self, GWP_LOG_INFO, "text");
// These are ordinary function pointers inside the engine; the plugin does not link with the engine directly.
typedef struct GwpEngineApi
{
    // --- header: the same in all versions, always at the start ---
    uint32_t abi_major;   // the engine's Plugin API major version; compare with GWP_API_VERSION_MAJOR
    uint32_t size;        // sizeof(GwpEngineApi) in the engine; GWP_API_HAS uses it to check for functions
    uint32_t api_version; // the engine's full API version, packed by GWP_MAKE_VERSION
    uint32_t reserved;    // 0; keeps function pointers aligned to 8 bytes on all platforms

    // --- base functions, v0.1 (GWP_CALL on the pointers is omitted here for brevity) ---
    void        (*log)(const GwpPlugin* self, GwpLogLevel level, const char* text); // a line into the game log
    const char* (*addon_id)(const GwpPlugin* self);      // [addon] id of our addon
    const char* (*addon_version)(const GwpPlugin* self); // [addon] version of our addon
    const char* (*addon_dir)(const GwpPlugin* self);     // our addon's folder, where addon.ltx is
    uint32_t    (*engine_build_id)(void);                // the engine build number
    int         (*is_main_thread)(void);                 // whether called from the game logic thread
    int         (*is_debug_log)(void);                   // whether the debug log is on (-addon_debug)

    // --- events, v0.1: event_id, event_subscribe, event_unsubscribe, event_declare, event_emit (events.md) ---
    // --- game objects, v0.1: object_exists, object_section, object_name,
    //     object_position, object_is_alive, actor_id (objects.md) ---
    // --- data in the save, v0.1: save_write, save_read (save.md) ---
    // --- data bus, v0.1: data_set, data_erase, data_get (data.md) ---
    // --- timers, v0.1: timer_start, timer_stop, timer_remaining, game_time_ms, game_time_factor (timers.md) ---
    // --- events: event_subscribe_ex, event_declare_ex, event_schema (events.md) ---
    // --- then the other groups: configs (ini.md), console and profile (console.md), level (level.md),
    //     binders, storage, scheduler and NPC state and others; the field order is in all.md ---

    // --- new functions are added only at the end of the table so old plugins do not break ---
} GwpEngineApi;
```

The group functions are described on their own pages: "[Events](../events/)", "[Game objects](../objects/)", "[Data in the save](../save/)", and others; all groups are in the "[Plugin API reference](../)", and all table fields in order are in the "[Full API list](../all/)".

## log

```c
void log(const GwpPlugin* self, GwpLogLevel level, const char* text);
```

Writes a line to the engine log with the tag `[plugin:<addon id>]`. The text is UTF-8. The function itself does not format: it takes a ready string.

The log is thread-safe: you can call `log` from any thread, including the plugin's own threads and pieces of `task_parallel_for` (tag `@thread any`).

In C++ plugins it is more convenient to use the `gwp::Logger` wrapper from `gwp.hpp`: `log.info("tracked {} npc", count)` with the format string checked at compile time. Details are in "[Formatted log](../logger/)". The direct call is described below; C plugins need it.

| Level | Prefix in the log | When it is output |
|---|---|---|
| `GWP_LOG_DEBUG` | spaces | only with the `-addon_debug` key or after this plugin's [`log_set_level`](#log_set_level)`(GWP_LOG_DEBUG)` |
| `GWP_LOG_INFO` | `*` | always |
| `GWP_LOG_WARNING` | `~` | always |
| `GWP_LOG_ERROR` | `!` | always |

Example:

```cpp
// A simple message. self is the plugin descriptor: by it the engine substitutes the tag [plugin:<addon id>].
api->log(self, GWP_LOG_WARNING, "config not found, using defaults");
// in the log: ~ [plugin:my_first_plugin] config not found, using defaults

// log takes a ready string, there is no printf formatting inside. We format ourselves:
char text[128];
std::snprintf(text, sizeof(text), "tracked %d npc", npc_count);
api->log(self, GWP_LOG_INFO, text);
// in the log: * [plugin:my_first_plugin] tracked 42 npc

// Debug details: they appear in the log only when the game is started with the -addon_debug key,
// so they can stay in the code without cluttering players' logs.
api->log(self, GWP_LOG_DEBUG, "cache rebuilt");
```

## addon_id, addon_version, addon_dir

```c
const char* addon_id(const GwpPlugin* self);      // "my_first_plugin"
const char* addon_version(const GwpPlugin* self); // "0.1.0"
const char* addon_dir(const GwpPlugin* self);     // Windows:     "C:\...\GlobalWar\addons\my_first_plugin\"
                                                  // Linux/macOS: "/home/.../GlobalWar/addons/my_first_plugin/"
```

Information about the addon that owns the plugin, from its `addon.ltx`:

- `addon_id` is the `[addon] id` field;
- `addon_version` is the `[addon] version` field;
- `addon_dir` is the absolute path to the addon folder in UTF-8 with a trailing separator. The plugin uses it to find its files next to the manifest. The separator is native to the OS: `\` on Windows, `/` on Linux and macOS. Do not glue paths by hand with `"\\"`: use `std::filesystem::path` and the `/` operator, as in the example below, and the code works the same on all platforms.

The strings live while the plugin is loaded, so you do not need to copy them. These functions and `engine_build_id` are marked `@thread main` in the header: call them from the main thread.

Example: the plugin reads its data file, which lies next to the manifest.

```cpp
#include <filesystem>
#include <fstream>

// addon_dir returns UTF-8. We cast to const char8_t*: this way std::filesystem::path knows it is UTF-8
// and converts it to an OS path correctly - the code works even when the game path has Cyrillic.
// (std::filesystem::u8path does the same, but is deprecated in C++20 and gives a compiler warning.)
const std::filesystem::path dir(reinterpret_cast<const char8_t*>(api->addon_dir(self)));

// The file is in the addon folder: addons/my_first_plugin/data/settings.txt
// The / operator puts in the OS separator itself - this code works on both Windows and Linux.
std::ifstream file(dir / "data" / "settings.txt");
if (!file)
    api->log(self, GWP_LOG_WARNING, "data/settings.txt not found"); // not an error: we work with default settings
```

## engine_build_id

```c
uint32_t engine_build_id(void);
```

The engine build number, the same as the one printed at the start of the log.

```cpp
// Handy to write to the log at load: a player's log shows at once which engine build the plugin ran with.
char text[64];
std::snprintf(text, sizeof(text), "engine build %u", api->engine_build_id());
api->log(self, GWP_LOG_INFO, text);
```

## is_main_thread

```c
int is_main_thread(void);
```

A nonzero value if called on the game logic thread. This is the process main thread or a worker thread that runs the `GameThread` task (object updates, Lua, ALife) in this frame; all of the plugin's events and callbacks arrive on it. Across the whole Plugin API, "main thread" (`is_main_thread`, `GWP_ERROR_NOT_MAIN_THREAD`, the `@thread main` tag, the message `called outside the main thread`) means exactly the game logic thread, not the process main thread, see "[Threads](../conventions/#threads)". So do not store the thread id at load time to compare with it later: check `is_main_thread()`. Like `is_debug_log` and `log`, it can be called from any thread.

```cpp
// Example: a guard in your own code that may also be called from the plugin's worker thread.
void report_actor(const GwpEngineApi* api, const GwpPlugin* self)
{
    // object_position and almost all engine functions - only from the main thread (tag @thread main).
    // In our own worker thread we do not touch the engine: we write to the log (log is allowed from any thread) and exit,
    // and postpone the request itself into our own queue, which a handler on the main thread will process.
    if (!api->is_main_thread())
    {
        api->log(self, GWP_LOG_DEBUG, "report_actor: not the main thread, postponed");
        return;
    }

    float pos[3] = {};
    if (api->object_position(api->actor_id(), pos)) // 0 - the actor is not online (main menu, loading)
    {
        char text[96];
        std::snprintf(text, sizeof(text), "actor at %.1f %.1f %.1f", pos[0], pos[1], pos[2]);
        api->log(self, GWP_LOG_INFO, text);
    }
}
```

## is_debug_log

```c
int is_debug_log(void);
```

A nonzero value if debug messages (`GWP_LOG_DEBUG`) get into the log, that is, the game is started with the `-addon_debug` key. The value does not change while the game is running. Can be called from any thread.

It is needed so as not to spend time preparing debug text that the engine will discard anyway. `gwp::Logger::debug()` checks this flag itself; directly, the function is useful in C plugins or before expensive data preparation.

```cpp
// Without the check: snprintf always runs, even if the line will not reach the log.
// With the check: when debugging is off, no work is done at all.
if (api->is_debug_log())
{
    char text[256];
    std::snprintf(text, sizeof(text), "path cache: %zu entries", cache.size());
    api->log(self, GWP_LOG_DEBUG, text);
}
```

`is_debug_log` speaks only of the `-addon_debug` key for the whole game; it does not take into account a level set for one plugin through `log_set_level`.

## log_set_level

```c
GwpResult log_set_level(const GwpPlugin* self, GwpLogLevel min_level);
```

The log threshold of **one** plugin: this plugin's `log` lines with a level below `min_level` are dropped, while the other plugins write as before.

- `GWP_LOG_DEBUG`: the plugin's debug lines go to the log **without** the `-addon_debug` key. This is how a player, at the author's request, turns on a detailed log of one addon (for example, with a plugin console variable) without flooding the log with the lines of all the others.
- `GWP_LOG_WARNING` hides info lines, `GWP_LOG_ERROR` leaves only errors. The set level also applies with `-addon_debug`: with the `GWP_LOG_INFO` threshold, the plugin's debug lines are not output.
- **Errors (`GWP_LOG_ERROR`) are never dropped**: a `min_level` above `GWP_LOG_ERROR` (as well as below `GWP_LOG_DEBUG`) gives `GWP_ERROR_INVALID_ARGUMENT`.
- Without a call, it is as before: `GWP_LOG_DEBUG` with the `-addon_debug` key, otherwise `GWP_LOG_INFO`.
- The level lives until the plugin is unloaded; an instance loaded again (`plugin_reload`) starts at the default level.
- Can be called from any thread (tag `@thread any`).

Codes: `GWP_OK` means the level was set; `GWP_ERROR_INVALID_ARGUMENT` means a wrong `self` or a `min_level` outside `GWP_LOG_DEBUG..GWP_LOG_ERROR`.

To check for it, use `GWP_API_HAS(api, log_set_level)` (see "[Versions and compatibility](../versioning/)"). In C++, `gwp::Logger::set_level` is more convenient (see "[Formatted log](../logger/)").

```cpp
// The plugin creates the console variable my_addon_verbose and uses it to turn on its own debug lines,
// without requiring the player to restart the game with the -addon_debug key (which would turn on debugging of all addons).
void apply_verbose(const GwpEngineApi* api, const GwpPlugin* self)
{
    if (!GWP_API_HAS(api, log_set_level))
        return; // an old engine: debugging only through -addon_debug
    const int verbose = api->cvar_get_int("my_addon_verbose", 0);
    // 1 - this plugin's debug lines are visible; 0 - only info, warning, and error.
    // You cannot return to "the default level" with a call, and the INFO threshold would hide the plugin's debugging even with
    // -addon_debug, so at 0 we take the key into account ourselves through is_debug_log.
    // Errors get into the log at any level.
    const bool debug = verbose != 0 || api->is_debug_log() != 0;
    api->log_set_level(self, debug ? GWP_LOG_DEBUG : GWP_LOG_INFO);
}
```
