---
title: "Файловые иконки предметов"
description: "В проекте GlobalWar больше не используется старая схема с большим atlas-файлом uiiconequipment.dds, из которого UI вырезал нужный прямоугольник по координатам."
sidebar:
  order: 33
importedUpdated: 2026-11-09
---

## Что это такое

В проекте GlobalWar больше не используется старая схема с большим atlas-файлом `ui_icon_equipment.dds`, из которого UI вырезал нужный прямоугольник по координатам.

Теперь основная схема такая:

- одна иконка предмета = один отдельный файл текстуры
- обычные иконки лежат в `gamedata\textures\ui\ui_icon_equipment\...`
- иконки для окна техника и окна апгрейдов в основном лежат в `gamedata\textures\ui\ui_icon_upgrade_equipment\...`

Это упрощает работу с иконками:

- не нужно собирать общий atlas
- не нужно подбирать `inv_grid_x` и `inv_grid_y`
- проще заменять одну конкретную иконку без пересборки большой общей текстуры

## Какие пропсы теперь важны

Для обычного инвентаря используются:

- `inv_icon`
- `inv_grid_width`
- `inv_grid_height`

Для окна техника и апгрейдов используются:

- `inv_upgrade_icon`
- `inv_grid_width`
- `inv_grid_height`

### `inv_icon`

