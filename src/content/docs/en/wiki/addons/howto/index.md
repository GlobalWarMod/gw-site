---
title: "How-to guides and addon FAQ"
description: "Short practical answers for addon authors: what to do, a minimal example, and a link to the detailed page of the \"Addons\" section. To start from scratch, see \"Recipes\"; for all manifest fields…"
sidebar:
  order: 0
  label: "Section overview"
importedUpdated: 2026-11-23
---

Short practical answers for addon authors: what to do, a minimal example, and a link to the detailed page of the "[Addons](../)" section. To start from scratch, see "[Recipes](../recipes/)". For all manifest fields, see "[Addon manifest](../../plugins/manifest/)". For errors and the console, see "[Limits and diagnostics](../troubleshooting/)". For terms, see "[Glossary](../glossary/)". For what the game does and in which order, see "[How the game assembles addons](../pipeline/)". For API changes, see "[What's new in the Addons API](../changelog/)".

The pages below are built as questions and answers: the list of questions on a page is shown in its table of contents on the right.

| Page | What it covers |
|---|---|
| [A fast addon](performance/) | what costs frames in Lua and how to measure it |
| [Models and textures](models_textures/) | models, textures, and retextures |
| [Items, weapons, NPCs, and traders](items_npc/) | new and changed items and equipment, NPCs, and traders, using DLTX patches |
| [Configs, XML, and strings](configs_strings/) | DLTX patches (ltx), XMLOverride (interface XML), and translation strings |
| [Sounds, music, and localization](sounds_localization/) | sound addons, menu tracks, translation addons |
| [Interface](ui/) | editing game windows, menu buttons, PDA and settings tabs, options |
| [Custom windows and tabs](ui_windows/) | your own window from Lua, HUD, a Faction Editor tab, a panel in the Appearance window, a line in the item context menu |
| [Your own ImGui debug tool](imgui_tools/) | an addon window in the "Addons" menu of the F10 editor: tables, sliders, trees; the open key, common mistakes |
| [Lua mechanics](lua_gameplay/) | the entry point, hooks on base game functions, logic conditions and effects, binds, binders, quests |
| [Your own keys in "Controls"](key_groups/) | your own key group in the settings, mode keys, hints with the assigned keys |
| [Events, timers, saves, and debugging](lua_events/) | event subscriptions, timers, addon data in the save, performance and Lua debugging |
| [Slots: subsystem variants](slots_alternatives/) | your own main menu, weather, a PDA of the player's choice; your own slots |
| [Location pack](location_pack/) | your own world: spawn, levels, saves, and save_compat |
| [An addon with a plugin](plugins/) | when you need C++, a minimal plugin, the link with Lua, distribution |
| [Plugin recipes](plugin_recipes/) | typical plugin tasks after the minimal example |
| [Dependencies and versions](dependencies/) | depends, load_after, libraries, version numbering, saves during updates |
| [Addon conflicts](conflicts/) | how to see a conflict, who wins, player rules, a compatibility patch |
| [Two addons change one weapon](weapon_conflicts/) | one section, models and textures in two addons, merging scopes and attachments, both versions of a weapon, a compatibility addon |
| [Installation and publishing](publish_install/) | manual installation, -addon_dir, checking, the catalog, updating and rolling back, plugins on the player's side |
| [Publish with the Workshop](workshop/) | launcher: create an addon from the template, test in the game, catalog request, publishing a version |
| [Spawning in the world](world_spawn/) | your own squads, stashes, and objects in the world without a location pack |
| [A smart terrain from an addon](runtime_smart/) | your own smart terrain in a running game: type, jobs without paths, the save, removal, a surge shelter, the name; the ready-made API of the "Base building" addon |
| [Level layout for a mode](level_layout/) | points, areas, bounds, routes, patrols, and decor in one ltx file from the gwd_level_editor editor; `rules.layout`, DLTX for patrols, use in code and in NPC logic |
| [Mutants](monsters/) | a new mutant: section, sounds, squads in the simulation, loot |
| [Artefacts and anomalies](artefacts_anomalies/) | a new artefact, drops, selling to scientists, detectors, anomalies |
| [Upgrades](upgrades/) | upgrades for your own weapons and suits, editing base game trees |
| [NPCs and dialogs](npc_dialogs/) | a unique NPC, dialogs, a base game NPC dialog, a trader |
| [Quests](quests/) | a quest from traders, leaders, or any NPC (the common job dialog), stages and objectives, marks, deadline and failure, rewards, quest items, chains, slots, the save |
| [PDA](pda/) | an encyclopedia article, a map mark, a PDA message |
| [Factions](factions/) | what the Faction Editor does and what an addon does; a new faction and the team number |
| [HUD, hands, and animations](hud_animations/) | a weapon HUD section, hand position, .omf animations, your own hands |
| [Shaders and post-effects](shaders/) | which folders the game reads, replacing a base game shader, the cache, .ppe |
| [Porting from Anomaly and GAMMA](porting/) | what ports as is, DLTX, DXML, MCM, callbacks, monkey patch |
| [Gamedata copy → addon](convert_gamedata/) | find your changes and turn file copies into patches and hooks |
| [Crash analysis](crashes/) | where to look for the cause, the error block in the log, common fatal errors |
| [Author console](console/) | console commands and launch keys for checking and debugging an addon |
| [FAQ](faq/) | short answers: log, loading, encodings, saves, performance, translation |
