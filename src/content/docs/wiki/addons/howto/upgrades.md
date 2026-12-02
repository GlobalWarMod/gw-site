---
title: "Как сделать: апгрейды"
description: "Короткие ответы для аддонов, которые дают апгрейды своему оружию и костюмам или добавляют апгрейды в деревья базы."
sidebar:
  label: "Апгрейды"
  order: 102
importedUpdated: 2026-11-15
---

Короткие ответы для аддонов, которые дают апгрейды своему оружию и костюмам или добавляют апгрейды в деревья базы.

## Как устроено дерево апгрейдов?

У предмета три ключа: `upgrades` — корневые группы, `upgrade_scheme` — шаблон клеток окна механика, `installed_upgrades` — апгрейды, которые стоят сразу при появлении предмета. Дальше цепочка секций:

```ini
; выдержка из конфигов базы (не пример для копирования)
[wpn_ak74_n]                    ; предмет
upgrades       = up_gr_firstab_ak74, ...     ; корневые группы
upgrade_scheme = upgrade_scheme_ak74         ; шаблон из inventory_upgrade.xml

[up_gr_firstab_ak74]            ; группа: из неё ставится один апгрейд
elements = up_firsta_ak74

[up_firsta_ak74]                ; апгрейд: клетка, иконка, строки
scheme_index = 0, 0             ; колонка, строка в шаблоне
effects      = up_gr_firstcd_ak74            ; группы, открытые после него
section      = up_sect_firsta_ak74

[up_sect_firsta_ak74]           ; что меняет: числа прибавляются к ключам
cost           = 1600           ; цена у механика
cam_dispersion = -0.16
```

- Деревья оружия — `configs\weapons\upgrades\w_*_up.ltx`, костюмов и шлемов — `configs\misc\outfit_upgrades\*.ltx`, шаблоны клеток — `configs\ui\inventory_upgrade.xml` и `inventory_upgrade_16.xml`.
- Каждой клетке шаблона нужен апгрейд с её `scheme_index`, иначе окно механика падает: `Upgrade with index <x,y> in inventory item [...] does not exist!`. Апгрейд без клетки в шаблоне просто не виден.
- Секции `up_sect_*` читает и `inventory_upgrades.script` — через `item_upgrades.ltx`. Поэтому апгрейды кладите патчем файла, который подключён и туда, и в `system.ltx`: `weapons\weapon_upgrades.ltx` (оружие) или `misc\outfit_upgrades\<файл>.ltx` (костюмы). Секцию только в `mod_system_*.ltx` скрипт не найдёт, и окно механика упадёт на `Can't find section`.

