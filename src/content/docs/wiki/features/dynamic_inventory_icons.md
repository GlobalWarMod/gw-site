---
title: "Динамические иконки инвентаря оружия"
description: "В проекте xray-16 реализована система динамических иконок оружия. Она не собирает картинку из слоёв inviconalt, а рендерит реальную 3D-модель оружия в отдельный $user$ render…"
sidebar:
  order: 30
importedUpdated: 2026-11-15
---

## Что это такое

В проекте xray-16 реализована система динамических иконок оружия. Она не собирает картинку из слоёв `inv_icon_alt`, а рендерит реальную 3D-модель оружия в отдельный `$user$` render target и затем показывает этот результат в UI.

Фича решает две основные задачи:

- позволяет видеть в инвентаре и у техника актуальный состав модели оружия
- даёт отдельный pipeline для bake готовых DDS-иконок из той же логики и тех же пресетов

Система работает как связка движка и игровых данных:

- код рендера и очереди живёт в `xray-16\src\xrGame\weapon_inv_icon.cpp`
- консольные команды зарегистрированы в `xray-16\src\xrGame\console_commands.cpp`
- состояние конкретного предмета хранится в `xray-16\src\xrGame\inventory_item.cpp` и `inventory_item.h`
- UI-подключение сделано через `xray-16\src\xrGame\ui\UICellCustomItems.cpp` и `UIInventoryUpgradeWnd.cpp`
- DX11 path рендера и сохранения DDS лежит в `xray-16\src\Layers\xrRender_R2\r2_weapon_icon.cpp`

## Где находится логика

Основной публичный интерфейс находится в `xray-16\src\xrGame\weapon_inv_icon.h`.

Через него движок:

- загружает глобальные настройки `LoadSettings` и `ReloadSettings`
- вычисляет размеры RT и UI-области для пресетов
- ставит предметы в очередь на ререндер
- выполняет render pass через `ProcessRenderPass`
- умеет делать bake через `BakeDynamicInvIconsToDds` и `BakeCurrentActorWeaponInvIconToDds`

Отдельные точки интеграции:

- `GamePersistent.cpp` вызывает `weapon_inv_icon::LoadSettings()` на старте игры
- `GamePersistent.cpp` вызывает `weapon_inv_icon::ProcessRenderPass()` в оружейном icon render pass
- `GamePersistent.cpp` вызывает `weapon_inv_icon::HotReloadInvIconSettings()` после `reload_system_ini`
- `Weapon.cpp` инвалидирует иконки после изменений аддонов и после hot reload модели
- `UICellCustomItems.cpp` и `UIInventoryUpgradeWnd.cpp` переключают UI между обычной иконкой и динамическим `$user$` RT

## Как включается система

Для работы нужны две стороны.

### 1. Глобальное включение

Глобальные настройки находятся в:

- `GlobalWar\gamedata\configs\misc\weapon_inv_icon.ltx`

Ключевая секция:

```ini
[weapon_inv_icon]
enabled = true
preset_section_inventory = weapon_inv_icon_inventory
preset_section_technician = weapon_inv_icon_technician
```

Если `enabled = false`, runtime-очередь и UI-переключение в основном не работают. При этом bake-команды всё равно могут попытаться отрендерить и сохранить DDS, но движок отдельно пишет предупреждение, что глобально система выключена.

### 2. Включение на секции оружия

На конкретном оружии система включается через:

```ini
use_dynamic_inv_icon = true
```

Проверка делается в `weapon_inv_icon::IsEnabledForSection()` и `weapon_inv_icon::IsEnabledForItem()`.

Без `use_dynamic_inv_icon = true` (кроме секций с `inv_icon_model` — см. "[Иконка из модели другой секции](#иконка-из-модели-другой-секции-inv_icon_model)"):

- секция не попадает в runtime pipeline
- UI не переключается на `$user$` RT
- `inv_icon_bake_dds` пропускает такую секцию

## Глобальные настройки и пресеты

В `misc\weapon_inv_icon.ltx` есть две группы настроек:

- общие настройки системы
- preset sections для двух режимов рендера

### Секция `[weapon_inv_icon]`

