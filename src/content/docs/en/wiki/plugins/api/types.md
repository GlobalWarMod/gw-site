---
title: "Plugin API: types and constants"
description: "Common types used in all function groups. Types that belong to one group are described on that group's page."
sidebar:
  label: "Types and constants"
  order: 118
importedUpdated: 2026-11-18
---

Common types used in all function groups. Types that belong to one group are described on that group's page.

## Example

The types of this page in one place: an object id, a `GwpValue` value, and a `GwpResult` code.

```cpp
// Inside a gwp::Plugin descendant class of the addon my_addon:
// api() is the GwpEngineApi table, self() is the GwpPlugin descriptor
const GwpObjectId actor = api()->actor_id(); // uint16_t
if (actor == GWP_INVALID_OBJECT_ID) // 0xFFFF: no level or actor
    return;
// GwpValue is built by the gwp::Value helper: it sets type itself
// and zeroes reserved (otherwise the engine answers INVALID_ARGUMENT)
const GwpValue value = gwp::Value::object(actor);
// GwpResult is int32_t. Compare with GWP_OK, not with an error code:
// new API versions may bring new codes
const GwpResult r = api()->data_set(self(), "my_addon/actor", &value, 0);
if (r != GWP_OK)
    log().warn("data_set failed: code {}", r);
```

## Types

| Name | Description |
|---|---|
| `GwpPlugin` | an opaque plugin descriptor issued by the engine in `gwp_plugin_init`; its contents are not accessible, and it is passed to engine functions as is |
| `GwpEngineApi` | the table of engine functions, see "[Base functions](../core/)" |
| `GwpPluginDesc` | the plugin description, see "[Entry point](../entry_point/)" |
| `GwpPluginInitFn` | the pointer type of `gwp_plugin_init` |
| `GwpObjectId` | `uint16_t`, a game object id |

## Event types

Details are on the page "[Events](../events/)".

