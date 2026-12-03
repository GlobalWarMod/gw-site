---
title: "Plugin API: data bus"
description: "The data bus is a shared key → value store for Lua scripts and plugins. A plugin publishes its values in it (for example, \"the actor is in a safe zone\", \"kill counter\"),…"
sidebar:
  label: "Data bus"
  order: 48
importedUpdated: 2026-11-18
---

The group is available since version **0.1**.

The data bus is a shared key → value store for Lua scripts and plugins. A plugin publishes its values in it (for example, "the actor is in a safe zone", "kill counter"), and Lua scripts and other plugins read them at any moment. And the other way around: a script puts a value, and a plugin reads it.

## Why: a value versus an event

An [event](../events/) is a one-time message: "this just happened". Whoever wasn't subscribed at the moment of the dispatch missed it. To learn the current state, a subscriber has to catch all the events and keep a copy of the state itself.

A value in the data bus is the **current state**, which lives in the engine and can be read at any moment: a script loaded later than the plugin, or a plugin that needs the value once a minute, just asks with `get`. If you also need to react to changes, the bus has the `data_on_changed` event.

| Task | What to use |
|---|---|
| "an NPC died", "the actor entered the zone": a fact at a point in time | an event |
| "the actor is in the zone now", "the current difficulty", "total kills": a state that is read at any time | the data bus |
| a state + a reaction to its change | the data bus and a subscription to `data_on_changed` |
| a large structured block of plugin data in the save (lists, your own versioned format) | "[Save data](../save/)" (`save_write` / `save_read`) |

## Keys and ownership

A key is a string of the form `"<owner>/<name>"`, for example `"my_addon/actor_in_zone"`.

- The key length is from 1 to 256 bytes.
- The key must contain a `/` character: there must be at least one character before the first `/`, and the key must not end with `/`. `"a/b"` and `"my_addon/zone/name"` are valid; `"name"`, `"/name"`, `"my_addon/"`, `"a/b/"` are not.
- Case matters: `"My_Addon/x"` and `"my_addon/x"` are different keys.

Who can do what:

| Who | Write and erase | Read |
|---|---|---|
| a plugin | only the keys of its own addon: those starting with `"<addon id>/"` (the id from `[addon] id` in `addon.ltx`). Otherwise `GWP_ERROR_ACCESS_DENIED` | any keys |
| a Lua script | any keys: the owner is **not checked** (see below) | any keys |

Lua can technically overwrite a plugin's key too. Don't do that: the owner of a key is whoever's name stands before the `/`. For its own keys, a script uses its own owner name (a script or addon name), for example `"my_script/difficulty"`.

**Why the owner is not checked from Lua (a decision, not an omission).** The engine can't reliably find out which script or addon called `data_bus.set` or `data_bus.erase`: the scripts of all addons run in one Lua state. A ban on the prefix of a loaded plugin would break a legitimate case: the Lua part of the same addon writes the keys of its plugin, and you can't tell it apart from a foreign script. So the rule is this:

- a plugin writes only under its own prefix, and the engine checks this (`GWP_ERROR_ACCESS_DENIED`);
- Lua writes any keys, which is a convention that the engine doesn't check;
- a plugin for which it matters who wrote its key doesn't trust the value blindly: it checks the type on reading (`data_get` → `value.type`) and, if needed, watches for changes through `data_on_changed`.

## Value types

A value is a `GwpValue` (see "[GwpValue values](../events/#gwpvalue-values)") of any type except `GWP_T_LUA_REF`:

| Type | In Lua it comes from | In Lua it returns as |
|---|---|---|
| `GWP_T_BOOL` | boolean | boolean |
| `GWP_T_INT` | — (plugin only) | number |
| `GWP_T_NUMBER` | a number: in Lua all numbers are `double`, so it is **always** `GWP_T_NUMBER`, even for integers | number |
| `GWP_T_STRING` | a string | a string |
| `GWP_T_BYTES` | — (plugin only: a Lua string is always `GWP_T_STRING`) | a string with the same bytes |
| `GWP_T_VEC3` | `vector` | `vector` |
| `GWP_T_OBJECT` | `game_object` (only the id is stored) | `game_object` if the object with this id is online now, otherwise `nil` |
| `GWP_T_SERVER_OBJECT` | a server object (`cse_abstract` and its descendants) (only the id is stored) | a server object from the ALife registry if it exists, otherwise `nil` |
| `GWP_T_ARRAY` | a table with keys exactly `1..n` (`n` up to 4096, an empty one too), all of whose elements are values from this list; nested such tables are arrays too, up to 8 levels; at most 65,536 values and 16 MiB of strings in total including nested ones (a table or string that lies in several places is counted in each) | a **new** table `{1..n}` on every `get` |

