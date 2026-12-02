---
title: "Как сделать: предметы, оружие, NPC и торговцы"
description: "Короткие ответы для аддонов, которые добавляют или меняют предметы и снаряжение. Всё делается патчами DLTX: файлы базы не копируются."
sidebar:
  label: "Предметы, оружие, NPC и торговцы"
  order: 80
importedUpdated: 2026-11-15
---

Короткие ответы для аддонов, которые добавляют или меняют предметы и снаряжение. Всё делается патчами DLTX: файлы базы не копируются.

## Как добавить новое оружие?

Объявите новую секцию патчем DLTX и унаследуйте её от похожего оружия базы. Свои у неё — только те ключи, что отличаются. В конфигах базы `wpn_ak74` — псевдоним, настоящая секция `wpn_ak74_n` (`configs\weapons\AR\w_ak74_n.ltx`).

```
my_ak\
  addon.ltx
      [addon]: id, version, type
  gamedata\
    configs\mod_system_my_ak.ltx
        новая секция оружия (патч дерева system.ltx)
    configs\text\rus\st_my_ak.xml
        строки; те же id - в text\eng\st_my_ak.xml
    meshes\dynamics\weapons\my_ak\my_ak_world.ogf
    meshes\dynamics\weapons\my_ak\my_ak_hud.ogf
        свои модели (необязательно: можно взять модели базы)
    textures\ui\ui_icon_equipment\weapons\my_ak.dds
        иконка (необязательно, см. вопрос об иконках)
```

```ini
; gamedata\configs\mod_system_my_ak.ltx
; Новое оружие: всё (патроны, апгрейды, звуки, баллистика)
; наследуется от АК-74 базы.
[my_ak]:wpn_ak74_n
; у базы здесь wpn_ak74_n: без замены скрипты прицелов примут
; my_ak за вариант АК-74 и при снятии прицела вернут АК базы
parent_section = my_ak
inv_name       = st_my_ak                  ; id строк, не текст
inv_name_short = st_my_ak
description    = st_my_ak_descr
cost           = 40000
rpm            = 750
; мировая модель, путь от meshes\
visual         = dynamics\weapons\my_ak\my_ak_world.ogf
hud            = my_ak_hud                 ; своя секция худа (ниже)
; иконка, путь от textures\ui\ без .dds
inv_icon       = ui_icon_equipment\weapons\my_ak

; Худ: наследуем худ АК-74 (позиции рук, анимации), меняем только модель
[my_ak_hud]:wpn_ak74_n_hud
item_visual    = dynamics\weapons\my_ak\my_ak_hud.ogf
```

```xml
<?xml version="1.0" encoding="utf-8"?>
<!-- gamedata\configs\text\rus\st_my_ak.xml - строки аддона (UTF-8) -->
<!-- в text\eng\ - тот же файл с английским текстом -->
<string_table>
	<string id="st_my_ak"><text>АК аддона</text></string>
	<string id="st_my_ak_descr"><text>Описание АК аддона.</text></string>
</string_table>
```