Поддерживаются следующие ключи:

- `enabled` - включает или полностью выключает систему динамических иконок оружия.
- `log_config_on_load` - пишет в лог одну строку о том, что конфиг динамических иконок успешно загружен.
- `icon_size` - старый запасной размер иконки, который используется только как fallback, если движок не смог получить нормальный размер из `inv_grid`.
- `cam_dist_mul` - общий множитель расстояния камеры для всех динамических иконок. Меньше значение - камера ближе к оружию, больше значение - дальше.
- `fov_deg_mul` - общий множитель угла обзора камеры для всех динамических иконок. Меньше значение - иконка выглядит крупнее, больше значение - в кадр помещается больше модели.
- `icons_per_frame` - сколько оружейных иконок движок может дорисовать за один кадр.
- `icons_per_frame_inventory_open` - отдельный лимит на число дорисовок за кадр, когда открыт инвентарь или окно торговли.
- `pivot_use_root_bone` - если `true`, камера центрируется по root bone модели; обычно это даёт более аккуратную центровку оружия в кадре.
- `preset_section_inventory` - имя секции с базовыми настройками для иконки в обычном инвентаре.
- `preset_section_technician` - имя секции с базовыми настройками для большой иконки у техника.
- `debug_trace` - включает подробный лог по работе системы динамических иконок.
- `debug_inv_icon_cache` - включает подробный лог по очереди рендера, кэшу и переиспользованию готовых RT.
- `debug_break_on_schedule` - отладочный флаг для программиста: ставит breakpoint при постановке предмета в очередь.
- `debug_break_on_process` - отладочный флаг для программиста: ставит breakpoint во время обработки render pass.

### Секции пресетов

По умолчанию используются:

- `[weapon_inv_icon_inventory]`
- `[weapon_inv_icon_technician]`

Обе секции поддерживают одинаковый набор базовых ключей:

- `yaw_deg` - поворачивает оружие в кадре влево или вправо.
- `pitch_deg` - наклоняет оружие вверх или вниз.
- `roll_deg` - заваливает оружие набок вокруг продольной оси.
- `cam_dist` - расстояние камеры до оружия для этого пресета.
- `fov_deg` - угол обзора камеры для этого пресета.
- `proj_aspect` - дополнительная коррекция пропорций кадра, если модель выглядит слишком растянутой или слишком узкой.
- `frame_shift_ax` - сдвигает оружие внутри кадра по горизонтали.
- `frame_shift_ay` - сдвигает оружие внутри кадра по вертикали.
- `rt_grid_width` - сколько пикселей render target выделяется по ширине на одну клетку иконки.
- `rt_grid_height` - сколько пикселей render target выделяется по высоте на одну клетку иконки.
- `ui_grid_width` - какую ширину готовой текстуры UI будет брать для показа одной клетки иконки.
- `ui_grid_height` - какую высоту готовой текстуры UI будет брать для показа одной клетки иконки.

Внутри движка это хранится как два пресета:

- `eWpnInvIcon_Inventory`
- `eWpnInvIcon_Technician`

## Override'ы на секции оружия

Любой weapon section с `use_dynamic_inv_icon = true` может переопределить параметры конкретного пресета. Чтение идёт через `ReadPresetFloatOverride()` и `ResolveWeaponPreset()`.

Поддерживаются ключи для `inventory`:

- `yaw_deg_inventory` - поворачивает оружие для иконки инвентаря влево или вправо.
- `pitch_deg_inventory` - наклоняет оружие для иконки инвентаря вверх или вниз.
- `roll_deg_inventory` - заваливает оружие набок для иконки инвентаря.
- `cam_dist_inventory` - задаёт расстояние камеры до оружия для иконки инвентаря.
- `fov_deg_inventory` - задаёт угол обзора камеры для иконки инвентаря.
- `proj_aspect_inventory` - подправляет пропорции кадра для иконки инвентаря, если модель выглядит слишком узкой или растянутой.
- `frame_shift_ax_inventory` - сдвигает оружие внутри кадра иконки инвентаря по горизонтали.
- `frame_shift_ay_inventory` - сдвигает оружие внутри кадра иконки инвентаря по вертикали.
- `rt_grid_width_inventory` - задаёт ширину render target для одной клетки иконки инвентаря.
- `rt_grid_height_inventory` - задаёт высоту render target для одной клетки иконки инвентаря.
- `ui_grid_width_inventory` - задаёт, какую ширину готовой текстуры UI будет брать для показа иконки инвентаря.
- `ui_grid_height_inventory` - задаёт, какую высоту готовой текстуры UI будет брать для показа иконки инвентаря.

