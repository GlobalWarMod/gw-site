---
title: "Plugin API: ImGui-инструменты"
description: "Группа imgui: своё окно плагина в меню «Аддоны» игрового редактора (F10). Плагин регистрирует инструмент, движок показывает его пункт в меню и, пока окно открыто, каждый кадр…"
sidebar:
  label: "Инструменты ImGui"
  order: 70
importedUpdated: 2026-11-20
---

Группа `imgui`: своё окно плагина в меню «Аддоны» игрового редактора (F10). Плагин регистрирует инструмент, движок показывает его пункт в меню и, пока окно открыто, каждый кадр зовёт функцию `draw` плагина. Внутри `draw` плагин рисует содержимое окна виджетами ImGui через таблицу функций движка `GwpImGuiApi`.

- Своей копии ImGui плагину не нужно, заголовки ImGui тоже: таблица `GwpImGuiApi` — стабильный C-интерфейс GW, а не ABI ImGui. Обновление ImGui в движке плагин не ломает.
- Флаги виджетов — свои константы GW (`GWP_IMGUI_TABLE_BORDERS`), движок переводит их в флаги ImGui.
- Lua-аддоны получают то же через `addons.register_imgui_tool` — "[ImGui-инструменты](../../../addons/lua_api/#imgui-инструменты)". Меню, сохранение окон, лимиты и правила ошибок общие: инструменты Lua и плагинов живут в одном реестре и одном меню.
- Нативного режима (свой ImGui плагина на контексте движка) в этой версии нет: только таблица `GwpImGuiApi`.

План: `plans/addons_api_support/20-imgui-addon-tools.md`, этап 4. Тест-плагин: `GlobalWar/addons/tests/test_imgui_plugin` (сборка и шаги — `addons/tests/README.md`).

## Кратко

| Функция `GwpEngineApi` | Помощник `gwp::Plugin` | Поток | Что делает |
|---|---|---|---|
| `imgui_tool_register(self, desc)` | `imgui_tool_register(tool, options)` | главный | добавить окно в меню «Аддоны» |
| `imgui_tool_unregister(self, id)` | `imgui_tool_unregister(id)` | главный | убрать свой инструмент (открытое окно получает `on_close`) |
| `imgui_tool_set_open(self, id, open, flags)` | `imgui_tool_set_open(id, open, show_editor)` | главный | открыть или закрыть окно любого инструмента |
| `imgui_tool_is_open(self, id)` | `imgui_tool_is_open(id)` | главный | открыто ли окно |
| — | `has_imgui_tools()` | любой | есть ли группа в движке |

C++-классы `gwp.hpp`: `gwp::ImGuiTool` (окно: `draw`, `on_open`, `on_close`), `gwp::ImGuiToolOptions` (поля регистрации), `gwp::Ui` (обёртка `GwpImGuiApi`), `gwp::UiScope` (RAII-конец пары `Begin*`/`End*`), `gwp::UiVec2`.

## Проверка наличия

Группа — шаг Plugin API **без повышения версии**: движок `0.1.0` может быть собран и без неё. `api_min` этот шаг не выражает, поэтому проверяйте функцию в таблице:

```cpp
// Есть ли ImGui-инструменты в этой сборке движка: сравнивает размер таблицы движка со смещением поля.
// Шаг атомарный: есть imgui_tool_register - есть все четыре функции и вся таблица GwpImGuiApi версии 0.1.
if (GWP_API_HAS(api(), imgui_tool_register))
    register_my_tools();
// В классе-наследнике gwp::Plugin то же самое: has_imgui_tools(); помощники imgui_tool_* сами отвечают
// GWP_ERROR_NOT_SUPPORTED (is_open - false) на движке без группы.
```

Таблица виджетов растёт дописыванием в конец, у неё свой размер. Функцию, добавленную позже версии 0.1, проверяйте макросом `GWP_IMGUI_HAS(ui, поле)` — аналогом `GWP_API_HAS`. Все функции первой версии (до `begin_disabled` / `end_disabled`) есть всегда, когда есть `imgui_tool_register`. Дописаны позже: `set_clipboard_text` (2026-11-18) — `GWP_IMGUI_HAS(ui, set_clipboard_text)`.

## Регистрация: GwpImGuiToolDesc

```c
GwpImGuiToolDesc desc = {0};        /* обнулить: незаданные поля и reserved - 0 */
desc.size = sizeof(desc);           /* размер структуры плагина: движок читает свою версию полей */
desc.id = "my_addon_tool";          /* id инструмента */
desc.title = "st_my_addon_tool";    /* id строки перевода или готовый текст */
desc.draw = &my_draw;               /* содержимое окна, обязательно */
desc.user = &my_state;              /* вернётся первым аргументом draw / on_open / on_close */
api->imgui_tool_register(self, &desc);
```

| Поле | Что значит |
|---|---|
| `size` | `sizeof(GwpImGuiToolDesc)` плагина; меньше структуры версии 0.1 — отказ |
| `flags` | `GWP_IMGUI_TOOL_DEV_ONLY` — пункт виден только с `-uidbg` / `-dbg` / `-addon_debug`; `GWP_IMGUI_TOOL_HIDE_IN_LIGHT` — не рисовать в режиме `light`; `GWP_IMGUI_TOOL_NO_SAVE_OPEN` — не запоминать «открыто» в `imgui.ini` |
| `id` | `a-z 0-9 _ . -`, 2–63 байта, начинается с `<id аддона>_` (как переменные консоли плагина); уникален среди всех инструментов Lua и плагинов |
| `title` | заголовок окна и пункт меню: id строки или текст, до 127 байт; `NULL` — `id` |
| `menu` | подменю в «Аддоны», уровни через `/` (`"Мой аддон/Отладка"`), до 3 уровней и 127 байт; каждый уровень — id строки или текст; `NULL` — id аддона |
| `tooltip` | подсказка пункта меню: id строки или текст, до 511 байт; `NULL` — нет |
| `draw` | `void draw(void* user, const GwpImGuiApi* ui, const GwpImGuiFrame* frame)`, обязательно |
| `on_open` | окно открылось (меню, `imgui_tool_set_open`, флаг из `imgui.ini`): перед первым `draw`; `NULL` — нет |
| `on_close` | окно закрылось (крестик, меню, `imgui_tool_set_open(0)`, `imgui_tool_unregister`); `NULL` — нет |
| `user` | указатель плагина для колбэков |
| `window_flags` | `GWP_IMGUI_WINDOW_*`: `AUTO_RESIZE`, `NO_RESIZE`, `NO_COLLAPSE`, `NO_SCROLLBAR`, `HORIZONTAL_SCROLLBAR`, `MENU_BAR` (полоса меню окна для `begin_menu_bar`) |
| `order` | порядок внутри подменю: меньший выше, при равенстве — по заголовку |
| `size_w`, `size_h` | размер при первом открытии (дальше — как оставил игрок, `imgui.ini`); `0` — авто |
| `pos_x`, `pos_y` | позиция при первом открытии; `(0, 0)` — решает ImGui |
| `min_w`, `min_h` | наименьший размер; `0` — нет |
| `reserved[2]` | `0` |

- Строки копируются: после возврата буферы можно освободить.
- `title`, `menu` и `tooltip` переводятся при показе и заново после смены языка (`g_language`). Шрифт ImGui покрывает латиницу и кириллицу; символы других письменностей показываются как `?`.
- Регистрация работает и в главном меню, до игры. Обычное место — `gwp_plugin_init` (`on_init` класса).
- До 32 инструментов на аддон (Lua-часть и плагин вместе) и 256 всего.

## Жизненный цикл

