---
title: "Как сделать: спавн в мире без пака локаций"
description: "Короткие ответы для аддона, который ставит в мир игры свои отряды, тайники и объекты, не пересобирая all.spawn. Секции отрядов и NPC описываются патчами DLTX, объекты создаются…"
sidebar:
  label: "Спавн в мире"
  order: 97
importedUpdated: 2026-11-15
---

Короткие ответы для аддона, который ставит в мир игры свои отряды, тайники и объекты, не пересобирая `all.spawn`. Секции отрядов и NPC описываются патчами DLTX, объекты создаются из Lua.

## Что можно без пака, а что только в паке?

| Что | Без пака |
|---|---|
| свой отряд на существующем смарте | да: секция отряда + патч стартового расклада или Lua |
| тайник, предмет, NPC в точке уровня | да: `alife():create` из Lua |
| пути (`patrol`), смарты, рестрикторы базы по имени | да, читать и использовать |
| новый смарт без своих путей | да: `alife():create` своей секции смарта из Lua, работы — точками `beh` от провайдера работ, см. "[Смарт-террейн из аддона](../runtime_smart/)" |
| новый патрульный путь | да: секция `[patrol@<уровень>@<имя>]` в ltx — при загрузке спавна через DLTX `![gw_patrol_files]` или из Lua `level.patrol_paths_load`, см. "[Раскладка уровня](../../lua_api/#раскладка-уровня-addonslayout_)" |
| новая зона-рестриктор, новый уровень | нет: это данные `all.spawn`, нужен пак |

- Патрульные пути из спавна не заменить и не удалить, но свои можно добавить: файлом из `[gw_patrol_files]` (читается при загрузке спавна, до выхода НПС в онлайн) или рантайм-путём `level.patrol_paths_load(text)` (живёт до следующей загрузки игры). Как сделать — "[Раскладка уровня: как сделать](../level_layout/)". У смарта из аддона по-прежнему нет работ по путям (`<смарт>_guard_1_walk` и т. п.) — только точечные (РС5 плана `plans/addon_runtime_smarts/plan.md`).
- Имена смартов и вершины графа есть только у мира базы. В паке локаций их нет: проверяйте, что смарт нашёлся (примеры ниже).