- `GWP_T_NIL` in `data_set` (and `nil` in `data_bus.set`) **erases** the key. Inside an array, `NIL` is allowed (an element `nil`).
- You can't store `GWP_T_LUA_REF`, either as a value or as an array element: the write is rejected with a log message. From Lua, this is a table that is not an array (it has keys other than `1..n`, "holes", or a function element), a function, or userdata other than `game_object` and a server object. If you need such a structure, split it into several keys (`"my_addon/pos_x"`, `"my_addon/pos_y"`), into arrays, or serialize it into a string.
- The value is copied **deeply**: strings, bytes, and all array elements. After the call you can change and free the buffers and tables, and the value in the bus won't change. The length of each string or byte block is up to 1 MiB (1,048,576 bytes). A string or bytes with `ptr == NULL` and `len == 0` are stored as an empty string, both at the top level and inside an array.
- An array read from Lua is a copy: changing the table doesn't change the value in the bus, so you need to call `set` again.
- For objects, only the id is stored. An id can go to another object after the previous one is deleted, and `game_object` exists in Lua only for an online object: the reader must be ready for `nil` (Lua) or for the object with this id no longer existing (`object_exists` in a plugin).
- A number from Lua arrives in a plugin as `GWP_T_NUMBER`. If the plugin expects an integer, read both `GWP_T_INT` and `GWP_T_NUMBER`.

## Persistent values and lifecycle

Every value has a **persistent** flag. It is set by a write with the flag: `GWP_DATA_PERSISTENT` in `data_set`, the third argument `true` in `data_bus.set`. Only erasing the key removes it.

| | persistent | normal (not persistent) |
|---|---|---|
| Saved in the save | yes | no |
| New game | erased | stays |
| Save load | replaced by the values from the save | stays |
| Lua restart (a new game, a load without `-keep_lua`) | stays | stays |
| Exit from the game | gone (lives in the save) | gone |

In more detail:

- A write doesn't reset the flag: a key once written with the flag stays persistent until erased (`data_erase`, `data_bus.erase`, writing `GWP_T_NIL` / `nil`), no matter who writes it later and with which flag. A write without the flag (for example, `data_bus.set(key, value)` with two arguments) doesn't remove the key from the save. To make a persistent key normal, erase it and write it again without the flag.
- Persistent values are written into their own chunk of the ALife save stream (id `0x0101`, next to chunk `0x0100` of plugin data), inside the same `.scop` file. Bytes and arrays are written in the same chunk format (format 1: a value has a type code and data, and an array has the number of elements and the elements), so saves made before these types appeared are read as before. Objects inside arrays are saved as ids, as everywhere.
- A **new game** erases all persistent values of the previous game.
- A **save load** first erases all persistent values, then reads the values from the save. If memory had a normal key with the same name as a persistent key in the save, the value from the save replaces it. A save without a bus chunk (made before it appeared) means "no persistent values".
- The engine reads the values from the save at the very start of the ALife load: they are already available in the Lua event `load_state`, in `alife_on_load`, and later (see "[Event sequence](../events_list/#event-sequence)").
- Normal values live in the engine until you exit the game: they survive save loads, a new game, and a Lua restart. If a value describes the state of the current game (and not, for example, an addon setting), the plugin or script must reset it itself on a new game and a load, or make it persistent.
- A level change goes through an autosave and its load: persistent values written before the change are saved to the autosave and read from it.

## The data_on_changed event

The built-in engine event `data_on_changed(key, value)`:

| Argument | Type | What it is |
|---|---|---|
| 0 | `STRING` | the key |
| 1 | the value type or `NIL` | the new value; `NIL` if the key is erased |

