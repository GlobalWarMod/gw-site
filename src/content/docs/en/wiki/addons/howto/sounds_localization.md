---
title: "How to: sounds, music and localization"
description: "Short answers about sound addons, menu tracks and translation addons. See the links at the end of each answer for details."
sidebar:
  label: "Sounds, music and localization"
  order: 82
importedUpdated: 2026-11-09
---

Short answers about sound addons, menu tracks and translation addons. See the links at the end of each answer for details.

## How do I replace a game sound?

Put an `.ogg` in the addon's `gamedata\sounds\` at the same path as the base game sound. The file must have an X-Ray ogg comment (see the next question).

```
my_sounds\
  addon.ltx                     [addon]: type = audio
  gamedata\sounds\
    weapons\ak74\ak74_draw.ogg  overrides the base sounds\weapons\ak74\ak74_draw.ogg
    weapons\ak74\ak74_reload.ogg
```

- The log shows `~ [addon:my_sounds] replaces N base files (console: addon_files my_sounds)`. Which layer provides the sound is shown by `addon_resource sounds\weapons\ak74\ak74_draw.ogg`.
- Two addons with the same sound are not merged: the file of the addon lower in the order works (see [Models and textures](../models_textures/)).
- Changes appear after the game restarts; `addon_reload` does not reread sounds.