И тот же набор для `technician`:

- `yaw_deg_technician` - поворачивает оружие для иконки у техника влево или вправо.
- `pitch_deg_technician` - наклоняет оружие для иконки у техника вверх или вниз.
- `roll_deg_technician` - заваливает оружие набок для иконки у техника.
- `cam_dist_technician` - задаёт расстояние камеры до оружия для иконки у техника.
- `fov_deg_technician` - задаёт угол обзора камеры для иконки у техника.
- `proj_aspect_technician` - подправляет пропорции кадра для иконки у техника, если модель выглядит слишком узкой или растянутой.
- `frame_shift_ax_technician` - сдвигает оружие внутри кадра иконки у техника по горизонтали.
- `frame_shift_ay_technician` - сдвигает оружие внутри кадра иконки у техника по вертикали.
- `rt_grid_width_technician` - задаёт ширину render target для одной клетки иконки у техника.
- `rt_grid_height_technician` - задаёт высоту render target для одной клетки иконки у техника.
- `ui_grid_width_technician` - задаёт, какую ширину готовой текстуры UI будет брать для показа иконки у техника.
- `ui_grid_height_technician` - задаёт, какую высоту готовой текстуры UI будет брать для показа иконки у техника.

Если override не задан, используется значение из preset section.

## Как считаются размеры RT и UI

Система разделяет два понятия:

- размер render target в пикселях
- размер области, которую UI реально сэмплирует из готовой текстуры

Источником размеров оружия служат:

- `inv_grid_alt_width` и `inv_grid_alt_height`, если они есть
- иначе `inv_grid_width` и `inv_grid_height`

RT size считается так:

```text
RT width  = inv_grid_width  * rt_grid_width_<preset>
RT height = inv_grid_height * rt_grid_height_<preset>
```

UI source rect считается так:

```text
UI width  = inv_grid_width  * ui_grid_width_<preset>
UI height = inv_grid_height * ui_grid_height_<preset>
```

Это позволяет делать RT шире или выше обычной иконки, а потом в UI брать ровно нужную область без сплющивания модели.

Отдельно `BuildIconViewProj()` строит projection aspect как:

```text
aspect = (rt_height / rt_width) * proj_aspect
```

## Как строится кадр иконки

`BuildIconViewProj()` формирует камеру на основе:

- yaw/pitch/roll пресета
- `cam_dist`
- `fov_deg`
- `frame_shift_ax`
- `frame_shift_ay`
- глобальных множителей `cam_dist_mul` и `fov_deg_mul`

Точка pivot берётся через:

- root bone, если `pivot_use_root_bone = true`
- иначе через старое поведение по origin или bounding box

Для world weapon path используется `WeaponIconModelPivot()`, для visual-only bake path есть аналог `VisualIconModelPivot()`.

## Runtime pipeline

### Очередь и generation pass

Предметы ставятся в очередь через:

- `weapon_inv_icon::ScheduleItem()`
- `weapon_inv_icon::ScheduleWeapon()`

Реальный проход выполняется в `weapon_inv_icon::ProcessRenderPass()`.

За один кадр обрабатывается не всё сразу, а только бюджет:

- `icons_per_frame`
- или `icons_per_frame_inventory_open`, если открыт actor menu

Это сделано, чтобы не просаживать FPS из-за серии offscreen 3D-рендеров.

### Shared RT по секции

Базовый режим для только что заспавненного предмета:

- `m_inv_icon_shared_section_rt = true`

В этом режиме используется общий `$user$` RT на всю секцию оружия. Имя генерируется как:

```text
$user$itm_inv_sect_<section>_<preset>
```

