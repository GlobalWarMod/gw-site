---
title: "Как сделать: свои окна и вкладки"
description: "Короткие ответы про своё окно из Lua, элемент HUD, вкладку редактора фракций, панель «Оформления» и правку поведения окон базы. Правка XML окон, кнопки меню, ПДА и настройки —…"
sidebar:
  label: "Свои окна и вкладки"
  order: 84
importedUpdated: 2026-11-23
---

Короткие ответы про своё окно из Lua, элемент HUD, вкладку редактора фракций, панель «Оформления» и правку поведения окон базы. Правка XML окон, кнопки меню, ПДА и настройки — "[Как сделать: интерфейс](../ui/)".

## Как сделать своё окно (диалог) из Lua?

Окно — Lua-класс от `CUIScriptWnd`, контролы — из своего XML в `gamedata\configs\ui\`. Показ — `ShowDialog(true)`, закрытие — `HideDialog()`. Ниже окно открывается клавишей F8 в игре.

```xml
<!-- gamedata\configs\ui\my_window.xml. Корень <w>;
     координаты - в UI 1024x768. Текст в <text> - id строки,
     движок переводит его сам. Для другой раскладки в 16:9
     рядом кладут my_window_16.xml. -->
<w>
    <background x="312" y="284" width="400" height="200" stretch="1">
        <texture>ui_inGame2_message_box</texture>
        <caption x="20" y="20" width="360" height="110">
            <text font="letterica18" align="c" vert_align="c"
                  complex_mode="1">st_my_window_text</text>
        </caption>
        <btn_close x="136" y="150" width="127" height="28">
            <text font="letterica18">st_my_window_close</text>
            <texture>ui_inGame2_Mp_bigbuttone</texture>
        </btn_close>
    </background>
</w>
```

```lua
-- gamedata\scripts\my_window_main.script ([lua] entry аддона my_window)
class "my_window_wnd"(CUIScriptWnd)

function my_window_wnd:__init()
  super()
  self:SetWndRect(Frect():set(0, 0, 1024, 768))
  local xml = CScriptXmlInit()
  -- ищется в configs\ui\ (с учётом слоёв аддонов)
  xml:ParseFile("my_window.xml")
  local bg = xml:InitStatic("background", self)
  xml:InitStatic("background:caption", bg)
  -- кнопка: Register даёт ей имя в окне, AddCallback вешает обработчик нажатия
  self:Register(xml:Init3tButton("background:btn_close", bg), "btn_close")
  self:AddCallback("btn_close", ui_events.BUTTON_CLICKED, self.on_close, self)
end

function my_window_wnd:on_close()
  self:HideDialog()
end

-- Esc закрывает окно, как остальные окна игры
function my_window_wnd:OnKeyboard(dik, action)
  CUIScriptWnd.OnKeyboard(self, dik, action)
  if action == ui_events.WINDOW_KEY_PRESSED
     and dik_to_bind(dik) == key_bindings.kQUIT then
    self:HideDialog()
  end
  return true
end

local wnd = nil   -- окно создаём один раз и показываем повторно

function on_load(ctx)
  addons.register_keybind("my_window_open", "DIK_F8", function(state)
    if state == 1 then                                   -- 1 - клавиша нажата
      wnd = wnd or my_window_wnd()
      if not wnd:IsShown() then
        wnd:ShowDialog(true)
      end
    end
  end)
end
```

- Строки `st_my_window_text` и `st_my_window_close` — в `configs\text\rus\` и `eng\` аддона; литеральный текст в XML и Lua не пишите.
- Окно поверх главного меню открывают иначе (меню прячется и возвращается по «Назад») — образец `open` в `gamedata\scripts\ui_mm_appearance.script`.
- Окно, созданное до `addon_reload`, работает со старым кодом до загрузки сейва.

Подробнее: [Бинды](../../lua_api/#условия-эффекты-схемы-бинды-классы), [Lua-часть аддона](../../lua/).

## Как вывести свой элемент на HUD?

Проще всего — `addons.register_hud_widget{id, create, update, period, visible, order}` из `on_load`: база сама ставит окно на HUD на старте уровня, снимает при выходе, смене уровня и загрузке, зовёт `update` с нужным периодом и снимает виджет при `addon_reload`. Пример и поля — "[HUD-виджеты](../../lua_api/#hud-виджеты)".

Ниже — то же вручную, если нужен полный контроль. Окно `CUIScriptWnd` добавляют в отрисовку HUD: `get_hud():AddDialogToRender(wnd)`, убирают — `RemoveDialogToRender`. Делайте это, когда актор на уровне, и снимайте при его уничтожении (выход, смена уровня). Так же устроен базовый `slot_hud.script`.

```lua
-- gamedata\scripts\my_hud_main.script
-- шаблон label - в configs\ui\my_hud.xml (как в примере выше)
class "my_hud_wnd"(CUIScriptWnd)