| Name | Description |
|---|---|
| `GwpEventId` | `uint32_t`, an event id; obtained from a name by the `event_id` function and does not change while the game runs; `0` is invalid |
| `GwpSubscriptionId` | `uint32_t`, a subscription id, returned by `event_subscribe` and `event_subscribe_ex`; `0` is invalid |
| `GwpValueType` | the type of a `GwpValue` value: `GWP_T_NIL`, `GWP_T_BOOL`, `GWP_T_INT`, `GWP_T_NUMBER`, `GWP_T_STRING`, `GWP_T_VEC3`, `GWP_T_OBJECT`, `GWP_T_SERVER_OBJECT`, `GWP_T_LUA_REF`, `GWP_T_BYTES` (binary data in `u.s`), `GWP_T_ARRAY` (an array in `u.a`). Read an unfamiliar type (from a newer version) as `GWP_T_LUA_REF`: the value exists, but its contents are not accessible. See "[GwpValue values](../events/#gwpvalue-values)" |
| `GwpValue` | a typed value: an event argument or a result. The `type` field is `uint32_t` (the size of an `enum` depends on the compiler), `reserved` is always 0 (otherwise the engine rejects the value with `GWP_ERROR_INVALID_ARGUMENT`), and the value is in the union `u` |
| `GwpString` | a string with a length: `ptr` (UTF-8, not always null-terminated) and `len`; for `GWP_T_BYTES`, any bytes. A plugin cannot pass a string or bytes longer than 1 MiB (1,048,576 bytes): `GWP_ERROR_INVALID_ARGUMENT`. `ptr == NULL` is allowed only with `len == 0`: in Lua it is `nil` (for `GWP_T_BYTES`, an empty string), in the copies the engine keeps, an empty string |
| `GwpArray` | the elements of a `GWP_T_ARRAY` array: `items` (`count` `GwpValue` values) and `count` (up to 4096); array nesting is up to 8 levels; in total in one value, no more than 65,536 values and 16 MiB of strings and bytes (the sum of `len`) including nested ones (an array or string shared by several elements is counted at each reference). From Lua, a table with keys exactly `1..n` arrives as an array; in Lua an array becomes a new table `1..count`, see "[How Lua values become GwpValue](../events/#how-lua-values-become-gwpvalue-and-back)" |
| `GwpEvent` | what a handler receives: `size` (the size of the engine's struct), `flags` (`GWP_EVENT_FLAG_*`), `id`, `argc`, `name`, `argv`, `result`; valid only during the call |
| `GwpEventHandler` | the handler type: `void GWP_CALL handler(void* user, const GwpEvent* event)` |
| `GwpEventBatchHandler` | the batch handler type: `void GWP_CALL handler(void* user, uint32_t count, const GwpEvent* events, uint32_t stride)`. `events` is `count` records accumulated since the last delivery, in send order, `stride` bytes apart (step by `stride`, not by the plugin's `sizeof(GwpEvent)`); the arguments are deep copies as of the send moment (strings, bytes, and array elements too), `result` of the records is `NULL`; everything is valid only during the call. See "[Events](../events/#batches-gwp_subscribe_batch)" |
| `GwpSubscribeOptions` | the `event_subscribe_ex` options: `size` (the plugin's `sizeof(GwpSubscribeOptions)`; the engine reads only the first `size` bytes, less than the end of the `object` field is a refusal), `flags` (`GWP_SUBSCRIBE_*`; an unknown bit is a refusal), `throttle_ms` (no more often than once per interval, ms; with batches, the minimum interval between deliveries; `0` means no limit), `max_batch` (how many records to accumulate between deliveries, `0` means 4096), `batch_handler` (the batch handler, required with `GWP_SUBSCRIBE_BATCH`), `object` (with `GWP_SUBSCRIBE_OBJECT`: the object id, it must be online), `reserved` (0; another value is a refusal), `reserved2` (0; another value is a refusal if `size` covers it; closes the alignment tail on a 64-bit platform), `priority` (the call order among plugins: greater means earlier, `0` is the default; an engine without the `task_async` step does not read the field), `reserved3` (the last field, 0; another value is a refusal if `size` covers it). Zero the struct and set `size`. See "[Events](../events/#gwpsubscribeoptions-options)" |

## GwpResult result codes

`GwpResult` is an `int32_t`, and the codes are `#define` constants, not an `enum`: the size of an `enum` depends on the compiler, and the type crosses the engine–plugin boundary. The same goes for `GwpLogLevel` (`GWP_LOG_DEBUG` ... `GWP_LOG_ERROR`). Compare the result with `GWP_OK`, not with a specific error code: later versions may add new codes.

| Value | Meaning |
|---|---|
| `GWP_OK` | success |
| `GWP_ERROR` | a general error |
| `GWP_ERROR_VERSION_MISMATCH` | an incompatible API version |
| `GWP_ERROR_NOT_MAIN_THREAD` | the function was called not from the main thread |
| `GWP_ERROR_INVALID_ARGUMENT` | a wrong argument |
| `GWP_ERROR_ACCESS_DENIED` | no rights for the operation: for example, `data_set` / `data_erase` with a key outside the prefix `"<addon id>/"` or `cvar_register_*` / `cvar_set_*` with a name outside the prefix `<addon id>_` or someone else's variable, see "[Data bus](../data/#keys-and-ownership)" |
| `GWP_ERROR_NOT_FOUND` | nothing broke, but what was sought is not there: no key, object, function, timer, or event with such an id |
| `GWP_ERROR_NOT_SUPPORTED` | an unknown flag or a value of a newer version, a deprecated function |
| `GWP_ERROR_INVALID_STATE` | not now: there is no game or level, a call from inside the same callback, too deep event nesting |
| `GWP_ERROR_CRASHED` | the called code (Lua or a plugin) crashed; details are in the log |


## GwpLogLevel log levels

| Value | When it is output |
|---|---|
| `GWP_LOG_DEBUG` | only with the `-addon_debug` launch key |
| `GWP_LOG_INFO` | always |
| `GWP_LOG_WARNING` | always |
| `GWP_LOG_ERROR` | always |

## Constants and macros

| Name | Description |
|---|---|
| `GWP_INVALID_OBJECT_ID` | `0xFFFF`, "no object" |
| `GWP_INVALID_EVENT_ID` | `0`, an invalid event id |
| `GWP_INVALID_SUBSCRIPTION_ID` | `0`, an invalid subscription id |
| `GWP_EVENT_HAS_RESULT` | `0x1`, the `event_declare` / `event_declare_ex` flag: the event has a result, see "[Events](../events/#event-result)". Other bits of the `event_declare*` flags give `GWP_ERROR_INVALID_ARGUMENT` |
| `GWP_EVENT_FLAG_ENGINE` | `0x1`, a bit of `GwpEvent::flags`: the event was sent by the engine itself (not a Lua script and not a plugin), see "[Events](../events/#handler-and-gwpevent)" |
| `GWP_SUBSCRIBE_BATCH` | `0x1`, the `GwpSubscribeOptions::flags` flag: accumulate events and deliver them once per frame in one `batch_handler` call, see "[Events](../events/#batches-gwp_subscribe_batch)" |
| `GWP_SUBSCRIBE_OBJECT` | `0x2`, the `GwpSubscribeOptions::flags` flag: only dispatches where the first argument is the object `object` (game or server); the subscription ends by itself when the object goes offline, see "[Events](../events/#subscribing-to-events-of-one-object-gwp_subscribe_object)" |
| `GWP_DATA_PERSISTENT` | `0x1`, the `data_set` flag: the value is saved into the save; a new game erases it, a save load replaces it, see "[Data bus](../data/#persistent-values-and-lifecycle)" |
| `GWP_TIMER_REAL_TIME` | `0x1`, the `timer_start` flag: the timer runs on level time (real seconds without pause) instead of game time, see "[Timers](../timers/#game-time-and-level-time)" |
| `GWP_TIMER_PERSISTENT` | `0x2`, the `timer_start` flag: the timer is saved into the save and returns on load, see "[Timers](../timers/#save-new-game-and-level-change)" |
| `GWP_CALL` | the calling convention for functions at the boundary (`__cdecl` on Windows); specify it on your own handlers |
| `GWP_EXPORT` | exporting a symbol from the library; used by the `GWP_PLUGIN_INIT` macro |
| `GWP_PLUGIN_INIT` | the declaration of the `gwp_plugin_init` entry point |
| `GWP_PLUGIN_ENTRY_NAME` | the string `"gwp_plugin_init"` |
| `GWP_PLUGIN_DESC_MAX_SIZE` | `4096`, the upper bound of `sizeof(GwpPluginDesc)` in any API version; the engine passes a buffer of this size to `gwp_plugin_init` |
| `GWP_API_VERSION_MAJOR`, `_MINOR`, `_PATCH`, `GWP_API_VERSION`, `GWP_MAKE_VERSION`, `GWP_API_HAS` | see "[Versions and compatibility](../versioning/)" |
| `GWP_DEPRECATED` | an empty marker macro for a deprecated function in a `gwp_api.h` comment, see "[Deprecated functions](../versioning/#deprecated-functions)" |
| `GWP_STATIC_ASSERT(cond, msg)` | a layout check at compile time: `static_assert` in C++, `_Static_assert` in C11, a negative-size array in C89/C99; one check per line, see "[Structs, arrays, and reserved fields](../versioning/#structures-arrays-and-reserved-fields)" |
