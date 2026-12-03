---
title: "Plugin API: console and profile"
description: "The group gives a plugin three things: read engine console variables, create its own variables (the player changes them in the console, values are stored in appdata/plugins.ltx), run…"
sidebar:
  label: "Console and profile"
  order: 51
importedUpdated: 2026-11-20
---

The group is available since version **0.1**.

The group gives a plugin three things: read engine console variables, create its own variables (the player changes them in the console, values are stored in `appdata/plugins.ltx`), run console commands, and measure its own time in the shared profiler report.

## Reading variables

```c
int      cvar_exists(const char* name);
int      cvar_get_int(const char* name, int def);
double   cvar_get_float(const char* name, double def);
uint32_t cvar_get_string(const char* name, char* out, uint32_t size);
```

You can read **any** engine variable: render settings (`r__geometry_lod`), NPC performance (`npc_perf_*`), game ones (`g_god`). If the variable does not exist, `def` is returned — so the plugin also works on an engine build where the variable does not exist yet or no longer exists.

`cvar_get_string` **copies** the value into the caller's buffer and returns the length it needs (0 — no such variable). It is a copy, not a pointer: the engine returns the value through a shared static buffer that the next request overwrites.

Off the main thread, the read functions return `def` (`cvar_exists` and `cvar_get_string` — 0) and write `! [console] <function> called outside the main thread, ignored` to the log.

Types: numeric console variables — integer, flag (0/1), and floating-point — are read by both functions, and a number of the other kind is converted. `cvar_get_float` returns an integer as is; `cvar_get_int` drops the fractional part of a floating-point value (toward zero, like a C cast), and a value that does not fit in `int`, as well as NaN, gives `def`. For a non-numeric variable (a token, a string, an action command) both functions return `def`, not garbage; `cvar_get_string` gives its value as text.

## The plugin's own variables

```c
GwpResult cvar_register_int  (const GwpPlugin* self, const char* name, int def, int min, int max);
GwpResult cvar_register_float(const GwpPlugin* self, const char* name, double def, double min, double max);
GwpResult cvar_set_int  (const GwpPlugin* self, const char* name, int value);
GwpResult cvar_set_float(const GwpPlugin* self, const char* name, double value);
```

- The name must start with the **addon id and an underscore**: the addon `my_addon` creates `my_addon_enabled`, `my_addon_distance`. Otherwise — `GWP_ERROR_ACCESS_DENIED` and a message in the log. This way the variables of two addons do not collide, and the engine knows what to remove together with the addon.
- The **engine** stores the value, not the plugin. So rebuilding the plugin library leaves no reference to unloaded memory in the console, and the variable's value survives a plugin reload.
- Registering the same variable again by the same plugin changes nothing and returns `GWP_OK`: the value the player managed to set is kept. When a plugin unloads (exit, crash, `plugin_reload`), its variables leave the console, but the values stay in `appdata/plugins.ltx`: the plugin loaded again registers the variables again and gets the values the player set.
- A variable is owned by the addon that created it, and the prefix alone is not enough: the addon `gw` passes the prefix check for `gw_npc_debug_shadow` of the addon `gw_npc`. Registering or `cvar_set_*` on someone else's variable gives `GWP_ERROR_ACCESS_DENIED` and `! [plugin:<id>] <function>('<name>'): the variable belongs to addon '<owner>'` in the log.
- A name belongs to the addon with the longest matching id even before its plugin loads: if the addon `gw_npc` is installed, the addon `gw` will not create `gw_npc_*`, even when the `gw_npc` plugin failed to load or is disabled. Then — `GWP_ERROR_ACCESS_DENIED` and `! [plugin:<id>] <function>('<name>'): the name belongs to addon '<owner>'` in the log.
- The variable goes into the console autocomplete list. Its value survives a game restart: the engine stores it in `appdata/plugins.ltx`, not in `user.ltx` (see "[Where values are stored](#where-values-are-stored-pluginsltx)"). Registration immediately gets the saved value if there is one, and `def` only if there is no value or it does not fit.
- `cvar_set_*` changes the value of your own variable from code; a plugin cannot change other people's variables (there is `console_execute` for that).

