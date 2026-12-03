---
title: "Plugin API: configs"
description: "The group lets a plugin read ltx configs: system.ltx with all weapon, mutant, and item sections, and the addon's own files. This is the same data source as in Lua…"
sidebar:
  label: "Configs"
  order: 50
importedUpdated: 2026-11-18
---

The group is available since version **0.1**.

The group lets a plugin read `ltx` configs: `system.ltx` with all weapon, mutant, and item sections, and the addon's own files. This is the same data source as in Lua (`system_ini()`, `ini_file()`), but it is read **by section handles**, not by names.

## Why handles

One read by name inside the engine is a copy of the section name to lowercase, a binary search over all sections of the file, and a binary search over the section's lines. The engine has no cache: this search repeats on every request (the file itself sits in memory and is not reread from disk).

A section handle is obtained **once**, and after that reading goes straight to the needed section: the name copy and the first search are gone. For code that reads settings in a loop (per NPC, per item, every frame), this is the main difference from the Lua path.

```c
/* like this - once at start */
GwpIniSection weapon = api->ini_section(api->ini_system(), "wpn_ak74");
/* like this - as many times as you like */
double damage = api->ini_read_number(weapon, "hit_power", 0.0);
```

## Lifetime of handles and strings

Configs can be reloaded right in the game (the Lua function `reload_system_ini`, the Faction Editor). When this happens, the old config object is destroyed: **all section handles and all strings obtained from the config become invalid**.

- `ini_generation()` returns the config generation number. It changes on every reload.
- The plugin remembers the generation together with the handles and, on seeing a different one, gets the handles again.
- A handle from a previous generation does not cause a crash: reading through it returns the default value, and with the `-addon_debug` key writes `~ [ini] <function>: the section handle is stale (its file was closed or the configs were reloaded), resolve it again` to the log.
- The strings returned by `ini_read_string` and `ini_line_at` point inside the config. They live until the configs are reloaded, and strings of your own file (`ini_open`) also until its `ini_close`; if you need a string longer, copy it.
- A file handle from `ini_open` is not touched by a reload: the file stays open and is not reread, and only the handles of its sections become invalid. Get them again from the same `GwpIni`; to see changes in the file itself, close it and open it again.
- `ini_close` (and unloading the plugin) ends the life of the file handle **and all handles of its sections**. After closing, zero both the file handle and the saved section handles on your side.

A convenient place to reset your handles is the `engine_on_script_start` event or a `ini_generation()` check before a batch of reads.

### Memory for handles

The engine keeps a record for every open file and for every section a handle was issued for. The records are freed:

| what | when it is freed |
|---|---|
| a file from `ini_open` and the handles of its sections | `ini_close` of this file or unloading the plugin |
| the section handles of all files, including `system.ltx` | a config reload (`ini_generation()` changes) |
| everything else | the end of the game |

A freed record is reused by the next `ini_open` / `ini_section`, so a "open — read sections — close" cycle (for example, in every session) does not accumulate memory. The table grows only up to the number of simultaneously live files and sections.

A handle does not repeat, though: it has the record's reuse number baked in (cyclic, 4096 values). An old handle saved after `ini_close` or a reload will not read a different file or section that took the same record: it behaves as stale (the default value). But do not count on this protection: do not use old handles at all.

The specific value of a handle means nothing (except `0` — "no file" / "no section"): do not compare it with numbers and do not store it between game launches. `ini_system()` returns the same handle for the whole game.

How many records are occupied now is shown by the console command `ini_list`: open files (with the owner and the number of issued section handles), live section handles, and free records.

## Where plugin configs live

**The standard for all native GlobalWar plugins:** a plugin's own configs live in the folder
`gamedata\configs\plugins\<plugin name>\`. The plugin name is `name` from the `[plugin]` section of `addon.ltx` (it is also
the library name). The folder is created right away, even if there is only one file for now: the plugin may get several configs.

```
gamedata\configs\plugins\
    gw_npc\
        relation_guard.ltx      <- the config of the relation_guard part of the gw_npc plugin
    <other plugin>\
        <its configs>.ltx
    coc_treasure_manager.ltx    <- configs of Lua modules in the plugins\ root stay as they are
