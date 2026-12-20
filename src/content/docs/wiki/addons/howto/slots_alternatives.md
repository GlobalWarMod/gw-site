---
title: "Как сделать: варианты главного меню, погоды, ПДА (слоты)"
description: "Короткие ответы для автора, который хочет дать игроку выбор: своё главное меню, погоду, ПДА вместо базовых, не конфликтуя с другими такими аддонами."
sidebar:
  label: "Слоты: варианты подсистем"
  order: 89
importedUpdated: 2026-11-23
---

Короткие ответы для автора, который хочет дать игроку **выбор**: своё главное меню, погоду, ПДА вместо базовых, не конфликтуя с другими такими аддонами.

## Что такое слот и чем провайдер лучше простой замены файлов?

Слот — подсистема, у которой работает ровно один вариант (главное меню, ПДА, погода). Варианты — **провайдеры**; база — провайдер `core`. Провайдер приносит **набор** — отдельную папку `gamedata\`, которая накладывается, только пока игрок выбрал этого провайдера. Поэтому три аддона с тремя главными меню не конфликтуют: работает одно, выбранное.

| | Общий `gamedata\` аддона | Набор провайдера `slots\<слот>\gamedata\` |
|---|---|---|
| когда накладывается | всегда, пока аддон работает | только пока провайдер выбран |
| конфликт с другим провайдером того же слота | — | нет: выбран один |

- Наборы **разных** слотов от разных аддонов с одним файлом конфликтуют как обычные замены.
- Список слотов в игре — консоль `slot_list`.

Подробнее: [Слоты](../../slots/#что-такое-слот)

## Как сделать своё главное меню?

Секция `[slot.ui.main_menu]` в `addon.ltx` и набор в `slots\ui.main_menu\gamedata\`. Название и описание провайдера кладите в **общий** `gamedata\`: окно выбора показывает их, пока набор ещё не смонтирован.

```
my_menu\
  addon.ltx
  gamedata\configs\text\rus\st_my_menu.xml    название и описание провайдера
                                              (и в text\eng\)
  slots\ui.main_menu\gamedata\                набор: лишь пока провайдер выбран
    configs\ui\mod_ui_mm_main_my_menu.xml     патч XMLOverride главного меню 4:3
    configs\ui\mod_ui_mm_main_16_my_menu.xml  то же для 16:9 (ui_mm_main_16.xml)
    configs\text\rus\st_my_menu_set.xml       строки, нужные только меню
                                              (и в text\eng\)
```

```ini
; addon.ltx
[addon]
id      = my_menu
version = 1.0.0
type    = ui

[slot.ui.main_menu]
; id строки названия в окне выбора (по умолчанию - id аддона)
name        = st_my_menu_name
description = st_my_menu_desc     ; id строки описания (необязательно)
; текстура превью без .dds, 4:3, в общем gamedata\ (необязательно)
preview     = ui\my_menu_preview
; папка набора: это значение по умолчанию, писать не нужно
; files = slots\ui.main_menu\
```

```xml
<!-- slots\ui.main_menu\gamedata\configs\ui\mod_ui_mm_main_my_menu.xml:
     пока выбран my_menu, у кнопки «Настройки» другая подпись.
     override="replace" - заменить узел (найден по name) целиком -->
<w>
	<menu_main>
		<btn name="btn_options" caption="st_my_menu_options"
			override="replace"/>
	</menu_main>
</w>
```

```xml
<?xml version="1.0" encoding="utf-8"?>
<!-- gamedata\configs\text\rus\st_my_menu.xml - в ОБЩЕМ контенте:
     нужны и до выбора провайдера.
     st_my_menu_options - в st_my_menu_set.xml набора:
     она нужна, только пока меню выбрано -->
<string_table>
	<string id="st_my_menu_name">
		<text>Меню «Ночь»</text>
	</string>
	<string id="st_my_menu_desc">
		<text>Тёмное главное меню с другим фоном</text>
	</string>
</string_table>
```

- Всё, что меняет подсистему, — в набор; в общий `gamedata\` только то, что нужно до выбора (строки, превью).
- Целый файл базы в наборе тоже работает, но патч XMLOverride / DLTX меняет только нужные узлы и легче переживает обновления игры.

Подробнее: [Провайдер слота](../../slots/#провайдер-слота), образец `GlobalWar\addons\tests\test_slot`

## Как сделать свою погоду?

Так же, только слот `world.weather`, а в наборе — циклы погоды `configs\environment\weathers\*.ltx`, погодные эффекты, привязка погоды к уровням. Новые циклы работают сразу после смены провайдера, перезапуск не нужен.

```
my_weather\
  addon.ltx                                         секция [slot.world.weather]
  gamedata\configs\text\rus\st_my_weather.xml       название провайдера
                                                    (и в text\eng\)
  slots\world.weather\gamedata\
    configs\environment\weathers\af3_day_foggy.ltx  свой вариант цикла базы:
                                                    тот же путь и имя
