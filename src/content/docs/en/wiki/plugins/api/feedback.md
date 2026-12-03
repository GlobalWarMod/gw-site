---
title: "Plugin API: messages to the player and PDA marks"
description: "The feedback group: what a plugin tells the player (PDA news, a message in the middle of the HUD, marks on the PDA map) and string translation. Text for the player is passed as a translation string id."
sidebar:
  label: "Messages to the player and PDA marks"
  order: 66
importedUpdated: 2026-11-18
---

The `feedback` group: what a plugin tells the player (PDA news, a message in the middle of the HUD, marks on the PDA map) and string
translation. Text for the player is always passed as a **translation string id** (`configs/text/<language>/*.xml`), not as ready text:
the engine translates it.

| Function | Thread | What it does | Lua equivalent |
|---|---|---|---|
| `news_send(self, caption_id, text_id, icon, delay_ms, show_ms)` | main | a PDA news item to the actor | `db.actor:give_game_news(...)`, `news_manager.send_tip` |
| `hud_message(self, static_id, text_id, show_ms)` | main | text in the middle of the HUD for a time | `SetHudMsg(msg, n)` (`_g.script`) |
| `hud_message_hide(self, static_id)` | main | remove such a message at once | `hud:RemoveCustomStatic(id)` |
| `hud_text_set(self, static_id, text_id)` | main | a permanent HUD caption, without a timeout or repeats | `hud:AddCustomStatic(id, true)` without `m_endTime` |
| `hud_text_clear(self, static_id)` | main | remove your own permanent caption | `hud:RemoveCustomStatic(id)` |
| `translate(id, out, cap)` | main | a string by id in the current language | `game.translate_string(id)` |
| `map_spot_add(self, object, spot_type, hint_id)` | main | a PDA map mark on an object | `level.map_add_object_spot(id, type, hint)` |
| `map_spot_remove(self, object, spot_type)` | main | remove a mark | `level.map_remove_object_spot(id, type)` |
| `map_spot_has(object, spot_type)` | main | whether a mark exists | `level.map_has_object_spot(id, type)` |
| `map_spot_set_hint(self, object, spot_type, hint_id)` | main | change a mark's hint | `level.map_change_spot_hint(id, type, hint)` |

To check for them, use `GWP_API_HAS(api, map_spot_set_hint)`. Sound, particles, and camera effectors are on the page
"[Sound, particles, and effectors](../effects/)".

## Text is only a translation id

A plugin does not write ready text for the player: the project rule is the same as for Lua scripts and UI. A string is created in the
localization files (`configs/text/rus/*.xml` and `configs/text/eng/*.xml`), and its id is passed in the call.

- News and marks store the **id** and translate it on display (`SetTextST`, `CMapLocation::GetHint`). So a language change
  also translates old news, and a mark saved in the save stays an id.
- Text without a translation is shown as is (Lua behaves the same): a typo in the id is visible on the screen at once.
- If you need translated text inside the plugin itself (to assemble a string from parts, to write to the log), `translate` gives it.

## PDA news

```c
GwpResult news_send(const GwpPlugin* self, const char* caption_id, const char* text_id, const char* icon,
    uint32_t delay_ms, uint32_t show_ms);
```

| Argument | What it is |
|---|---|
| `caption_id` | the caption id; `NULL` means no caption |
| `text_id` | the text id, required |
| `icon` | a UI texture: `"ui_iconsTotal_grouping"`, a character icon, the `news_manager.tips_icons` icons; `NULL` or `""` means `"ui_iconsTotal_grouping"` |
| `delay_ms` | the delay before it appears, in ms of real time (`0` means at once, no more than a day: `86400000`) |
| `show_ms` | how long the news stays on the HUD, in ms (`0` means 5000, the engine default) |

