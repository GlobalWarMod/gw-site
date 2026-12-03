---
title: "Plugin API: save data"
description: "A plugin can store its own data in the game save: counters, the state of its systems, lists of ids, and so on. The data is just a byte array with a version number; the plugin decides how to serialize it."
sidebar:
  label: "Save data"
  order: 47
importedUpdated: 2026-11-18
---

The group is available since version **0.1**.

A plugin can store its own data in the game save: counters, the state of its systems, lists of ids, and so on. The data is just a byte array with a version number; the plugin decides how to serialize it.

For a C++ plugin, the easiest way is the `on_game_start` / `on_save` / `on_load` handlers of the `gwp::Plugin` class and the `gwp::BinaryWriter` / `gwp::BinaryReader` buffers: see "[Recommended way: gwp::Plugin](#recommended-way-gwpplugin)" and "[BinaryWriter and BinaryReader](#binarywriter-and-binaryreader)". The `save_write` / `save_read` functions and the events below are a reference for plugins that don't use the wrapper.

For single simple values (a number, a string, a bool, a vector, an object id), you don't need serialization. You can write them with persistent keys of the "[data bus](../data/)" (`data_set` with the `GWP_DATA_PERSISTENT` flag). These values also go into the save, and Lua scripts and other plugins see them right away.

## How it works

- Each addon has one `{version, bytes}` block in the save, tied to the **addon id** from `addon.ltx` (`[addon] id`). If you change the id, the plugin won't see the old data. All the plugin's data goes into this block. Split it into parts with tagged chunks (see "[Tagged chunks and version compatibility](#tagged-chunks-and-version-compatibility)").
- The engine keeps the blocks of all addons in memory. `save_write` replaces the block in memory; it reaches the disk with the next game save. `save_read` returns the block from memory.
- The blocks are stored in chunk `0x0100` of the ALife save stream, inside the same `.scop` file. The chunk position in the stream doesn't matter. Chunks of other groups sit next to it: persistent values of the "[data bus](../data/)" (`0x0101`), persistent "[timers](../timers/)" (`0x0102`), and the object state of "[binders](../binders/#object-state-in-the-save)" (`0x0103`). The binder chunk is written first, so `save_write` from a binder's `on_save` still gets into this save.
- When a save is loaded, the engine reads the blocks into memory after the `alife_on_start` event and before the `alife_on_load` event.
- A save without this chunk (for example, one made before the mechanism existed) means "no data": `save_read` returns `GWP_ERROR_NOT_FOUND`.
- The data is read with bounds checks. If the chunk is truncated, the log gets `! [addons] plugin save data is truncated, the rest is ignored` or `! [addons] plugin save data of '<id>' is truncated, the rest is ignored`. Blocks read before the cut-off point are kept. A chunk in another format is skipped entirely: `! [addons] plugin save data: format N is not supported, ignored`.

## save_write

```c
GwpResult save_write(const GwpPlugin* self, uint32_t data_version, const void* data, uint32_t size);
```

Replaces this addon's data. The engine copies the bytes, so `data` can point to a local variable or a temporary buffer.