Когда для секции уже отрендерены оба пресета, следующий предмет той же секции может сразу получить готовность через `TryApplySectionInvIconCache()` без нового GPU render pass.

### Per-instance RT после invalidate

После реального изменения состава модели система выключает shared-режим и переводит предмет в per-instance texture:

```text
$user$itm_inv_<section>_<object_id>_<preset>
```

Это делается в `CInventoryItem::InvalidateDynamicInventoryIcons()`:

- сбрасывается готовность всех пресетов
- `m_inv_icon_shared_section_rt = false`
- ставится `m_needDynamicInvIconUpgrade = true`
- предмет переочередивается

Такой режим нужен, чтобы конкретный экземпляр оружия с уникальными аддонами не использовал общий RT от "голой" секции.

### Revision, epoch и requeue

Система отслеживает актуальность через:

- `m_dynamic_inv_icon_revision`
- `m_inv_icon_rt_epoch`
- глобальный `g_inv_icon_rt_epoch`

Если все RT были сброшены, epoch увеличивается, а UI понимает, что кэш устарел и нужно пересмотреть состояние.

Для повторной постановки в очередь используется `m_inv_icon_q_retries`. Это позволяет item'у повторно попасть в pass, если в текущий кадр иконка ещё не была полностью дорисована.

## Когда иконка инвалидируется

Ключевая точка — состав world model должен совпадать с тем, что реально отображается у предмета.

Поэтому инвалидизация делается:

- после изменений аддонов
- после spawn default addons
- после hot reload оружия
- после `reload_system_ini`
- после сброса девайса (`vid_restart`, смена разрешения): `CResourceManager::reset_begin/reset_end` пересоздаёт все `$user$` RT пустыми, поэтому `weapon_inv_icon` слушает `Device.seqDeviceReset`, сбрасывает RT, кэш UI-шейдеров, section-map и epoch и переочередивает все предметы с `use_dynamic_inv_icon`

Особенно важен случай default addons. В `Weapon.cpp` есть отдельная логика, которая после `SpawnDefaultAddons()` ставит флаг `m_defer_inv_icon_invalidate_after_reload`, а затем вызывает `InvalidateDynamicInventoryIcons()`, когда нужные `IKinematics` уже созданы.

Это нужно, чтобы shared RT не остался от "чистого" ствола, если дефолтные аддоны добавили новые меши.

Отдельно `CWeapon::HotReloadModelsAfterSystemIni()` делает:

- `InvalidateDynamicInventoryIcons()`
- `weapon_inv_icon::RenderDynamicInvIconsImmediateForItem(this)`

То есть после hot reload активное оружие может быть перестроено сразу, без ожидания очереди.

## Как UI переключается на динамический RT

Подключение сделано в двух местах.

### Инвентарь и drag-drop cell

`UICellCustomItems.cpp`:

- проверяет `weapon_inv_icon::IsEnabledForItem()` или `IsEnabledForSection()`
- следит за `DynamicInvIconRevision()` и готовностью нужного пресета
- показывает обычный `inv_icon`, пока RT ещё не готов
- после готовности вешает shader на `$user$` RT через `InventoryUtilities::GetInstanceRtIconShader()`

Для динамической иконки используется отдельный overlay, а base icon может быть скрыт, когда RT уже готов.

Дополнительно для dynamic icon отключаются старые layered icon overlays и addon decals, потому что новая RT-иконка уже содержит оружие с аддонами целиком.

### Окно техника

`UIInventoryUpgradeWnd.cpp` использует preset:

```text
eWpnInvIcon_Technician
```

Если RT уже готов, окно техника берёт динамический `$user$` texture. Если нет, остаётся обычная upgrade/inventory иконка.

## Иконка из модели другой секции (`inv_icon_model`)

Иконка предмета — снимок **другой** 3D-модели, а не модели самого предмета. Пример — наборы аддона «Обустройство баз» (`gwd_base_building`): на земле набор — ящик с инструментами, а в инвентаре, у торговца и в тайнике видна мебель, которую он ставит. Механизм тот же, что у оружия: рендер в `$user$` RT, один RT на секцию, показ поверх `inv_icon`.

