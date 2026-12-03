---
title: "Plugin API: the gwp::Plugin class"
description: "gwp::Plugin is the base class of a C++ plugin from gwp.hpp. It handles the entry point, version checks, subscriptions, the save block, timers, binders and ImGui windows."
sidebar:
  label: "gwp::Plugin class"
  order: 43
importedUpdated: 2026-11-20
---

`gwp::Plugin` is the base class of a C++ plugin from the `gwp.hpp` header. It handles the C interface protocol (entry point, version checks, `GwpPluginDesc`, unload), event subscriptions, the plugin data block in the save, timers, object binders and ImGui windows. A plugin is a derived class that overrides only the handlers it needs.

The class is compiled into the plugin and does not affect compatibility with the engine: the engine sees only `gwp_plugin_init` and the `GwpEngineApi` table. Plugins written in C and plugins with manual control need `gwp_api.h` — see "[Entry point and plugin description](../entry_point/)".

## Why the class exists

Without the class, every plugin repeats the same things: it checks versions, fills in `GwpPluginDesc`, keeps its state in a global structure and passes it through `user`, wraps handlers in `try`/`catch`, and reads and writes the save block itself. The class does this once:

| What the class does | What it looks like in a plugin |
|---|---|
| The `gwp_plugin_init` entry point and the `gwp_plugin_api_built` export, the `GWP_API_FITS` version check (the reason for a refusal goes to the log), `GwpPluginDesc`, `on_unload`, exception catching | `GWP_DEFINE_PLUGIN(MyPlugin)` |
| Subscriptions with lambdas or class methods; handlers are kept until unload | `subscribe("npc_on_death_callback", [this](const gwp::EventView& e) { ... })` |
| Batch subscriptions, throttling, per-object subscriptions, priority; unsubscribe by id | `subscribe_batch("npc_on_update", 5000, 2000, [this](std::span<const GwpEvent> events) { ... })`, `auto id = subscribe_object("npc_on_update", npc, ...)`, `unsubscribe(id)` |
| The addon data block in the save, with a version and a compatibility declaration | `on_game_start`, `on_save(gwp::BinaryWriter&)`, `on_load(gwp::BinaryReader&, version)`, `save_version()`, `save_min_compatible_version()` |
| Timers without choosing an event: one `"<addon id>_on_timer"` event for all timers of the plugin | `timer_start("hour", 3600.0, 3600.0, GWP_TIMER_PERSISTENT)` and `on_timer(name)` / `on_timer_event(name, e)` |
| Object binders: the `gwp::Binder` class instead of a table of callbacks; all of them are removed before `on_unload` | `bind("AI_STL_S", nullptr, m_stalkers)` |
| A plugin window in the "Addons" menu of the F10 editor: the `gwp::ImGuiTool` class, the `gwp::Ui` widget wrapper; exceptions from `draw` close the window | `imgui_tool_register(m_tool, options)` — "[ImGui tools](../imgui/)" |
| A logger bound to the plugin | `log().info("x = {}", x)` |

The raw API is still available through `api()` and `self()`: the class hides nothing, it only removes repeated code.

## Minimal plugin

This is the sample addon `GlobalWar/addons/examples/gw_sample_hello`:

```cpp
// gwp.hpp = C interface (gwp_api.h) + C++ helpers: gwp::Plugin, gwp::Logger, gwp::EventView, ...
#include <gwp/gwp.hpp>

// The plugin is a class derived from gwp::Plugin. The base class handles the C interface protocol (entry point,
// version checks, unload); the plugin overrides only the handlers it needs.
class HelloPlugin : public gwp::Plugin
{
    // Called from gwp_plugin_init: when the game starts, before the main menu, before any Lua runs.
    // There is no level and no game objects yet - only preparation here. GWP_OK keeps the plugin loaded.
    GwpResult on_init() override
    {
        // log() is a gwp::Logger bound to this plugin: the format string is checked at compile time.
        // addon_id() is the id from our addon.ltx; addon_version / engine_build_id are engine functions via api().
        log().info("loaded: addon {} {}, engine build {}", addon_id(), api()->addon_version(self()),
            api()->engine_build_id());
        log().debug("printed only when the game runs with -addon_debug");
        return GWP_OK;
    }

    // Called right before the DLL is unloaded (game exit, plugin crash, plugin_reload). Release the plugin's resources here.
    void on_unload() override { log().info("unloaded"); }
};

// Declares the exported gwp_plugin_init entry point: creates HelloPlugin and calls its on_init.
GWP_DEFINE_PLUGIN(HelloPlugin)
```

All a plugin needs is one header, one class and one macro. Handlers can be private: the base class calls them through virtual functions.

## Full example

The plugin counts NPC deaths, keeps the counter and the name of the last victim in the save (format version 2, with reading of the old version 1), writes to the log once per game hour, and gets NPC updates in batches. The same code is explained part by part in the samples `gw_sample_events`, `gw_sample_save` and `gw_sample_timers`.

