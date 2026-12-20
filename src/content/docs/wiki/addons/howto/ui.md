---
title: "Как сделать: интерфейс"
description: "Короткие ответы про правку окон игры, кнопки меню, вкладки ПДА и настроек. Свои окна, HUD, вкладка редактора фракций и панель в окне подробностей «Оформления» — \"Как сделать:…"
sidebar:
  label: "Интерфейс"
  order: 83
importedUpdated: 2026-11-23
---

Короткие ответы про правку окон игры, кнопки меню, вкладки ПДА и настроек. Свои окна, HUD, вкладка редактора фракций и панель в окне подробностей «Оформления» — "[Как сделать: свои окна и вкладки](../ui_windows/)". Отладочное окно аддона в редакторе F10 (ImGui) — "[Как сделать: свой отладочный инструмент на ImGui](../imgui_tools/)".

## Как поменять положение, текстуру или шрифт элемента окна, не копируя XML?

Положите рядом с XML окна патч XMLOverride `mod_<имя файла>_<id аддона>.xml`: в нём только путь до узла и сам узел с `override="replace"`. `replace` пишет узел целиком, со всеми детьми; чтобы поменять один атрибут (подпись, размер), — `override="modify"`: остальные атрибуты и дети узла остаются ("[Патчи XML](../../patches/)").

```xml
<!-- gamedata\configs\ui\mod_ui_mm_main_my_menu.xml -->
<!-- патч configs\ui\ui_mm_main.xml (меню из игры, 4:3) -->
<!-- корень - как у файла-цели -->
<w>
    <!-- узел заменяется целиком: координаты, шрифт и цвет - новые -->
    <static_version x="14" y="20" override="replace">
        <text align="l" font="letterica18" r="200" g="200" b="120"
              complex_mode="0"/>
    </static_version>
</w>
```

```xml
<!-- gamedata\configs\ui\mod_ui_mm_main_16_my_menu.xml -->
<!-- тот же патч для 16:9 (ui_mm_main_16.xml) -->
<w>
    <static_version x="14" y="20" override="replace">
        <text align="l" font="letterica18" r="200" g="200" b="120"
              complex_mode="0"/>
    </static_version>
</w>
```

- Узел ищется по тегу и атрибуту `id` (или `name`); узел без `override` — только «спуск» по пути. Кроме `replace` есть `add` (дописать узел) и `remove` (удалить).
- Текстура элемента меняется так же: `replace` узла с другим `<texture>`. Стартовое меню (плитки) строится из другого файла — `gw_main_tiles.xml`.
- В логе — `* [addon:my_menu] ...mod_ui_mm_main_my_menu.xml patches ...ui_mm_main.xml`; `no node` — путь не совпал. Правки XML видны после перезапуска игры.

