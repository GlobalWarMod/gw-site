---
title: "Plugin API: entry point and plugin descriptor"
description: "A C++ plugin does not need to write the entry point: the GWP_DEFINE_PLUGIN(MyPlugin) macro from gwp.hpp declares it and does everything described below. This page describes the protocol itself: gwp_plugin_init, GwpPluginDesc, the lifecycle, a plugin in C."
sidebar:
  label: "Entry point and plugin descriptor"
  order: 117
importedUpdated: 2026-11-18
---

## The gwp_plugin_init entry point

A C++ plugin does not need to write this function: the `GWP_DEFINE_PLUGIN(MyPlugin)` macro from `gwp.hpp` declares it and does everything described below — it creates an object of a class derived from `gwp::Plugin`, checks the versions, fills in the descriptor, and calls `on_init` (see "[Plugin template](#plugin-template-gwpplugin)" and "[The gwp::Plugin class](../plugin/)"). The rest of the page describes the protocol itself: you need it for plugins in C, for plugins with manual control, and to understand what the class does.

Every plugin exports exactly one function:

```c
GwpResult gwp_plugin_init(
    const GwpEngineApi* api, // input:  the engine function table
    const GwpPlugin* self,   // input:  this plugin's handle
    GwpPluginDesc* out);     // output: the plugin descriptor, filled in by the plugin
```

It is declared by the `GWP_PLUGIN_INIT` macro, which adds the export and the calling convention:

```cpp
// The macro expands to (in C++; in C - the same without extern "C"):
//   extern "C" __declspec(dllexport) const uint32_t gwp_plugin_api_built = GWP_API_VERSION;
//   extern "C" __declspec(dllexport) GwpResult __cdecl
//   gwp_plugin_init(const GwpEngineApi* api, const GwpPlugin* self, GwpPluginDesc* out)
// extern "C" is needed so that the names in the DLL are exactly "gwp_plugin_init" and "gwp_plugin_api_built" without
// C++ name mangling: the engine looks for them by these names. gwp_plugin_api_built is the version of the headers the
// plugin was built with: the engine reads it right after loading the library and does not call a plugin of a different major.
// So declare the entry point only with this macro, once per library.
GWP_PLUGIN_INIT
{
    // ... check the version, fill in out, prepare the plugin ...
    return GWP_OK; // GWP_OK - stay loaded, otherwise the engine unloads the DLL
}
```

| Parameter | Description |
|---|---|
| `api` | the engine function table; valid until `on_unload` returns, and can be saved |
| `self` | the plugin handle; passed to engine functions so that the engine knows who is calling; valid until `on_unload` returns |
| `out` | the plugin descriptor; the plugin fills it in. The engine passes a zeroed buffer of size `GWP_PLUGIN_DESC_MAX_SIZE` (4096 bytes), so a plugin built with a newer header of the same major version will not write beyond the engine's memory |

Return value: `GWP_OK` — stay loaded. Any other value — the engine unloads the library, and `on_unload` is not called (the reason is in `addon_list` and in the log — `gwp_plugin_init returned <code>`). The addon then works without the plugin or is turned off if the manifest has `[plugin] required = true`.

`on_unload` is also not called when the function returned `GWP_OK` but the `out` header failed the check (a different major version in `abi_major` or in `api_built`, too large an `api_min`, a non-zero `reserved`). When the versions do not match, the engine cannot trust the other fields of the structure. The reason is `plugin header mismatch: abi <major>.0.0, requires api <api_min>, engine api <engine version>`; with a non-zero `reserved`, `, non-zero reserved field` is added at the end, and with an `api_built` of another major, `, built with Plugin API <api_built> (<its major>), engine <engine major>: rebuild the plugin`.

Therefore:

- do not allocate anything in `gwp_plugin_init` that needs to be freed before the `out` header is filled in;
- do the `GWP_API_FITS(api, api_min)` check first: it compares the major of the engine table (before 1.0 — the `0.MINOR` pair, which `abi_major` alone does not distinguish) and that the engine is not older than `api_min`;
- if it fails, return `GWP_ERROR_VERSION_MISMATCH` (code `2`): in `addon_list` the reason is `gwp_plugin_init returned 2 (GWP_ERROR_VERSION_MISMATCH): the plugin refuses Plugin API <version> of the engine ...`;
- you can explain the refusal in the log through `api->log` — the table header and `log` do not move in any version; in C++ `gwp::log_version_refusal` does this.

A plugin of a different major usually does not reach `gwp_plugin_init`: the `GWP_PLUGIN_INIT` macro exports the constant `gwp_plugin_api_built` (the version of the build's headers) next to the entry point, and the engine checks it right after loading the library (see "[How a plugin is loaded](../../loading/#how-a-plugin-is-loaded)", step 6). `GWP_API_FITS` inside the entry point is the second line of defense and the `api_min` check.

**`DllMain` and constructors of static objects** are executed by the OS loader when the library loads — **before** the version check and before `gwp_plugin_init`, including for a plugin that will then be refused. They have no engine table, and there may be no game: do nothing there that depends on the engine or on the game state. All the work goes in `gwp_plugin_init` (`on_init` of `gwp::Plugin`). The constructor of a class derived from `gwp::Plugin` is also called before the version check (the object is created by `GWP_DEFINE_PLUGIN` before `init`), so only initialize fields in it.

It is called after the library loads, on the main thread; at game start — before Lua runs and before the game world is created. Usually this happens once per game launch, but the library can be unloaded and loaded again in the same process: after a plugin crash and with the `plugin_reload` command (see "[Plugin crash and restart](../../loading/#plugin-crash-and-restart)"). Then the library's static data is initialized anew and `gwp_plugin_init` is called again, including in the middle of a game.

`gwp_plugin_init` is called under protection, like the other plugin functions: a C++ exception or (on Windows) a hardware exception inside the library is caught, and the game continues. A crash here is a failed load: the engine removes everything the plugin managed to register, unloads the library, and does not call `on_unload`. The reason in `addon_list` and in the log is `gwp_plugin_init crashed` (the function itself crashed) or `crashed in <what> during gwp_plugin_init` (a plugin function that the engine called from inside it crashed, for example the binder's `on_spawn` for an object that is already online). Before this the log has a `! [crash]` block with a stack (a hardware exception) or `! [plugins] C++ exception out of a plugin function (gwp_plugin_init): <text>` and a stack (a C++ exception).

## GwpPluginDesc: the plugin descriptor

```c
// The plugin fills in this structure in gwp_plugin_init and thereby "introduces itself" to the engine.
typedef struct GwpPluginDesc
{
    // --- header: the engine reads it first to decide whether it can work with the plugin ---
    uint32_t abi_major; // which major API version the plugin was built for (set GWP_API_VERSION_MAJOR)
    uint32_t size;      // the plugin's sizeof(GwpPluginDesc): if the plugin was built with an old header,
                        // the engine understands from the size that it has no new fields at the end of the structure
    uint32_t api_min;   // the minimum engine API version; 0 - "the one the plugin was built with" (= api_built)

    // --- handlers: the engine calls them itself ---
    void(GWP_CALL* on_unload)(void* user); // before the DLL unloads (exit, crash, plugin_reload); can be NULL
    void* user;                            // any plugin pointer; the engine passes it to on_unload

    // --- build version: appended at the end, old plugins do not know these fields (their size is shorter) ---
    uint32_t api_built; // GWP_API_VERSION of the header the plugin was built with; required, the engine writes it to the log
    uint32_t reserved;  // always 0: the engine rejects a non-zero value
} GwpPluginDesc;
```

| Field | Required | Description |
|---|---|---|
| `abi_major` | yes | set `GWP_API_VERSION_MAJOR` |
| `size` | yes | set `sizeof(GwpPluginDesc)`; the engine uses it to learn which fields are filled in. A value smaller than the header (12 bytes) or larger than `GWP_PLUGIN_DESC_MAX_SIZE` is rejected |
| `api_min` | yes | the minimum Plugin API version the plugin requires; not higher than the engine version. `0` means "the `api_built` version". Usually `GWP_API_VERSION` is set (this is what `gwp::Plugin` does by default). A value below `GWP_API_VERSION` lets the plugin load on an older engine of the same major version, but then every function newer than `api_min` must be checked with `GWP_API_HAS` before the call (see "[Versions and compatibility](../versioning/#checking-that-a-function-exists)") |
| `on_unload` | no | called before the library unloads: on exit from the game, after a plugin crash (on the next frame), and on the `plugin_reload` command; here resources are freed and your own threads are stopped. After a plugin crash its state may be broken: a lock taken at the moment of the crash stays held (destructors do not run on a crash), so do not wait on locks without a limit here (`try_lock`, waiting for a thread with a timeout). It is called under protection: a crash in it does not prevent unloading (`! [addon:<id>] plugin '<name>' crashed in on_unload, unloaded anyway`) |
| `user` | no | an arbitrary plugin pointer, for example to an object with state; the engine passes it to `on_unload` (event handlers, binders, and callbacks have their own `user` — the one passed when they were registered) |
| `api_built` | yes | set `GWP_API_VERSION`. `api_built` must have the engine's major: for `1.x.y` and above — the same first number, for `0.x.y` — the same `0.x` pair (`abi_major` stores only the first number, so before 1.0 the engine sees the difference between `0.1` and `0.2` by `api_built`). A plugin built with a header of another major is rejected: `plugin header mismatch: ..., built with Plugin API 0.1.0 (0.1.x), engine 0.2.x: rebuild the plugin` — it has the structure layouts of the previous version. Rebuild it with the engine's `gwp_api.h`. A descriptor without `api_built` (`size` does not cover the field, or it contains `0`) is rejected: `plugin header mismatch: ..., no api_built (built with a pre-release header: rebuild the plugin)`. This is what a plugin built with a pre-release header looks like, where the layout of `GwpEvent` / `GwpExportFn` was different: it would crash in its very first handler. Rebuild it with the current `gwp_api.h` |
| `reserved` | yes | `0`. If `size` covers the field and the value is not `0`, the header is rejected (`plugin header mismatch: ..., non-zero reserved field`) |

New fields will be added only at the end of the structure, after `reserved`. The header layout (`api_min` at offset 8, on a 64-bit platform `api_built` at offset 32) is checked at compile time by `GWP_STATIC_ASSERT` in `gwp_api.h`: a plugin with a corrupted or changed header simply will not build.

After the header check passes, a load line with both versions is written to the log:

```
* [addon:<id>] plugin '<name>' loaded (built with Plugin API <api_built>, engine <engine version>): <path to the library in the addon folder>
```

## Lifecycle

1. Game start, before the main menu: the engine loads the library and calls `gwp_plugin_init`. Here the plugin subscribes to events (`event_subscribe`) and declares its own (`event_declare`): the bus already works, although Lua has not started and there is no game world.
2. The game runs: the engine calls the plugin's event handlers — on the main thread, synchronously, at the moment the event is dispatched. Which events exist and in what order they arrive on a new game, load, and save is on the "[Events](../events/)" and "[Event list](../events_list/)" pages.
3. Exit from the game: after Lua stops, the engine calls `on_unload`, right after it removes all the plugin's event subscriptions and unloads the library. You do not need to unsubscribe manually in `on_unload`. Plugins are unloaded in the reverse order of loading.

After a plugin crash and on the `plugin_reload` command, step 3 is performed earlier, at the start of the frame, and then the library can be loaded again — from step 1. So a plugin must survive unloading and loading again in one process: do not rely on static data living until the game exits, and stop your own threads in `on_unload`.

If `gwp_plugin_init` returned something other than `GWP_OK` or the `out` header failed the check, the engine removes the subscriptions the plugin managed to make inside `gwp_plugin_init` and unloads the library; `on_unload` is not called in this case. So you can subscribe anywhere in the entry point, including before your own checks that may end in a refusal (still do the `GWP_API_FITS` check first: with a different major version you must not call engine functions — the table has a different layout).

For more about the moment of loading and what is available in it, see the "[Search and loading](../../loading/)" page.

With `gwp::Plugin` the same steps look like this: 1 — the object's constructor, `init` (checks, `GwpPluginDesc`, save hooks), and `on_init`; 2 — the `subscribe` handlers, `on_game_start` / `on_save` / `on_load`, `on_timer`; 3 — `on_unload` and right after it the object's destructor, after which the engine removes the subscriptions. The detailed table is in "[The object lifecycle](../plugin/#object-lifecycle)".

## Plugin template (gwp::Plugin)

The recommended starting point for a new C++ plugin: a class derived from `gwp::Plugin`, state in class fields, handlers as methods and lambdas, the entry point as a macro. The base class does the `GWP_API_FITS` version check with the refusal reason written to the log, the export of `gwp_plugin_api_built`, filling in `out`, `try`/`catch`, and the `user` pointer.

```cpp
#include <gwp/gwp.hpp> // the whole Plugin API + C++ helpers: gwp::Plugin, gwp::Logger, gwp::EventView

#include <string>

class MyPlugin : public gwp::Plugin
{
    // The plugin state is ordinary class fields. The object is created in gwp_plugin_init and lives until on_unload,
    // so handler lambdas can capture this, and global variables and the user pointer are not needed.
    // Add your own data here: settings, caches, tables by object id, and so on.
    std::string config_path;

    // Called from gwp_plugin_init, when the base class has already checked the API versions and filled in GwpPluginDesc.
    // Game start, before the main menu, before Lua: there is no level or objects yet - only preparation here.
    GwpResult on_init() override
    {
        // addon_dir is the addon folder (where addon.ltx lies). It is convenient to look for your own files from it:
        // configs, data that lie next to the plugin. api() and self() are the raw engine pointers.
        config_path = std::string(api()->addon_dir(self())) + "config.ltx";
        log().info("loaded, config: {}", config_path);

        // Event subscriptions: the handler is a lambda with this. The class keeps it until unload.
        subscribe("actor_on_spawn", [this](const gwp::EventView& e) {
            log().info("actor {} spawned", e.object(0));
        });

        // An exception thrown from here is caught by the base class: "init failed: <text>" goes to the log,
        // gwp_plugin_init returns GWP_ERROR, and the engine unloads the DLL without calling on_unload.
        // An explicit refusal is to return any code other than GWP_OK.
        return GWP_OK; // stay loaded
    }

    // Called by the engine before the DLL unloads (exit, plugin crash, plugin_reload), on the main thread.
    // Here we free what we took in on_init: close files, stop our own threads, and so on.
    // You do not need to remove subscriptions: the engine removes them itself right after this call.
    void on_unload() override { log().info("unloaded"); }
};

// The gwp_plugin_init entry point: create MyPlugin, check the versions, fill in GwpPluginDesc, call on_init.
// The second argument (optional) is the minimum Plugin API version of the engine. By default it is GWP_API_VERSION,
// the version of the headers the plugin is built with: on an older engine the plugin will not load. Set a lower version
// only if the plugin checks every newer function with GWP_API_HAS before calling it:
//   GWP_DEFINE_PLUGIN(MyPlugin, GWP_MAKE_VERSION(0, 1, 0))
GWP_DEFINE_PLUGIN(MyPlugin)
```

A minimal working plugin on this template is the sample `GlobalWar/addons/examples/gw_sample_hello`. What else the class can do (saves, timers, event batches) and how it is built is in "[The gwp::Plugin class](../plugin/)".

## Without the wrapper (C and manual control)

A plugin in C, or a C++ plugin that needs full control over the entry point, writes `gwp_plugin_init` itself. The C++ template: state in one structure, protection from exceptions, passing the state to handlers through `user`. This is exactly what `gwp::Plugin::init` does inside. The template in plain C is below, after it.

```cpp
#include <gwp/gwp.hpp> // the whole Plugin API + C++ helpers (gwp::Logger)

#include <exception> // std::exception - we catch exceptions so they do not escape into the engine

namespace
{
// We keep the whole plugin state in one structure. We give the engine a pointer to it in the field out->user (on_unload
// gets it) and in the user argument of every registration (event_subscribe, binder_register, ...): the engine passes it
// back to that handler. This way handlers do not need global variables, and all of them see the same state.
struct PluginState
{
    const GwpEngineApi* api = nullptr; // engine functions; alive until the end of on_unload
    const GwpPlugin* self = nullptr;   // our handle; passed as the first argument to engine functions
    gwp::Logger log;                   // formatted log: state->log.info("x = {}", x)
    // add your own data here too: settings, caches, tables by object id, and so on
};

PluginState g_state; // the only instance; lives as long as the DLL is loaded

// Called by the engine before the DLL unloads (exit, plugin crash, plugin_reload), on the main thread.
// user is the very pointer we put in out->user.
void GWP_CALL on_unload(void* user)
{
    auto* state = static_cast<PluginState*>(user);
    state->log.info("unloaded");
    // here we free what we allocated in gwp_plugin_init: close files, stop our own threads, and so on
}
} // namespace

// GWP_PLUGIN_INIT = extern "C" GwpResult gwp_plugin_init(const GwpEngineApi* api, const GwpPlugin* self, GwpPluginDesc* out)
// and next to it an export of the constant gwp_plugin_api_built (the header version): the engine reads it before calling gwp_plugin_init and
// does not start a plugin of a different major. So we declare the entry point only with this macro, not by hand.
GWP_PLUGIN_INIT
{
    // The compatibility check. We do it before try and before any other engine call: nothing here can throw exceptions,
    // and a table of a different major has a different layout, and its functions must not be called.
    if (api == nullptr || out == nullptr)
        return GWP_ERROR_VERSION_MISMATCH;
    // GWP_API_FITS compares the major (before 1.0 this is the 0.MINOR pair: abi_major is the same for 0.1 and 0.2, namely 0) and that the engine
    // is not older than the second argument. Here it is GWP_API_VERSION - the version of the headers the plugin was built with: an
    // older engine table may lack functions that the plugin calls without a GWP_API_HAS check.
    if (!GWP_API_FITS(api, GWP_API_VERSION))
    {
        // We write the reason to the log: the table header and the log function do not move in any version, so this
        // call is safe even with a foreign layout of the rest of the table. In a plugin in C - the same through api->log.
        gwp::log_version_refusal(api, self, GWP_API_VERSION);
        return GWP_ERROR_VERSION_MISMATCH;
    }

    // An exception that escapes into the engine will be caught by the engine, but counted as a crash: the load will fail.
    // So the whole body of the entry point is in try: we refuse ourselves and write a clear reason to the log.
    try
    {
        g_state.api = api;
        g_state.self = self;
        g_state.log.reset(api, self); // from this moment the log works

        // The plugin descriptor for the engine.
        out->abi_major = GWP_API_VERSION_MAJOR; // built for this major API version
        out->size = sizeof(GwpPluginDesc);      // how many structure fields we know
        out->api_min = GWP_API_VERSION;         // the minimum engine version: the one the plugin was built with
                                                // (0 means the same). Lower - only together with GWP_API_HAS
                                                // before every function newer than api_min
        out->api_built = GWP_API_VERSION;       // which header version the plugin was built with: the engine writes it to the log
        out->reserved = 0;                      // reserved: non-0 - the engine rejects the header
        out->on_unload = &on_unload;            // the unload handler
        out->user = &g_state;                   // what the engine will pass to on_unload

        // addon_dir is the addon folder (where addon.ltx lies). It is convenient to look for your own files from it:
        // configs, data that lie next to the plugin.
        g_state.log.info("loaded from {}", api->addon_dir(self));

        return GWP_OK; // stay loaded
    }
    catch (const std::exception& e)
    {
        // Something went wrong during initialization: we write the reason to the log and refuse to load.
        // The engine unloads the DLL; on_unload is NOT called in this case.
        g_state.log.error("init failed: {}", e.what());
        return GWP_ERROR;
    }
}
```

The same plugin in plain C. Only `gwp/gwp_api.h` is included (`gwp.hpp` is C++), and the `.c` source is listed in `SOURCES` of `gw_add_plugin` as usual (see "[Build](../../build/#the-gw_add_plugin-function)"):

```c
/* src/my_plugin.c - a plugin in C: only the C interface of the Plugin API, no gwp.hpp. */
#include <gwp/gwp_api.h>

/* The whole plugin state is in one structure; a pointer to it goes to the engine in out->user. */
typedef struct PluginState
{
    const GwpEngineApi* api; /* engine functions; alive until the end of on_unload */
    const GwpPlugin* self;   /* our handle; the first argument of engine functions */
} PluginState;

static PluginState g_state; /* a static variable is zeroed before loading: there is no code here that
                               would run before the version check */

/* Called by the engine before the DLL unloads (exit, plugin crash, plugin_reload). */
static void GWP_CALL on_unload(void* user)
{
    PluginState* state = (PluginState*)user;
    state->api->log(state->self, GWP_LOG_INFO, "unloaded");
    /* here we close our files, stop our own threads, and so on */
}

/* GWP_PLUGIN_INIT declares gwp_plugin_init and exports gwp_plugin_api_built next to it - the header version.
   The engine reads it before calling gwp_plugin_init and does not start a plugin of a different major. */
GWP_PLUGIN_INIT
{
    /* 1. Versions - before any other engine call. GWP_API_FITS compares the table's major (before 1.0 - the 0.MINOR pair)
          and that the engine is not older than GWP_API_VERSION - the version of the headers the plugin was built with. */
    if (!GWP_API_FITS(api, GWP_API_VERSION) || out == NULL)
    {
        /* We write the reason through api->log: the table header and the log function do not move in any version.
           The table may be shorter than the log field (or api == NULL) - then we quietly refuse. */
        if (api != NULL && api->size >= offsetof(GwpEngineApi, log) + sizeof(api->log) && api->log != NULL)
            api->log(self, GWP_LOG_ERROR, "Plugin API mismatch, the plugin does not load: rebuild it with "
                                          "the headers of this engine");
        return GWP_ERROR_VERSION_MISMATCH; /* code 2: the engine will name it in the refusal reason */
    }

    /* 2. State. */
    g_state.api = api;
    g_state.self = self;

    /* 3. The plugin descriptor: the engine has already zeroed the out buffer. */
    out->abi_major = GWP_API_VERSION_MAJOR; /* the major the plugin was built for */
    out->size = sizeof(GwpPluginDesc);      /* how many structure fields we know */
    out->api_min = GWP_API_VERSION;         /* the minimum engine version; lower - only with GWP_API_HAS */
    out->api_built = GWP_API_VERSION;       /* the header version: the engine writes it to the log */
    out->reserved = 0;                      /* non-0 - the engine rejects the header */
    out->on_unload = &on_unload;
    out->user = &g_state;

    /* 4. Preparation: addon_dir is the addon folder (where addon.ltx is), with "\" or "/" at the end. */
    api->log(self, GWP_LOG_INFO, api->addon_dir(self));
    return GWP_OK; /* stay loaded */
}
```
