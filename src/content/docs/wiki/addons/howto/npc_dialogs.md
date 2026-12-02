---
title: "Как сделать: NPC и диалоги"
description: "Короткие ответы для аддонов с персонажами и разговорами. Файлы базы не копируются: свои XML дописываются в списки system.ltx патчем DLTX, XML базы правятся патчами XMLOverride.…"
sidebar:
  label: "NPC и диалоги"
  order: 103
importedUpdated: 2026-11-15
---

Короткие ответы для аддонов с персонажами и разговорами. Файлы базы не копируются: свои XML дописываются в списки `system.ltx` патчем DLTX, XML базы правятся патчами XMLOverride. Имена, реплики и подсказки — id строк в `text\rus\` и `text\eng\`, см. "[Как добавить свои строки перевода?](../configs_strings/#как-добавить-свои-строки-перевода)".

## Как сделать своего уникального NPC?

Нужны профиль (`<character>`), описание персонажа (`<specific_character>`) и патч `system.ltx`: он дописывает оба файла в списки `[profiles]` и объявляет секцию, по которой NPC создаётся в мире. Списки перечитываются при каждой сборке контента, поэтому новые id работают.

```xml
<?xml version="1.0" encoding="utf-8"?>
<!-- gamedata\configs\gameplay\my_npc_profile.xml -->
<!-- id профиля: на него ссылается character_profile секции NPC -->
<xml>
  <character id="my_npc">
    <class>my_npc</class>
    <specific_character>my_npc</specific_character>
  </character>
</xml>
```

```xml
<?xml version="1.0" encoding="utf-8"?>
<!-- gamedata\configs\gameplay\my_npc_character.xml -->
<xml>
  <!-- no_random: персонаж не достанется случайному NPC -->
  <specific_character id="my_npc" no_random="1">
    <!-- имя и биография - id строк, не текст -->
    <name>st_my_npc_name</name>
    <bio>st_my_npc_bio</bio>
    <!-- портрет, модель и голос - из базы -->
    <icon>ui_inGame2_nimble</icon>
    <visual>actors\stalker_neutral\stalker_nimble</visual>
    <snd_config>characters_voice\human_01\stalker\</snd_config>
    <map_icon x="1" y="0"/>
    <class>my_npc</class>
    <community>stalker</community>
    <terrain_sect>stalker_terrain</terrain_sect>
    <rank>9000</rank>
    <reputation>0</reputation>
    <money min="2000" max="2000" infinitive="0"/>
    <supplies>
      [spawn] \n
      wpn_knife \n
    </supplies>
    <!-- диалоги игрока с ним; actor_break_dialog - «До встречи» -->
    <actor_dialog>my_npc_dialog</actor_dialog>
    <actor_dialog>actor_break_dialog</actor_dialog>
  </specific_character>
</xml>
```

```ini
; gamedata\configs\mod_system_my_npc.ltx
![profiles]
>files                     = my_npc_profile
>specific_characters_files = my_npc_character
![dialogs]
>files = my_npc_dialogs                     ; gameplay\my_npc_dialogs.xml
![info_portions]
>files = my_npc_info                        ; gameplay\my_npc_info.xml

; секция NPC: по ней он создаётся в мире
[my_npc]:stalker
character_profile = my_npc                  ; id <character> профиля
spec_rank         = veteran
community         = stalker
story_id          = my_npc                  ; по нему скрипты находят NPC
```

```xml
<?xml version="1.0" encoding="utf-8"?>
<!-- gamedata\configs\text\rus\st_my_npc.xml (UTF-8) -->
<string_table>
  <string id="st_my_npc_name"><text>Тень</text></string>
  <string id="st_my_npc_bio"><text>Торговец-одиночка.</text></string>