- **Когда зовётся `draw`.** Каждый кадр, пока окно открыто и редактор не скрыт: в режиме `full` (ввод у окон, игра ввода не получает, но идёт без паузы) и `light` (окна прозрачные, ввода нет; флаг кадра `GWP_IMGUI_FRAME_LIGHT`). В режиме `hidden` инструменты не вызываются и ничего не стоят. Поток — главный, это поток игровой логики; момент — кадр ImGui редактора, между `NewFrame` и `EndFrame`.
- **Окно делает движок.** `Begin` / `End` окна, его заголовок, крестик, позицию и размер ведёт движок; `draw` рисует только содержимое.
- **Где видно меню.** Меню «Аддоны» есть у всех игроков в режиме `full` редактора (F10), без `-uidbg`, если есть хотя бы один видимый инструмент. Консольная переменная `addon_imgui_tools 0` (сохраняется в `user.ltx`) прячет меню и окна всех аддонов.
- **`imgui.ini`.** Геометрию окна хранит ImGui по имени окна `<заголовок>###gw.<id аддона>.<id>`: смена языка и заголовка её не теряет. «Открыто» хранит движок: `[GWAddonTool][<id аддона>/<id>] Open=1`. Строки инструментов, которых сейчас нет (аддон выключен), не теряются.
- **Остановка плагина** (выгрузка, падение, `plugin_reload`, `addon_reload`): движок сам снимает все инструменты плагина, `on_close` при этом **не** зовётся — после `on_unload` и после падения код плагина вызывать нельзя. Флаг «открыто» остаётся: новый экземпляр после `plugin_reload` или автоперезапуска регистрирует инструмент снова — и окно снова открыто. Исключение — инструмент, в `draw` или `on_open` которого плагин упал: его флаг «открыто» сбрасывается (и в `imgui.ini`), иначе окно открылось бы само после `plugin_reload` или следующего запуска и снова уронило бы плагин. Так же закрывается окно Lua-инструмента с ошибкой в `draw`.
- **Регистрация и снятие из `draw`** и других колбэков инструментов разрешены: новый инструмент рисуется со следующего кадра, снятый освобождается после кадра.
- **Чужие инструменты.** `imgui_tool_set_open` и `imgui_tool_is_open` работают с любым инструментом (например, хоткей открывает окно другого аддона); снять можно только свой — `imgui_tool_unregister` чужого инструмента или инструмента Lua-части даёт `GWP_ERROR_ACCESS_DENIED`.
- **Время** каждого вызова `draw` видно в `addon_perf_report` (консоль `addon_perf 1`) строкой `imgui:<id>` у аддона плагина.

### GwpImGuiFrame

Второй аргумент `draw`. Заполняет движок; поле, добавленное позже, читайте, только если `frame->size` его покрывает.

| Поле | Что значит |
|---|---|
| `size` | `sizeof(GwpImGuiFrame)` движка |
| `flags` | `GWP_IMGUI_FRAME_LIGHT` — режим `light`, ввода нет; `GWP_IMGUI_FRAME_FIRST` — первый `draw` после открытия окна; `GWP_IMGUI_FRAME_IN_GAME` — уровень загружен и актор есть (иначе главное меню или загрузка) |
| `dt` | секунды реального времени с прошлого кадра |
| `reserved` | `0` |
| `id` | id инструмента |

## Таблица виджетов GwpImGuiApi

### Правила

1. **Только внутри `draw`.** Указатель `ui` действителен до возврата из `draw`. Вызов вне `draw` (из обработчика события, таймера, консольной команды, своего потока) ничего не делает и возвращает `0`; в лог — одно предупреждение на плагин: `~ [plugin:<id аддона>] GwpImGuiApi::<функция> called outside draw of an ImGui tool ...` (у таблицы нет `self`: плагин движок узнаёт по адресу вызова; вызов не из библиотеки плагина или с чужого потока — строка `~ [plugin api] ... by the module '<файл>'`, одна на модуль). Своему окну рисовать из обработчиков событий нельзя: данные собирайте в событиях, показывайте в `draw`.
2. **Текст выводится как есть.** `text`, `text_wrapped`, `label_text`, `bullet_text`, `set_tooltip` и остальные не разбирают printf-формат: строка `"%s%n"` безопасна и показывается буквально. Форматирует плагин (`snprintf`, `std::format`, `gwp::Ui::text_fmt`). Строки — UTF-8 с нулём в конце; `text_n(text, length)` берёт длину и нуля не требует.
3. **Формат числовых виджетов** (`fmt` у `slider_*`, `drag_*`, `input_float*`): ровно одно преобразование типа виджета — `%d %i %u %x %X` для целых, `%f %F %e %E %g %G` для дробных; флаги (не больше 5), ширина и точность (не больше 2 цифр каждая) разрешены, плюс любое число `%%`; до 64 байт. `NULL` — формат ImGui по умолчанию. Любой другой формат (`%s`, `%n`, два преобразования) заменяется умолчанием, в лог — одно предупреждение на инструмент.
4. **Метка — это и id виджета.** `"Текст##id"` показывает `Текст`, id считается по всей метке; `"##id"` — виджет без текста. Две кнопки с одной меткой в одном окне — один id: различайте их `##` или `push_id_*`.
5. **Пары `Begin*` / `End*`.**
   - Конец нужен **всегда**: `begin_child` / `end_child` (даже если `begin_child` вернул 0), `begin_group`, `push_id_*` / `pop_id`, `push_style_color` / `pop_style_color`, `push_style_var_*` / `pop_style_var`, `push_item_width`, `push_text_wrap_pos`, `begin_disabled`, `indent` / `unindent`.
   - Конец нужен **только после ненулевого** `begin_*`: `begin_table`, `begin_combo`, `begin_list_box`, `begin_menu`, `begin_menu_bar`, `begin_popup*`, `begin_tooltip`, `begin_item_tooltip`, `begin_tab_bar`, `begin_tab_item`, `tree_node*`.
   - `end_*` без парного `begin_*` или не в том порядке ничего не делает, в лог — одно предупреждение на инструмент (`GwpImGuiApi::end_table: EndTable without BeginTable ...`). Что `draw` оставил открытым, движок закрывает сам в обратном порядке (`~ [addon:<id>] ImGui tool '<id>': BeginChild without EndChild (1 pair(s) left open), closed by the engine (this warning is shown once)`).
   - Не больше `GWP_IMGUI_MAX_STACK_DEPTH` (64) открытых пар: `begin_*` сверх этого ничего не делает и возвращает 0.
6. **Место вызова.** `table_*` — только прямо внутри таблицы (без `begin_child` между ними), `table_setup_column` и `table_setup_scroll_freeze` — до первой строки, `begin_tab_item` — прямо внутри `begin_tab_bar`. Вызов не на месте ничего не делает, одно предупреждение.
7. **Флаги** — константы `GWP_IMGUI_*` этого заголовка (значения GW, не ImGui: движок переводит их). Неизвестные биты отбрасываются с одним предупреждением на инструмент (`GwpImGuiApi::<функция>: unknown flag bits 0x... are ignored`). Из групп, где ImGui принимает один вариант, движок оставляет младший бит (первую константу группы по порядку заголовка), остальные молча снимает: `GWP_IMGUI_TABLE_SIZING_*`, `GWP_IMGUI_TABLE_COLUMN_WIDTH_STRETCH` / `_WIDTH_FIXED`, `GWP_IMGUI_TABLE_COLUMN_INDENT_ENABLE` / `_INDENT_DISABLE`, `GWP_IMGUI_COMBO_HEIGHT_*`, `GWP_IMGUI_COLOR_DISPLAY_*`, `GWP_IMGUI_COLOR_UINT8` / `_FLOAT`, `GWP_IMGUI_COND_*`. Ещё молча снимаются: `GWP_IMGUI_COMBO_NO_ARROW_BUTTON` и `GWP_IMGUI_COMBO_WIDTH_FIT_PREVIEW` рядом с `GWP_IMGUI_COMBO_NO_PREVIEW`, `GWP_IMGUI_SLIDER_WRAP_AROUND` у `slider_*` (только для `drag_*`), `GWP_IMGUI_INPUT_PASSWORD` у `input_text_multiline`, флаги `GWP_IMGUI_HOVERED_*`, которые не подходят функции (см. таблицу значений ниже).
8. **Логика — `int`**: `0` — нет, любое другое — да. Возврат — `0` или `1`: то, что возвращает функция ImGui (`1` — нажата, изменилось, открыто).
9. **Значения** передаются указателями (`int* v`, `float* v`) и меняются на месте; `NULL`, где значение обязательно, — вызов ничего не делает, одно предупреждение.
10. **Цвета** — `uint32_t 0xAARRGGBB` (как `draw_*` группы `level`); редакторы цвета — `float[3]` / `float[4]` от 0 до 1.
11. **Лимиты.** Буфер `input_text` / `input_text_with_hint` — до `GWP_IMGUI_MAX_INPUT_TEXT` (16 КиБ), `input_text_multiline` — до `GWP_IMGUI_MAX_INPUT_TEXT_MULTILINE` (64 КиБ): больший `cap` используется до лимита. Буфер без нуля в `cap` байтах получает ноль в `cap - 1`. Пока поле ввода активно, движок не даёт `cap` вырасти выше значения момента активации (ImGui держит копию текста этого размера); поле, активированное с `READ_ONLY`, остаётся только для чтения до потери фокуса. Массивы `combo` / `list_box` — до 1024 строк (ни одной `NULL`), графики — до 4096 значений; лишнее отрезается с одним предупреждением.