- `data_version` is the plugin's data format number. `save_read` returns it together with the bytes.
- `size == 0` deletes the addon's data (`data` can be `NULL` then).
- The block size is at most `GWP_SAVE_MAX_SIZE` = 64 MiB (67,108,864 bytes). A larger `size` returns `GWP_ERROR_INVALID_ARGUMENT`, and the previous block stays. There is no overall limit for all blocks, but they all live in memory and in the save file, so keep your block small (keep data that doesn't belong in the save, such as settings and statistics, in "[profile files](../user_data/)"). On load, a block larger than the limit is considered corrupted: it and the blocks of the addons after it are not read (`! [addons] plugin save data of '<id>' is truncated, the rest is ignored`).

| Return | When |
|---|---|
| `GWP_OK` | the data is accepted (or deleted when `size == 0`) |
| `GWP_ERROR_INVALID_ARGUMENT` | invalid `self`, `size > 0` with `data == NULL`, or `size` greater than `GWP_SAVE_MAX_SIZE` (64 MiB) |
| `GWP_ERROR_NOT_MAIN_THREAD` | called from a thread other than the main thread |

You can call it at any time, not only during a save: the data stays in the engine until the next save. But loading a save and starting a new game replace everything in memory, so data that was written but not saved to disk is lost.

## save_read

```c
GwpResult save_read(const GwpPlugin* self, uint32_t* data_version, const void** data, uint32_t* size);
```

Returns this addon's data: from the loaded save, or written after it through `save_write`.

- `data` and `size` are required; `data_version` can be `NULL`.
- Before any checks, the engine zeroes the output parameters. On any error, `*data == NULL`, `*size == 0`, and `*data_version == 0`.
- The `*data` pointer belongs to the engine and is valid until this plugin's next `save_write`, until a save is loaded, or until a new game starts. Parse the data right away or copy it.
- Buffer alignment is not guaranteed: read the fields with `memcpy` instead of casting the pointer to your struct.

| Return | When |
|---|---|
| `GWP_OK` | the data exists; `*data`, `*size`, `*data_version` are filled |
| `GWP_ERROR_NOT_FOUND` | this addon has no data: a new game, the save was made without this addon, or the data was deleted. This is not a failure: nothing broke, there is just nothing to read |
| `GWP_ERROR_INVALID_ARGUMENT` | invalid `self`, `data == NULL`, or `size == NULL` |
| `GWP_ERROR_NOT_MAIN_THREAD` | called from a thread other than the main thread |

## When to write and read

| Moment | Event | `gwp::Plugin` handler | What to do |
|---|---|---|---|
| start of a game session | `alife_on_start` | `on_game_start(reason)` | reset the plugin state to the initial one; `save_read` here always returns `GWP_ERROR_NOT_FOUND` because the save data has not been read yet (see "[New game](#new-game)") |
| saving | `alife_on_before_save` | `on_save(out)` | `save_write`: the data goes into the save that is being written right now |
| loading a save | `alife_on_load` | `on_load(in, version)`, only if the block exists | `save_read`: the data from the save being loaded is already in memory |

The order of the other events during load, save, and level change is in the "[Event list](../events_list/#event-sequence)".

A level change also goes through save and load (an autosave), so the plugin's data survives it without extra work: `alife_on_before_save` → `alife_on_load` on the new level.

## New game

On a new game, the engine clears the data of all addons, and `alife_on_load` **does not arrive**: there is nothing to load. The engine doesn't touch the plugin state left in the plugin's memory from the previous game. The plugin must reset it.

Reset the state in `alife_on_start`. This event arrives at the start of every game session (a new game, a save load, and a level change) and always comes **before** the save is read and before `alife_on_load`:

- with the `"new_game"` reason there is no save, and the reset state stays the initial one;
- with `"load"` and `"level_change"`, the data is read from the save right after the event (in `load_state` / `alife_on_load`) and replaces the reset data.

So the simplest way is to reset the state for any reason. If you need to tell a new game apart, check argument 0: `gwp::EventView(event).string(0) == "new_game"`.

In `alife_on_start` itself, the save data is not available yet: `save_read` returns `GWP_ERROR_NOT_FOUND`, the persistent values of the data bus and the timers are already cleared, and there is no game time yet, so you can't set timers on game time here. It's convenient to set them in `actor_on_spawn`: it arrives on every load, and by then the save and the game time are already loaded. `level_on_start` is not suitable for this: it doesn't arrive when you load a save of the same level from within the game (see "[Event sequence](../events_list/#event-sequence)").

## Data version

The plugin's data format changes over time. To let a new plugin read a save made by an old one:

1. Store the format number in `data_version` and change it with every format change.
2. On load, look at the version. Read your current version as is, convert old versions to the new format, and don't read an unknown one (a save from a newer plugin version): start from the initial state and write a warning to the log.
3. Check the size: the data could be truncated or written in another format.

The reverse case, where an old plugin version reads a save from a newer one (the player rolled the addon back), is solved with tagged chunks and the `save_min_compatible_version()` compatibility declaration: see "[Tagged chunks and version compatibility](#tagged-chunks-and-version-compatibility)".

For raw `save_write`, `data_version` is just a plugin number: the engine stores it as is and doesn't parse it.

## Addon removed or disabled

The data of addons that are absent now, or whose plugin is not loaded, **is not lost**. The engine keeps their blocks as is and carries them into every new save of this game. If a player temporarily disables an addon, saves, and then enables the addon again, the plugin gets its data.

The carry-over works within one game: on a new game, the data of all addons is cleared.

## Recommended way: gwp::Plugin

The `gwp::Plugin` class subscribes to the three events itself and calls the plugin's handlers: `on_game_start` (reset), `on_save(gwp::BinaryWriter&)` (write), and `on_load(gwp::BinaryReader&, version)` (read). `save_version()` (from 1 to 32767) gives the block version, and `save_min_compatible_version()` gives the oldest plugin version that can read it (by default it equals `save_version()`). The class does the checks "there is no block", "the block is from a newer version and is not compatible with us", and "the block is truncated". The plugin only has to write and read its fields in the same order. What exactly the class does on each event is described in "[The gwp::Plugin class: save data](../plugin/#data-in-the-save-on_game_start-on_save-on_load)".

The example is the `GlobalWar/addons/examples/gw_sample_save` sample: a counter of NPC deaths and the name of the last victim. Version 1 had only the counter, and version 2 added the name. A version 2 plugin reads saves of both versions.

```cpp
#include <gwp/gwp.hpp> // gwp::Plugin, gwp::BinaryWriter, gwp::BinaryReader

#include <string>

class SavePlugin : public gwp::Plugin
{
    // The state stored in the save. Byte layouts written by on_save:
    //  - version 1: deaths
    //  - version 2: deaths, last_victim
    uint32_t deaths = 0;
    std::string last_victim;

    GwpResult on_init() override
    {
        // Count NPC deaths: npc_on_death_callback(victim, killer) is sent by the engine (stage B).
        subscribe("npc_on_death_callback", [this](const gwp::EventView& e) {
            ++deaths;
            last_victim = object_name(e.object(0)); // a copy: string_view lives only during the call
        });
        return GWP_OK;
    }

    // alife_on_start(reason): the start of a game session - "new_game", "load" or "level_change".
    // Arrives BEFORE the save is read, so we forget the previous game here. On load, on_load follows
    // right away and returns the saved values; on a new game nothing follows, and the reset stays.
    void on_game_start(std::string_view reason) override
    {
        deaths = 0;
        last_victim.clear();
        log().debug("game session starts: {}", reason);
    }

    // The layout version written by on_save. It was 1 and became 2 when the victim name was added.
    // The class passes it to save_write and returns it to on_load as the version argument.
    uint32_t save_version() const override { return 2; }

    // alife_on_before_save: everything written to out goes into the save as this addon's block.
    // The buffer belongs to the class; the engine copies the bytes right after the return.
    // If you write nothing, there will be no block in the save (the addon's previous block is deleted).
    void on_save(gwp::BinaryWriter& out) override
    {
        out.write(deaths);             // uint32_t as is, 4 bytes
        out.write_string(last_victim); // u32 length + string bytes
    }

    // alife_on_load: called only if the save has this addon's block and its version is not higher than
    // save_version() (or is higher, but the plugin that wrote it declared it compatible with ours through
    // save_min_compatible_version). A save made before the addon was installed has no block: on_load
    // is not called, and the reset from on_game_start stays. We read in the order we wrote.
    void on_load(gwp::BinaryReader& in, uint32_t version) override
    {
        // read_or: the value, or 0 if the data has run out (then in.ok() becomes false).
        deaths = in.read_or<uint32_t>(0);
        // Old format migration: a version 1 block has no name, and you must not read it -
        // the read would go past the end of the data. We leave last_victim empty.
        if (version >= 2)
            in.read_string(last_victim);
        // If there wasn't enough data, after the return the class writes a warning to the log:
        // "save block version N (K bytes) is truncated or has another layout". When partially
        // read data can't be used, check in.ok() here and reset the state yourself.
        log().info("loaded: {} deaths, last victim '{}'", deaths, last_victim);
    }
};

GWP_DEFINE_PLUGIN(SavePlugin)
```

What matters here:

- A new field means a new version. In `on_save` we always write the full current format, and in `on_load` we use `version` to decide which fields the block has. By default, the class skips a block with a version greater than `save_version()` with the warning `save block version N needs version M of the plugin, this is K: ignored`, and `on_load` is not called. Version 2 here only appended a field to the end, so you can declare it compatible with version 1 (`uint32_t save_min_compatible_version() const override { return 1; }`): a version 1 plugin reads the counter and simply doesn't read the extra name bytes after it. For layouts that change more, use tagged chunks: see "[Tagged chunks and version compatibility](#tagged-chunks-and-version-compatibility)".
- The class catches an exception from `on_save` or `on_load` (see "[Exceptions in handlers](../plugin/#exceptions-in-handlers)"). On an exception in `on_save`, `save_write` is not called, and the addon's previous block goes into the save.
- The same sample publishes the counter to the "[data bus](../data/)" through the `gw::shared::data::set_number` helper from the shared `gw_shared` library.

## BinaryWriter and BinaryReader

`gwp::BinaryWriter` and `gwp::BinaryReader` are byte buffers for the save block and for any other binary data. They are in `gwp.hpp`. For old code, `gw_shared` keeps the aliases `gw::shared::BinaryWriter` / `BinaryReader`. `gwp::Plugin` creates the buffers itself and passes them to `on_save` / `on_load`; a plugin without the wrapper uses them with `save_write` / `save_read`. The engine doesn't use them: they are part of the plugin.

Writing:

| Method | Description |
|---|---|
| `write<T>(value)` | any trivially copyable value: integers, `float` / `double`, `bool`, simple structs. Writes `sizeof(T)` bytes as the value lies in memory. For other types (`std::string`, `std::vector`) it is a compile error (`static_assert`) |
| `write_bytes(data, size)` | raw bytes as is |
| `write_string(text)` | a `uint32_t` length + the string bytes without the terminating zero; read it with `read_string` |
| `chunk(tag, fn)` | a tagged chunk: writes a `uint32_t` tag, a `uint32_t` length, and the body written by `fn(gwp::BinaryWriter&)`; the length is computed automatically. Read it with `next_chunk` |
| `begin_chunk(tag)` / `end_chunk(mark)` | the same by hand: `begin_chunk` writes the tag and a slot for the length and returns `mark`; `end_chunk(mark)` fills in the length, which is everything written between them. Chunks can be nested |
| `data()`, `size()` | a pointer to the written data and its size: `api->save_write(self, version, out.data(), out.size())` |
| `empty()`, `clear()` | whether the buffer is empty; clear it |

Reading:

| Method | Description |
|---|---|
| `BinaryReader(data, size)` | reads from someone else's buffer, for example from the `save_read` pointer; the buffer must outlive the reader. `data == nullptr` means empty data |
| `BinaryReader()` | an empty reader with no data: a placeholder for `next_chunk` |
| `next_chunk(tag, body)` | the next tagged chunk: `tag` is its tag, `body` is a reader of its body. The position moves past the whole chunk, however much you read from `body`. `false` means the data has run out; `false` and `ok() == false` mean the chunk is truncated |
| `read<T>(out)` | a value written by `write<T>`; `false` (and `ok()` becomes `false`) if there wasn't enough data, and `out` stays unchanged |
| `read_or<T>(fallback)` | the value, or `fallback` if there wasn't enough data (`ok()` becomes `false`) |
| `read_bytes(out, size)` | raw bytes; `false` if fewer than `size` are left |
| `read_string(out)` | a string written by `write_string`; `false` if the length or the bytes don't fit in the remainder |
| `ok()` | `false` after the first failed read; all following reads also fail and return `false` / `fallback` |
| `remaining()` | how many bytes are not yet read |

A chunk tag comes from the free function `gwp::make_tag("KILL")`: four characters packed into a `uint32_t` (`constexpr`, fine for `case` and constants). Tags are compared as numbers, and the text is not written to the data.

Rules:

- **Read in the order you wrote**, and change the version number with any layout change.
- **The reader never goes past the end of the data.** You don't need to check the size before each read: it's enough to look at `ok()` at the end. `false` means the chunk is truncated or was written in another layout, and it's better not to use such data.
- **Byte order is the machine's memory order**: on all game platforms it is little-endian, so the save is portable between operating systems. Use fixed-size types (`uint32_t`, `int64_t`, `float`) instead of `size_t`, `long`, or an `enum` without an underlying type.
- **No alignment is needed**: the reader copies bytes through `memcpy`, and the `save_read` buffer may be unaligned.
- **Structs** are trivially copyable together with the alignment bytes (padding), and their layout depends on the compiler. It's safer to write the fields one by one.
- **Containers** are written by hand: the number of elements, then the elements (see the example below).
- You can call the methods from any thread: they don't touch the engine.

```cpp
// A list of ids: first the number of elements, then the elements themselves.
void write_ids(gwp::BinaryWriter& out, const std::vector<uint16_t>& ids)
{
    out.write(static_cast<uint32_t>(ids.size())); // u32, not size_t: the size of size_t depends on the platform
    for (const uint16_t id : ids)
        out.write(id);
}

// Reading the same list. The loop stops as soon as the data runs out: read_or returns 0, ok() becomes false.
void read_ids(gwp::BinaryReader& in, std::vector<uint16_t>& ids)
{
    const uint32_t count = in.read_or<uint32_t>(0);
    for (uint32_t i = 0; i < count && in.ok(); ++i)
        ids.push_back(in.read_or<uint16_t>(0));
    if (!in.ok())
        ids.clear(); // the chunk is truncated: the list is incomplete, we don't use it
}
```

## Tagged chunks and version compatibility

The version number solves the problem "a new plugin reads an old save". The reverse problem, "an old plugin reads a save from a new one" (the player rolled the addon back to a previous version but keeps playing on the same saves), can't be solved with a number: the old code doesn't know what was added in the new layout. For it, `gwp.hpp` has tagged chunks and a compatibility declaration.

A **tagged chunk** is a `uint32_t` tag + a `uint32_t` length + a body. The reader takes the chunks whose tags it knows and skips unknown ones entirely, by length. So a new plugin version can:

- add new chunks: the old version skips them;
- append fields to the end of an existing chunk's body: the old version reads its own beginning, and `next_chunk` skips the rest of the chunk;
- read a chunk of an old version: the missing chunks are just absent, and the fields keep their default values.

You must not change the layout of the existing fields of a chunk or the meaning of a tag. For that, create a new tag (and stop writing the old one).

**Compatibility declaration.** `save_min_compatible_version()` is the oldest `save_version()` that can read the blocks written by the current version. By default it equals `save_version()`: old versions skip the block. The class packs both versions into `data_version`:

- `save_min_compatible_version()` equals `save_version()` (the default): `data_version` = `save_version()` as is, bit 31 is clear: only its own version and newer ones read the block;
- `save_min_compatible_version()` is less than `save_version()`: `data_version` = `0x80000000 | min_compatible << 16 | version`:

| `data_version` bits | What is in them |
|---|---|
| 31 | `1` means the block is packed and compatibility is declared in it |
| 16..30 | `save_min_compatible_version()`, from 1 to 32767 |
| 0..15 | `save_version()`, from 1 to 32767 |

A block without bit 31 is read as a block of its own version (the whole `data_version` is the writer's `save_version()`). All blocks written by `gwp.hpp` before bit 31 appeared are read this way too.

If `save_version()` is 0 or greater than 32767, or `save_min_compatible_version()` is greater than `save_version()`, the class writes the error `save_version N / save_min_compatible_version M: the version must be 1..32767 and not below the compatible one; the block is written for this version only` to the log and writes the block without a compatibility declaration (`data_version` = `save_version()`).

On load:

| Block in the save | What the class does |
|---|---|
| the version is not higher than `save_version()` | calls `on_load(in, block version)` |
| the version is higher than `save_version()`, but its minimum compatible version is not higher than `save_version()` | also calls `on_load`: `version` here is **greater** than `save_version()`, so read only the chunks you know |
| the version is higher than `save_version()`, and compatibility is not declared or requires a newer version | skips the block: `~ [plugin:<id>] save block version N needs version M of the plugin, this is K: ignored`, `on_load` is not called, and the reset from `on_game_start` stays |

Only the class from `gwp.hpp` that has `save_min_compatible_version()` understands compatibility. A plugin built with an older `gwp.hpp` sees the packed number as greater than its own version and skips the block. There is one block per addon, so the compatibility declaration applies to all of the plugin's data at once.

Example. Version 1 of the plugin stored only the death counter in the `KILL` chunk. Version 2 added the `LAST` chunk with the name of the last victim and changed nothing in `KILL`, so it declared itself compatible with version 1.

```cpp
#include <gwp/gwp.hpp> // gwp::Plugin, gwp::BinaryWriter / BinaryReader, gwp::make_tag

#include <string>

class SavePlugin : public gwp::Plugin
{
    // Chunk tags: four characters packed into a uint32_t. constexpr - you can use them in a switch.
    // A tag is a "field name" in the save: once a tag is released, you don't reuse it for other data.
    static constexpr uint32_t kTagKills = gwp::make_tag("KILL"); // since version 1: the death counter
    static constexpr uint32_t kTagLast = gwp::make_tag("LAST");  // since version 2: the name of the last victim

    uint32_t deaths = 0;
    std::string last_victim;

    // Reset at every start of a game session: on load on_load follows, on a new game it doesn't.
    void on_game_start(std::string_view) override
    {
        deaths = 0;
        last_victim.clear();
    }

    // The current layout is version 2 (the LAST chunk appeared).
    uint32_t save_version() const override { return 2; }

    // Version 2 only ADDED a chunk: a version 1 plugin finds its KILL in the save and skips LAST as
    // unknown. So we declare that version 1 can also read our blocks. Without this (by default
    // it would return 2 here), a version 1 plugin would skip the whole block, and the player would lose the counter.
    // If the KILL layout ever changes incompatibly, we raise this number too.
    uint32_t save_min_compatible_version() const override { return 1; }

    void on_save(gwp::BinaryWriter& out) override
    {
        // chunk(tag, fn): writes the tag and a slot for the length, calls fn for the body, and fills in the length itself.
        out.chunk(kTagKills, [&](gwp::BinaryWriter& w) { w.write<uint32_t>(deaths); });
        out.chunk(kTagLast, [&](gwp::BinaryWriter& w) { w.write_string(last_victim); });
    }

    // version is the version of the plugin that wrote the block. It can also be GREATER than our save_version():
    // the class passes a block of a newer version here if that version declared compatibility with us. So
    // we don't rely on a specific version; we just read the known chunks by tag.
    void on_load(gwp::BinaryReader& in, uint32_t version) override
    {
        uint32_t tag = 0;
        gwp::BinaryReader body; // an empty reader: next_chunk points it at the chunk body each time
        while (in.next_chunk(tag, body))
        {
            switch (tag)
            {
            case kTagKills:
                // If a newer version appends fields to KILL after the counter, we don't read them:
                // next_chunk moves past the whole chunk anyway.
                deaths = body.read_or<uint32_t>(0);
                break;
            case kTagLast:
                body.read_string(last_victim);
                break;
            default:
                // An unknown tag is a chunk from a newer plugin version. We skip it: next_chunk has
                // already moved past it, and there is nothing to read.
                break;
            }
        }
        // next_chunk returned false: either the chunks ran out (in.ok() == true), or the last chunk is truncated
        // (in.ok() == false - then the class writes a warning to the log itself after on_load).
        // A version 1 save has no LAST chunk: last_victim stays empty after on_game_start.
        log().info("loaded block version {}: {} deaths, last victim '{}'", version, deaths, last_victim);
    }
};

GWP_DEFINE_PLUGIN(SavePlugin)
```

You can use tagged chunks without a compatibility declaration too. Even if `save_min_compatible_version()` is left at the default, it is easier to parse saves of your past versions by tags than by version numbers. Raw `save_write` / `save_read` also work with these chunks: `gwp::BinaryWriter::chunk` and `gwp::BinaryReader::next_chunk` don't touch the engine, and in the raw API the plugin fills `data_version` itself.

## Example without the wrapper: save_write and save_read

The same logic on the raw API: the subscriptions to the three events are made by hand, and the version and truncated-block checks are by hand too. The buffers are the same `gwp::BinaryWriter` / `gwp::BinaryReader`. The plugin stores a counter of NPC deaths and a list of ids of "marked" NPCs. Version 1 had only the counter, and version 2 added the list.

```cpp
#include <gwp/gwp.hpp> // gwp::BinaryWriter / gwp::BinaryReader are here too

#include <cstdint>
#include <exception> // we catch std::exception so that an exception doesn't escape into the engine
#include <vector>

namespace
{
struct PluginState
{
    const GwpEngineApi* api = nullptr;
    const GwpPlugin* self = nullptr;
    gwp::Logger log;

    uint32_t npc_deaths = 0;      // the counter (since version 1)
    std::vector<uint16_t> marked; // ids of marked NPCs (added in version 2)
};
PluginState g_state;

// The current format version: increase it with every byte layout change.
constexpr uint32_t kSaveVersion = 2;

void reset(PluginState* s)
{
    s->npc_deaths = 0;
    s->marked.clear();
}

// alife_on_before_save(save_name): serialize the state and hand it to the engine.
void GWP_CALL on_before_save(void* user, const GwpEvent* /*event*/)
{
    auto* s = static_cast<PluginState*>(user);
    try
    {
        gwp::BinaryWriter w;
        w.write(s->npc_deaths);                           // version 1: the counter
        w.write(static_cast<uint32_t>(s->marked.size())); // version 2: the list length...
        for (const uint16_t id : s->marked)
            w.write(id);                                  // ...and the ids themselves

        // The engine copies the bytes: you can free the w buffer right after the call.
        const GwpResult r = s->api->save_write(s->self, kSaveVersion, w.data(), w.size());
        if (r != GWP_OK)
            s->log.error("save_write failed: {}", static_cast<int>(r));
    }
    catch (const std::exception& e)
    {
        s->log.error("save failed: {}", e.what()); // std::bad_alloc and the like
    }
}

// alife_on_load(save_path): read the data from the save being loaded.
void GWP_CALL on_load(void* user, const GwpEvent* /*event*/)
{
    auto* s = static_cast<PluginState*>(user);
    reset(s);

    uint32_t version = 0;
    const void* bytes = nullptr;
    uint32_t size = 0;
    if (s->api->save_read(s->self, &version, &bytes, &size) != GWP_OK)
        return; // GWP_ERROR_NOT_FOUND: the save was made before the addon was installed — we stay in the initial state

    if (version > kSaveVersion)
    {
        // A save from a newer plugin version: the format is unknown, so we can't read it.
        s->log.warn("save data version {} is newer than supported {}, starting from zero", version, kSaveVersion);
        return;
    }

    try
    {
        gwp::BinaryReader r(bytes, size); // never goes past the end of the buffer
        r.read(s->npc_deaths);            // present in all versions
        if (version >= 2)                 // version 1 has no list — it stays empty
        {
            const uint32_t count = r.read_or<uint32_t>(0);
            for (uint32_t i = 0; i < count && r.ok(); ++i)
                s->marked.push_back(r.read_or<uint16_t>(0));
        }
        if (!r.ok())
        {
            // The data is shorter than the version promises: we don't trust it at all.
            s->log.warn("save data is truncated ({} bytes), starting from zero", size);
            reset(s);
        }
    }
    catch (const std::exception& e)
    {
        s->log.error("load failed: {}", e.what());
        reset(s);
    }
}

// alife_on_start(reason): arrives before the save is read, so we forget the previous game here.
void GWP_CALL on_alife_start(void* user, const GwpEvent* /*event*/)
{
    reset(static_cast<PluginState*>(user));
}
} // namespace

// In gwp_plugin_init:
//   api->event_subscribe(self, "alife_on_start", &on_alife_start, &g_state);
//   api->event_subscribe(self, "alife_on_before_save", &on_before_save, &g_state);
//   api->event_subscribe(self, "alife_on_load", &on_load, &g_state);
```

A ready-made sample addon that saves a counter and migrates the old version is `GlobalWar/addons/examples/gw_sample_save` (see `src/gw_sample_save.cpp`). It is written with `gwp::Plugin`.

## Save the game: game_save

```c
GwpResult game_save(const GwpPlugin* self, const char* name);
```

Saves the game at the plugin's request. It puts the console command `save <name>` into the same queue as `console_execute_deferred` (see "[Console](../console/#running-commands)"), and it runs on the next frame: never inside an event dispatch and never in the middle of a save in progress. So you can call `game_save` right from a handler.

- `name` is the save name without the extension; `NULL` or `""` means a quick save (`<user> - quicksave`).
- Right away, the engine checks only what is visible now: a single-player game is running, the actor is alive, and the name is valid (not longer than 200 bytes, with no line break and none of the characters `\ / : * ? " < > | ^ ( ) [ ] %`). When the command runs, the engine checks the single-player game and the live actor again, sends [`game_on_before_save`](#cancel-a-save-game_on_before_save) (any subscriber, Lua or plugin, can cancel the save), and checks the file name.
- `GWP_OK` means "queued", not "saved". The save itself arrives as the usual `alife_on_before_save` / `alife_on_after_save` events, where the plugin writes its data through `save_write` (see "[When to write and read](#when-to-write-and-read)").
- With the `-addon_debug` key, the log gets `  [plugin:<id>] game_save: save <name> (the next frame)`.

| Return | When |
|---|---|
| `GWP_OK` | the save command is queued |
| `GWP_ERROR_INVALID_STATE` | there is no game now (main menu, not a single-player game) or the actor is dead |
| `GWP_ERROR_INVALID_ARGUMENT` | `self == NULL`; a name the engine won't accept: invalid characters, a line break, longer than 200 bytes |
| `GWP_ERROR_NOT_MAIN_THREAD` | called from a thread other than the main thread |

```cpp
// The plugin makes a "checkpoint" before a dangerous event of its addon (for example, the start of an emission).
void on_emission_start()
{
    if (!GWP_API_HAS(api(), game_save))
        return; // an old engine: no checkpoint
    // The save name is our own, so we don't overwrite the player's quick save. Only valid characters.
    const GwpResult result = api()->game_save(self(), "my_addon - before emission");
    // INVALID_STATE - the actor is dead or there is no game: nothing to save, this is not a plugin error.
    if (result != GWP_OK && result != GWP_ERROR_INVALID_STATE)
        log().warn("game_save: {}", static_cast<int>(result));
    // The save is written on the next frame; the plugin's data goes into it from on_save
    // (alife_on_before_save), as with a normal player save.
}
```

## Cancel a save: game_on_before_save

The `game_on_before_save` event arrives before every game save through the `save` command: a quick save (the key, `save` without a name), the save window, `xr_effects`, a plugin's `game_save`, the console. It also arrives before an interval autosave. It comes after the single-player and live-actor checks and **before** the save is written: before `save_state`, `alife_on_before_save`, and the screenshot. It is sent only if the event has subscribers. The arguments and the full description are in the "[Event list](../events_list/)".

| Argument | Type | Meaning |
|---|---|---|
| 0 | `STRING` | the save name without the extension (`<user> - quicksave` for a quick save) |
| 1 | `STRING` | the kind: `quicksave`, `save`, or `autosave` |

- **Result**: before the dispatch it is `BOOL` `true`. Set `false` to cancel the save; the log gets `~ [events] save '<name>' (<kind>) cancelled by a subscriber of game_on_before_save` (who cancelled it is not written). `true`, `nil`, and other values let the save through.
- The result is shared by all subscribers: a Lua subscriber gets the table `{ret_value = true}` as the last argument, and a native one gets `event->result` (in `gwp::EventView`, `set_result(false)`).
- A cancelled autosave waits for the next interval.
- The autosave on a **level change** bypasses the `save` command and this event, so you can't cancel it.
- Lua can forbid a quick save by key even earlier, in `level_input.script`; then there is no event.

```cpp
// The plugin forbids saving while its scene is running (a boss fight, an escape timer):
// otherwise the player would save in the middle of a scene that the plugin won't restore after the load.
GwpResult on_init() override
{
    subscribe("game_on_before_save", [this](const gwp::EventView& event) {
        if (!m_scene_running)
            return; // not our time - we touch nothing, other subscribers decide
        // We cancel the timer autosave silently: the engine will try again after the interval.
        // We cancel a manual save too, but explain it to the player (our own text through localization).
        if (event.string(1) != "autosave")
            show_cannot_save_message();
        event.set_result(false); // false - there will be no save
    });
    return GWP_OK;
}
```

The event was added in one step with `game_save` and `task_async` (check with `GWP_API_HAS(api, task_async)`). On an old engine, subscribing to `game_on_before_save` is not an error, but the event won't arrive.

## Group functions

| Function | Thread | Description |
|---|---|---|
| `save_write(self, data_version, data, size)` | main | replace the addon's data; `size == 0` deletes it |
| `save_read(self, data_version, data, size)` | main | get the addon's data; `GWP_ERROR_NOT_FOUND` means no data |
| `game_save(self, name)` | main | save the game on the next frame (`NULL` means a quick save); can be cancelled by `game_on_before_save` |

The functions are in `GwpEngineApi` right after the first functions of the `objects` group (`object_exists` ... `actor_id`), version 0.1. Availability check: `GWP_API_HAS(api, save_read)`. `game_save` was added later, at the end of the table, in one step with `task_async`: check with `GWP_API_HAS(api, task_async)` (see [Versions and compatibility](../versioning/)).