```

```ini
; addon.ltx
[slot.world.weather]
name = st_my_weather_name
```

- Слот `world.weather` — `save_bound`: провайдер запоминается в сейве. Сейв с вашей погодой без вашего аддона не загрузится (окно с причиной), сейв с другой установленной погодой переключит её перед загрузкой.

Подробнее: [Каталог слотов](../../slots/#каталог-слотов), [Слоты и сейвы](../../slots/#слоты-и-сейвы), образец `GlobalWar\addons\tests\test_weather`

## Какой слот взять для ПДА, HUD, инвентаря?

Возьмите слот из каталога базы и положите в его набор изменённые XML, скрипты и текстуры этой подсистемы. Что входит в набор, движок не проверяет — он накладывает папку целиком.

| Слот | Что менять в наборе |
|---|---|
| `ui.pda`, `ui.pda_map`, `ui.pda_tasks`, `ui.pda_war` | ПДА, его карта, задания и журнал, война группировок (живые) |
| `ui.hud`, `ui.minimap`, `ui.crosshair`, `ui.scopes`, `ui.messages` | HUD, мини-карта HUD (`zone_map.xml`), прицел, оптика, сообщения (живые) |
| `ui.inventory`, `ui.talk`, `ui.upgrade`, `ui.statistic`, `ui.icons` | инвентарь и торговля, диалоги, апгрейды, статистика, атласы иконок (живые) |
| `ui.background` | [Общая подложка меню](../../slots/#общая-подложка-меню) |
| `ui.theme` | [Тема интерфейса gw_ui](../../slots/#тема-интерфейса-gw_ui) |
| `ui.loading_screen` | [Экран загрузки из слоёв](../../slots/#экран-загрузки-из-слоёв) |
| `ui.menu_music`, `audio.music` | музыка меню и игры |
| `ui.cursor` | курсор (живой) |
| `ui.fonts`, `ui.intro` | шрифты, интро — выбор действует **после перезапуска** игры |

```ini
[slot.ui.pda]
name = st_my_pda_name             ; набор по умолчанию - slots\ui.pda\gamedata\
```

- Аддон может быть провайдером нескольких слотов сразу: по секции `[slot.<слот>]` на каждый.
- Неизвестный слот — `~ [addon:<id>] [slot.<слот>]: no such slot (console slot_list), ignored`.

Подробнее: [Каталог слотов](../../slots/#каталог-слотов)

## Как выполнить свой Lua-код, только когда провайдер выбран?

Ключ `entry` в `[slot.<слот>]`: движок вызывает `<модуль>.on_slot_active(slot, provider)` в каждом Lua-состоянии, где провайдер активен (после смены в меню и при старте партии). Модуль может лежать в наборе. `[lua] entry` аддона-провайдера (и его плагин) тоже работают, только пока активен хотя бы один его провайдер.

```ini
[slot.ui.main_menu]
name  = st_my_menu_name
; slots\ui.main_menu\gamedata\scripts\my_menu_slot.script
entry = my_menu_slot
```

```lua
-- slots\ui.main_menu\gamedata\scripts\my_menu_slot.script
-- slot - id слота ("ui.main_menu"), provider - id провайдера (id аддона)
function on_slot_active(slot, provider)
  -- Регистрации отсюда принадлежат провайдеру, как из on_load
  -- (opts.owner не нужен)
  utils.debug("[addon:my_menu] %s: provider %s is active", slot, provider)
  -- При запуске сразу в уровень (-start, -load) меню ещё не построено:
  -- окна меню проверяйте на наличие
