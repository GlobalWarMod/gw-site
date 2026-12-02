---
title: "Как сделать: свой отладочный инструмент на ImGui"
description: "Аддон добавляет своё окно в игровой редактор (F10, меню «Аддоны»): список объектов вокруг актора, панель настройки параметров на лету, просмотр состояния своей механики. Окно…"
sidebar:
  label: "Свой отладочный инструмент на ImGui"
  order: 85
importedUpdated: 2026-11-18
---

Аддон добавляет своё окно в игровой редактор (F10, меню «Аддоны»): список объектов вокруг актора, панель настройки параметров на лету, просмотр состояния своей механики. Окно рисуется функциями ImGui (`ui.Button`, `ui.SliderFloat`, `ui.BeginTable`...), рамку окна, его позицию и размер ведёт движок. Справочник — "[ImGui-инструменты](../../lua_api/#imgui-инструменты)", все функции и правила `ui` — "[Функции ui](../../lua_api/#функции-ui)". Готовый пример со всеми группами виджетов — тест-аддон `GlobalWar\addons\tests\test_imgui_tools`.

## Когда ImGui-инструмент, а когда своё окно или HUD?

| Нужно | Что взять |
|---|---|
| Окно для автора и тестера: отладка, просмотр, настройка на лету; таблицы, деревья, слайдеры без вёрстки XML | ImGui-инструмент (эта страница) |
| Окно для игрока в стиле игры (торговля, диалог, своё меню) | своё окно `CUIScriptWnd` — "[Свои окна и вкладки](../ui_windows/)" |
| Значок или текст поверх экрана во время игры | HUD-виджет `addons.register_hud_widget` — там же |

ImGui-окно видно, только пока открыт редактор (F10). Пока он в режиме `full`, мышь и клавиатура у редактора, а не у игры (актор стоит, но игра без паузы).

## Как сделать окно «Объекты рядом»?

Инструмент: онлайн-объекты вокруг актора с фильтром по секции, таблица с выбором строки и кнопка «аптечку в рюкзак».