### Функции

Имена и аргументы повторяют C++ ImGui в стиле snake_case (`ImGui::SliderFloat` → `slider_float`). Lua-таблица `ui` содержит тот же набор с именами ImGui (`ui.SliderFloat`).

| Группа | Функции |
|---|---|
| Раскладка | `same_line(offset_from_start_x, spacing)` (`spacing < 0` — по стилю), `new_line`, `spacing`, `separator`, `separator_text(label)`, `dummy(w, h)`, `indent(w)` / `unindent()`, `begin_group` / `end_group`, `begin_child(str_id, w, h, child_flags, window_flags)` / `end_child`, `set_next_item_width(w)`, `push_item_width(w)` / `pop_item_width`, `align_text_to_frame_padding`, `get_content_region_avail(&w, &h)`, `get_window_size(&w, &h)`, `get_cursor_pos(&x, &y)` / `set_cursor_pos(x, y)` (окно растёт только от виджетов: за курсором за содержимым ставьте `dummy`), `calc_text_size(text, wrap_width, &w, &h)`, `get_text_line_height()`, `get_frame_height()` |
| Текст | `text(text)`, `text_n(text, length)`, `text_colored(argb, text)`, `text_disabled`, `text_wrapped`, `label_text(label, text)`, `bullet_text`, `bullet`, `push_text_wrap_pos(x)` / `pop_text_wrap_pos` |
| Кнопки | `button(label, w, h)`, `small_button`, `invisible_button(str_id, w, h)` (размер больше 0), `arrow_button(str_id, GWP_IMGUI_DIR_*)`, `checkbox(label, int* v)`, `checkbox_flags(label, uint32_t* flags, flags_value)`, `radio_button(label, active)`, `progress_bar(fraction, w, h, overlay)` |
| Числа | `slider_float`, `slider_float_n` (2–4 компоненты), `slider_int`, `slider_int_n`, `slider_angle` (радианы, пределы в градусах), `drag_float`, `drag_float_n`, `drag_int`, `drag_int_n` (`v_min == v_max` — без пределов), `input_float`, `input_float_n`, `input_int`; флаги `GWP_IMGUI_SLIDER_*` (`WRAP_AROUND` — только `drag_*`), у `input_*` — `GWP_IMGUI_INPUT_*` (`ENTER_RETURNS_TRUE` у `input_float*` / `input_int` отбрасывается с предупреждением: окончание ввода — `is_item_deactivated_after_edit`) |
| Ввод текста | `input_text(label, buf, cap, flags)`, `input_text_with_hint(label, hint, buf, cap, flags)`, `input_text_multiline(label, buf, cap, w, h, flags)`; флаги `GWP_IMGUI_INPUT_*` (`ENTER_RETURNS_TRUE` — `1` только по Enter) |
| Выбор | `combo(label, int* current, items, count, popup_max_height_in_items)`, `begin_combo(label, preview, GWP_IMGUI_COMBO_*)` / `end_combo`, `selectable(label, selected, GWP_IMGUI_SELECTABLE_*, w, h)`, `list_box(label, int* current, items, count, height_in_items)`, `begin_list_box(label, w, h)` / `end_list_box` |
| Цвет | `color_edit3(label, float rgb[3], flags)`, `color_edit4(label, float rgba[4], flags)`, `color_button(desc_id, argb, flags, w, h)`; флаги `GWP_IMGUI_COLOR_*` |
| Деревья | `tree_node(label)`, `tree_node_ex(label, GWP_IMGUI_TREE_*)`, `tree_pop`, `collapsing_header(label, flags)` (без `tree_pop`), `set_next_item_open(is_open, GWP_IMGUI_COND_*)` |
| Вкладки | `begin_tab_bar(str_id, GWP_IMGUI_TAB_BAR_*)` / `end_tab_bar`, `begin_tab_item(label, int* p_open, GWP_IMGUI_TAB_ITEM_*)` / `end_tab_item` (`p_open` не `NULL` — у вкладки есть крестик) |
| Таблицы | `begin_table(str_id, columns, GWP_IMGUI_TABLE_*, outer_w, outer_h)` (1–511 колонок) / `end_table`, `table_next_row(GWP_IMGUI_TABLE_ROW_*, min_row_height)`, `table_next_column()`, `table_set_column_index(n)`, `table_setup_column(label, GWP_IMGUI_TABLE_COLUMN_*, init_width_or_weight)`, `table_setup_scroll_freeze(cols, rows)`, `table_headers_row()` |
| Графики | `plot_lines(label, values, count, values_offset, overlay, scale_min, scale_max, w, h)`, `plot_histogram(...)`; `GWP_IMGUI_AUTO_SCALE` — шкала по значениям |
| Подсказки | `set_tooltip(text)`, `set_item_tooltip(text)` (при наведении на последний виджет), `begin_tooltip` / `begin_item_tooltip` / `end_tooltip` |
| Попапы | `open_popup(str_id, flags)`, `begin_popup(str_id, window_flags)`, `begin_popup_modal(name, int* p_open, window_flags)`, `begin_popup_context_item(str_id, flags)` (правая кнопка по умолчанию, `GWP_IMGUI_POPUP_MOUSE_LEFT` / `_MIDDLE` — другая; `str_id = NULL` — id последнего виджета, у текста его нет), `end_popup`, `close_current_popup`, `is_popup_open(str_id, flags)` (`GWP_IMGUI_POPUP_ANY_POPUP_LEVEL` — попап `str_id` на любом уровне стека попапов) |
| Меню окна | `begin_menu_bar` / `end_menu_bar` (нужен `GWP_IMGUI_WINDOW_MENU_BAR`), `begin_menu(label, enabled)` / `end_menu`, `menu_item(label, shortcut, int* p_selected, enabled)` |
| Состояние | `is_item_hovered(GWP_IMGUI_HOVERED_*)`, `is_item_active`, `is_item_clicked(GWP_IMGUI_MOUSE_*)`, `is_item_edited`, `is_item_deactivated_after_edit`, `is_window_focused(GWP_IMGUI_FOCUSED_*)`, `is_window_hovered(GWP_IMGUI_HOVERED_*)`, `set_keyboard_focus_here(offset)`, `set_item_default_focus` |
| ID и стиль | `push_id_str(str)` / `push_id_int(n)` / `pop_id`, `push_style_color(GWP_IMGUI_COL_*, argb)` / `pop_style_color`, `push_style_var_float(GWP_IMGUI_STYLE_*, v)` / `push_style_var_vec2(GWP_IMGUI_STYLE_*, x, y)` / `pop_style_var`, `begin_disabled(disabled)` / `end_disabled` |
| Буфер обмена (дописано, `GWP_IMGUI_HAS(ui, set_clipboard_text)`) | `set_clipboard_text(text)` — текст UTF-8 в буфер обмена ОС, до 64 КиБ (длиннее обрезается по границе символа, предупреждение раз на инструмент); `NULL` — вызов пропущен с предупреждением. **Только запись**: функции чтения буфера нет и не будет (приватность: в буфере может быть то, что игрок скопировал в другой программе). В `gwp::Ui` — `bool set_clipboard_text(std::string_view)`: `false` — у движка нет функции, ничего не скопировано |