More: [Replacing a base game file](../../files/#replacing-a-base-game-file).

## What is an ogg comment and why is it needed?

In the first `.ogg` comment, X-Ray stores the sound parameters: minimum and maximum distance, volume, the sound type for the AI. Without the comment the maximum distance is zero, and the engine does not load the sound.

- The easiest way is to take the parameters from the base game file you replace: add an X-Ray comment with your tool for ogg comments (the SDK or a comment editor), with the same values.
- In non-MASTER_GOLD builds the engine writes `! Missing ogg-comment, file: ...` or `! Invalid ogg-comment version, file: ...`.

## How do I give a weapon its own sounds?

Put your `.ogg` files in a folder of your own and point to them with a DLTX patch. Sound paths are relative to `sounds\`, without `.ogg`.

```
my_ak_sounds\gamedata\
  sounds\weapons\my_ak_sounds\draw.ogg      your own files go in a folder with the addon id:
                                            they will not override someone else's
  sounds\weapons\my_ak_sounds\reload.ogg
  configs\weapons\mod_weapon_sounds_my_ak_sounds.ltx
                                            patch of weapons\weapon_sounds.ltx
```

```ini
; gamedata\configs\weapons\mod_weapon_sounds_my_ak_sounds.ltx
; The base AK-74 sounds are in the [wpn_ak74_sounds] section (wpn_ak74_n inherits it).
![wpn_ak74_sounds]
snd_draw   = weapons\my_ak_sounds\draw  ; sounds\weapons\my_ak_sounds\draw.ogg
snd_reload = weapons\my_ak_sounds\reload
```

- This way base game sounds stay in place: the addon does not conflict with other sound packs over files.
- You do not need other sounds in the patch: keys that are not in the patch stay as in the base game.

More: [Config patches](../../patches/#syntax).

## How do I add a track to the main menu music?

Register the track from the addon's Lua part: `addons.register_menu_track` in `on_load`. Addon tracks play after the base game tracks.

```
my_menu_music\
  addon.ltx
  gamedata\sounds\music\my_menu_music\theme.ogg   the track file: loose, not in a .db
  gamedata\scripts\my_menu_music_main.script      entry point
  gamedata\configs\text\rus\st_my_menu_music.xml  track name;
                                                  the same ids go in text\eng\
```

```ini
; addon.ltx
[addon]
id      = my_menu_music
version = 1.0.0
type    = audio
api_min = 0.1.0                  ; the addon has code
[lua]
entry   = my_menu_music_main     ; gamedata\scripts\my_menu_music_main.script
```

```lua
-- gamedata\scripts\my_menu_music_main.script
function on_load(ctx)
  addons.register_menu_track{
    -- path in sounds\ without .ogg
    file     = "music\\my_menu_music\\theme",
    -- string id: the name under the music button
    title    = "st_my_menu_music_theme",
    -- file size in bytes: a check that it is the right file
    size     = 3829,
    -- Adler-32 of the whole file
    adler    = 2834429967,
  }
end
```

- Compute `size` and `adler` with the command `python -c "import sys,zlib;b=open(sys.argv[1],'rb').read();print(len(b),zlib.adler32(b))" theme.ogg`. Without them the track plays, but the log has `not fully checked`; with wrong ones the track is rejected.
- `duration` (ms) is optional: without it the sound length is used.

More: [Main menu music](../../lua_api/#main-menu-music), a sample is `GlobalWar\addons\tests\test_hooks`.

## How do I make music or ambience that the player chooses?

For an alternative to a whole subsystem there are the slots `audio.music` (in-game music), `audio.ambient` (level ambience) and `ui.menu_music` (menu music). A provider addon puts its files in the slot's set: they are applied only while the player has chosen this provider.

```ini
; addon.ltx
[addon]
id      = my_ambient
version = 1.0.0
type    = audio

[slot.audio.ambient]
name        = st_my_ambient_name     ; string id: the name in the choice window
description = st_my_ambient_desc     ; string id of the description (optional)
```

```
my_ambient\
  addon.ltx
  gamedata\configs\text\rus\st_my_ambient.xml  name strings are in the shared
                                               content: they are needed before the choice
  slots\audio.ambient\gamedata\sounds\...      the set: sounds (and configs)
                                               that the provider replaces
```

- The engine does not check which files are in the set: put what you change.
- The provider is changed in the main menu, without a loaded game.

More: [Slots](../../slots/).

## Why is there no sound?

| Symptom | Cause |
|---|---|
| `Can't find sound '...'` in the log (non-MASTER_GOLD builds) | the path in the config does not match the file; the path is written relative to `sounds\` and without `.ogg` |
| the file is in place, but there is no sound | there is no X-Ray ogg comment, or its distance is zero |
| menu track: `file missing or unreadable` | the file is in a `.db` archive or the path is wrong |
| menu track: `integrity check failed` / `unexpected file size` | `adler` or `size` is not from this file |
| the sound did not change | the `sounds\` folder is not in the addon's `gamedata\`; a game restart is needed |

- `[private]` and the `@<id>` alias do not work for sounds: nobody will hear a private sound.

More: [Limitations and diagnostics](../../troubleshooting/).

## How do I make a translation addon?

An addon with `type = localization` and string tables in `text\<language>\`: strings with a base game id replace its text, because addons are read after the base game and for the same id the later file wins.

```
my_rus_fix\
  addon.ltx                                    [addon]: type = localization
  gamedata\configs\text\rus\st_my_rus_fix.xml  only the strings you change
```

```xml
<?xml version="1.0" encoding="utf-8"?>
<!-- gamedata\configs\text\rus\st_my_rus_fix.xml - UTF-8 without BOM -->
<string_table>
	<string id="st_wpn_ak74_n">              <!-- base game string id -->
		<text>АК-74 (исправленное название)</text>
	</string>
</string_table>
```

- The log shows `* [addon:my_rus_fix] replaces N strings of the base (rus)`.
- You can put files in subfolders: `text\rus\my_rus_fix\*.xml`.
- An addon with only strings does not need `api_min`.

More: [String tables](../../patches/#string-tables).

## How do I translate the strings of another addon?

The same ids in your own string table, and your addon must go **after** the translated one: a string given by two addons is taken from the one lower in the order.

```ini
; addon.ltx
[addon]
id         = other_pack_eng
version    = 1.0.0
type       = localization
; go after other_pack if it is installed: then your strings win
load_after = other_pack
```

- With the same ids, the log has a string conflict: `~ [addon:<id>] string id [<id>] (...) is given by addon '<другой>' too - '<победитель>' wins`. For a translation this is expected.
- To check the winner, use the console command `dltx_conflicts`.

More: [Patch conflicts](../../patches/#patch-conflicts), [Dependencies and load_after](../../layout/#dependencies-and-load_after).

## Can I add a new language?

Reliably, no: translate the strings of an existing language (`rus`, `eng`). The engine checks the language from `localization.ltx` at startup, before addons are connected. If a language is listed there whose `text\<code>\` folder exists only in an addon, the launch stops with the error `Check localization.ltx!`.

- The language list in the settings ("Game") is `rus` and `eng`.

## How do I replace fonts?

Fonts are the files `gamedata\fonts\<language>\<name>.ttf`, and the names are taken from `configs\fonts.ltx`. If a font is not in the current language's folder, the engine looks for it in `fonts\eng\`.

```
my_fonts\gamedata\fonts\rus\Letterica.ttf  overrides the base game font with the same name
```

- The main menu holds the fonts: a replacement takes effect after the game restarts. A font set for the player to choose is the slot `ui.fonts` (`apply = restart`).
- Cyrillic in UTF-8 is output through FreeType: the font must contain the needed characters.

More: [Slots](../../slots/), [Limitations](../../troubleshooting/#what-is-not-picked-up-or-needs-a-restart).