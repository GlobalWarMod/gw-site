---
title: "Аддоны: слоты"
description: "Слот — подсистема, у которой одновременно работает ровно один вариант: главное меню, ПДА, погода, мир игры. Варианты называются провайдерами. База — провайдер core каждого…"
sidebar:
  label: "Слоты"
  order: 14
importedUpdated: 2026-11-23
---

## Что такое слот

Слот — подсистема, у которой одновременно работает ровно один вариант: главное меню, ПДА, погода, мир игры. Варианты называются **провайдерами**. База — провайдер `core` каждого слота: её файлы лежат в обычной gamedata, выбор `core` значит «ничего не накладывать».

Аддон-провайдер приносит **набор** — отдельную папку `gamedata\`, которая накладывается поверх игры, только пока этот провайдер выбран. Невыбранный провайдер не виден ни файловой системе, ни Lua, поэтому несколько аддонов могут предлагать своё главное меню и не конфликтовать: игрок выбирает одно.

Разница с обычной заменой файлов:

| | Общий контент `gamedata\` | Набор провайдера |
|---|---|---|
| Когда накладывается | всегда, пока аддон работает | только пока провайдер выбран |
| Где в стеке | в порядке аддонов | над общим контентом любого аддона |
| Конфликт с другим аддоном | да, побеждает нижний в порядке | с другим провайдером того же слота — нет: выбран один. С общим контентом — набор выше. Наборы **разных** слотов от разных аддонов с одним файлом конфликтуют как обычные замены (см. "[Замена файлов и конфликты](../files/)") |

## Каталог слотов

Слоты базы объявлены в `gamedata\configs\misc\slots\slots.ltx`. Движок читает файл один раз при запуске, до монтирования аддонов: замена `slots.ltx` и патчи `mod_slots_*.ltx` из аддона не поддерживаются, в лог — предупреждение `~ [addon:<id>] ...configs\misc\slots\<файл>: the catalog of the slots is read before the content of the addons is mounted ...`. Свои слоты аддон объявляет в манифесте (см. ниже).

```ini
; configs\misc\slots\slots.ltx
; id слота: a-z 0-9 _ и "." между частями
[ui.cursor]
; id строки названия; по умолчанию st_slot_<слот> с "_" вместо "."
name       = st_slot_ui_cursor
; menu (по умолчанию) - переключается в главном меню на лету,
;   во время игры выбор ждёт выхода в главное меню;
; live - переключается сразу, и в меню, и во время игры, без перезапуска Lua
;   (только набор из файлов интерфейса, см. "Живая смена слота");
; restart - выбор действует со следующего запуска игры
apply      = live
; true - провайдер запоминается в сейве, сейв грузится с ним же;
; во время игры слот не переключается
save_bound = false
; текстура превью базового варианта (core) в настройках, без .dds;
; нет файла - шум. Превью варианта-аддона - ключ preview в [slot.<слот>]
preview    = ui\slots_preview\ui_cursor
```

`save_bound` вместе с `apply = restart` или `apply = live` не поддерживается: слот считается `menu`.

### Варианты слота от базы

Кроме `core` база может дать слоту свои варианты — например, у `ui.hud` их два: `relic` и `aurelius` (HUD, который рисуют скрипты базы поверх стандартного). Это не аддоны: секция `[<слот>.provider.<id>]` в том же `slots.ltx`, файлового набора у такого варианта нет.

```ini
; configs\misc\slots\slots.ltx
[ui.hud.provider.relic]
; id строки названия; по умолчанию st_slot_provider_<id>
name        = st_slot_ui_hud_relic
; id строки описания для окна «Подробнее» (необязательно)
description = st_slot_ui_hud_relic_desc
; текстура превью без .dds, 4:3 - файл в gamedata\textures\ базы (необязательно)
preview     = ui\slots_preview\ui_hud_relic
```

- В списке настроек такой вариант стоит рядом с `core` и провайдерами аддонов, выбирается и запоминается так же (`appdata\addons.ltx [slots]`, `-slot ui.hud=relic`, `addons.slot_select`), в окне подробностей помечен как «Встроено в игру».
- Других ключей, кроме `name`, `description` и `preview`, у него нет (движок пишет в лог `~ [slots] ...: '<ключ>' is not read for a provider of the base ...`): своих файлов он не приносит и точки входа `entry` не имеет. Выбор читают скрипты базы — `addons.slot_active("<слот>")`, а о смене узнают из `ui_on_slot_live_applied`.
- Ид варианта, совпадающий с `core`, не принимается; `[world.provider.*]` игнорируется — провайдеры мира это паки локаций. Аддон с тем же идом провайдера в этот слот не попадает (`~ [addon:<id>] [slot.<слот>]: the slot has a provider of the base with this id already, ignored`).

Слоты базы. Какие файлы входят в набор, движок не проверяет — он накладывает папку набора целиком; столбец «Назначение» описывает соглашение, что положить в набор провайдера.

| Слот | Назначение | `apply` | `save_bound` |
|---|---|---|---|
| `world` | мир игры — пак локаций (см. "[Паки локаций](../location_packs/)") | menu | да |
| `world.weather` | погода: циклы `environment\weathers\*.ltx`, погодные эффекты, привязка погоды к уровням | menu | да |
| `world.sky` | небо и освещение | menu | |
| `audio.ambient` | эмбиент уровней | menu | |
| `audio.music` | музыка в игре | menu | |
| `ui.main_menu` | разметка главного меню, скрипты, кнопки и флаги языка | menu | |
| `ui.menu_music` | музыка главного меню | menu | |
| `ui.new_game` | окно новой игры: категории и режимы (`gw_new_game.script`, `gw_new_game.xml`, `gw_meatgrinder.xml`, `gw_survival_menu.xml`), окно своей войны с выбором фракции и сектора (`ui_mm_faction_select.script`, `ui_mm_faction_select*.xml`) | menu | |
| `ui.options` | окно настроек | menu | |
| `ui.loading_screen` | [экран загрузки](#экран-загрузки-из-слоёв) | menu | |
| `ui.background` | [общая подложка меню, паузы и стандартных разделов](#общая-подложка-меню) | live | |
| `ui.theme` | [тема интерфейса gw_ui](#тема-интерфейса-gw_ui) | menu | |
| `ui.pda`, `ui.pda_map`, `ui.pda_tasks`, `ui.pda_war` | ПДА, его карта, задания и журнал, война группировок | live | |
| `ui.inventory`, `ui.talk`, `ui.upgrade` | инвентарь и торговля, диалоги, апгрейды | live | |
| `ui.hud` | HUD без мини-карты (`maingame.xml`, `motion_icon.xml` и т. п.) | live | |
| `ui.minimap` | мини-карта HUD (`zone_map.xml`, `zone_map_16.xml` и её текстуры); отделена от `ui.hud` | live | |
| `ui.crosshair`, `ui.scopes`, `ui.messages` | прицел, оптика, сообщения и новости | live | |
| `ui.detector`, `ui.hints` | детектор, подсказки | menu | |
| `ui.statistic`, `ui.icons` | статистика, атласы иконок | live | |
| `ui.keybinding`, `ui.faction_editor` | окно клавиш, редактор фракций | menu | |
| `ui.cursor` | курсор | live | |
| `ui.fonts`, `ui.intro` | шрифты, интро | restart | |

Погода (`world.weather` и общий контент аддонов): при каждой смене контента в главном меню (и при монтировании контента на старте) движок заново собирает имена циклов и погодных эффектов из слоёв и перечитывает `environment\ambients.ltx`, `sound_channels.ltx`, `effects.ltx`. Поэтому новые циклы погоды из аддона и из набора провайдера работают сразу после смены. Внутри загруженного уровня контент не меняется; если смена всё же пришла при уровне, погода не перечитывается (`! [weathers] the content changed while a level is loaded: the weathers are not read again`).

Список в игре — консоль `slot_list`.

## Провайдер слота

Аддон становится провайдером секцией `[slot.<слот>]` в `addon.ltx`. Для каждого дополнительного варианта в том же слоте создайте секцию варианта.

```ini
[addon]
id      = my_menu
version = 1.0.0
type    = ui

[slot.ui.main_menu]
; id строки названия провайдера в окне выбора; по умолчанию id аддона
name        = st_my_menu_name
; id строки описания (необязательно)
description = st_my_menu_desc
; текстура превью без .dds, 4:3 (необязательно): показывается в настройках в
; строке слота и в окне подробностей; нет файла - шум
preview     = ui\my_menu_preview
; папка набора внутри аддона: в ней gamedata\. По умолчанию slots\<слот>\
files       = slots\ui.main_menu\
; Lua-модуль: <entry>.on_slot_active(slot, provider), см. ниже
; (необязательно)
entry       = my_menu_slot
; Lua-модуль панели в окне подробностей (кнопка «Подробнее» в
; настройках) в общем gamedata\scripts\, см. ниже (необязательно)
panel       = my_menu_panel
```

```
my_menu\
  addon.ltx
  gamedata\                          общий контент: накладывается всегда
    configs\text\rus\st_my_menu.xml  название и описание провайдера -
    configs\text\eng\st_my_menu.xml  здесь: окно выбора показывает их,
                                     пока провайдер ещё не выбран и его
                                     набор не смонтирован
    textures\ui\my_menu_preview.dds  превью - тоже здесь, по той же причине
  slots\ui.main_menu\gamedata\       набор: накладывается, только пока
                                     провайдер выбран
    configs\ui\ui_mm_main.xml
    scripts\my_menu_slot.script
