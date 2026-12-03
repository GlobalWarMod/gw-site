---
title: "How to: plugin recipes"
description: "Short recipes for a plugin once the minimal one is built (see \"How to: an addon with a plugin\"). The snippets are methods and fields of the class MyScan : public gwp::Plugin of the my_scan addon from…"
sidebar:
  label: "Plugin recipes"
  order: 92
importedUpdated: 2026-11-18
---

Short recipes for a plugin once the minimal one is built (see "[How to: an addon with a plugin](../plugins/)"). The snippets are methods and fields of the class `MyScan : public gwp::Plugin` of the `my_scan` addon from that recipe. Everything runs on the game's main thread unless stated otherwise.

## How do I react to an engine event or change its outcome?

Subscribe in `on_init` with `subscribe("<event name>", lambda)`: names, arguments and timing are in the "[Event list](../../../plugins/api/events_list/)". Arguments are read through `gwp::EventView` by index. For events **with a result**, write the new value with `e.set_result(...)` / `e.set_result_number(...)`.

```cpp
GwpResult on_init() override
{
    // actor_on_item_take(item): an item got into the actor's inventory
    subscribe("actor_on_item_take", [this](const gwp::EventView& e) {
        const GwpObjectId item = e.object(0); // argument 0: OBJECT
        // the string lives while the object is online: copy it if you need it longer
        const char* section = api()->object_section(item);
        log().debug("taken: {}", section ? section : "?");
    });
    // npc_on_before_hit: the result is the hit power. The actor's hits
    // on stalkers are 1.5 times stronger; false would cancel the hit.
    subscribe("npc_on_before_hit", [this](const gwp::EventView& e) {
        // argument 3 - who dealt the hit (OBJECT or NIL)
        if (e.object(3) != api()->actor_id())
            return;
        // the result is shared: bool - another subscriber has already cancelled
        // the hit (false) or returned the original power (true)
        if (e.result().type() == GWP_T_BOOL)
            return;
        const double power = e.result_number(e.number(1));
        e.set_result_number(power * 1.5); // a number - the new power
    });
    return GWP_OK;
}
```

- A wrong type or an extra index does not crash the plugin: the getter returns a default value (`GWP_INVALID_OBJECT_ID`, `0`, an empty string). Numbers from Lua always arrive as `NUMBER`; read integers with `e.integer(i)`.
- The result is shared by all subscribers, and the last one to write wins (Lua first, then plugins). A batch subscription does not see the result.
- Take a frequent event (`npc_on_update`) as a batch: `subscribe_batch(name, throttle_ms, max_batch, fn)` - one call instead of a hundred.