function my_hud_wnd:__init()
  super()
  self:SetWndRect(Frect():set(0, 0, 1024, 768))
  local xml = CScriptXmlInit()
  xml:ParseFile("my_hud.xml")
  self.label = xml:InitStatic("label", self)
end

local hud = nil

-- актор появился на уровне
local function on_first_update()
  hud = my_hud_wnd()
  get_hud():AddDialogToRender(hud)
end

-- актор уходит: выход в меню, смена уровня
local function on_net_destroy()
  if hud then
    get_hud():RemoveDialogToRender(hud)
    hud = nil
  end
end

-- обновляем текст не чаще раза в 250 мс
local function on_update()
  if hud then
    -- st_my_hud_health = "Здоровье: %s" в строках аддона
    hud.label:TextControl():SetText(strformat(
      game.translate_string("st_my_hud_health"),
      math.floor(db.actor.health * 100)))
  end
end

function on_game_start()
  RegisterScriptCallback("actor_on_first_update", on_first_update)
  RegisterScriptCallback("actor_on_net_destroy", on_net_destroy)
  -- третий аргумент - throttle_ms
  RegisterScriptCallback("actor_on_update", on_update, 250)
end
```

- Не обновляйте HUD чаще, чем нужно: `actor_on_update` идёт около 5 раз в секунду, троттлинг снимает нагрузку. То, что должно следовать за камерой каждый кадр (точка под прицелом, призрак), — на `actor_on_frame`, подпись над точкой мира — `level.ui_anchor` ("[Справочник](../../lua_api/#каждый-кадр-actor_on_frame)").
- Заменить HUD базы целиком — слот `ui.hud` (см. "[Как заменить главное меню](../ui/#как-заменить-главное-меню-или-другое-окно-целиком)").

Подробнее: [События](../../lua/#события), [Список событий](../../../plugins/api/events_list/).

## Как добавить вкладку в редактор фракций?

`addons.register_faction_editor_tab` в `on_load`. Редактор сам ставит кнопку, показывает и прячет контролы и зовёт ваши функции: `build` — создать контролы, `refresh` — показать значения выбранной фракции, `save` — записать по «Сохранить», `discard` — забыть правки при выходе без сохранения.

```lua
-- gamedata\scripts\my_raids_main.script
-- шаблоны my_raids:* - в configs\ui\my_raids_fe.xml
-- своя секция в axr_options.ltx: <фракция> = true / false
local SECTION = "my_raids"

local function stored(faction)
  -- 1 - читать как boolean
  return axr_main.config:r_value(SECTION, faction, 1, false)
end

function on_load(ctx)
  addons.register_faction_editor_tab{
    id      = "my_raids",
    -- кнопка узкая (68 px): подпись короткая
    caption = "st_my_raids_tab",
    -- один раз при сборке окна редактора
    build   = function(c)
      -- правки до «Сохранить»: фракция -> true / false
      c.data.pending = {}
      -- свой XML; ParseFile на c.editor_xml ломает редактор
      c.xml:ParseFile("my_raids_fe.xml")
      c.add("label", c.xml:InitStatic("my_raids:raids_label", c.parent))
      local check = c.add("raids", c.xml:InitCheck("my_raids:raids", c.parent))
      c.on("raids", check, ui_events.BUTTON_CLICKED, function(c2)
        c2.data.pending[c2.faction()] = c2.get("raids"):GetCheck()
        -- без этого «Сохранить» не позовёт save
        c2.mark_edited()
      end)
    end,
    -- показ вкладки, смена фракции; может прийти несколько раз
    refresh = function(c, faction)
      local v = c.data.pending[faction]
      if v == nil then v = stored(faction) end
      c.get("raids"):SetCheck(v)
    end,
    -- «Сохранить» после mark_edited
    save    = function(c)
      for faction, v in pairs(c.data.pending) do
        axr_main.config:w_value(SECTION, faction, v and "true" or "false")
      end
      axr_main.config:save()
      c.data.pending = {}
    end,
    -- «Отмена» / Esc без сохранения
    discard = function(c) c.data.pending = {} end
  }