Подробнее: [Когда нужен пак, а когда хватит обычного аддона?](../location_pack/#когда-нужен-пак-а-когда-хватит-обычного-аддона)

## Как описать свой отряд?

Секция отряда от `online_offline_group` и секции его NPC от NPC базы. Обе — патчем дерева `system.ltx`.

```ini
; gamedata\configs\mod_system_my_squad.ltx - патч дерева system.ltx
; NPC отряда: своя секция, профиль, ранг и группировка - от NPC базы
; (creatures\spawn_sections\spawn_sections_sim_default_stalker.ltx)
[my_squad_stalker]:sim_default_stalker_2

; Отряд. Родитель online_offline_group обязателен: это класс отряда.
; Суффикс _veteran - прибавка к силе отряда, как у отрядов базы
[my_squad_veteran]:online_offline_group
faction      = stalker
; случайные NPC из списка; npc = a, b, c - точный состав
npc_random   = my_squad_stalker
npc_in_squad = 3, 4              ; от 3 до 4 человек
```

- Своя секция NPC нужна, чтобы при выключении аддона из мира ушли и сами NPC, а не только отряд.
- Без `npc` и `npc_random` отряд пустой. NPC со своей `custom_data` для отрядов не годится: в логе `INCORRECT npc_spawn_section USED`.
- Не ставьте в имя `_leader`: так база помечает отряды лидеров. Сила отряда — `15 + 2 × NPC` плюс прибавка за суффикс ранга (`configs\plugins\gw_eoc\squad_power.ltx`).

Подробнее: [DLTX: синтаксис](../../patches/#синтаксис).

## Как поставить отряд в мир при новой игре?

Стартовый расклад отрядов — `configs\misc\simulations\<режим>.ltx`: секция — имя смарта, строка — `отряд = количество, группировка`. Его читают только один раз, при старте новой игры. Если игрок открывал вкладку баз редактора фракций, вместо `default.ltx` читается его копия `default_custom.ltx`. Поэтому патчите оба файла.

```ini
; gamedata\configs\misc\simulations\mod_default_my_squad.ltx
; и такой же mod_default_custom_my_squad.ltx рядом
; смарт базы, где уже стоят свободные сталкеры
![esc_smart_terrain_derevnya]
my_squad_veteran = 1, stalker    ; 1 отряд, группировка stalker
```

- Отряд создаётся, только если его группировка играбельна в редакторе фракций. Иначе строка пропускается.
- Группировка из строки становится владельцем смарта. Ставьте отряд туда, где уже стоит эта группировка.
- В режимах «против группировки» свои файлы `vs_<группировка>.ltx`. В уже идущую игру этот путь отряд не добавит, для неё — Lua (следующий вопрос).

Подробнее: [Имя и место файла-патча](../../patches/#имя-и-место-файла-патча).

## Как добавить отряд в идущую игру из Lua?

`sim_squad.create_squad(smart, nil, nil, <секция>, nil, 1)` создаёт отряд на смарте и даёт ему цель. Смарт по имени — `SIMBOARD.smarts_by_names[<имя>]`. Флаг в сейве не даст создать отряд второй раз.

```lua
-- gamedata\scripts\my_squad_main.script ([lua] entry аддона)
local done = false              -- отряд уже создавали в этой партии

local function on_first_update()
  if done then
    return
  end
  local smart = SIMBOARD.smarts_by_names["esc_smart_terrain_derevnya"]
  if not smart then
    return                      -- активен пак без этого смарта
  end
  -- nil: мало свободных id; попробуем при следующей загрузке
  if sim_squad.create_squad(smart, nil, nil, "my_squad_veteran", nil, 1) then
    done = true
  end
end

function on_game_start()
  RegisterScriptCallback("actor_on_first_update", on_first_update)
  RegisterScriptCallback("save_state", function(m_data)
    m_data.my_squad = { done = done }
  end)
  RegisterScriptCallback("load_state", function(m_data)
    done = m_data.my_squad and m_data.my_squad.done or false
  end)
end
```

- `actor_on_first_update` приходит при каждой загрузке и переходе на уровень: без флага отряд плодился бы.
- Отряд погиб — флаг остаётся, отряд не вернётся. Нужен «вечный» отряд — храните его id и проверяйте, как в вопросе про тайник.
- Куда отряд пойдёт дальше, решает симуляция. На месте он не стоит.

Подробнее: [Как сохранить данные аддона в сейв?](../lua_events/#как-сохранить-данные-аддона-в-сейв)

## Как сделать тайник?

Своя секция ящика от `inventory_box`. Ящик создаётся в точке, предметы — с его id как родителем, метка — `level.map_add_object_spot_ser`.

```ini
; gamedata\configs\mod_system_my_stash.ltx
; свой ящик: модель и класс - от ящика базы (misc\devices.ltx)
[my_stash_box]:inventory_box
```

```lua
-- gamedata\scripts\my_stash_main.script
local box_id = nil               -- id ящика, хранится в сейве

local function box_exists()
  local se = box_id and alife():object(box_id)
  -- id мог достаться другому объекту, пока аддон был выключен
  return se ~= nil and se:section_name() == "my_stash_box"
end

local function create_stash()
  local smart = SIMBOARD.smarts_by_names["esc_smart_terrain_lost_home"]
  if not smart then
    return
  end
  local box = alife():create("my_stash_box", smart.position,
    smart.m_level_vertex_id, smart.m_game_vertex_id)
  local lv, gv = box.m_level_vertex_id, box.m_game_vertex_id
  -- последний аргумент - id родителя: предмет кладётся в ящик
  alife():create("medkit", box.position, lv, gv, box.id)
  create_ammo("ammo_9x18_fmj", box.position, lv, gv, box.id, 30)
  -- метка на карте: подсказка - строка перевода, не текст
  level.map_add_object_spot_ser(box.id, "treasure",
    GetString("st_my_stash_hint"))
  box_id = box.id
end

function on_game_start()
  RegisterScriptCallback("actor_on_first_update", function()
    if not box_exists() then
      create_stash()
    end
  end)
  RegisterScriptCallback("save_state", function(m_data)
    m_data.my_stash = { box_id = box_id }
  end)
  RegisterScriptCallback("load_state", function(m_data)
    box_id = m_data.my_stash and m_data.my_stash.box_id
  end)
end
```

```xml
<?xml version="1.0" encoding="utf-8"?>
<!-- gamedata\configs\text\rus\st_my_stash.xml; в text\eng\ - те же id -->
<string_table>
	<string id="st_my_stash_hint"><text>Тайник у старого дома</text></string>
</string_table>
```

- Ящик не уничтожается, поэтому проверка `box_exists` вернёт тайник только после выключения аддона: опустошённый ящик остаётся.
- Центр смарта — грубая точка. Точное место — координаты (следующий вопрос).

Подробнее: [Объекты выключенного аддона](../../saves/#объекты-выключенного-аддона).

## Как поставить объект или NPC в точную точку?

Встаньте на место и запишите позицию, вершину уровня и вершину графа: функция в своём модуле, вызов из консоли `run_string my_stash_main.dump_pos()` (сборки не MASTER_GOLD, лог с `-logs`).

```lua
-- в gamedata\scripts\my_stash_main.script: точка, где стоит актор
function dump_pos()
  local p = db.actor:position()
  utils.debug("[addon:my_stash] %s, %s, %s lv=%s gv=%s", p.x, p.y, p.z,
    db.actor:level_vertex_id(), db.actor:game_vertex_id())
end

-- создать в записанной точке (числа - пример, берите из лога)
local function create_at_point()
  local pos = vector():set(-205.3, -19.8, -152.1)
  alife():create("my_stash_box", pos, 41537, 85)
end
```

- Вершины верны только для этого уровня этой сборки мира. В паке локаций те же числа указывают в другое место: создавайте объект, только если активен мир базы и смарт рядом с точкой нашёлся.
- NPC в симуляции живут отрядами. Одиночку делайте отрядом из одного (`npc = my_squad_stalker`) и создавайте как отряд.

Подробнее: [Паки локаций](../../location_packs/#что-такое-пак-локаций).

## Что будет с объектами, если игрок выключит аддон?

При загрузке сейва объекты секций аддона пропускаются, игра не падает. Вместе с ними пропадает всё, что лежало внутри (предметы тайника), а метки этих объектов на карте снимаются. Объекты с секциями **базы** остаются в мире. Поэтому ящикам, отрядам и NPC давайте свои секции.

- Данные аддона (`m_data.my_stash`) остаются в сейве. После включения аддон их прочтёт: проверяйте по секции, что объект с этим id ещё ваш.
- Таблицы `[id] = ...` чистите по событию `on_save_objects_skipped`.

Подробнее: [Объекты выключенного аддона](../../saves/#объекты-выключенного-аддона), [Свои данные аддона по id объектов](../../saves/#свои-данные-аддона-по-id-объектов).

## Будет ли мой отряд респауниться?

Сам по себе — нет. Респаун смартов (`respawn_params` в логике смартов) в GW убран. Отряды группировки создаёт экономика группировок, и секция у них всегда `<группировка>_sim_squad_<ранг>`. Ранг берётся по весам из `misc\faction_squad_spawn_logic\<режим рангов>\<группировка>.ltx`. Чтобы ваши NPC встречались в респауне, допишите их в состав отрядов базы:

```ini
; gamedata\configs\misc\squad_descr\mod_stalker_default_squads_my_squad.ltx
![stalker_sim_squad_advanced]
>npc_random = my_squad_stalker   ; дописать в список: NPC базы остаются
```

- Размер отрядов игрок может переопределить в редакторе фракций (`misc\squad_descr\custom\<группировка>.ltx`). Состав `npc_random` берётся из конфига.

Подробнее: [Что умеет DLTX?](../configs_strings/#что-умеет-dltx)

## Можно ли добавить точку старта игрока?

Во всех режимах, кроме обычного (`vs_<группировка>`, `empty`), — `configs\plugins\new_game_start_locations\<режим>.ltx`, строки `смарт = уровень` в секции группировки. В обычном режиме (`default`) список строится сам: базы и лагеря, где группировка стоит в `default(_custom).ltx`.

```ini
; gamedata\configs\plugins\new_game_start_locations\mod_vs_army_my_start.ltx
![stalker]
esc_smart_terrain_derevnya = l01_escape
```

- Строка `отряд = 1, stalker` на базе в патче `default.ltx` (вопрос выше) добавляет эту базу в точки старта сталкеров обычного режима.

Подробнее: [DLTX: синтаксис](../../patches/#синтаксис).

## Почему отряд не появился?

| Симптом | Причина |
|---|---|
| патч `default.ltx` не сработал | игра не новая; или игрок открывал редактор баз, и читается `default_custom.ltx` без вашего патча |
| строка отряда пропущена | группировка неиграбельна в редакторе фракций |
| в логе `skip missing squad section` (с `-logs`) | опечатка в имени секции отряда |
| Lua ничего не создал | смарт с этим именем не найден: опечатка или активен пак локаций |
| отряд создан, но ушёл | им управляет симуляция, место отряду не закреплено |

Подробнее: [Где смотреть](../../troubleshooting/#где-смотреть).