```

The plugin opens its file by a **relative** path from `$game_config$`, with double backslashes in the C++ string:

```cpp
// configs\plugins\gw_npc\relation_guard.ltx
constexpr const char* kConfigFile = "plugins\\gw_npc\\relation_guard.ltx"; // relative: $game_config$
const GwpIni ini = api()->ini_open(self(), kConfigFile);
```

Rules:

- **The file name has no plugin prefix.** The folder tells whose file it is: `plugins\gw_npc\relation_guard.ltx`, not
  `plugins\gw_npc\gw_npc_relation_guard.ltx`. One file per plugin part or topic.
- **Only your own files.** Configs of the engine and of other systems that the plugin merely reads along with them (`system.ltx`, `alife.ltx`,
  `creatures\game_relations.ltx`, `npc_perf_evaluator_cache.ltx`, the Faction Editor configs) stay in their
  places: the rule is about files that only the plugin reads.
- **Comments in the file are for whoever will tune the numbers.** What each line does, the units (m, s, game
  hours), when the file is reread (at start, on save load, on a command), and what a missing line means. The encoding is
  UTF-8 without BOM.
- **No file or line — the defaults from the code work.** The plugin must not crash or turn itself off because of a
  deleted config; a missing section is worth writing to the log as a warning.
- Reading a file from the addon's own folder (an absolute path through `addon_dir`, see below) is supported by the engine, but the project's plugins
  do not store configs this way: mods and patches edit `gamedata`, not addon folders.

Plugin configs that the mod's Lua scripts read together with the plugin also live in its folder: this is how `gw_eoc` stores
`configs\plugins\gw_eoc\*.ltx`, and Lua opens them by the same path `"plugins\\gw_eoc\\<file>.ltx"`.

## Opening a file

```c
GwpIni ini_system(void);
GwpIni ini_open(const GwpPlugin* self, const char* path);
void   ini_close(const GwpPlugin* self, GwpIni ini);
```

- `ini_system()` — the game's `system.ltx`. You do not need to and must not close it.
- `ini_open()` opens a file for reading only. A **relative** path is looked up in `$game_config$` (as in Lua's `ini_file("my.ltx")`) — this is how the plugin's configs from `configs\plugins\<plugin name>\` are opened (see [above](#where-plugin-configs-live)). An **absolute** path is taken as is — this is how a plugin can read a file from its addon's folder:

```c
std::string path = api->addon_dir(self);   /* the addon folder, with a slash at the end */
path += "settings.ltx";
GwpIni ini = api->ini_open(self, path.c_str());
```

- If the file does not exist, `ini_open` returns `GWP_INVALID_INI` and writes `! [plugin:<id>] ini_open: file '<path>' not found` to the log. A path that is too long (does not fit in the engine's path buffer) also gives `GWP_INVALID_INI` and `! [plugin:<id>] ini_open: the path is longer than <N> characters`. `self == NULL`, `NULL`, or an empty path gives `GWP_INVALID_INI` without a message.
- `ini_close` closes only this plugin's file (`system.ltx`, other people's files, and an already closed handle are quietly skipped). Do not use the section handles of a closed file any more. The engine closes unclosed files itself when the plugin unloads.
- Every `ini_open` parses the file anew and issues a new handle, even for an already open path: if you opened it, close it. Keep a file that is read many times open, rather than opening it for every read.

## Section

```c
GwpIniSection ini_section(GwpIni ini, const char* name);
```

Returns a section handle, or `GWP_INVALID_INI_SECTION` if there is no such section, `name` is empty or longer than 255 characters. The section name is case-insensitive: `"Wpn_AK74"` and `"wpn_ak74"` give the same handle (the engine lowercases section names when parsing the file).

A repeated call with the same name returns **the same** handle (while the file is open and the configs have not been reloaded), so the plugin does not need its own table. Such a call does not create a new record, nor does a request for a nonexistent section.

Section inheritance (`[wpn_ak74]:wpn_base`) is expanded by the engine when the file loads: the section already holds all the lines of its parents, and you do not need to walk the chain.

## Reading values

```c
int         ini_line_exists(GwpIniSection section, const char* line);
const char* ini_read_string(GwpIniSection section, const char* line, const char* def);
double      ini_read_number(GwpIniSection section, const char* line, double def);
int         ini_read_bool  (GwpIniSection section, const char* line, int def);
int         ini_read_vec3  (GwpIniSection section, const char* line, float out_xyz[3]);
```

Each function takes a default value and returns it if there is no section, no line, or the handle is stale. **There are no errors or crashes here** — unlike the Lua methods `ini:r_string`/`ini:r_float`, which abort the game on a missing line.

- Line names are **case-sensitive**: request them as they are written in the ltx (the engine does not lowercase them). Section names, on the contrary, are case-insensitive.
- `ini_read_bool` treats `on`, `yes`, `true`, `1` as true (like the engine's `r_bool`; the case of the value does not matter), and the rest is false. A value longer than 63 characters is false.
- `ini_read_vec3` parses a line of the form `1.0, 2.0, 3.0`; returns 1 on success, 0 if there is no line or fewer than three numbers. Without a line, `out_xyz` is zeroed; if there are fewer than three numbers, it may keep the first components already parsed, and the rest are zeros.
- `ini_read_number` returns `double`; for integer values cast the result yourself. If the line exists but is not a number, `0.0` is returned (parsed like `atof`: the numeric start of the line is taken), not `def`.

## Iterating a section's lines

```c
uint32_t ini_line_count(GwpIniSection section);
int      ini_line_at(GwpIniSection section, uint32_t index, const char** out_name, const char** out_value);
```

They are needed when the line names are not known in advance: lists, mapping tables, your own data formats. `ini_line_at` returns 0 if the index is outside the section or `out_name == NULL` (`out_name` is required). A line without a value (`key` without `=`) gives an empty string in `out_value`; `out_value` can be `NULL` if you only need the names. On `0`, `*out_name` and `*out_value` are `NULL`.

## Differences from Lua

| | Lua | Plugin API |
|---|---|---|
| a missing line | `ini:r_string` aborts the game; `r_string_ex` returns `def` | always `def` |
| addressing | by section and line names every time | a section is resolved to a handle once |
| section name case | lowercased | the same |
| line name case | as in the file | the same |
| cache | the `r_*_ex` wrappers in `_g.script` | addressing by handle; there is no value cache of its own |
| config reload | the cache tables are reset in Lua | `ini_generation()` changes, handles are reissued |
| opening a file | `ini_file("name.ltx")` — in `$game_config$` | `ini_open` — relative in `$game_config$`, absolute as is |

## Example

A plugin reads its own setting and a weapon characteristic, surviving a config reload.

```cpp
#include <gwp/gwp.hpp>