More: [Events](../../../plugins/api/events/), [Event result](../../../plugins/api/events/#event-result), sample `GlobalWar\addons\examples\gw_sample_events`

## How do I store plugin data in the save?

Override `on_game_start` (reset), `on_save` and `on_load`: everything written in `on_save` goes into the save as a block of your addon. The data layout number is `save_version()`.

```cpp
uint32_t m_kills = 0; // state of the current game

// Session start: a new game, a load, a level change. On a load
// on_load comes next, on a new game it does not: the reset stays.
void on_game_start(std::string_view) override { m_kills = 0; }

// Layout number: if you change the data composition, raise it
uint32_t save_version() const override { return 1; }

// What is written here goes into the save as the addon's block
void on_save(gwp::BinaryWriter& out) override { out.write(m_kills); }

// The same order as in on_save. Not called for a save without the
// addon's block (made before it was installed) - then the reset stays
void on_load(gwp::BinaryReader& in, uint32_t version) override
{
    m_kills = in.read_or<uint32_t>(0); // 0 if there was not enough data
    log().debug("loaded block v{}: {} kills", version, m_kills);
}
```

- For a new layout, raise `save_version` and read the old one by `version` (strings are `write_string` / `read_string`; compatibility in both directions is `chunk` blocks with tags). There is one block per addon. If the addon is disabled, the engine keeps the block and carries it over into new saves of this game: when the plugin is enabled again, it gets the data.
- It is more convenient to store the state of a single object in a binder (`gwp::Binder` with `saves_state()`), and a value that Lua reads in the data bus with the `GWP_DATA_PERSISTENT` flag.

More: [Data in the save](../../../plugins/api/save/), [Object binders](../../../plugins/api/binders/), sample `gw_sample_save`

## How do I make a timer?

`timer_start(name, delay, period, flags)`; an expired timer arrives in `on_timer(name)`. Start timers when the game is already running - in `actor_on_spawn` or later: earlier, `timer_start` returns `false`.

```cpp
GwpResult on_init() override
{
    // actor_on_spawn: a new game, a save load, a level change
    subscribe("actor_on_spawn", [this](const gwp::EventView&) {
        // Game time: every game hour (3600 game seconds).
        // PERSISTENT: the timer is in the save; after a load it already exists,
        // and _if_missing will not reset its remainder.
        timer_start_if_missing("hour", 3600.0, 3600.0,
                               GWP_TIMER_PERSISTENT);
    });
    return GWP_OK;
}

// All the addon's timers arrive here, the name tells which one expired
void on_timer(std::string_view name) override
{
    if (name == "hour")
        log().info("game hour, time {} ms", api()->game_time_ms());
}
```

- Level time (real seconds without pause) is the `GWP_TIMER_REAL_TIME` flag; a one-shot timer has period `0`. Each addon has its own timer names. `timer_start` with the same name replaces the timer, and `timer_stop(name)` stops it.
- A regular timer disappears on a load, a new game and a level change; `GWP_TIMER_PERSISTENT` survives a load and a level change. Pass data for the handler as `timer_start` arguments (up to 16) and read them in `on_timer_event` from index 2.

More: [Timers](../../../plugins/api/timers/), sample `gw_sample_timers`

## How do I read my own ltx config?

Put the file in `gamedata\configs\plugins\<plugin name>\` of your addon and open it with a relative path: `ini_open(self, "plugins\\<plugin name>\\<file>.ltx")`. Every read takes a default value: if the file, section or line is missing, the value from the code is used.

```ini
; my_scan\gamedata\configs\plugins\my_scan\settings.ltx
[settings]
radius  = 30    ; search radius, m
verbose = true  ; verbose log: true / false
```

```cpp
double m_radius = 30.0; // default values are in the code
bool m_verbose = false;

// Call on addons_content_applied (subscribe in on_init) and in on_game_start.
// In on_init of a plugin loaded at startup the file does not exist yet: addon
// content is mounted later. A file edit is seen from the next game
void load_config()
{
    // a relative path is searched in $game_config$ (gamedata\configs
    // with addon layers); no file - an error in the log, defaults are used
    const GwpIni ini =
        api()->ini_open(self(), "plugins\\my_scan\\settings.ltx");
    const GwpIniSection sec = api()->ini_section(ini, "settings");
    // no section or line - the default value is returned
    m_radius = api()->ini_read_number(sec, "radius", 30.0);
    m_verbose = api()->ini_read_bool(sec, "verbose", 0) != 0;
    // handles and file strings live until ini_close: read, then close
    if (ini != GWP_INVALID_INI)
        api()->ini_close(self(), ini);
}
```

- Line names are case-sensitive, section names are not. The game's `system.ltx` is `ini_system()`, and it is not closed. If you read in a hot loop, keep the section handle and compare `ini_generation()`: a config reload invalidates handles.
- The file name has no plugin prefix: the folder says whose file it is. It is worth logging a warning for a file without the required section.

More: [Where plugin configs live](../../../plugins/api/ini/#where-plugin-configs-live), sample `gw_sample_config`

## How do I add a console variable?

`cvar_register_int` / `cvar_register_float` in `on_init`; the name starts with `<addon id>_`. The engine stores the value (in `appdata\plugins.ltx`), and the plugin reads it with `cvar_get_*` where it is needed.

```cpp
GwpResult on_init() override
{
    // name, default, min, max; someone else's prefix - ACCESS_DENIED
    api()->cvar_register_int(self(), "my_scan_enabled", 1, 0, 1);
    api()->cvar_register_float(self(), "my_scan_radius",
                               30.0, 5.0, 200.0);
    return GWP_OK;
}

// Read where the value is needed: the player may have changed it in the console
bool enabled() const
{
    return api()->cvar_get_int("my_scan_enabled", 1) != 0;
}
double radius() const
{
    return api()->cvar_get_float("my_scan_radius", 30.0);
}
```

- The player changes the value in the console (`my_scan_radius 50`); it survives a game restart and `plugin_reload`. All plugin variables are listed by the command `plugin_cvar_list`.
- There is no "do not save" flag: the plugin resets an emergency one-session switch itself (an example is in "[A one-session variable](../../../plugins/api/console/#a-single-session-variable)").

More: [Console and profile](../../../plugins/api/console/#the-plugins-own-variables)

## How do I exchange arguments and a result with Lua?

The plugin calls Lua through `script_call` with an array of `GwpValue`. Lua calls the plugin through `plugins.call` - a function exported with `script_export`. It is convenient to read the `argv` arguments through `gwp::ValueView`. A call without arguments is in "[How to: an addon with a plugin](../plugins/#how-do-i-call-a-lua-function-from-a-plugin)".

```cpp
// Plugin -> Lua: my_scan_main.on_kill(npc, kills)
void tell_lua(GwpObjectId npc, uint32_t kills)
{
    const GwpValue args[] = {
        gwp::Value::object(npc),   // in Lua - a game_object (nil: offline)
        gwp::Value::number(kills), // in Lua - a number
    };
    // the result is not needed - nullptr; the Lua error text is already in the log
    if (api()->script_call(self(), "my_scan_main.on_kill",
                           2, args, nullptr) != GWP_OK)
        log().warn("my_scan_main.on_kill did not run");
}

// Lua -> plugin: plugins.call("my_scan.condition", item)
static GwpResult GWP_CALL condition(void* user, uint32_t argc,
    const GwpValue* argv, GwpValue* result)
{
    auto* plugin = static_cast<MyScan*>(user);
    // a game_object from Lua arrives as GWP_T_OBJECT (an id)
    const GwpObjectId item = gwp::ValueView(argc ? argv : nullptr).object();
    const float c = plugin->api()->item_condition(item);
    if (c < 0.f)                           // not an item or not online
        return GWP_ERROR_INVALID_ARGUMENT; // Lua: nil, "invalid_argument"
    *result = gwp::Value::number(c);
    return GWP_OK;
}
// in on_init: api()->script_export(self(), "condition", &condition, this);
```

```lua
-- my_scan\gamedata\scripts\my_scan_main.script
function on_kill(npc, kills)
  -- npc is a game_object or nil if the NPC is already offline
  utils.debug("[addon:my_scan] kill #%s: %s", kills,
    npc and npc:name() or "?")
end

-- Inside your own function, in a game: the condition of the item in the actor's hands.
-- The answer is a number, or nil and an error text ("not_found" - no plugin)
local item = db.actor:active_item()
local cond, err = plugins.call("my_scan.condition", item)
```

- `script_call` costs about a microsecond plus the Lua time: do not call it every frame for every NPC. A result string or array lives until the plugin's next `script_call`, so copy it at once.
- The engine copies a string or array in an export's `*result` after the return: they must outlive it (a literal, a class field). A local `std::string` does not work.
- A value that Lua reads at any moment without a call is easier to put in the data bus: the plugin uses `data_set(self(), "my_scan/kills", &value, 0)` (the key only under its own `"<addon id>/"`), and Lua uses `data_bus.get("my_scan/kills", 0)`.

More: [Calling Lua](../../../plugins/api/script/), [Data bus](../../../plugins/api/data/)

## How do I find and change items in an NPC's inventory?

The `items` and `inventory` function groups work with online objects by id: `inventory_items` lists the inventory, and `item_condition` / `item_set_condition` read and change an item's condition. Functions that change the game take `self()` as the first argument.

```cpp
// In on_init: weapons in the inventory of an NPC killed by the actor wear out.
// Needs <algorithm>, <cstring>, <vector>.
subscribe("npc_on_death_callback", [this](const gwp::EventView& e) {
    const GwpObjectId victim = e.object(0);
    if (e.object(1) != api()->actor_id()) // 1: the killer or NIL
        return;
    // the first call with nullptr only counts, the second fills
    std::vector<GwpObjectId> items(
        api()->inventory_items(victim, nullptr, 0));
    const uint32_t total = api()->inventory_items(
        victim, items.data(), static_cast<uint32_t>(items.size()));
    items.resize(std::min<size_t>(total, items.size()));
    for (const GwpObjectId item : items)
    {
        const char* sec = api()->object_section(item);
        if (!sec || std::strncmp(sec, "wpn_", 4) != 0)
            continue; // not a weapon
        const float cond = api()->item_condition(item); // 0..1
        if (cond >= 0.f) // -1 - not an inventory item
            api()->item_set_condition(self(), item, cond * 0.5f);
    }
});
```

- A refusal does not crash the game: a query returns a default value, a command returns an error code. The reason for the refusal is written to the log with the `-addon_debug` key.
- NPC enemies, dangers and memory are `npc_best_enemy`, `npc_see`, `npc_memory_time`. A stalker's weapon is `npc_best_weapon`, `npc_set_item`.

More: [Inventory and items](../../../plugins/api/items/), [NPC state](../../../plugins/api/npc/), [NPC weapons and items](../../../plugins/api/inventory/)

## How do I run heavy calculations on several threads?

You may touch the game only from the main thread. So there are three steps in one call: a snapshot of the data on the main thread, calculation in chunks through `task_parallel_for` on the engine's worker threads, and applying the results after it returns - on the main thread again.

```cpp
struct Job // needs <array>, <vector>
{
    std::vector<GwpObjectId> ids;          // snapshot: who
    std::vector<std::array<float, 3>> pos; // snapshot: where
    std::vector<float> danger;             // result: per cell
};

// A chunk [begin, end) on a worker thread: only your own arrays,
// game functions here answer GWP_ERROR_NOT_MAIN_THREAD
static void GWP_CALL compute(void* user, uint32_t begin, uint32_t end)
{
    Job& job = *static_cast<Job*>(user);
    for (uint32_t i = begin; i < end; ++i)
        job.danger[i] = heavy_math(job.pos[i]); // the plugin's own calculation
}

void recalc(const std::vector<GwpObjectId>& npcs) // main thread
{
    Job job;
    for (const GwpObjectId id : npcs) // 1. snapshot
    {
        std::array<float, 3> p{};
        if (!api()->object_position(id, p.data()))
            continue; // the object is no longer online
        job.ids.push_back(id);
        job.pos.push_back(p);
    }
    job.danger.resize(job.pos.size());
    // 2. calculation in chunks of 32; returns when all chunks are done
    const auto n = static_cast<uint32_t>(job.pos.size());
    if (api()->task_parallel_for(self(), n, 32, &compute, &job) != GWP_OK)
        return; // CRASHED: the plugin is already stopped - do not apply
    // 3. applying: the main thread again, job.danger[i] - for ids[i]
}
```

- Chunks of one call write only to their own indexes `[begin, end)`, so no locks are needed. On dozens of cheap elements, handing out chunks costs more than the calculation itself.
- A plugin may also start its own threads, but only for calculations: from them you may call the engine only with functions marked `@thread any` (`log`, `profile_add`, `profile_ticks` and others). Stop such a thread in `on_unload`, before the library is unloaded.

More: [Worker threads](../../../plugins/api/threads/), [Interface rules and threads](../../../plugins/api/conventions/#threads)

## How do I make my own window in the editor (ImGui)?

Inherit a class from `gwp::ImGuiTool`, keep the object as a plugin member and register it in `on_init`. The window appears in the "Addons" menu of the in-game editor (F10); while it is open, the engine calls `draw` every frame. The API step has no version bump - check `has_imgui_tools()`.

```cpp
class StatsTool final : public gwp::ImGuiTool // needs <gwp/gwp.hpp>
{
public:
    uint32_t deaths = 0; // data is collected by an event handler, draw only shows it
    bool details = false;

    // Every frame while the window is open: the main thread, the engine does the window's Begin/End,
    // ui is valid only until the return (outside draw the widget table does not work)
    void draw(gwp::Ui& ui, const GwpImGuiFrame& frame) override
    {
        ui.text_fmt("Смертей НПС: {}", deaths); // std::format format, printed as is
        if (frame.flags & GWP_IMGUI_FRAME_LIGHT)
            return; // transparent light mode: no input
        if (ui.button("Сбросить"))
            deaths = 0;
        ui.checkbox("Подробно", details); // bool& is changed in place
        // RAII: tree_pop in the destructor and only if the node is expanded
        if (auto node = ui.tree("Подробности"))
            ui.text(details ? "включено" : "выключено");
    }
};

class StatsPlugin final : public gwp::Plugin
{
    StatsTool m_tool; // lives as long as the plugin

    GwpResult on_init() override
    {
        if (has_imgui_tools()) // an engine without ImGui tools: work without a window
        {
            gwp::ImGuiToolOptions options;
            options.id = "my_stats_tool";       // "<addon id>_..."
            options.title = "st_my_stats_tool"; // a translation string id or text
            options.size = {300.f, 200.f};      // size on the first open
            imgui_tool_register(m_tool, options);
        }
        subscribe("npc_on_death_callback", [this](const gwp::EventView&) { ++m_tool.deaths; });
        return GWP_OK;
    }
};
```

- You may draw only in `draw`: there is no ImGui frame in event handlers, timers and console commands. Collect data there, show it here.
- `Begin*` / `End*` pairs are closed by `gwp::UiScope` scopes (`table`, `tree`, `child`, `combo`, `tab_bar`, `id`, `disabled`...): `End*` in the destructor and only when needed.
- A crash in `draw` stops the plugin like any crash; a C++ exception closes only the window. You do not need to remove the tool on unload - the engine does it itself, and a window that was open is open again after `plugin_reload`.

More: [ImGui tools](../../../plugins/api/imgui/) (all functions of the `GwpImGuiApi` table, flags, a C example); the Lua variant is [Your own debug tool on ImGui](../imgui_tools/)