</string_table>
```

- Все id (`my_npc`, строки, диалоги) начинайте с id аддона: профили и персонажи базы лежат в одном пространстве имён.

Подробнее: [Как добавить своего NPC](../items_npc/#как-добавить-своего-npc-профиль-персонажа-диалог), рабочий образец — `GlobalWar\addons\tests\test_globals_data`.

## Как поставить NPC в мир?

Создайте его один раз по секции: `alife():create(секция, позиция, level vertex, game vertex)`. Проверка `story_id` не даст создать второго при следующей загрузке.

```lua
-- gamedata\scripts\my_npc_main.script
local function spawn_once()
  -- NPC уже создан (story_id секции зарегистрирован) - выходим
  if get_story_object_id("my_npc") then return end
  -- точка: смарт-террейн Кордона (деревня новичков; имена смартов GW -
  -- секции configs\misc\simulation_objects_props.ltx)
  local smart = SIMBOARD.smarts_by_names["esc_smart_terrain_derevnya"]
  if not smart then return end
  alife():create("my_npc", smart.position,
    smart.m_level_vertex_id, smart.m_game_vertex_id)
end

function on_game_start()
  RegisterScriptCallback("actor_on_first_update", spawn_once)
end
```

- NPC хранится в сейве. Игрок выключил аддон — при загрузке NPC пропадёт, игра не падает ([Сейвы](../../saves/#объекты-выключенного-аддона)).

Подробнее: точная точка уровня, отряды, спавн при новой игре — "[Как поставить объект или NPC в точную точку?](../world_spawn/#как-поставить-объект-или-npc-в-точную-точку)".

## Как сделать свой диалог?

Диалог — XML из списка `[dialogs]` (см. патч выше). Реплики — id строк. Условия (`<precondition>`) и действия (`<action>`) — функции Lua `модуль.функция`; инфопоршни (`has_info`, `dont_has_info`, `give_info`) — без кода.

```xml
<?xml version="1.0" encoding="utf-8"?>
<!-- gamedata\configs\gameplay\my_npc_dialogs.xml -->
<game_dialogs>
  <dialog id="my_npc_dialog">
    <!-- виден, пока у игрока нет инфопоршня и функция вернёт true -->
    <dont_has_info>my_npc_paid</dont_has_info>
    <precondition>my_npc_dialogs.has_money</precondition>
    <phrase_list>
      <phrase id="0">
        <text>st_my_npc_dlg_0</text>     <!-- реплика игрока -->
        <next>1</next>
      </phrase>
      <phrase id="1">
        <text>st_my_npc_dlg_1</text>     <!-- ответ NPC -->
        <action>my_npc_dialogs.pay</action>
        <give_info>my_npc_paid</give_info>
      </phrase>
    </phrase_list>
  </dialog>
</game_dialogs>
```

```xml
<?xml version="1.0" encoding="utf-8"?>
<!-- gamedata\configs\gameplay\my_npc_info.xml: инфопоршни аддона -->
<game_information_portions>
  <info_portion id="my_npc_paid"/>
</game_information_portions>
```

```lua
-- gamedata\scripts\my_npc_dialogs.script
-- условие: собеседники (a, b), id диалога; вернуть true / false
function has_money(a, b)
  return db.actor:money() >= 1000
end

-- действие фразы: NPC - тот из двоих, у кого id не 0
function pay(a, b)
  local npc = dialogs.who_is_npc(a, b)
  db.actor:transfer_money(1000, npc)
end
```

- Инфопоршни сохраняются в сейв сами: «один раз за игру» удобно делать ими, без своего сохранения.
- Задание из диалога — в `<action>` вызовите `task_manager.get_task_manager():give_task("my_npc_task")`; секция задания — "[Как сделать задание](../lua_gameplay/#как-сделать-задание-квест)".

Подробнее: образцы условий и действий базы — `scripts\dialogs.script`, диалоги — `configs\gameplay\dialogs*.xml`.

## Как добавить диалог NPC базы, не копируя его файл?

Патч XMLOverride файла персонажа: найти `<specific_character>` по `id` и дописать `<actor_dialog>` с `override="add"`. Сам диалог — в своём XML из списка `[dialogs]`.

```xml
<?xml version="1.0" encoding="utf-8"?>
<!-- gamedata\configs\gameplay\mod_character_desc_escape_my_npc.xml -->
<!-- патч character_desc_escape.xml: корень и путь тегов как у цели -->
<xml>
  <!-- без override - только поиск узла по id (Сидорович) -->
  <specific_character id="esc_2_12_stalker_trader">
    <actor_dialog override="add">my_npc_sidor_dialog</actor_dialog>
  </specific_character>