class ConfigPlugin : public gwp::Plugin
{
    GwpResult on_init() override
    {
        subscribe("actor_on_spawn", [this](const gwp::EventView&) { read(); });
        return GWP_OK;
    }

    void on_unload() override
    {
        if (m_ini != GWP_INVALID_INI)
            api()->ini_close(self(), m_ini); // we close our own files ourselves
    }

    void read()
    {
        // The configs could have been reloaded: then the old section handles are invalid.
        const uint32_t generation = api()->ini_generation();
        if (generation != m_generation)
        {
            m_generation = generation;
            // Our own file stays open, its handle is valid: we get only the sections again.
            // (Zeroing m_ini would mean opening the file once more without closing the previous one.)
            m_weapon = GWP_INVALID_INI_SECTION;
            m_settings = GWP_INVALID_INI_SECTION;
        }

        // A system.ltx section: resolve once, read as much as you like.
        if (m_weapon == GWP_INVALID_INI_SECTION)
            m_weapon = api()->ini_section(api()->ini_system(), "wpn_ak74");
        if (m_weapon != GWP_INVALID_INI_SECTION)
            log().info("hit_power = {:.3f}", api()->ini_read_number(m_weapon, "hit_power", 0.0));

        // Our own file. The standard is configs\plugins\<plugin name>\ (see above),
        // a relative path, from $game_config$:
        //   m_ini = api()->ini_open(self(),
        //       "plugins\\gw_sample_config\\settings.ltx");
        // Here, as in the gw_sample_config sample, it is a file next to addon.ltx:
        // the path is absolute, so it is taken as is.
        if (m_ini == GWP_INVALID_INI)
        {
            std::string path = api()->addon_dir(self());
            path += "settings.ltx";
            m_ini = api()->ini_open(self(), path.c_str());
        }
        if (m_settings == GWP_INVALID_INI_SECTION)
            m_settings = api()->ini_section(m_ini, "settings"); // with an invalid ini it returns 0
        if (m_settings != GWP_INVALID_INI_SECTION)
        {
            const int verbose = api()->ini_read_bool(m_settings, "verbose", 0);
            // The string lives until the configs are reloaded: if we need it longer - we copy it.
            const std::string greeting = api()->ini_read_string(m_settings, "greeting", "");
            log().info("verbose = {}, greeting = '{}'", verbose != 0, greeting);
        }
    }

    GwpIni m_ini = GWP_INVALID_INI;
    GwpIniSection m_settings = GWP_INVALID_INI_SECTION;
    GwpIniSection m_weapon = GWP_INVALID_INI_SECTION;
    uint32_t m_generation = 0;
};