Не привязаны (и не будут в этой версии): `Begin` / `End` окна (делает движок), картинки и текстуры (`Image`), свои примитивы (`DrawList`), докинг и вьюпорты, шрифты, глобальный стиль, чтение буфера обмена (запись — `set_clipboard_text`), открытие URL, чтение и запись `imgui.ini`, окна ImGui вне меню «Аддоны».

### Константы

Полный список значений — в "[Полном списке API](../all/#макросы-и-константы)" и в `gwp_api.h` (раздел «ImGui tools of addons»).

| Префикс | Где |
|---|---|
| `GWP_IMGUI_FRAME_*` | `GwpImGuiFrame::flags` |
| `GWP_IMGUI_TOOL_*` | `GwpImGuiToolDesc::flags` |
| `GWP_IMGUI_SHOW_EDITOR` | флаг `imgui_tool_set_open` |
| `GWP_IMGUI_WINDOW_*` | окно инструмента, `begin_child`, `begin_popup*` |
| `GWP_IMGUI_CHILD_*` | `begin_child` |
| `GWP_IMGUI_TABLE_*`, `GWP_IMGUI_TABLE_COLUMN_*`, `GWP_IMGUI_TABLE_ROW_*` | таблицы |
| `GWP_IMGUI_TREE_*` | `tree_node_ex`, `collapsing_header` |
| `GWP_IMGUI_INPUT_*`, `GWP_IMGUI_SLIDER_*`, `GWP_IMGUI_COLOR_*` | ввод, слайдеры и drag, цвет |
| `GWP_IMGUI_SELECTABLE_*`, `GWP_IMGUI_COMBO_*` | выбор |
| `GWP_IMGUI_TAB_BAR_*`, `GWP_IMGUI_TAB_ITEM_*` | вкладки |
| `GWP_IMGUI_COND_*`, `GWP_IMGUI_DIR_*`, `GWP_IMGUI_MOUSE_*` | условие, направление стрелки, кнопка мыши |
| `GWP_IMGUI_HOVERED_*`, `GWP_IMGUI_FOCUSED_*`, `GWP_IMGUI_POPUP_*` | состояние, попапы |
| `GWP_IMGUI_COL_*`, `GWP_IMGUI_STYLE_*` | цвета и переменные стиля, которые можно менять для своих виджетов |
| `GWP_IMGUI_MAX_*`, `GWP_IMGUI_AUTO_SCALE` | лимиты и шкала графика |

#### Значения флагов

Числа — в "[Полном списке API](../all/#макросы-и-константы)"; флаги складываются через `|`, `0` — ничего.