- It arrives only on a **real change**: a new key, another value, or another type (`GWP_T_INT` 5 and `GWP_T_NUMBER` 5 are different values), or erasing an existing key. Writing the same value gives no event. A change of the persistent flag alone gives none either.
- It arrives on a write and an erase from any source: a plugin and Lua.
- It **doesn't arrive** on a save load and on the reset of persistent values on a new game. Read the values from the save in `alife_on_load` (or later).
- The dispatch is synchronous, from inside `data_set` / `data_bus.set`: when the write returns, the subscribers have already run. A handler can write and erase keys itself, including the same one: the engine passes copies of the key and the value (with strings, bytes, and array elements) into the event.
- The event is sent only if it has subscribers.
- In Lua, the arguments arrive as usual: objects as `game_object` / a server object or `nil`, an array as a new table, bytes as a string (see the type table above). A subscription from Lua is an ordinary `RegisterScriptCallback("data_on_changed", handler)`.
- There is one event for all keys. A handler selects the keys it needs itself, for example by its owner's prefix.

## data_set

```c
GwpResult data_set(const GwpPlugin* self, const char* key, const GwpValue* value, uint32_t flags);
```

Writes a value into a key of its own addon. The engine copies the key and the value completely (strings, bytes, array elements): after the call you can free the buffers.

- `key` is `"<addon id>/<name>"`, see "[Keys and ownership](#keys-and-ownership)".
- `value` is any `GwpValue` except `GWP_T_LUA_REF` (and arrays that contain it). `GWP_T_NIL` erases the key (like `data_erase`) and returns `GWP_OK`. A string or bytes with `ptr == NULL` and `len == 0` are stored as an empty string.
- `flags` is `0` or `GWP_DATA_PERSISTENT`. Another bit (a flag of a later version) gives `GWP_ERROR_INVALID_ARGUMENT`, and nothing is written.

| Return | When |
|---|---|
| `GWP_OK` | the value is written (or unchanged; or the key is erased with `GWP_T_NIL`) |
| `GWP_ERROR_ACCESS_DENIED` | the key doesn't start with `"<own addon id>/"` |
| `GWP_ERROR_INVALID_ARGUMENT` | `self == NULL`; an invalid key (no `/`, empty on one of the sides, longer than 256); an unknown `flags` bit; `value == NULL`; `value->reserved != 0`; a type above `GWP_T_ARRAY` (a type of a later version); `GWP_T_LUA_REF` in the value or in an array; a string or bytes longer than 1 MiB or with `ptr == NULL` at `len > 0`; an array longer than 4096 elements, deeper than 8 levels, or with `items == NULL` at `count > 0`; more than 65,536 values or 16 MiB of strings and bytes including nested ones. Except for an invalid key and `self`, a message is written to the log (see "[Log messages](#log-messages)") |
| `GWP_ERROR_NOT_MAIN_THREAD` | called from a thread other than the main thread; the log gets `! [plugin:<id>] data_set called outside the main thread, ignored` |

## data_erase

```c
GwpResult data_erase(const GwpPlugin* self, const char* key);
```

Erases a key of its own addon. If the key existed, subscribers get `data_on_changed(key, nil)`.

| Return | When |
|---|---|
| `GWP_OK` | the key existed and is erased |
| `GWP_ERROR_NOT_FOUND` | there was no such key: nothing happened, and this is not a failure. If you don't care whether the key existed, just don't check the result |
| `GWP_ERROR_ACCESS_DENIED` | the key doesn't start with `"<own addon id>/"` |
| `GWP_ERROR_INVALID_ARGUMENT` | `self == NULL` or an invalid key |
| `GWP_ERROR_NOT_MAIN_THREAD` | called from a thread other than the main thread; the log gets `! [plugin:<id>] data_erase called outside the main thread, ignored` |

## data_get

```c
GwpResult data_get(const char* key, GwpValue* out);
```

Reads the value of any key: your own, another plugin's, or Lua's. `self` is not needed: the answer doesn't depend on who asks.

