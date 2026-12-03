---
title: "Файловые иконки предметов"
description: "Одна иконка предмета — один файл текстуры: ключи inv_icon, inv_upgrade_icon, inv_grid_width и inv_grid_height."
sidebar:
  order: 33
importedUpdated: 2026-11-09
---

## Что это такое

В GlobalWar нет общего atlas-файла `ui_icon_equipment.dds`, из которого UI вырезал прямоугольник по координатам. Теперь одна иконка предмета — один отдельный файл текстуры:

- обычные иконки лежат в `gamedata\textures\ui\ui_icon_equipment\...`;
- иконки для окна техника и апгрейдов — в `gamedata\textures\ui\ui_icon_upgrade_equipment\...`.

Не нужно собирать atlas и подбирать `inv_grid_x` и `inv_grid_y`. Одну иконку можно заменить, не пересобирая общую текстуру.

Рабочий контракт для секции предмета:

```ini
inv_icon = ui_icon_equipment\...
inv_upgrade_icon = ui_icon_upgrade_equipment\...
inv_grid_width = N
inv_grid_height = M
```

## Ключи

### `inv_icon`

Путь к обычной иконке без префикса `ui\` и без расширения. Используется в инвентаре, описании предмета, pickup icon и других обычных окнах.

```ini
inv_icon = ui_icon_equipment\weapons\wpn_knife
```

Если секция наследуется от секции с `inv_icon`, ключ можно не дублировать.

Движок грузит текстуру `ui\<inv_icon>`: строка `ui_icon_equipment\weapons\wpn_sks_b` превращается в `ui\ui_icon_equipment\weapons\wpn_sks_b`. Если путь пустой, подставляется заглушка `ui\unknown`.

### `inv_upgrade_icon`

Отдельная иконка для окна техника и апгрейдов. Обычный `inv_icon` это окно не использует.

```ini
inv_upgrade_icon = ui_icon_upgrade_equipment\weapons\wpn_knife
```

Ключ читается строго: если его нет ни в секции, ни в родителях, `CInventoryItem::GetUpgrIconPath()` вызывает `R_ASSERT2` («Item '…' doesn't has property 'inv_upgrade_icon'») и игра падает. Для предметов, которые открываются у техника, ключ обязателен (напрямую или по наследованию).

Для оружия окно техника сначала пробует динамическую иконку (см. [Динамические иконки инвентаря](../dynamic_inventory_icons/)), а пока она не готова, показывает статическую по `inv_upgrade_icon`.

### `inv_grid_width` и `inv_grid_height`

Размер иконки в ячейках сетки. Ключи по-прежнему нужны: из них UI считает размер ячейки в инвентаре, картинки в описании предмета, pickup icon и fallback-размер в окне техника.

## Старые `inv_grid_x` и `inv_grid_y`

В основной схеме они не нужны: прямоугольник иконки начинается с `(0, 0)` (в `UICellCustomItems.cpp` `gx = 0, gy = 0`), а размер берётся из `inv_grid_width/height` или из реального разрешения текстуры. Менять эти ключи в предметах бесполезно.

Два места всё ещё читают их:

- `UIStatsIcon.cpp` — обязательно читает оба ключа у артефакта (`r_float`);
- `UIHudStatesWnd.cpp` — иконка патронов в панели bodycam; ключи необязательны, по умолчанию `0`.

Старая atlas-инфраструктура остаётся в `xrUICore\XML\UITextureMaster.cpp`, но для иконок предметов не используется.

## Примеры

`GlobalWar\gamedata\configs\weapons\ML\w_knife.ltx`:

```ini
inv_icon = ui_icon_equipment\weapons\wpn_knife
inv_upgrade_icon = ui_icon_upgrade_equipment\weapons\wpn_knife
inv_grid_width = 2
inv_grid_height = 1
```

`GlobalWar\gamedata\configs\weapons\SR\w_sks_b.ltx`:

```ini
inv_icon = ui_icon_equipment\weapons\wpn_sks_b
inv_upgrade_icon = ui_icon_upgrade_equipment\weapons\wpn_sks_b
inv_grid_width = 5
inv_grid_height = 1
```

Базовые значения приходят по наследованию из `configs\defines.ltx` и `configs\misc\items\base.ltx`. Там `inv_upgrade_icon` — заглушка, которая указывает на обычный набор: `ui_icon_equipment\items\anm_base`.

## Каталоги

`ui_icon_equipment`: `ammo`, `backpacks`, `helmets`, `items`, `outfit`, `weapons`.

`ui_icon_upgrade_equipment`: `helmets`, `outfit`, `weapons`.

## Troubleshooting

**Предмет показывает `ui\unknown`.** Не задан `inv_icon` (и не пришёл по наследованию), либо файла текстуры по этому пути нет.

**Иконка не отображается в окне техника или игра падает с assert.** Проверьте `inv_upgrade_icon`: он обязателен, см. выше.

**Файл правильный, но размер неправильный.** Проверьте `inv_grid_width` и `inv_grid_height`.

**Менял `inv_grid_x` и `inv_grid_y`, ничего не происходит.** Это нормально, см. раздел про старые ключи.

**Дочерняя секция работает без `inv_icon`.** Значение пришло по наследованию из родителя.

## Где логика (для разработчиков движка)

- `inventory_item.cpp` — `GetInvIconPath()`, `GetUpgrIconPath()`;
- `ui\UIInventoryUtilities.cpp` — `GetEquipmentIconShader()` (shader на `ui\<путь>`);
- `ui\UICellCustomItems.cpp` — основной инвентарь и drag&drop;
- `ui\UIInventoryUpgradeWnd.cpp` — окно техника.