```cpp
#include <gwp/gwp.hpp>

#include <span>
#include <string>
#include <string_view>

class MyPlugin : public gwp::Plugin
{
    // --- plugin state: ordinary class fields ---------------------------------------------------------
    // You need neither a user pointer nor a global state structure: handlers are lambdas that capture this
    // or class methods, and the object lives from gwp_plugin_init to on_unload.

    // Data stored in the save. The byte layout that on_save writes:
    //  - version 1: deaths
    //  - version 2: deaths, last_victim
    uint32_t deaths = 0;
    std::string last_victim;

    // --- load and unload -----------------------------------------------------------------------------

    // Called from gwp_plugin_init, after the base class has checked versions and filled in GwpPluginDesc.
    // Subscribe to events here. Returning anything but GWP_OK means the plugin does not load (on_unload is not called).
    GwpResult on_init() override
    {
        // subscribe(name, handler): the handler is a lambda, a functor or a bound method; it receives
        // gwp::EventView. You can subscribe before Lua starts: the bus remembers the name. The class keeps the
        // handler until unload; after on_unload the engine removes all subscriptions of the plugin itself.
        subscribe("npc_on_death_callback", [this](const gwp::EventView& e) {
            // npc_on_death_callback(victim, killer): argument 0 is the victim's game_object, 1 is the killer
            // (can be nil in Lua: then object(1) returns GWP_INVALID_OBJECT_ID, and object_name() is empty).
            ++deaths;
            last_victim = object_name(e.object(0)); // copy: string_view lives only during the call
            log().info("npc {} killed by {} (total {})", last_victim, object_name(e.object(1)), deaths);
        });

        // An event with a result: actor_on_before_hit(hit, bone). The plugin does not get the flags table that Lua passes
        // as the third argument; it gets it through the event result. set_result(false) would cancel the hit;
        // here we only read the current value (another subscriber may have cancelled it already).
        subscribe("actor_on_before_hit", [this](const gwp::EventView& e) {
            log().debug("actor hit, bone {}, allowed so far: {}", e.integer(1), e.result_bool());
        });

        // Batches: the engine collects all npc_on_update(npc, storage) and delivers them in one call, here no more often than
        // once per 5 seconds and no more than 2000 records between deliveries (extra ones are dropped with a warning).
        // std::span is a "window" over the array of engine records: no copying, valid only during the call.
        // Returns false on an engine without event_subscribe_ex - then you can use a plain subscribe.
        if (!subscribe_batch("npc_on_update", 5000, 2000, [this](std::span<const GwpEvent> events) {
                uint32_t online = 0;
                for (const GwpEvent& raw : events)
                {
                    // Records are copies at the time of sending: the NPC may have gone offline since then, so we check.
                    const gwp::EventView e(&raw);
                    online += api()->object_exists(e.object(0)) ? 1 : 0;
                }
                log().debug("npc_on_update: {} updates, {} NPC still online", events.size(), online);
            }))
        {
            log().warn("engine without batch subscriptions, npc_on_update is not tracked");
        }

        // You cannot start timers yet: there is no game. Start them in actor_on_spawn - it comes on every
        // game start: new game, load, level change and loading a save of the same level from the game.
        subscribe("actor_on_spawn", [this](const gwp::EventView&) {
            // Game time, repeat every 3600 game seconds, PERSISTENT - the timer is written to the save.
            // timer_start_if_missing: if the timer came back from the save, leave it alone - it kept its remaining time.
            timer_start_if_missing("hour", 3600.0, 3600.0, GWP_TIMER_PERSISTENT);
            // Level time (real seconds without pause), one-shot, not in the save: 5 seconds after the actor appears.
            // timer_start replaces an existing timer with the same name.
            timer_start("greeting", 5.0, 0.0, GWP_TIMER_REAL_TIME);
        });
        return GWP_OK;
    }

    // Before the DLL is unloaded (game exit, plugin crash, plugin_reload). You do not need to unsubscribe; release only your own resources.
    void on_unload() override { log().info("unloaded after {} deaths", deaths); }

    // --- data in the save ----------------------------------------------------------------------------

    // alife_on_start(reason): the start of a game session - "new_game", "load" or "level_change".
    // Comes BEFORE the save is read: forget the previous game. On load, on_load follows and returns the
    // saved values; on a new game nothing follows, and the reset state stays.
    void on_game_start(std::string_view reason) override
    {
        deaths = 0;
        last_victim.clear();
        log().debug("game session starts: {}", reason);
    }

    // The layout version that on_save writes. Increase it on every layout change
    // and read old versions in on_load by the version argument.
    uint32_t save_version() const override { return 2; }

    // alife_on_before_save: everything written to out goes to the save as this addon's block
    // with the save_version() version. Write nothing - there is no block in the save (the old block is removed).
    void on_save(gwp::BinaryWriter& out) override
    {
        out.write(deaths);             // any trivially copyable value: numbers, bool, simple structures
        out.write_string(last_victim); // a string: u32 length + bytes
    }

    // alife_on_load: the block written by on_save. NOT called if the save has no block of this addon
    // (the save was made before the addon was installed): then the reset from on_game_start stays. version is the
    // save_version() of the plugin that wrote the block; a block with a version newer than the current one is skipped by the class with a warning
    // unless the writing plugin declared compatibility with our version (save_min_compatible_version).
    void on_load(gwp::BinaryReader& in, uint32_t version) override
    {
        // Read in the same order as written. read_or returns 0 if the data ran out (in.ok() becomes false).
        deaths = in.read_or<uint32_t>(0);
        if (version >= 2)                 // version 1 had no name: last_victim stays empty
            in.read_string(last_victim);
        // Checking in.ok() here is optional: the class itself writes a warning if the block turned out
        // shorter than expected. But if the truncated data cannot be used - check and reset.
        log().info("loaded: {} deaths, last victim '{}'", deaths, last_victim);
    }

    // --- timers --------------------------------------------------------------------------------------

    // All timers of the plugin arrive here, name is the name from timer_start.
    void on_timer(std::string_view name) override
    {
        if (name == "hour")
            log().info("one more game hour passed (game time {} ms)", api()->game_time_ms());
        else if (name == "greeting")
            log().info("5 seconds on the level");
    }
};

// The entry point. The second argument (optional) is the minimum engine Plugin API version; by default it is
// GWP_API_VERSION - the version of the headers the plugin was built with:
// GWP_DEFINE_PLUGIN(MyPlugin, GWP_MAKE_VERSION(0, 1, 0))
GWP_DEFINE_PLUGIN(MyPlugin)
```

## The GWP_DEFINE_PLUGIN macro

```cpp
GWP_DEFINE_PLUGIN(Type)           // api_min = GWP_API_VERSION: the version of the headers the plugin was built with
GWP_DEFINE_PLUGIN(Type, api_min)  // your own minimum engine API version, for example GWP_MAKE_VERSION(0, 1, 0)
```

The macro expands into the exported `gwp_plugin_init` entry point (through `GWP_PLUGIN_INIT`), which:

1. creates a `Type` object with `new (std::nothrow)`; if memory runs out, it returns `GWP_ERROR`;
2. calls `plugin->init(api, self, out, api_min)` — see "[Object lifecycle](#object-lifecycle)";
3. if `init` returned anything but `GWP_OK`, deletes the object (`on_unload` is **not called**) and returns that code to the engine — the plugin does not load.

Requirements: `Type` inherits `gwp::Plugin` and has a default constructor; the macro is written exactly once per library, at namespace scope (not inside `namespace { }` and not inside a class).

The macro's `api_min` is the second check after the manifest. The engine first compares its own version with `[plugin] api_min` from `addon.ltx` (without it, with `[addon] api_min`) and does not load the library on a mismatch; then `init` compares `api->api_version` with the macro's `api_min` and returns `GWP_ERROR_VERSION_MISMATCH`. Keep both values the same: pass `GW_PLUGIN_API_MIN` to the macro — `gw_add_plugin` takes it from `addon.ltx` (`GWP_DEFINE_PLUGIN(MyPlugin, GW_PLUGIN_API_MIN)`, see "[The gw_add_plugin function](../../build/#the-gw_add_plugin-function)"). If `addon.ltx` has no `api_min`, this name is not defined.

By default `api_min` is `GWP_API_VERSION`: the plugin will not load on an older engine, but all functions of its header are in the table. A lower value lets it load on an older engine of the same version line (before 1.0 — with the same `0.MINOR`); then check each function newer than `api_min` with `GWP_API_HAS(api(), name)` before calling it (see "[Versions and compatibility](../versioning/#checking-that-a-function-exists)"). Class methods that rely on optional groups (`subscribe_batch`, timers, binders) check them themselves.

## Object lifecycle

| Step | When | What happens |
|---|---|---|
| 1. Constructor | inside `gwp_plugin_init`, before the version checks and binding to the engine | `api()` and `self()` are still `nullptr`, `log()` silently skips messages, `addon_id()` is empty. Do not call the engine in the constructor or in field initializers — do everything that needs the engine in `on_init`. Constructors of the library's static objects run even earlier, when it loads — including for a plugin that will then be refused over a version mismatch |
| 2. `init` | right after the constructor | checks `api != nullptr`, `out != nullptr` and `GWP_API_FITS(api, api_min)` — the table's major version (before 1.0 — the `0.MINOR` pair) and `api->api_version >= api_min`. Otherwise it writes the reason to the log (`gwp::log_version_refusal`: `Plugin API mismatch, the plugin does not load: built with Plugin API ..., needs ... or newer of the same major ..., the engine has ...`) and returns `GWP_ERROR_VERSION_MISMATCH` without calling any other engine function; it remembers `api`, `self`, `addon_id` and binds the logger; fills in `out` (`abi_major`, `size`, `api_min`, `api_built = GWP_API_VERSION`, `reserved = 0`, `on_unload`, `user = this`); subscribes the save hooks to `alife_on_start`, `alife_on_before_save`, `alife_on_load`; calls `on_init()` |
| 3. `on_init` | from `init`, when the game starts, before the main menu | subscriptions, declaring your own events, reading your own files. `GWP_OK` — the plugin is loaded. An exception from `on_init` is caught: `init failed: <text>` is written to the log and `GWP_ERROR` is returned |
| 4. Refusal | `init` returned anything but `GWP_OK` | the macro deletes the object, `on_unload` is not called; the engine removes everything the plugin managed to register in `on_init` (subscriptions, including save hooks, binders, console variables, open configs and so on) and unloads the library |
| 5. Game | until exit, plugin crash or `plugin_reload` | the engine calls subscription handlers, save hooks and the timer event — all on the main thread. The object lives all this time, so lambdas can capture `this` |
| 6. `on_unload` | game exit (after Lua stops), the start of the frame after a plugin crash, `plugin_reload` | called through `GwpPluginDesc::on_unload`; before it the class removes all its binders (`unbind_all`): attached objects get `on_destroy` while the plugin's fields are still alive; an exception is caught (`on_unload failed`) |
| 7. Destructor | right after `on_unload`, inside the same call | `delete` of the object. The engine table is still valid. After that the engine removes all subscriptions of the plugin and unloads the library — you do not need to unsubscribe in `on_unload` |

`GWP_DEFINE_PLUGIN` creates one instance per library. Free functions can reach it through a pointer saved in `on_init`, but it is simpler to keep all the logic in class methods.

After a plugin crash and on `plugin_reload`, the library is unloaded and loaded again in the same process: after a crash the unload happens at the start of the next frame and the load at the next game load (no more than two automatic restarts per game run); on `plugin_reload` both happen at the start of the next frame. The steps repeat from the first one, with a new object and freshly initialized static data. A plugin reloaded by `plugin_reload` in the middle of a game does not get this game's `alife_on_start`, so `on_game_start` and `on_load` do not come until the next save load; the engine warns about this in the log (see "[Plugin crash and restart](../../loading/#plugin-crash-and-restart)").

## Class methods

### Public

Called by the macro and by plugin code. The "Thread" column says which thread you can call from (see "[Interface rules and threads](../conventions/)").