end
```

- Контролы кладите в `ctx.parent` — он прячется вместе с вкладкой. Колбэки вешайте через `ctx.on`: имя окна будет уникальным, вызов — защищённым.
- Где хранить данные, решает аддон: здесь `axr_options.ltx`; редактор за аддон ничего не пишет.

Подробнее: [Рецепт 5](../../recipes/#рецепт-5-своя-вкладка-в-редакторе-фракций), [Вкладки редактора фракций](../../lua_api/#вкладки-редактора-фракций); образец — `GlobalWar\addons\tests\test_fe_tab`.

## Как сделать, чтобы данные вкладки редактора шли за фракциями?

Добавьте колбэки действий редактора: `on_faction_created`, `on_faction_copied`, `on_faction_deleted`, `on_faction_reset`, `on_reset_all`. Без них галочка удалённой фракции достанется новой фракции в том же слоте, а «Сбросить» вкладку не сбросит.

```lua
-- поля той же таблицы def, что выше
on_faction_deleted = function(c, faction, freed)
  -- freed = true: слот пользователя стёрт, редактор уже записал это на диск;
  -- freed = false: базовую фракцию только выключили - данные оставить
  if freed then
    c.data.pending[faction] = nil
    axr_main.config:remove_line(SECTION, faction)
    -- пишем сразу, а не по «Сохранить»
    axr_main.config:save()
  end
end,
-- копия - обычная правка до «Сохранить»
on_faction_copied = function(c, from, to)
  local v = c.data.pending[from]
  if v == nil then v = stored(from) end
  c.data.pending[to] = v
  c.mark_edited()
end,
```

- Удаление своей фракции (`freed = true`), «Сбросить» и «Сбросить всё» редактор записывает сразу — данные вкладки тоже пишите сразу; «Создать» и «Копировать» попадут на диск по «Сохранить».
- Колбэки зовутся для каждой собранной вкладки, даже закрытой.

Подробнее: [Вкладки редактора фракций](../../lua_api/#вкладки-редактора-фракций).

## Как показать свою панель в окне «Оформление»?

Окно подробностей варианта открывается кнопкой «Подробнее» у строки слота в настройках (раздел «Оформление»). Провайдер слота даёт в нём панель ключом `panel = <модуль>` в `[slot.<слот>]`: функция `appearance_panel` модуля из **общего** `gamedata\scripts\` аддона возвращает `build` / `show`, окно рисует контролы на месте превью и описания (406 × 116).

Подробнее: "[Как показать свою панель в окне «Оформление»?](../slots_alternatives/#как-показать-свою-панель-в-окне-оформление)" (пример модуля и XML), [Панели окна «Оформление»](../../lua_api/#панели-окна-оформление).

## Как добавить строку в контекстное меню предмета?

`addons.register_item_menu{id, text, condition, action, modes, side, order}` из `on_load`: база сама добавляет строку при правом клике по предмету, если условие выполнено, и по клику зовёт `action(ctx)`. В `ctx` — предмет, режим окна, владелец предмета и партнёр окна. Строка работает в любом списке окна: свой инвентарь, обе стороны торговли, обыск трупа и ящика, обмен с напарником (режим `"dead_body"`), механик. Нужен движок с правкой П45 (меню собирает C++, `CUIActorMenu`; пересборка xrGame): без неё строки аддонов не появляются.

```lua
-- Пункт «Пометить» / «Снять пометку» у любого своего предмета в инвентаре.
-- Пометки - таблица аддона: id предмета -> true (в реальном аддоне её сохраняют в save_state).
local marked = {}

function on_load(ctx)
  addons.register_item_menu({
    -- id с префиксом аддона (иначе предупреждение в логе)
    id = "my_addon_mark",
    -- только свой инвентарь; без modes строка была бы во всех режимах окна
    modes = {"inventory"},
    -- только предметы актора (в инвентаре чужих и нет, но так понятнее)
    side = "actor",
    -- text-функция зовётся при каждом показе меню: текст зависит от состояния предмета.
    -- Возвращаем id перевода - база переведёт его сама
    text = function(ctx)
      if marked[ctx.id] then
        return "st_my_addon_unmark"
      end
      return "st_my_addon_mark"
    end,
    -- клик: меняем состояние; меню закроется само, в следующий раз текст будет другой
    action = function(ctx)
      marked[ctx.id] = not marked[ctx.id] or nil
    end
  })
