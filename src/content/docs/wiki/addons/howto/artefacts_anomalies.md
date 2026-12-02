---
title: "Как сделать: артефакты и аномалии"
description: "Короткие ответы для аддонов с новыми артефактами и правками аномалий. Всё делается патчами DLTX, файлы базы не копируются."
sidebar:
  label: "Артефакты и аномалии"
  order: 101
importedUpdated: 2026-11-09
---

Короткие ответы для аддонов с новыми артефактами и правками аномалий. Всё делается патчами DLTX, файлы базы не копируются.

## Как добавить новый артефакт?

Объявите секцию патчем `system.ltx` и унаследуйте её от артефакта базы (`configs\misc\artefacts.ltx`, `artefacts_new.ltx`). Свои — только отличающиеся ключи: модель, частицы, звуки детектора и прыжки придут от родителя.

```
my_af\
  addon.ltx
      [addon]: id, version, type
  gamedata\
    configs\mod_system_my_af.ltx
        секция артефакта
    configs\text\rus\st_my_af.xml
        строки; те же id - в text\eng\st_my_af.xml
    textures\ui\ui_icon_equipment\items\artefacts\my_af.dds
        иконка 1x1 клетка
```

```ini
; gamedata\configs\mod_system_my_af.ltx
; Новый артефакт от "Медузы": модель, частицы, пояс (belt = true),
; бинд bind_artefact - всё от родителя.
[my_af]:af_medusa
inv_name       = st_my_af_name             ; id строк, не текст
inv_name_short = st_my_af_name
description    = st_my_af_descr
; путь от textures\ui\ без .dds
inv_icon       = ui_icon_equipment\items\artefacts\my_af
cost           = 12000
; 0 - виден без детектора; 1..3 - нужен детектор этого класса
af_rank        = 2
; Изменение в секунду, пока артефакт на поясе (x состояние артефакта)
health_restore_speed    = 0.0005           ; > 0 лечит
radiation_restore_speed = 0.001            ; > 0 добавляет радиацию
satiety_restore_speed   = 0                ; сытость
power_restore_speed     = 0.002            ; выносливость
bleeding_restore_speed  = 0.001            ; > 0 затягивает раны
additional_inventory_weight = 3            ; + к переносимому весу
hit_absorbation_sect    = my_af_absorbation

; Защита: значение вычитается из силы каждого попадания этого типа.
; Остальные *_immunity (0) - от секции защиты "Медузы".
[my_af_absorbation]:af_medusa_absorbation
fire_wound_immunity = 0.04                 ; пули
burn_immunity       = 0.02                 ; огонь
```

```xml
<?xml version="1.0" encoding="utf-8"?>
<!-- gamedata\configs\text\rus\st_my_af.xml; в text\eng\ - то же -->
<string_table>
	<string id="st_my_af_name"><text>Осколок</text></string>
	<string id="st_my_af_descr"><text>Описание артефакта.</text></string>
</string_table>
```

- Пять ключей `*_restore_speed` движок читает обязательно: без родителя-артефакта игра упадёт на `Can't find variable ...`.
- Остальные иммунитеты: `strike`, `shock`, `wound`, `radiation`, `telepatic`, `chemical_burn`, `explosion` (`*_immunity`).
- Слоты пояса даёт костюм: ключ `artefact_count` (0..5).