```

- Общий контент провайдера накладывается **всегда**. Кладите туда только то, что нужно до выбора (строки, превью); всё, что меняет подсистему, — в набор.
- `files` — путь внутри аддона: без диска, без ведущего `\`, без `..`. Неверный путь — провайдер не принимается (`! [addon:<id>] [slot.<слот>] files = ...: a folder inside the addon is expected, the provider is ignored`). Папки `<files>gamedata\` нет — провайдер принимается, но ничего не приносит (предупреждение).
- `entry` и `panel` с недопустимым именем пропускаются с предупреждением (`~ [addon:<id>] [slot.<слот>] panel = ...: not a Lua module name (A-Z a-z 0-9 _), ignored`).
- `entry` и `panel` — модули **самого аддона**: файл `scripts\<модуль>.script` должен отдавать слой этого аддона (общий `gamedata\` или его набор), и файл не должен заменять скрипт базы или другого аддона. Иначе модуль не используется — код базы или чужого аддона не пойдёт от имени провайдера: `! [addon:<id>] <слот>=<провайдер>: [slot.*] entry = <модуль> is not a module of the addon (...), it is not used` (для `panel` — то же с `<слот>|<провайдер>`). Имена модулей пишите в нижнем регистре и с префиксом `<id>_`: файл находится без учёта регистра, а Lua-модуль называется так, как написано в `addon.ltx`. Валидатор каталога проверяет, что модули лежат в пакете: `slot_entry_missing`, `slot_panel_missing`.
- Неизвестный слот — `~ [addon:<id>] [slot.<слот>]: no such slot (console slot_list), ignored`. `[slot.world]` не работает: провайдеры мира — паки локаций (`type = location`).
- Провайдером может быть только работающий аддон. Если у аддона обязательный плагин не загрузился в этом запуске, его провайдеры не могут стать активными — у слота остаётся `core`.
- Плагин и `[lua] entry` аддона-провайдера работают, только пока активен хотя бы один его провайдер (см. "[Типы аддонов](../layout/#типы-аддонов)"). Если ни одна его секция `[slot.*]` не стала провайдером (неизвестный слот, неверный `files` и т. п.), аддон работает как обычный: плагин грузится сразу при запуске, `[lua] entry` вызывается в каждом Lua-состоянии.

Образец — `GlobalWar\addons\tests\test_slot` (провайдер `ui.main_menu`), `test_weather` (провайдер `world.weather`).

### Несколько вариантов от одного аддона

Секции `[slot.<слот>.variant.<ключ>]` добавляют варианты в один список. Например, аддон с `id = gwd_cursors` может предложить два курсора.

```ini
[slot.ui.cursor]
name = st_perimeter
preview = ui\gwd_cursors\perimeter

[slot.ui.cursor.variant.frost]
name = st_frost
preview = ui\gwd_cursors\frost
```

Первый вариант сохраняет ID `gwd_cursors` и использует папку `slots\ui.cursor\gamedata\`. Второй получает ID `gwd_cursors__frost` и папку `slots\ui.cursor.variant.frost\gamedata\`. Ключ `files` позволяет указать другую папку. Переводы и превью кладите в общий контент. Движок подключает только выбранный набор. Прежние сборки распознают только обычную секцию.

В ключе допустимы строчные латинские буквы, цифры и одиночные подчёркивания. Подчёркивание в начале запрещено. Полный ID провайдера ограничен 64 символами и не должен совпадать с ID аддона или другого провайдера этого слота. Точное имя объявленного слота имеет приоритет перед разбором суффикса. Слот `world` по-прежнему предназначен для паков локаций.

Передавайте полный ID варианта в `addons.slot_select`. Его же возвращает `addons.slot_active`, получают обработчики и запоминают настройки. Аддон владеет всеми своими вариантами и их Lua-модулями. Его идентификатор доступен в `provider.owner`.

### Общая подложка меню

Объявите `[slot.ui.background]` с `name = st_my_background` в `addon.ltx`. Положите DDS в `slots\ui.background\gamedata\textures\ui\gw_background\canvas.dds`, а перевод имени добавьте в общий `gamedata\configs\text\{rus,eng}`. Выберите вариант в «Настройки → Оформление → Общий фон меню» или командой `slot_select ui.background my_addon`, где `my_addon` — ID аддона.

`gw_menu_background.script` применяет фон при построении окон. DDS может быть произвольного размера. Игра заполняет экран с обрезкой по центру и сохраняет пропорции. Мясорубка и Выживание рисуют свои сцены. Аддоны могут перекрыть подложку своим фоном. При отсутствующем или нечитаемом DDS окно использует штатный фон и пишет в отладочный лог `[ui.background] … missing or invalid …`.

### Экран загрузки из слоёв

Объявите `[slot.ui.loading_screen]` в `addon.ltx` и положите разметку в `slots\ui.loading_screen\gamedata\configs\ui\gw_loading_screen.xml`. Требуется сборка движка с поддержкой этого файла. Без него движок читает `ui_mm_loading_screen.xml` и использует V6 или legacy. Выберите вариант в «Оформлении» или командой `slot_select ui.loading_screen my_addon` из главного меню.

Слои `layer` рисуются в порядке объявления в координатах 1024×768. У каждого нужны положительные `width` и `height`. Первый слой — постоянный фон с `texture` и без `bind`. Текстура задаётся ID из атласа или путём от `textures` без `.dds`. Для текста укажите `font`. Обязателен хотя бы один статический текстовый слой `when="ready"` с ID строки, переведённой в активной локали. Свои подписи и имя провайдера добавьте в общий `gamedata\configs\text\{rus,eng}`.

| Атрибут | Действие |
|---|---|
| `when` | `always` по умолчанию, `loading` до готовности мира, `ready` после |
| `bind` | `progress` меняет ширину текстурной полосы, `percent` выводит целый процент, `phase` — этап загрузки, `level` — название локации или общую подпись загрузки. Процент достигает 100% при готовности мира |
| `pulse_ms`, `offset_ms` | период пульсации прозрачности и сдвиг фазы в миллисекундах. Период по умолчанию 0, без пульсации |
| `music` | атрибут корневого узла. Путь от `sounds` без `.ogg`. Если атрибут или файл отсутствуют, экран работает без своей музыки |

```xml
<w music="ui\gw_loading_music">
  <layer x="0" y="0" width="1024" height="768" stretch="1">
    <texture>ui\gw_menu\canvas</texture>
  </layer>
  <layer bind="percent" x="48" y="630" width="200" height="36">
    <text font="letterica25"/>
  </layer>
  <layer when="ready" pulse_ms="2200" x="48" y="680" width="800" height="36">
    <text font="letterica18">gw_loading_v6_continue</text>
  </layer>
</w>
```

В примере используется штатная переведённая подсказка. Если первый слой не подходит для фона, неверны `when`, `bind` или размер, отсутствует текстура, не распознан шрифт или имя `color` в `text` либо `texture`, движок пишет `! [ui.loading_screen] …` и возвращается к `ui_mm_loading_screen.xml`. Такой же возврат — при отсутствии обязательного шрифта, текстуры у `progress` или переведённой подсказки готовности. Полный пример с полосой прогресса находится в `GlobalWar\addons\tests\test_loading_screen`.

### Тема интерфейса gw_ui

Объявите `[slot.ui.theme]` в `addon.ltx`. Положите настройки в `slots\ui.theme\gamedata\configs\ui\gw_theme.ltx`, а имя провайдера и его описание — в общий `gamedata\configs\text\{rus,eng}`. Выберите вариант в «Настройки → Оформление → Тема интерфейса gw_ui» или командой `slot_select ui.theme my_addon` из главного меню. Смена применяется по правилам `menu` с пересозданием Lua.

`ui.theme` оформляет контролы кита и подключённые элементы нативных и скриптовых окон. Общий фон, экран загрузки, курсор и наборы ресурсов меню, ПДА и HUD игрок выбирает в своих слотах из [каталога](#каталог-слотов).

Файл накладывает патч на штатную тему. Точки в именах секций задают вложенные таблицы, значения с запятыми — массивы. `colors` хранит RGB из трёх чисел от 0 до 255. `control` ссылается на имена цветов или задаёт числа в числовых полях. `texture` задаёт имена текстур, `texture_size` — их размеры, `metrics` и `time` — размеры и длительности, `template` — имена XML-узлов. `button.<имя>` описывает пресет кнопки и может наследовать другой через `extends`.

`styles` задаёт пресеты тем, `windows` выбирает тему окна по `theme_id`, `controls` — тему по типу контрола, `elements` — по идентификатору экземпляра. `defaults` содержит значения по умолчанию для поддерживающих их контролов, например `style` и `size` у кнопки, `popup_alpha` у комбо и `padding` у поля ввода. Явные параметры контрола имеют приоритет.

```ini
[colors]
ink = 225, 239, 255
toggle_selected = 44, 75, 96

[control]
caption = ink

[controls.list.control]
fill = card

[influence]
edge = 6, 14, 21
top_alpha = 56
bottom_alpha = 85

[template]
text16 = text18

[button.ice_action]
extends = action
edge = ink

[styles.cool.colors]
card = 25, 42, 61

[windows.my_addon_dialog]
extends = cool

[controls.combo.defaults]
popup_alpha = 235

