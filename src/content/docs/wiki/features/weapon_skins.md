---
title: "Система скинов оружия"
description: "В проекте xray-16 есть система скинов оружия, которая позволяет брать ту же самую .ogf модель и подменять у неё отдельные текстуры материалов через конфиг."
sidebar:
  order: 31
importedUpdated: 2026-11-09
---

## Что это такое

В проекте xray-16 есть система скинов оружия, которая позволяет брать ту же самую `.ogf` модель и подменять у неё отдельные текстуры материалов через конфиг.

Система решает две задачи:

- позволяет делать отдельные оружейные скины без дублирования самой модели
- позволяет независимо настраивать мировую модель и HUD-модель

На уровне конфига это делается тремя типами пропсов:

- `model_cache_suffix`
- `world_material_%d`
- `hud_material_%d`

На уровне движка система не создаёт новую геометрию и не меняет набор материалов внутри OGF. Она только:

- загружает отдельную вариацию модели в кэш по уникальному suffix
- подменяет текстуру для конкретного material slot

## Где находится логика

Основные точки системы находятся в следующих местах:

- `xray-16\src\xrGame\GameObject.cpp` — world model path через `CGameObject::cNameVisual_set()`
- `xray-16\src\xrGame\player_hud.cpp` — HUD model path через `attachable_hud_item`
- `xray-16\src\xrEngine\Render.h` — глобальная карта `texture_replacements`
- `xray-16\src\Layers\xrRender\FBasicVisual.cpp` — фактическая подмена текстуры при загрузке visual
- `xray-16\src\Layers\xrRender\ModelPool.cpp` — кэширование модели с учётом suffix

Дополнительные связанные точки:

- `CGameObject::ReloadVisualFromDisk()` — принудительно пересоздаёт world visual с discarding model pool instance
- `player_hud::hot_reload_attached_weapon_hud()` — пересобирает HUD item и выкидывает старые cached instances

С точки зрения статьи мы говорим именно про оружейные скины, но важно понимать, что world-ветка в коде сама по себе завязана не на `CWeapon`, а на общий `CGameObject`.

## Как это работает

### 1. Подмена для мировой модели

Когда у объекта меняется visual через `CGameObject::cNameVisual_set()`, движок:

1. читает `model_cache_suffix` из основной секции предмета
2. читает все `world_material_%d`
3. строит ключи подмены текстур
4. кладёт их в `GEnv.Render->texture_replacements`
5. вызывает `model_Create(visual, suffix)`

После этого `FBasicVisual::Load()` во время чтения OGF смотрит в `texture_replacements` и, если находит запись для нужного material slot, заменяет исходную texture path на ту, что пришла из конфига.

### 2. Подмена для HUD-модели

При создании `attachable_hud_item` в `player_hud.cpp` движок:

1. читает `model_cache_suffix` уже из HUD-секции
2. читает все `hud_material_%d`
3. кладёт подмены в `texture_replacements`
4. вызывает `model_Create(item_visual, suffix)` для основной HUD-модели

Так world model и HUD model живут независимо и могут иметь разный набор подмен даже для одного и того же оружия.

### 3. Роль `model_cache_suffix`

`model_cache_suffix` нужен для двух вещей одновременно:

- он входит в ключ записи для texture replacement
- он входит в ключ model pool cache

Это значит, что одна и та же `.ogf` модель с разными suffix считается разными cached variants.

Без собственного suffix возможен конфликт:

- базовая модель и скиновая модель будут использовать один и тот же cache key
- текстурные подмены могут наложиться на уже закэшированную обычную модель

Именно поэтому в конфиге скина suffix обязателен и для world section, и для HUD section.

## Конфиг-интерфейс

### `model_cache_suffix`

Дополнительный суффикс для кэша модели.

Что он делает:

- отделяет скиновую версию модели от обычной
- позволяет держать в памяти несколько вариантов одной и той же `.ogf`
- участвует в поиске texture replacement для конкретной вариации

Примеры:

```ini
model_cache_suffix = _sk1
model_cache_suffix = _black
model_cache_suffix = atch_scar_mag_20_2
```

### `world_material_%d`

Подмена текстуры для material slot мировой модели.

Где задаётся:

- в основной секции оружия или предмета

Пример:

```ini
world_material_3 = wpn\w_bas\wpn_scar_main_black
```

Смысл:

- `%d` — это номер material slot в модели
- значение справа — путь к новой текстуре

### `hud_material_%d`

Подмена текстуры для material slot HUD-модели.

Где задаётся:

- в HUD-секции оружия

Пример:

```ini
hud_material_7 = wpn\w_bas\wpn_scar_main_black
```

Смысл:

- `%d` — это номер material slot в HUD-модели
- значение справа — путь к новой текстуре

## Формат ключей и значения

### Что означает `%d`