```lua
-- gamedata\scripts\my_debug_main.script  (addon.ltx: [lua] entry = my_debug_main)
-- Инструмент «Объекты рядом»: онлайн-объекты вокруг актора с фильтром по секции и кнопкой «аптечку в рюкзак».

-- Состояние живёт в модуле, а не в draw: draw зовётся каждый кадр, и его локальные переменные живут один кадр.
-- Всё, что должно пережить кадр (значения полей, выбранная строка, снимок списка), храним здесь.
local radius = 30        -- радиус поиска, м
local filter = ""        -- подстрока секции; "" - все
local rows = {}          -- снимок объектов: собираем по кнопке или после изменения радиуса, а не каждый кадр
local selected = nil     -- id выбранного объекта

-- Строки перевода (st_my_debug_*) лежат в gamedata\configs\text\rus|eng\st_my_debug.xml: тексты интерфейса -
-- только через id строк, а не литералами в скрипте
local function tr(id)
  return game.translate_string(id)
end

-- Проход по онлайн-объектам дорогой (level.objects_in_radius проходит все объекты уровня): только по запросу.
-- Фильтр по секции сюда не входит - его применяем к снимку в draw, это дёшево и работает на каждый символ
local function refresh()
  rows = {}
  local pos = db.actor:position()
  -- -1 - любой класс объекта; ближние идут первыми
  for _, obj in ipairs(level.objects_in_radius(pos, radius, -1)) do
    rows[#rows + 1] = {id = obj:id(), section = obj:section(), dist = obj:position():distance_to(pos)}
  end
end

-- draw(ui, tool): ui - функции ImGui (работают только внутри draw), tool - постоянная таблица инструмента.
-- Окно (Begin/End) уже открыл движок: здесь только содержимое
local function draw(ui, tool)
  -- Инструмент можно открыть и в главном меню: актора там нет
  if not tool.in_game then
    ui.TextDisabled(tr("st_my_debug_no_game"))
    return
  end
  -- Первый кадр после открытия окна - сразу заполнить список
  if tool.first then
    refresh()
  end

  -- Слайдер возвращает новое значение и признак «изменилось»: значение присваиваем сразу.
  -- "##radius" - скрытая часть метки: видна только часть до ##, а ID виджета не меняется со сменой языка
  radius = ui.SliderInt(tr("st_my_debug_radius") .. "##radius", radius, 5, 200)
  -- Пока ползунок тянут, значение меняется каждый кадр; список собираем, когда его отпустили
  if ui.IsItemDeactivatedAfterEdit() then
    refresh()
  end
  -- Поле ввода: 64 - сколько байт может быть в тексте (кириллица - 2 байта на букву).
  -- Пока текст не изменился, возвращается та же строка - новая не создаётся
  filter = ui.InputTextWithHint("##filter", tr("st_my_debug_filter"), filter, 64)
  ui.SameLine() -- кнопка - на той же строке, справа от поля
  if ui.Button(tr("st_my_debug_refresh") .. "##refresh") then
    refresh()
  end

  -- Таблица: BeginTable вернёт false, если таблица не видна (окно свёрнуто, прокручено) - тогда EndTable не зовём.
  -- Это правило ImGui; нарушение движок не пропустит (ошибка Lua или закрытие пары с предупреждением в логе).
  -- ScrollY с высотой 240 - своя прокрутка у таблицы, строка заголовков остаётся на месте (TableSetupScrollFreeze)
  local flags = bit.bor(ui.TableFlags.Borders, ui.TableFlags.RowBg, ui.TableFlags.ScrollY)
  if ui.BeginTable("objects", 3, flags, 0, 240) then
    -- Столбцы описываются до первой строки; ширина 60 делает столбец фиксированным
    ui.TableSetupColumn("id", ui.TableColumnFlags.WidthFixed, 60)
    ui.TableSetupColumn(tr("st_my_debug_section"))
    ui.TableSetupColumn(tr("st_my_debug_dist"), ui.TableColumnFlags.WidthFixed, 60)
    ui.TableSetupScrollFreeze(0, 1)
    ui.TableHeadersRow()
    for i = 1, #rows do
      local r = rows[i]
      -- string.find с true - поиск подстроки, а не шаблона Lua: "." и "-" в фильтре не ломают поиск
      if filter == "" or string.find(r.section, filter, 1, true) then
        ui.TableNextRow()
        ui.TableNextColumn()
        -- PushID делает ID уникальным, даже если тексты строк совпадают; PopID - сразу после строки
        ui.PushID(r.id)
        -- Selectable на всю строку таблицы: щелчок по любой ячейке выбирает объект
        if ui.Selectable(tostring(r.id), selected == r.id, ui.SelectableFlags.SpanAllColumns) then
          selected = r.id
        end
        ui.PopID()
        ui.TableNextColumn(); ui.Text(r.section)                  -- Text не printf: строка выводится как есть
        ui.TableNextColumn(); ui.Text(strformat("%.1f", r.dist))  -- числа форматируем в Lua
      end
    end
    ui.EndTable() -- только внутри if: BeginTable вернул true
  end

  ui.Separator()
  -- Режим light (прозрачный оверлей) ввода не принимает: кнопки там не нужны
  if tool.light then
    return
  end
  if ui.Button(tr("st_my_debug_medkit") .. "##medkit") then
    -- Действия с миром - через tool.defer: функция выполнится в начале следующего кадра,
    -- вне окна ImGui (не посреди отрисовки и не параллельно подготовке рендера)
    tool.defer(function()
      if db.actor then -- за кадр игра могла выйти в главное меню
        alife():create("medkit", db.actor:position(), db.actor:level_vertex_id(), db.actor:game_vertex_id(),
          db.actor:id())
      end
    end)
  end
  ui.SetItemTooltip(tr("st_my_debug_medkit_hint"))  -- подсказка к последней кнопке, когда на неё навели
end

function on_load(ctx)
  -- Старая сборка игры без ImGui-инструментов аддонов: функции нет - аддон работает без инструмента
  if not addons.register_imgui_tool then
    return
  end
  -- Регистрируем в on_load: Lua-состояние есть уже в главном меню, а каждое новое (загрузка, новая игра)
  -- начинается без инструментов аддонов. Владельца указывать не нужно - это аддон этого on_load,
  -- addon_reload снимет инструмент и новый on_load вернёт его (открытое окно останется открытым)
  addons.register_imgui_tool{
    id = "my_debug_objects",          -- уникальный id: начинается с "<id аддона>_" (иначе отказ "prefix")
    title = "st_my_debug_objects",    -- id строки: заголовок окна и пункт меню, переводится при смене языка
    menu = "st_my_debug_menu",        -- подменю в меню «Аддоны» (nil - подменю с именем = id аддона)
    draw = draw,                      -- обязательно; ошибка в draw закроет окно, строка в логе, игра идёт
    on_close = function(tool)         -- окно закрыли: освободить снимок, выбор сбросить
      rows = {}
      selected = nil
    end,
    size = {520, 380},                -- размер при первом открытии; дальше - как оставил игрок (imgui.ini)
    dev_only = true,                  -- отладочный инструмент: виден только с -uidbg / -dbg / -addon_debug
  }
end
```