[elements.my_addon_apply.defaults]
style = ice_action
```

Окно из примера применяет пресет `cool`, если его `theme_id` равен `my_addon_dialog`. Кнопка с `theme_id = "my_addon_apply"` использует `ice_action`, когда у неё нет явного `style`. Если LTX отсутствует или его данные отклонены, базовая тема остаётся активной. Причина попадает в лог с меткой `[ui.theme]`. Пример поставщика темы находится в `GlobalWar\addons\tests\test_ui_theme`. [Справочник UI-кита](../lua_api/#темы-ui-кита)

В `[font]` можно сопоставить `text16` со шрифтом `letterica18` или другим штатным шрифтом кита (`letterica16`, `letterica22`, `letterica25`). Для своих шрифтов используйте `[template]` и подготовьте XML-узлы в обоих вариантах разметки. Явный шаблон имеет приоритет. `defaults.bar_width` задаёт ширину полосы прокрутки, `defaults.alpha` и `defaults.frame_alpha` — непрозрачность панели и рамки.

Для изменения отдельных частей укажите `parts.<имя>`, для их состояния — `states.<состояние>.<имя>`. Пример для кнопки применения и строки выпадающего списка использует добавленный в `[colors]` цвет `copper = 255,199,139`. [Состояния и части контролов](../lua_api/#состояния-и-части-контролов).

```ini
[windows.options.elements.ui_mm_apply.states.focus.frame]
color = copper
alpha = 255

[windows.options.elements.ui_mm_apply.states.hover.caption]
color = white

[controls.combo_row.states.hover.row_bg]
color = selected
alpha = 185
```

В примере `toggle_selected` задаёт фон отмеченной строки, `fill = card` выбирает цвет `card` только для списка, а `edge` и два значения альфа-канала управляют кромками шкалы `influence`. Для включённой строки поддерживается также секция `[toggle_selected]` с отдельными ключами `1`, `2`, `3` для красного, зелёного и синего каналов. Укажите все три канала либо одну тройку в `[colors]`. Одновременное задание обоих вариантов в одном правиле считается ошибкой.

В штатных профилях режимов имя шаблона получает префикс. Например, при `text22 = text25` экран `last_stand` ищет `last_stand_text25`. Новая сборка проверяет узел и его шрифт в загруженной разметке, включая изменения `XMLOverride` и подключённые файлы. Если проверка отклоняет замену, используется `last_stand_text22`. На старой сборке проверка штатных узлов читает `gw_ui.xml` и `gw_ui_16.xml` через VFS и требует шаблон в обоих файлах. Она может пропустить узлы из `XMLOverride` и подключённых файлов. Подготовьте шаблоны для обоих вариантов разметки.

Пути к текстурам пишите от `textures` без расширения `.dds`. На новой сборке кит проверяет подстановки картинок из `texture` и поддерживаемых полей текстур пресетов кнопок и карточек. Проверка охватывает ID атласа и DDS в смонтированных файлах. При ошибке кит возвращает полю унаследованное значение или убирает его, если наследовать нечего. Остальные свойства применяются, если тема проходит обычную проверку. Например, новый пресет с обязательной текстурой должен получить её из наследования или задать корректную замену. В лог один раз пишется предупреждение `[ui.theme]` для этого имени. На старой сборке отсутствие DDS по пути с разделителем каталогов в секции `texture` отклоняет LTX темы целиком. [Проверки ресурсов UI](../lua_api/#проверки-ресурсов-ui)

Выберите `test_ui_theme` в слоте `ui.theme` и откройте консоль в главном меню. Команда `test_ui_theme_probe` показывает рядом исходную подпись XML, подпись отрисовщика кита и подпись через `xml_view`. Закройте диалог и выполните `test_ui_theme_probe core` для сравнения с базовой темой в том же окне. Аргумент `core` действует только на этот экземпляр. После переключения самого слота на `core` команда аддона недоступна. В новой сборке команда также проверяет добавление и удаление узлов через XMLOverride и пишет результат в лог с префиксом `[test_ui_theme]`.

#### Ключи окон и элементов

Для правила окна используйте `[windows.<окно>]`. Для элементов внутри окна добавьте `.controls.<тип>` или `.elements.<ключ>`. Сначала применяется тема окна, затем правило типа и правило элемента. Ключом элемента служит `theme_id` или путь XML, который использует скрипт. Двоеточия внутри ключа сохраняются. Панель режима с `spec.ui = true` использует `spec.theme_id` либо ID панели.

У подключённых XML-элементов общие правила цвета, шрифта и декораций используют тип `native`, а ширина полосы прокрутки — `scroll_view`. Для подписей внутри таких окон `parts.caption.size` выбирает штатный шаблон шрифта кита. У локализованной надписи на текстуре, например в подтверждении выхода, можно изменить оттенок.

Цвета и картинки состояний нативной трёхтекстурной кнопки, подключённой только для смены шрифта, задаёт XML. Цвета отношений, репутации и игровых результатов, а также игровые иконки и портреты берутся из соответствующих данных там, где окно сохраняет эти сигналы.

Пример задаёт шрифт кнопки сохранения и цвет имени выбранного сохранения.

```ini
[windows.save_dialog.elements.form:btn_save.parts.caption]
size = text18