| Return value | When |
|---|---|
| `GWP_OK` | the variable was created (or already existed) |
| `GWP_ERROR_ACCESS_DENIED` | the name does not start with `<addon id>_` (log: `! [plugin:<id>] <function>('<name>'): the name of a console variable must start with '<id>_'`), the name belongs to another installed addon, or another addon created the variable |
| `GWP_ERROR_INVALID_ARGUMENT` | an empty or too long (128 bytes or more) name, `min > max`, `def` out of bounds; the name is taken by an engine command (the addon id `hud`, `ai`, `r2`… matched an engine prefix); re-registration with a different type; for `cvar_set_*` — a variable of a different type (`cvar_set_int` on a floating-point one, `cvar_set_float` on an integer one), a value outside `[min, max]` or not a number (NaN, infinity) |
| `GWP_ERROR_INVALID_STATE` | there is no console yet (or no longer) — for registering a new variable |
| `GWP_ERROR_NOT_FOUND` | for `cvar_set_*` — no plugin created such a variable |
| `GWP_ERROR_NOT_MAIN_THREAD` | the call is not from the main thread |

### Where values are stored: plugins.ltx

The engine stores the variable values of all plugins in one file, `appdata/plugins.ltx`. `user.ltx` is not suitable for this: the engine executes it at start, before loading plugins, and writes it on exit, after unloading them.

The format is the same as `user.ltx` — one line per variable, lines in alphabetical order:

```
gw_npc_debug_shadow 1
gw_npc_state_mgr_idle_skip_ms 1500
gw_sample_config_interval 5.
```

How the engine works with it:

- **Reading** — once at start, before the first plugin loads. If the file exists but did not open — `! [console] cannot open '<path>': plugin variables start with their defaults` goes to the log, and the engine does not overwrite it afterward, so as not to lose the player's values.
- **A variable's value** is taken when it is registered (`cvar_register_*`), whenever that happens: when the plugin loads or later, for example in `on_game_start`. The order: the line from `plugins.ltx`, otherwise the line from `user.ltx` if the player once typed it there by hand (it moves to `plugins.ltx` and disappears from `user.ltx`), otherwise `def`.
- **The value does not fit** (not a number of the required type or outside `[min, max]`) — `! [console] plugins.ltx: the saved value '<value>' of '<name>' is not an integer in [<min>, <max>], the default is used` goes to the log (for a floating-point variable — `is not a number`; for a value from `user.ltx` the line starts with `user.ltx:`), the variable gets `def`, and `def` goes into the file at the next write.
- **Writing** — at the end of the frame in which at least one variable changed (from the console, through `cvar_set_*`, by the `console_execute` command), and when plugins unload. The value is not lost even if the game crashed right after the change.
- **Lines without a variable** — the addon is removed, disabled, failed to load, or has not created the variable yet — are left alone by the engine: they stay in the file and are rewritten as is. You can delete an extra line by hand while the game is closed; a deleted file means all variables have default values.
- **A malformed line** (not `name value`, several values, invalid characters in the name, longer than 512 bytes) is discarded with a log message and is no longer written to the file.
- **Floating-point precision.** The value is written the way the console prints it: five digits after the decimal point, trailing zeros trimmed (`0.5`, `100.`); a number smaller than `0.00001` becomes zero. `user.ltx` behaves the same way.
- **A read-only file** (the check exists only on Windows) is not overwritten by the engine: once `~ [console] '<path>' is read-only: the values of plugin variables are not saved`, and changes live until exit. Another write error (the file is busy) is logged once (`! [console] cannot write '<path>': the values of plugin variables are not saved`), and the write is retried once a second and once more on exit.

Do not execute the file with the `cfg_load plugins` command: the console will remember names that are unknown at that moment and write them to `user.ltx`. Engine variables (`npc_perf_*`, `gw_event_*`, and others) still live in `user.ltx`.

The console command `plugin_cvar_list` prints the plugin variables — name, value, addon, where the value came from (`plugins.ltx`, `user.ltx`, or `default`) — and the file lines without a variable.

### A single-session variable

**The Plugin API has no "do not save" flag**: any plugin variable goes into `plugins.ltx`, and registration on the next launch (and after `plugin_reload`) gets the saved value. For ordinary settings, this is what you want. For emergency switches and verification modes it is not: the player or developer turned on a heavy check or a fallback path for one run, and it quietly stayed on for all following launches and eats frame time.

The plugin itself returns such a variable to its default right after registration and writes a log line about it. A value entered in this session holds until the plugin unloads; `plugin_reload` registers the variable again and also returns it to the default. The example below is self-contained.

