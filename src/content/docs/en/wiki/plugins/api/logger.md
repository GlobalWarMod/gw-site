---
title: "Plugin API: formatted log (gwp::Logger)"
description: "gwp::Logger is a C++ wrapper over the engine's log function. It formats the message on the plugin side with C++20 std::format and gives the engine a ready string."
sidebar:
  label: "Formatted log"
  order: 42
importedUpdated: 2026-11-18
---

`gwp::Logger` is a C++ wrapper over the engine's `log` function. It formats the message on the plugin side with C++20 `std::format` and gives the engine a ready string.

## Why a wrapper

The engine's `log` function takes only ready text. Without a wrapper you have to write this:

```cpp
char text[128];                                              // a fixed-size buffer: a long string will be truncated
std::snprintf(text, sizeof(text), "tracked %d npc", count);  // %d must match the type of count, otherwise garbage or a crash
api->log(self, GWP_LOG_INFO, text);
```

With the wrapper:

```cpp
log.info("tracked {} npc", count); // the type is substituted itself, the length is not limited
```

What this gives you:

- **The format string is checked at compile time.** A missing argument or a specifier that does not fit the type, and the plugin will not build. A typo will not survive until the game.
- **No length limit** and no buffer needed.
- **Any types without the specifiers** `%d`, `%u`, `%zu`, `%s`: numbers, `std::string`, `std::string_view`, `bool`, your own types through `std::formatter`.
- **The binary interface does not change.** The wrapper is entirely in the header and is compiled into the plugin. The engine sees the same `log` call.
- **Debug messages cost nothing** when debugging is off: the string is not even formatted.

## Including

```cpp
// gwp.hpp includes gwp_api.h, so you do not need to include gwp_api.h separately.
#include <gwp/gwp.hpp>
```

C++20 is required: MSVC 19.29+ (Visual Studio 2019 16.10 and newer, including Visual Studio 2022), GCC 13+, Clang 17+ with libc++. `gw_add_plugin` already enables C++20. Plugins in pure C use `gwp_api.h` and the `log` function directly.

## Usage

```cpp
#include <gwp/gwp.hpp>

namespace
{
// The logger can be kept global: until it is bound to the engine, it silently skips messages.
gwp::Logger g_log;
}

GWP_PLUGIN_INIT
{
    if (api->abi_major != GWP_API_VERSION_MAJOR)
        return GWP_ERROR_VERSION_MISMATCH;

    // Bind the logger to the engine: it remembers the function table and the plugin descriptor.
    g_log.reset(api, self);

    // ... filling out ...

    g_log.info("loaded from {}", api->addon_dir(self)); // * [plugin:my_plugin] loaded from C:\...\my_plugin\
    return GWP_OK;
}

// Anywhere in the plugin:
void on_config_loaded(int entries, double load_ms)
{
    g_log.info("config: {} entries in {:.1f} ms", entries, load_ms); // * [plugin:my_plugin] config: 12 entries in 3.4 ms
    if (entries == 0)
        g_log.warn("config is empty, using defaults");                // ~ [plugin:my_plugin] config is empty, ...
}
```

You can also create a logger locally if that is more convenient: `gwp::Logger log{api, self};`. The object is small: two pointers.

## Format syntax

This is the standard `std::format` syntax. The most useful parts:

```cpp
g_log.info("{}", 42);                 // 42           - any value as is
g_log.info("{} + {} = {}", 1, 2, 3);  // 1 + 2 = 3    - arguments in order
g_log.info("{1} {0}", "a", "b");      // b a          - by argument number
g_log.info("{:.2f}", 3.14159);        // 3.14         - two digits after the point
g_log.info("{:5}|", 7);               //     7|       - width 5, numbers aligned right
g_log.info("{:<5}|", 7);              // 7    |       - align left
g_log.info("{:08.3f}", 3.5);          // 0003.500     - width 8, zeros on the left
g_log.info("{:x} {:#x}", 255, 255);   // ff 0xff      - hexadecimal
g_log.info("{}", true);               // true
g_log.info("{{}}");                   // {}           - curly braces are doubled
```

`const char*` strings from the engine API (`addon_id`, `addon_dir`, and others) are passed as is. Note: `nullptr` instead of a string is an error, as in `printf`.

If the text comes from outside and may contain `{` or `}`, do not make it a format string. Pass it as an argument or with the `write` method:

```cpp
g_log.info("{}", user_text);            // right: the text is an argument
g_log.write(GWP_LOG_INFO, user_text);   // also right: no formatting
// g_log.info(user_text);               // will not build: the format string must be known at compile time
```

## Debug messages

```cpp
// The text is formatted and written only when the game is started with the -addon_debug key.
// Without the key, debug() exits at once: no formatting, no engine call.
g_log.debug("cache rebuilt: {} items", cache.size());

// If preparing the data for the message is itself expensive, check the flag beforehand:
if (g_log.debug_enabled())
{
    const std::string dump = build_expensive_dump(); // runs only in debug
    g_log.debug("state: {}", dump);
}
```

