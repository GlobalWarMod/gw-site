---
title: "Как сделать: перенос аддона из Anomaly и GAMMA"
description: "Что из аддона Anomaly работает у нас как есть, что переписать и на что. Аддон из сборки GAMMA — это аддон Anomaly, часто зависящий от других аддонов сборки: переносите его…"
sidebar:
  label: "Перенос из Anomaly и GAMMA"
  order: 109
importedUpdated: 2026-11-15
---

Что из аддона Anomaly работает у нас как есть, что переписать и на что. Аддон из сборки GAMMA — это аддон Anomaly, часто зависящий от других аддонов сборки: переносите его вместе с зависимостями или уберите зависимость.

## Что переносится как есть, а что нет?

GlobalWar — не Anomaly: свой движок (форк OpenXRay), свои скрипты и конфиги базы. Ресурсы обычно переносятся, копии файлов базы Anomaly — нет.

| Что в аддоне | У нас |
|---|---|
| модели `.ogf`, текстуры `.dds` + `.thm`, звуки `.ogg` | обычно работают как есть: кладите в `gamedata\` аддона по тем же путям |
| новые секции ltx, патчи DLTX `mod_system_*.ltx` | работают, отличия — ниже |
| копии файлов конфигов Anomaly (`configs\items\weapons\w_*.ltx` и т. п.) | не годятся: у нас другие пути (оружие — `configs\weapons\`) и содержимое. Перепишите на DLTX |
| копии окон UI XML | не годятся: окна базы другие. Перепишите на XMLOverride |
| свои таблицы строк `text\rus\`, `text\eng\` | работают; лучше пересохранить в UTF-8 |
| DXML (правка XML из Lua) | нет, только XMLOverride |
| меню MCM | нет, только опции `addons.options` |
| свои скрипты | работают, если всё, что они вызывают, у нас есть |
| копии скриптов базы Anomaly | ломают игру: заменяют наш скрипт целиком |

- Что именно аддон поменял в копии, покажет `gw_merge suggest <вид> <исходный файл Anomaly> <копия аддона>`: черновик DLTX, XMLOverride или хуков только с правками аддона. Имена секций, узлов и функций затем сверьте с нашей базой ("[gw_merge suggest](../../patches/#черновик-патча-из-копии-файла-gw_merge-suggest)").
- Строки в Windows-1251 тоже читаются, но движок пишет предупреждения в лог. При переводе XML в UTF-8 поменяйте и объявление на `encoding="utf-8"`.

Подробнее: [Модели и текстуры](../models_textures/), [Предметы, оружие, NPC и торговцы](../items_npc/).

## Как перенести патчи DLTX?

Имя и операторы те же: `configs\mod_system_<что угодно>.ltx`, `![sec]`, `!![sec]`, `!key`, `>key`, `<key`. Такой файл обычно работает без правок, если секции, которые он трогает, у нас есть.

```ini
; gamedata\configs\mod_system_my_port.ltx - патч дерева system.ltx.
; Рядом с system.ltx он правит любую секцию дерева,
; в какой бы подпапке она ни лежала.
; Секция должна быть в нашей базе: имена у нас свои
; (вместо wpn_ak74 из Anomaly - например, wpn_ak74m_n).
![wpn_ak74m_n]
cost = 30000
; дописать патрон в список (ammo_my_port_545 - секция аддона)
>ammo_class = ammo_my_port_545
```

Отличия:

- Заголовка `@[sec]` нет: пишите `![sec]` для существующей секции и `[sec]` для новой.
- Патчи разных аддонов идут по порядку аддонов, а не по алфавиту имён: приставки `zzz_` ничего не решают. Встать после другого аддона — `load_after` в `addon.ltx`.
- Правка секции, которой у нас нет, пропускается: `~ [addon:<id>] <патч>: ![<sec>] - <корень> has no such section, skipped`. Имена секций базы сверяйте с нашими конфигами.

Подробнее: [Синтаксис DLTX](../../patches/#синтаксис), [Что умеет DLTX?](../configs_strings/#что-умеет-dltx).

## Как перенести DXML?

В Anomaly DXML правит XML из Lua в колбэке `on_xml_read`. У нас этого события нет, правка XML делается файлом-патчем XMLOverride `mod_<имя файла>_<id>.xml` рядом с целью.

```xml
<?xml version="1.0" encoding="utf-8"?>
<!-- gamedata\configs\ui\mod_ui_mm_main_my_port.xml -->
<!-- патч ui_mm_main.xml: тот же корень и путь тегов -->
<w>
	<!-- override="replace": узел заменяется целиком, со всеми детьми;
	     add - дописать узел, remove - удалить -->
	<static_version x="14" y="20" override="replace">
		<text align="l" font="letterica18" r="200" g="200" b="120"
			complex_mode="0"/>
	</static_version>
