---
title: "Plugin API: plugin services"
description: "The services group: one plugin publishes its interface, and others find it by name and call it directly."
sidebar:
  label: "Plugin services"
  order: 69
importedUpdated: 2026-11-18
---

The `services` group: one plugin publishes its interface, and others find it by name and call it directly.

| Function | Thread | What it does |
|---|---|---|
| `service_register(self, name, version, iface)` | main | publish an interface under the name `"<addon id>/<name>"` |
| `service_unregister(self, name)` | main | remove your own service |
| `service_get(self, name, min_version, out_version)` | main | find a service: a pointer to the interface or `NULL` |

Events: `service_on_register(name, version)`, `service_on_unregister(name)` (see "[Event list](../events_list/)").
To check for them, use `GWP_API_HAS(api, service_get)`.

## When you need a service

Ordinary exchange between plugins and Lua is [events](../events/) and the [data bus](../data/): they do not link plugins
directly and survive the unload of any of them. A service is needed when another plugin must call a provider's functions often and fast:
a direct call by pointer, without converting arguments to `GwpValue`. The price is coupling: the consumer depends on the
provider and must watch whether it is alive.

## The interface

An interface is a struct of function pointers; the provider declares it in its own header and hands it out to consumers.
The engine stores only the pointer, the version, and the owner, and never calls the interface functions.

So that the interface can be extended without breaking consumers:

- the first field is `uint32_t size` (the size of the struct at the provider);
- new functions go only at the end, and old ones are not deleted or changed;
- `version` in `service_register` grows with each addition; a consumer asks for the minimum version it needs.

## Functions

```c
GwpResult   service_register(const GwpPlugin* self, const char* name, uint32_t version, const void* iface);
GwpResult   service_unregister(const GwpPlugin* self, const char* name);
const void* service_get(const GwpPlugin* self, const char* name, uint32_t min_version, uint32_t* out_version);
```

**`service_register`.** The name is `"<addon id>/<name>"` no longer than 127 characters, and the version is from `1`.

| Code | When |
|---|---|
| `GWP_ERROR_INVALID_ARGUMENT` | `self == NULL`, a name without `/` or with an empty part, longer than 127 characters, version `0`, `iface == NULL`; a log line `service_register: the name must be '<id>/<name>' ...` |
| `GWP_ERROR_ACCESS_DENIED` | a name under someone else's id (a log line `'<name>' is not under the id of this addon`) or a name already taken by another plugin's service |
| `GWP_ERROR_INVALID_STATE` | the plugin is already stopped by a crash (it still runs until the unload in the next frame) |
| `GWP_ERROR_NOT_MAIN_THREAD` | the call is not from the main thread; the log has, once per launch, `! [services] <function> called outside the main thread, ignored (reported once)` (the same for `service_unregister` and for `service_get`, which then answers `NULL`) |

Registering the same name again replaces the interface and version: consumers get two events, first
`service_on_unregister` of the old interface, then `service_on_register` of the new one. The `iface` pointer must stay
valid until `service_unregister` or the plugin's unload: usually this is a static struct or a field of the plugin
object.

A service published during `on_init` (`gwp_plugin_init`) is announced only after the plugin loads successfully:
until then `service_get` does not find it, and `service_on_register` arrives right after the load. If `on_init` ended
with a refusal, such a service is removed without events, since no one learned about it.

**`service_unregister`.** Sends `service_on_unregister(name)`. Codes: `GWP_ERROR_INVALID_ARGUMENT` means `self` or `name` is `NULL`; `GWP_ERROR_NOT_FOUND` means there is no such service; `GWP_ERROR_ACCESS_DENIED` means another plugin's service; `GWP_ERROR_NOT_MAIN_THREAD` means the call is not from the main thread.

**`service_get`.** A pointer to the interface or `NULL`: there is no service or its version is less than `min_version`. In
`out_version` (can be `NULL`) is the published version, `0` without a service. This lets you tell "no service" from
"a provider that is too old".

## Lifetime

- A plugin's services are removed when it stops: unload, `plugin_reload`, a crash. Each removed service is an
  event `service_on_unregister(name)`, and it arrives **before** the provider's `on_unload` and before its library is unloaded.
- A consumer holds the pointer only until `service_on_unregister` of its service and **does not call** the interface functions
  from that handler: the provider's state may already be unavailable. Calling a function of an unloaded library is
  a game crash.
- A batch subscriber (`GWP_SUBSCRIBE_BATCH`) gets `service_on_unregister` only at the start of the next frame, already
  after the provider's library is unloaded. Subscribe to this event with an ordinary handler.
- A hardware crash inside a provider function called by a consumer is not caught by plugin protection (it is another
  library's code): the game will close. A C++ exception that escapes a provider function will be caught by the consumer's protection and
  will stop the **consumer**; with different compilers on the provider and the consumer this is undefined behavior.
  The provider must catch its own exceptions inside the interface functions.
- Plugins load in no guaranteed order: the service's provider may not be there yet in the consumer's `on_init`. Look for it again
  in `service_on_register` or in `alife_on_start`.
- The list of services is printed by `addon_list` (the `[services]` lines).

## Example

The provider, the addon `gw_heat_map`: a level "danger" map that other plugins query by position.

```cpp
// gw_heat_map/include/heat_map_service.h - the header that the provider hands out to consumers
#include <cstdint>

#include <gwp/gwp_api.h> // GWP_CALL: the calling convention, the same for provider and consumer

struct HeatMapService
{
    uint32_t size; // sizeof(HeatMapService) at the provider: new functions are appended at the end
    // Danger at a point, 0..1
    float(GWP_CALL* danger_at)(const float pos[3]);
};
constexpr uint32_t kHeatMapServiceVersion = 1; // grows with each addition to the struct
```

```cpp
// The provider: publishes the interface in on_init. The struct is static - it lives until the library is unloaded
static float GWP_CALL DangerAt(const float pos[3])
{
    // An interface function must not let an exception out: a crash here will close the game
    return pos[1] > 10.f ? 0.f : 0.5f;
}

static const HeatMapService kService{ sizeof(HeatMapService), &DangerAt };

GwpResult HeatMapPlugin::on_init()
{
    // The name is only with the addon's own id
    return api()->service_register(self(), "gw_heat_map/danger", kHeatMapServiceVersion, &kService);
}
```

```cpp
// The consumer: looks for the service at game start and on its appearance, drops the pointer on removal
class Consumer : public gwp::Plugin
{
    const HeatMapService* m_heat = nullptr;

    void find_heat_map()
    {
        uint32_t version = 0;
        m_heat = static_cast<const HeatMapService*>(
            api()->service_get(self(), "gw_heat_map/danger", kHeatMapServiceVersion, &version));
        // version != 0 and m_heat == nullptr: the provider exists but is older than the needed version
    }

    GwpResult on_init() override
    {
        find_heat_map(); // the provider may load later - then service_on_register will arrive
        subscribe("service_on_register", [this](const gwp::EventView&) { find_heat_map(); });
        subscribe("service_on_unregister", [this](const gwp::EventView& event) {
            // The pointer is invalid from this moment: the provider's library will be unloaded
            if (event.string(0) == "gw_heat_map/danger")
                m_heat = nullptr;
        });
        return GWP_OK;
    }

    float danger(const float pos[3]) const { return m_heat ? m_heat->danger_at(pos) : 0.f; }
};
```

## Differences from Lua

Lua does not see services: an interface is C function pointers. To give Lua access to the same functions, the provider
also registers an [export](../script/) (`script_export`, `plugins.call`).