GWP_DEFINE_PLUGIN(ConfigPlugin)
```

A ready sample addon is `GlobalWar/addons/examples/gw_sample_config` (plus its `settings.ltx`). The sample keeps the file in the addon folder; for your own plugin take the standard path `gamedata\configs\plugins\<plugin name>\` (see "[Where plugin configs live](#where-plugin-configs-live)"): such a file lies in the addon's `gamedata` and is read through the game's layers, like Lua configs. Addon layers are mounted after plugins load at game start, so read a file from an addon's `gamedata` on the `addons_content_applied` event or in `on_game_start`, not in `on_init` (an absolute path through `addon_dir` is available at once).

## gamedata files: fs_stat, fs_read, fs_list

```c
GwpResult fs_stat(const char* path, uint32_t* out_size, int64_t* out_mtime);
GwpResult fs_read(const char* path, void* out, uint32_t cap, uint32_t* size);
uint32_t  fs_list(const char* folder, const char* mask, uint32_t flags, char* out, uint32_t cap);
```

Reading **any** game data files, not only `ltx`: JSON, tables, binary data. Files are taken from the engine's virtual file system (`$game_data$`) — the game's `gamedata\`, the `.db` archives, and the `gamedata` of active addons, exactly as the engine itself sees them. Read only: there is no writing to `gamedata` (a plugin writes its own files to the game's appdata folder, see [Files in the user profile](../user_data/)).

- **Path** — relative to `gamedata`, folders separated by `\` or `/`: `"configs\\plugins\\my_addon\\cache.json"`. An absolute path, a drive (`c:`), `..`, an alias `$...$`, or an empty path gives `GWP_ERROR_INVALID_ARGUMENT`. Names are UTF-8, the case of Latin letters does not matter.
- **Main thread only**: from another thread `fs_stat` / `fs_read` return `GWP_ERROR_NOT_MAIN_THREAD`, and `fs_list` returns `0`.

**`fs_stat`** — whether the file exists, its size, and its modification time. `out_size` is the size in bytes, `out_mtime` is the modification time, seconds since 1970 UTC; for a file inside an archive whose time is unknown to the engine — `0`. Either `out` can be passed as `NULL`.

**`fs_read`** — the whole file into the `out` buffer, following the `user_data_read` scheme: `*size` always receives the file size (if the file exists). If `cap` was not enough — `GWP_ERROR_INVALID_ARGUMENT` without copying: call again with a buffer of `*size` bytes; `cap == 0` simply asks for the size. Files larger than `GWP_FS_MAX_FILE_SIZE` (64 MiB) are not read.

**`fs_list`** — the names in the folder `folder` (`""` or `NULL` — `gamedata` itself) that match the mask `mask` (`NULL` or `""` — `"*"`; the patterns `*` and `?`, case does not matter; the mask is checked against the last part of the name). The names are sorted and separated by `\n`, folders have `\` at the end. The result is copied into `out` with a terminating zero and truncated to `cap - 1`; the function returns the **full** length of the list (`out = NULL`, `cap = 0` — ask for the length). `0` — nothing there (no folder, an invalid argument, or an unknown bit in `flags`). A list is a pass over the file system index, which takes milliseconds: do not call it every frame.

| `fs_list` flag | Meaning |
|---|---|
| `GWP_FS_LIST_FILES` | files (also the default with no flags) |
| `GWP_FS_LIST_FOLDERS` | folders (the name ends with `\`) |
| `GWP_FS_LIST_RECURSIVE` | and subfolders; names are relative to the requested folder |

Codes:

| Function | Code | When |
|---|---|---|
| `fs_stat` | `GWP_OK` | the file exists |
| | `GWP_ERROR_NOT_FOUND` | there is no file |
| | `GWP_ERROR_INVALID_ARGUMENT` | an invalid path |
| `fs_read` | `GWP_OK` | the file was read, `*size` is its size |
| | `GWP_ERROR_NOT_FOUND` | there is no file |
| | `GWP_ERROR_INVALID_ARGUMENT` | an invalid path, `size == NULL`, `out == NULL` with `cap > 0`, `cap < *size` (nothing was copied) |
| | `GWP_ERROR_NOT_SUPPORTED` | the file is larger than `GWP_FS_MAX_FILE_SIZE` |

### Cache of a parsed file

A plugin that parses its own large data file should not parse it anew on every load: it is enough to compare the size and modification time from `fs_stat` with the remembered ones. `ltx` configs are reloaded by the engine itself — this can be seen from the change of `ini_generation()` (see [Lifetime of handles and strings](#lifetime-of-handles-and-strings)).

```cpp
// The plugin keeps a parsed table from its gamedata file in memory and rereads it
// only if the file changed (a mod edit, a different set of addons).
class TablePlugin : public gwp::Plugin
{
    // The path is relative to gamedata: the file may lie in the game's gamedata, in an archive, or in an addon's gamedata -
    // the engine itself picks the one that won by layers.
    static constexpr const char* kFile = "configs\\plugins\\my_addon\\table.json";