- Before the checks, the engine writes the value `GWP_T_NIL` into `*out` (if `out != NULL`): on any error it holds `GWP_T_NIL`.
- For `GWP_T_STRING`, `GWP_T_BYTES`, and `GWP_T_ARRAY`, the pointers (`out->u.s.ptr`, `out->u.a.items`, and everything inside the elements) look into the engine's memory and are valid **until the key is changed or erased** by anyone: your plugin, another plugin, Lua, a save load, or a new game (for a persistent key). Use the value at once or copy it; take the length from `len` / `count`. It's convenient to read through `gwp::ValueView` (`string()`, `bytes()`, `array()`, `item(i)`).
- The key format is not checked: an invalid key just won't be found.

| Return | When |
|---|---|
| `GWP_OK` | the key exists, `*out` is filled |
| `GWP_ERROR_NOT_FOUND` | there is no such key (or the key is invalid) |
| `GWP_ERROR_INVALID_ARGUMENT` | `key == NULL` or `out == NULL` |
| `GWP_ERROR_NOT_MAIN_THREAD` | called from a thread other than the main thread (no log message) |

## Lua API: the data_bus table

The engine creates the global table `data_bus` in every new Lua state before the scripts load. The store itself is not recreated: the values live in the engine, not in Lua.

| Function | What it does | Returns |
|---|---|---|
| `data_bus.get(key [, default])` | reads a value | the value; `default` (or `nil`) if there is no key or the key is invalid |
| `data_bus.set(key, value [, persistent])` | writes a value. `value = nil` erases the key. A table `{1..n}` of storable values is written as an array (a copy). `persistent`: any truthy value makes the key persistent; without it a new key is normal, and an already persistent key stays persistent | `true` means written (or erased); `false` means an invalid key or the value can't be stored (a table that is not an array, a function, a string longer than 1 MiB) |
| `data_bus.erase(key)` | erases a key | `true` if the key existed |
| `data_bus.has(key)` | whether the key exists | boolean |
| `data_bus.keys([prefix])` | a list of keys starting with `prefix` (all keys without `prefix` or if it is not a string) | an array of strings sorted in ascending (bytewise) order |
| `data_bus.info(key)` | whether the key is persistent and who wrote the value last (since 2026-11-14, needs an xrGame rebuild) | `nil` if there is no key; otherwise `{persistent = bool, writer = "lua" / "plugin:<addon id>" / "engine" / "save"}`. `"save"` means the value was read from a loaded save (the save doesn't store who wrote it). Example: before `addon_reload`, the Lua part erases its temporary keys: `not info.persistent and info.writer == "lua"` |

Details:

- An invalid key (not a string or not `"<owner>/<name>"`) in `get`, `set`, `erase`, `has` writes `! [data] data_bus.<function>: the key must be a string "<owner>/<name>", got ...` to the log and gives the "no key" answer (`default` / `false`).
- For `GWP_T_OBJECT` and `GWP_T_SERVER_OBJECT`, `get` returns `nil` if the object doesn't exist now (online or in the ALife registry), **even if `default` is passed**: the key exists, but the object is not found. You can tell this from "no key" through `data_bus.has`.
- Numbers written from Lua are stored as `GWP_T_NUMBER`. Lua reads a plugin's `GWP_T_INT` as an ordinary number.
- A `vector` and an array table read through `get` are new copies: changing them doesn't change the value in the bus, so you need to call `set` again. Each `get` of an array creates a new table: in a hot loop, read it once.
- Lua reads a plugin's `GWP_T_BYTES` as an ordinary string (with the same bytes). You can't write `GWP_T_BYTES` from Lua: a Lua string is always saved as `GWP_T_STRING`, and its bytes don't change.
- The key owner is not checked from Lua; see "[Keys and ownership](#keys-and-ownership)".

## The data_list console command

`data_list [prefix]` prints to the log all the bus values (or only the keys starting with `prefix`), sorted by key. An example of the output:

```
- [data] values with prefix my_addon/ (p = persistent):
-   p my_addon/kills                           int           42
-     my_addon/actor_in_zone                   bool          true
- [data] 2 value(s) shown, 5 total
```

- The columns are: `p` for persistent values, the key, the type (`bool`, `int`, `number`, `string`, `bytes`, `vec3`, `object`, `server_object`, `array`), and the value.
- Strings are printed in quotes, at most 200 characters (a longer one ends with `...`). Objects are printed as `id <number>`, bytes as `N byte(s)`, arrays as `N item(s)` (without content), and `vec3` as `(x, y, z)`.
- The command is available in all engine builds.
## Example: a plugin publishes and reads values

The plugin of the `my_addon` addon:

- publishes the persistent counter of NPCs killed by the actor, `my_addon/kills`: it is saved in the save, and a Lua interface can show it;
- publishes the normal value `my_addon/last_victim`: the last killed NPC (an object id);
- reads the script's value `my_script/kill_bonus` (a multiplier set by Lua) and watches its change through `data_on_changed`.

```cpp
#include <gwp/gwp.hpp>

#include <cstdint>
#include <string>
#include <string_view>

namespace
{
struct PluginState
{
    const GwpEngineApi* api = nullptr; // the table of engine functions
    const GwpPlugin* self = nullptr;   // our descriptor: data_set / data_erase need it to check the key owner
    gwp::Logger log;                   // the formatted log

    int64_t kills = 0;        // our own copy of the counter; the source of truth on load is the bus (the persistent key from the save)
    double kill_bonus = 1.0;  // a multiplier from the Lua script; 1.0 until the script writes anything
};
PluginState g_state;

// We keep the keys as constants: a typo in a key string is a frequent cause of "the value is not found".
// Our keys must start with "<addon id>/" = "my_addon/", otherwise data_set returns GWP_ERROR_ACCESS_DENIED.
constexpr const char* kKillsKey = "my_addon/kills";
constexpr const char* kLastVictimKey = "my_addon/last_victim";
// A foreign key (written by a Lua script): we can read it, but the plugin can't write it.
constexpr const char* kBonusKey = "my_script/kill_bonus";

// We publish the counter. GWP_DATA_PERSISTENT makes the key persistent: it goes into the save and stays
// persistent until data_erase, even if someone later writes it without the flag.
void publish_kills(PluginState* s)
{
    const GwpValue value = gwp::Value::integer(s->kills); // GWP_T_INT: Lua will read it as an ordinary number
    const GwpResult r = s->api->data_set(s->self, kKillsKey, &value, GWP_DATA_PERSISTENT);
    if (r != GWP_OK)
        s->log.error("data_set({}) failed: {}", kKillsKey, static_cast<int>(r));
}

// We read a number from the bus: both GWP_T_NUMBER (how Lua writes) and GWP_T_INT (how a plugin can write).
// fallback is used if there is no key or it holds a value of another type.
double read_number(const PluginState* s, const char* key, double fallback)
{
    GwpValue value;
    if (s->api->data_get(key, &value) != GWP_OK)
        return fallback; // GWP_ERROR_NOT_FOUND - there is no key (the script hasn't written it yet or erased it)
    if (value.type == GWP_T_NUMBER)
        return value.u.n;
    if (value.type == GWP_T_INT)
        return static_cast<double>(value.u.i);
    return fallback;     // someone wrote a string or bool: we don't trust it
}

// npc_on_death_callback(victim, who): an online NPC death; victim is an OBJECT, who is an OBJECT or NIL (no killer).
void GWP_CALL on_npc_death(void* user, const GwpEvent* raw)
{
    auto* s = static_cast<PluginState*>(user);
    const gwp::EventView event(raw);

    const GwpObjectId victim = event.object(0); // GWP_INVALID_OBJECT_ID if it is not a game_object
    const GwpObjectId killer = event.object(1);
    if (victim == GWP_INVALID_OBJECT_ID || killer != s->api->actor_id())
        return; // we count only kills by the actor

    // We read the multiplier right from the bus at the moment of the event: this is the current value, no separate event is needed.
    // (Here we could also take s->kill_bonus, which on_data_changed below updates.)
    const double bonus = read_number(s, kBonusKey, 1.0);
    s->kills += bonus >= 2.0 ? 2 : 1;
    publish_kills(s);

    // A normal (not persistent) value: flags = 0. We store the object id - Lua gets a game_object
    // or nil if the NPC has already gone offline or been deleted.
    const GwpValue last = gwp::Value::object(victim);
    s->api->data_set(s->self, kLastVictimKey, &last, 0);
}

// data_on_changed(key, value): arrives on every real change of ANY bus key,
// from plugins and from Lua. We select the needed key ourselves.
void GWP_CALL on_data_changed(void* user, const GwpEvent* raw)
{
    auto* s = static_cast<PluginState*>(user);
    const gwp::EventView event(raw);

    // string_view points into the engine's memory and lives until the handler exits - we compare at once.
    if (event.string(0) != kBonusKey)
        return;

    // Argument 1: the new value, NIL if the key was erased. number() returns the fallback for both NIL
    // and non-numeric types - which is exactly what we need: "no value" = the default multiplier.
    s->kill_bonus = event.number(1, 1.0);
    s->log.info("kill bonus changed: {}", s->kill_bonus);

    // Here we could also write to the bus (for example, recompute our own key):
    // the engine passed copies of the key and value into the event, so writing inside the handler is safe.
}

// alife_on_load(save_name): the persistent values from the save are already read into the bus (before this event),
// and data_on_changed does NOT arrive on load. So we restore our own state here, from the bus.
void GWP_CALL on_load(void* user, const GwpEvent* /*event*/)
{
    auto* s = static_cast<PluginState*>(user);
    s->kills = static_cast<int64_t>(read_number(s, kKillsKey, 0.0)); // no key - the save has no counter of ours
    s->kill_bonus = read_number(s, kBonusKey, 1.0);
}

// alife_on_start(reason): the start of a game session - "new_game", "load", or "level_change". It arrives before the
// save is read: the bus has already erased the persistent keys, and on a load it reads them from the save right after this event.
// So we reset the state for any reason: on a load, on_load restores it.
void GWP_CALL on_alife_start(void* user, const GwpEvent* raw)
{
    auto* s = static_cast<PluginState*>(user);
    s->kills = 0;
    // We don't touch kill_bonus: the Lua script holds it, and changes arrive in on_data_changed.
    // A new game: we publish 0 at once, so scripts see the key in the new game too. On a load we don't publish:
    // the value from the save will replace this key anyway, and if the save has none, on_load starts from zero.
    if (gwp::EventView(raw).string(0) == "new_game")
        publish_kills(s);
    // my_addon/last_victim is a normal key: it would survive both a load and a new game.
    // The "last victim" state belongs to the current game, so we erase it ourselves.
    // GWP_ERROR_NOT_FOUND if there was no key: for us this is not an error, so we don't check the result.
    s->api->data_erase(s->self, kLastVictimKey);
}
} // namespace

GWP_PLUGIN_INIT
{
    // ... the version check and filling out, as in the plugin template (entry_point.md) ...

    // The functions of the data group are in GwpEngineApi right after the save group. If the plugin can end up on an engine
    // build without them, we check for their presence instead of reading a field past the end of the table (versioning.md).
    if (!GWP_API_HAS(api, data_get))
        return GWP_ERROR;

    g_state.api = api;
    g_state.self = self;
    g_state.log.reset(api, self);

    // data_on_changed is a built-in engine event: the subscription is ordinary, like for any event.
    api->event_subscribe(self, "data_on_changed", &on_data_changed, &g_state);
    api->event_subscribe(self, "npc_on_death_callback", &on_npc_death, &g_state);
    api->event_subscribe(self, "alife_on_load", &on_load, &g_state);
    api->event_subscribe(self, "alife_on_start", &on_alife_start, &g_state);
    return GWP_OK;
}
```

A plugin on `gwp::Plugin` makes the same calls through `api()` and `self()`. Typed wrappers over `data_set` / `data_get` (`gw::shared::data::set_number`, `get_number`, ...), which add the `"<addon id>/"` prefix themselves, are in the shared `gw_shared` library (see "[Build: shared plugin code](../../build/#shared-plugin-code)"). The `GlobalWar/addons/examples/gw_sample_save` sample publishes its counter this way.

## Example: Lua reads a plugin value and writes its own

The script `my_script.script` sets the multiplier `my_script/kill_bonus`, which the plugin from the example above reads, and shows the plugin's counter `my_addon/kills`.

```lua
-- Bus keys: "<owner>/<name>". A script writes its own keys under its own owner name ("my_script/..."),
-- and only reads the plugin's keys ("my_addon/..."), although Lua can technically write any key.
local KEY_BONUS = "my_script/kill_bonus"
local KEY_KILLS = "my_addon/kills"
local KEY_LAST_VICTIM = "my_addon/last_victim"

-- The script sets the multiplier. The third argument true is persistent: the value goes into the save
-- and comes back on load. The key stays persistent until data_bus.erase, even with a write without the flag.
function set_kill_bonus(bonus)
  -- set returns false if the key is invalid or the value can't be stored (a table that is not an array, a function)
  if not data_bus.set(KEY_BONUS, bonus, true) then
    utils.debug("my_script: cannot store kill bonus")
  end
  -- A number from Lua is stored as GWP_T_NUMBER; the plugin gets data_on_changed(KEY_BONUS, bonus)
  -- only if the value really changed.
end

-- We read the plugin's value at any moment - no subscription is needed.
function show_kills()
  -- The second argument is the default value: the plugin is not installed or hasn't written the key yet.
  local kills = data_bus.get(KEY_KILLS, 0)
  utils.debug("my_script: actor kills = %s", kills)

  -- For objects, get returns a game_object, or nil if the object is not online now.
  -- The default is not substituted for such a key: the key exists, but the object doesn't.
  local victim = data_bus.get(KEY_LAST_VICTIM)
  if victim then
    utils.debug("my_script: last victim = %s", victim:name())
  elseif data_bus.has(KEY_LAST_VICTIM) then
    utils.debug("my_script: last victim is offline")
  end
end

-- A reaction to changes: there is one event for all bus keys, we select our own by the key name.
local function on_data_changed(key, value)
  if key == KEY_KILLS then
    -- value is the new value (a number) or nil if the key was erased
    utils.debug("my_script: kills changed to %s", value)
  end
end

-- All the plugin's keys: keys returns a sorted array of strings.
function dump_plugin_keys()
  for _, key in ipairs(data_bus.keys("my_addon/")) do
    utils.debug("my_script: %s = %s", key, data_bus.get(key))
  end
end

function on_game_start()
  -- data_on_changed is a built-in engine event; the subscription is ordinary, like for script events.
  RegisterScriptCallback("data_on_changed", on_data_changed)
end
```

## Example: arrays

A list of values (for example, ids of smart terrains that the plugin considers dangerous) goes into the bus under one key as an array. The plugin:

```cpp
#include <gwp/gwp.hpp>

#include <vector>

// We publish a list of server object ids (smart terrains). An array is a GWP_T_ARRAY with a pointer to the elements:
// the engine copies them completely inside data_set, so the vector can be local.
void publish_dangerous_smarts(const GwpEngineApi* api, const GwpPlugin* self, const std::vector<GwpObjectId>& ids)
{
    std::vector<GwpValue> items;
    items.reserve(ids.size());
    for (const GwpObjectId id : ids)
        // We put the id as a number, not as GWP_T_SERVER_OBJECT: a server object that is no longer in ALife would arrive in Lua
        // as nil and make a "hole" in the table (ipairs would stop at it). A number doesn't vanish.
        items.push_back(gwp::Value::integer(id));

    // At most 4096 elements, otherwise GWP_ERROR_INVALID_ARGUMENT. persistent: the list goes into the save.
    const GwpValue list = gwp::Value::array(items);
    api->data_set(self, "my_addon/dangerous_smarts", &list, GWP_DATA_PERSISTENT);
}

// We read an array written by a Lua script: a table {1..n} arrives as a GWP_T_ARRAY.
double sum_of_weights(const GwpEngineApi* api)
{
    GwpValue value;
    if (api->data_get("my_script/weights", &value) != GWP_OK)
        return 0.0; // GWP_ERROR_NOT_FOUND: the script hasn't written anything yet
    // ValueView doesn't let you read the wrong union member: not an array - an empty array(), not a number - the fallback.
    // The elements live until the key is changed, so we compute at once, without saving pointers.
    double total = 0.0;
    for (const GwpValue& item : gwp::ValueView(&value).array())
        total += gwp::ValueView(&item).number(0.0);
    return total;
}
```

The Lua script:

```lua
-- A table with keys exactly 1..n is saved as an array. Numbers, strings, bool, vector, objects
-- and nested tables of the same kind are fine; functions and tables with other keys are not (set returns false).
function set_weights()
  local ok = data_bus.set("my_script/weights", { 1.5, 2, 0.25 }, true)
  if not ok then
    utils.debug("my_script: weights not stored")
  end
end

function show_dangerous_smarts()
  -- get returns a NEW table on every call: changes in it don't change the bus.
  -- The second argument is the default value if the plugin hasn't written anything.
  local smarts = data_bus.get("my_addon/dangerous_smarts", {})
  for _, id in ipairs(smarts) do
    -- the elements are numbers (a plugin's GWP_T_INT is read as an ordinary number); we look up the object ourselves
    -- and check it: the smart terrain could have been deleted after the plugin wrote the list
    local smart = alife_object(id)
    if smart then
      utils.debug("my_script: dangerous smart %s", smart:name())
    end
  end
end
```

## Log messages

All bus messages carry the `[data]` tag, except the message about a call from a thread other than the main thread, which carries the plugin's tag.

| Message | What happened | What to do |
|---|---|---|
| `! [data] plugin:<id>: value of '<key>' is invalid (type N, reserved N, a NULL pointer, a string over 1 MiB, an array over its limits, more than 65536 values or 16 MiB of strings in total)` / `! [data] Lua: ...` | the value failed the general `GwpValue` check: `reserved != 0`, a type above `GWP_T_ARRAY`, `ptr == NULL` at `len > 0`, a string or bytes longer than 1 MiB, an array longer than 4096, deeper than 8 levels, or with `items == NULL`, more than 65,536 values or 16 MiB of strings including nested ones; the write is rejected | fix the value; the `reserved` field is always `0` (`gwp::Value::*` does this) |
| `! [data] plugin:<id>: value of '<key>' cannot be stored: <reason>` / `! [data] Lua: ...` | the value can't be stored: `a Lua table or userdata without a native form (GWP_T_LUA_REF)` means a table that is not an array, a function, or unknown userdata (including inside an array); the write is rejected (a string longer than 1 MiB is already rejected by the general check above) | store simple values and arrays; split another table into keys or serialize it into a string |
| `! [plugin:<id>] data_set '<key>': unknown flags 0x<bits> (a flag of a later version?)` | `flags` has a bit other than `GWP_DATA_PERSISTENT`; the write is rejected | pass `0` or `GWP_DATA_PERSISTENT` |
| `! [data] data_bus.<function>: the key must be a string "<owner>/<name>", got <key or type>` | a non-string key, or a key without `/`, with an empty part, or longer than 256 bytes, was passed to a Lua function | fix the key |
| `! [plugin:<id>] data_set called outside the main thread, ignored` / `data_erase ...` | the function was called from a plugin worker thread | call the bus functions only from the main thread |
| `! [data] save data: format N is not supported, ignored` | the bus chunk in the save is written in another format | the persistent values from this save are not loaded |
| `! [data] save data is truncated or corrupted, the rest is ignored` | the bus chunk in the save is truncated or damaged | the values before the break point are loaded, the others are not |
| `  [data] save data: N value(s) loaded` | how many persistent values were read from the save; only with the `-addon_debug` key | — |

## Group functions

| Function | Thread | Description |
|---|---|---|
| `data_set(self, key, value, flags)` | main | write a value into a key of its own addon; `GWP_T_NIL` erases; `GWP_DATA_PERSISTENT` means into the save |
| `data_erase(self, key)` | main | erase a key of its own addon; `GWP_ERROR_NOT_FOUND` means there was no key |
| `data_get(key, out)` | main | read the value of any key; `GWP_ERROR_NOT_FOUND` means there is no key |

The functions are in `GwpEngineApi` right after the `save` group, version 0.1. Availability check: `GWP_API_HAS(api, data_get)` (see "[Versions and compatibility](../versioning/)").