Подробнее: [DLTX: синтаксис](../../patches/#синтаксис).

## Как дать апгрейды новому оружию или костюму?

Проще всего — унаследовать предмет от предмета базы: `upgrades`, `upgrade_scheme` и картинка окна механика придут от родителя, дерево будет как у базы.

```ini
; gamedata\configs\mod_system_my_ak.ltx
[my_ak]:wpn_ak74_n            ; дерево и шаблон АК-74 базы
; картинка в окне механика, путь от textures\ui\ без .dds
inv_upgrade_icon   = ui_icon_upgrade_equipment\weapons\my_ak
installed_upgrades = up_firsta_ak74          ; сразу с апгрейдом отдачи
```

- `inv_upgrade_icon` движок требует у каждого предмета с апгрейдами; от родителя придёт картинка АК базы.
- `installed_upgrades` — id апгрейдов (`up_*`), не `up_sect_*`.

Подробнее: [Как добавить новое оружие?](../items_npc/#как-добавить-новое-оружие)

## Как сделать своё дерево апгрейдов?

Нужны четыре вещи: апгрейды (патч `weapon_upgrades.ltx`), ключи предмета, свой шаблон клеток (патчи двух XML окна) и строки. Пример — цепочка из двух апгрейдов.

```ini
; gamedata\configs\weapons\mod_weapon_upgrades_my_ak.ltx
; патч weapon_upgrades.ltx: его видят и system.ltx, и item_upgrades.ltx
[up_sect_my_ak_rpm]
cost  = 3000                  ; цена у механика
value = +15                   ; число в подсказке
rpm   = +75                   ; прибавка к rpm оружия
[up_sect_my_ak_recoil]
cost           = 5000
value          = -20
cam_dispersion = -0.2

[up_my_ak_rpm]
scheme_index = 0, 0           ; колонка 0, клетка 0 шаблона
known        = 1              ; 0 - апгрейд "неизвестен", не ставится
effects      = up_gr_my_ak_recoil     ; следующий в цепочке
section      = up_sect_my_ak_rpm
property     = prop_rpm       ; свойство из [upgrades_properties]
name         = st_up_my_ak_rpm
description  = st_up_my_ak_rpm_descr
icon         = ui_inGame2_upgrade_AKM_74_2_1   ; иконка из textures_descr
; функторы - как у всех апгрейдов базы
precondition_functor   = inventory_upgrades.precondition_functor_a
precondition_parameter = true
effect_functor         = inventory_upgrades.effect_functor_a
effect_parameter       = something_here
prereq_functor         = inventory_upgrades.prereq_functor_a
prereq_tooltip_functor = inventory_upgrades.prereq_tooltip_functor_a
prereq_params          =

; второй - копия первого со своими ключами
[up_my_ak_recoil]:up_my_ak_rpm
scheme_index = 0, 1
effects      =                ; конец цепочки (иначе унаследует)
section      = up_sect_my_ak_recoil
property     = prop_recoil
name         = st_up_my_ak_recoil
description  = st_up_my_ak_recoil_descr

[up_gr_my_ak_rpm]
elements = up_my_ak_rpm
[up_gr_my_ak_recoil]
elements = up_my_ak_recoil
```

```ini
; gamedata\configs\mod_system_my_ak.ltx - ключи в секции оружия
[my_ak]:wpn_ak74_n
upgrades           = up_gr_my_ak_rpm
upgrade_scheme     = upgrade_scheme_my_ak
installed_upgrades =
inv_upgrade_icon   = ui_icon_upgrade_equipment\weapons\my_ak
```

```xml
<!-- gamedata\configs\ui\mod_inventory_upgrade_my_ak.xml -->
<!-- патч inventory_upgrade.xml; тот же файл с именем -->
<!-- mod_inventory_upgrade_16_my_ak.xml - для 16:9 -->
<w>
	<templates>
		<!-- шаблон: колонки и клетки; point_* - лампочка на картинке -->
		<template name="upgrade_scheme_my_ak" override="add">
			<column>
				<cell x="0" y="24" point_x="120" point_y="190"/>
				<cell x="0" y="126" point_x="200" point_y="195"/>
			</column>
		</template>
	</templates>
</w>
```

```xml
<?xml version="1.0" encoding="utf-8"?>
<!-- gamedata\configs\text\rus\st_my_ak_upgrades.xml; в text\eng\ - то же -->
<string_table>
	<string id="st_up_my_ak_rpm"><text>Ускоренный затвор</text></string>
	<string id="st_up_my_ak_rpm_descr"><text>Темп выше.</text></string>
	<string id="st_up_my_ak_recoil"><text>Дульный тормоз</text></string>
	<string id="st_up_my_ak_recoil_descr"><text>Отдача ниже.</text></string>
</string_table>
```

- Своя иконка апгрейда (90x44) — своя `.dds` и описание в `configs\ui\textures_descr\` аддона, см. "[Как заменить картинку интерфейса?](../ui/#как-заменить-картинку-интерфейса)".
- Во втором и третьем столбце шаблонов базы `x` = 100 и 200, в `_16` — 80 и 160.
- Для костюма — то же, апгрейды в патче `misc\outfit_upgrades\<файл>.ltx`, свойства `prop_armor`, `prop_chem` и др.

Подробнее: [XMLOverride: патчи XML](../../patches/#xmloverride-патчи-xml).

## Как добавить один апгрейд в существующее дерево?

Апгрейд и группу объявите как в своём дереве, а встройте её `>effects` к апгрейду базы (или `>upgrades` к предмету — новая корневая группа). Сложность в клетке: все шаблоны базы заняты полностью. Добавить клетку в шаблон базы нельзя — его делят разные деревья (`upgrade_scheme_ak74` — у 22 стволов), и у остальных окно упадёт. Поэтому предмету — копию шаблона с одной новой клеткой.

```ini
; gamedata\configs\weapons\mod_weapon_upgrades_my_upgrade.ltx
[up_sect_my_ak74_mag]
cost          = 4000
value         = +10
ammo_mag_size = +10

; от апгрейда базы: функторы и иконка; свои - ключи ниже
[up_my_ak74_mag]:up_fourte_ak74
scheme_index = 2, 5           ; новая клетка (в шаблоне ниже)
effects      =                ; не наследовать >effects родителя
section      = up_sect_my_ak74_mag
property     = prop_ammo_size
name         = st_up_my_ak74_mag
description  = st_up_my_ak74_mag_descr

[up_gr_my_ak74_mag]
elements = up_my_ak74_mag

; открыть после "Удобства 3" базы (клетка 2, 4 - прямо над новой)
![up_fourte_ak74]
>effects = up_gr_my_ak74_mag
```

```ini
; gamedata\configs\mod_system_my_upgrade.ltx
![wpn_ak74_n]                 ; псевдоним wpn_ak74 получит то же
upgrade_scheme = upgrade_scheme_my_ak74
```

```xml
<!-- gamedata\configs\ui\mod_inventory_upgrade_my_upgrade.xml -->
<!-- копия upgrade_scheme_ak74 + последняя клетка; для 16:9 - -->
<!-- mod_inventory_upgrade_16_my_upgrade.xml с x 0/80/160 -->
<w>
	<templates>
		<template name="upgrade_scheme_my_ak74" override="add">
			<column>
				<cell x="0" y="24" point_x="80" point_y="185"/>
				<cell x="0" y="126" point_x="101" point_y="183"/>
				<cell x="0" y="228" point_x="112" point_y="186"/>
				<cell x="0" y="330" point_x="105" point_y="193"/>
				<cell x="0" y="409" point_x="111" point_y="163"/>
			</column>
			<column>
				<cell x="100" y="24" point_x="137" point_y="189"/>
				<cell x="100" y="102" point_x="89" point_y="194"/>
				<cell x="100" y="151" point_x="146" point_y="196"/>
				<cell x="100" y="204" point_x="229" point_y="205"/>
				<cell x="100" y="253" point_x="158" point_y="194"/>
				<cell x="100" y="330" point_x="122" point_y="194"/>
				<cell x="100" y="409" point_x="306" point_y="212"/>
			</column>
			<column>
				<cell x="200" y="0" point_x="90" point_y="179"/>
				<cell x="200" y="49" point_x="72" point_y="193"/>
				<cell x="200" y="126" point_x="135" point_y="199"/>
				<cell x="200" y="228" point_x="185" point_y="193"/>
				<cell x="200" y="330" point_x="82" point_y="211"/>
				<!-- новая клетка: scheme_index = 2, 5 -->
				<cell x="200" y="409" point_x="150" point_y="200"/>
			</column>
		</template>
	</templates>
</w>
```

- `>effects` / `>upgrades` дописывают в список: такие же правки других аддонов применятся все. Шаблон и `upgrade_scheme` предмета — один на всех: если два аддона меняют его одному предмету, победит один (`dltx_conflicts`).
- Дерево АК-74 есть только у `wpn_ak74_n` (и его псевдонима). Перед правкой чужого дерева найдите все предметы с этими `upgrades` — шаблон нужен каждому.

Подробнее: [DLTX: синтаксис](../../patches/#синтаксис), [XMLOverride: патчи XML](../../patches/#xmloverride-патчи-xml).

## Как поменять параметры одного предмета из кода: «виртуальные апгрейды»

Lua и плагин читают параметры конкретного предмета (вес, защиты, свойства артефакта — `item_params` у плагина), но записать их нельзя: движок не хранит параметры экземпляра и при каждом спавне и загрузке собирает предмет заново из секции и установленных апгрейдов. Записанное в память пропало бы на первой загрузке или смене уровня.

Единственный способ изменить **один** предмет («этот костюм легче на 1 кг», «этот артефакт сильнее») — поставить ему апгрейд. Апгрейды движок сохраняет вместе с предметом и сам применяет заново после загрузки. «Виртуальный» апгрейд — обычный апгрейд дерева предмета, который механик не видит (у него нет клетки в шаблоне окна) и который аддон ставит из кода.

Пример: аддон облегчает костюм спецназа (`specops_outfit`) ступенями по 1 кг, до трёх ступеней.

```ini
; gamedata\configs\misc\outfit_upgrades\mod_o_specops_outfit_up_my_light.ltx
; Патч o_specops_outfit_up.ltx: этот файл подключён и в system.ltx, и в item_upgrades.ltx,
; который читает inventory_upgrades.script (см. «Как устроено дерево апгрейдов?»).

; Что меняет ступень: числа ПРИБАВЛЯЮТСЯ к ключам предмета. Хотя бы один ключ должен быть
; знаком классу предмета (inv_weight знают все предметы), иначе установка - вылет
; "Upgrade <...> is EMPTY or FAILED". cost не пишем: он прибавился бы к цене предмета.
[up_sect_my_light_1]
inv_weight = -1
[up_sect_my_light_2]:up_sect_my_light_1
[up_sect_my_light_3]:up_sect_my_light_1

; Общая часть апгрейдов. Сама секция в дерево не входит (её нет ни в одной группе),
; все ключи ниже обязательны: без любого из них движок падает при загрузке дерева (старт игры).
[up_my_light_base]
known       = 1                          ; 0 - апгрейд "неизвестен", install_upgrade откажет
effects     =                            ; после ступени новые группы не открываются
property    = prop_weight                ; свойство из [upgrades_properties]
name        = st_up_my_light             ; строки - в text\rus и text\eng аддона
description = st_up_my_light_descr
icon        = ui_inGame2_upgrade_specops_outfit_1  ; не показывается, но ключ нужен
; Свои функторы, а не inventory_upgrades.*_functor_a базы: функтор базы без механика
; рядом запрещает установку, а effect_functor_a снимает с игрока деньги (cost секции).
precondition_functor   = my_light_upgrades.precondition
precondition_parameter = true            ; параметры функторов не пустые, как у базы
effect_functor         = my_light_upgrades.effect
effect_parameter       = something_here
prereq_functor         = my_light_upgrades.prereq
prereq_params          =

; Ступени. scheme_index - клетка окна механика: такой клетки в шаблоне upgrade_scheme_specops
; нет, поэтому механик апгрейд не видит и окно не падает. Индексы у ступеней разные.
[up_my_light_1]:up_my_light_base
scheme_index = 90, 0
section      = up_sect_my_light_1
[up_my_light_2]:up_my_light_base
scheme_index = 90, 1
section      = up_sect_my_light_2
[up_my_light_3]:up_my_light_base
scheme_index = 90, 2
section      = up_sect_my_light_3

; Из группы ставится только ОДИН апгрейд. Чтобы ступени складывались, у каждой своя группа.
[up_gr_my_light_1]
elements = up_my_light_1
[up_gr_my_light_2]
elements = up_my_light_2
[up_gr_my_light_3]
elements = up_my_light_3
```

```ini
; gamedata\configs\mod_system_my_light.ltx
; Группы - корневые в дереве костюма. ">" дописывает в конец списка: группы базы
; и такие же правки других аддонов остаются (см. DLTX: синтаксис).
![specops_outfit]
>upgrades = up_gr_my_light_1, up_gr_my_light_2, up_gr_my_light_3
```

```lua
-- gamedata\scripts\my_light_upgrades.script

-- Функторы апгрейдов (имена - в секции up_my_light_base). Движок вызывает их и при загрузке дерева.
-- precondition: 0 - ставить можно (1 и 2 - нельзя). Проверку "что можно" делает lighten ниже.
function precondition(param, section)
  return 0
end

-- effect: после установки (loading == 0) и при загрузке сейва (loading == 1). Денег не снимаем.
function effect(param, section, loading)
end

-- prereq: текст "чего не хватает" для окна механика. Апгрейд там не виден - пусто.
function prereq(param, section)
  return ""
end

-- Секции предметов, в дерево которых добавлены ступени. install_upgrade с апгрейдом не из дерева
-- предмета на релизной сборке движка падает - проверяем секцию до вызова.
local ITEMS = {specops_outfit = true}
local STEPS = {"up_my_light_1", "up_my_light_2", "up_my_light_3"}

-- Облегчить костюм (game_object предмета онлайн) на одну ступень.
-- true - поставлено; false - не тот предмет или все ступени уже стоят.
function lighten(item)
  if not item or not ITEMS[item:section()] then
    return false
  end
  for _, up in ipairs(STEPS) do
    if not item:has_upgrade(up) then
      -- проверки дерева, функторы, применение ключей up_sect_*; движок шлёт item_on_upgrade
      return item:install_upgrade(up)
    end
  end
  return false
end
```

- Плагин ставит те же апгрейды функцией `item_install_upgrade(self, item, "up_my_light_1", 0)`: апгрейд не из дерева предмета — `GWP_ERROR_INVALID_ARGUMENT` (без вылета), уже стоит — `GWP_ERROR_INVALID_STATE`. Флаг `GWP_UPGRADE_NO_CHECKS` здесь не подходит: он только записывает апгрейд, ключи применятся лишь после загрузки (см. "[Plugin API: апгрейды](../../../plugins/api/items/#апгрейды)").
- Результат видно сразу: вес в окне инвентаря, `item_params` у плагина. Апгрейд уходит в сейв с предметом и переживает смену уровня и офлайн.
- Ступени работают для всех предметов с этой секцией: дерево у секции общее. Другой костюм — свой `>upgrades` в его секции и его имя в `ITEMS`.

**Ограничения.**

- **Значения дискретные.** Можно только то, что заранее объявлено секциями `up_sect_*`: «−1 кг», «−2 кг», а не «−1,37 кг». Для плавной величины (износ, вес по формуле) приём не годится.
- **Снять апгрейд нельзя.** У движка нет обратной операции: апгрейд прибавляет к параметрам, а базовые значения секции после загрузки не хранятся. «Вернуть как было» — только новый предмет той же секции (с новым id). Поэтому ступени — только в одну сторону, а «временный» эффект так не сделать.
- **Из группы — один апгрейд.** Складывающиеся ступени — каждая в своей группе (как в примере); варианты «или-или» — в одной группе.
- **Только предмет с деревом апгрейдов.** У предмета должны быть `upgrades`, `upgrade_scheme` и `inv_upgrade_icon` (свои или от родителя): без `inv_upgrade_icon` окно механика падает на `R_ASSERT2` (`Item '...' doesn't has property 'inv_upgrade_icon'`), а у шаблона базы каждой клетке нужен апгрейд дерева. Предмету без дерева проще всего дать дерево родителя (раздел «Как дать апгрейды новому оружию или костюму?») и дописать к нему свои группы.
- **Секции оформляйте полностью.** Нет `name`, `description`, `icon`, `section`, `property`, `scheme_index`, `effects` или любого из функторов — вылет при загрузке дерева, то есть при старте новой игры или загрузке сейва (`Can't find variable ... in [...]`). Функтор, которого нет в скриптах, — тоже вылет (`Failed to get precondition functor`).
- Выключили аддон — ступени, которых больше нет в дереве, снимаются с предмета при загрузке сейва (раздел ниже).

Подробнее: [Plugin API: параметры предмета](../../../plugins/api/items/#параметры-предмета-item_params), [событие item_on_upgrade](../../lua_api/#цена-отмена-сделки-подбора-выброса-и-новости-апгрейд).

## Какие механики могут поставить апгрейд?

Механик — NPC с `<mechanic_mode>1</mechanic_mode>` в описании персонажа: в разговоре у него кнопка ремонта. Ограничения по апгрейдам — в `configs\misc\stalkers_upgrade_info.ltx`: секция `[<секция NPC>_upgr]`, ключ — `up_sect_*`. Нет строки — апгрейд ставит любой механик, были бы деньги (цена — `cost` из `up_sect_*`).

```ini
; gamedata\configs\misc\mod_stalkers_upgrade_info_my_upgrade.ltx
; патч дерева stalkers_upgrade_info.ltx (секции - в upgrade_infos\)
; механик Затона - только после третьего задания на инструменты
![zat_a2_stalker_mechanic_upgr]
up_sect_my_ak74_mag = {+zat_a2_stalker_mechanic_upgrade_tier_3} true, false
![bar_visitors_stalker_mechanic_upgr]
up_sect_my_ak74_mag = false   ; механик Бара этот апгрейд не ставит
```

- Значение: `true`, `false` или условие (condlist). Подсказку о том, чего не хватает, даёт эффект в конце условия, как у базы: `... true, false %=upgrade_hint(st_upgr_condlist)%`.
- Инфопоршни `<механик>_upgrade_tier_1..3` выдают задания механика на наборы инструментов (`misc\tasks\tasks_by_level\tm_*.ltx`).
- Свой механик — свой NPC с `mechanic_mode`, см. "[Как добавить своего NPC](../items_npc/#как-добавить-своего-npc-профиль-персонажа-диалог)".

Подробнее: [DLTX: синтаксис](../../patches/#синтаксис).

## Что будет с сейвом, если выключить аддон с апгрейдами?

Сейв грузится. Предметы с секциями аддона пропадают. Предмет базы остаётся, а апгрейд аддона, которого больше нет в дереве, снимается — из предмета и из его объекта ALife. Деньги за него не возвращаются. В лог:

```
~ [save] wpn_ak74_5123 [wpn_ak74] (id 5123): its upgrade 'up_my_ak74_mag' is not in the upgrades of now - dropped
```

- Патчи шаблона и `upgrade_scheme` уходят вместе с аддоном: у предмета снова шаблон базы, и ни одна клетка не остаётся без апгрейда.

Подробнее: [Объекты выключенного аддона](../../saves/#объекты-выключенного-аддона).

## Почему апгрейда не видно или окно механика падает?

| Симптом | Причина |
|---|---|
| `Upgrade with index <x,y> ... does not exist!` | в шаблоне клетка, для которой в дереве предмета нет апгрейда (клетку добавили в общий шаблон) |
| `Can't find section 'up_sect_...'` | `up_sect_*` объявлен только в `mod_system_*.ltx`: скрипт читает `item_upgrades.ltx` |
| апгрейда нет в окне | его `scheme_index` нет в шаблоне или группа не подключена (`effects` / `upgrades`) |
| апгрейд красный, не ставится | `known = 0`, у механика `false` в `stalkers_upgrade_info.ltx` или не хватает денег |
| вместо названия — `st_up_my_ak_rpm` | нет строки в текущем языке |
| в 16:9 окно падает или схема чужая | шаблон есть только в `inventory_upgrade.xml`: нужен и патч `mod_inventory_upgrade_16_*.xml` |