| Method | Thread | Description |
|---|---|---|
| `Plugin()`, `virtual ~Plugin()` | main | the default constructor and a virtual destructor: a derived class can have its own destructor |
| `init(api, self, out, api_min = GWP_API_VERSION) noexcept` | main | called by the `GWP_DEFINE_PLUGIN` macro from `gwp_plugin_init`; checks versions, fills in `out` (including `api_built = GWP_API_VERSION`, `reserved = 0`), subscribes the save hooks, calls `on_init`. You do not need to call it manually |
| `api()` | any | the engine function table `const GwpEngineApi*` — for calls the class does not have |
| `self()` | any | the plugin descriptor `const GwpPlugin*` — the first argument of engine functions |
| `addon_id()` | any | the addon id from `addon.ltx` (`const std::string&`), copied in `init` |
| `log()` | main | `gwp::Logger&` bound to the plugin: `log().info("x = {}", x)`; see "[Formatted log](../logger/)" |
| `object_name(id)` | main | the name of an online object (`std::string_view`), empty if there is no such object; valid while the object is online — copy it if you need to keep it |
| `has_imgui_tools()` | any | whether the engine table has ImGui tools (`GWP_API_HAS(api, imgui_tool_register)`) |
| `imgui_tool_register(tool, options)` | main | `GwpResult`. Registers `gwp::ImGuiTool& tool` as a window in the "Addons" menu of the F10 editor (`gwp::ImGuiToolOptions`: `id`, `title`, `menu`, `tooltip`, `flags`, `window_flags`, `order`, `size`, `pos`, `min_size`). The codes are the engine's `imgui_tool_register` codes; without the group in the engine — `GWP_ERROR_NOT_SUPPORTED`. `tool` must live as long as the tool is registered; when the plugin stops, the engine removes it itself. Details — "[ImGui tools](../imgui/)" |
| `imgui_tool_unregister(id)` | main | `GwpResult`. Removes your own tool (an open window gets `on_close`) |
| `imgui_tool_set_open(id, open, show_editor = false)` | main | `GwpResult`. Opens or closes the window of any tool; `show_editor` — also show the editor |
| `imgui_tool_is_open(id)` | main | `bool`: whether the window is open |
| `has_user_data()`, `user_data_dir()`, `user_data_read` / `_write` / `_remove` / `_list` / `_update` | any | addon files in the player's profile — "[Files in the player's profile](../user_data/)" |

### Overridable (protected virtual)

All handlers are called on the main thread. The default implementation does nothing (`on_init` returns `GWP_OK`, `save_version` returns `1`, `save_min_compatible_version` returns `save_version()`, `on_timer_event` calls `on_timer(name)`).

| Method | When it is called | What to do |
|---|---|---|
| `GwpResult on_init()` | from `gwp_plugin_init`, when the game starts, before the main menu, before Lua | subscribe to events (`subscribe`, `subscribe_batch`), declare your own events, prepare data. `GWP_OK` — stay loaded; any other code — the engine unloads the library |
| `void on_unload()` | before the DLL is unloaded: on game exit, after a plugin crash, on `plugin_reload` | release what `on_init` took: files, your own threads. You do not need to unsubscribe. After a plugin crash the state may be broken: a lock taken at the moment of the crash stays taken (destructors do not run on a crash). So do not wait for locks without a limit here: use `try_lock`, wait for a thread with a timeout |
| `void on_game_start(std::string_view reason)` | the `alife_on_start` event; `reason` is `"new_game"`, `"load"` or `"level_change"` | reset the state of the previous game. On load, `on_load` follows; on a new game it does not, and the reset stays |
| `void on_save(gwp::BinaryWriter& out)` | the `alife_on_before_save` event | write the plugin data to `out`; it goes to the save with the `save_version()` version. An empty `out` means no block in the save |
| `void on_load(gwp::BinaryReader& in, uint32_t version)` | the `alife_on_load` event, only if the save has a block of this addon and it can be read | read the data in the order of `on_save`; `version` is the version of the plugin that wrote the block: not higher than `save_version()`, or higher if the writer declared compatibility with this version (`save_min_compatible_version`) |
| `uint32_t save_version() const` | from the save hooks | return the `on_save` layout number (from 1 to 32767); increase it on every layout change |
| `uint32_t save_min_compatible_version() const` | from `alife_on_before_save` | the oldest `save_version()` that can read blocks of this version: the layout only added tagged blocks (`BinaryWriter::chunk`) or appended fields at the end that an old reader will skip. Not greater than `save_version()` |
| `void on_timer(std::string_view name)` | a timer set by `timer_start` has expired (from the default `on_timer_event`) | `name` is the timer name from `timer_start` |
| `void on_timer_event(std::string_view name, const gwp::EventView& e)` | a timer set by `timer_start` has expired | the same, with the timer event: `e.string(0)` is the name, `e.string(1)` is the `"<addon id>/<name>"` key, from index 2 on — the arguments passed to `timer_start`. By default it calls `on_timer(name)`; override it when you need the arguments |

### Protected (for derived class code)