Проверка: запустить игру с `-addon_debug` (или `-dbg`), загрузить сейв, F10 → «Аддоны» → подменю → «Объекты рядом».

## Как открывать окно своей клавишей?

Своего поля для клавиши у инструмента нет: заведите группу клавиш аддона — игрок увидит клавишу в «Управлении» и сможет её переназначить. Полный пример — "[Хоткей](../../lua_api/#хоткей)", группы клавиш — "[Как сделать: свои клавиши в «Управлении»](../key_groups/)".

```lua
-- fn действия группы клавиш: state 1 - клавиша нажата
fn = function(state)
  if state == 1 then
    local id = "my_debug_objects"
    -- show = true - заодно показать редактор (full): иначе окно откроется, но редактор останется скрытым
    addons.imgui_tool_set_open(id, not addons.imgui_tool_is_open(id), {show = true})
  end
end
```

Пока редактор в `full`, клавиатура у него — закрыть окно в `full` можно крестиком, пунктом меню или F10.

## Частые ошибки

- **`End*` после `Begin*`, вернувшего `false`.** `BeginTable`, `BeginCombo`, `BeginListBox`, `BeginMenu`, `BeginMenuBar`, `BeginPopup*`, `BeginTooltip`, `BeginTabBar`, `BeginTabItem`, `TreeNode` требуют `End*` / `TreePop` **только внутри `if`**. А `BeginChild`, `BeginGroup`, `BeginDisabled`, `Push*`, `Indent` — всегда. Лишний `End*` — ошибка Lua `ui.EndTable: EndTable without BeginTable`, окно закрывается; забытый — движок закроет пару сам и напишет одно предупреждение `~ [addon:<id>] ImGui tool '<tool>': BeginChild without EndChild ...`.
- **Две кнопки с одной меткой.** ImGui различает виджеты по метке: две «OK» в одном окне — один виджет, вторая не нажимается. Добавляйте скрытую часть: `"OK##save"`, `"OK##load"`; в цикле — `ui.PushID(i)` ... `ui.PopID()`.
- **Переведённая метка без `##`.** Метка меняется со сменой языка — меняется и ID: раскрытые узлы и состояние полей сбросятся. Пишите `tr("st_...") .. "##radius"`.
- **printf в `ui.Text`.** `ui.Text("%d", n)` не форматирует (лишний аргумент пропадает, `%d` выводится как есть). Пишите `ui.Text(strformat("%d", n))`. `format` у слайдеров — одна конверсия своего типа (`"%.2f"` у `SliderFloat`, `"%d"` у `SliderInt`).
- **`ui` вне `draw`.** Вызов из `level_on_frame`, `actor_on_frame`, таймера, события или `tool.defer` — ошибка Lua `ui.<Имя>: only inside draw of an ImGui tool`. ImGui-кадр есть только внутри `draw`.
- **Тяжёлая работа в `draw`.** `draw` зовётся каждый кадр: обход объектов, чтение конфигов, поиск по `alife()` — по кнопке или после `IsItemDeactivatedAfterEdit`, результат — в снимок модуля. Время `draw` видно в `addon_perf_report` строкой `imgui:<id>` (`addon_perf 1`).
- **Изменения мира прямо в `draw`.** Спавн, удаление, телепорт, сейв, смена уровня — через `tool.defer(fn)`: `draw` идёт посреди кадра ImGui, параллельно подготовке рендера.
- **Индекс `Combo` с 0.** `current` у `ui.Combo` и `ui.ListBox` — с 1, как у массива Lua (`items[current]`), `0` — ничего не выбрано. Столбцы таблицы (`TableSetColumnIndex`) — с 0, как в ImGui.
- **Нет полосы меню.** `ui.BeginMenuBar()` возвращает `false`, если инструмент зарегистрирован без `flags = {menu_bar = true}`.
- **Буквы не кириллицы и не латиницы.** Шрифт ImGui их не содержит — вместо них пусто или `?`.