end
```

- Модуль должен быть своим: файл с именем скрипта базы или другого аддона не используется. Имя — в нижнем регистре, с префиксом `<id>_`.
- Если `on_load` аддона упал, `on_slot_active` не вызывается.

Подробнее: [Точка входа провайдера](../../slots/#точка-входа-провайдера)

## Как объявить свой слот, чтобы другие аддоны давали для него варианты?

Секция `[slots_declare]` в `addon.ltx`. id слота начинается с `<id аддона>.`; провайдеры объявляют его в своих манифестах как обычный слот.

```ini
; addon.ltx библиотеки интерфейса my_ui_lib
[slots_declare]
; <id аддона>.<имя> = <id строки названия>[, save_bound][, restart][, live]
; тема: меняется в меню на лету (с перезапуском Lua)
my_ui_lib.theme = st_my_ui_lib_theme_slot
; провайдер запоминается в сейве
my_ui_lib.state = st_my_ui_lib_state_slot, save_bound
; живой слот: меняется сразу, и в меню, и в игре, без перезапуска Lua
; (только для провайдеров с набором из одних файлов интерфейса)
my_ui_lib.skin = st_my_ui_lib_skin_slot, live
```

```ini
; addon.ltx аддона-темы my_theme
[addon]
id      = my_theme
version = 1.0.0
type    = ui
depends = my_ui_lib               ; без библиотеки слота нет

[slot.my_ui_lib.theme]
name = st_my_theme_name
```

- `save_bound` с `restart` или `live` вместе не поддерживается (оба отбрасываются); `restart` с `live` — тоже (отбрасывается `live`).
- Аддон, объявивший слот, выключен — слота нет. Сейв, где у такого слота был не `core`, не загрузится.

Подробнее: [Свои слоты аддона](../../slots/#свои-слоты-аддона), образец `GlobalWar\addons\tests\test_lua_errors_slot`

## Как показать свою панель в окне «Оформление»?

Панель показывается в окне подробностей: его открывает кнопка «Подробнее» у строки слота в настройках (раздел «Оформление»). Ключ `panel = <модуль>` в `[slot.<слот>]`. Модуль кладите в **общий** `gamedata\scripts\` (окно спрашивает его и у невыбранного провайдера). Функция `appearance_panel` возвращает таблицу: `build` создаёт контролы в области 406 × 116 на месте превью и описания, `show` обновляет их при каждом показе.

```ini
[slot.ui.main_menu]
name  = st_my_menu_name
; gamedata\scripts\my_menu_panel.script (общий контент)
panel = my_menu_panel
```

```lua
-- gamedata\scripts\my_menu_panel.script. Модуль грузится при первом
-- открытии окна - и в меню, и в игре: на верхнем уровне только
-- объявления, без подписок и тяжёлой работы.
function appearance_panel(slot, provider)
  return {
    -- один раз на окно: контролы - в ctx.parent
    build = function(ctx)
      -- свой XML аддона (и my_menu_panel_16.xml для 16:9)
      ctx.xml:ParseFile("my_menu_panel.xml")
      ctx.xml:InitStatic("caption", ctx.parent)
    end,
    -- при каждом показе провайдера; slot, provider - таблицы
    show = function(ctx, slot, provider) end
    -- hide, apply («Применить» после ctx.mark_edited()),
    -- discard («Назад» с правками) - необязательно
  }
end
```

```xml
<!-- gamedata\configs\ui\my_menu_panel.xml (и копия my_menu_panel_16.xml):
     координаты - внутри области 406x116.
     Текст - id строки st_my_menu_panel_caption из строк аддона,
     не сам текст -->
<w>
	<caption x="0" y="0" width="406" height="22">
		<text font="letterica18" vert_align="c">st_my_menu_panel_caption</text>
	</caption>
</w>
```

- Ошибка в `build` или `show` скрывает панель в этом окне: провайдер показывается по полям, окно работает.
- Лаунчер панели не показывает — это Lua игры.

Подробнее: [Панель провайдера](../../slots/#панель-провайдера), [Панели окна «Оформление»](../../lua_api/#панели-окна-оформление), образец `GlobalWar\addons\tests\test_appearance_panel`

## Можно ли дать одну панель всем провайдерам своего слота?

Да, если слот объявили вы: из `on_load` вызовите `addons.register_appearance_panel` с `provider = "*"`. Для чужого провайдера и для `"*"` регистрировать панель могут только база и аддон, объявивший слот; остальным — отказ с предупреждением. Своя панель провайдера (`panel` или его `on_load`) важнее и заменяет вашу для этой пары.

```lua
-- my_ui_lib_main.script: on_load библиотеки работает всегда
-- (сама она не провайдер)
function on_load(ctx)
  addons.register_appearance_panel{
    slot     = "my_ui_lib.theme",   -- id слота
    provider = "*",                 -- любой провайдер этого слота
    build    = function(ctx) end,   -- обязательно: контролы в ctx.parent
    show     = function(ctx, slot, provider) end
  }