В `world_material_%d` и `hud_material_%d` число — это именно номер material slot в OGF-модели.

Это не:

- произвольный идентификатор
- имя материала
- номер текстуры в конфиге

Если номер не совпадает с реальным material slot в модели, подмена либо не сработает, либо изменит не ту часть оружия.

### Sparse indices

Система поддерживает sparse indices.

Это значит:

- можно задавать только нужные `world_material_N`
- можно задавать только нужные `hud_material_N`
- не обязательно заполнять все значения подряд от `1` до `N`

Например, такой конфиг валиден:

```ini
world_material_3 = wpn\w_bas\wpn_scar_main_black
world_material_4 = wpn\w_bas\wpn_scar_main_black
```

При этом `world_material_1` и `world_material_2` могут отсутствовать.

Текущий лимит в коде:

- до `64` material slots на world path
- до `64` material slots на HUD path

### Что реально читается из значения

В коде значение `world_material_%d` и `hud_material_%d` парсится как строка, из которой читаются:

- первый элемент — путь к текстуре
- второй элемент — условный `shader_name`

Но в исследованном коде дальше реально используется только первый элемент, то есть путь к текстуре.

Поэтому в документации и в конфигах для этой системы надо считать рабочим именно такой формат:

```ini
world_material_1 = path\to\texture
hud_material_1 = path\to\texture
```

Нельзя документировать это как полноценную смену shader, потому что в показанной реализации shader path не применяется.

## Как строится ключ подмены

И в world path, и в HUD path движок делает один и тот же принцип:

1. берёт имя visual
2. переводит его к basename без расширения `.ogf`
3. добавляет номер material slot
4. добавляет `model_cache_suffix`

Итоговая логика ключа выглядит так:

```text
<visual_basename>:<material_index><model_cache_suffix>
```

Именно по этому ключу:

- текстура кладётся в `Render::texture_replacements`
- затем модель ищется и создаётся в `ModelPool`

Из-за этого suffix должен быть стабильным и уникальным для конкретного скина.

## Где задаются пропсы

### Для мировой модели

В основной секции оружия:

```ini
[wpn_example_skin]
visual = dynamics\weapons\...\wpn_example_world.ogf
model_cache_suffix = _sk1
world_material_1 = wpn\example\skin\body
world_material_2 = wpn\example\skin\grip
```

### Для HUD-модели

В HUD-секции того же оружия:

```ini
[wpn_example_skin_hud]
item_visual = dynamics\weapons\...\wpn_example_hud.ogf
model_cache_suffix = _sk1
hud_material_1 = wpn\example\skin\body
hud_material_2 = wpn\example\skin\grip
```

Если suffix стоит только в world section, а в HUD section его нет, то:

- мировая модель будет отдельной скиновой вариацией
- HUD-модель останется обычной cached-версией без своей отдельной ветки кэша

## Практические примеры

### Полный скин: `w_g3_tac_drum_sk1.ltx`

Файл:

- `GlobalWar\gamedata\configs\weapons\SR\w_g3_tac_drum_sk1.ltx`

Здесь скин оформлен как отдельная weapon section:

- `[wpn_g3tacdrum_sk1]`
- `[wpn_g3tacdrum_sk1_hud]`

Особенности примера:

- и в world section, и в HUD section задан `model_cache_suffix = _sk1`
- для мировой модели задан набор `world_material_1 ... world_material_5`
- для HUD-модели задан большой список `hud_material_1 ... hud_material_34`

Это пример полного скина, где перекрашивается большое число material slots и world/HUD ветки настраиваются независимо.

### Частичный скин: `w_scar_siber.ltx`

Файл:

- `GlobalWar\gamedata\configs\weapons\AR\w_scar_siber.ltx`

Внутри файла показан скиновый вариант:

- `[wpn_scar_siber_black]`
- `[wpn_scar_siber_black_hud]`

Особенности примера:

- используется `model_cache_suffix = _sk1`
- на world model меняются только `world_material_3` и `world_material_4`
- на HUD model меняются только `hud_material_7` и `hud_material_10`

Это пример частичного скина, где меняются не все материалы, а только отдельные части оружия.

## Сценарии использования

### Сделать отдельный оружейный скин

1. Создать новую weapon section, унаследованную от базовой.
2. Сделать для неё отдельную HUD section.
3. В обе секции добавить одинаковый или осознанно разный `model_cache_suffix`.
4. Подобрать номера `world_material_%d` для world model.
5. Подобрать номера `hud_material_%d` для HUD model.
6. Проверить результат в мире и в руках игрока.

### Перекрасить только одну часть оружия

Если нужно сменить только одну-две текстуры, достаточно описать только нужные indices:

```ini
model_cache_suffix = _black
world_material_3 = wpn\w_bas\wpn_scar_main_black
world_material_4 = wpn\w_bas\wpn_scar_main_black
```