</w>
```

- У окна с вариантом 16:9 нужен второй патч: `mod_ui_mm_main_16_my_port.xml`.
- Внутри узла с `add` или `replace` вложенные `override` не работают; один атрибут меняет `override="modify"` (остальные атрибуты и дети узла остаются).
- Узел ищется по тегу и `id` (или `name`); узел без `override` — только путь к цели.

Подробнее: [Как поменять положение, текстуру или шрифт элемента окна, не копируя XML?](../ui/#как-поменять-положение-текстуру-или-шрифт-элемента-окна-не-копируя-xml), [XMLOverride: патчи XML](../../patches/#xmloverride-патчи-xml).

## Как перенести настройки MCM?

Модуля `ui_mcm` у нас нет, и `on_mcm_load()` никто не вызывает. Вкладку и строки регистрируйте через `addons.options` в `on_load` точки входа, читайте через `addons.options.get`.

| MCM | У нас |
|---|---|
| `on_mcm_load()` с таблицей вкладки | `addons.options.register_tab` + `addons.options.register` |
| тип `check` / `list` / `track` / `input` | `typ` с тем же именем |
| `ui_mcm.get("my_port/radius")` | `addons.options.get("my_port:my_port_radius")` |
| событие `on_option_change` | колбэк строки (`on_change`, `on_check`) или событие `opt_menu_on_accepted` |
| клавиша в MCM | `addons.register_keybind` |

```lua
-- gamedata\scripts\my_port_main.script ([lua] entry = my_port_main)
function on_load(ctx)
  -- подпись кнопки вкладки - строка st_my_port_tab
  addons.options.register_tab{ id = "my_port", caption = "st_my_port_tab" }
  -- подпись строки - строка ui_mm_my_port_radius
  addons.options.register("my_port", {
    id = "my_port_radius", typ = "track", default = 50, min = 10, max = 200
  })
end

-- было в MCM: ui_mcm.get("my_port/radius")
function get_radius()
  return addons.options.get("my_port:my_port_radius")
end
```

```xml
<!-- gamedata\configs\text\rus\st_my_port.xml (фрагмент) -->
<string id="st_my_port_tab">
	<text>Мой аддон</text>
</string>
<string id="ui_mm_my_port_radius">
	<text>Радиус</text>
