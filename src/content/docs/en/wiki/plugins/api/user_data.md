---
title: "Plugin API: files in the user profile"
description: "The userdata group: addon files outside gamedata and outside saves, each addon in its own folder <root>/addons/<addon id>/."
sidebar:
  label: "Files in the user profile"
  order: 71
importedUpdated: 2026-11-27
---

The `user_data` group: addon files outside `gamedata` and outside saves. Each addon has its own folder `<root>/addons/<addon id>/`. By default the root is the game's appdata folder (`<game folder>\appdata\`, where the logs and saves are), so each copy of the game has its own. The folder is shared by all saves of this copy and by all instances running at the same time. It suits data that must outlive deleted saves: statistics for all playthroughs, per-user addon settings.

Lua addons get the same through `addons.user_data`: "[Addon files (the game's appdata folder)](../../../addons/lua_api/#addon-files-the-games-appdata-folder)". The folder is one: the plugin and the Lua part of one addon see the same files.

| Function | Thread | What it does |
|---|---|---|
| `user_data_dir(self, out, cap)` | any | the absolute path of the addon folder (creates it) |
| `user_data_read(self, name, out, cap, size)` | any | read a whole file |
| `user_data_write(self, name, data, size)` | any | replace a file atomically |
| `user_data_remove(self, name)` | any | delete a file |
| `user_data_list(self, out, cap)` | any | the names of the files in the folder |
| `user_data_lock(self, name, timeout_ms, out_lock)` | any | take a name lock across processes and threads |
| `user_data_unlock(self, lock)` | any | release a lock |

`gwp::Plugin` helpers (all of them any thread):

| Method | What it does |
|---|---|
| `bool has_user_data() const noexcept` | whether the group is in the engine; on an engine without it, the other helpers answer `GWP_ERROR_NOT_SUPPORTED` or an empty result |
| `std::string user_data_dir() const` | the addon folder path (UTF-8, with a trailing separator), the folder is created; an empty string means no folder (the reason is in the engine log) |
| `GwpResult user_data_read(const char* name, std::string& out) const` | the whole file into `out`; `GWP_ERROR_NOT_FOUND` means no file (`out` is empty), otherwise the `user_data_read` codes. It finds out the size itself; if the file grew between calls (another copy of the game), it repeats the read up to 4 times |
| `GwpResult user_data_write(const char* name, std::string_view data) const` | replace a file atomically; data larger than `GWP_USER_DATA_MAX_FILE_SIZE` gives `GWP_ERROR_NOT_SUPPORTED` without calling the engine |
| `GwpResult user_data_remove(const char* name) const` | delete a file; `GWP_ERROR_NOT_FOUND` means no file |
| `std::vector<std::string> user_data_list() const` | file names in alphabetical order; empty means no files or an error (in the engine log) |
| `GwpResult user_data_update(const char* name, F&& fn, uint32_t timeout_ms = GWP_USER_DATA_LOCK_TIMEOUT_DEFAULT) const` | lock → read → `fn` → write → release the lock (see below). `fn(const std::string* old) -> std::optional<std::string>`: `old == nullptr` means the file does not exist yet, `std::nullopt` means leave the file alone. `GWP_ERROR_INVALID_STATE` means the lock was not obtained in time; otherwise the first error code (read, write). `fn` runs on the calling thread under the lock: keep it short; an exception from `fn` releases the lock and goes to the caller |

To check for it, use `GWP_API_HAS(api, user_data_list)` (or `has_user_data()`).

## Where the files are

The engine determines the root: by default it is `$app_data_root$` from `fsgame.ltx`, the game's appdata folder:

| Where | Root | Folder of the addon `my_addon` |
|---|---|---|
| default (all OSes) | `<game folder>\appdata\` | `<game folder>\appdata\addons\my_addon\` |
| the `-user_data <folder>` key | `<folder>` (a relative path is from the game's working folder) | `<folder>/addons/my_addon/` |

Files from the former root (next to the launcher data, `%APPDATA%\com.ruut.stalker\game\`) are not moved automatically: if needed, copy the `addons\<addon id>\` folder by hand.

There are no exceptions: all addons keep their data in this folder. Achievement progress is kept by the base game itself in its own storage outside the Plugin API; a plugin and an addon have no access to it ("[Achievements](../../../addons/achievements/#where-progress-is-stored)").

- The `-user_data` key is for tests (two copies of the game on a shared folder, a clean profile) and portable installs. Put a path with spaces in quotes: `-user_data "D:\GW data"`.
- The engine creates missing folders itself: `user_data_dir`, `user_data_write`, and `user_data_lock` create the addon folder; `read`, `remove`, and `list` do not (without a folder there is simply no file).
- Paths inside are UTF-8; on Windows they go out as wide strings: a path with any name (Cyrillic on English Windows) works.
- The root is written to the log once per launch: `* [addons] user data: the root is <path> ($app_data_root$ of the game)` or `... (-user_data)`. If the file system has no `$app_data_root$`, the log gets `! [addons] user data: no $app_data_root$ in the file system: ...`, and the group's functions answer with an error. Start the game with `-user_data <folder>`.
- A plugin sees only the folder of its own addon: the addon is determined by `self`. A foreign `self` (not a plugin of a known addon) gives `GWP_ERROR_INVALID_ARGUMENT`.
- An addon with the id `core` gets no folder: `core` is the folder of the base game scripts, and the loader does not forbid such an id. For its plugin, `user_data_read`, `_write`, `_lock`, and `_remove` answer `GWP_ERROR_INVALID_ARGUMENT`, and `user_data_dir` and `user_data_list` answer `0`; the Lua part gets `nil, "access_denied"`. In the log, once per launch: `! [addon:core] user_data: the id 'core' is the folder of the scripts of the base - an addon with this id gets no user data (rename the addon)`. The fix is a different id.
- Separating folders protects against mistakes, not against deliberate bypass. A plugin is native code with the rights of the game process, and nothing stops it from reading other files directly. The Lua side determines the owner by the call stack, and it can be bypassed too: "[Addon files (the game's appdata folder)](../../../addons/lua_api/#addon-files-the-games-appdata-folder)". Do not keep secrets there.

## Names and limits

| Rule | Value |
|---|---|
| name characters | `a-z`, `0-9`, `_`, `.`, `-` (lower case only: the same name on Windows and Linux) |
| name length | 1–`GWP_USER_DATA_MAX_NAME` (64) |
| forbidden | a dot at the start or at the end, `..`, the endings `.tmp` and `.lock` (engine files), the Windows device names `con`, `prn`, `aux`, `nul`, `com0`–`com9`, `lpt0`–`lpt9` with any extension |
| file size | up to `GWP_USER_DATA_MAX_FILE_SIZE` (4 MiB); more gives `GWP_ERROR_NOT_SUPPORTED` |
| lock wait | `GWP_USER_DATA_LOCK_TIMEOUT_DEFAULT` (500 ms) for the default helper, no more than `GWP_USER_DATA_LOCK_TIMEOUT_MAX` (10 s) |

A bad name is always `GWP_ERROR_INVALID_ARGUMENT`: there are no path separators in a name, so you cannot leave the addon folder. There are no subfolders.

## Atomic write

`user_data_write` does not write into the file itself. The data goes to a temporary file in the same folder `<name>.<pid>.<n>.tmp`, is flushed to disk, and then replaces the old file in one step: on Windows `MoveFileExW(MOVEFILE_REPLACE_EXISTING | MOVEFILE_WRITE_THROUGH)`, on Linux and macOS `rename` and `fsync` of the folder. A reader, another copy of the game, a crash, or a power loss sees the old file or the new one, but not a part.

- A temporary file left after a crash that is older than a day is deleted at the first access to the addon folder in a launch (`~ [addon:<id>] user_data: removed <file>, left by a write that did not finish`).
- A reader opens the file with shared write and delete access, so it does not delay a replacement from another copy of the game. If another program (antivirus, indexer) holds the file for a moment, the replacement is retried several times.
- A write flushes data to disk, which takes milliseconds. Do not write the file every frame or on every event: accumulate changes in memory and flush them rarely (once a minute, on a save, on an important event).

## Lock: read, merge, write

Two copies of the game can read a file at the same time, each change its own copy, and write: then one change is lost. For "read, change, write", take a name lock:

- `user_data_lock` waits up to `timeout_ms` and returns a lock descriptor. While one holder has the lock (another process, another thread, the Lua of the same addon), the others wait.
- Implementation: on Windows, a file `<name>.lock` opened without sharing and deleted on close; on Linux and macOS, `flock` of the file `<name>.lock` (the file stays, this is normal). The OS also releases the lock if the process crashed.
- The lock is not reentrant: a second `user_data_lock` of the same name, even from the same thread, waits for the first and answers `GWP_ERROR_INVALID_STATE` on timeout.
- By itself a lock protects nothing: it works only if everyone who changes the file takes it. A plain `user_data_write` does not need a lock.
- The thread that called `user_data_lock` waits with it. On the game thread, keep the timeout short (hundreds of milliseconds) and on refusal postpone the write to the next attempt.
- If a plugin is unloaded or crashes while holding a lock, the engine releases it: `~ [addon:<id>] user_data: the lock of '<name>' was still held when the plugin stopped - released`.

The helper `user_data_update(name, fn, timeout_ms)` does it all at once: lock → read → `fn(old)` → write → release the lock, including on an exception from `fn`.

## Example: a counter on gwp::Plugin

```cpp
#include <gwp/gwp.hpp>