</xml>
```

- У `actor_dialog` нет `id` / `name`, поэтому `add` дописывает узел, а не заменяет существующий.
- Id персонажа — `character_profile` его секции в `configs\creatures\spawn_sections\`; файл — поиск `<specific_character id="...">` в `configs\gameplay\`.
- Патч накладывается только на файл, который игра открывает сама. Диалоги из `#include "gameplay\character_dialogs.xml"` (обычные NPC `sim_default_*`) так не дописать — для них следующий вопрос.

Подробнее: [XMLOverride: патчи XML](../../patches/#xmloverride-патчи-xml).

## Как дать диалог всем NPC или NPC по условию?

Допишите диалог в инфопоршень `global_dialogs`: игра выдаёт его игроку при первом обновлении, а диалоги инфопоршней игрока доступны с любым собеседником. Кому показывать, решает `<precondition>` диалога.

```xml
<?xml version="1.0" encoding="utf-8"?>
<!-- gamedata\configs\gameplay\mod_info_portions_my_npc.xml -->
<game_information_portions>
  <info_portion id="global_dialogs">
    <dialog override="add">my_npc_rumor_dialog</dialog>
  </info_portion>
</game_information_portions>
```

- Условие «только торговцам»: `return character_community(dialogs.who_is_npc(a, b)) == "trader"`; один NPC базы — `dialogs.who_is_npc(a, b):profile_name() == "esc_2_12_stalker_trader"`.
- Работает и в старых сейвах: инфопоршень у игрока уже есть, а его список диалогов читается при каждом разговоре.

Подробнее: [XMLOverride: патчи XML](../../patches/#xmloverride-патчи-xml).

## Как сделать NPC торговцем?

Файл торговли — ключ `trade` в `[logic]` NPC. Логику своему NPC даёт ключ `custom_data` его секции. Ассортимент — секция из `buy_supplies`.

```ini
; gamedata\configs\scripts\my_npc\my_npc_logic.ltx
; в секцию [my_npc]: custom_data = scripts\my_npc\my_npc_logic.ltx
[logic]
trade      = misc\trade\trade_my_npc.ltx   ; путь от configs\
level_spot = trader                        ; значок торговца на карте
```

```ini
; gamedata\configs\misc\trade\trade_my_npc.ltx
#include "profiles\profiles.ltx"
#include "supplies_addons.ltx"
[trader]
buy_condition  = buy_condition_generic      ; что и почём он покупает
sell_condition = sell_condition_generic
buy_supplies   = supplies_my_npc

; роли supplies_addons_*: товары других аддонов достанутся и ему
[supplies_my_npc]:supplies_addons_all,supplies_addons_food
bread      = 9, 0.5                         ; предмет = количество, шанс
vodka      = 5, 1
```

- В имени секции NPC не должно быть `_trader`, `_mechanic`, `_medic`, `_medik`, `_barmen`, `_unik`, `_leader`: таким `xr_logic` логику из `custom_data` не ставит.
- Ключ `trade_config = <файл>` в секции NPC (system.ltx) главнее ключа `trade` логики: с ним NPC торгует своим товаром в любой логике, в том числе в любой работе смарта (у обычных работ ключа `trade` нет).
- Без ключей `trade_config` и `trade` файл выбирается по роли: подстроки имени NPC (`trader`, `medic`, `barmen`, `mechanic`), `level_spot`, файл группировки `trade_<группировка>.ltx`, иначе `trade_generic.ltx` (`trade_manager.resolve_trade_ini`).
- Предмет сразу всем торговцам роли — "[Как добавить предмет торговцу?](../items_npc/#как-добавить-предмет-торговцу)".

Подробнее: торговцы базы — `configs\misc\trade\trade_*.ltx`, их логика — `configs\scripts\<уровень>\*.ltx`.

## Как поставить своего торговца на смарты, вне войны группировок?

Как бармен «100 рентген»: отряд-одиночка группировки `trader` на смарте, логика — работа этого смарта. Правки базы не нужны.

```ini
; gamedata\configs\mod_system_my_addon.ltx
; в именах нет trader, mechanic, tech, medic, medik, barmen, unik, explorer, leader:
; по ним база и плагин считают отряд сервисным (торговец смарта) или не дают ему логику работы
[my_addon_vendor]:stalker
character_profile = my_addon_vendor
community         = trader              ; нейтрален ко всем
; файл торговли в любой работе смарта (без ключа - товар торговца группировки trader)
trade_config      = misc\trade\trade_my_addon.ltx

[my_addon_vendor_squad]:online_offline_group
faction        = trader                 ; вне симуляции: не воюет, не владеет смартом, не удаляется очисткой
npc            = my_addon_vendor
always_arrived = true
```

```lua
-- gamedata\scripts\my_addon_vendor.script
local TYPE_VENDOR = 120   -- свой тип работы (от gulag_general.FIRST_ADDON_JOB_TYPE_ID = 100), один раз и навсегда
local SMART = "bar_bar"
local vendor_id           -- id отряда; в сейве

-- работа торговца на его смарте: точка (вершина центра смарта), неуязвимость. Торговлю даёт trade_config секции НПС
local function provider(smart, gname, add)
  if gname ~= SMART then return end
  local name = gname .. "_my_addon_vendor"
  add({section = "logic@" .. name, job_type_id = TYPE_VENDOR}, table.concat({
    "[logic@" .. name .. "]",
    "active = beh@" .. name,
    "[beh@" .. name .. "]",
    "behavior_state = beh_move",
    "target = waypoint",
    "meet = meet@generic_lager",             -- есть в логике каждого смарта
    "invulnerable = {=actor_enemy} false, true",
    "pt1 = " .. smart.m_level_vertex_id .. ",60000,wait_na",   -- "вершина,задержка мс,анимация"
    "path_end = loop"
  }, "\n"))
end

local function spawn_once()
  local se = vendor_id and alife_object(vendor_id)
  if se and se:section_name() == "my_addon_vendor_squad" then return end   -- жив: не дублировать
  local smart = SIMBOARD.smarts_by_names[SMART]
  local squad = smart and sim_squad.create_squad(smart, nil, nil, "my_addon_vendor_squad", nil, 1)
  vendor_id = squad and squad.id
end

function on_game_start()
  sim_tables.ignore["my_addon_vendor_squad"] = true   -- с ним никто не воюет, симуляция его не двигает
  -- работу берёт только НПС торговца; приоритет выше работ игры (торговец смарта - 200)
  gulag_general.register_job_type(TYPE_VENDOR, {prior = 250, owner = "my_addon",
    precondition = function(se_obj) return se_obj:section_name() == "my_addon_vendor" end})
  gulag_general.register_job_provider("my_addon_vendor", provider)
  RegisterScriptCallback("actor_on_first_update", spawn_once)
  RegisterScriptCallback("save_state", function(m) m.my_addon_vendor = vendor_id end)
  RegisterScriptCallback("load_state", function(m) vendor_id = m.my_addon_vendor end)
end
```

- Логика из `custom_data` НПС на смарте не работает: смарт ставит ему логику своей работы. Поэтому поведение — в тексте работы, а торговля — ключ `trade_config` секции НПС.
- Торговец, который живёт на смарте как обычный сталкер (гуляет, сидит у костра, стоит на посту), — та же схема с приоритетом своей работы ниже работ игры: `prior = 1` (работы игры — от 3). Свою точку он займёт, только когда остальные работы заняты. Ключа `invulnerable` у работ игры нет — неуязвимость в любой работе даёт отмена хита: `RegisterScriptCallback("npc_on_before_hit", function(npc, power, dir, who, bone, hit_type, impulse, flags) if npc:section() == "my_addon_vendor" and not xr_conditions.actor_enemy(db.actor, npc) then flags.ret_value = false end end)`.
- Случайное имя по группировке, как у обычных НПС: `<name>GENERATE_NAME_stalker</name>` в `specific_character` (движок выбирает имя и фамилию при спавне; у группировки свой пул — `default_name_alias` конфига редактора фракций).
- Метка на карте: `level_spot = trader` в `[logic@...]` (значок ставит сама игра, только в онлайне) или свой тип метки — "[Как поставить метку на карту ПДА?](../pda/#как-поставить-метку-на-карту-пда)".
- Выброс и пси-шторм не убивают отряд со story id. Реестр `story_objects` в сейв не пишется — регистрируйте после каждой загрузки: `story_objects.get_story_objects_registry():register(vendor_id, "my_addon_vendor")`.
- Торговец базы закупает `buy_supplies` один раз. Регулярное пополнение — сами: `npc:buy_supplies(ini, секция)` раз в N игровых часов, пока НПС в онлайне и не разговаривает (`npc:is_talking()`).

Подробнее: рабочий пример с несколькими смартами из конфига, гибелью и пополнением — `gwd_base_building_vendor.script` аддона «Обустройство баз»; работы смарта — "[Работы: register_job_type и register_job_provider](../../lua_api/#работы-register_job_type-и-register_job_provider)".

## Как дать задание торговцу, лидеру или любому НПС без своего диалога?

Штатные диалоги работ — «Есть работа?», «Я выполнил задание», «Хочу отказаться» (`dm_sim_ordered_task_*`) — есть у сим-торговцев, лидеров группировок и рядовых НПС симуляции; у остальных (медики, механики, сюжетные НПС) база показывает общий диалог работ с теми же пунктами — только когда этому НПС есть что предложить, сдать или отменить. Задание, зарегистрированное `addons.register_task` с полем `givers`, попадает в список работ нужного НПС: свой диалог и патч `character_desc` не нужны. Кто предлагает, кто принимает сдачу и отмену — правила `givers`, `turn_in`, `cancel` (роль, в том числе `"regular"` — рядовой и `"commander"` — командир отряда, группировка, story id, `resting`, функция; `turn_in = "giver"` — сдать тому же НПС).

```lua
-- в on_load аддона: задание у лидера своей группировки, сдать - ему же или любому торговцу группировки
addons.register_task("my_addon_raid", {
  title = "st_my_addon_raid_title",
  givers = {role = "leader", faction = "actor"},
  turn_in = {{role = "leader", faction = "actor"}, {role = "trader", faction = "actor"}},
  complete = function(task) return has_alife_info("my_addon_raid_done") end,
  reward = {money = 5000}
})
```

Общий диалог — три диалога инфопоршня `global_dialogs` (способ из раздела «[Как дать диалог всем NPC или NPC по условию?](#как-дать-диалог-всем-npc-или-npc-по-условию)»), поэтому он работает и в старых сейвах. Второго пункта рядом со штатным не бывает. Подробно — "[Задание у любого НПС: общий диалог работ](../quests/#задание-у-любого-нпс-общий-диалог-работ)".

## Как добавить статью в энциклопедию, метку на карту или сообщение в ПДА?

Статья — строка в секции категории `configs\plugins\encyclopedia.ltx` (патч DLTX) и `dxr_encyclopedia.unlock_article`. Метка — свой тип в `ui\map_spots.xml` и `map_spots_16.xml` (патч XMLOverride) и `level.map_add_object_spot_ser`. Сообщение — `news_manager.send_tip`.

Подробнее: "[Как сделать: ПДА — энциклопедия, метки, сообщения](../pda/)": [энциклопедия](../pda/#как-добавить-статью-в-энциклопедию-пда), [метка](../pda/#как-поставить-метку-на-карту-пда), [сообщение](../pda/#как-отправить-сообщение-в-пда).