```cpp
#include <gwp/gwp.hpp>

// Registers an integer variable whose non-default value lives for one session.
// Call from the main thread, from on_init (or later, wherever the plugin registers its variables).
inline void register_session_cvar(const GwpEngineApi* api, const GwpPlugin* self, gwp::Logger& log,
    const char* name, int def, int min, int max)
{
    // The variable already exists - another module of this same plugin created it in this load: do not touch
    // the value the player may have managed to set
    if (api->cvar_exists(name))
        return;
    // Registration immediately returns the value from plugins.ltx, if one is saved there
    if (api->cvar_register_int(self, name, def, min, max) != GWP_OK)
        return;
    const int saved = api->cvar_get_int(name, def);
    if (saved == def)
        return; // the default (or nothing) is saved: nothing to do
    // A value from the last session: return the default. cvar_set_int also writes the file
    // (at the end of the frame), so on the next launch the default comes from there
    if (api->cvar_set_int(self, name, def) == GWP_OK)
        log.info("{} {} from plugins.ltx is a value of the last session: back to the default {}", name, saved, def);
    else
        log.warn("{} {} from plugins.ltx: cvar_set_int failed, the value stays", name, saved);
}

// In the plugin's on_init:
//     register_session_cvar(api(), self(), log(), "my_addon_verify", 0, 0, 1); // verification mode
//     register_session_cvar(api(), self(), log(), "my_addon_native", 1, 0, 1); // 0 - fallback path
```

It is worth writing the log line: without it you cannot see why a mode that was on last time turned off. Do not register ordinary settings (range, frequency, "enable the feature") this way — the player sets them once and expects them to be saved.

### String variables

```c
#define GWP_CVAR_STRING_MAX 255u
GwpResult cvar_register_string(const GwpPlugin* self, const char* name, const char* def);
GwpResult cvar_set_string     (const GwpPlugin* self, const char* name, const char* value);
```