end
```

Поля, `ctx`, путь для плагинов (`item_menu_on_build` + `addons.item_menu_add`) — "[Пункты меню предмета](../../lua_api/#пункты-меню-предмета-addonsregister_item_menu)". Готовый пример — аддон `gwd_companion_extended`, скрипт `gwd_companion_extended_menu.script` (пункт «Не продавать» в окне обмена с напарником).

Низкий уровень — события `inventory_item_menu_add_property(menu, item, mode)` и `inventory_item_menu_property_clicked(menu, item, mode, prop)` (строку добавляете сами, клик узнаёте по тексту), см. "[Меню предмета в инвентаре](../../lua_api/#меню-предмета-в-инвентаре)". Для своих секций без правки движка работают ключи `use1_functor` … `use4_functor` (текст строки, `function(item) -> строка | nil`) и `use1_action_functor` … `use4_action_functor` (действие, `true` — после него предмет используется): до четырёх строк на секцию, только в своём инвентаре и в окне обыска (в торговле движок их не показывает).

## Что из интерфейса — API, а что нет?

Стабильно (сигнатуры сохраняются между версиями игры):

- фасад `addons.*`: вкладки ПДА и настроек (без лимита: лишние листаются), кнопки главного меню, вкладки редактора фракций и панели «Оформления» (их `ctx` описан в справочнике), HUD-виджеты и `addons.hud_window`;
- движковые классы и функции UI: `CUIScriptWnd`, `CScriptXmlInit` и его `Init*`, `get_hud():AddDialogToRender`, `level.ui_anchor`, `level.ui_preview_*`, `game.world2ui`;
- события окон: `main_menu_on_init`, `opt_menu_on_init` / `opt_menu_on_accept`, `ActorMenu`-события (`CUIActorMenu_OnItem*`, `TrdWndOpened` / `TrdWndClosed`), `map_spot_menu_*`.

Не API — поля и методы окон базы (`ui_inventory`, `actor_menu`, `ui_pda_*_tab`, `ui_mm_*`): их меняют без предупреждения, хук на них может перестать находить цель. Общего набора готовых виджетов (список, сетка, ячейка предмета) у базы пока нет — окна собираются из `CScriptXmlInit` и своего XML.

## Как изменить поведение существующего окна базы?

Сначала ищите событие: главное меню шлёт `main_menu_on_init(menu)`, окно настроек — `opt_menu_on_init` и `opt_menu_on_accept`. Если события нет — хук на метод класса окна: `addons.hook_after("<модуль>.<класс>.<метод>", fn)`, где `fn(result, self, ...)`.

```lua
-- Своя надпись в главном меню:
-- шаблон my_menu_label - в configs\ui\my_menu_label.xml
local function add_label(menu)
  local xml = CScriptXmlInit()
  xml:ParseFile("my_menu_label.xml")
  -- поле с префиксом аддона - не затереть чужое
  menu.my_menu_label = xml:InitStatic("my_menu_label", menu)
end

function on_load(ctx)
  -- вариант 1: событие (подписка из on_load успевает до постройки меню)
  RegisterScriptCallback("main_menu_on_init", add_label)
  -- вариант 2: хук на метод - если подходящего события нет.
  -- Метод без результата: вернуть nil
  -- addons.hook_after("ui_main_menu.main_menu.InitControls",
  --   function(result, menu) add_label(menu) end)
end
```

- Поля и методы окон базы — не API: в новой версии игры их могут переименовать, и хук перестанет находить цель (`nil` и предупреждение в логе). Проверяйте после обновлений.
- Ошибка в хуке не ломает окно: хук пропускается, в логе `! [addon:<id>] after hook on '<цель>' ... failed:`. Хук на `Update` или другой метод, который зовётся каждый кадр, стоит времени — держите его коротким.
- Хук ставьте на класс, у которого метод реально вызывается: методы базового класса копируются в производный при объявлении.

Подробнее: [Хуки](../../lua_api/#хуки); образец — `GlobalWar\addons\tests\test_hooks`.