Без заполнения остальных `world_material_N`.

### Сделать разный скин для world и HUD

Система это позволяет.

Например:

- в мире оставить часть материалов базовыми
- в руках игрока перекрасить больше слотов

Технически это просто две независимые конфиг-группы:

- `world_material_%d`
- `hud_material_%d`

## Ограничения и нюансы

### Номер материала должен совпадать с OGF

Самая важная вещь — знать реальные material slots модели.

Если индекс выбран неверно:

- подмена не сработает
- или изменится другой материал, не тот который ожидался

### World и HUD секции независимы

Подмена `world_material_%d` не влияет на HUD model.

Подмена `hud_material_%d` не влияет на world model.

Нужно настраивать обе стороны отдельно.

### `model_cache_suffix` обязателен для безопасного скина

Без suffix скиновая версия может конфликтовать с уже загруженной обычной моделью.

Особенно это важно в проекте, где одна и та же `.ogf` часто используется:

- базовой weapon section
- отдельными skin variants
- иногда addon-предметами

### Изменения не всегда видны мгновенно

Модель и HUD item живут через model pool cache и HUD pool.

Из-за этого после изменения:

- конфига
- `.ogf`
- набора material indices

может потребоваться hot reload или полное пересоздание visual.

### Связь со скинами addon-предметов

Система используется не только для основных оружейных секций, но и для некоторых addon-предметов.

Пример:

- `GlobalWar\gamedata\configs\weapons\addons\mags\mags762x51.ltx`
- секция `[atch_scar_mag_20_2]`

Там тоже используются:

- `model_cache_suffix`
- `world_material_1`

В этой статье это только дополнительная пометка. Основной фокус остаётся на оружии и его HUD-модели.

## Hot reload и пересоздание моделей

### World model

Для мировой модели есть `CGameObject::ReloadVisualFromDisk()`.

Он:

- удаляет текущий visual с `bDiscard = true`
- сбрасывает `NameVisual`
- повторно вызывает `cNameVisual_set()`

Это нужно, чтобы изменения в `.ogf` и в cached instance не маскировались старой базовой записью model pool.

### HUD model

Для HUD-модели используется `player_hud::hot_reload_attached_weapon_hud()`.

Он:

- находит текущий attached hud item
- удаляет его из HUD pool
- уничтожает render models с `bDiscard = true`
- создаёт HUD item заново

То есть для HUD reload делает не просто refresh, а полную пересборку cached HUD variant.

## Связь с динамическими иконками

Система скинов напрямую полезна и для динамических иконок оружия.

Причина в том, что `weapon_inv_icon.cpp` в bake path тоже умеет вызывать:

```text
model_Create(visual, model_cache_suffix)
```

То есть если weapon section использует skin variant через `model_cache_suffix` и material replacements, bake динамической иконки может получить ту же скиновую world model.

## Troubleshooting

### Скин не применился на world model

Проверьте:

- что `model_cache_suffix` задан в основной секции оружия
- что номера `world_material_%d` совпадают с material slots в world OGF
- что путь к текстуре указан корректно
- что visual действительно указывает на нужную world model

### Скин не применился на HUD model

Проверьте:

- что `model_cache_suffix` задан именно в HUD-секции
- что `hud_material_%d` прописаны в HUD section, а не в основной
- что номера материалов соответствуют именно HUD OGF, а не world OGF

### Подменяется не тот материал

Почти всегда это значит, что выбран неправильный `%d`.

Нужно перепроверить соответствие:

- `world_material_%d` -> material slot world model
- `hud_material_%d` -> material slot HUD model

### Скин конфликтует с базовой моделью

Если обычная и скиновая версия используют один и тот же cache key, результат может быть нестабильным.

Проверьте:

- есть ли уникальный `model_cache_suffix`
- одинаково ли suffix задан в нужных секциях
- не используется ли уже такой suffix другой skin variant той же модели

### После правки конфига или OGF ничего не изменилось

Скорее всего, у вас осталась старая cached instance.

Нужен:

- hot reload world visual
- hot reload HUD item
- или полный reload, который заново пересоздаст model pool entries

### Кажется, что можно менять shader, но это не работает

В текущем исследованном коде второй элемент значения действительно считывается в переменную `shader_name`, но дальше не используется.

Поэтому документировать и использовать систему надо как систему подмены текстур, а не как полноценную смену shader.

## Кратко

Система скинов оружия в xray-16 строится вокруг трёх вещей:

- отдельный `model_cache_suffix`
- подмена `world_material_%d`
- подмена `hud_material_%d`

Ключевые правила работы:

- world и HUD настраиваются отдельно
- `%d` должен совпадать с реальным material slot в модели
- без уникального suffix скин может конфликтовать с обычной cached-моделью

Если эти условия соблюдены, можно делать и полные, и частичные оружейные скины без дублирования самой геометрии модели.