| Где | Константы | Замечания |
|---|---|---|
| `GwpImGuiFrame::flags` | `GWP_IMGUI_FRAME_LIGHT`, `GWP_IMGUI_FRAME_FIRST`, `GWP_IMGUI_FRAME_IN_GAME` | см. "[GwpImGuiFrame](#gwpimguiframe)" |
| `GwpImGuiToolDesc::flags` | `GWP_IMGUI_TOOL_DEV_ONLY`, `GWP_IMGUI_TOOL_HIDE_IN_LIGHT`, `GWP_IMGUI_TOOL_NO_SAVE_OPEN` | см. "[Регистрация](#регистрация-gwpimguitooldesc)" |
| `imgui_tool_set_open` | `GWP_IMGUI_SHOW_EDITOR` | при открытии редактор со следующего кадра переходит в режим `full`, и окно видно |
| окно инструмента, `begin_child`, `begin_popup`, `begin_popup_modal` | `GWP_IMGUI_WINDOW_AUTO_RESIZE` (размер по содержимому), `GWP_IMGUI_WINDOW_NO_RESIZE`, `GWP_IMGUI_WINDOW_NO_COLLAPSE`, `GWP_IMGUI_WINDOW_NO_SCROLLBAR` (колесо всё равно прокручивает), `GWP_IMGUI_WINDOW_HORIZONTAL_SCROLLBAR`, `GWP_IMGUI_WINDOW_MENU_BAR` | |
| `begin_child`, аргумент `child_flags` | `GWP_IMGUI_CHILD_BORDERS` (рамка и отступы окна), `GWP_IMGUI_CHILD_ALWAYS_USE_WINDOW_PADDING` (отступы без рамки), `GWP_IMGUI_CHILD_RESIZE_X` / `_RESIZE_Y` (игрок тянет правый / нижний край), `GWP_IMGUI_CHILD_AUTO_RESIZE_X` / `_AUTO_RESIZE_Y` (ширина / высота по содержимому), `GWP_IMGUI_CHILD_FRAME_STYLE` (выглядит как рамка виджета) | |
| `begin_table` | `GWP_IMGUI_TABLE_RESIZABLE`, `_REORDERABLE`, `_HIDEABLE`, `_CONTEXT_MENU_IN_BODY`, `_ROW_BG`, `_BORDERS_INNER_H`, `_BORDERS_OUTER_H`, `_BORDERS_INNER_V`, `_BORDERS_OUTER_V`, `_NO_BORDERS_IN_BODY`, `_SIZING_FIXED_FIT`, `_SIZING_FIXED_SAME`, `_SIZING_STRETCH_PROP`, `_SIZING_STRETCH_SAME`, `_NO_HOST_EXTEND_X`, `_NO_HOST_EXTEND_Y`, `_NO_KEEP_COLUMNS_VISIBLE`, `_PRECISE_WIDTHS`, `_NO_CLIP`, `_PAD_OUTER_X`, `_NO_PAD_OUTER_X`, `_NO_PAD_INNER_X`, `_SCROLL_X`, `_SCROLL_Y`, `_HIGHLIGHT_HOVERED_COLUMN` | сокращения: `GWP_IMGUI_TABLE_BORDERS_H` / `_V` / `_INNER` / `_OUTER` / `GWP_IMGUI_TABLE_BORDERS` (все рамки). `SIZING_*` — один; `SCROLL_X` / `SCROLL_Y` требуют размер таблицы (`outer_w`, `outer_h` у `begin_table`) |
| `table_setup_column` | `GWP_IMGUI_TABLE_COLUMN_DEFAULT_HIDE`, `_WIDTH_STRETCH`, `_WIDTH_FIXED`, `_NO_RESIZE`, `_NO_REORDER`, `_NO_HIDE`, `_NO_CLIP`, `_NO_HEADER_LABEL`, `_NO_HEADER_WIDTH`, `_INDENT_ENABLE`, `_INDENT_DISABLE` | один из `WIDTH_*` и один из `INDENT_*`. `init_width_or_weight > 0` действует только вместе с `GWP_IMGUI_TABLE_SIZING_*` или `WIDTH_*` |
| `table_next_row` | `GWP_IMGUI_TABLE_ROW_HEADERS` | строка выглядит как заголовок |
| `tree_node_ex`, `collapsing_header` | `GWP_IMGUI_TREE_SELECTED`, `_FRAMED`, `_ALLOW_OVERLAP`, `_DEFAULT_OPEN`, `_OPEN_ON_DOUBLE_CLICK`, `_OPEN_ON_ARROW`, `_LEAF`, `_BULLET`, `_FRAME_PADDING`, `_SPAN_AVAIL_WIDTH`, `_SPAN_FULL_WIDTH`, `_SPAN_ALL_COLUMNS` | |
| `input_text*`, `input_float*`, `input_int` | `GWP_IMGUI_INPUT_CHARS_DECIMAL`, `_CHARS_HEXADECIMAL`, `_CHARS_SCIENTIFIC`, `_CHARS_UPPERCASE`, `_CHARS_NO_BLANK`, `_ALLOW_TAB_INPUT`, `_ENTER_RETURNS_TRUE`, `_ESCAPE_CLEARS_ALL`, `_CTRL_ENTER_FOR_NEW_LINE`, `_READ_ONLY`, `_PASSWORD`, `_AUTO_SELECT_ALL`, `_NO_UNDO_REDO` | `PASSWORD` — не для `input_text_multiline`; `ENTER_RETURNS_TRUE` — только `input_text*` |
| `slider_*`, `drag_*` | `GWP_IMGUI_SLIDER_LOGARITHMIC`, `_NO_ROUND_TO_FORMAT`, `_NO_INPUT` (без ввода текстом по Ctrl+клик), `_ALWAYS_CLAMP` (ввод текстом тоже ограничен min..max), `_WRAP_AROUND` (только `drag_*`: за max — снова min) | |
| `color_edit3`, `color_edit4`, `color_button` | `GWP_IMGUI_COLOR_NO_ALPHA`, `_NO_PICKER`, `_NO_OPTIONS`, `_NO_SMALL_PREVIEW`, `_NO_INPUTS`, `_NO_TOOLTIP`, `_NO_LABEL`, `_NO_DRAG_DROP`, `_NO_BORDER`, `_ALPHA_BAR`, `_DISPLAY_RGB`, `_DISPLAY_HSV`, `_DISPLAY_HEX`, `_UINT8`, `_FLOAT` | один `DISPLAY_*`, один из `UINT8` / `FLOAT` |
| `selectable` | `GWP_IMGUI_SELECTABLE_NO_AUTO_CLOSE_POPUPS`, `_SPAN_ALL_COLUMNS`, `_ALLOW_DOUBLE_CLICK`, `_DISABLED`, `_ALLOW_OVERLAP`, `_HIGHLIGHT` | |
| `begin_combo` | `GWP_IMGUI_COMBO_POPUP_ALIGN_LEFT`, `_HEIGHT_SMALL`, `_HEIGHT_REGULAR`, `_HEIGHT_LARGE`, `_HEIGHT_LARGEST`, `_NO_ARROW_BUTTON`, `_NO_PREVIEW`, `_WIDTH_FIT_PREVIEW` | один `HEIGHT_*`; `NO_PREVIEW` — без `NO_ARROW_BUTTON` и `WIDTH_FIT_PREVIEW` |
| `begin_tab_bar` | `GWP_IMGUI_TAB_BAR_REORDERABLE`, `_AUTO_SELECT_NEW_TABS`, `_TAB_LIST_POPUP_BUTTON`, `_NO_CLOSE_WITH_MIDDLE_MOUSE_BUTTON`, `_NO_TAB_LIST_SCROLLING_BUTTONS`, `_NO_TOOLTIP` | |
| `begin_tab_item` | `GWP_IMGUI_TAB_ITEM_UNSAVED_DOCUMENT`, `_SET_SELECTED`, `_NO_CLOSE_WITH_MIDDLE_MOUSE_BUTTON`, `_NO_TOOLTIP`, `_NO_REORDER` | |
| `set_next_item_open`, аргумент `cond` | `GWP_IMGUI_COND_ALWAYS`, `GWP_IMGUI_COND_ONCE` (раз за запуск игры), `GWP_IMGUI_COND_FIRST_USE_EVER` (когда для узла ничего не сохранено), `GWP_IMGUI_COND_APPEARING` (когда узел появился после скрытия) | одно условие; `0` — всегда |
| `arrow_button`, аргумент `dir` | `GWP_IMGUI_DIR_LEFT` (0), `GWP_IMGUI_DIR_RIGHT` (1), `GWP_IMGUI_DIR_UP` (2), `GWP_IMGUI_DIR_DOWN` (3) | значение, а не флаги |
| `is_item_clicked`, аргумент `mouse_button` | `GWP_IMGUI_MOUSE_LEFT` (0), `GWP_IMGUI_MOUSE_RIGHT` (1), `GWP_IMGUI_MOUSE_MIDDLE` (2) | значение, а не флаги |
| `is_item_hovered`, `is_window_hovered` | только окно: `GWP_IMGUI_HOVERED_CHILD_WINDOWS`, `_ROOT_WINDOW`, `_ANY_WINDOW`; виджет и окно: `_ALLOW_WHEN_BLOCKED_BY_POPUP`, `_ALLOW_WHEN_BLOCKED_BY_ACTIVE_ITEM`, `_FOR_TOOLTIP` (задержка подсказки), `_STATIONARY`; только виджет: `_ALLOW_WHEN_OVERLAPPED`, `_ALLOW_WHEN_DISABLED`, `_DELAY_SHORT`, `_DELAY_NORMAL` | флаги не своей функции молча снимаются |
| `is_window_focused` | `GWP_IMGUI_FOCUSED_CHILD_WINDOWS`, `_ROOT_WINDOW`, `_ANY_WINDOW` | |
| `open_popup`, `begin_popup_context_item`, `is_popup_open` | `GWP_IMGUI_POPUP_MOUSE_LEFT`, `_MOUSE_MIDDLE` (кнопка мыши у `begin_popup_context_item`; без них — правая), `_NO_REOPEN`, `_NO_OPEN_OVER_EXISTING_POPUP`, `_ANY_POPUP_ID` (`is_popup_open`: любой попап, `str_id` может быть `NULL`), `_ANY_POPUP_LEVEL` (`is_popup_open`: на любом уровне стека попапов) | |
| `push_style_color`, аргумент `idx` | `GWP_IMGUI_COL_TEXT` (0), `_TEXT_DISABLED`, `_WINDOW_BG`, `_CHILD_BG`, `_POPUP_BG`, `_BORDER`, `_FRAME_BG`, `_FRAME_BG_HOVERED`, `_FRAME_BG_ACTIVE`, `_CHECK_MARK`, `_SLIDER_GRAB`, `_SLIDER_GRAB_ACTIVE`, `_BUTTON`, `_BUTTON_HOVERED`, `_BUTTON_ACTIVE`, `_HEADER`, `_HEADER_HOVERED`, `_HEADER_ACTIVE`, `_SEPARATOR`, `_TAB`, `_TAB_HOVERED`, `_TAB_SELECTED`, `_PLOT_LINES`, `_PLOT_LINES_HOVERED`, `_PLOT_HISTOGRAM`, `_PLOT_HISTOGRAM_HOVERED`, `_TABLE_HEADER_BG`, `_TABLE_BORDER_STRONG`, `_TABLE_BORDER_LIGHT`, `_TABLE_ROW_BG`, `_TABLE_ROW_BG_ALT`, `_TEXT_SELECTED_BG` (31) | индексы подряд с 0; `GWP_IMGUI_COL_COUNT` (32) — их число |
| `push_style_var_float` / `push_style_var_vec2`, аргумент `idx` | число (`_float`): `GWP_IMGUI_STYLE_ALPHA`, `_DISABLED_ALPHA`, `_FRAME_ROUNDING`, `_FRAME_BORDER_SIZE`, `_INDENT_SPACING`, `_GRAB_MIN_SIZE`, `_GRAB_ROUNDING`, `_CHILD_ROUNDING`, `_CHILD_BORDER_SIZE`; пара (`_vec2`): `_WINDOW_PADDING`, `_FRAME_PADDING`, `_ITEM_SPACING`, `_ITEM_INNER_SPACING`, `_CELL_PADDING`, `_BUTTON_TEXT_ALIGN` (0..1), `_SELECTABLE_TEXT_ALIGN` (0..1) | индексы 0..15, `GWP_IMGUI_STYLE_COUNT` (16) — их число. Индекс не той функции — вызов ничего не делает, одно предупреждение |
| `plot_lines`, `plot_histogram` | `GWP_IMGUI_AUTO_SCALE` | `scale_min` / `scale_max` по значениям графика |

Лимиты `GWP_IMGUI_MAX_*`:

| Константа | Значение | Что ограничивает |
|---|---|---|
| `GWP_IMGUI_MAX_STACK_DEPTH` | 64 | открытых пар `Begin*` / `End*` за один `draw` |
| `GWP_IMGUI_MAX_INPUT_TEXT` | 16384 | байт буфера `input_text`, `input_text_with_hint` |
| `GWP_IMGUI_MAX_INPUT_TEXT_MULTILINE` | 65536 | байт буфера `input_text_multiline` |
| `GWP_IMGUI_MAX_LIST_ITEMS` | 1024 | строк `combo`, `list_box` |
| `GWP_IMGUI_MAX_PLOT_VALUES` | 4096 | значений `plot_lines`, `plot_histogram` |
| `GWP_IMGUI_MAX_FORMAT` | 64 | байт формата `fmt` у `slider_*` / `drag_*` / `input_float*` |
| `GWP_IMGUI_MAX_ID` | 63 | байт `GwpImGuiToolDesc::id` |
| `GWP_IMGUI_MAX_TITLE` | 127 | байт `title` |
| `GWP_IMGUI_MAX_MENU` | 127 | байт `menu` |
| `GWP_IMGUI_MAX_MENU_DEPTH` | 3 | уровней подменю в `menu` |
| `GWP_IMGUI_MAX_TOOLTIP` | 511 | байт `tooltip` |
| `GWP_IMGUI_MAX_TOOLS_PER_ADDON` | 32 | инструментов одного аддона (Lua-часть и плагин вместе) |
| `GWP_IMGUI_MAX_TOOLS` | 256 | инструментов всех аддонов |

## C++: gwp::ImGuiTool и gwp::Ui

- **`gwp::ImGuiTool`** — окно: переопределите `draw(gwp::Ui& ui, const GwpImGuiFrame& frame)`, при желании `on_open()` и `on_close()`. Объект должен жить, пока инструмент зарегистрирован: обычно это член класса плагина.
- **`gwp::Plugin::imgui_tool_register(tool, options)`** — регистрация; `gwp::ImGuiToolOptions` повторяет поля `GwpImGuiToolDesc` (пустые строки — `NULL`, `size` / `pos` / `min_size` — `gwp::UiVec2`). Коды — коды движка; без группы в движке — `GWP_ERROR_NOT_SUPPORTED`.
- **Исключения** из `draw`, `on_open` и `on_close` ловит `gwp::Plugin`: строка `! [plugin:<id>] ImGui tool '<id>' draw failed: <что> (the window is closed)`, окно закрывается, плагин работает дальше. Скоупы на пути исключения закрываются деструкторами, так что пары остаются сбалансированными.
- **`gwp::Ui`** — тонкая обёртка `GwpImGuiApi`: строки — `std::string_view` (копируются с нулём в буфер на стеке, до 255 байт без выделения памяти), значения — ссылки, логика — `bool`. Сырая таблица — `ui.raw()`.
  - `text_fmt("Попаданий: {}", n)` форматирует через `std::format_to_n` в буфер 1024 байта на стеке и выводит как есть; формат проверяется при компиляции.
  - `input_text(label, std::string& value, max_bytes)` — ввод в `std::string` (и вариант с буфером плагина `char*`, `cap`). `max_bytes` больше лимита движка (`GWP_IMGUI_MAX_INPUT_TEXT - 1`, у многострочного — `GWP_IMGUI_MAX_INPUT_TEXT_MULTILINE - 1`) уменьшается до него. Значение длиннее `max_bytes` показывается обрезанным по границе символа UTF-8, а в `value` остаётся целым, пока игрок его не правит.
  - `combo(label, int& current, items)` и `list_box(...)` берут `std::span<const char* const>` — массив или `std::array` указателей на строки.
  - `table_headers({"N", "Урон"})` — `table_setup_column` на каждую метку и `table_headers_row` одним вызовом.
  - Геттеры раскладки возвращают `gwp::UiVec2` (`x`, `y`) вместо двух указателей: `content_region_avail()`, `window_size()`, `cursor_pos()`, `calc_text_size(text, wrap_width = 0)`; числом — `text_line_height()`, `frame_height()`.
  - Порядок аргументов местами другой, чем в C-таблице: `progress_bar(fraction, overlay = "", w = 0, h = 0)` (пустой `overlay` — проценты), `plot_lines` / `plot_histogram(label, values, scale_min = GWP_IMGUI_AUTO_SCALE, scale_max = GWP_IMGUI_AUTO_SCALE, w = 0, h = 0, overlay = "", values_offset = 0)`.
  - `radio_button(label, int& value, int button_value)` — вариант для группы переключателей: при нажатии сам пишет `button_value` в `value`.
  - Флаг «открыто» у `tab_item(label, bool* open = nullptr, flags)` и `popup_modal(name, bool* open = nullptr, window_flags)`, «отмечено» у `menu_item(label, shortcut = "", bool* selected = nullptr, enabled = true)` — `bool*`; `nullptr` — без крестика / без галочки.
  - `set_clipboard_text(text)` возвращает `false`, если у движка нет этой функции (таблица старее, ничего не скопировано).
- **`gwp::UiScope`** — RAII-конец пары. Методы-скоупы: `child`, `group`, `indent`, `item_width`, `text_wrap_pos`, `table`, `tree`, `combo(label, preview)`, `list_box(label, w, h)`, `tab_bar`, `tab_item`, `tooltip`, `item_tooltip`, `popup`, `popup_modal`, `popup_context_item`, `menu_bar`, `menu`, `id`, `style_color`, `style_var`, `disabled`. Скоуп приводится к `bool` (`explicit operator bool`: рисовать ли содержимое); деструктор зовёт `End*` только тогда, когда пара его требует (`table` — после `true`, `child` — всегда). Ранний `return` и исключение пару не ломают. Закончить раньше — `scope.end()` (деструктор тогда ничего не делает). Скоуп только перемещается, копировать нельзя (один `End*` на один `Begin*`); методы помечены `[[nodiscard]]` — не сохранённый в переменную скоуп закрывает пару сразу в той же строке, компилятор об этом предупреждает. Пустой скоуп `gwp::UiScope()` — `false` и ничего не закрывает; `UiScope(open, end)` — свой скоуп из результата `begin_*` и функции конца из `ui.raw()`.

Методы `gwp::Ui` и их значения по умолчанию (все — главный поток, только внутри `draw`):