[windows.save_dialog.elements.file_item:fn.states.selected.caption]
color = gold
```

| Окно | Примеры ключей элементов |
|---|---|
| `main_menu`, `exit_dialog`, `pause`, `pause_actions` | В главном меню `btn_options` и `btn_quit` поддерживают части `caption`, `frame`, `glow`. Для кнопки аддона используйте `gw_addon_btn_<id>`. Доступны подпись версии `static_version` и окно сообщения `msg_wnd` с подписью `msg_wnd:text`. В подтверждении выхода есть `question`, `yes`, `no`, на паузе — `btn_save`, `btn_options`, `hint_text`. |
| `new_game`, `quick_game`, `command` | Категория `category1`, режим `mode_<id>`, статус `mode_status`. У быстрой игры есть `faction_<id>`, у командования — `command:title` и `command:start`. |
| `load_dialog`, `save_dialog` | У загрузки `title`, `count`, `status`, в досье также `row:name`, `row:date`, `btn_load`. У сохранения `form:caption`, `form:edit` (`native_edit`) и `form:list` (`native_list`). Столбцы `column_1` и `column_2` задают имя и дату. Для свойств, не заданных у столбцов и в `row_text`, используются прежние ключи `file_item:fn` и `file_item:fd`. |
| `options`, `appearance`, `notify` | В настройках ID строки опции, `ui_mm_apply`, `gw_opt_reset`, `key_<команда>`. В оформлении `provider_<id>`, `detail`, `apply`, `back`. У уведомлений `toast`, `banner`, `toast_type_<id>`, `banner_type_<id>`. |
| `faction_editor` | `tab_<id>`, `search`, `roster_faction`, `create_faction`, `save`. Вкладки и диалоги наследуют тему редактора. Адреса дочерних окон включают `faction_editor_<id вкладки>`, `faction_editor_prompt` и `faction_editor_point_menu`. |
| `last_stand`, `survival`, `survival_awards`, `meat`, `achievements` | `inventory_grid` и `picker_entry` в «Последнем рубеже», `hero_gallery` и `hero_<id>` в «Выживании», `directive_entry` в «Мясорубке», `achievement_card` и `category_entry` в достижениях. Диалог наград наследует `survival`. |
| `custom_war`, `faction_select`, `faction_mode`, `faction_pack` | `relation` и `loadout_grid` в своей войне, `faction_entry` и `portrait_entry` в выборе фракции, `mode_<id>` в выборе режима, `pack_entry` в выборе пака. |
| `pda_radio_tab`, `pda_contacts_tab`, `pda_factions_tab`, `pda_encyclopedia_tab`, `map_menu`, `mm_opt_radio` | `playing` в радио, `contact_name` в контактах, `zone_name` во фракциях, `frame1:caption` в энциклопедии, `gw_mm_title` в меню карты, `option_<ключ>` в настройках радио. |
| `mutant_evolution_ui`, `evolution_phase_shift`, `survival_results`, `survival_roulette_hud`, `meat_eye`, `meat_pda`, `meat_terminal` | `species_row`, `scan_lines`, `kill_list`, `choice1`, `target` (часть `frame`), `eptGwMeatSupply` и `wallet_amount` соответственно. |
| `dyn_msg_box`, `sleep_dialog`, `numpad`, `itm_backpack`, `itm_repair`, `mutant_loot` | `<раздел>:file_item:fn` у скриптового списка, `sleep_hour`, `edit_box`, `itm_backpack:btn_ok`, `itm_repair:form:caption_parts` и `loot:file_item:fn` соответственно. |
| `addon_azazel_faction_chooser`, `addon_companion_quick_menu`, `companion_menu`, `checkers` | `label_static_*` у выбора фракции, `button_<id>` у зарегистрированной кнопки напарника, `title` и `confirm` у шашек. |
| `gwd_bb_hud`, `gwd_bb_rename` | В аддоне «Обустройство баз» HUD использует `gwd_bb_hud`, `gwd_bb_msg` и `gwd_bb_label_<стиль>`. В окне переименования доступны панель `gwd_bb_rename`, заголовок `gwd_bb_rename:caption`, подсказка `gwd_bb_rename:hint` и кнопка `gwd_bb_rename:btn_ok`. |

#### Оформление составных нативных элементов

В новой сборке правило `[controls.<вид>]` подключает оформление этого вида во всех поддерживаемых окнах. Например, `[controls.native_edit.states.focus.caret]` задаёт каретку поля с захваченным вводом. Для отдельного элемента используйте `skin:bind` и правило `[windows.<окно>.elements.<ключ>]`. Изменяйте части через `parts.<часть>` или `states.<состояние>.<часть>`.

| Вид | Элемент | Части |
|---|---|---|
| `native_edit` | Однострочное поле | `caption`, `frame`, `bg`, `caret`, `selection` |
| `native_multiline` | Многострочное поле | `caption`, `frame`, `caret`, `selection` |
| `native_list` | Список | `row`, `row_text` |
| `native_menu` | Контекстное меню | `frame`, `row`, `row_text` |
| `native_combo` | Выпадающий список | `frame`, `caption`, `popup`, `row`, `row_text` |
| `native_tabs` | Вкладки | `caption`, `bg` |
| `native_spin` | Поле со стрелками | `caption`, `frame`, `up`, `down` |
| `native_track` | Ползунок | `caption`, `track`, `thumb` |
| `native_scroll` | Полоса прокрутки | `rail`, `thumb`, `decrement`, `increment` |
| `native_progress` | Шкала | `bg`, `fill`, `minimum`, `middle`, `maximum` |
| `native_double_progress` | Двойная шкала | `bg`, `fill`, `minimum`, `middle`, `maximum`, `less`, `more` |
| `native_progress_shape` | Круговая шкала | `bg`, `fill`, `caption` |

У списков, контекстных меню и выпадающих списков правила могут включать части полосы прокрутки. Для многостолбцовой строки `column_1`…`column_128` переопределяют свойства текста по номеру колонки. Остальные свойства берутся из `row_text`. Используйте `selected`, `focus`, `hover`, `pressed` и `disabled` для поддерживаемых состояний. У полей `focus` означает захват ввода, а `selection` — часть с фоном выделенного текста.

`[controls.native_scroll.defaults]` с `bar_width` задаёт толщину обычной полосы в `CUIScrollView` или отдельной полосы без родителя. У `CUIListWnd` и сеток инвентаря размеры остаются под управлением окна. Явный вызов `CUIScrollView:SetScrollBarWidth(width)` имеет приоритет. Фиксированная полоса берёт размеры из XML-профиля. Профили `invisible` и `wheel_only` сохраняют исходное оформление.

Владелец шкалы разрешает переопределять цвет и непрозрачность заполнения через `theme_colors="1"` на XML-узле шкалы или через `CUIProgressBar:SetThemeColorsAllowed(true)` из Lua. `minimum`, `middle` и `maximum` задают цветовые точки градиента. `less` и `more` оформляют результат сравнения на двойной шкале. [Методы движка](../lua_api/#оформление-нативных-элементов)

#### Оформление системных диалогов

В новой сборке `CUIMessageBox` и `CUIMessageBoxEx` используют правила `[windows.message_box]`. Для отдельного диалога добавьте `.windows.<id>`, где `<id>` — имя XML-пресета или ключ, заданный через `SetThemeId`. Общие правила `controls.native` применяются первыми, затем правила конкретного типа и `elements.<id>`.

| Ключ | Тип и части |
|---|---|
| `message_text`, `caption_text` | `native_label`, часть `caption` |
| `background`, `picture` | `native_static`, части `bg` и `icon` соответственно |
| `button_ok`, `button_yes`, `button_no`, `button_cancel`, `button_copy` | `native_button`, части `caption` и `bg` для кнопок, присутствующих в пресете |
| `cap_host`, `cap_password`, `cap_user_password`, `cap_login` | `native_label`, часть `caption` |
| `edit_host`, `edit_password`, `edit_user_password`, `edit_login`, `edit_url` | `native_edit`, включая `caret` и `selection` |
| Значение `theme_id` в XML-узле `auto_static` или `auto_frameline` | `native_static` с частью `bg` или `native_frame_line` с частью `frame` соответственно |

Для подмены картинки укажите алиас в `parts.<часть>.texture` или в правиле состояния. Одиночные картинки объявляйте в `[texture]`, а основы составных комплектов рамок и кнопок — в `[native_texture]`. Имена алиасов в этих секциях должны быть уникальны. Движок проверяет комплект по типу и ориентации элемента. Если комплект не подходит, элемент сохраняет исходную текстуру. Для явной привязки `CUIFrameWindow` из Lua используется тип `native_frame`. [Проверки ресурсов UI](../lua_api/#проверки-ресурсов-ui)

```ini
[windows.message_box.controls.native_button.states.hover.caption]
color = gold

[windows.message_box.windows.gw_save_message_empty.elements.message_text.parts.caption]
size = text18
```

При активном провайдере `test_ui_theme` выполните в главном меню `test_ui_theme_native`. Закройте диалог и выполните `test_ui_theme_native alt`, чтобы открыть тот же пресет с ключом `probe_alt`. В новой сборке обе команды выводят применённые правила в лог `[ui.theme]`. [API нативных элементов](../lua_api/#оформление-нативных-элементов)

#### Оформление разговоров, редактора фракций, ПДА и карты

В новой сборке эти окна используют правила `windows.<окно>` и `elements.<ключ>`. XML из слотов разметки по-прежнему задаёт структуру окна.

| Окно | Примеры ключей элементов и контекстов |
|---|---|
| `talk` | Фон `top_background` и `bottom_background`, кнопки `button`, `button_upgrade`, `button_exit`, прокрутка `answers_list` и `questions_list`. В `windows.question_item` доступны `question` и `num_text`, в `windows.actor_answer_item` и `windows.other_answer_item` — `content_text` и `name_caption`. |
| `hint` | `description` для подписи, `frame` или `frame_line` для рамки. |
| `faction_grid` | `page` с частью `caption`, `hover`, `selected`, `placeholder` и `outline` с частью `bg`. Для отдельной сетки добавьте `windows.visuals_grid` или `windows.visuals_popup_grid`. Явный цвет постоянного выделения имеет приоритет. |
| `pda` | Подложка `background_static`, разделитель `background_rule`, `caption_static`, `clock_wnd`, `close_button` и `tab`. Для отдельной кнопки вкладки используйте её ID, например `windows.pda.windows.eptTasks.elements.tab`. |
| `pda_tasks`, `pda_war` | `task_list`, `detail_text`, `btn_focus`, `task_rule` и `task_arrow` в задачах, `target_caption` и `static_our_name` в войне группировок. |
| `pda_ranking`, `pda_logs` | `fraction_list`, `achievements_wnd` и `money_value` в рейтинге, `logs_list`, `filter_news`, `text_static` и `item_rule` в журнале. |
| `pda_statistic` | `master_list`, `detail_list` и `info_frame_window` на опциональной вкладке из `actor_statistic.xml`. |
| `map` | `btn_zoom_more`, `filter_smarts`, контекстное меню `properties`, подписи `t_hint_text` и `legend_text`, полосы `scroll_h` и `scroll_v`. Для декораций доступны `nav_shadow`, `map_background`, `map_frame_line` и `main_map_frame`. |

Правила `pda_*` наследуют тему `pda`. Скриптовые вкладки радио, контактов, фракций и энциклопедии также наследуют `pda` и сохраняют свои ключи `pda_*_tab`. Карта наследует тему владельца, затем применяет общие правила `windows.map` и уточнение `windows.map.windows.pda` или `windows.map.windows.faction_editor`. Цвета и значки, передающие игровые данные карты, задаёт игра.

У `pda_tasks.windows.second_task_wnd.elements.name` цвет текста показывает, какое задание активно и какие задания уже прочитаны. Его задаёт игра. Для выбора используйте `states.selected.bg`. У подписи можно менять размер и прозрачность. В рейтинге `stat_caption` и `stat_info` оформляют подписи и значения статистики.

Списки скриптовых вкладок применяют части полосы из `native_scroll`, затем правила `native_list` и самого элемента. В контактах тема оформляет фон строки через `row`, а поля карточки используют собственные ключи. Цвета отношений и репутации сохраняются.

```ini
[windows.pda.windows.eptTasks.elements.tab.states.selected.caption]
color = gold