#include <optional>
#include <string>

class StatsPlugin : public gwp::Plugin
{
protected:
    GwpResult on_init() override
    {
        // An old engine without the user_data group: work without a file instead of crashing
        if (!has_user_data())
        {
            log().warn("no user_data in this engine: the totals are not kept");
            return GWP_OK;
        }
        // The full path of the addon folder - only for the log and diagnostics.
        // In the log (Windows; the path also ends with a separator - it is not shown here: a "\" at the end
        // of a one-line C++ comment would glue it to the next line):
        // * [plugin:my_addon] totals live in C:\Games\GW\appdata\addons\my_addon
        log().info("totals live in {}", user_data_dir());

        // Read the previous total: the file may not exist yet (first launch)
        std::string text;
        const GwpResult read = user_data_read("totals.txt", text);
        if (read == GWP_OK)
            m_saved_total = std::stoll(text);       // the file is ours, we know the format
        else if (read != GWP_ERROR_NOT_FOUND)
            log().warn("totals.txt is not read: code {}", read); // the reason is already in the engine log

        // Flush the accumulated data once a minute (level time, without pauses), not on every event
        timer_start("flush_totals", 60.0, 60.0, GWP_TIMER_REAL_TIME);
        subscribe("npc_on_death_callback", [this](const gwp::EventView&) { ++m_pending; });
        return GWP_OK;
    }

    void on_timer(std::string_view name) override
    {
        if (name != "flush_totals" || m_pending == 0)
            return;
        const long long add = m_pending;
        // Read - add - write under the name lock: a second copy of the game
        // doing the same thing will not lose its own addition.
        // fn gets the old text (nullptr - no file) and returns the new one;
        // std::nullopt - leave the file as it is.
        const GwpResult result = user_data_update("totals.txt",
            [add](const std::string* old) -> std::optional<std::string> {
                const long long before = old ? std::stoll(*old) : 0;
                return std::to_string(before + add);
            },
            200); // wait for the lock no more than 200 ms: the game thread stands still while it waits
        if (result == GWP_OK)
            m_pending = 0;                          // written: start accumulating again
        else if (result == GWP_ERROR_INVALID_STATE)
            log().debug("totals.txt is locked by another copy: next minute"); // the accumulated data is not lost
        else
            log().warn("totals.txt is not written: code {}", result);
    }

private:
    long long m_saved_total = 0; // the total from the file at launch
    long long m_pending = 0;     // kills since the last flush
};

GWP_DEFINE_PLUGIN(StatsPlugin)
```

- `user_data_update` is called here from the game thread (a timer). From a worker thread (`task_*`) you can call the group's functions too: they do not touch the game state.
- What happens on an error: a line `! [addon:my_addon] user_data: cannot write ...` from the engine with the OS error text, a `GWP_ERROR` code; the accumulated data stays in `m_pending` until the next attempt.

## Example: the raw C interface

```c
/* A buffer for the file: we learn the size with a call with cap = 0 */
uint32_t size = 0;
GwpResult r = api->user_data_read(self, "progress.ltx", NULL, 0, &size);
if (r == GWP_ERROR_NOT_FOUND) {
    /* no file yet - start with empty progress */
} else if (r == GWP_OK || (r == GWP_ERROR_INVALID_ARGUMENT && size > 0)) {
    /* GWP_OK with cap = 0 - the file is empty; otherwise size is how much space is needed */
    char* text = (char*)malloc(size ? size : 1);
    r = api->user_data_read(self, "progress.ltx", text, size, &size);
    /* r == GWP_OK: text has exactly size bytes, without a terminating zero.
       r == GWP_ERROR_INVALID_ARGUMENT: the file grew between calls - repeat with the new size */
    free(text);
}