| Группа | Методы |
|---|---|
| Раскладка | `same_line(offset_from_start_x = 0, spacing = -1)`, `new_line()`, `spacing()`, `separator()`, `separator_text(label)`, `dummy(w, h)`, `indent(w = 0)` (скоуп), `group()` (скоуп), `child(id, w = 0, h = 0, child_flags = 0, window_flags = 0)` (скоуп), `set_next_item_width(w)`, `item_width(w)` (скоуп), `align_text_to_frame_padding()`, `content_region_avail()`, `window_size()`, `cursor_pos()`, `set_cursor_pos(x, y)`, `calc_text_size(text, wrap_width = 0)`, `text_line_height()`, `frame_height()` |
| Текст | `text(value)`, `text_fmt(fmt, args...)`, `text_colored(argb, value)`, `text_disabled(value)`, `text_wrapped(value)`, `label_text(label, value)`, `bullet_text(value)`, `bullet()`, `text_wrap_pos(wrap_local_pos_x = 0)` (скоуп) |
| Кнопки | `button(label, w = 0, h = 0)`, `small_button(label)`, `invisible_button(id, w, h)`, `arrow_button(id, dir)`, `checkbox(label, bool& value)`, `checkbox_flags(label, uint32_t& flags, flags_value)`, `radio_button(label, bool active)`, `radio_button(label, int& value, button_value)`, `progress_bar(fraction, overlay = "", w = 0, h = 0)` |
| Числа (`fmt = nullptr` — формат ImGui, `flags = 0`) | `slider_float(label, float& v, v_min, v_max, fmt, flags)`, `slider_float_n(label, std::span<float> v, v_min, v_max, fmt, flags)`, `slider_int(...)`, `slider_int_n(...)`, `slider_angle(label, float& v_rad, v_degrees_min = -360, v_degrees_max = 360, fmt, flags)`, `drag_float(label, float& v, v_speed = 1, v_min = 0, v_max = 0, fmt, flags)`, `drag_float_n(...)`, `drag_int(label, int& v, v_speed = 1, v_min = 0, v_max = 0, fmt, flags)`, `drag_int_n(...)`, `input_float(label, float& v, step = 0, step_fast = 0, fmt, flags)`, `input_float_n(label, std::span<float> v, fmt, flags)`, `input_int(label, int& v, step = 1, step_fast = 100, flags = 0)` |
| Ввод текста | `input_text(label, char* buf, cap, flags = 0)`, `input_text(label, std::string& value, max_bytes = 255, flags = 0)`, `input_text_with_hint(label, hint, std::string& value, max_bytes = 255, flags = 0)`, `input_text_multiline(label, std::string& value, max_bytes = 4095, w = 0, h = 0, flags = 0)` |
| Выбор | `combo(label, int& current, items, popup_max_height_in_items = -1)`, `combo(label, preview, flags = 0)` (скоуп), `selectable(label, selected = false, flags = 0, w = 0, h = 0)`, `list_box(label, int& current, items, height_in_items = -1)`, `list_box(label, w = 0, h = 0)` (скоуп) |
| Цвет | `color_edit3(label, float (&rgb)[3], flags = 0)`, `color_edit4(label, float (&rgba)[4], flags = 0)`, `color_button(id, argb, flags = 0, w = 0, h = 0)` |
| Деревья и вкладки | `tree(label, flags = 0)` (скоуп, `tree_node_ex`), `collapsing_header(label, flags = 0)`, `set_next_item_open(open, cond = 0)`, `tab_bar(id, flags = 0)` (скоуп), `tab_item(label, bool* open = nullptr, flags = 0)` (скоуп) |
| Таблицы | `table(id, columns, flags = 0, outer_w = 0, outer_h = 0)` (скоуп), `table_next_row(row_flags = 0, min_row_height = 0)`, `table_next_column()`, `table_set_column_index(column)`, `table_setup_column(label, flags = 0, init_width_or_weight = 0)`, `table_setup_scroll_freeze(cols, rows)`, `table_headers_row()`, `table_headers({...})` |
| Графики | `plot_lines(...)`, `plot_histogram(...)` — порядок аргументов выше |
| Подсказки и буфер обмена | `set_tooltip(value)`, `set_item_tooltip(value)`, `tooltip()` (скоуп), `item_tooltip()` (скоуп), `set_clipboard_text(value)` |
| Попапы и меню | `open_popup(id, popup_flags = 0)`, `popup(id, window_flags = 0)` (скоуп), `popup_modal(name, bool* open = nullptr, window_flags = 0)` (скоуп), `popup_context_item(id = "", popup_flags = 0)` (скоуп; пустой `id` — id последнего виджета), `close_current_popup()`, `is_popup_open(id, popup_flags = 0)`, `menu_bar()` (скоуп), `menu(label, enabled = true)` (скоуп), `menu_item(label, shortcut = "", bool* selected = nullptr, enabled = true)` |
| Состояние | `is_item_hovered(flags = 0)`, `is_item_active()`, `is_item_clicked(mouse_button = GWP_IMGUI_MOUSE_LEFT)`, `is_item_edited()`, `is_item_deactivated_after_edit()`, `is_window_focused(flags = 0)`, `is_window_hovered(flags = 0)`, `set_keyboard_focus_here(offset = 0)`, `set_item_default_focus()` |
| ID и стиль (скоупы) | `id(std::string_view)`, `id(int)`, `style_color(idx, argb)`, `style_var(idx, value)`, `style_var(idx, x, y)`, `disabled(disabled = true)` |

Пример геттеров и скоупов (C++, внутри `draw`):

```cpp
void draw(gwp::Ui& ui, const GwpImGuiFrame& frame) override
{
    // Свободное место от курсора до края окна: UiVec2 {x, y} в пикселях
    const gwp::UiVec2 avail = ui.content_region_avail();
    // Кнопка на всю ширину окна и высотой в одну строку виджета
    if (ui.button("Сбросить", avail.x, ui.frame_height()))
        m_count = 0;  // m_count - поле класса инструмента

    // Скоуп стиля: красный текст только внутри фигурных скобок, pop_style_color - в деструкторе
    {
        auto red = ui.style_color(GWP_IMGUI_COL_TEXT, 0xFFFF4040u);  // 0xAARRGGBB
        ui.text_fmt("Счётчик: {}", m_count);
    }   // здесь цвет текста снова обычный

    // Скоуп выключения: кнопки серые и не нажимаются, пока m_count == 0
    if (auto off = ui.disabled(m_count == 0))  // disabled - скоуп «всегда»: true всегда
    {
        if (ui.button("-1"))
            --m_count;
    }
}
// В окне: кнопка «Сбросить» во всю ширину, красная строка «Счётчик: 0», серая кнопка «-1».
// В лог ничего не пишется: ошибок нет.
```

## Ошибки и падения

| Что случилось | Что делает движок |
|---|---|
| плагин упал в `draw`, `on_open` или `on_close` (запись по `nullptr` и т.п.) | как при любом падении плагина: блок падения со стеком, `! [plugin:<id>] plugin '<имя>' crashed in the ImGui tool '<id>' and is stopped ...`; плагин остановлен, все его инструменты сняты, стек ImGui восстановлен, окна других аддонов рисуются в этом же кадре. Плагин вернётся при следующей загрузке игры или по `plugin_reload`; окно, в котором он упал (в `draw` или `on_open`), останется закрытым — флаг «открыто» сброшен, остальные открытые окна плагина откроются снова |
| исключение C++ из метода `gwp::ImGuiTool` | `gwp::Plugin` пишет ошибку и закрывает окно (`imgui_tool_set_open(0)`), плагин работает |
| пара осталась открытой, `end_*` без `begin_*`, вызов не на месте, плохой аргумент, неизвестные флаги, плохой формат | вызов пропущен или исправлен, одно предупреждение `~` на инструмент и вид ошибки |
| вызов `GwpImGuiApi` вне `draw` | ничего не делает, возвращает `0`, одно предупреждение на плагин |
| отказ `imgui_tool_register` | строка `! [plugin:<id>] imgui_tool_register('<id>'): <причина>` и код (ниже) |

Коды `imgui_tool_register`: `GWP_ERROR_INVALID_ARGUMENT` — `desc` `NULL`, `size` меньше структуры версии 0.1, `draw` `NULL`, плохой id (символы, длина, нет префикса `<id аддона>_` или имя принадлежит более длинному id другого аддона, как у консольных переменных: `gw_npc_x` — имя аддона `gw_npc`, а не `gw`), длина сверх лимита, отрицательный / NaN / бесконечный размер или позиция, `reserved` не 0; `GWP_ERROR_NOT_SUPPORTED` — неизвестный бит `flags` или `window_flags`; `GWP_ERROR_INVALID_STATE` — id занят (любым аддоном), лимит инструментов, плагин остановлен. `imgui_tool_unregister`: `GWP_ERROR_NOT_FOUND`, `GWP_ERROR_ACCESS_DENIED`. `imgui_tool_set_open`: `GWP_ERROR_NOT_FOUND` (нет такого инструмента или он скрыт: `DEV_ONLY` без ключей), `GWP_ERROR_NOT_SUPPORTED` (неизвестный флаг). Все: `GWP_ERROR_NOT_MAIN_THREAD` вне главного потока, `GWP_ERROR_INVALID_ARGUMENT` — `self` или `id` `NULL`; `imgui_tool_is_open` тогда возвращает `0`.

## Пример: «Попадания по актору» (C++)