[windows.map.windows.faction_editor.elements.main_map_frame.parts.frame]
color = gold
```

#### Оформление инвентаря, торговли и обыска

В новой сборке меню актора применяет общие правила `windows.actor_menu` и уточнения `windows.actor_menu.windows.<режим>`. Используйте `inventory` для инвентаря, `trade` для торговли, `upgrade` для улучшений, `search` для обыска, `exchange` для обмена с живым НПС и `equipment` для его экипировки. При смене режима меню обновляет контекст оформления. Ячейка предмета использует контекст списка, в котором находится.

| Ключи в `elements` | Что оформляют |
|---|---|
| `grid`, `cell_frame` | Часть `bg` свободной и занятой плитки соответственно. Без правила для занятой плитки используется `grid`. Игровые состояния выделения, пометок и экипировки рисуются штатной плиткой. |
| `slot_highlight`, `grid_scroll`, `cell_item_text` | Подсветка слота (`bg`), полоса прокрутки и количество предметов в стопке (`caption`). |
| `condition_progress_bar`, `slot_condition` | Шкалы износа предмета и экипировки (`native_progress`). |
| `background_frame`, `static_name`, `static_weight`, `static_cost`, `description`, `descr_list` | Рамка, подписи и прокрутка карточки предмета. |
| `repair_button`, `upgrade_frame`, `info_name`, `info_cost`, `info_desc`, `info_prerequisites` | Кнопка ремонта и подсказка улучшения. |
| `progress_state`, `progress_accuracy`, `progress_damage`, `progress_handling`, `progress_rpm` | Двойные шкалы сравнения (`native_double_progress`). |

Текстовые элементы с ролью `$game`, например `weight`, `static_no_trade`, `info_prerequisites` и `cap_ammo_count2`, сохраняют игровой RGB. Тема может менять их шрифт и непрозрачность. Цвет заполнения шкал сравнения по умолчанию задаёт игра. Значения износа, иконки предметов, доступность сделок и улучшений и правила переноса определяет игра.

```ini
[windows.actor_menu.windows.trade.elements.cell_frame.parts.bg]
color = gold
```

#### Оформление HUD, миникарты и сообщений

В новой сборке эти окна используют правила `windows.<окно>.elements.<ключ>`. Конкретный набор виджетов зависит от выбранной разметки HUD и режима.

| Окно | Примеры ключей в `elements` |
|---|---|
| `hud` | Подложки `back`, `back_v`, `motion_background`, `static_health`, `static_armor`, `static_weapon`. Подписи `quick_info`, `quick_key`, `quick_counter`, `static_ammo`, `ammo_clip`, `ammo_reserve`. Шкалы `progress_bar_health`, `progress_bar_stamina`, `progress_bar_armor`, `power_progress`, `luminosity_bar`, `noise_bar`. Круговые шкалы `progress`, `luminosity_shape`, `noise_shape`. |
| `minimap` | Подложки `background`, `compass`, `static_counter`, `command_edge` и подписи `clock_wnd`, `counter_text`, `dist_text`. |
| `messages` | Рамка `bodycam_frame` с частью `bg`, прокрутка `sp_log_list`, `mp_log_list`, `chat_log_list`, подписи `time_static`, `caption_static`, `msg_static`, `name_static`, `log_text`, `chat_text`. |
| `smart_capture_info`, `smart_show_info` | Подложка `background` с частью `bg`, шкала `smart_capture` (`native_progress`) и подписи `status_text`, `status_text_2`, `status_text_3`. |
| `enemy_health` | Подложка `background` с частью `bg` и шкала `enemy_health` (`native_progress`). |

В штатных XML шкал захвата и здоровья противника включён `theme_colors="1"`. Тема может менять цвет и непрозрачность заполнения этих шкал. Игра задаёт фактическое заполнение, цвета предупреждений и игровых меток, мигание, затухание и эффекты Bodycam. Когда тема задаёт непрозрачность элемента, она умножается на его текущую непрозрачность. Цвета подписей `static_fmj_ammo`, `static_ap_ammo`, `static_third_ammo` и `static_grenade` защищены ролью `$game`.

Примеры оформления плиток инвентаря, цены товара и шкал HUD есть в `GlobalWar\addons\tests\test_ui_theme`.

#### Совместимость тем

| Сборка движка и игровые файлы | Что применяется |
|---|---|
| Движок без нативных экспортов, обновлённые игровые файлы | Оформление кита и прежних скриптовых привязок. Вызовы `skin:bind`, `skin:select` и `skin:unbind` возвращают `false`. |
| Движок с нативными экспортами, игровые файлы без `gw_ui_native_theme.resolve` | Нативные окна используют штатное оформление XML. |
| Движок с нативными экспортами и обновлённые игровые файлы | Доступны Lua-привязки и каталог ниже. Темы с прежними ключами кита и Lua продолжают работать. |
| Слот `ui.theme` на `core` или без рабочего провайдера | Штатная тема кита и оформление нативных окон из XML. При ошибке разрешения нативных правил движок использует исходное оформление XML и пишет предупреждение `[ui.theme]`. |

Версия Addons API `0.1.0` общая для этих сборок. Для вызова нативного метода из Lua проверяйте его наличие. [Политика версий](../changelog/#политика-версий) · [API нативных элементов](../lua_api/#оформление-нативных-элементов)

#### Каталог нативных ключей

В таблице перечислены все элементы, для которых движок запрашивает общие правила темы. Путь до свойства выглядит как `windows.<окно>.elements.<ключ>.parts.<часть>`. Тире в колонке «Часть» означает, что правило применимо ко всем поддерживаемым частям этого типа. У `native_button` это `caption` и `bg`, у составных контролов см. [таблицу частей](#оформление-составных-нативных-элементов). Звёздочка у системного диалога обозначает общие правила для декораций с `theme_id`. Для одной декорации укажите вместо неё значение `theme_id`.

Часть `caption` принимает `size` из шаблонов шрифта кита. Роль `ink` задаёт запасной цвет из палитры, если тема изменила этот цвет. Роль `$game` сохраняет игровой RGB. `alpha` от 0 до 255 умножается на текущую непрозрачность. Подставляйте только поддерживаемые текстуры и шрифты. Значения индикаторов, цвета игровых предупреждений и доступность действий определяет игра.

| Окно | Тип | Часть | Ключи элементов |
|---|---|---|---|
| `message_box` | `native_label` | `caption` | `message_text` (`ink`) |
| `message_box` | `native_label` | `caption` | `caption_text`, `cap_host`, `cap_password`, `cap_user_password`, `cap_login` |
| `message_box` | `native_static` | `bg` | `background`, `*` |
| `message_box` | `native_static` | `icon` | `picture` |
| `message_box` | `native_frame_line` | `frame` | `*` |
| `message_box` | `native_button` | `caption` | `button_ok`, `button_yes`, `button_no`, `button_cancel`, `button_copy` |
| `message_box` | `native_button` | `bg` | `button_ok`, `button_yes`, `button_no`, `button_cancel`, `button_copy` |
| `message_box` | `native_edit` | — | `edit_host`, `edit_password`, `edit_user_password`, `edit_login`, `edit_url` |
| `messages` | `native_static` | `bg` | `bodycam_frame` |
| `messages` | `native_scroll` | — | `sp_log_list`, `mp_log_list`, `chat_log_list` |
| `messages` | `native_label` | `caption` | `time_static`, `caption_static`, `msg_static`, `name_static`, `log_text`, `chat_text` |
| `minimap` | `native_static` | `bg` | `background`, `compass`, `static_counter`, `command_edge` |
| `minimap` | `native_label` | `caption` | `clock_wnd`, `counter_text`, `dist_text` |
| `hud` | `native_label` | `caption` | `quick_info`, `quick_counter`, `quick_key`, `static_ammo`, `static_cur_ammo`, `static_fire_mode`, `ammo_clip`, `ammo_reserve` |
| `hud` | `native_static` | `bg` | `disk_io`, `back`, `back_v`, `back_over_arrow`, `static_health`, `static_armor`, `static_weapon`, `resist_back_rad`, `resist_back_fire`, `resist_back_acid`, `resist_back_psi`, `motion_background` |
| `hud` | `native_scroll` | — | `icons_scroll_view` |
| `hud` | `native_progress` | — | `progress_bar_health`, `progress_bar_stamina`, `progress_bar_armor`, `power_progress`, `luminosity_bar`, `noise_bar` |
| `hud` | `native_progress_shape` | — | `progress`, `luminosity_shape`, `noise_shape` |
| `hud` | `native_label` | `caption` | `static_fmj_ammo`, `static_ap_ammo`, `static_third_ammo`, `static_grenade` (`$game`) |
| `actor_menu` | `native_static` | `bg` | `background`, `right_background`, `left_background`, `trade_bar`, `slot_highlight`, `grid`, `cell_frame`, `upgrade_background`, `upgr_line`, `prop_line` |
| `actor_menu` | `native_label` | `caption` | `actor_money_static`, `partner_money_static`, `partner_equipment_caption`, `clock_value`, `trade_caption`, `trade_price`, `trade_weight_max`, `weight_caption`, `weight_max`, `cell_item_text`, `static_name`, `static_weight`, `static_cost`, `description`, `info_name`, `info_cost`, `info_desc`, `cap_accuracy`, `cap_damage`, `cap_handling`, `cap_rpm`, `cap_ammo_count`, `cap_ammo_types`, `cap_ammo_used_type`, `condition_caption` |
| `actor_menu` | `native_label` | `caption` | `weight`, `static_no_trade`, `info_prerequisites`, `property_text`, `cap_ammo_count2` (`$game`) |
| `actor_menu` | `native_button` | — | `trade_button`, `trade_buy_button`, `trade_sell_button`, `takeall_button`, `exit_button`, `repair_button` |
| `actor_menu` | `native_menu` | — | `properties_box` |
| `actor_menu` | `native_scroll` | — | `grid_scroll`, `descr_list` |
| `actor_menu` | `native_progress` | — | `condition_progress_bar`, `slot_condition` |
| `actor_menu` | `native_frame` | `frame` | `background_frame`, `upgrade_frame` |
| `actor_menu` | `native_double_progress` | — | `progress_accuracy`, `progress_damage`, `progress_handling`, `progress_rpm`, `progress_state` |
| `pda_war` | `native_frame` | `frame` | `background`, `center_background` |
| `pda_war` | `native_static` | `bg` | `center_background` |
| `pda_war` | `native_frame_line` | `frame` | `background_line`, `static_line1`, `static_line2`, `static_line3`, `static_line4`, `static_line_left`, `static_line_right` |
| `pda_war` | `native_label` | `caption` | `target_static`, `target_caption`, `target_decs`, `state_static`, `static_our_name`, `static_our_frac_info`, `static_our_mem_count`, `static_our_resource`, `static_enemy_name`, `static_enemy_frac_info`, `static_enemy_mem_count`, `static_enemy_resource` |
| `pda_statistic` | `native_frame` | `frame` | `chicon_frame_window`, `info_frame_window` |
| `pda_statistic` | `native_frame_line` | `frame` | `chicon_frame_line`, `info_frame_line` |
| `pda_statistic` | `native_scroll` | — | `detail_list`, `master_list` |
| `pda_statistic` | `native_label` | `caption` | `text_0`, `text_1`, `text_3` |
| `pda_ranking` | `native_frame` | `frame` | `background`, `down_background`, `actor_icon_over`, `monster_background`, `monster_over`, `favorite_weapon_ramka`, `favorite_weapon_over`, `achievements_background`, `coc_ranking_background` |
| `pda_ranking` | `native_frame_line` | `frame` | `background_line`, `fraction_line1`, `fraction_line2` |
| `pda_ranking` | `native_static` | `bg` | `center_background`, `favorite_weapon_back` |
| `pda_ranking` | `native_label` | `caption` | `money_caption`, `money_value`, `center_caption`, `fraction_static`, `stat_caption`, `stat_info`, `serial_number`, `name`, `location_static`, `location_value`, `power_static`, `power_value`, `descr` |
| `pda_ranking` | `native_scroll` | — | `fraction_list`, `achievements_wnd`, `coc_ranking_wnd`, `coc_ranking_wnd_actor` |
| `pda_logs` | `native_static` | `bg` | `item_rule`, `center_background` |
| `pda_logs` | `native_frame` | `frame` | `background`, `center_background` |
| `pda_logs` | `native_frame_line` | `frame` | `background_line` |
| `pda_logs` | `native_label` | `caption` | `center_caption`, `date_caption`, `date`, `period_caption`, `period`, `caption_static`, `date_static`, `text_static` |
| `pda_logs` | `native_scroll` | — | `logs_list` |
| `pda_logs` | `native_button` | — | `filter_news`, `filter_talk`, `btn_prev_period`, `btn_next_period` |
| `pda_tasks` | `native_static` | `bg` | `task_rule`, `task_arrow`, `top_shade`, `bottom_shade`, `keys`, `center_background`, `line_devider` |
| `pda_tasks` | `native_frame` | `frame` | `background`, `background_frame` |
| `pda_tasks` | `native_frame_line` | `frame` | `background_line`, `task_split` |
| `pda_tasks` | `native_button` | — | `btn_task_focus2`, `btn_second_task`, `btn_task_focus`, `btn_close`, `btn_view`, `btn_focus`, `expand` |
| `pda_tasks` | `native_label` | `caption` | `second_task_index`, `t_caption`, `detail_time`, `detail_text` |
| `pda_tasks` | `native_button` | — | `name` (`$game`) |
| `pda_tasks` | `native_scroll` | — | `task_list` |
| `pda` | `native_static` | `bg` | `background_rule`, `background_static`, `task_host`, `noice_static` |
| `pda` | `native_label` | `caption` | `caption_static`, `clock_wnd` |
| `pda` | `native_frame_line` | `frame` | `mbbackground_frame_line`, `timer_frame_line` |
| `pda` | `native_button` | — | `close_button` |
| `pda` | `native_tabs` | — | `tab` |
| `talk` | `native_static` | `bg` | `top_background`, `bottom_background`, `frame_top`, `frame_bottom` |
| `talk` | `native_frame_line` | `frame` | `frame_top`, `frame_bottom` |
| `talk` | `native_button` | — | `button`, `button_upgrade`, `button_exit`, `question` |
| `talk` | `native_label` | `caption` | `content_text`, `name_caption`, `num_text` |
| `talk` | `native_scroll` | — | `answers_list`, `questions_list` |
| `hint` | `native_frame` | `frame` | `frame` |
| `hint` | `native_frame_line` | `frame` | `frame_line` |
| `hint` | `native_label` | `caption` | `description` |
| `faction_grid` | `native_label` | `caption` | `page` |
| `faction_grid` | `native_static` | `bg` | `hover`, `selected`, `placeholder`, `outline` |
| `map` | `native_static` | `bg` | `nav_shadow`, `btn_nav_parent` |
| `map` | `native_frame_line` | `frame` | `map_background`, `map_frame_line`, `main_map_header` |
| `map` | `native_button` | — | `btn_legend`, `btn_up`, `btn_zoom_more`, `btn_left`, `btn_actor`, `btn_right`, `btn_zoom_less`, `btn_down`, `btn_zoom_reset`, `btn_layer_surface`, `btn_layer_underground`, `filter_treasures`, `filter_quest_npcs`, `filter_secondary_tasks`, `filter_primary_objects`, `filter_smarts`, `filter_squads`, `filter_transitions`, `legend_close` |
| `map` | `native_label` | `caption` | `simple_text`, `t_caption`, `t_time`, `t_time_rem`, `t_hint_text`, `header_text`, `legend_caption`, `legend_text` |
| `map` | `native_frame` | `frame` | `hint_frame`, `legend_frame`, `main_map_frame` |
| `map` | `native_scroll` | — | `scroll_h`, `scroll_v`, `legend_list` |
| `map` | `native_menu` | — | `properties` |

#### Адресный стиль и возврат к core

В примере меняется подпись цены в контексте торговли. Для обыска явно выбираем штатное оформление нативных элементов этого окна.

```ini
[windows.actor_menu.windows.trade.elements.trade_price.parts.caption]
color = ink
size = text18