- Проверка: `g_spawn_to_inventory my_ak` в консоли (сборки не MASTER_GOLD); в логе — `* [addon:my_ak] ...mod_system_my_ak.ltx patches ...system.ltx`.
- Чтобы оружие встречалось в игре, добавьте его торговцам и NPC (вопросы ниже).
- Игрок выключил аддон — предметы аддона при загрузке сейва пропадают, игра не падает ([Сейвы](../../saves/#объекты-выключенного-аддона)).

Подробнее: [DLTX: синтаксис](../../patches/#синтаксис); модели и текстуры — [Модели и текстуры](../models_textures/).

## Как изменить характеристики оружия, не копируя файл?

Правка существующей секции — `![секция]` и только нужные ключи; остальное остаётся как в базе.

```ini
; gamedata\configs\mod_system_my_balance.ltx
; "!" - правка; без "!" секция заменилась бы целиком
![wpn_ak74_n]
cost          = 15000         ; задать или заменить ключ
ammo_mag_size = 45
>ammo_class   = ammo_9x39_ap  ; дописать элемент в конец списка
```

- Правьте настоящую секцию, а не псевдоним: `![wpn_ak74]` изменит только сам псевдоним `[wpn_ak74]:wpn_ak74_n`.
- Кто ещё правит те же ключи и кто победил — консоль `dltx_conflicts`.

Подробнее: [Рецепт 2. Правка оружия через DLTX](../../recipes/#рецепт-2-правка-оружия-через-dltx).

## Как удалить ключ, секцию или элемент списка?

В патче DLTX: ключ — `!ключ` внутри `![секция]`, элемент списка — `<ключ = элемент`, секцию — `!![секция]`.

- Удалять секции базы опасно: на них могут ссылаться торговцы, NPC и сейвы. Обычно хватает правки ключей.

Подробнее: "[Что умеет DLTX?](../configs_strings/#что-умеет-dltx)", [DLTX: синтаксис](../../patches/#синтаксис).

## Как добавить новый костюм?

Так же, как оружие: новая секция от похожего костюма базы (`configs\misc\outfit\*.ltx`).

```ini
; gamedata\configs\mod_system_my_suit.ltx
[my_suit]:stalker_outfit
inv_name     = st_my_suit
description  = st_my_suit_descr
; textures\ui\ui_icon_equipment\outfit\my_suit.dds
inv_icon     = ui_icon_equipment\outfit\my_suit
visual       = dynamics\outfit\my_suit                    ; модель на земле
; модель игрока в костюме
actor_visual = actors\my_suit\my_suit_actor.ogf
cost         = 12000
```

- Защита, вес и размер иконки (`inv_grid_width` / `inv_grid_height`) наследуются; меняйте только нужное.

Подробнее: [DLTX: синтаксис](../../patches/#синтаксис).

## Как сделать иконку предмета?

В этой сборке у каждого предмета своя текстура иконки: ключ `inv_icon` — путь от `textures\ui\` без `.dds`. Размер в клетках — `inv_grid_width` / `inv_grid_height`, картинка растягивается на них. `inv_grid_x` / `inv_grid_y` для иконки в инвентаре не нужны.

```ini
![my_ak]
; gamedata\textures\ui\ui_icon_equipment\weapons\my_ak.dds
inv_icon             = ui_icon_equipment\weapons\my_ak
inv_grid_width       = 5                                 ; ширина в клетках
inv_grid_height      = 2
; у оружия базы: иконка рисуется по 3D-модели
use_dynamic_inv_icon = true
```

- Иконку можно снять с 3D-модели другой секции: `inv_icon_model = <секция или модель>` — например, набор, который ставит мебель, показывает в инвентаре саму мебель, а `inv_icon` остаётся запасной (пока снимок не готов и на старом движке). Подробнее: [Иконка из модели другой секции](../../../features/dynamic_inventory_icons/#иконка-из-модели-другой-секции-inv_icon_model).
- Иконку предмета базы меняют заменой его `.dds` по тому же пути (см. [Модели и текстуры](../models_textures/)).

Подробнее: [Замена файлов и конфликты](../../files/#замена-файла-базы).

## Как добавить предмет торговцу?

Одним патчем — сразу всем торговцам нужной роли. В `configs\misc\trade\supplies_addons.ltx` объявлены пустые секции по ролям; их наследует ассортимент каждого торговца (секция из `buy_supplies` его файла `trade_<...>.ltx`). Строки — `предмет = количество, вероятность`. Цены — в профилях `misc\trade\profiles\`, для аддонов там есть пустые секции `*_modded`.

```ini
; gamedata\configs\misc\trade\mod_supplies_addons_my_ak.ltx
; патч supplies_addons.ltx (лежит рядом с ним)
![supplies_addons_weapons]
my_ak            = 1, 0.5     ; 1 штука с вероятностью 50% при закупке торговца
![supplies_addons_ammo]
ammo_my_ak       = 5, 1
```

```ini
; gamedata\configs\misc\trade\profiles\modded\mod_weapons_modded_my_ak.ltx
; цены для всех торговцев: weapons_modded.ltx подключён в профили
; каждого trade_*.ltx, а патч действует на всё дерево
![sell_weapons_modded]
my_ak = 1.4, 1.5              ; как у оружия базы
![buy_weapons_modded]
my_ak = 0.2, 0.2
```

| Секция | Торговцы |
|---|---|
| `supplies_addons_all` | все, у кого есть ассортимент (66 файлов) |
| `supplies_addons_weapons` | оружие и обвес (44) |
| `supplies_addons_ammo` | патроны и гранаты: торговцы оружием и продавцы патронов (49) |
| `supplies_addons_outfits` | костюмы и шлемы (50) |
| `supplies_addons_medic` | медики и торговцы с большой аптечкой (15) |
| `supplies_addons_food` | бармены и продавцы еды (16) |
| `supplies_addons_artefacts` | учёные, артефакты (3) |
| `supplies_addons_tech` | ремонт: механики и продавцы масел, клея, заплаток, ремкомплектов (44) |

- Кто входит в каждую роль — в комментарии `supplies_addons.ltx`. Кому достанется предмет аддона: `python utils\check_trade_supplies.py --addon <папка аддона>` из папки `GlobalWar`.
- Своя строка торговца главнее строки роли: если он уже продаёт предмет, его количество и вероятность остаются.
- Торговец закупает ассортимент при первом обновлении, повторно — только когда `buy_supplies` выбрал другую секцию. Проверяйте в новой игре: уже закупившийся торговец старого сейва новых строк не получит.
- Предмет одному торговцу — патч его файла (ключ `trade` в логике NPC; без него — по роли или группировке, например `trade_stalker.ltx`): `mod_trade_stalker_my_ak.ltx` с `![supplies_generic]`. Секция объявлена в каждом файле отдельно, патч действует только на торговцев с этим файлом. У части торговцев секций несколько (у Сахарова ещё `supplies_for_ecolog`) — смотрите `buy_supplies`.
- Для костюмов, патронов и прочего — свои файлы цен в `profiles\modded\` (`outfits_modded.ltx`, `ammo_modded.ltx` ...).
- Кроме артефактов: `profiles\modded\artefacts_modded.ltx` и `artefacts_stalker_modded.ltx` не подключены, патч к ним не действует. Цены артефактов — патчем `profiles\artefacts.ltx` и `artefacts_rest_stalkers.ltx`, см. "[Как продавать артефакт учёным?](../artefacts_anomalies/#как-продавать-артефакт-учёным)".
- Образец — `GlobalWar\addons\tests\test_trade_supplies`.

Подробнее: [Имя и место файла-патча](../../patches/#имя-и-место-файла-патча).

## Как выдать оружие NPC группировки?

Оружие NPC при появлении выдаёт `gm_armament.script` по файлу `configs\misc\armament\<группировка>.ltx` (`stalker`, `dolg`, `killer`, `army` ...). Каждая секция — вариант снаряжения для ранга; из подходящих по рангу выбирается случайная. Добавьте свою секцию:

```ini
; gamedata\configs\misc\armament\mod_stalker_my_ak.ltx
; патч misc\armament\stalker.ltx
[my_ak_professional]          ; новая секция: имя любое, лучше с id аддона
; обязательно: novice, trainee, experienced, professional, veteran, expert,
; master, legend; leader - NPC, в секции которых есть "_leader"
rank     = professional
; оружие и шансы; сумма в каждом random_N ровно 100
random_0 = my_ak, 70, wpn_ak74_n, 30
medkit   = 1, 0.5             ; прочие предметы: количество, вероятность (0..1)
```

- Не дописывайте `>random_0` к секциям базы: сумма шансов перестанет быть 100, и `gm_armament` выдаст ошибку.
- Если игрок сохранил вооружение группировки в редакторе фракций, игра читает `misc\armament\custom\<группировка>.ltx` вместо базового файла — патч базового файла тогда не действует.
- Пачка патронов к оружию выдаётся сама (первый тип из `ammo_class`).

Подробнее: [DLTX: синтаксис](../../patches/#синтаксис).

## Как добавить предмет в стартовый набор новой игры?

Набор на выбор при старте новой игры — `configs\plugins\new_game_loadouts.ltx`. Строка: `предмет = в_списке_выбора, количество, очки`: `false` — сразу в инвентарь, `true` — в список выбора за очки.

```ini
; gamedata\configs\plugins\mod_new_game_loadouts_my_ak.ltx
; секция для аддонов: её наследуют наборы всех группировок
![custom]
my_ak = true, 1, 1500         ; в списке выбора у всех, 1 штука за 1500 очков

![stalker_loadout]            ; только старт за свободных сталкеров
my_ak = false, 1, 0           ; сразу в инвентарь, бесплатно
```

- Патроны к выбранному оружию (1–2 пачки) добавляются сами.

Подробнее: [DLTX: синтаксис](../../patches/#синтаксис).

## Как добавить своего NPC (профиль, персонажа, диалог)?

Свои XML положите в `gamedata\configs\gameplay\` аддона и допишите их в списки `system.ltx` патчем. Эти данные перечитываются при каждой сборке контента, поэтому новые id работают.

```ini
; gamedata\configs\mod_system_my_npc.ltx
![profiles]
; gameplay\my_npc_profile.xml (<character id=...>)
>files                     = my_npc_profile
; gameplay\my_npc_character.xml (<specific_character id=...>)
>specific_characters_files = my_npc_character
![dialogs]
>files = my_npc_dialogs                          ; gameplay\my_npc_dialogs.xml
![info_portions]
>files = my_npc_info                             ; gameplay\my_npc_info.xml
```

- `>files` дописывает имя в список: файлы базы остаются.
- Имена, биографии и реплики — id строк в `text\<язык>\`.
- Новую группировку дописывайте только в конец `communities` секции `game_relations`: сейв хранит её позицию в списке.

Подробнее: [Что перечитывается](../../troubleshooting/#что-не-подхватывается-или-требует-перезапуска), рабочий образец — `GlobalWar\addons\tests\test_globals_data`.

## Почему предмет не появился или называется id?

| Симптом | Причина |
|---|---|
| вместо названия — `st_my_ak` | нет строки в текущем языке: кладите строки и в `text\rus\`, и в `text\eng\` |
| `Can't find section` | родитель новой секции назван с опечаткой или его нет |
| патч не применился, ключи базы пропали | см. "[Почему патч не применяется?](../configs_strings/#почему-патч-не-применяется)" |

Подробнее: [Частые ошибки патчей](../../patches/#частые-ошибки).