```cpp
// src/my_hits.cpp — плагин аддона my_hits (addon.ltx: [plugin] name = my_hits, api_min = 0.1.0)
#include <gwp/gwp.hpp>  // gwp::Plugin, gwp::ImGuiTool, gwp::Ui

#include <deque>
#include <vector>

// Инструмент — обычный класс с draw(). Движок зовёт draw каждый кадр, пока окно открыто и редактор (F10)
// не скрыт: главный поток, внутри окна (Begin/End делает движок), объект ui валиден только до возврата.
class HitsTool final : public gwp::ImGuiTool
{
public:
    std::deque<float> damage;  // последние попадания: пишет обработчик события, читает draw (оба на главном потоке)
    bool paused = false;       // состояние окна живёт в объекте, а не в draw: draw зовётся каждый кадр заново

    void draw(gwp::Ui& ui, const GwpImGuiFrame& frame) override
    {
        // text_fmt форматирует сам (std::format_to_n, формат проверяется при компиляции) и выводит строку как есть
        ui.text_fmt("Попаданий: {}", damage.size());
        // Режим light (прозрачный оверлей поверх игры): ввода нет, кнопки бесполезны - показываем только цифры
        if (frame.flags & GWP_IMGUI_FRAME_LIGHT)
            return;

        ui.checkbox("Пауза записи", paused);  // bool& - значение меняется на месте, возврат - «изменилось»
        if (ui.button("Очистить"))            // true - кнопку нажали в этом кадре
            damage.clear();

        // RAII-скоуп: end_table зовётся в деструкторе и только когда begin_table вернул true (таблица видна) -
        // баланс Begin/End соблюдается по построению, даже при раннем return или исключении
        if (auto table = ui.table("hits", 2, GWP_IMGUI_TABLE_BORDERS | GWP_IMGUI_TABLE_ROW_BG))
        {
            ui.table_headers({"№", "Урон"});  // колонки и строка заголовков одним вызовом
            int index = 0;
            for (float value : damage)
            {
                ui.table_next_row();
                ui.table_next_column(); ui.text_fmt("{}", ++index);
                ui.table_next_column(); ui.text_fmt("{:.3f}", value);
            }
        }
        // График: массив передаётся указателем и длиной (std::span), движок берёт не больше 4096 значений.
        // Пределы шкалы 0..1, ширина 0 - по окну, высота 80 пикселей
        std::vector<float> values(damage.begin(), damage.end());
        ui.plot_lines("##plot", values, 0.f, 1.f, 0.f, 80.f);  // "##plot" - id без видимой метки
    }

    // Окно закрыли (крестик, меню): отдать память. При выгрузке плагина on_close не зовётся
    void on_close() override { damage.shrink_to_fit(); }
};

class HitsPlugin final : public gwp::Plugin
{
    HitsTool m_tool;  // живёт, пока жив плагин; движок снимает инструмент сам при выгрузке, падении, plugin_reload

    GwpResult on_init() override
    {
        // Шаг API без повышения версии: api_min его не выражает, проверяем наличие функции в таблице
        if (!has_imgui_tools())  // то же, что GWP_API_HAS(api(), imgui_tool_register)
        {
            log().info("this engine has no ImGui tools of addons: the window is off");
        }
        else
        {
            gwp::ImGuiToolOptions options;
            options.id = "my_hits_tool";        // начинается с "<id аддона>_", как имена переменных консоли
            options.title = "st_my_hits_tool";  // id строки или текст; движок переводит и при смене языка
            options.menu = "My hits";           // подменю меню «Аддоны»
            options.size = {360.f, 300.f};      // размер при первом открытии; дальше - как оставил игрок
            // Ошибка регистрации (занятый id, лимит) - не повод не грузиться: плагин работает без окна
            if (imgui_tool_register(m_tool, options) != GWP_OK)
                log().warn("the ImGui tool is not registered");
        }
        // Данные инструмента собираются событиями, а не в draw: draw только показывает.
        // Из обработчика события рисовать нельзя - там нет кадра ImGui
        subscribe("actor_on_hit_callback", [this](const gwp::EventView& e) {
            if (m_tool.paused)
                return;
            m_tool.damage.push_back(static_cast<float>(e.number(1)));  // аргумент 1 - урон (events_list.md)
            if (m_tool.damage.size() > 256)
                m_tool.damage.pop_front();
        });
        return GWP_OK;
    }
};
// api_min по умолчанию - версия заголовков (0.1.0): на движке 0.1 без шага плагин грузится и работает без окна
GWP_DEFINE_PLUGIN(HitsPlugin)
```

## Пример: то же на чистом C

```c
#include <gwp/gwp_api.h>
#include <stdio.h>

typedef struct MyState
{
    int count;
    float scale;
    char name[64];  /* буфер input_text принадлежит плагину: движок пишет в него на месте */
} MyState;

static MyState g_state = { 0, 1.f, "stalker" };

/* draw: user - указатель из GwpImGuiToolDesc::user, ui - таблица виджетов (только до возврата), frame - кадр */
static void GWP_CALL draw(void* user, const GwpImGuiApi* ui, const GwpImGuiFrame* frame)
{
    MyState* s = (MyState*)user;
    char line[64];
    ui->text("Hello from C");                    /* строка выводится как есть, без printf */
    if (frame->flags & GWP_IMGUI_FRAME_LIGHT)    /* light: ввода нет */
        return;
    if (ui->button("Reset", 0.f, 0.f))           /* 1 - нажата; размер 0 - по метке */
        s->count = 0;
    ui->same_line(0.f, -1.f);                    /* следующий виджет на той же строке */
    if (ui->button("+1", 0.f, 0.f))
        ++s->count;
    snprintf(line, sizeof(line), "count = %d", s->count);  /* форматирует плагин */
    ui->text(line);
    if (GWP_IMGUI_HAS(ui, slider_float))         /* функцию, дописанную позже версии 0.1, проверяют так */
        ui->slider_float("Scale", &s->scale, 0.f, 2.f, "%.2f", 0u);
    ui->input_text("Name", s->name, (uint32_t)sizeof(s->name), 0u);
    if (ui->begin_table("t", 2, GWP_IMGUI_TABLE_BORDERS, 0.f, 0.f))
    {
        ui->table_next_row(0u, 0.f);
        ui->table_next_column();
        ui->text("a");
        ui->table_next_column();
        ui->text("b");
        ui->end_table();                         /* только после ненулевого begin_table */
    }
    ui->begin_child("child", 0.f, 80.f, GWP_IMGUI_CHILD_BORDERS, 0u);
    ui->text("inside a child");
    ui->end_child();                             /* всегда, что бы ни вернул begin_child */
}

/* в gwp_plugin_init, после проверки версии (GWP_API_FITS): */
if (GWP_API_HAS(api, imgui_tool_register))
{
    GwpImGuiToolDesc d = { 0 };
    d.size = (uint32_t)sizeof(d);
    d.id = "my_addon_c_tool";   /* "<id аддона>_..." */
    d.title = "My C tool";
    d.draw = &draw;
    d.user = &g_state;
    d.size_w = 320.f;
    d.size_h = 240.f;
    if (api->imgui_tool_register(self, &d) != GWP_OK)
        api->log(self, GWP_LOG_WARNING, "the ImGui tool is not registered");
}
```

## Отличия от Lua-биндинга

| | Lua (`addons.register_imgui_tool`) | Плагин (`GwpImGuiApi`) |
|---|---|---|
| имена виджетов | как в C++ ImGui: `ui.SliderFloat` | snake_case: `slider_float` |
| значения | возвращаются: `v, changed = ui.SliderFloat(...)` | указатели, меняются на месте; возврат — «изменилось» |
| флаги | подтаблицы `ui.TableFlags` и т.п. со значениями ImGui | константы GW `GWP_IMGUI_*`, движок переводит |
| ошибка в `draw` | закрывается только это окно, пункт меню «(ошибка)» | падение останавливает весь плагин; исключение C++ (через `gwp::Plugin`) закрывает окно |
| `tool.defer` | есть | не нужен: действия с миром плагин делает из своих событий и таймеров |
| ошибка пары / вызов вне `draw` | ошибка Lua | вызов пропущен, предупреждение в лог |

Меню, флаг «открыто» в `imgui.ini`, лимиты (32 инструмента на аддон вместе с Lua-частью), `dev_only`, `addon_imgui_tools 0` — общие.