Подробнее: [XMLOverride: патчи XML](../../patches/#xmloverride-патчи-xml).

## Почему правка XML видна только в 4:3 (или только в 16:9)?

У многих окон два файла: `<окно>.xml` и `<окно>_16.xml`. В широком экране игра берёт `_16`, если он есть, иначе обычный. Патч `mod_ui_mm_main_*.xml` действует только на `ui_mm_main.xml` — для `ui_mm_main_16.xml` нужен свой `mod_ui_mm_main_16_*.xml`.

- Перед правкой проверьте, есть ли у окна `_16`-двойник, и патчите оба.
- Своему XML (окно аддона) двойник нужен, только если раскладка в 16:9 другая: без `my_window_16.xml` игра возьмёт `my_window.xml`.

Подробнее: [XMLOverride: варианты 16:9](../../patches/#xmloverride-патчи-xml).

## Как заменить картинку интерфейса?

Положите текстуру с тем же путём, что у базовой: `gamedata\textures\ui\<имя>.dds`. Если картинка — кусок атласа (`ui\textures_descr\*.xml`), можно переопределить его описание файлом описаний аддона или патчем `mod_<файл>_<id>.xml` рядом с ним.

```
my_ui\
  addon.ltx                                [addon]: id, version, type = ui
                                           (api_min не нужен - нет кода)
  gamedata\textures\ui\gw_menu\canvas.dds  фон главного меню; путь как у базы -
                                           игра берёт файл аддона
```

- Какой слой сейчас отдаёт файл — консоль `addon_resource textures\ui\gw_menu\canvas.dds`.
- Замена файла целиком конфликтует с другими аддонами, которые меняют тот же файл: побеждает нижний в порядке аддонов.

Подробнее: [Рецепт 1. Замена текстуры](../../recipes/#рецепт-1-замена-текстуры), [Таблицы строк](../../patches/#таблицы-строк) (описания UI-текстур).

## Как добавить свой текст или поменять текст базы?

Весь текст для игрока — id строк из таблиц `gamedata\configs\text\<язык>\` аддона; строка с id базы в вашей таблице заменяет текст базы. В XML окна id пишут прямо в `<text>` (движок переводит его сам), в Lua — `game.translate_string("st_my_ui_hello")`. Текст строкой в скрипт или UI XML не пишите: игрок с другим языком увидит его как есть.

Подробнее: "[Как добавить свои строки перевода?](../configs_strings/#как-добавить-свои-строки-перевода)", "[Как изменить строку базы?](../configs_strings/#как-изменить-строку-базы)".

## Почему вместо текста виден его id?

Строки с таким id нет в текущем языке. Проверьте: файл лежит в `configs\text\rus\` (и `eng\`), корень `<string_table>`, id совпадает символ в символ, файл в UTF-8. Строки читаются при запуске — после правки перезапустите игру.

- Подписи опций берутся по правилу `ui_mm_<id опции>` и `ui_mm_<id опции>_hint`, пункты списка — `ui_mm_list_<id>_item_<значение>`: без этих строк игрок видит id (см. ниже).

Подробнее: [Таблицы строк](../../patches/#таблицы-строк).

## Как добавить кнопку в главное меню?

Зарегистрируйте кнопку в `on_load` точки входа: кнопка появится колонкой в главном меню. В каком меню — выбирает поле `menu`: `"start"` — стартовое меню (до загрузки сейва или новой игры), `"game"` — меню из игры (Esc), `"both"` или без поля — в обоих.

```lua
-- gamedata\scripts\my_ui_main.script
-- addon.ltx: [addon] ... api_min = 0.1.0, [lua] entry = my_ui_main
function on_load(ctx)
  -- Кнопка только в меню из игры (Esc): например, окно со статистикой
  -- текущей партии - в стартовом меню её нечего показывать.
  addons.register_menu_button{
    id       = "my_ui_stats",        -- уникальный id кнопки
    caption  = "st_my_ui_stats",     -- id строки подписи
    order    = 200,                  -- место в колонке: меньше - выше
    menu     = "game",               -- "start" | "game" | "both" (по умолчанию)
    -- menu (аргумент) - окно главного меню; menu.tile_menu == true -
    -- стартовое меню, иначе меню из игры
    on_click = function(menu)
      utils.debug("[addon:%s] the stats button is pressed", ctx.id)
    end
  }

  -- Кнопка только в стартовом меню: например, настройка, которую можно
  -- менять только до начала партии.
  addons.register_menu_button{
    id       = "my_ui_setup",
    caption  = "st_my_ui_setup",
    order    = 210,
    menu     = "start",
    on_click = function(menu)
      utils.debug("[addon:%s] the setup button is pressed", ctx.id)
    end
  }

  -- Кнопка в обоих меню (поле menu не задано), но видна по условию:
  -- visible проверяется при каждом показе меню.
  addons.register_menu_button{
    id       = "my_ui_help",
    caption  = "st_my_ui_help",
    order    = 220,
    on_click = function(menu)
      utils.debug("[addon:%s] the help button is pressed", ctx.id)
    end,
    -- необязательно: false - кнопка спрятана в этот показ меню;
    -- здесь - по галочке аддона из addons.options.register
    visible  = function(menu)
      return addons.options.get("my_ui:my_ui_show_help") ~= false
    end
  }
end
```

- `menu` выбирает меню, `visible` — показ внутри меню. Кнопка, которой нет в текущем меню, не оставляет пустого места в колонке и не листается стрелками.
- Неверный `menu` (например, `"main"`) — отказ: `register_menu_button` вернёт `false`, в логе `field [menu] must be "start", "game", "both" or a list of them`.
- Ошибка в `on_click` или `visible` не роняет меню: строка `! [addon:my_ui] menu button 'my_ui_help' ... failed:` в логе, `visible` с ошибкой прячет кнопку.
- Кнопка, зарегистрированная позже `on_load`, появится в следующем окне меню.

Подробнее: [Кнопки главного меню](../../lua_api/#кнопки-главного-меню).

## Как добавить вкладку в ПДА?

`addons.register_pda_tab` со своим окном (`CUIScriptWnd`). `create` вызывается при каждом открытии вкладки — окно создайте один раз и держите.

```lua
-- gamedata\scripts\my_pda_main.script
class "my_pda_tab_wnd"(CUIScriptWnd)

function my_pda_tab_wnd:__init()
  super()
  -- окно во весь экран (координаты UI - 1024x768)
  self:SetWndRect(Frect():set(0, 0, 1024, 768))
  local xml = CScriptXmlInit()
  -- здесь шаблоны базы; своё - configs\ui\my_pda.xml
  xml:ParseFile("pda_radio.xml")
  xml:InitFrame("frame1", self)
  local caption = xml:InitStatic("frame2:caption", self)
  -- текст - через id строки
  caption:TextControl():SetText(game.translate_string("st_my_pda_text"))
end

local tab_wnd = nil

function on_load(ctx)
  addons.register_pda_tab{
    id      = "my_pda_tab",         -- id вкладки
    caption = "st_my_pda_tab",      -- подпись кнопки (id строки)
    order   = 650,                  -- место среди вкладок; у базовых 100...800
    create  = function(pda_wnd, id)
      tab_wnd = tab_wnd or my_pda_tab_wnd()
      return tab_wnd
    end
  }
end
```

- Число вкладок аддонов не ограничено: если они не помещаются в ряд, в ряду появляются стрелки листания.
- Открыть ПДА на своей вкладке из кода — `addons.pda_open_tab("my_pda_tab")`.

Подробнее: [Вкладки ПДА](../../lua_api/#вкладки-пда); образец — `GlobalWar\addons\tests\test_entry`.

## Как добавить свою вкладку настроек с опциями?

Вкладка — `addons.options.register_tab`, строки — `addons.options.register`. Подписи берутся из строк `ui_mm_<id>` / `ui_mm_<id>_hint`, значения хранятся в `axr_options.ltx`, секция `[<id аддона>]`.

```lua
function on_load(ctx)
  addons.options.register_tab{
    id = "my_hud", caption = "st_my_hud_tab", order = 900
  }

  -- галочка: значение true / false (в ltx - ключ enable_my_hud_enabled)
  addons.options.register("my_hud", {
    id = "my_hud_enabled", typ = "check", default = true
  })
  -- ползунок: число от min до max; value_display - показывать число справа
  addons.options.register("my_hud", {
    id = "my_hud_scale", typ = "track", default = 100, min = 50, max = 200,
    value_display = true
  })
  -- выпадающий список: значение - строка из list;
  -- подписи пунктов - ui_mm_list_my_hud_pos_item_<значение>
  addons.options.register("my_hud", {
    id = "my_hud_pos", typ = "list", default = "top", list = {"top", "bottom"}
  })
  -- поле ввода: значение - строка
  addons.options.register("my_hud", {
    id = "my_hud_title", typ = "input", default = ""
  })
end
```

```xml
<!-- gamedata\configs\text\rus\st_my_hud.xml (фрагмент): -->
<!-- подпись и подсказка на каждую строку, пункты списка -->
<string id="st_my_hud_tab">
    <text>Мой HUD</text>
</string>
<string id="ui_mm_my_hud_enabled">
    <text>Показывать HUD</text>
</string>
<string id="ui_mm_my_hud_enabled_hint">
    <text>Включает панель аддона</text>
</string>
<string id="ui_mm_list_my_hud_pos_item_top">
    <text>Сверху</text>
</string>
<string id="ui_mm_list_my_hud_pos_item_bottom">
    <text>Снизу</text>
</string>
```

- Давайте опциям id с префиксом `<id аддона>_`: так они не совпадут с опциями базы.
- Вкладок аддонов может быть сколько угодно (не поместившиеся листаются), но лучше одна вкладка на аддон.
- Строка без `default` в ltx не пишется и колбэков не получает.

Подробнее: [Опции окна настроек](../../lua_api/#опции-окна-настроек); образец — аддон [`gwd_quests`](https://github.com/Global-War-Addons/gwd_quests) (`addons_gwd\gwd_quests`: вкладка — в `gwd_quests_main.script`, опции — в `gwd_quests_hunt.script`).

## Как прочитать значение опции в Lua и узнать, что игрок его поменял?

Читайте `addons.options.get("<вкладка>:<опция>")` в момент, когда значение нужно, — так смена в настройках подхватится сама. Если реагировать нужно сразу, повесьте колбэк на строку: у `check` — `on_check`, у `track` и `input` — `on_change`, у `list` — `on_list_item_select`.

```lua
-- В момент использования: значение по умолчанию берётся из регистрации
local function hud_enabled()
  return addons.options.get("my_hud:my_hud_enabled")
end

function on_load(ctx)
  -- та же строка, что в примере выше, с колбэком
  -- (повторная регистрация "my_hud:my_hud_scale" - отказ)
  addons.options.register("my_hud", {
    id = "my_hud_scale", typ = "track", default = 100, min = 50, max = 200,
    -- fn(handler, ctrl, t): ползунок сдвинули в окне настроек
    -- (значение ещё не применено)
    on_change = function(handler, ctrl, t)
      utils.debug("[addon:my_hud] scale moved")
    end
  })
end
```

- Значения пишутся в `axr_options.ltx` по кнопке «Применить»; событие «Применить» целиком — `opt_menu_on_accept`.
- Колбэк чужого типа (например `on_change` у `check`) молча не вызывается.

Узнать о новом значении уже после записи — событие `addon_option_changed(key, new, old)`: приходит по «Применить» в окне настроек и после `addons.options.set`, одно на опцию и только если значение правда изменилось. Колбэки строки (`on_change` и др.) при `addons.options.set` не зовутся — слушайте событие.

```lua
function on_game_start()
  RegisterScriptCallback("addon_option_changed", function(key, new, old)
    -- key - "<вкладка>:<опция>"; чужие опции пропускаем
    if key == "my_hud:my_hud_scale" then
      -- в логе (с -logs): [addon:my_hud] scale 100 -> 150
      utils.debug("[addon:my_hud] scale %s -> %s", tostring(old), tostring(new))
    end
  end)
end

-- записать значение из кода (как окно по «Применить»):
-- true или false и причина: "unknown" (нет опции), "custom" (у строки
-- свой get_value), "no_cvar" (нет консольной переменной), "bad_value"
local ok, why = addons.options.set("my_hud:my_hud_scale", 150)
```

Подробнее: [Опции окна настроек](../../lua_api/#опции-окна-настроек).

## Как добавить опцию в существующую вкладку или поменять чужую опцию?

Первый аргумент `register` — id вкладки базы (`"gameplay"`); место — `opts.after` / `opts.before`. Чужую строку меняет `addons.options.patch`: поля заменяются, колбэки встают в цепочку после базовых.

```lua
function on_load(ctx)
  -- своя галочка во вкладке «Геймплей»; без after / before - в конец вкладки
  addons.options.register("gameplay", {
    id = "my_hud_hardcore", typ = "check", default = false
  })
  -- ползунок базы «размер иконок смартов» доходит до 80 вместо 50
  addons.options.patch("interface:pda_smart_icons_size", { max = 80 })
end
```

- Если у вкладки базы (`video`, `controls`, `interface` ...) уже есть строка с таким id, опция отклоняется: в логе `option [...] is refused: the base tab [...] has a row with this id`. Давайте id с префиксом аддона.

Подробнее: [Опции окна настроек](../../lua_api/#опции-окна-настроек); образец — `GlobalWar\addons\tests\test_hooks`.

## Как заменить главное меню (или другое окно) целиком?

Объявите в `addon.ltx` провайдера `[slot.ui.main_menu]` для меню или аналогичную секцию для `ui.pda`, `ui.hud`, `ui.minimap`, `ui.inventory`. Игра подключает набор `slots\<слот>\gamedata\`, пока игрок выбирает этот вариант в «Настройки → Оформление». Для общего фона независимо от меню есть [ui.background](../../slots/#общая-подложка-меню). Чтобы сдвинуть отдельную кнопку, достаточно патча XMLOverride.

Чтобы предложить вариант оформления без замены окна, задайте правила для его элементов в `gw_theme.ltx`. В собственном окне задайте `theme_id` экрану и контролам, чтобы провайдер темы мог обратиться к ним по ключам. [Слот ui.theme](../../slots/#тема-интерфейса-gw_ui), [ключи окон и элементов](../../slots/#ключи-окон-и-элементов), [параметры темы](../../lua_api/#темы-ui-кита)

Подробнее: [Как сделать своё главное меню](../slots_alternatives/#как-сделать-своё-главное-меню), [какой слот взять для ПДА, HUD, инвентаря](../slots_alternatives/#какой-слот-взять-для-пда-hud-инвентаря), [Слоты: провайдер слота](../../slots/#провайдер-слота), [каталог слотов](../../slots/#каталог-слотов); образец — `GlobalWar\addons\tests\test_slot`.