```ini
[my_kit_chair]:my_kit_base
inv_icon       = ui_icon_equipment\items\repairkits\toolkit_1 ; запасная иконка (пока снимок не готов, старый движок)
inv_icon_model = my_chair_type                               ; секция, чей visual снимается
; или прямо модель, как ключ visual:
;inv_icon_model = dynamics\stul\stul_wood_01
inv_grid_width  = 2
inv_grid_height = 1
```

- Значение — имя секции (берётся её `visual`, с наследованием) или имя модели (как ключ `visual`, `.ogf` можно не писать). Если секции с таким именем нет, значение считается моделью.
- `use_dynamic_inv_icon` не нужен: ключ сам включает иконку (если `[weapon_inv_icon] enabled = true`). Явный `use_dynamic_inv_icon = false` выключает её — остаётся `inv_icon`.
- Кадр строится по коробке модели (`vis_data.box`): камера смотрит на центр коробки под углами пресета и стоит так близко, чтобы все восемь углов коробки заняли долю `fill` иконки; проекция центрируется. Крупная и мелкая модель одинаково вписываются в свои клетки.
- Весь RT рисуется в клетку предмета (`inv_grid_width` × `inv_grid_height`), без 1:1 к сетке 64 текселя, как у оружия. По умолчанию 128 текселей RT на клетку: 2×1 — 256×128 (128 КБ видеопамяти).
- Модель берётся из пула (`model_Create`) только на время снимка и возвращается в пул без `discard` (`model_Delete`): освобождение чужого экземпляра из пула — причина вылета из плана `addon_base_building` §17.25. Файл модели проверяется до `model_Create` (`gw::preview_model::ModelFileExists`): без файла пул остановил бы игру. Экземпляр не меняется (ни шейдеры, ни видимость костей).
- В кадр попадают только непрозрачные проходы g-буфера (`render_graph`), без света — как у оружия. Модель целиком из стекла или эмиссии даст пустую иконку: такому предмету — `use_dynamic_inv_icon = false`.

### Ракурс

Пресет по умолчанию (в коде; секция `[weapon_inv_icon_model]` или имя из `[weapon_inv_icon] preset_section_model` его переопределяет):

| Ключ | По умолчанию | Смысл |
|---|---|---|
| `yaw_deg` | `35` | поворот камеры вокруг вертикали; `0` — камера со стороны +Z модели |
| `pitch_deg` | `25` | камера выше горизонта на столько градусов (−80…80) |
| `fov_deg` | `20` | вертикальный угол обзора: меньше — ближе к плоской (ортогональной) картинке |
| `fill` | `0.9` | доля иконки, которую занимает коробка модели (0.3…1) |
| `rt_grid_width` / `rt_grid_height` | `128` | текселей RT на клетку |
| `ui_grid_width` / `ui_grid_height` | как `rt_grid_*` | сколько текселей RT показывать |

`roll_deg`, `cam_dist`, `frame_shift_*`, `proj_aspect`, `cam_dist_mul`, `fov_deg_mul`, `pivot_use_root_bone` к таким иконкам не применяются. На секции предмета — те же override'ы с суффиксом `_inventory`: `yaw_deg_inventory`, `pitch_deg_inventory`, `fov_deg_inventory`, `fill_inventory`, `rt_grid_width_inventory` и т. д.

### Очередь и стоимость

- Рендер по запросу: как у оружия, только когда ячейка с предметом показана. Клетка из строки секции (Lua `CUIDragDropListEx:AddItem("секция")`, отладочный спавнер) тоже просит снимок сама (`weapon_inv_icon::ScheduleSection`): живой предмет для такой иконки не нужен. У секций без `inv_icon_model` клетка из строки по-прежнему ждёт, пока иконку нарисует живой предмет.
- Первая встреча модели — загрузка `.ogf` и её текстур с диска (единицы мс), поэтому таких снимков за кадр не больше `[weapon_inv_icon] model_icons_per_frame` (по умолчанию `2`) — сверх общего `icons_per_frame`. Торговец с 90 наборами разных моделей заполнит все иконки примерно за 45 кадров; до этого видна `inv_icon`.
- RT живёт до конца сессии или до вытеснения по `rt_budget_mb` / `vid_restart` / горячей перезагрузки — потом снимается заново по запросу. На диск не пишется.
- Если снимка не будет (ключ пуст, у секции нет `visual`, нет файла модели, пустая коробка) — одна строка `! [weapon_inv_icon] gave up the model icon of [...]` и до перезагрузки настроек показывается `inv_icon`. Отказ рендера (устройство не готово, `albedo_wo`) пробуется ещё до 8 раз.
- `inv_icon_stats` пишет строку `model icons (inv_icon_model): N section(s) pending, ... given up`.