Подробнее: [DLTX: синтаксис](../../patches/#синтаксис), иконки и модели — [Модели и текстуры](../models_textures/).

## Как артефакт появляется в аномалиях?

Артефакты рождают аномальные поля: у каждого свой конфиг `configs\scripts\<уровень>\anomaly\*.ltx` (130 файлов). После каждого выброса поле делает `respawn_tries` попыток, каждая удаётся с шансом 25%, и выбирает артефакт из `artefacts` по весам `coeff`. Допишите свой артефакт в нужные поля:

```ini
; gamedata\configs\scripts\escape\anomaly\
;   mod_esc_gravi_country_anomal_zone_my_af.ltx
; патч esc_gravi_country_anomal_zone.ltx (лежит рядом с ним)
![anomal_zone]
>artefacts = my_af            ; дописать в конец списка
>coeff     = 1                ; вес - на той же позиции, что и артефакт
```

- `artefacts` и `coeff` дописывайте парой: без веса поле упадёт при выборе артефакта.
- Один патч — одно поле. Какие артефакты где родятся, смотрите в `artefacts` файлов: гравитационные поля, электро и т. д.
- В новой игре поле наполняется сразу, в старом сейве — после следующего выброса.

Подробнее: [Имя и место файла-патча](../../patches/#имя-и-место-файла-патча).

## Как добавить артефакт в лут убитых NPC?

Лут при смерти раздаёт `death_manager.script` по `configs\misc\death_generic.ltx`: в `[item_count]` — сколько штук, в секциях группировок (`death_items_by_communities.ltx`) — шанс. Все группировки наследуют `[base]`.

```ini
; gamedata\configs\misc\mod_death_generic_my_af.ltx
; патч death_generic.ltx; действует и на подключённый в нём
; death_items_by_communities.ltx
![item_count]
my_af = 1, 1                  ; от 1 до 1 штуки
![base]
my_af = 0.02                  ; шанс 2% для всех группировок
![monolith]
my_af = 0.05                  ; у Монолита чаще
```

- Шанс меньше `0.01` не сработает никогда: скрипт бросает кубик с шагом 0.01.
- Без строки в `[item_count]` предмет не выпадает.

Подробнее: [DLTX: синтаксис](../../patches/#синтаксис).

## Как продавать артефакт учёным?

Ассортимент — роль `supplies_addons_artefacts` (Сахаров, бункер учёных на Юпитере, торговец артефактами «Альфы»). Цены — профили артефактов: `[buy_artefacts]` / `[sell_artefacts]` у учёных (по ним покупают Сахаров, Лесник и Борода), `[buy_artefacts_stalker]` / `[sell_artefacts_stalker]` у остальных торговцев.

```ini
; gamedata\configs\misc\trade\mod_supplies_addons_my_af.ltx
![supplies_addons_artefacts]
my_af = 1, 0.5                ; 1 штука с вероятностью 50% при закупке
```

```ini
; gamedata\configs\misc\trade\profiles\mod_artefacts_my_af.ltx
; патч profiles\artefacts.ltx: учёные
![buy_artefacts]
my_af = 1.1, 0.5              ; как у артефактов базы
![sell_artefacts]
my_af = 2.25, 1.5
```

```ini
; gamedata\configs\misc\trade\profiles\
;   mod_artefacts_rest_stalkers_my_af.ltx
; патч profiles\artefacts_rest_stalkers.ltx: остальные торговцы
![buy_artefacts_stalker]
my_af = 0.7, 0.5
![sell_artefacts_stalker]
my_af = 1.25, 1.5
```

- Цену торговец считает от `cost` артефакта с коэффициентом из профиля: первое число — для друга, второе — для врага.
- `profiles\modded\artefacts_modded.ltx` и `artefacts_stalker_modded.ltx` не подключены ни к одному торговцу (в отличие от остальных `*_modded.ltx`): патч к ним не действует, патчите `artefacts.ltx` и `artefacts_rest_stalkers.ltx`.
- Ассортимент торговец закупает при первом обновлении: проверяйте в новой игре.

Подробнее: [Как добавить предмет торговцу?](../items_npc/#как-добавить-предмет-торговцу)

## Как сделать, чтобы детектор видел артефакт?

Нужны два условия: `af_rank` артефакта не выше класса детектора и строка артефакта в списке детектора (`configs\misc\items\detectors\*.ltx`). Список — ключи `af_class_N` подряд с 1: номер с пропуском движок уже не читает.

| Детектор | Класс | Номера в списке | Свободный номер |
|---|---|---|---|
| `detector_simple` | 1 | 1..14 | 15 |
| `detector_advanced` | 2 | 1..14 от простого + свои 15..24 | 25 |
| `detector_elite` | 3 | 1..24 от продвинутого + свои 25..55 | 56 |
| `detector_scientific` | 3 | всё от `detector_elite` | — (берёт его 56) |

```ini
; gamedata\configs\misc\items\detectors\mod_elite_my_af.ltx
; патч elite.ltx; "научный" наследует "элитный" и тоже увидит my_af
![detector_elite]
af_class_56  = my_af
af_sound_56_ = detectors\art_beep1         ; писк, как у базы
af_freq_56   = 0.05, 2                     ; частота писка
```

- Свой номер у каждого детектора перекрывает номер родителя: для артефакта класса 1 во всех детекторах нужны три патча — `af_class_15` в `simple.ltx`, `af_class_25` в `advanced.ltx`, `af_class_56` в `elite.ltx`.
- Если тот же номер занял другой аддон, победит один из двух (`dltx_conflicts` покажет кто). Договоритесь о номерах или дайте аддону зависимость.
- `af_rank = 0`: артефакт виден на земле всегда; с 1..3 — только рядом с подходящим детектором.

Подробнее: [Конфликты патчей](../../patches/#конфликты-патчей).

## Как изменить силу или параметры аномалии?

Типы аномалий — секции в `configs\zones\*.ltx` (`zone_mine_electric_weak`, `zone_mine_gravitational_strong` ...). Патч секции действует на все аномалии этого типа на всех картах.

```ini
; gamedata\configs\zones\mod_zone_mine_electric_my_af.ltx
; патч zone_mine_electric.ltx
![zone_mine_electric_weak]
; было 0.8; действует и на наследников, например zone_mine_static_weak
max_start_power = 0.5
```

- Сила удара — `max_start_power`, тип урона — `hit_type`, частицы и звуки — `*_particles`, `*_sound`.
- Правьте самую нижнюю секцию, которая задаёт ключ: у `zone_mine_electric_weak` свой `max_start_power`, правка `zone_mine_electric` его не изменит.
- Силу движок берёт из секции, когда аномалия выходит в онлайн: патч действует и в старых сейвах.

Подробнее: [DLTX: синтаксис](../../patches/#синтаксис).

## Можно ли сделать новый тип аномалии?

Секцию — да: `[my_zone]:zone_mine_electric_weak` в патче `system.ltx`. Но аномалии на картах — объекты из спавна уровня (`all.spawn`): патч конфига меняет уже стоящие и не добавляет новых. Своя секция пригодится в спавне своего пака локаций.

Подробнее: [Когда нужен пак, а когда хватит обычного аддона?](../location_pack/#когда-нужен-пак-а-когда-хватит-обычного-аддона)

## Почему артефакт не виден или не продаётся?

| Симптом | Причина |
|---|---|
| детектор молчит, артефакта не видно | `af_rank` выше класса детектора или нет строки `af_class_N` в его списке |
| строка `af_class_N` есть, а детектор молчит | пропуск в номерах: список читается до первого отсутствующего номера |
| поле не рождает артефакт | нет пары `>artefacts` / `>coeff` или ещё не было выброса |
| учёный не продаёт | торговец закупился в старом сейве, см. "[Как добавить предмет торговцу?](../items_npc/#как-добавить-предмет-торговцу)" |
| вместо названия — `st_my_af_name` | нет строки в текущем языке (`text\rus\` и `text\eng\`) |

Игрок выключил аддон — артефакты аддона при загрузке сейва пропадают ([Сейвы](../../saves/#объекты-выключенного-аддона)).