The news also goes into the PDA journal (like `give_game_news`). The mod's "SMS" option (`mm_options` → `enable_enable_sms`)
is not checked by the engine; that is done by Lua's `utils.news_params`. A plugin that sends frequent messages should read it itself
(`console_*` / `ini_*`) or provide its own variable. The engine also does not play the "message received" sound (`pda_tips`); if
you want it, use `sound_play_2d`.

| Code | When |
|---|---|
| `GWP_OK` | the news was sent (or queued with a delay) |
| `GWP_ERROR_INVALID_ARGUMENT` | no `self` or `text_id`; `delay_ms` is more than a day (the engine adds the delay to 32-bit time, a huge delay would overflow it and the news would arrive at once) |
| `GWP_ERROR_INVALID_STATE` | no actor: the game is not loaded |
| `GWP_ERROR_NOT_MAIN_THREAD` | the call is not from the main thread |

## A message in the middle of the HUD

```c
GwpResult hud_message(const GwpPlugin* self, const char* static_id, const char* text_id, uint32_t show_ms);
GwpResult hud_message_hide(const GwpPlugin* self, const char* static_id);
```

A message is a "custom static" from `configs/ui/ui_custom_msgs.xml`: the file node sets the place, font, and color.
`static_id = NULL` (or `""`) is the node `not_enough_money_mine`, the same as in Lua's `SetHudMsg`. Your own message look is
your own node in `ui_custom_msgs.xml` (an addon replaces the file whole, so the standard node is often enough).

- `show_ms > 0`: after this time the engine removes the message itself (`CUIGameCustom::OnFrame`). For a status that must
  stay all the time, use `hud_text_set` (below): you do not need to repeat `hud_message` on a timer.