[windows.actor_menu.windows.search]
extends = core
```

Чтобы вернуть штатное оформление всего слота, выберите базовый вариант в «Настройки → Оформление → Тема интерфейса gw_ui» или выполните `slot_select ui.theme core` в главном меню. Смена пересоздаёт Lua. Ресурсы меню, ПДА и HUD выбираются отдельно в своих слотах.

## Свои слоты аддона

Аддон может объявить слот для своей подсистемы, например библиотека интерфейса — слот темы, а другие аддоны дают темы.

```ini
; addon.ltx аддона my_ui_lib
[slots_declare]
; <id аддона>.<имя> = <id строки названия>[, save_bound][, restart][, live]
my_ui_lib.theme = st_my_ui_lib_theme_slot
my_ui_lib.state = st_my_ui_lib_state_slot, save_bound
```

- id слота обязан начинаться с `<id аддона>.`; иначе — предупреждение, слот не объявляется.
- Флаги: `save_bound`, `restart`, `live`. Вместе `save_bound` с `restart` или `live` не поддерживается (оба отбрасываются), `restart` с `live` — тоже (отбрасывается `live`). Незнакомый флаг — предупреждение.
- Флаг `live` делает слот живым (как `apply = live` у слотов базы): провайдеры слота с набором только из файлов интерфейса и без `entry` и плагина меняются без перезапуска Lua, см. "[Живая смена слота и выбор во время игры](#живая-смена-слота-и-выбор-во-время-игры)". Слот с `live` и провайдер, который ему не подходит, работают как обычный слот.
- Слот с уже занятым id не объявляется.
- В логе: `* [slots] my_ui_lib.theme declared by addon 'my_ui_lib'`.
- Провайдеры объявляют `[slot.my_ui_lib.theme]` в своих манифестах — как для слотов базы.

Образец — `GlobalWar\addons\tests\test_lua_errors_slot`.

## Выбор провайдера

Провайдер на запуск игры определяется так:

1. ключ запуска `-slot <слот>=<провайдер>` — только на этот запуск, можно повторять для разных слотов;
2. `appdata\addons.ltx`, секция `[slots]`: `<слот> = <провайдер>`;
3. иначе `core`.

Выбранный провайдер не установлен или не работает — `core` и предупреждение `~ [slots] <слот>: ... chose '<id>', it is not installed or does not work - core`.

Где игрок выбирает:

- **В игре** откройте «Настройки → Оформление». У каждого слота, кроме `world`, своя страница. Выберите карточку провайдера и нажмите «Применить». На карточке видны превью и срок применения. Если вариантов несколько, кнопка «Подробнее» открывает [панель провайдера](#панель-провайдера). Во время игры слоты `save_bound` заблокированы.
- **лаунчер:** экран «Оформление (варианты от аддонов)» — тот же выбор без запуска игры, пишет `[slots]`; `world` только показывается;
- **консоль** (и в главном меню, и во время игры; выбор обрабатывается так же, как `addons.slot_select`, см. ниже):

  ```
  slot_list
      - слоты, их провайдеры: * - активный, > - выбранный на следующий запуск
  slot_select ui.main_menu my_menu
      - выбрать провайдера
  slot_select ui.main_menu core
      - вернуть базу
  ```

- **Lua:** `addons.slot_select(slot, provider, action)` (см. "[Справочник](../lua_api/#слоты)").

Выбор в игре пишется в `appdata\addons.ltx [slots]` и сохраняется между запусками. Смена слота `menu` в главном меню выполняется на следующем кадре меню: слои пересобираются, Lua перезапускается, меню строится заново. Несколько слотов меняются одной процедурой. Живой слот (`apply = live`) меняется без перезапуска Lua, а во время игры слоты, которые не могут меняться живыми, ждут выхода в главное меню — подробности в "[Живая смена слота и выбор во время игры](#живая-смена-слота-и-выбор-во-время-игры)". Слот `restart` только записывает выбор: `- [slots] <слот> = <провайдер>: takes effect at the next start of the game`.

Для слота `world` `slot_select world <пак>` — то же, что смена пака (`core` — встроенный пак).

## Живая смена слота и выбор во время игры

Обычная смена слота (`apply = menu`) заново собирает слои и перезапускает Lua — это секунды и потеря состояния окон. Для интерфейса так не нужно, поэтому слот может быть **живым** (`apply = live`): смена только подменяет файлы интерфейса и строит его заново, а Lua-состояние (модули, `on_load`, подписки) остаётся. Живая смена работает и в главном меню, и во время игры.

Живые слоты базы: `ui.background`, `ui.pda`, `ui.pda_map`, `ui.pda_tasks`, `ui.pda_war`, `ui.inventory`, `ui.talk`, `ui.hud`, `ui.minimap`, `ui.statistic`, `ui.upgrade`, `ui.scopes`, `ui.crosshair`, `ui.messages`, `ui.icons`, `ui.cursor`. Свой слот аддон делает живым флагом `live` (см. "[Свои слоты аддона](#свои-слоты-аддона)").

**Когда провайдер участвует в живой смене.** Движок помечает провайдера как «живого» (`live_ok`) при запуске, если одновременно:

- у слота `apply = live` (или флаг `live`);
- набор провайдера состоит только из файлов под `configs\ui\`, `textures\ui\` и `textures\map\` (текстуры HUD и карт), в любом регистре;
- у секции `[slot.<слот>]` нет `entry` (он работает только в новом Lua-состоянии);
- у аддона нет плагина;
- у аддона нет `[lua] entry` без общего контента (`<аддон>\gamedata\`): такая Lua-часть работает, только пока провайдер активен, и загружается в новом Lua-состоянии;
- папку набора удалось прочитать целиком.

Провайдер, который не подходит, остаётся рабочим, но переключается как обычный слот (в меню с перезапуском Lua, в игре — после выхода в меню), а в лог пишется предупреждение `~ [addon:<id>] [slot.<слот>]: the set is not UI only (...)`. Провайдер без набора файлов (только строки и превью) подходит. Для живой смены должны подходить **оба** провайдера — прежний активный и новый; `core` подходит всегда. Если ваш набор кладёт скрипты, строки или конфиги вне `configs\ui\`, живой он не будет.

**Что происходит при `addons.slot_select(slot, provider, action)`** (так же для консоли `slot_select`, `gw_slots.slot_select` и `addon_slots.select`):

| Слот и провайдеры | В главном меню без игры | Во время игры |
|---|---|---|
| `apply = live`, оба провайдера живые | на следующем кадре, без перезапуска Lua | то же: на следующем кадре |
| другой слот (`apply = menu`, или провайдер не живой) | на следующем кадре меню, Lua перезапускается | выбор записывается и ждёт выхода в главное меню (отложенная заявка), потом идёт как обычная смена в меню |
| `apply = restart` | выбор записывается, действует со следующего запуска | то же |
| `save_bound` | как обычная смена в меню | отказ: `false`, в лог `! [slots] select ...: a slot bound to the save, only in the main menu, without a game` |

- Выбор всегда записывается в `appdata\addons.ltx [slots]` — и отложенный тоже: если игру закрыть, не выходя в меню, следующий запуск начнётся с него.
- Новый выбор того же слота заменяет прежнюю заявку (живую или отложенную). Выбор уже активного провайдера просто снимает заявку.
- Отложенную заявку видно в `addons.slots()[слот].deferred` (id провайдера или пустая строка) и в `addon_slots.deferred(слот)` — это экспорт движка, берите `addons.slots()`. Отложенная смена идёт, когда игрок вышел в главное меню и оно показано пару кадров.
- `slot_select` возвращает `true`, если заявка принята; а применится ли она сразу — решает таблица выше.

В настройках у каждой строки слота под названием написано, когда выбор вступит в силу: «Сменится сразу», «Меню перезапустится», «После выхода в меню», «После перезапуска» или «Только в главном меню» (для `save_bound` слота во время игры).

**Что строится заново при живой смене.** Слои с файлами пересобираются, конфиги, строки и Lua не перечитываются. Движок строит заново описания UI-текстур и цвета, HUD с мини-картой, ПДА, инвентарь, диалоги, метки карт, прицелы и курсор; главное меню перестраивается на своём ближайшем кадре. Окно, которое держит Lua (например, ваше окно поверх HUD), хранит старую картинку, пока его не пересоздать, — для этого есть колбэк и событие.

**Колбэк и событие.** После смены движок вызывает `gw_slots.on_slots_live_applied(slot, provider, action, ok)` (один раз на заявку, в том же Lua-состоянии): `slot` и `provider` — id слота и провайдера, `action` — строка из `slot_select`, `ok` — провайдер действительно стал активным (`false`, если набор не смонтировался). База в ответ шлёт событие скриптов `ui_on_slot_live_applied(slot, provider, ok)`. Аддонам с собственными окнами нужно событие:

```lua
-- my_hud_widget_main.script (точка входа [lua] entry аддона)
-- Окно аддона поверх HUD: его картинки остались старыми после смены слота,
-- поэтому окно нужно создать заново.