</string>
```

- Значения хранятся в `axr_options.ltx`, секция `[<id аддона>]`. Старые значения MCM не переносятся.

Подробнее: [Как добавить свою вкладку настроек с опциями?](../ui/#как-добавить-свою-вкладку-настроек-с-опциями), [Опции окна настроек](../../lua_api/#опции-окна-настроек).

## Работают ли RegisterScriptCallback и SendScriptCallback?

Да: `RegisterScriptCallback`, `UnregisterScriptCallback` и `SendScriptCallback` объявлены в `_g.script` и работают через шину событий движка. Есть и привычные `save_state` / `load_state`, `actor_on_first_update`, `npc_on_death_callback`, `on_key_press` и другие. `on_game_start()` модуля в корне `scripts\` вызывается при старте партии, как в Anomaly.

Части событий Anomaly у нас никто не отправляет, например: `on_before_key_press`, `on_xml_read`, `on_option_change`, `ActorMenu_on_mode_changed`, `actor_on_interaction`, `server_entity_on_unregister`. (`on_console_execute(name, args)` и `on_localization_change(language)` шлёт движок с 2026-11-14 — после выполненной консольной команды и после смены языка; `GUI_on_show(name, class)` и `GUI_on_hide(name, class)` — когда окно показано и скрыто, см. "[Окна: GUI_on_show и GUI_on_hide](../../lua_api/#окна-gui_on_show-и-gui_on_hide)"; см. "[Консольные команды аддона](../../lua_api/#консольные-команды-аддона)"; `actor_on_sleep(hours, forced)` — как в Anomaly, плюс второй аргумент «принудительный сон» — и `actor_on_save` / `actor_on_load` без аргументов отправляются с 2026-11-14.) Подписка на такое событие ошибкой не считается, но обработчик не вызовется ни разу, а в логе будет одна строка:

```
~ [events] Lua: subscription of undeclared event 'GUI_on_show' (declare it: axr_main intercepts, event_bus.declare, event_declare)
```

- Что есть — "[Список событий](../../../plugins/api/events_list/)". Нужного события нет — хук на функцию, которая это действие выполняет.
- Своё событие объявляйте `event_bus.declare` и отправляйте `SendScriptCallback`.

**Вместо `actor_on_interaction`.** В Anomaly это одно событие с размытым смыслом «игрок с чем-то взаимодействует» — диалог, торговля, апгрейд, ящик. У нас его нет и вводить его не планируется: для каждого случая есть точное событие со своими аргументами. При переносе аддона подпишитесь на то, что ему на самом деле нужно:

| Что нужно аддону | Событие | Аргументы |
|---|---|---|
| игрок заговорил с НПС (нажал «использовать» на живом НПС) | `npc_on_use` | НПС, кто использует |
| открылось / закрылось окно разговора | `GUI_on_show` / `GUI_on_hide` с классом `CUITalkWnd` | имя окна, класс окна |
| разговор закончился | `actor_on_leave_dialog` | id собеседника или `nil` |
| игрок спросил у НПС работу («Есть работа?») | `actor_on_job_request` | НПС |
| открылось / закрылось окно торговли | `TrdWndOpened` / `TrdWndClosed` | партнёр или `nil` |
| сделка совершена (все предметы и деньги одной кнопкой) | `actor_on_trade_deal` | партнёр, получено, отдано, id проданных, id купленных, цены |
| каждый проданный или купленный предмет | `actor_on_trade` | предмет, продажа (`true`) или покупка, деньги |
| сменился режим меню актора: инвентарь, торговля, апгрейд, обыск трупа или ящика | `actor_menu_mode_changed` | новый и прежний режим: `0` — закрыто, `1` — инвентарь, `2` — торговля, `3` — апгрейд, `4` — обыск |
| на предмет поставлен апгрейд (у техника или из кода) | `item_on_upgrade` | предмет, секция апгрейда |
| игрок взял предмет из ящика или трупа | `actor_on_item_take_from_box` | ящик, предмет |
| игрок использовал физобъект, мёртвого монстра, транспорт | `physic_object_on_use_callback`, `monster_on_actor_use_callback`, `actor_on_use_vehicle` | объект (и кто использовал) |
| любое окно игры показано или скрыто | `GUI_on_show` / `GUI_on_hide` | имя окна, класс (`CUIActorMenu`, `CUIPdaWnd`, `CUITalkWnd`…) |

Аргументы и точный момент каждого события — "[Список событий](../../../plugins/api/events_list/)". Если аддон Anomaly ждёт именно `actor_on_interaction(type, obj, name)`, проще всего завести маленький модуль-переходник: подписаться на нужные события из таблицы и из их обработчиков вызывать прежний обработчик аддона с теми аргументами, которые он ожидает.

Подробнее: [Как отреагировать на событие игры?](../lua_events/#как-отреагировать-на-событие-игры), [Как объявить и отправить своё событие?](../lua_events/#как-объявить-и-отправить-своё-событие).

## Каких глобальных функций и модулей Anomaly нет?

Скрипты базы у нас выросли из Call of Chernobyl, а не из Anomaly. Частые пропажи и замены:

| В Anomaly | У нас |
|---|---|
| `exec_console_cmd(cmd)` | `get_console():execute(cmd)` |
| `get_console_cmd(...)` | `get_console():get_string(name)`, `get_float(name)` |
| `SYS_GetParam(0, sec, key)`, `ini_sys` | `system_ini():r_string_ex(sec, key)`, `r_float_ex` |
| `alife_create_item(sec, obj)` | `alife():create(sec, pos, lvid, gvid, parent_id)` |
| `ui_mcm` | `addons.options` (см. выше) |
| `utils_xml`, `dxml_core` | XMLOverride; разбор XML — своим кодом |
| `utils_data`, `utils_item`, `utils_obj`, `utils_ui`, `game_statistics` | нет: нужные функции перенесите в свой модуль |

Есть как в Anomaly: `printf`, `CreateTimeEvent` / `RemoveTimeEvent`, `IsWeapon`, `is_empty`, `empty_table`, `alife_object`.

- Отсутствующий модуль или функция видны в логе как ошибка Lua `attempt to index global '<имя>' (a nil value)` или `attempt to call ... (a nil value)`.
- Глобальные функции базы объявлены в `gamedata\scripts\_g.script`; помощники — в `utils.script`.

Подробнее: [Lua-часть аддона](../../lua/).

## Как переписать подмену чужой функции (monkey patch)?

Хуком. Перезапись `module.func = function(...)` затирает такую же правку другого аддона и не снимается `addon_reload` (новая копия модуля обернёт старую обёртку). Хуки нескольких аддонов на одну функцию работают вместе и снимаются при перезагрузке аддона.

```lua
-- Было (Anomaly), код верхнего уровня скрипта:
--   local orig = xr_effects.give_actor
--   function xr_effects.give_actor(actor, npc, p)
--     orig(actor, npc, p)
--     ... своё ...
--   end