| Method | Returns | Description |
|---|---|---|
| `subscribe(name, fn)` | `bool` | subscribes `fn(const gwp::EventView&)` to the event `name`; `false` — the engine refused (empty or too long name, call not from the main thread) |
| `subscribe_batch(name, throttle_ms, max_batch, fn)` | `bool` | a subscription in batch mode: `fn(std::span<const GwpEvent>)` gets all events since the last delivery, no more often than once per `throttle_ms` ms (0 — every frame); up to `max_batch` records are kept between deliveries (0 — 4096); `false` — the engine has no `event_subscribe_ex` or it refused |
| `subscribe_ex(name, options, fn)` | `GwpSubscriptionId` | a subscription `fn(const gwp::EventView&)` with the `Plugin::SubscribeOptions` options (`throttle_ms`, `object`, `priority`); the id is for `unsubscribe`. `GWP_INVALID_SUBSCRIPTION_ID` — refusal (the reason is in the log), or the options need `event_subscribe_ex` and the engine does not have it |
| `subscribe_throttled(name, throttle_ms, fn)` | `GwpSubscriptionId` | no more often than once per `throttle_ms` ms of game time |
| `subscribe_object(name, object, fn, throttle_ms = 0)` | `GwpSubscriptionId` | only dispatches where the first argument is the online object `object`; ends by itself when the object goes offline |
| `subscribe_batch_ex(name, throttle_ms, max_batch, fn, priority = 0)` | `GwpSubscriptionId` | `subscribe_batch` with an id for `unsubscribe` and a priority |
| `unsubscribe(id)` | `bool` | removes a `subscribe_ex` / `subscribe_throttled` / `subscribe_object` / `subscribe_batch_ex` subscription; can be called from its own handler. `false` — there is no such live subscription |
| `timer_start(name, delay_seconds, period_seconds = 0.0, flags = 0, args = {})` | `bool` | sets or replaces the addon's timer `name`; when it expires, `on_timer_event(name, e)` is called (by default — `on_timer(name)`). `period_seconds > 0` — repeat; `flags` — `GWP_TIMER_REAL_TIME`, `GWP_TIMER_PERSISTENT`. `args` (`std::span<const GwpValue>`) — up to 16 values: the engine copies them and returns them in the timer event from index 2, and for a persistent timer keeps them in the save; `GWP_T_LUA_REF` is not accepted. `false` — no game, a save is loading, a bad argument, an engine without timers |
| `timer_start_if_missing(name, delay_seconds, period_seconds = 0.0, flags = 0, args = {})` | `bool` | like `timer_start`, but leaves an existing timer alone (for example, a persistent one that came back from the save with its arguments). `true` — the timer exists after the call |
| `timer_stop(name)` | `bool` | removes the timer; `false` — there is no such timer |
| `timer_remaining(name)` | `double` | seconds until it fires, in the timer's time base; a negative number — there is no such timer |
| `has_timers()` | `bool` | whether the engine table has the timer group (`GWP_API_HAS(api, timer_remaining)`) |
| `bind(class_id, section_mask, binder)` | `GwpBinderId` | attaches `gwp::Binder& binder` to all objects of class `class_id` (`"AI_STL_S"`, `nullptr` — any) and a section by mask `section_mask` (`"wpn_*"`, `nullptr` — any); at least one condition is required. Objects that are already online get `on_spawn` immediately. `GWP_INVALID_BINDER_ID` — an engine without binders, or it refused (the reason is in the log) |
| `unbind(id)` | `bool` | removes the binder: `on_save` (for a binder with `saves_state()`) and `on_destroy` for each attached object, then the binder is forgotten; `false` — the plugin has no such binder, or the engine refused (a call not from the main thread, or from `on_save` while a save is being written), and then the binder stays as it was |
| `bound_count(id)` | `uint32_t` | how many online objects the binder is attached to right now; `0` — an unknown binder, or an engine without binders |
| `has_binders()` | `bool` | whether the engine table has the binder group (`GWP_API_HAS(api, binder_object_count)`) |

Handler types are declared in `gwp.hpp` as aliases:

```cpp
namespace gwp
{
using EventFn = std::function<void(const EventView&)>;           // the subscribe handler
using BatchFn = std::function<void(std::span<const GwpEvent>)>;  // the subscribe_batch handler
}
```

`subscribe` and `subscribe_batch` subscriptions live until the plugin is unloaded. If you need a handler for a while or for one time, subscribe with `subscribe_ex` / `subscribe_throttled` / `subscribe_object` / `subscribe_batch_ex` and remove the subscription with `unsubscribe(id)`, see "[Subscriptions with an id and unsubscribing](#subscriptions-with-an-id-and-unsubscribing)".

### Value helpers: gwp::ValueView, gwp::EventView, gwp::Value

Event and export arguments are read with `gwp::EventView` (event arguments by index and its result) and `gwp::ValueView` (a single value: number, string, object, array); `gwp::Value` builds values for `event_emit` and `timer_start`. The classes are compiled into the plugin. A getter returns a fallback value if the argument is missing or has another type. All methods are in "[C++ helpers: gwp::EventView and gwp::Value](../events/#c-helpers-gwpeventview-and-gwpvalue)".

### Tracy zones: gwp::Zone

`gwp::Zone` and the `GWP_ZONE(api, self, var, name)` macro mark plugin code with Tracy profiler zones (RAII: the zone closes in the destructor). If the engine has no Tracy, they do nothing. The class members are in "[Console and profile: Tracy zones](../console/#zones-in-tracy)".

```cpp
bool MyPlugin::heavy_step(GwpObjectId npc)
{
    GWP_ZONE(api(), self(), zone, "my_addon/heavy_step"); // the site is registered on first pass, the zone lasts until the end of the function
    zone.text_number(npc);                                // the NPC id is visible next to the zone in Tracy
    // ... the plugin's work ...
    return true;
}
```

## Events: subscribe and subscribe_batch

```cpp
template <typename F> bool subscribe(const char* name, F&& fn);
template <typename F> bool subscribe_batch(const char* name, uint32_t throttle_ms, uint32_t max_batch, F&& fn);
```

How it works:

- The class keeps the handler (a lambda, a functor, `std::bind`) in the plugin object until unload; the engine gets a static trampoline function. Capturing `this` is safe: the plugin object lives until `on_unload`, and the engine removes the subscriptions right after it.
- You can subscribe in `on_init`, before Lua starts: the bus remembers the name. You can also do it later — from any handler.
- A repeated `subscribe` to the same name is a separate subscription: the handler is called as many times as there are subscriptions.
- Read arguments and the result through `gwp::EventView` (`e.object(0)`, `e.string(1)`, `e.result_bool()`, `e.set_result(false)`), see "[C++ helpers: gwp::EventView and gwp::Value](../events/#c-helpers-gwpeventview-and-gwpvalue)". `EventView` and all `string_view` values from it are valid only during the call.

`subscribe_batch` is a subscription through `event_subscribe_ex` with the `GWP_SUBSCRIBE_BATCH` flag. The handler gets a `std::span<const GwpEvent>` — a window over the array of engine records, with no copying: you can walk it with `for (const GwpEvent& raw : events)`, wrapping each record in `gwp::EventView(&raw)`. Records are **copies** of the arguments at the time of sending: pointers and strings are valid only until the handler returns, and an object by id may already have gone offline (check `api()->object_exists`). Batch records have no result. Delivery, throttling and overflow are in "[Subscription with options](../events/#subscription-with-options-throttling-and-batches-event_subscribe_ex)".

On an engine without `event_subscribe_ex` the method returns `false` and subscribes nothing; the plugin chooses the fallback itself (a plain `subscribe` to the same event).