Это путь к обычной инвентарной иконке без префикса `ui\` и без расширения файла.

Пример:

```ini
inv_icon = ui_icon_equipment\weapons\wpn_knife
```

На практике этот пропс теперь является основным рабочим контрактом для нормального отображения предмета в инвентаре, описании предмета, pickup icon и других обычных UI-окнах.

Его можно не дублировать в дочерней секции, если секция наследуется от другой секции, где `inv_icon` уже задан.

### `inv_upgrade_icon`

Это отдельный путь к иконке для окна техника и окна апгрейдов.

Пример:

```ini
inv_upgrade_icon = ui_icon_upgrade_equipment\weapons\wpn_knife
```

Для technician path этот ключ читается строже: `CInventoryItem::GetUpgrIconPath()` делает `R_ASSERT2`, если свойство отсутствует.

Это значит, что для предметов, которые реально открываются в окне техника, `inv_upgrade_icon` должен существовать напрямую или приходить по наследованию.

### `inv_grid_width` и `inv_grid_height`

Эти пропсы по-прежнему нужны. Они больше не задают координаты внутри общего atlas, но всё ещё задают размер иконки в ячейках сетки.

Именно из них UI считает:

- размер ячейки предмета в инвентаре
- размер картинки в item info
- размер pickup icon
- размер изображения для окна техника, если нужно посчитать fallback-геометрию

## Где находится логика

Основные точки системы находятся в следующих местах:

- `xray-16\src\xrGame\inventory_item.cpp` — чтение `GetInvIconPath()` и `GetUpgrIconPath()`
- `xray-16\src\xrGame\ui\UIInventoryUtilities.cpp` — прямое создание `ui_shader` на путь `ui\<inv_icon>` или `ui\<inv_upgrade_icon>`
- `xray-16\src\xrGame\ui\UICellCustomItems.cpp` — основной инвентарь и drag&drop cells
- `xray-16\src\xrGame\ui\UIInventoryUpgradeWnd.cpp` — отдельный путь окна техника

Связанные UI-пути, которые работают через ту же схему:

- `UIItemInfo.cpp`
- `UIHudStatesWnd.cpp`
- `UIMainIngameWnd.cpp`
- `UIDragDropReferenceList.cpp`
- `encyclopedia_article.cpp`

Старый atlas-механизм всё ещё существует как отдельная инфраструктура в `xray-16\src\xrUICore\XML\UITextureMaster.cpp`, но для equipment icons он больше не является основным путём.

## Как это работает в движке

### 1. Обычные иконки

Для обычных предметных иконок UI идёт через:

- `CInventoryItem::GetInvIconPath()`
- `InventoryUtilities::GetEquipmentIconShaderForItemSection()`
- `InventoryUtilities::GetEquipmentIconShader()`

`GetEquipmentIconShader(pcstr filepath)` строит shader на текстуру:

```cpp
ui\<filepath>
```

То есть строка:

```ini
inv_icon = ui_icon_equipment\weapons\wpn_sks_b
```

превращается в прямую загрузку текстуры:

```text
ui\ui_icon_equipment\weapons\wpn_sks_b
```

Если путь пустой, используется placeholder:

```text
ui\unknown
```

### 2. Иконки окна техника

Для technician window используется отдельный ключ:

- `inv_upgrade_icon`

В `UIInventoryUpgradeWnd.cpp` окно техника:

1. сначала пытается взять динамический RT, если включены dynamic inventory icons для оружия
2. если RT не готов, берёт `m_inv_item->GetUpgrIconPath()`
3. создаёт shader через `InventoryUtilities::GetEquipmentIconShader(iconUpgradePath)`

То есть technician path не читает обычный `inv_icon`, а использует отдельную иконку.

## Что изменилось по сравнению со старой схемой

Главное отличие такое:

- раньше прямоугольник иконки брался из общего atlas по координатам
- теперь у одной текстуры всегда стартовые координаты `0,0`

Из-за этого в основном equipment UI пути `inv_grid_x` и `inv_grid_y` больше не участвуют в работе.

В `UICellCustomItems.cpp` это видно напрямую:

- `gx = 0`
- `gy = 0`

Дальше rect строится только от нуля и от размеров:

- `inv_grid_width`
- `inv_grid_height`

Такая же логика используется в обычном инвентаре, item info, pickup icon, энциклопедии и в окне техника.

## Что осталось от старых `inv_grid_x` и `inv_grid_y`

Для основной новой схемы:

- `inv_grid_x` не нужен
- `inv_grid_y` не нужен

Но это не значит, что эти ключи полностью исчезли из всего движка.

В текущем коде есть legacy-исключение:

- `xray-16\src\xrGame\ui\UIStatsIcon.cpp`

Этот файл до сих пор читает:

- `inv_grid_x`
- `inv_grid_y`

Поэтому в статье важно фиксировать правильную границу: для основной системы предметных иконок эти координаты больше не нужны, но в одном старом UI-классе они ещё остались.

## Rect и размеры иконок

Поскольку иконка теперь грузится как отдельная текстура, её rect начинается с `(0,0)`.

Дальше UI либо:

- берёт реальное разрешение текстуры
- либо считает нужный размер из `inv_grid_width` и `inv_grid_height`

Именно поэтому утверждение "`inv_grid_width` и `inv_grid_height` больше не нужны" было бы неверным. По коду они всё ещё активно участвуют в расчёте размеров почти во всех equipment UI-путях.

## Практические примеры

### `w_knife.ltx`

В `GlobalWar\gamedata\configs\weapons\ML\w_knife.ltx` обычная иконка и иконка техника заданы отдельно:

```ini
inv_icon = ui_icon_equipment\weapons\wpn_knife
inv_upgrade_icon = ui_icon_upgrade_equipment\weapons\wpn_knife
inv_grid_width = 2
inv_grid_height = 1
```

Это полный и самый прямой вариант настройки.

### `w_sks_b.ltx`

В `GlobalWar\gamedata\configs\weapons\SR\w_sks_b.ltx` используется та же схема:

```ini
inv_icon = ui_icon_equipment\weapons\wpn_sks_b
inv_upgrade_icon = ui_icon_upgrade_equipment\weapons\wpn_sks_b
inv_grid_width = 5
inv_grid_height = 1
```

Здесь хорошо видно, что обычный инвентарь и technician portrait используют разные наборы файлов.

### Базовые наследуемые значения

В проекте есть и базовые значения, которые могут приходить через наследование. Например:

- `GlobalWar\gamedata\configs\defines.ltx`
- `GlobalWar\gamedata\configs\misc\items\base.ltx`

Там можно встретить fallback-значения вроде:

```ini
inv_upgrade_icon = ui_icon_equipment\items\anm_base
```

То есть на уровне проекта technician path в основном ориентирован на папку `ui_icon_upgrade_equipment`, но базовые placeholder-значения могут всё ещё указывать и на обычный набор `ui_icon_equipment`.

## Как устроены каталоги

Основной набор `ui_icon_equipment` сейчас разбит по подпапкам:

- `ui_icon_equipment\ammo`
- `ui_icon_equipment\backpacks`
- `ui_icon_equipment\helmets`
- `ui_icon_equipment\items`
- `ui_icon_equipment\outfit`
- `ui_icon_equipment\weapons`

Набор для окна техника `ui_icon_upgrade_equipment` в текущем проекте содержит:

- `ui_icon_upgrade_equipment\helmets`
- `ui_icon_upgrade_equipment\outfit`
- `ui_icon_upgrade_equipment\weapons`

## Troubleshooting

### Предмет показывает `ui\unknown`

Это обычно значит одно из двух:

- `inv_icon` не задан и не пришёл по наследованию
- в UI вызван `GetEquipmentIconShader()` с пустым путём

Для части UI это не Fatal, а fallback на placeholder.

### Иконка техника не отображается или падает assert

Проверьте `inv_upgrade_icon`. В отличие от обычного `inv_icon`, technician path читает его жёстче через `GetUpgrIconPath()` с `R_ASSERT2`.

### Иконка имеет правильный файл, но неправильный размер

Проблема обычно не в самом пути, а в:

- `inv_grid_width`
- `inv_grid_height`

Эти ключи до сих пор используются для расчёта размеров иконки в UI.

### Старые `inv_grid_x` и `inv_grid_y` меняются, но ничего не происходит

Для основной новой схемы это нормальное поведение. В обычном equipment UI rect теперь начинается с `0,0`, поэтому старые atlas-координаты больше не участвуют в расчёте.

### Почему дочерняя секция работает без явного `inv_icon`

Потому что значение может прийти по наследованию из родительской секции. Если родитель уже задаёт `inv_icon`, дочернюю секцию не обязательно дублировать этим же ключом.

## Итоги

Новая система equipment icons в GlobalWar работает так:

- обычный инвентарь использует `inv_icon`
- окно техника использует `inv_upgrade_icon`
- вместо atlas-вырезки движок грузит отдельный файл текстуры на каждую иконку
- `inv_grid_x` и `inv_grid_y` для основной схемы больше не нужны
- `inv_grid_width` и `inv_grid_height` по-прежнему обязательны для размеров

Именно поэтому текущий практический контракт для конфигов выглядит так:

```ini
inv_icon = ui_icon_equipment\...
inv_upgrade_icon = ui_icon_upgrade_equipment\...
inv_grid_width = N
inv_grid_height = M
```