    GwpResult on_init() override
    {
        // fs_* appeared in the same step as task_async: an old engine does not know them.
        if (!GWP_API_HAS(api(), task_async))
            return GWP_ERROR_NOT_SUPPORTED;
        // Addon layers are mounted after plugins load, so we read not in on_init,
        // but when the addons' content is already connected.
        subscribe("addons_content_applied", [this](const gwp::EventView&) { reload_if_changed(); });
        return GWP_OK;
    }

    void reload_if_changed()
    {
        uint32_t size = 0;
        int64_t mtime = 0;
        if (api()->fs_stat(kFile, &size, &mtime) != GWP_OK)
        {
            log().warn("{} not found, defaults are used", kFile); // no file - we work on default values
            return;
        }
        // The size and time are the same - the parsed data is still valid. A file in an archive may have time 0,
        // so we compare both fields, not the time alone.
        if (m_loaded && size == m_size && mtime == m_mtime)
            return;

        // A buffer exactly the size from fs_stat. If the file managed to change and grew,
        // fs_read returns INVALID_ARGUMENT and the new size in size - then we just repeat.
        std::vector<char> data(size);
        GwpResult result = api()->fs_read(kFile, data.data(), size, &size);
        if (result == GWP_ERROR_INVALID_ARGUMENT)
        {
            data.resize(size);
            result = api()->fs_read(kFile, data.data(), size, &size);
        }
        if (result != GWP_OK)
        {
            log().error("fs_read {}: {}", kFile, static_cast<int>(result));
            return;
        }
        data.resize(size);
        parse(data); // our own parsing
        m_size = size;
        m_mtime = mtime;
        m_loaded = true;
    }

    void parse(const std::vector<char>& data) { (void)data; }

    uint32_t m_size = 0;
    int64_t m_mtime = 0;
    bool m_loaded = false;
};
```

A list of a folder's files — for example, all the tables that other addons put there:

```cpp
// First we ask for the length (out = NULL, cap = 0), then copy the whole list in one call.
const char* folder = "configs\\plugins\\my_addon\\tables";
const uint32_t length = api()->fs_list(folder, "*.json", GWP_FS_LIST_FILES, nullptr, 0);
std::string names(length + 1, '\0'); // +1 for the terminating zero
api()->fs_list(folder, "*.json", GWP_FS_LIST_FILES, names.data(), length + 1);
names.resize(length);
// The names are separated by '\n' and given relative to folder: we build the path for fs_read ourselves.
size_t begin = 0;
while (begin < names.size())
{
    size_t end = names.find('\n', begin);
    if (end == std::string::npos)
        end = names.size();
    const std::string path = std::string(folder) + "\\" + names.substr(begin, end - begin);
    log().info("table: {}", path);
    begin = end + 1;
}
```

## Group functions

| Function | Thread | Description |
|---|---|---|
| `ini_system()` | main | `system.ltx`; no need to close |
| `ini_open(self, path)` | main | open a file for reading; a relative path is in `$game_config$` |
| `ini_close(self, ini)` | main | close your own file |
| `ini_generation()` | main | the config generation number; changes on reload |
| `ini_section(ini, name)` | main | a section handle; 0 — there is no section |
| `ini_line_exists(section, line)` | main | whether the line exists |
| `ini_read_string(section, line, def)` | main | a string or `def` |
| `ini_read_number(section, line, def)` | main | a number or `def` |
| `ini_read_bool(section, line, def)` | main | `on/yes/true/1` — true; otherwise false; no line — `def` |
| `ini_read_vec3(section, line, out)` | main | a vector from `x, y, z`; 0 on failure |
| `ini_line_count(section)` | main | the number of lines in a section |
| `ini_line_at(section, index, name, value)` | main | a line by index |
| `fs_stat(path, out_size, out_mtime)` | main | whether a `gamedata` file exists, its size and modification time |
| `fs_read(path, out, cap, size)` | main | a whole `gamedata` file into a buffer (up to 64 MiB) |
| `fs_list(folder, mask, flags, out, cap)` | main | `gamedata` file and folder names by a mask |

The functions are in `GwpEngineApi` since version 0.1. Check for their presence like this: the config group — `GWP_API_HAS(api, ini_line_at)`; `fs_stat`, `fs_read`, `fs_list` — `GWP_API_HAS(api, task_async)` (a step of the plugin group, see "[Versions and compatibility](../versioning/)").