If the engine's `GwpEvent` record size differs from `sizeof(GwpEvent)` in the plugin header (the `stride` step, see "[Versions and compatibility](../versioning/#structures-arrays-and-reserved-fields)"), the trampoline copies the records into an array of its own size; fields the engine does not have stay zero. The `gwp::Binder::on_update` trampoline does the same for `GwpBinderUpdate`. A plugin using `std::span` does not need to do anything.

```cpp
GwpResult on_init() override
{
    // A plain subscription: the handler is called on every dispatch of the event, synchronously.
    subscribe("actor_on_spawn", [this](const gwp::EventView& e) {
        float pos[3] = {};
        api()->object_position(e.object(0), pos); // a raw engine call: the class has no wrapper over objects
        log().info("actor at ({:.1f}, {:.1f}, {:.1f})", pos[0], pos[1], pos[2]);
    });

    // A class method instead of a lambda: any callable with the signature void(const gwp::EventView&).
    subscribe("npc_on_death_callback", [this](const gwp::EventView& e) { on_npc_death(e); });

    // A batch once per 5 seconds, up to 2000 records; on an old engine - a plain subscription.
    if (!subscribe_batch("npc_on_update", 5000, 2000, [this](std::span<const GwpEvent> events) {
            for (const GwpEvent& raw : events)
                on_npc_update(gwp::EventView(&raw)); // the same logic for a batch record and for an event
        }))
    {
        subscribe("npc_on_update", [this](const gwp::EventView& e) { on_npc_update(e); });
    }
    return GWP_OK;
}

void on_npc_death(const gwp::EventView& e) { /* ... */ }
void on_npc_update(const gwp::EventView& e) { /* ... */ }
```

### Subscriptions with an id and unsubscribing

```cpp
struct SubscribeOptions // gwp::Plugin::SubscribeOptions
{
    uint32_t throttle_ms = 0;                   // no more often than once per interval (game time, ms); 0 - every dispatch
    GwpObjectId object = GWP_INVALID_OBJECT_ID; // only dispatches about this online object (the first event argument)
    int32_t priority = 0;                       // higher - earlier among plugins
};
template <typename F> GwpSubscriptionId subscribe_ex(const char* name, const SubscribeOptions& options, F&& fn);
template <typename F> GwpSubscriptionId subscribe_throttled(const char* name, uint32_t throttle_ms, F&& fn);
template <typename F> GwpSubscriptionId subscribe_object(const char* name, GwpObjectId object, F&& fn,
                                                         uint32_t throttle_ms = 0);
template <typename F> GwpSubscriptionId subscribe_batch_ex(const char* name, uint32_t throttle_ms, uint32_t max_batch,
                                                           F&& fn, int32_t priority = 0);
bool unsubscribe(GwpSubscriptionId id);
```

- The methods return a subscription id; `GWP_INVALID_SUBSCRIPTION_ID` — there is no subscription. `subscribe_ex` with all default options makes a plain `event_subscribe` and works on any engine; everything else needs `event_subscribe_ex`.
- `unsubscribe(id)` is safe inside the handler of the same subscription.
- `subscribe_object` ends by itself when the object goes offline. The filter compares the event's **first argument**: for `actor_on_update` it is a binder (`LUA_REF`), and such a subscription will get no calls — use events with an `OBJECT` as the first argument (`npc_on_update`, `actor_on_before_hit_ex`).
- On an engine without the `task_async` step, `priority` counts as zero: check `GWP_API_HAS(api(), task_async)`.

Details, with an example — "[Events: gwp::Plugin: subscriptions with an id and unsubscribing](../events/#gwpplugin-subscriptions-with-id-and-unsubscribe)" and "[Subscriber priority](../events/#subscriber-priority-priority)". The class does not wrap your own events: declare them with `api()->event_declare(self(), ...)` and send them with `api()->event_emit(self(), ...)` with arguments built by `gwp::Value` — "[Events](../events/#custom-events-declaring-and-sending)".

## Data in the save: on_game_start, on_save, on_load

In `init` the class subscribes to three engine events and turns them into handler calls. The order on save load, new game and level change is in "[Event list](../events_list/#event-sequence)"; here is only what the class does.

| Engine event | What the class does |
|---|---|
| `alife_on_start(reason)` | calls `on_game_start(reason)`. There is no save data yet: reset your state |
| *(the engine reads addon blocks from the save)* | |
| `alife_on_load` | `save_read`. No block of this addon (`GWP_ERROR_NOT_FOUND`) → exits silently, `on_load` is **not called**. The block needs a plugin version newer than `save_version()` (the block version is greater, and the writer did not declare compatibility with this version) → to the log `~ save block version N needs version M of the plugin, this is K: ignored`, `on_load` is not called. Otherwise it creates a `gwp::BinaryReader` over the block bytes and calls `on_load(in, version)`. After it returns, if `in.ok() == false` → to the log `~ save block version N (K bytes) is truncated or has another layout` |
| `alife_on_before_save` | creates an empty `gwp::BinaryWriter`, calls `on_save(out)`, then `save_write(self, data_version, out.data(), out.size())`. `data_version` is `save_version()` as is, and if `save_min_compatible_version()` is less than `save_version()` — `0x80000000 | min_compatible << 16 | version` (bit 31 is the packing flag, both versions 1..32767; details — "[Tagged blocks and version compatibility](../save/#tagged-chunks-and-version-compatibility)"). A version outside 1..32767, or a compatible version above the current one → to the log `! save_version N / save_min_compatible_version M: the version must be 1..32767 and not below the compatible one; the block is written for this version only`, and the block is written without a compatibility declaration. An empty `out` = `size 0` = the addon's block is removed from the save |

What follows from this:

- **Reset in `on_game_start`, always.** On a new game and on a save without a block of this addon, `on_load` does not come, and the state after `on_game_start` stays.
- **Version.** `save_version()` is the `on_save` layout number, from 1 to 32767. If you added a field, increase the version and read the field in `on_load` only when `version >= N`. By default the class does not read a block from a newer plugin version (a warning in the log).
- **Backward compatibility.** If the new version only added tagged blocks (`BinaryWriter::chunk`) or appended fields at the end that an old reader will skip, return from `save_min_compatible_version()` the oldest version that will read the block. Then a plugin of that version (built with a `gwp.hpp` that already has this method) gets the block in `on_load` with a `version` **greater** than its own `save_version()` and reads what it knows. An example is below.
- **One block per addon.** It is convenient to split subsystems with tagged blocks.
- **A truncated block.** `BinaryReader` does not read past the end: a failed read returns a default value and sets `ok()` to `false`. The class writes a warning after `on_load`; if the truncated data cannot be used, check `in.ok()` at the end of `on_load` and reset the state.
- **An empty block.** Without an overridden `on_save` (or with an empty `out`), no block is written, and the addon's old block is removed.
- **Exceptions** from `on_save` / `on_load` are caught by the subscription trampoline; if `on_save` throws, `save_write` is not called, and the addon's previous block goes into the save.

The `gwp::BinaryWriter` / `gwp::BinaryReader` methods and an example with migrating an old version are in "[Data in the save](../save/)".

Example: plugin settings in the save. Version 1 wrote the `CONF` block, version 2 added the `STAT` block and declared that version 1 can read its saves too.

```cpp
class StatsPlugin : public gwp::Plugin
{
    // Tags are "field names" in the save: four characters packed into a uint32_t (gwp::make_tag is constexpr).
    static constexpr uint32_t kTagConfig = gwp::make_tag("CONF"); // since version 1
    static constexpr uint32_t kTagStats = gwp::make_tag("STAT");  // since version 2

    float difficulty = 1.0f; // version 1
    uint32_t kills = 0;      // version 2

    void on_game_start(std::string_view) override
    {
        difficulty = 1.0f;
        kills = 0;
    }

    // The layout changed (a new block) - the version grew to 2.
    uint32_t save_version() const override { return 2; }

    // But version 2 only ADDED a block: version 1 will read its CONF and skip the unknown STAT.
    // We declare this; otherwise (the default here would be 2) a version 1 plugin would throw away the whole block -
    // and a player who rolled back the addon would lose the settings too.
    uint32_t save_min_compatible_version() const override { return 1; }

    void on_save(gwp::BinaryWriter& out) override
    {
        // chunk(tag, fn) writes the tag and the length itself; fn writes only the block body.
        out.chunk(kTagConfig, [&](gwp::BinaryWriter& w) { w.write(difficulty); });
        out.chunk(kTagStats, [&](gwp::BinaryWriter& w) { w.write(kills); });
    }

    // version can be greater than save_version() if the block is from a newer compatible version:
    // so we parse blocks by tag, not by version number.
    void on_load(gwp::BinaryReader& in, uint32_t) override
    {
        uint32_t tag = 0;
        gwp::BinaryReader body; // next_chunk points it at the body of the next block
        while (in.next_chunk(tag, body))
        {
            if (tag == kTagConfig)
                difficulty = body.read_or<float>(1.0f);
            else if (tag == kTagStats)
                kills = body.read_or<uint32_t>(0);
            // an unknown tag (a block of a newer version) is skipped: next_chunk has already moved past it
        }
    }
};
```

## Timers through the class

In the raw API, `timer_start` needs the name of the event the engine will send when the timer expires, and the plugin subscribes to it itself. The class does this for the plugin:

- one event for all timers of the plugin: `"<addon id>_on_timer"` (for example, `gw_sample_timers_on_timer`). The subscription to it is made on the first `timer_start` / `timer_start_if_missing` and lives until unload. In the event the engine passes the timer name, its key and the arguments; the class calls `on_timer_event(name, e)`, and that by default calls `on_timer(name)`;
- `timer_start(name, delay, period, flags, args)` — the same arguments as the engine function, without `self` and the event name. `args` is a `std::span<const GwpValue>`, up to 16 values (empty by default); `true` — the timer is set;
- `timer_start_if_missing` — "set if missing": a persistent timer (`GWP_TIMER_PERSISTENT`) that came back from the save kept its remaining time and arguments, and does not need restarting. The method checks `timer_remaining` and sets the timer only if it is missing; `true` — the timer exists after the call.

The engine copies the arguments on `timer_start` (strings, bytes and arrays too), and for a persistent timer keeps them in the save; objects are stored as their ids. `GWP_T_LUA_REF` is not accepted — `timer_start` returns `false`. To get the arguments, override `on_timer_event`:

```cpp
// In an actor_on_spawn handler: give a quest reward after 60 game seconds.
// The engine copies the values immediately (strings too), so the args array and the strings can be local.
const GwpValue args[] = { gwp::Value::string("quest_bandits"), gwp::Value::number(500.0) };
timer_start("reward", 60.0, 0.0, GWP_TIMER_PERSISTENT, args); // the array turns into a std::span by itself

// The timer event: 0 - the name, 1 - the key "<addon id>/<name>", from index 2 - the arguments from timer_start.
// A PERSISTENT timer comes back from the save with its arguments, so you do not need to store them separately.
void on_timer_event(std::string_view name, const gwp::EventView& e) override
{
    if (name == "reward")
    {
        const std::string_view quest = e.string(2); // valid only during the call
        const double money = e.number(3);
        log().info("reward for {}: {}", quest, money);
        return;
    }
    on_timer(name); // the other timers go to the usual on_timer, as the default implementation does
}
```

The limits are the same as in the raw API: you can set timers only inside a game (not in `on_init`, not in `on_game_start`, not while a save is loading) — the most convenient place is an `actor_on_spawn` handler. On an engine without the timer group (`has_timers() == false`) the methods return `false`. Time bases, saving and firing order are in "[Timers](../timers/)".

The `"<addon id>_on_timer"` event is an ordinary event bus event: you can subscribe to it from Lua too (`RegisterScriptCallback("my_addon_on_timer", handler)`) — you get the timer name and the `"<addon id>/<name>"` key.

## Binders through the class

