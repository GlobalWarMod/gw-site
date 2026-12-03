---
title: "How to: your own keys in \"Controls\""
description: "An addon creates its own group of rows in Options → Controls: a title, actions with labels and default keys. The player rebinds the keys like regular game ones,…"
sidebar:
  label: "Your own keys in \"Controls\""
  order: 87
importedUpdated: 2026-11-15
---

For the function reference, see "[Key groups in "Controls"](../../lua_api/#key-groups-in-controls)".

## When do I use a group, and when register_keybind?

| You need | What to use |
|---|---|
| One or two keys with no default, a row in the shared "Addons" group | `addons.register_keybind(name, "kCUSTOM12", fn, {label = ...})` — four free rows `kCUSTOM12..15` for all addons |
| Your own group, any number of actions, default keys, two keys per action | `addons.register_key_group` |
| Mode keys that match game ones (LMB, Q) and work only in the mode | `addons.register_key_group` with `mode = true` |

## How do I create a key group?

Register the group in `on_load` of the entry point: every new Lua state (a save load, a new game) builds groups again, and their rows appear in "Controls" after the base game groups.

```lua
-- gamedata\scripts\my_addon_main.script - the addon's [lua] entry
function on_load(ctx)
  addons.register_key_group({
    id = "my_addon",                 -- the group name: A-Z a-z 0-9 _ -, up to 64 characters; better to start with the addon id
    title = "st_my_addon_kg",        -- the string id of the group title in "Controls"
    actions = {
      -- An action for regular play. The action name is "<group>.<id>" = "my_addon.scan".
      -- key - the default key (a DIK_keys name), fn(state) is called by the base game itself:
      -- 1 - pressed, 0 - released, 2 - held. Works in the game, not in the main menu.
      { id = "scan", label = "st_my_addon_key_scan", key = "DIK_F7", fn = function(state)
        if state == 1 then
          my_addon_scanner.scan()
        end
      end },
      -- Without key: there is no default key, the player will assign it
      { id = "report", label = "st_my_addon_key_report", fn = function(state)
        if state == 1 then
          my_addon_scanner.report()
        end
      end },
    },
  })
end
```

The title and label strings go in the addon's translation files, for each language:

```xml
<!-- gamedata\configs\text\rus\st_my_addon.xml -->
<string id="st_my_addon_kg">
    <text>Мой сканер</text>
</string>
<string id="st_my_addon_key_scan">
    <text>Сканировать</text>
</string>
<string id="st_my_addon_key_report">
    <text>Отчёт сканера</text>
</string>
```

- The default key is a name from `DIK_keys` (`"DIK_F7"`, `"DIK_LSHIFT"`, `"MOUSE_1"`) or a code. `key2` is the second default key (the "Alternative" column).
- A misspelled `DIK_*` name is not in `DIK_keys`: in a build with luabind checks this is a Lua error in `on_load`, and the addon is marked `failed`. A string that is not of the form `DIK_*` / `MOUSE_<n>` is a warning, and the action has no key.
- Choose default keys that the game does not use. For a group without `mode`, when assigning, the menu clears the cell of the game action with the same key, but only on screen: after "Apply", the game action keeps the key (the engine behaves this way for a game–game pair too), and one press triggers both actions.

## How do I make mode keys (like in "Base Building")?

An addon mode (placement, camera aiming, your own interface over the game) takes the keys itself while it is on: LMB places an object instead of shooting. Such keys match game ones — that is normal, they act only in the mode. For them, use a group with `mode = true`: the menu removes duplicates only inside the group and does not touch game actions.