/* Read - change - write under a lock */
GwpUserDataLock lock = GWP_INVALID_USER_DATA_LOCK;
if (api->user_data_lock(self, "progress.ltx", 300, &lock) == GWP_OK) {
    /* ... read, merge with your own copy ... */
    const char data[] = "[meta]\nformat = 1\n";
    api->user_data_write(self, "progress.ltx", data, (uint32_t)(sizeof(data) - 1));
    api->user_data_unlock(self, lock); /* always release, otherwise the others wait until the plugin is unloaded */
}

/* The file names of the folder: separated by '\n', alphabetical */
char names[1024];
const uint32_t length = api->user_data_list(self, names, sizeof(names));
/* length > sizeof(names) - 1: the list is truncated, a buffer of length + 1 is needed */
```

## Functions

```c
uint32_t  user_data_dir(const GwpPlugin* self, char* out, uint32_t cap);
GwpResult user_data_read(const GwpPlugin* self, const char* name, void* out, uint32_t cap, uint32_t* size);
GwpResult user_data_write(const GwpPlugin* self, const char* name, const void* data, uint32_t size);
GwpResult user_data_lock(const GwpPlugin* self, const char* name, uint32_t timeout_ms, GwpUserDataLock* out_lock);
GwpResult user_data_unlock(const GwpPlugin* self, GwpUserDataLock lock);
GwpResult user_data_remove(const GwpPlugin* self, const char* name);
uint32_t  user_data_list(const GwpPlugin* self, char* out, uint32_t cap);
```

**`user_data_dir`, `user_data_list`.** The string is copied into `out` with a terminating zero and truncated to `cap - 1`; the result is the full length without the zero (`out` can be `NULL` with `cap = 0` to learn the length). The folder path ends with a separator (`\` on Windows, `/` on other OSes). The list is the names with a valid name (without temporary and `.lock` files and foreign names like `Notes.TXT`) separated by `\n`, alphabetical, without a trailing `\n`. `0` means no folder or root, no files, or an OS error (in the log).

**Result codes:**

| Code | Functions | When |
|---|---|---|
| `GWP_OK` | all | done |
| `GWP_ERROR_NOT_FOUND` | `read`, `remove` | no file (this is not an error) |
| `GWP_ERROR_NOT_FOUND` | `unlock` | no such lock (already released) |
| `GWP_ERROR_INVALID_ARGUMENT` | all | a bad name, `self` is not a plugin of a known addon (for `read`, `write`, `lock`, `remove` also a plugin of the addon with id `core`), `NULL` instead of a required pointer (`size`, `out_lock`, `data` with `size > 0`, `out` with `cap > 0`) |
| `GWP_ERROR_INVALID_ARGUMENT` | `read` | `cap` is smaller than the file: nothing was copied, `*size` has the needed size |
| `GWP_ERROR_NOT_SUPPORTED` | `read`, `write` | the file or data is larger than `GWP_USER_DATA_MAX_FILE_SIZE` (for `read`, `*size` has the file size) |
| `GWP_ERROR_INVALID_STATE` | `lock` | the wait timed out: another holder has the lock |
| `GWP_ERROR_ACCESS_DENIED` | `unlock` | the lock of another plugin |
| `GWP_ERROR` | all | an OS error: no root, no rights, disk full; the error text is in the log `! [addon:<id>] user_data: cannot ...` |

`*size` of `user_data_read` is always filled when the file exists. After a successful read, `out` has exactly `*size` bytes without a terminating zero: the file may be binary.

## What goes to the log

| Line | When |
|---|---|
| `* [addons] user data: the root is <path> (<source>)` | the first access to the group in a launch (Lua or plugin) |
| `! [addons] user data: no $app_data_root$ in the file system: ...` | the game has no `$app_data_root$`; the group answers with an error until the game is started with `-user_data <folder>` |
| `! [addon:<id>] user_data: cannot read / write / replace / remove / lock / list <path>: <OS error>` | an OS error |
| `! [addon:core] user_data: the id 'core' is the folder of the scripts of the base - ...` | an addon with id `core` accessed the group (Lua or plugin); once per launch |
| `~ [addon:<id>] user_data: removed <file>, left by a write that did not finish` | an old temporary file was deleted |
| `~ [addon:<id>] user_data: the lock of '<name>' was still held when the plugin stopped - released` | a plugin was unloaded with a lock |
| `  [addon:<id>] user_data: wrote <name> (<N> bytes)`, `removed <name>` | only with `-addon_debug` |