In the raw API a binder is a table of callbacks `GwpBinderVTable` with a `user` pointer. The class replaces it with a `gwp::Binder` object with the methods `on_reinit` / `on_spawn` / `on_destroy` / `on_update` and (for the object's state in the save) `saves_state` / `on_save` / `on_load`. The class itself, object matching, callback order, batches and an example are on the page "[Object binders](../binders/#through-gwpplugin)"; the `bind` / `unbind` / `bound_count` / `has_binders` methods are in the table above.

- The `gwp::Binder` object must live as long as the binder is attached: until `unbind` or until the plugin unloads. The natural place is a field of the plugin class.
- Before `on_unload` the class removes all its binders (`unbind_all`): attached objects get `on_destroy` while the plugin's fields are still alive. Without this, the engine would remove the binders silently after `on_unload`.
- An exception from a binder method is caught by the class trampoline: `! [plugin:<id>] binder on_spawn failed: <text>` goes to the log (or `on_reinit` / `on_destroy` / `on_update` / `on_save` / `on_load`), and the binders stay. Without the class, a crash in a callback stops the whole plugin (see "[Plugin crash and restart](../../loading/#plugin-crash-and-restart)").

## Exceptions in handlers

All calls from the engine into the class go through static trampoline functions that catch C++ exceptions:

| Where it was thrown | What is in the log | What happens next |
|---|---|---|
| `on_init` | `! [plugin:<id>] init failed: <text>` | `init` returns `GWP_ERROR`, the plugin does not load |
| a `subscribe` handler (including `on_game_start`, `on_save`, `on_load`, `on_timer_event`, `on_timer`) | `! [plugin:<id>] handler of <event> failed: <text>` | the dispatch continues, subscriptions stay |
| a `subscribe_batch` handler | `! [plugin:<id>] batch handler of <event> failed: <text>` | the same |
| a `gwp::Binder` method (`on_reinit`, `on_spawn`, `on_destroy`, `on_update`, `on_save`, `on_load`) | `! [plugin:<id>] binder <method> failed: <text>` | the binder stays, the next calls arrive; if `on_save` throws, the engine gets size 0, and the object's previously saved state is removed |
| `on_unload` | `! [plugin:<id>] on_unload failed: <text>` | the object is deleted anyway |

For exceptions that do not inherit `std::exception`, `unknown exception` is written instead of the text. The engine does not see these exceptions, so its protection (stopping the **whole** plugin after a crash, see "[Plugin crash and restart](../../loading/#plugin-crash-and-restart)") does not trigger: the plugin keeps running, subscriptions stay, and the next event reaches the handler again. Hardware exceptions (access to a bad address, division by zero) are not C++ exceptions: the trampoline does not catch them, and the engine handles them as described there.

The logic may be left in a wrong state — as with any interrupted handler. Catch exceptions the plugin knows how to handle yourself, inside the handler.

## Raw API: api() and self()

The class wraps only the protocol, events, the save and timers. Everything else — the engine log, addon information, game objects, the data bus, your own events, unsubscribing from subscriptions made with raw `event_subscribe` — is called directly:

```cpp
// api() is the GwpEngineApi table, self() is the plugin descriptor: the same pointers that gwp_plugin_init received.
const char* dir = api()->addon_dir(self());                     // the addon folder (core.md)
const GwpObjectId actor = api()->actor_id();                     // objects (objects.md)
const bool alive = api()->object_is_alive(actor) != 0;

GwpValue value = gwp::Value::integer(deaths);                    // the data bus (data.md)
api()->data_set(self(), (addon_id() + "/deaths").c_str(), &value, GWP_DATA_PERSISTENT);

// Check functions added after api_min before calling them (versioning.md).
if (GWP_API_HAS(api(), event_subscribe_ex))
    /* ... */;
```

`api()`, `self()` and `addon_id()` can be read from any thread; call engine functions through them only by the rules of the page "[Interface rules and threads](../conventions/)" (almost all of them from the main thread).

Helpers over the raw API shared by the project's plugins (for example, typed writing to the data bus, `gw::shared::data::set_number(api(), self(), "deaths", deaths)`) live in `GlobalWar/addons/shared/gw_shared` — see "[Build: shared plugin code](../../build/#shared-plugin-code)".

## Differences from the raw C interface

| | Raw C interface (`gwp_api.h`) | `gwp::Plugin` (`gwp.hpp`) |
|---|---|---|
| language | C and C++ | C++20 only (`std::format`, `std::span`) |
| entry point | `GWP_PLUGIN_INIT { ... }` by hand: checks, `GwpPluginDesc`, `try`/`catch` | `GWP_DEFINE_PLUGIN(Type)` |
| state | a global structure, a pointer through `user` | class fields, lambdas with `this` |
| event handlers | functions `void GWP_CALL f(void* user, const GwpEvent*)` | lambdas and methods with `gwp::EventView` |
| exceptions | the plugin must catch them: an exception that escapes into the engine counts as a crash — the plugin stops entirely (to the log `! [plugins] C++ exception out of a plugin function (<what>): <text>` and a stack) | the trampoline catches them, subscriptions stay |
| unsubscribing | `event_unsubscribe` by id | `unsubscribe(id)` for `subscribe_ex` / `subscribe_throttled` / `subscribe_object` / `subscribe_batch_ex` subscriptions; `subscribe` and `subscribe_batch` live until unload |
| save block | subscriptions to three events, `save_read` / `save_write`, a manual version check | `on_game_start` / `on_save` / `on_load` / `save_version` / `save_min_compatible_version` |
| timers | your own event, your own subscription, `timer_remaining` for "do not touch an existing one" | `timer_start` without an event, `on_timer` / `on_timer_event`, `timer_start_if_missing` |
| log | `api->log` or your own `gwp::Logger` | `log()` |
| compatibility with the engine | the same: the class is compiled into the plugin, the engine sees the same calls | |

Both paths give the same library with one exported function. You do not need to mix them inside one plugin — but raw calls from the class through `api()` and `self()` are fine.