-- Стало: хук в on_load точки входа
function on_load(ctx)
  addons.hook("xr_effects.give_actor", function(next, actor, npc, p)
    local res = next(actor, npc, p)   -- исходная функция
    utils.debug("[addon:my_port] give_actor done")
    return res
  end)
end
```

- Код до вызова — `addons.hook_before`, после — `addons.hook_after`; полная замена — `{ replace = true }`.
- Если кто-то перезапишет функцию в обход хуков, следующий `addons.hook` на неё напишет `'<цель>' was overwritten after the hook chain was installed` и обернёт новую функцию.

Подробнее: [Как изменить функцию базы, не копируя её скрипт?](../lua_gameplay/#как-изменить-функцию-базы-не-копируя-её-скрипт), [Хуки](../../lua_api/#хуки).

## Как не столкнуться именами?

Имя файла скрипта — имя глобального модуля. Скрипт с именем скрипта базы заменяет его целиком, с именем скрипта другого аддона — конфликтует с ним. То же для секций ltx, id строк и событий: имена общие для всех аддонов.

```
my_port\gamedata\scripts\
  my_port_main.script    точка входа
  my_port_hud.script     было hud_indicators.script
```

- Начинайте новые имена с `<id аддона>_`; переименовав модуль, поправьте вызовы `старое_имя.func` во всех файлах аддона, включая ltx (`script_binding`, кондлисты).
- В логе `~ [addon:<id>] replaces N base files (console: addon_files <id>)` — список того, что аддон заменил в базе.
- `gw_addon_tool check` предупреждает о новых скриптах, секциях и строках без префикса.

Подробнее: [Как не создавать конфликтов самому?](../conflicts/#как-не-создавать-конфликтов-самому).

## Каких функций движка нет и как это проверить?

Движок GlobalWar — форк OpenXRay, а не движок Anomaly: экспортов Anomaly (и её modded exes) у нас может не быть. Список экспортов движка в Lua пишет консольная команда `dump_lua` (или ключ запуска `-dump_bindings`) в файл `appdata\ScriptBindings_<N>.txt` — ищите имя там.

```lua
-- Функция движка, которой у нас может не быть (имя - для примера):
-- проверяем перед вызовом, иначе ошибка "attempt to call ... nil"
local function try_engine_func(a)
  if level.anomaly_only_func then
    level.anomaly_only_func(a)
  end
end
```

- Нет нужного экспорта — ищите обход на Lua (событие, хук) или сделайте нативный плагин.

Подробнее: [Когда нужен плагин, а когда хватит Lua?](../plugins/#когда-нужен-плагин-а-когда-хватит-lua).

## Чек-лист переноса

1. Папка `my_port\` с `addon.ltx` (`id`, `version`, `type`; `api_min` и `[lua] entry` — если есть скрипты) и `gamedata\`.
2. Модели, текстуры, звуки — как есть.
3. Копии конфигов Anomaly → `configs\mod_system_my_port.ltx`: новые секции и `![sec]` для правок.
4. Копии UI XML → патчи XMLOverride (и `_16`).
5. Строки — свои таблицы в `text\rus\`, `text\eng\`, UTF-8.
6. MCM → `addons.options`; DXML → XMLOverride.
7. Подмены функций → `addons.hook*` в `on_load`.
8. Скрипты, секции, строки, события — с префиксом `my_port_`.
9. Копии скриптов базы Anomaly — убрать.
10. Запуск с `-addon_dir`: в `addon_list` аддон `active`, в логе нет `attempt to ... (a nil value)` и `has no such section`.
11. `python gw_addon_tool.pyz check <папка аддона>` → код 0.

Подробнее: [Как разрабатывать аддон, не трогая список лаунчера?](../publish_install/#как-разрабатывать-аддон-не-трогая-список-лаунчера), [Как проверить аддон перед публикацией?](../publish_install/#как-проверить-аддон-перед-публикацией).