function on_load(ctx)
  -- подписка на событие; регистрации Lua снимаются сами при конце состояния
  RegisterScriptCallback("ui_on_slot_live_applied", on_slot_live_applied)
end

-- slot - id слота ("ui.hud"), provider - id нового активного провайдера
-- ("core" - база), ok - true, если провайдер стал активным
function on_slot_live_applied(slot, provider, ok)
  -- интересуют слоты, чьи файлы мы используем: HUD и мини-карта
  if slot ~= "ui.hud" and slot ~= "ui.minimap" then
    return
  end
  -- в логе (с -dbg): [addon:my_hud_widget] slot ui.hud -> core, ok = true
  utils.debug("[addon:my_hud_widget] slot %s -> %s, ok = %s", slot, provider, tostring(ok))
  rebuild_my_widget() -- своя функция: уничтожить окно и построить его снова
end
```

Событие приходит и из главного меню, и из игры.

**Ключи реестра настроек.** Страницы слотов регистрируются при первом открытии настроек. Для `gw_options.get` используются ключи реестра `appearance_sound` для `ui.menu_music` и `audio.*`, `appearance_weather` для `world.*` и `appearance` для остальных. ID строки состоит из `gw_slot_` и ID слота с заменой точек на подчёркивания. Например, `gw_options.get("appearance:gw_slot_ui_background")`.

Внутренняя функция `ui_mm_opt_appearance.register_slot_tab(prefix, tab)` меняет ключ реестра для слотов с заданным префиксом. Побеждает самый длинный префикс. Вызывайте функцию из `on_load` до создания первого окна настроек. Поздний вызов и неверные аргументы дают `false` и предупреждение в лог. Функция находится вне стабильного API `addons.*`.

## Точка входа провайдера

`[slot.<слот>] entry = <модуль>` — модуль, у которого движок вызывает `on_slot_active(slot, provider)` в каждом Lua-состоянии, где провайдер активен: после смены набора в меню и при старте партии. Вызов — один раз на состояние, после `on_load` всех аддонов; ещё раз — после консольной перезагрузки аддона `addon_reload <id>` (модуль перезагружен, его регистрации сняты). Владелец регистраций, сделанных в `on_slot_active`, — аддон-провайдер, как в `on_load` (`opts.owner` не нужен). Модуль может лежать в наборе (`slots\<слот>\gamedata\scripts\`) или в общем контенте.

```lua
-- slots\ui.main_menu\gamedata\scripts\my_menu_slot.script
-- slot - id слота ("ui.main_menu"), provider - полный id провайдера
function on_slot_active(slot, provider)
  utils.debug("[addon:my_menu] %s: provider %s is active", slot, provider)
  -- При запуске сразу в уровень (-start, -load) этот вызов идёт
  -- в Lua-состоянии, где меню ещё не построено: код, которому нужны
  -- окна меню, должен проверять, что они есть.
end
```

- Если Lua-часть аддона в этом состоянии `failed` (`on_load` упал, нет модуля точки входа или `on_load` в нём, ошибка в `on_register_classes`, упала Lua-часть зависимости), `on_slot_active` не вызывается: `WARNING! [gw_slots] <слот>=<провайдер>: the Lua part of addon <id> did not load, <модуль>.on_slot_active is not called`.
- В модуле нет функции `on_slot_active` — `WARNING! [gw_slots] <слот>=<провайдер>: entry module <модуль> has no function on_slot_active`.
- Ошибка внутри `on_slot_active` — `! [slots] on_slot_active of a slot provider failed: ...`, остальные провайдеры вызываются.
- `on_slot_active` вызывает только движок, каждый под своей защитой от ошибок; скрипты его не повторяют. Если движок старше скриптов и точки входа не вызывает, в лог — `WARNING! [gw_slots] <слот>=<провайдер>: <модуль>.on_slot_active is not called: the engine does not run the entries of the slot providers ...`.
- После всех `on_slot_active` база вызывает `ui_main_menu.on_slots_applied(action, ok)`; `action` — строка из `slot_select`: настройки передают `options:<вкладка>` (например, `options:interface`), окно подробностей — `appearance`, консоль и отложенная смена после выхода из игры — пустую строку.

## Панель провайдера

Окно подробностей (кнопка «Подробнее» у строки слота в настройках, см. "[Выбор провайдера](#выбор-провайдера)") показывает провайдера по полям `name`, `description`, `preview`. Чтобы показать больше — подробности, настройки провайдера, превью богаче, — аддон даёт **панель**: свои контролы на месте превью и описания (область 406 × 116). Название, строка «аддон и версия» и пометки слота остаются; провайдер без панели выглядит как раньше.

```ini
[slot.my_ui_lib.theme]
name  = st_my_theme_name
; gamedata\scripts\my_theme_panel.script - в ОБЩЕМ контенте аддона
panel = my_theme_panel
```

```lua
-- gamedata\scripts\my_theme_panel.script. Окно загружает модуль и зовёт
-- appearance_panel при первом открытии в Lua-состоянии - для всех
-- провайдеров слотов с выбором, и пока провайдер не выбран: поэтому модуль
-- в общем gamedata\, а не в наборе slots\<слот>\. Код верхнего уровня
-- модуля выполняется при этой загрузке (и в меню, и в игре): только
-- объявления, без побочных эффектов.
function appearance_panel(slot, provider)
  return {
    -- один раз на окно: контролы - в ctx.parent
    build = function(ctx)
      ctx.xml:ParseFile("my_theme_panel.xml")
      ctx.xml:InitStatic("caption", ctx.parent)
    end,
    show = function(ctx, slot, provider) end -- при каждом показе провайдера
    -- hide, apply («Применить» после ctx.mark_edited()),
    -- discard («Назад» с правками) - необязательно
  }