The flag is taken from the engine function `is_debug_log`, see "[Base functions](../core/)". If a level is set through `set_level` (below), it decides.

### One plugin's level: set_level

```cpp
bool set_level(GwpLogLevel level) noexcept;
```

A wrapper over the engine function [`log_set_level`](../core/#log_set_level): the engine drops this plugin's lines with a level below `level`, and the other plugins are not affected.

- `set_level(GWP_LOG_DEBUG)`: the plugin's debug lines are visible **without** the `-addon_debug` key; after the call, this logger's `debug_enabled()` returns `true`, and `debug()` starts formatting.
- `set_level(GWP_LOG_WARNING)` hides `info`, and `set_level(GWP_LOG_ERROR)` also hides `warn`. The set level also applies with `-addon_debug`: after `set_level(GWP_LOG_INFO)` the plugin's debugging is hidden.
- **Errors (`error`) always pass**; a level above `GWP_LOG_ERROR` is not accepted.
- `false` means the engine has no `log_set_level` (the `GWP_API_HAS` check is inside) or the level is outside `GWP_LOG_DEBUG..GWP_LOG_ERROR`; then the default behavior applies.
- The engine keeps the level for the whole plugin, while `debug_enabled()` remembers it only in the `Logger` object through which `set_level` was called. Set the level through the logger you write with (in `gwp::Plugin`, `log()`).
- The level lives until the plugin is unloaded; after `plugin_reload` it is the default again.

```cpp
// In a plugin on gwp::Plugin: the console variable my_addon_verbose turns on a detailed log of only this addon.
// The player does not need the -addon_debug key, which would turn on the debug lines of all plugins at once.
GwpResult on_init() override
{
    api()->cvar_register_int(self(), "my_addon_verbose", 0, 0, 1);
    if (api()->cvar_get_int("my_addon_verbose", 0) != 0)
    {
        // false - an old engine: then a detailed log is only through -addon_debug, and we write about that.
        if (!log().set_level(GWP_LOG_DEBUG))
            log().warn("my_addon_verbose needs a newer engine, use -addon_debug");
    }
    log().debug("verbose log is on"); // visible with my_addon_verbose 1 or with -addon_debug
    return GWP_OK;
}
```

## Class methods

| Method | Description |
|---|---|
| `Logger()` | an empty logger; skips all messages until `reset` is called |
| `Logger(api, self)` | a logger bound to the engine at once |
| `reset(api, self)` | bind or rebind; `reset(nullptr, nullptr)` disconnects |
| `valid()` | whether the logger is bound to the engine |
| `debug_enabled()` | whether debug output is on (`-addon_debug` or `set_level(GWP_LOG_DEBUG)`); can be called from any thread |
| `set_level(level)` | this plugin's log threshold (the engine's `log_set_level`); errors always pass; `false` means the engine has no such function or the level is wrong |
| `debug(fmt, args...)` | level `GWP_LOG_DEBUG`; does not format if debugging is off |
| `info(fmt, args...)` | level `GWP_LOG_INFO`, prefix `*` |
| `warn(fmt, args...)` | level `GWP_LOG_WARNING`, prefix `~` |
| `error(fmt, args...)` | level `GWP_LOG_ERROR`, prefix `!` |
| `print(level, fmt, args...)` | the level is set by a parameter |
| `write(level, text)` | the text as is, without formatting |

All methods are `noexcept`: logging never throws an exception into plugin code. If formatting fails at run time (in practice only out of memory), the log gets the line `gwp::Logger: failed to format a message`. If there was not enough memory for a copy of the text in `write`, `gwp::Logger: out of memory while writing a message` is written with the level `GWP_LOG_ERROR`.

Threads. The engine functions `log` and `is_debug_log` are thread-safe (`@thread any`), and the logger methods make no other engine calls: formatting happens on the plugin side, in the call's own buffer. So all `gwp::Logger` methods (`debug` / `info` / `warn` / `error` / `print` / `write`, constructors, `reset()`, `valid()`, `debug_enabled()`, `set_level()`) are marked `@thread any`: the logger can be called from any thread, including pieces of `task_parallel_for`.

## Format compile errors

An error in a format string looks like this in MSVC:

```
error C7595: 'std::basic_format_string<char,int>::basic_format_string': call to immediate function is not a constant expression
note: see usage of 'std::_You_see_this_error_because_arg_id_is_out_of_range'
```

The line number in the error points to the logger call. The function name in the `note: see usage of` note hints at the cause:

| Note | What is wrong | Example |
|---|---|---|
| `std::_You_see_this_error_because_arg_id_is_out_of_range` | there are more `{}` than arguments | `info("{} {}", 1)` |
| `std::_Throw_format_error` | an error in the format string itself: a specifier does not fit the type or a brace is not closed | `info("{:.2f}", "text")`, `info("value {", 1)` |

A literal curly brace is written doubled: `{{` and `}}`.

Extra arguments that did not get a `{}` are not an error and are simply not output: `info("{}", 1, 2)` will build and write `1`.