```lua
-- Mode keys: one table both for registration and for checking presses
KEY_GROUP = "my_addon_mode"
KEYS = {
  { id = "place",  label = "st_my_addon_key_place",  key = "MOUSE_1" },
  { id = "cancel", label = "st_my_addon_key_cancel", key = "MOUSE_2" },
  { id = "rotate", label = "st_my_addon_key_rotate", key = "DIK_Q" },
  -- two default keys: Shift on the left and on the right
  { id = "fine",   label = "st_my_addon_key_fine",   key = "DIK_LSHIFT", key2 = "DIK_RSHIFT" },
}

function on_load(ctx)
  addons.register_key_group({ id = KEY_GROUP, title = "st_my_addon_kg_mode", mode = true, actions = KEYS })
end

local active = false

-- A dik press - is it a key of action id? (the main or alternative one, as the player assigned them)
local function is_key(id, dik)
  return addons.key_is(KEY_GROUP .. "." .. id, dik)
end

-- level_input_on_key_press(dik, bind, flags): flags.ret = true - the key reaches neither the game nor the engine
local function on_level_key(dik, bind, flags)
  if not active then
    return                            -- the mode is off: keys work as usual
  end
  if is_key("place", dik) then
    place()
  elseif is_key("cancel", dik) then
    cancel()
  elseif is_key("rotate", dik) then
    rotate()
  else
    return                            -- someone else's key: let it go on (walk, jump)
  end
  flags.ret = true
end

function on_game_start()
  RegisterScriptCallback("level_input_on_key_press", on_level_key)
end
```

## How do I show the assigned keys in a hint?

Do not write keys into a translation string as text ("LMB — place"): the player can change them. Leave `%s` in the string and substitute the key names when entering the mode — the settings window could have changed the keys between mode entries.

```xml
<string id="st_my_addon_hint">
    <text>%s — поставить, %s — отмена, %s — повернуть</text>
</string>
```

```lua
local hint = nil

local function key_text(id)
  -- addons.key_text: "LMB", "Q, E" (both keys separated by a comma); without a key - the base game's "not assigned"
  return addons.key_text(KEY_GROUP .. "." .. id)
end

function enter()
  active = true
  -- built once per entry: keys do not change while the mode is on (the settings window turns it off)
  hint = strformat(game.translate_string("st_my_addon_hint"), key_text("place"), key_text("cancel"),
    key_text("rotate"))
end
```

- One key instead of two: `addons.key(name, 1) or addons.key(name, 2)` and `addons.key_name(code)`.
- Mouse buttons are named by the base game strings `st_gw_key_mouse1..5` ("LMB", "RMB", "MMB"...); other keys are named by engine names in the player's layout.

## Where does the player change keys and where are they stored?

- "Options" → "Controls", addon groups come after the base game groups, in registration order. The "Default" button returns addon keys together with game ones.
- To assign: LMB on a cell (it blinks), then the needed key or mouse button. To clear: hover the mouse over a cell (without clicking) and press **Delete**. In a blinking cell, Delete is assigned as a regular key, so it can be given to any action, including an addon action (like "Remove" in "Base Building"). This works for game actions and for addon actions, in the "Button" and "Alternative" columns. A hint about this is shown under the key list.
- Clearing is applied on "Apply": for a game action, the engine runs `unbind` / `unbind_sec` / `unbind_gpad <действие>`, and for an addon action, `bind_addon ... -`. "Cancel" returns the key. After a restart, the cell stays empty even if the action has a default key: `user.ltx` starts with `default_controls`, and right after it the engine writes `unbind <действие>` for every cleared cell that has a default key.
- A cell that became empty because its key was assigned to another action is cleared only on screen: after "Apply", the key stays with both actions (see above), and `unbind` is not written.
- Keys the player changed are written by the engine to `user.ltx` with the command `bind_addon <группа>.<id> <клавиша> <клавиша>` (`-` — no key, `*` — the addon's default). They are shared by all saves. Keys the player did not change are not written: a new addon version with different default keys will change them.
- A turned-off addon: its group disappears from the menu, and the keys stay in `user.ltx` and return together with the addon.
- Console: `bind_addon my_addon.scan kF8` — assign a key, `bind_addon my_addon.scan - *` — remove the main key and keep the default alternative one, `bind_addon my_addon.scan * *` — return to default. `unbind` accepts only game actions: for a name with a dot, it writes a hint about `bind_addon` to the log and does nothing else. An unknown or empty name also gives only a log message.

## Why is my group not in "Controls"?

- `register_key_group` returned `false`: the reason is the `addons.register_key_group (...)` line in the log (a bad `id`, a repeated action, empty `actions`, another addon's group).
- The registration is not in `on_load` (for example, in `on_game_start`): the group may miss the already built settings window. Register in `on_load`.
- The engine is old (`addon_key_group_register == nil` in the Lua console): the menu does not show groups, and `addons.key*` work with the default keys.
- Gamepad: addon groups exist only in the keyboard and mouse list.
- To check from Lua: `addons.key_groups()` — the groups with their current keys.