## Консольные команды bake

В `console_commands.cpp` зарегистрированы:

```ini
inv_icon_bake_dds [section]
inv_icon_bake_current_dds
```

### `inv_icon_bake_dds [section]`

Команда вызывает:

```text
weapon_inv_icon::BakeDynamicInvIconsToDds(a)
```

Поведение:

- если секция указана, bake идёт только для неё
- если аргумент пустой, движок перебирает все секции `pSettings`
- для каждой валидной секции делаются оба пресета: `inventory` и `technician`

Выходные пути:

- `ui\weapon_inv_bake\inventory\<section>.dds`
- `ui\weapon_inv_bake\technician\<section>.dds`

Формат сохранения:

- persisted `$user$` RT
- DDS DXT5 / BC3
- DX11 only

### `inv_icon_bake_current_dds`

Команда bake'ит текущее активное оружие актёра в руках.

Поведение:

- аргументы команды игнорируются
- берётся `actor->inventory().ActiveItem()`
- если активный item не weapon, команда завершается ошибкой
- иконка снимается с текущего состояния world model, включая текущие аддоны

Файлы сохраняются в те же директории:

- `ui\weapon_inv_bake\inventory\<section>.dds`
- `ui\weapon_inv_bake\technician\<section>.dds`

## Как работает bake pipeline

Есть два близких, но разных варианта.

### Bake всех секций

`BakeDynamicInvIconsToDds()`:

- проверяет, что игра запущена на клиенте с renderer
- требует level и singleplayer
- проверяет условия секции
- создаёт временный объект оружия через `F_entity_Create`, `Level().Objects.Create()` и `net_Spawn()`
- включает snapshot mode через `SetWeaponIconSnapshot(true)`
- для каждого пресета вызывает `WeaponIcon_RenderToTexture()`
- потом вызывает `WeaponIcon_SavePersistedUserRtToDdsDxt5()`
- после этого освобождает временный `$user$` RT

Именно временный `CWeapon` нужен потому, что default addons и часть world-model логики живут на реальном weapon object, а не на простом OGF.

### Bake текущего оружия игрока

`BakeCurrentActorWeaponInvIconToDds()`:

- не создаёт временный объект
- использует уже существующий `CWeapon*` активного предмета
- рендерит текущее реальное состояние world model

## Ограничения и обязательные условия

Для runtime и bake нужно учитывать следующие условия.

### Обязательные условия bake

- не dedicated server
- есть `GEnv.Render`
- есть активный level
- game type должен быть singleplayer

### Обязательные условия секции для `inv_icon_bake_dds`

- `use_dynamic_inv_icon = true`
- есть `visual`
- есть `inv_grid_width/inv_grid_height` или `inv_grid_alt_width/inv_grid_alt_height`
- `class` содержит `WP_`

Также есть фильтр по `parent_section`:

- если `parent_section` задан
- и он не равен имени самой секции
- секция считается variant/child и пропускается

Это сделано, чтобы bake не плодил DDS для дочерних scope- или variant-секций, если у них тот же базовый root section.

### Ограничения renderer path

Сохранение DDS работает только на DX11 path.

В `Render.h` базовая реализация `WeaponIcon_RenderToTexture()` и `WeaponIcon_SavePersistedUserRtToDdsDxt5()` — это stub.

Рабочая реализация находится в:

- `xray-16\src\Layers\xrRender_R2\r2_weapon_icon.cpp`

Там:

- persisted UI RT хранится в `s_persist_icon_ui_rt`
- сохранение DDS делается через `DirectXTex`
- компрессия идёт в `DXGI_FORMAT_BC3_UNORM`