end
```

- `[lua] entry` аддона-провайдера работает, только пока его провайдер активен, поэтому для невыбранного провайдера панель даёт только ключ `panel`. Из `on_load` панель регистрирует `addons.register_appearance_panel` — так делают база, аддон со своим слотом (одна панель на всех провайдеров слота, `provider = "*"`) и выбранный провайдер.
- **Чья панель.** Модуль `panel` должен быть модулем самого провайдера (см. "[Провайдер слота](#провайдер-слота)"), иначе окно его не загружает. Регистрировать панель для провайдера другого аддона или для всех провайдеров слота (`"*"`) могут только база и аддон, объявивший слот; остальным — отказ с предупреждением. Своя панель провайдера (модуль `panel` или его `on_load`) важнее панели базы или владельца слота для той же пары и заменяет её.
- **Модуль в нижнем регистре:** `panel = my_theme_panel`, а не `My_Theme_Panel` — файл найдётся и так, но Lua-модуль назовётся как написано, и тот же файл может загрузиться вторым экземпляром.
- **Во время игры.** Окно подробностей открывается из настроек и в игре («Подробнее» у строки слота). Провайдера в нём сменить нельзя (строка состояния об этом говорит): провайдер выбирается в строке слота в настройках, а окно его только показывает. Но «Применить» в окне применяет настройки панелей: `apply` у панелей с правками. Модули панелей загружаются при первом открытии окна и в игре. Панель узнаёт, можно ли сейчас менять провайдеров, через `ctx.can_change()` — он `false`, пока идёт игра, — например, чтобы прятать настройки, которые действуют только вместе со сменой провайдера.
- Функции панели зовутся защищённо: ошибка в `build` или `show` скрывает панель в этом окне, провайдер показывается по полям, окно работает дальше.
- Лаунчер панели не показывает: это Lua игры.

Поля `def`, `ctx`, правила выбора панели и пример с настройкой — "[Справочник addons.*: Панели окна «Оформление»](../lua_api/#панели-окна-оформление)". Образец — `GlobalWar\addons\tests\test_appearance_panel`.

## Слоты и сейвы

У слота `save_bound` провайдер записывается в сейв (ключ шины данных `gw/slots/<слот>` и версия провайдера в `gw/slots/<слот>/version`). Перед загрузкой сейва игра сверяет ключ:

| Провайдер из сейва | Что происходит |
|---|---|
| совпадает с активным | сейв грузится |
| установлен, но не активен | провайдер переключается (вместе с паком, если нужно), затем сейв грузится: `- [slots] saved game <сейв> was made with the provider '<id>' of the slot <слот>: switching to it` |
| не установлен или не работает | загрузка отменяется: `! Cannot load saved game <сейв>: the provider '<id>' of its slot <слот> is not installed or does not work`, игрок видит окно с сообщением |
| ключа нет (сейв до появления слота) | сейв грузится с текущим провайдером |

Сейв называет слот, которого в этом запуске нет (аддон, объявивший его в `[slots_declare]`, выключен или удалён): провайдер `core` — сейв грузится (`~ [slots] saved game <сейв> names the slot <слот> that is not declared in this run (its provider was core)`), другой провайдер — загрузка отменяется, как в последней строке таблицы (`! Cannot load saved game <сейв>: its slot <слот> (provider '<id>') is not declared in this run - ...`).

Ключи `gw/slots/<слот>` и `gw/game/level_pack*` при записи сейва пишет движок поверх того, что записали Lua и плагины: заменённый скрипт базы их не потеряет. Версия провайдера записывается, но при загрузке не сверяется. Слоты без `save_bound` в сейв не попадают: сейв грузится с любым провайдером. Слот `world` хранится ключами пака (см. "[Паки локаций](../location_packs/#пак-и-сейвы)").

## Сообщения в логе

| Строка | Что значит |
|---|---|
| `* [slots] N slot(s), N provider(s) from addons, N addon(s) with content (mounted at the first frame ...)` | итог при запуске |
| `* [slots] applying the content: world 'a' -> 'b'`, `* [slots]   <слот>: 'a' -> 'b'` | смена набора; `applying the content of the start: ...` — монтирование контента на старте (при запуске до создания главного меню или перед уровнем из командной строки) |
| `* [slots] the content is applied, X sec` | смена закончена |
| `! [slots] <слот>: the set of '<id>' cannot be mounted, core is active` | набор не смонтировался, в этом запуске у слота `core` |
| `! [slots] <слот>: the required plugin of '<id>' did not load in this run, core is active` | у провайдера упал обязательный плагин, в этом запуске у слота `core` |
| `~ [slots] <слот>: the choice '<id>' is kept for the next start` | после одной из двух строк выше: откат к `core` — только на этот запуск, выбор игрока в `[slots]` не меняется, следующий запуск пробует провайдера снова. Так же для пака локаций: `~ [level_pack] the choice '<id>' is kept for the next start (g_level_pack), '<id>' is active in this run` |
| `~ [slots] addon '<id>' does not work (addon_list), its slot providers are left out` | аддон не `active` |
| `! [slots] select: no slot '<слот>'`, `select: slot <слот> has no provider '<id>'`, `select <слот> = <провайдер>: a slot bound to the save, only in the main menu, without a game`, `select ...: its required plugin did not load in this run` | ошибка `slot_select`: нет слота или провайдера, слот `save_bound` во время игры, не загрузился обязательный плагин провайдера |
| `! [slots] select <слот> = <провайдер>: appdata/addons.ltx is not written (see above): the next start keeps its choice` | выбор не записан (файл только для чтения или занят), строкой выше — причина: слот `menu` меняется только в этом запуске, слот `restart` не выбирается |
| `~ [slots] appdata/addons.ltx [slots] <слот>: no such slot, ignored` | в `[slots]` неизвестный слот |
| `~ [slots] appdata/addons.ltx [slots] world = ...` | `world` в `[slots]` не выбирается, см. "[Паки локаций](../location_packs/)" |
| `* [slots] live: <слот> 'a' -> 'b'`, `* [slots] live switch applied, X sec` | живая смена слота (`apply = live`) прошла: слои пересобраны, интерфейс построен заново. Потом Lua получает `gw_slots.on_slots_live_applied` (нет такой функции — `~ [slots] Lua function gw_slots.on_slots_live_applied not found`) |
| `- [slots] <слот> = <провайдер>: switches at the next frame` | выбор живого слота принят, смена на следующем кадре (в меню или в игре) |
| `- [slots] <слот> = <провайдер>: takes effect when the game is left for the main menu` | выбор во время игры отложен до главного меню (см. "[Живая смена слота и выбор во время игры](#живая-смена-слота-и-выбор-во-время-игры)") |
| `- [slots] <слот> = <провайдер>: the switch chosen during the game` | игрок вышел в главное меню: отложенный выбор пошёл как обычная смена в меню (с перезапуском Lua) |
| `~ [addon:<id>] [slot.<слот>]: the set is not UI only (<причина>), it switches in the main menu only, not during a game` | провайдер живого слота не участвует в живой смене (`live_ok = false`); причина: `[slot.*] entry`, `a plugin`, `[lua] entry`, `the folder is not read: ...` или первый файл набора вне `configs\ui\`, `textures\ui\`, `textures\map\` |
| `! [slots] live: the set of '<id>' (<слот>) is not mounted, core is active` | набор не смонтировался при живой смене, у слота `core` |
| `! [slots] live: the layer group '<группа>' did not mount again, the switch is undone`, затем `* [slots] live switch undone, X sec` | слой, который не входит в сменяемые наборы (пак, его записываемая папка, общий контент аддона), не смонтировался заново: стек слоёв вернулся к прежнему, живая смена отменена, выбор ждёт главного меню (`~ [slots] <слот> = <провайдер>: cannot switch during a game, ...`) |
| `~ [slots] <слот> = <провайдер>: cannot switch during a game, it waits for the main menu` | страховка: заявка на живую смену не прошла проверку в момент применения, смена ждёт главного меню |
| `~ [slots] configs\misc\slots\slots.ltx: [<слот>] apply = ... (menu, restart, live), taken as menu` | в `slots.ltx` неизвестное значение `apply` |