- A repeated message to the same node replaces the text and restarts the timer.
- `GWP_ERROR_NOT_FOUND`: there is no such node in `ui_custom_msgs.xml` (Lua's `AddCustomStatic` stops the game here);
  for `hud_message_hide`, the message is not shown. `GWP_ERROR_INVALID_STATE`: there is no HUD (no level).
- The node is shared with Lua: `SetHudMsg` and a plugin in one node override each other, the last call wins.
- `static_id` is a node name, not a path: longer than 127 characters or with `:` gives `GWP_ERROR_INVALID_ARGUMENT` (the engine's XML
  path parsing is built for short strings and stops the game on a long one).
- No `self` or `text_id`, or `show_ms == 0`, gives `GWP_ERROR_INVALID_ARGUMENT`.

### Permanent caption: hud_text_set

```c
GwpResult hud_text_set(const GwpPlugin* self, const char* static_id, const char* text_id);
GwpResult hud_text_clear(const GwpPlugin* self, const char* static_id);
```

To check for them, use `GWP_API_HAS(api, hud_text_clear)`.

The same "custom static" from `ui_custom_msgs.xml`, but without a timeout: the caption stays until the plugin removes it. The engine
remembers the caption itself: you do not need to repeat the call on a timer, and changing the value is a new `hud_text_set` to the same node
(the text changes at once, without flicker).

- `static_id` is required: your own node in `ui_custom_msgs.xml` (an addon replaces the file or adds a node with an
  XMLOverride patch). The shared `SetHudMsg` node is forbidden here: permanent text would cover all Lua messages.
- `text_id` is a string id (translated on display; an id without a translation is visible as is).
- Level change: the engine itself shows the caption on the HUD of the new level. A new game and a save load remove captions
  (set them again in `level_on_start`), as does a plugin stop (unload, crash, `plugin_reload`).
- A node holds one caption: the last call (including from another plugin) takes the node. `hud_message` or
  `SetHudMsg` to the same node override it on the screen until the next level.
- No more than 64 permanent captions across all plugins together.

| Code | When |
|---|---|
| `GWP_OK` | the caption was shown (or updated) / removed |
| `GWP_ERROR_INVALID_ARGUMENT` | no `self`; `static_id` is `NULL`, empty, longer than 127 characters, or with `:`; `text_id` is `NULL` or empty |
| `GWP_ERROR_NOT_FOUND` | `hud_text_set`: no such node; `hud_text_clear`: the plugin has no caption in this node |
| `GWP_ERROR_INVALID_STATE` | no HUD (no level) or there are already 64 captions |

```cpp
// Example: an ammo counter in its own node "my_hud_ammo" (the addon's ui_custom_msgs.xml).
// The string "st_my_hud_ammo_low" is created in text\rus and text\eng.
void Plugin::on_ammo_changed(int ammo)
{
    if (!GWP_API_HAS(api(), hud_text_set))
        return; // the engine is older than the fix: hud_message on a timer remains
    if (ammo < 5)
        api()->hud_text_set(self(), "my_hud_ammo", "st_my_hud_ammo_low"); // update only on a state change
    else
        api()->hud_text_clear(self(), "my_hud_ammo"); // GWP_ERROR_NOT_FOUND if there is no caption - not an error
}
```

## String translation

```c
uint32_t translate(const char* id, char* out, uint32_t cap);
```

Strings by the API convention: the result is the full translation length in bytes without the zero, `out` can be `NULL` (to learn the length),
the text is truncated at `cap - 1` bytes **on a UTF-8 character boundary** and is always zero-terminated. An id without a translation
returns the id itself. `0` is for `NULL` or an empty id.

## PDA map marks

```c
GwpResult map_spot_add(const GwpPlugin* self, GwpObjectId object, const char* spot_type, const char* hint_id);
GwpResult map_spot_remove(const GwpPlugin* self, GwpObjectId object, const char* spot_type);
int       map_spot_has(GwpObjectId object, const char* spot_type);
GwpResult map_spot_set_hint(const GwpPlugin* self, GwpObjectId object, const char* spot_type, const char* hint_id);
```

- `object` is the id of a server object, online or offline: the mark follows it (a stash, a squad, an NPC).
- `spot_type` is a node of `configs/ui/map_spots.xml` (`"red_location"`, `"treasure"`, ...). The type sets the icon, the default hint,
  saving into the save (the `store` attribute: the engine checks only its presence, `store="0"` also saves)
  and the lifetime (`ttl`). A plugin's mark is saved **by type only**: Lua also has `level.map_add_object_spot_ser`,
  which saves a mark of any type; a plugin has no such variant.
- `hint_id` is the id of the hint string under the cursor; `NULL` or `""` means the mark type's hint. The special value
  `"disable_hint"` turns the hint off (as in Lua).
- `map_spot_add` on an object that already has a mark of this type changes only the hint. In this case Lua adds
  a second identical mark.
- Marks are **game state**, not a plugin resource: when a plugin is unloaded or crashes, they stay, and marks of a type with
  `store` are saved into the save. Removing them is the plugin's job (`map_spot_remove`).

**A hint built by Lua: `level.map_set_spot_hint_provider`.** This is an engine export for Lua scripts, not the Plugin
API, but it changes how `map_spot_set_hint` works on someone else's mark:

```lua
-- A mark's hint is built on display, not on every data change:
-- function(object_id) -> a string (a translation string id or ready text; the engine runs it through translation)
level.map_set_spot_hint_provider(smart.id, "red_location", "my_module.smart_hint") -- false - the object has no such mark
level.map_set_spot_hint_provider(smart.id, "red_location", "")                    -- an empty name removes the provider
```

- The function is called when the hint is shown (hovering over a mark in the PDA, the mark properties window), no more often than once per 400 ms
  of real time per mark; between calls the last built text is shown.
- The answer is text as is: `"disable_hint"` from a provider is an ordinary string and does not turn the hint off. A Lua error or
  an answer that is not a string leaves the previous text and writes `! map spot hint provider '<function>' (object <id>): <reason>`
  (no more than 20 lines per launch).
- A provider is not saved: the last built text goes into the save, and after a load the mark's owner sets the provider
  again together with the mark. A Lua addon can use `addons.map_spot_hint_provider(id, type, function)`: the base game remembers the
  provider in the save and sets it again after a load (`gw_map_spots.script`).
- If a mark has a provider, a plugin's `map_spot_add` / `map_spot_set_hint` (and `level.map_change_spot_hint`) change
  the text only until the next display; the provider will overwrite it. The exception is `"disable_hint"`: it turns the mark's hint
  off entirely, the provider is no longer called, and the flag goes into the save.
- A provider can remove its own mark (`level.map_remove_object_spot`): the removal is postponed until the next map
  update.

This is how the scripts `sim_smart.script` and `sim_squad.script` build hints for smart terrain and squad marks (on an engine without the export,
the old way: the text is assembled on every change, checked with `level.map_set_spot_hint_provider ~= nil`).

| Code | When |
|---|---|
| `GWP_ERROR_NOT_FOUND` | `map_spot_add`: there is no such object or no such type in `map_spots.xml` (Lua stops the game here); `map_spot_remove` / `map_spot_set_hint`: the object has no mark of this type |
| `GWP_ERROR_INVALID_STATE` | no level |
| `GWP_ERROR_INVALID_ARGUMENT` | no `self` or `spot_type`; `spot_type` is longer than 127 characters or has `:` (a node name, not a path) |

## Example: a stash mark and news about it

```cpp
#include <gwp/gwp.hpp>

#include <string>

// The strings are created in configs/text/rus/st_my_addon.xml and configs/text/eng/st_my_addon.xml:
//   my_addon_stash_caption - "Тайник" / "Stash"
//   my_addon_stash_found   - "Координаты тайника отмечены в PDA" / "The stash is marked in the PDA"
//   my_addon_stash_hint    - "Тайник сталкера" / "Stalker stash"
// The plugin code has only ids: the engine does the translation, the player sees text in their own language.

void MarkStash(const GwpEngineApi* api, const GwpPlugin* self, GwpObjectId stash_id)
{
    // The group's functions appeared in 0.1: an old engine will not provide them - check, so as not to call NULL
    if (!GWP_API_HAS(api, map_spot_set_hint))
        return;

    // 1. The mark: type "treasure" from map_spots.xml, our own hint. A repeated call will not create a second mark,
    //    but will only change the hint, so the function can be called on every load too
    const GwpResult spot = api->map_spot_add(self, stash_id, "treasure", "my_addon_stash_hint");
    if (spot == GWP_ERROR_NOT_FOUND)
    {
        // No object (the stash is already deleted) or mark type (another mod replaced map_spots.xml) - nothing to report
        api->log(self, GWP_LOG_WARNING, "stash spot is not added: no such object or spot type");
        return;
    }
    if (spot != GWP_OK)
        return; // no level, etc.: we will try at the next event

    // 2. The news: caption and text are ids, the icon is the standard one (NULL), it appears in a second, stays 7 seconds
    api->news_send(self, "my_addon_stash_caption", "my_addon_stash_found", NULL, 1000, 7000);

    // 3. A short hint in the middle of the screen for 3 seconds - the SetHudMsg node (static_id = NULL)
    api->hud_message(self, NULL, "my_addon_stash_found", 3000);
}

// Translated text inside the plugin itself (for example, for its own log line): first the length, then a copy
std::string Translated(const GwpEngineApi* api, const char* id)
{
    const uint32_t length = api->translate(id, NULL, 0); // the length in UTF-8 bytes without the zero
    std::string text(length, '\0');
    api->translate(id, text.data(), length + 1);         // cap with room for the terminating zero
    return text;
}
```

## Differences from Lua

- Config errors on which Lua stops the game (`R_ASSERT` in `LoadSpot`, `InitStatic`) are here the code
  `GWP_ERROR_NOT_FOUND`.
- `map_spot_add` does not multiply identical marks on one object.
- `hud_message` removes the message itself by engine time; Lua's `SetHudMsg` removes it with its own callback in
  `bind_stalker_ext`.