Если DX11 path не активен, лог пишет, что `WeaponIcon_RenderToTexture` не поддержан и возвращает `false`.

## Практический пример секции

Реальный пример можно брать из `GlobalWar\gamedata\configs\weapons\SR\w_sks_b.ltx`.

```ini
use_dynamic_inv_icon = true
; inventory icon
yaw_deg_inventory = -70
pitch_deg_inventory = -0
cam_dist_inventory = 1.1
fov_deg_inventory = 46
frame_shift_ax_inventory = -0.34
frame_shift_ay_inventory = -0.08
; technician icon
cam_dist_technician = 3.4
fov_deg_technician = 40
frame_shift_ax_technician = -0.3
frame_shift_ay_technician = -0.2

rt_grid_width_technician = 128
rt_grid_height_technician = 308
ui_grid_width_technician = 128
ui_grid_height_technician = 308
```

Практический смысл такого набора:

- для инвентаря оружие снимается ближе и компактнее
- для техника используется более дальняя камера и высокий кадр
- technician-портрет получает отдельный RT/UI размер, не равный обычной inventory-иконке

## Типовые сценарии использования

### Включить dynamic icon на новом оружии

1. Убедиться, что в `misc\weapon_inv_icon.ltx` стоит `enabled = true`.
2. В weapon section добавить `use_dynamic_inv_icon = true`.
3. Настроить `*_inventory` и при необходимости `*_technician`.
4. Проверить иконку в инвентаре и в окне техника.

### Сгенерировать DDS для набора оружия

```ini
inv_icon_bake_dds
```

Или только для одной секции:

```ini
inv_icon_bake_dds wpn_sks_b
```

### Снять DDS именно с текущего оружия игрока

```ini
inv_icon_bake_current_dds
```

Это полезно, если важно сохранить иконку именно с текущим набором аддонов, уже стоящих на активном экземпляре.

## Troubleshooting

### Секция пропускается в `inv_icon_bake_dds`

Смотрите итоговый лог вида:

- `skip [section] (no visual)`
- `skip [section] (no inv_grid)`
- `skip [section] (class not WP_*)`

Также секция может тихо попасть в счётчики skip, если:

- `use_dynamic_inv_icon = false`
- `parent_section` указывает на другой root section

### `render failed`

Проверьте:

- что запущен клиент с renderer
- что это не dedicated server
- что активен DX11 path
- что у секции валидный `visual`
- что в renderer нет неподдержанного состояния вроде `albedo_wo`

### `save DDS failed`

Проверьте:

- что `$game_textures$` корректно резолвится
- что путь `ui\weapon_inv_bake\...` доступен для записи
- что RT действительно был успешно создан и заполнен
- что используется DX11 build, где есть `WeaponIcon_SavePersistedUserRtToDdsDxt5()`

### Иконка в UI не обновилась после смены аддона

Нужно проверить, что после изменения состава оружия действительно дошло до:

- `InvalidateDynamicInventoryIcons()`
- или `QueueDynamicInvIconRefresh()`
- или `RenderDynamicInvIconsImmediateForItem()`

При hot reload ini система дополнительно сбрасывает все user RT, очищает shader cache и переочередивает dynamic-icon items через `HotReloadInvIconSettings()`.

### В инвентаре видны и старая и новая логика одновременно

Если на dynamic icon оружии всё ещё видны layered overlays или addon decals, это уже не штатное поведение. Для секций с `use_dynamic_inv_icon = true` UI специально отключает старые слои и отдельные addon decals, потому что финальная RT уже содержит собранную модель целиком.

## Кратко

Система динамических иконок оружия в xray-16 строит изображение из реальной world model оружия, умеет показывать его в UI в двух пресетах и умеет bake'ить те же кадры в DDS.

Для корректной работы нужно помнить три основных правила:

- фича должна быть включена глобально и на самой weapon section
- runtime и bake завязаны на корректный renderer path, world model и актуальную инвалидизацию после смены аддонов
- DDS bake сохраняет persisted `$user$` RT и полноценно работает только на DX11 path с DXT5/BC3