end
```

Подробнее: [Панели окна «Оформление»](../../lua_api/#панели-окна-оформление)

## Можно ли сменить провайдера во время игры?

Да, но не всегда сразу. Игрок выбирает вариант в настройках (раздел «Оформление» вкладок «Интерфейс», «Звук», «Погода»), в игре и в меню; `addons.slot_select(slot, provider, action)` и консоль `slot_select` работают так же. Что будет дальше, зависит от слота:

| Слот | Во время игры |
|---|---|
| живой (`apply = live`: ПДА, HUD, мини-карта, инвентарь, курсор и др.), у обоих вариантов набор только из файлов интерфейса | сразу, на следующем кадре, без перезапуска Lua |
| любой другой, или набор провайдера не только из интерфейса | после выхода в главное меню (выбор запомнен, в `addons.slots()[слот].deferred`) |
| `apply = restart` (`ui.fonts`, `ui.intro`) | только запись выбора, действует со следующего запуска |
| `save_bound` (например `world.weather`) | нельзя: `slot_select` вернёт `false`, строка в настройках недоступна |

```
slot_list                         - слоты: * - активный провайдер,
                                    > - выбранный на следующий запуск
slot_select ui.main_menu my_menu  - выбрать (меню и Lua перезапустятся
                                    на следующем кадре)
slot_select ui.main_menu core     - вернуть базу
```

- Выбор хранится в `appdata\addons.ltx [slots]`; ключ запуска `-slot ui.main_menu=my_menu` выбирает только на этот запуск.
- Окно подробностей («Подробнее» у строки слота) в игре провайдеров не меняет: «Применить» там применяет лишь настройки панелей аддонов. Панель узнаёт это через `ctx.can_change()`.

## Как сделать, чтобы мой вариант интерфейса менялся без перезапуска?

Нужен живой слот и «живой» набор. Слоты интерфейса базы (`ui.pda`, `ui.hud`, `ui.minimap`, `ui.inventory`, `ui.cursor` и др.) уже живые. От вашего провайдера нужно три вещи: все файлы набора лежат под `configs\ui\`, `textures\ui\` или `textures\map\`; в `[slot.<слот>]` нет `entry`; у аддона нет плагина.

```
my_hud\
  addon.ltx                           секция [slot.ui.hud]
  gamedata\configs\text\rus\st_my_hud.xml   название (в общем gamedata\)
  slots\ui.hud\gamedata\              набор: только интерфейс
    configs\ui\maingame.xml           разметка HUD
    textures\ui\ui_my_hud.dds         текстуры
```

```ini
; addon.ltx
[slot.ui.hud]
; id строки названия варианта в настройках
name    = st_my_hud_name
; превью (без .dds), в общем gamedata\ аддона; нет файла - шум
preview = ui\my_hud_preview
```

- Свой слот делают живым флагом `live`: `my_ui_lib.theme = st_my_ui_lib_theme_slot, live`. `save_bound` с `live` несовместим.
- Если окна вашего аддона лежат поверх HUD и после смены остались со старыми картинками — подпишитесь на событие `ui_on_slot_live_applied(slot, provider, ok)` и пересоздайте окно. Пример — в "[Слоты](../../slots/#живая-смена-слота-и-выбор-во-время-игры)".
- Набор не подошёл (скрипт, строки, плагин)? Провайдер всё равно работает, но меняется как обычный слот: в меню с перезапуском Lua, в игре — после выхода в меню. В логе — предупреждение `the set is not UI only`.

Подробнее: [Живая смена слота и выбор во время игры](../../slots/#живая-смена-слота-и-выбор-во-время-игры), [Выбор провайдера](../../slots/#выбор-провайдера)

## Почему провайдер не появился в выборе?

Смотрите лог: на каждую причину есть строка с тегом `[addon:<id>]` или `[slots]`.

| Причина | Строка в логе |
|---|---|
| опечатка в id слота | `~ [addon:<id>] [slot.<слот>]: no such slot (console slot_list), ignored` |
| `files` с диском, `..` или ведущим `\` | `! [addon:<id>] [slot.<слот>] files = ...: a folder inside the addon is expected, the provider is ignored` |
| аддон не `active` (ошибка манифеста, зависимость) | `~ [slots] addon '<id>' does not work (addon_list), its slot providers are left out` |
| не загрузился обязательный плагин провайдера | `! [slots] <слот>: the required plugin of '<id>' did not load in this run, core is active` |
| провайдер живого слота не меняется сразу (меняется только в меню) | `~ [addon:<id>] [slot.<слот>]: the set is not UI only (<причина>), it switches in the main menu only, not during a game` |

- Провайдер есть, но без названия — строки лежат в наборе, а не в общем `gamedata\`.

Подробнее: [Сообщения в логе](../../slots/#сообщения-в-логе)