A console string variable (like the engine's `CCC_String`): a file name, a mode as a word, a comma-separated list. The rules for the name, owner, and storage are the same as for numeric ones (see above): the name starts with `<addon id>_`, the engine stores the value and writes it to `appdata/plugins.ltx`, and it is read through `cvar_get_string`.

- `def` — the first value: one line, no longer than `GWP_CVAR_STRING_MAX` (255) bytes without the terminating zero; `NULL` — an empty string.
- In `plugins.ltx` the value is **the whole rest of the line** after the name, so spaces inside the value are kept (`my_addon_greeting Привет, сталкер`).
- **An empty value is not written to the file**: there is no line for such a variable in `plugins.ltx`, and on the next launch registration returns `def`. If an empty string is a meaningful value different from `def`, create a word for it (`none`, `off`).
- A saved value longer than 255 bytes — `! [console] plugins.ltx: the saved value of '<name>' is not one line of at most 255 bytes, the default is used` goes to the log, and the variable gets `def`.
- Re-registration by the same plugin (after `plugin_reload`) returns `GWP_OK` and keeps the value.
- `cvar_set_string` changes only a string variable of this plugin; the value is checked the same way as `def`.

| Return value | When |
|---|---|
| `GWP_OK` | the variable was created (or already existed) / the value was written |
| `GWP_ERROR_ACCESS_DENIED` | the name has no `<addon id>_` prefix, or the name or variable belongs to another addon (as with numeric ones) |
| `GWP_ERROR_INVALID_ARGUMENT` | an empty or long (128 bytes or more) name; a value longer than 255 bytes or with a line break; a variable with this name is already numeric; the name is taken by an engine command; `cvar_set_string` on a numeric variable |
| `GWP_ERROR_INVALID_STATE` | there is no console yet — for registration |
| `GWP_ERROR_NOT_FOUND` | for `cvar_set_string` — no plugin created such a variable |
| `GWP_ERROR_NOT_MAIN_THREAD` | the call is not from the main thread |

```cpp
// The plugin keeps a settings profile name in the console: the player types "my_addon_profile hard",
// and the value survives a game restart (appdata/plugins.ltx).
GwpResult on_init() override
{
    // String variables appeared in the same step as task_async: an old engine does not have them.
    if (GWP_API_HAS(api(), task_async))
        api()->cvar_register_string(self(), "my_addon_profile", "normal");
    return GWP_OK;
}

std::string profile() const
{
    // cvar_get_string copies the value: a buffer of GWP_CVAR_STRING_MAX bytes plus a zero is always enough.
    char value[GWP_CVAR_STRING_MAX + 1] = {};
    if (api()->cvar_get_string("my_addon_profile", value, sizeof(value)) == 0)
        return "normal"; // no such variable (old engine): the default value
    // The engine does not write an empty string to plugins.ltx - after a restart "normal" comes back.
    // So an empty value is treated as the default here too.
    return value[0] ? value : "normal";
}
```

## Running commands

```c
GwpResult console_execute(const GwpPlugin* self, const char* command);
GwpResult console_execute_deferred(const GwpPlugin* self, const char* command);
```

Executes a line the same way as if it were typed into the console: `"g_god 1"`, `"save my_save"`, `"r__geometry_lod 0.7"`.

An empty command or one longer than 511 bytes gives `GWP_ERROR_INVALID_ARGUMENT`, a call not from the main thread gives `GWP_ERROR_NOT_MAIN_THREAD`, and `console_execute` before the console is created gives `GWP_ERROR_INVALID_STATE`. With the `-addon_debug` key, `console_execute` writes every command to the log: `  [plugin:<id>] console: <command>`.

**The difference between them is the moment of execution.** `console_execute` executes the command **inside your call**. For commands that destroy the level (`quit`, `disconnect`, `load`, `start`, `main_menu`, `g_restart`), this is dangerous: the objects, events, and data you are working with disappear right in the middle of your handler. `console_execute_deferred` puts the command into a queue that runs **at the end of the frame**, when the handlers have already finished.

The rule: a command that changes a setting can run immediately; a command that changes the game state (load, exit, level restart) only through `console_execute_deferred`.

The queue runs in order; a command queued from another command runs in the next frame.

### Custom console commands

```c
typedef void (*GwpConsoleCommandFn)(void* user, const char* args);
GwpResult console_command_register  (const GwpPlugin* self, const char* name, GwpConsoleCommandFn fn,
                                     void* user, const char* help);
GwpResult console_command_unregister(const GwpPlugin* self, const char* name);
```

A plugin's action command: the player types it in the console (or `console_execute` runs it), and the engine calls `fn(user, args)` on the main thread. `args` is the text after the name without spaces at the edges (`""` if there are no arguments), valid only during the call; the case of the arguments is not changed. How to parse the arguments is up to the plugin.

- **Name** — by the variable rule: it starts with `<addon id>_`, and another addon's name gives `GWP_ERROR_ACCESS_DENIED`. A name that already exists in the console (an engine command or variable, your own variable, your own command) gives `GWP_ERROR_INVALID_ARGUMENT`.
- **`help`** — a string for the console help, copied (truncated to 255 bytes); `NULL` — no help, and the console shows `(a command of a plugin)`.
- **Lifetime.** The command leaves the console together with the plugin (unload, `plugin_reload`, crash) and on `console_command_unregister`. The command has no value, and it is not written to `user.ltx` or `plugins.ltx`. After `plugin_reload` the plugin registers the command again in `on_init`.
- **A crash in `fn`** stops the plugin, like a crash in an event handler.
- `console_command_unregister` can also be called from the command itself: the engine removes it after `fn` returns.

| Return value | When |
|---|---|
| `GWP_OK` | the command was created / removed |
| `GWP_ERROR_ACCESS_DENIED` | the name has no `<addon id>_` prefix or is another addon's name |
| `GWP_ERROR_INVALID_ARGUMENT` | an empty or long (128 bytes or more) name, `fn == NULL`, the name in the console is already taken |
| `GWP_ERROR_INVALID_STATE` | there is no console yet |
| `GWP_ERROR_NOT_FOUND` | for `console_command_unregister` — this plugin has no such command |
| `GWP_ERROR_NOT_MAIN_THREAD` | the call is not from the main thread |

```cpp
class DumpPlugin : public gwp::Plugin
{
    GwpResult on_init() override
    {
        // Commands appeared in the same step as task_async: on an old engine we just live without the command.
        if (!GWP_API_HAS(api(), task_async))
            return GWP_OK;
        // fn is a plain C function, so we pass this through user and take it back in the handler.
        // The player sees help in the console help.
        api()->console_command_register(self(), "my_addon_dump", &DumpPlugin::on_dump, this,
            "my_addon_dump [npc|all] - print the state of the addon to the log");
        return GWP_OK;
        // There is no need to remove the command in on_unload: the engine removes it together with the plugin.
    }

    static void GWP_CALL on_dump(void* user, const char* args)
    {
        auto* self = static_cast<DumpPlugin*>(user);
        // args has no spaces at the edges; "" - the player typed the command without arguments.
        const std::string_view what = (args[0] != '\0') ? args : "all";
        if (what != "npc" && what != "all")
        {
            self->log().warn("my_addon_dump: unknown argument '{}', use npc or all", what);
            return;
        }
        self->log().info("my_addon_dump {}: ...", what); // your own state output
    }
};
```

## Profiling

```c
uint32_t profile_stage(const GwpPlugin* self, const char* name);
void     profile_add(uint32_t stage, uint64_t ticks);
uint64_t profile_ticks(void);
```

The plugin creates its own **stage** and adds measured time to it. Plugin stages are printed in the same report as engine stages when the game runs with the `-npc_cpp_profile` key:

```
* npc_cpp_profile top=20 interval=5000ms
*   StalkerPlannerSolve total=412.30ms calls=18422 avg=22.38us max=310.00us
*   ...
*   plugin:my_addon.read_config total=3.12ms calls=240 avg=13.00us
```

- `profile_stage` returns **0** if the profiler is off. This is a cheap check: the plugin uses it to skip both the measurement and the `profile_add` call.
- The stage name in the report is `<addon id>.<name>`. A repeated call with the same name returns the same number, including after a plugin reload: the stage keeps its number until the game exits.
- There are at most **1024** stages for the whole game: this is a fixed-size array, and numbers are not freed. Over the limit, `profile_stage` returns 0 and writes `! [console] profile_stage: more than 1024 profiling stages, '<id>.<name>' is not registered`. A name 128 bytes or longer also gives 0.
- `profile_ticks()` is the engine's high-resolution counter (`SDL_GetPerformanceCounter`, frequency `CPU::qpc_freq`); the difference of two values gives `ticks` for `profile_add`. The report itself converts units to milliseconds and microseconds.
- Counters are reset at every print (once every 5 seconds), so the report shows the time for the last interval.
- `profile_add` and `profile_ticks` can be called **from any thread**: the counters are atomic, and stages live in an array that is not moved or freed, so the plugin can measure its background work too. Besides them, only `profile_zone_begin` / `profile_zone_text` / `profile_zone_end` can be called from any thread (see below). `profile_stage` creates a stage and is called only from the main thread (from another thread it returns 0). `profile_add` with number 0 or with a stage that was not created does nothing.

### Counters without time

`profile_add(stage, 0)` is a call without time: the plugin uses it to count events (how many times the fallback path fired, how many mismatches a check found, how many objects were skipped). A stage that had calls during the interval but whose time is zero is printed as a counter:

```
*   plugin:my_addon.verify_mismatch count=3
```

There is no line if there were no calls during the interval. Do not mix time measurements and a counter in one stage: if a stage has at least one non-zero measurement, it is printed as time (`total=... calls=... avg=...`), and `calls` includes the calls without time — the average is understated. Create a separate stage for a counter.

```cpp
// Two stages: the update time and a counter of returns to the fallback path
m_update_stage = api()->profile_stage(self(), "update");            // total / calls / avg
m_fallback_stage = api()->profile_stage(self(), "update/fallback"); // count=N
...
if (!native_path_ok)
    api()->profile_add(m_fallback_stage, 0); // counter only: 0 ticks
```

### ALife update peaks

With the `-npc_cpp_profile` key the engine additionally catches long ALife updates: if one update lasted longer than the threshold `-alife_peak_ms N` (whole ms, 5 by default), a line `- alife peak: total=...mks ...` goes to the log with the parts of the update, the most expensive object, and the five most expensive stages of that update. The time of plugin stages (`profile_add`) spent inside this update on the same thread — for example, in the handler of the offline update hook ("[Server objects](../alife/#offline-update-hook-alife_update_hook_)") — also gets into the top under the name `plugin:<addon id>.<name>`. Stages are nested: the time of a plugin stage is also part of the time of the engine stage that called it.

### Zones in Tracy

```c
GwpZoneSite profile_zone_site(const GwpPlugin* self, const char* name, const char* file, uint32_t line,
                              uint32_t color);
GwpZone     profile_zone_begin(GwpZoneSite site);
void        profile_zone_text(GwpZone zone, const char* text, uint32_t length);
void        profile_zone_end(GwpZone zone);
```

The stages above give sums every 5 seconds. Zones show every pass through plugin code on the Tracy Profiler timeline, next to engine zones: you can see which engine zone the call came from, how long it lasted, and what was inside.

- A **site** (`GwpZoneSite`) is registered once: the name Tracy will show, the file and line, and the color `0xRRGGBB` (0 — default). Instead of the function name, Tracy shows the addon id. The strings are copied and kept until the game ends, so the number of sites must be fixed — do not register a site on every call (the limit is 4096 for the whole game). Re-registering the same site (the same name, file, line, color, and addon — this happens after `plugin_reload` or a restart after a crash) returns the previous number, so reloads do not use up the limit. Over the limit — 0 and `! [console] profile_zone_site: more than 4096 zone sites, '<name>' of addon '<id>' is not registered` in the log. Off the main thread, `profile_zone_site` returns 0.
- A **zone** (`GwpZone`) is one pass: `profile_zone_begin` at the start, `profile_zone_end` at the end, **on the same thread** and in the reverse order of opening. `profile_zone_text` adds text to the zone — an object id, a count.
- If the engine is built without Tracy, `profile_zone_site` returns 0 (`GWP_INVALID_ZONE_SITE`), and the other functions do nothing. You do not need to check this separately.
- Types: `GwpZoneSite` is `uint32_t`, `GwpZone` is `uint64_t`. The constant `GWP_INVALID_ZONE_SITE` is `0`, "no site": `profile_zone_site` answers this on refusal, and with such a site `gwp::Zone` does nothing.

In C++ the `gwp::Zone` class and the `GWP_ZONE` macro from `gwp.hpp` are more convenient: the macro registers the site on the first pass (a function static variable), and the zone is closed in the destructor.

```cpp
bool NpcVsHeli::evaluate(GwpObjectId npc)
{
    GWP_ZONE(m_api, m_self, zone, "npc_vs_heli/evaluate"); // a zone until the end of the function
    zone.text_number(npc);                                  // the NPC id next to the zone
    ...
}
```

A site with its own color goes through `gwp::Zone::site` directly:

```cpp
static const GwpZoneSite site = gwp::Zone::site(api(), self(), "my/lua_part", __FILE__, __LINE__, 0xE08030);
const gwp::Zone zone(api(), site);
```

Members of `gwp::Zone` (the class is compiled into the plugin):

| Member | Thread | Description |
|---|---|---|
| `static GwpZoneSite site(api, self, name, file, line, color = 0)` | main | register a site (`profile_zone_site`); an engine without zone functions gives `GWP_INVALID_ZONE_SITE`. `GWP_ZONE` stores the result in a function static variable |
| `Zone(api, site)` | any | begin a zone of the site `site` (`profile_zone_begin`); with `GWP_INVALID_ZONE_SITE` or an engine without zone functions the object is empty and does nothing |
| `~Zone()` | any | end the zone (`profile_zone_end`) — on the same thread where it began |
| `text(std::string_view value)` | any | text next to the zone (`profile_zone_text`): a name, a state |
| `text_number(uint64_t value)` | any | a number as the zone text: an object id, a count |

`gwp::Zone` cannot be copied (the copy constructor and `operator=` are deleted): one zone, one closing. The macro `GWP_ZONE(api, self, var, name)` declares a variable `var` of type `gwp::Zone` until the end of the block; `api` and `self` must be the same on every pass (which they are inside one plugin).

The official plugin `gw_npc` is instrumented this way: the zones `npc_vs_heli/evaluate`, `compute`, `enemy`, `heli_search`, `lua_conditions`.

## Differences from Lua

| | Lua | Plugin API |
|---|---|---|
| reading a variable | `get_console():get_integer("name")` (no default value) | `cvar_get_int("name", def)` |
| no such variable | returns 0 | returns `def` |
| own variables | not possible (only mod options in `axr_options.ltx`) | `cvar_register_int/float` with the addon prefix |
| running a command | `get_console():execute("...")` and `get_console():execute_deferred("...")` | `console_execute` and `console_execute_deferred` |
| profiling | `-npc_update_profile` by events | your own stage in the `-npc_cpp_profile` report |

## Example

```cpp
#include <gwp/gwp.hpp>

class SamplePlugin : public gwp::Plugin
{
    GwpResult on_init() override
    {
        // Own variables: the name starts with the addon id, the engine stores the value.
        api()->cvar_register_int(self(), "my_addon_enabled", 1, 0, 1);
        api()->cvar_register_float(self(), "my_addon_radius", 30.0, 1.0, 200.0);

        // A profile stage; 0 if the game runs without -npc_cpp_profile.
        m_stage = api()->profile_stage(self(), "update");

        subscribe("level_on_frame", [this](const gwp::EventView&) { update(); });
        return GWP_OK;
    }

    void update()
    {
        if (api()->cvar_get_int("my_addon_enabled", 1) == 0)
            return;

        const uint64_t started = m_stage ? api()->profile_ticks() : 0;

        const double radius = api()->cvar_get_float("my_addon_radius", 30.0);
        // ... the plugin's work ...

        // An engine variable is read the same way as your own.
        if (api()->cvar_get_int("npc_perf_binder_far_interval_ms", 0) > 1000)
            log().debug("binder update is throttled hard, radius {:.1f}", radius);

        if (m_stage)
            api()->profile_add(m_stage, api()->profile_ticks() - started);
    }

    void on_hotkey()
    {
        // The command changes only a setting - it can run immediately.
        api()->console_execute(self(), "r__geometry_lod 0.5");
        // The command destroys the level - only at the end of the frame.
        api()->console_execute_deferred(self(), "main_menu on");
    }

    uint32_t m_stage = 0;
};

GWP_DEFINE_PLUGIN(SamplePlugin)
```

A ready sample addon is `GlobalWar/addons/examples/gw_sample_config`. It has a self-test: set `gw_sample_config_selftest 1` in the console, load a save — the log will show that after `console_execute` the value is already new, and after `console_execute_deferred` it is still old (the command runs at the end of the frame).

## Group functions

| Function | Thread | Description |
|---|---|---|
| `cvar_exists(name)` | main | whether such a variable exists |
| `cvar_get_int(name, def)` | main | integer value or `def` |
| `cvar_get_float(name, def)` | main | floating-point value or `def` |
| `cvar_get_string(name, out, size)` | main | a copy of the value; returns the needed length |
| `cvar_register_int(self, name, def, min, max)` | main | create your own integer variable; the value comes from `appdata/plugins.ltx` if saved |
| `cvar_register_float(self, name, def, min, max)` | main | create your own floating-point variable; the value comes from `appdata/plugins.ltx` if saved |
| `cvar_set_int(self, name, value)` | main | change your own integer variable |
| `cvar_set_float(self, name, value)` | main | change your own floating-point variable |
| `console_execute(self, command)` | main | run a command immediately |
| `console_execute_deferred(self, command)` | main | run a command at the end of the frame |
| `cvar_register_string(self, name, def)` | main | create your own string variable (up to 255 bytes); an empty value is not written to `plugins.ltx` |
| `cvar_set_string(self, name, value)` | main | change your own string variable |
| `console_command_register(self, name, fn, user, help)` | main | create your own console command; leaves together with the plugin |
| `console_command_unregister(self, name)` | main | remove your own console command |
| `profile_stage(self, name)` | main | the number of your own profile stage; 0 — the profiler is off |
| `profile_add(stage, ticks)` | any | add time to a stage |
| `profile_ticks()` | any | a tick counter for measuring |
| `profile_zone_site(self, name, file, line, color)` | main | register a site for Tracy zones; 0 — an engine without Tracy |
| `profile_zone_begin(site)` | any | begin a zone |
| `profile_zone_text(zone, text, length)` | any | zone text |
| `profile_zone_end(zone)` | any | end a zone (on the same thread) |

The functions are in `GwpEngineApi`, version 0.1. Check for their presence like this: variables (numeric), the `console_execute*` commands, and stages — `GWP_API_HAS(api, profile_ticks)`; Tracy zones — `GWP_API_HAS(api, profile_zone_end)` (this is what `gwp::Zone` checks); string variables and console commands (`cvar_register_string`, `cvar_set_string`, `console_command_register`, `console_command_unregister`) — `GWP_API_HAS(api, task_async)` (a step of the plugin group, see "[Versions and compatibility](../versioning/)").
