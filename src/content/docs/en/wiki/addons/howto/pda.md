---
title: "How to: PDA - encyclopedia, markers, messages"
description: "An encyclopedia article, your own marker on the PDA map and a message to the player. Titles, texts and hints are string ids in text\\rus\\ and text\\eng\\, see \"How do I add my own translation strings?\".…"
sidebar:
  label: "PDA"
  order: 105
importedUpdated: 2026-11-20
---

An encyclopedia article, your own marker on the PDA map and a message to the player. Titles, texts and hints are string ids in `text\rus\` and `text\eng\`, see "[How do I add my own translation strings?](../configs_strings/#how-do-i-add-my-own-translation-strings)". For your own PDA tab, see "[Interface](../ui/)".

## How do I add an article to the PDA encyclopedia?

Articles live in `configs\plugins\encyclopedia.ltx`: the categories are listed in `[encyclopedia]`, and articles are lines in a category section. The title is the string with the article id, and the text is the string `<id>_text`.

```ini
; gamedata\configs\plugins\mod_encyclopedia_my_npc.ltx
![encyclopedia_characters]
; article id; strings: encyclopedia_characters_my_npc and ..._text
encyclopedia_characters_my_npc
```

```lua
-- unlock an article: a PDA news item and a jump to the article
addons.encyclopedia_unlock("encyclopedia_characters_my_npc")
-- without the news item and the jump; check; the PDA goes straight to the article
addons.encyclopedia_unlock("encyclopedia_characters_my_npc", {silent = true, select = false})
if addons.encyclopedia_is_unlocked("encyclopedia_characters_my_npc") then
  addons.encyclopedia_show("encyclopedia_characters_my_npc")
end
```

- A new article is locked: the title is visible at once, and the text appears after `encyclopedia_unlock` (the old call `dxr_encyclopedia.unlock_article(section)` works the same way). The tab script does not currently read the flags from the file header (`unlocked=1`, `tier`, modes).
- Unlocked articles are stored in the save. For details, see "[PDA encyclopedia](../../lua_api/#pda-encyclopedia)".

More: the tab code is in `scripts\ui_pda_encyclopedia_tab.script` and `scripts\dxr_encyclopedia.script`.

## How do I put a marker on the PDA map?

The marker type is a node in `configs\ui\map_spots.xml`. Add your own type with an XMLOverride patch: a type node (its name is passed by the script) and an icon node. The file has a variant `map_spots_16.xml`, so you need a patch for both. A marker on an object is placed by `level.map_add_object_spot_ser(id, type, hint)` or `level.map_add_object_spot(id, type, hint)`. A marker goes into the save if its type in `map_spots.xml` has the `store` attribute (any value, even `store="0"`: the engine checks only that it is present) **or** it was placed with the `_ser` variant. A marker whose type has no `store`, placed without `_ser`, disappears after a load. The plugin (`map_spot_add`) has no `_ser` variant: its marker is saved only by `store`.

```xml
<?xml version="1.0" encoding="utf-8"?>
<!-- gamedata\configs\ui\mod_map_spots_my_npc.xml -->
<!-- the same goes in mod_map_spots_16_my_npc.xml (the 16:9 variant) -->
<map_spots>
  <!-- type: the icon on the PDA map and on the minimap -->
  <my_npc_spot hint="st_my_npc_spot" override="add">
    <level_map spot="my_npc_spot_icon"/>
    <mini_map spot="my_npc_spot_icon"/>
  </my_npc_spot>
  <!-- icon: a base game texture -->
  <my_npc_spot_icon width="19" height="19" stretch="1"
      alignment="c" override="add">
    <texture>ui_inGame2_PDA_icon_Stalker_Trader</texture>
  </my_npc_spot_icon>
</map_spots>
```

```lua
-- a marker on the addon's NPC; the hint is a string id
local function mark_npc()
  local id = get_story_object_id("my_npc")
  -- map_has_object_spot returns a number: 0 - no marker
  if id and level.map_has_object_spot(id, "my_npc_spot") == 0 then
    level.map_add_object_spot_ser(id, "my_npc_spot", "st_my_npc_spot")
  end
end
-- remove: level.map_remove_object_spot(id, "my_npc_spot")
```

- A type that is not in `map_spots.xml` crashes with `XML node not found in file map_spots.xml`. Without your own XML you can use a base game type: `ui_pda2_trader_location`, `treasure` and others.
- The arrow to a marker beyond the map edge is given by the `pointer` attribute - the name of a picture node from `map_spots.xml` (for example, `pointer="quest_pointer"`): in `level_map` it is on the PDA map, in `mini_map` on the minimap.
- For an NPC with `level_spot` in his logic, the game places the icon itself. Markers are needed for everything else.
- A smart terrain icon does not erase markers on the smart terrain: on an owner change and after a load, `sim_smart` changes only its own icon (`replace_smart_spot`), and the other markers of the object stay. A marker removed by someone else (`level.map_set_object_spot` removes all markers of an object) does not come back by itself. Check `map_has_object_spot` once every few seconds and place it again. The addon's quest markers do this themselves - "[How do I put markers on the map?](../quests/#how-do-you-put-marks-on-the-map)".
- A hint that changes (item count, owner) is built by a provider function at display time: `addons.map_spot_hint_provider(id, type, "module.function")`. Unlike `level.map_set_spot_hint_provider`, the provider survives saving - "[Marker hint after load](../../lua_api/#marker-hint-after-a-load)".
- To learn that a marker was removed (a script, a plugin, the object disappeared, `ttl` ran out, the marker was replaced), use the event `map_spot_on_removed(id, spot_type)`. It arrives on the next frame, not at the moment of removal, and for all markers, including automatic NPC markers - filter by type: "[Marker removal on the map](../../lua_api/#map-spot-removal-map_spot_on_removed)". On an old engine without the event, check `level.map_has_object_spot`.
- The list of all map markers is `level.map_spots([type])` (an array of `{id, type, user, serializable}`), and the event `map_spot_on_added(id, spot_type)` reports a new marker: "[List of map markers](../../lua_api/#map-spot-list-levelmap_spots)". Mouse clicks on the map (left, right, middle; on a marker and on an empty spot) are `addons.register_map_click` and the event `map_on_click`: "[Map clicks](../../lua_api/#map-clicks-addonsregister_map_click-and-the-map_on_click-event)". A new engine is required.

More: [XMLOverride: XML patches](../../patches/#xmloverride-xml-patches).

## How do I send a message to the PDA?

`news_manager.send_tip(db.actor, string id, delay in seconds, sender)`. The sender is a key of `news_manager.tips_icons` (`trader`, `barman`, `ecolog` ...) or an NPC: then the icon is his portrait.

```lua
-- in 2 seconds, the trader icon; use an NPC object instead of "trader"
news_manager.send_tip(db.actor, "st_my_npc_tip", 2, "trader")
```

- If the player turned off SMS in the settings, the message is not shown. The header is the string `st_tip`. The sixth argument is the sender's `story_id`: a dead or severely wounded sender does not write.

More: `scripts\news_manager.script`.