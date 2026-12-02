---
title: "Plugin API: оружие и предметы НПС"
description: "Оружие сталкера так, как его видит менеджер состояний (statemgrweapon.script, statemgr.script): каким оружием НПС стал бы драться, что лежит в слоте, за спиной оружие или в…"
sidebar:
  label: "Оружие и предметы НПС"
  order: 75
importedUpdated: 2026-11-18
---

Группа доступна с версии **0.1**.

Оружие сталкера так, как его видит менеджер состояний (`state_mgr_weapon.script`, `state_mgr.script`): каким оружием НПС стал бы драться, что лежит в слоте, за спиной оружие или в руках, и главное — что НПС делает с предметом (`npc:set_item(...)`): взять в руки, убрать за спину, прицелиться, стрелять очередью. Что у НПС (или актора) в руках сейчас — `inventory_active_item` группы "[Состояние НПС](../npc/#inventory_active_item)" (до переименования — `npc_active_item`).

Каждая функция вызывает тот же метод движка, что и Lua-вызов, поэтому движок делает то же, что для Lua. До вызова хост проверяет поток, класс объекта, действие и предмет: Lua-методы при неверном объекте пишут ошибку скрипта, а `aim_time` с `nil` вместо оружия обращается по пустому указателю; функции возвращают значение по умолчанию или код ошибки (см. "[Общие правила](#общие-правила)") без ошибки скрипта.

Функции, которые меняют игру (`npc_set_item`, `npc_set_aim_time`), первым аргументом принимают `const GwpPlugin* self`: строка лога об отклонённом вызове называет плагин. Порядок кодов ошибок — общий для всего API, см. "[Изменение игры и коды ошибок](../conventions/#изменение-игры-и-коды-ошибок)".

Обёртки в `gwp::Plugin` для этой группы нет: плагин зовёт сырые функции через `api()` (см. "[Пример](#пример)").

## Общие правила

- Функции работают с **онлайн-сталкером** (класс `AI_STL_S`). Исключения — `inventory_item_in_slot`: любой онлайн-владелец инвентаря (сталкер, актор), как и Lua-метод; `item_state` и `item_animation_slot`: сам предмет, любой онлайн-объект.
- Предмет (`item`, `weapon`) — онлайн-объект по id. Предмета нет онлайн — ответ «нет» или код ошибки (`npc_set_item` — `GWP_ERROR_NOT_FOUND`, `npc_set_aim_time` — `GWP_ERROR_INVALID_ARGUMENT`), а не вызов Lua-метода с `nil`.
- Функции-вопросы (всё, кроме `npc_set_item` и `npc_set_aim_time`): объект не того вида, не онлайн или `GWP_INVALID_OBJECT_ID` — значение по умолчанию: `GWP_INVALID_OBJECT_ID` / `0` (у `npc_aim_time` — `0xFFFFFFFF`, у `item_state` — `GWP_ITEM_STATE_NONE`, у `item_animation_slot` — `GWP_ANIMATION_SLOT_NONE`), в лог ничего не пишется.
- `npc_set_item` и `npc_set_aim_time` принимают `self` первым и отвечают точным кодом:

| Возврат | Когда |
|---|---|
| `GWP_OK` | вызов передан движку |
| `GWP_ERROR_NOT_MAIN_THREAD` | вызов не с главного потока; в логе — `! [plugin:<id аддона>] [inventory] <функция> called outside the main thread, ignored` |
| `GWP_ERROR_INVALID_ARGUMENT` | `self == NULL` (в логе — `! [inventory] <функция> called without the plugin handle (self), ignored`); значение вне своего списка; `npc` онлайн, но не сталкер; предмет или оружие не подходят (подробно — у каждой функции ниже) |
| `GWP_ERROR_NOT_FOUND` | объекта с id `npc` нет онлайн (в том числе `GWP_INVALID_OBJECT_ID`); у `npc_set_item` — нет онлайн и заданного предмета `item` |
| `GWP_ERROR_INVALID_STATE` | вызов сейчас невозможен (уровень не загружен) |

Отклонённый вызов не пишет ошибку скрипта, как Lua. С ключом запуска `-addon_debug` причина отказа попадает в лог с именем плагина: `~ [plugin:<id аддона>] <функция>: <причина>`.

- Только главный поток. С другого потока — ответ по умолчанию (`GWP_ERROR_NOT_MAIN_THREAD` у функций с `GwpResult`) и строка в логе: у функций-вопросов `! [inventory] <функция> called outside the main thread, ignored`, у функций с `self` — с именем плагина: `! [plugin:<id аддона>] [inventory] <функция> called outside the main thread, ignored`.

## Какое оружие у НПС

```c
GwpObjectId npc_best_weapon(GwpObjectId npc);
GwpObjectId inventory_item_in_slot(GwpObjectId owner, uint32_t slot);
int         npc_weapon_strapped(GwpObjectId npc);
int         npc_weapon_unstrapped(GwpObjectId npc);
int         npc_is_weapon_going_to_be_strapped(GwpObjectId npc, GwpObjectId item);
```

| Функция | Lua | Ответ |
|---|---|---|
| `npc_best_weapon` | `npc:best_weapon()` | оружие, которым НПС стал бы драться; `GWP_INVALID_OBJECT_ID` — нет |
| `inventory_item_in_slot` | `obj:item_in_slot(slot)` | предмет в слоте `GWP_SLOT_*` владельца инвентаря (сталкера или актора); `GWP_INVALID_OBJECT_ID` — пусто, слот вне списка или `owner` не владелец инвентаря |
| `npc_weapon_strapped` | `npc:weapon_strapped()` | `1` — оружие за спиной |
| `npc_weapon_unstrapped` | `npc:weapon_unstrapped()` | `1` — оружие в руках и анимация доставания закончилась |
| `npc_is_weapon_going_to_be_strapped` | `npc:is_weapon_going_to_be_strapped(item)` | `1` — НПС собирается убрать `item` за спину; `0` — нет или `item` не онлайн |

Менеджер состояний проверяет «оружие в руках» так: активный предмет — лучшее оружие, оно не собирается за спину и `weapon_unstrapped()`; «оружие за спиной» — `is_weapon_going_to_be_strapped(best_weapon)` и `weapon_strapped()` (`state_mgr_weapon.script`).

До переименования функция называлась `npc_item_in_slot`, хотя принимала и актора: префикс `inventory_` — «инвентарь владельца» (схема имён — "[Имена функций](../conventions/#имена-функций)").

### Слоты: GWP_SLOT_*

`slot` у `inventory_item_in_slot` — номер слота **самого движка** (перечисление слотов `inventory_space.h`), допустимы номера от `1` до последнего слота инвентаря владельца. Кроме именованных слотов движка (`1 .. GWP_SLOT_COUNT - 1`) мод может добавить свои — строки `slot_persistent_N` секции `[inventory]` в `system.ltx`; в GlobalWar есть слот `14` (слот скриптовых анимаций), функция принимает и его. Номер вне диапазона (в том числе `GWP_SLOT_NONE`) — `GWP_INVALID_OBJECT_ID`.

| Константа | Значение | Слот |
|---|---|---|
| `GWP_SLOT_NONE` | 0 | «нет слота» (нет активного предмета); в `inventory_item_in_slot` не передаётся |
| `GWP_SLOT_KNIFE` | 1 | нож |
| `GWP_SLOT_PISTOL` | 2 | пистолет |
| `GWP_SLOT_RIFLE` | 3 | автомат, винтовка |
| `GWP_SLOT_GRENADE` | 4 | граната |
| `GWP_SLOT_BINOCULAR` | 5 | бинокль |
| `GWP_SLOT_BOLT` | 6 | болт |
| `GWP_SLOT_OUTFIT` | 7 | костюм |
| `GWP_SLOT_PDA` | 8 | ПДА |
| `GWP_SLOT_DETECTOR` | 9 | детектор |
| `GWP_SLOT_TORCH` | 10 | фонарь |
| `GWP_SLOT_ARTEFACT` | 11 | артефакт |
| `GWP_SLOT_HELMET` | 12 | шлем |
| `GWP_SLOT_BACKPACK` | 13 | рюкзак |
| `GWP_SLOT_COUNT` | 14 | конец именованных слотов движка, не слот; слоты мода (`slot_persistent_N`) идут выше |

**Сдвига совместимости нет.** Номера — всегда слоты движка, `GWP_SLOT_*`, без того сдвига, который Lua-метод `item_in_slot` делает при включённой опции совместимости `[compatibility] minus_one_slot_ordering`. Номер слота из Lua-скрипта, написанного под эту опцию, сверяйте с таблицей выше, а не передавайте как есть.

Значения констант заморожены: следующие версии только добавляют новые, а не перенумеровывают (полное правило — "[Значения констант](../conventions/#значения-констант)").

## item_state и item_animation_slot

```c
uint32_t item_state(GwpObjectId item);
uint32_t item_animation_slot(GwpObjectId item);
```

Предмет в руках — онлайн-объект по id, у кого бы он ни был.

| Функция | Lua | Ответ |
|---|---|---|
| `item_state` | `item:get_state()` | состояние оружия или другого hud-предмета (стрельба, перезарядка и т.д.), `GWP_ITEM_STATE_*`; `GWP_ITEM_STATE_NONE` (`65535`) — не hud-предмет или не онлайн, как в Lua |
| `item_animation_slot` | `item:animation_slot()` | слот анимации hud-предмета; `GWP_ANIMATION_SLOT_NONE` (`0xFFFFFFFF`) — нет слота, не hud-предмет или не онлайн (Lua для таких пишет ошибку скрипта, функция — нет) |

Функции объявлены позже остальной группы, проверка наличия — `GWP_API_HAS(api, item_animation_slot)`.

### Состояния предмета: GWP_ITEM_STATE_*

Числа — те, что отдаёт движок (`CHUDState::EHudStates` у любого hud-предмета, `CWeapon::EWeaponStates` у оружия): функция передаёт значение движка как есть. Состояния до `GWP_ITEM_STATE_LAST_BASE` общие для всех hud-предметов; начиная с `GWP_ITEM_STATE_FIRE` — состояния **оружия**. Другие hud-предметы (гранаты, детекторы) нумеруют свои состояния выше `GWP_ITEM_STATE_LAST_BASE` по-своему: у них те же числа значат другое, поэтому сначала убедитесь, что предмет — оружие.

| Константа | Значение | Состояние движка |
|---|---|---|
| `GWP_ITEM_STATE_HIDDEN` | 0 | `eHidden` — спрятан |
| `GWP_ITEM_STATE_IDLE` | 1 | `eIdle` — в руках, покой |
| `GWP_ITEM_STATE_SHOWING` | 2 | `eShowing` — достаётся |
| `GWP_ITEM_STATE_HIDING` | 3 | `eHiding` — убирается |
| `GWP_ITEM_STATE_BORE` | 4 | `eBore` — анимация скуки |
| `GWP_ITEM_STATE_BOLT_THROW_START` | 5 | `eBoltThrowStart` |
| `GWP_ITEM_STATE_BOLT_THROW_IDLE` | 6 | `eBoltThrowIdle` |
| `GWP_ITEM_STATE_BOLT_THROW_END` | 7 | `eBoltThrowEnd` |
| `GWP_ITEM_STATE_ZOOM_START` | 8 | `eWpnZoomStart` |
| `GWP_ITEM_STATE_ZOOM_IDLE` | 9 | `eWpnZoomIdle` |
| `GWP_ITEM_STATE_ZOOM_END` | 10 | `eWpnZoomEnd` |
| `GWP_ITEM_STATE_LAST_BASE` | 11 | `eLastBaseState` — граница общих состояний |
| `GWP_ITEM_STATE_FIRE` | 12 | `eFire` — стрельба |
| `GWP_ITEM_STATE_FIRE2` | 13 | `eFire2` — второй режим огня |
| `GWP_ITEM_STATE_RELOAD` | 14 | `eReload` — перезарядка |
| `GWP_ITEM_STATE_MISFIRE` | 15 | `eMisfire` — осечка |
| `GWP_ITEM_STATE_MAG_EMPTY` | 16 | `eMagEmpty` — магазин пуст |
| `GWP_ITEM_STATE_SWITCH` | 17 | `eSwitch` — смена режима |
| `GWP_ITEM_STATE_UNMISFIRE` | 18 | `eUnMisfire` — устранение осечки |
| `GWP_ITEM_STATE_AIM_START` | 19 | `eAimStart` |
| `GWP_ITEM_STATE_AIM_END` | 20 | `eAimEnd` |
| `GWP_ITEM_STATE_NONE` | 65535 | не hud-предмет (то же, что отвечает Lua `get_state()`) |

**Числа отличаются от оригинальной игры.** В этом движке есть состояния броска болта и зума, поэтому номера оружейных состояний сдвинуты: в оригинале стреляющее оружие было `5` / `6`, здесь — `GWP_ITEM_STATE_FIRE` (`12`) / `GWP_ITEM_STATE_FIRE2` (`13`). Числа из скриптов или правок под оригинал не переносите как есть — сравнивайте с константами.

### Слот анимации: GWP_ANIMATION_SLOT_NONE

`item_animation_slot` отдаёт число из строки `animation_slot` секции предмета в конфиге — слот анимаций сталкера для этого вида оружия. Это **открытый список**: числа задают конфиги, а не заголовок, и именованной константы есть только одна — `GWP_ANIMATION_SLOT_NONE` (`0xFFFFFFFF`): у предмета нет слота или объект не hud-предмет.

Значения констант заморожены; функция, принимающая значение из закрытого списка, отклоняет число выше последнего названного (`GWP_ERROR_INVALID_ARGUMENT`), открытые списки — исключение (см. "[Значения констант](../conventions/#значения-констант)").

## npc_set_item

```c
GwpResult npc_set_item(const GwpPlugin* self, GwpObjectId npc, uint32_t action, GwpObjectId item,
                       uint32_t queue_size, uint32_t queue_interval);
```

`npc:set_item(action, item, ...)` — что НПС делает с предметом `item`. `self` — хэндл плагина (`self()` в `gwp::Plugin`). `action` — `GWP_OBJECT_*` (таблица `object` в Lua), `item` — онлайн-объект или `GWP_INVALID_OBJECT_ID` — это `nil` в Lua: `set_item(object.idle, nil)` — ничего не держать в руках.

| Возврат | Когда |
|---|---|
| `GWP_OK` | действие передано движку |
| `GWP_ERROR_NOT_MAIN_THREAD` | вызов не с главного потока |
| `GWP_ERROR_INVALID_ARGUMENT` | `self == NULL`; `npc` онлайн, но не сталкер; `action` больше `GWP_OBJECT_TAKE` или из тех, что движок не выполняет (см. ниже); `item` онлайн, но не в инвентаре этого НПС; предмет не подходит к действию (см. ниже); интервал очереди без размера (см. ниже) |
| `GWP_ERROR_NOT_FOUND` | объекта с id `npc` нет онлайн; `item` задан (не `GWP_INVALID_OBJECT_ID`), но его нет онлайн — это ошибка, а не `nil`: `nil` значит «ничего в руках» |
| `GWP_ERROR_INVALID_STATE` | вызов сейчас невозможен (уровень не загружен) |

## Действия с предметом

Числа — те же, что у движка и в таблице `object` Lua: их можно передавать без перевода.

| Константа | Значение | Lua |
|---|---|---|
| `GWP_OBJECT_SWITCH1` | 0 | `object.switch1` |
| `GWP_OBJECT_SWITCH2` | 1 | `object.switch2` |
| `GWP_OBJECT_RELOAD1` | 2 | `object.reload1`, `object.reload` |
| `GWP_OBJECT_RELOAD2` | 3 | `object.reload2` |
| `GWP_OBJECT_AIM1` | 4 | `object.aim1` |
| `GWP_OBJECT_AIM2` | 5 | `object.aim2` |
| `GWP_OBJECT_FIRE1` | 6 | `object.fire1` |
| `GWP_OBJECT_FIRE2` | 8 | `object.fire2` |
| `GWP_OBJECT_IDLE` | 9 | `object.idle` |
| `GWP_OBJECT_STRAP` | 10 | `object.strap` |
| `GWP_OBJECT_DROP` | 11 | `object.drop` |
| `GWP_OBJECT_ACTIVATE` | 16 | `object.activate` |
| `GWP_OBJECT_DEACTIVATE` | 17 | `object.deactivate` |
| `GWP_OBJECT_USE` | 18 | `object.use` |
| `GWP_OBJECT_TURN_ON` | 19 | `object.turn_on` |
| `GWP_OBJECT_TURN_OFF` | 20 | `object.turn_off` |
| `GWP_OBJECT_SHOW` | 21 | `object.show` |
| `GWP_OBJECT_HIDE` | 22 | `object.hide` |
| `GWP_OBJECT_TAKE` | 23 | `object.take` |

Числа без констант внутри диапазона (7, 12–15) — внутренние действия движка, в таблице `object` Lua их нет; функция их не отклоняет и передаёт движку как есть.

## Очередь: GWP_QUEUE_DEFAULT

`queue_size` и `queue_interval` (мс) задают очередь стрельбы для `GWP_OBJECT_FIRE1`. У Lua-метода четыре формы, и короткие берут значения очереди по умолчанию самого движка. `GWP_QUEUE_DEFAULT` (`0xFFFFFFFF`) означает «аргумент не передан», и функция вызывает ту же форму, что Lua:

| Вызов | Форма Lua |
|---|---|
| `npc_set_item(self, npc, action, item, GWP_QUEUE_DEFAULT, GWP_QUEUE_DEFAULT)` | `set_item(action, item)` |
| `npc_set_item(self, npc, action, item, size, GWP_QUEUE_DEFAULT)` | `set_item(action, item, size)` |
| `npc_set_item(self, npc, action, item, size, interval)` | `set_item(action, item, size, interval)` |
| `npc_set_item(self, npc, action, item, GWP_QUEUE_DEFAULT, interval)` | такой формы нет — `GWP_ERROR_INVALID_ARGUMENT` |

### Какие действия и предметы принимаются

Обработчик предметов движка (`CObjectHandlerPlanner`) выполняет не все действия `GWP_OBJECT_*`, а цель с предметом строит из свойств самого предмета. Там, где он упал бы (у Lua так же), `npc_set_item` отвечает `GWP_ERROR_INVALID_ARGUMENT`:

| Случай | Почему отклоняется |
|---|---|
| `GWP_OBJECT_RELOAD1`, `_RELOAD2`, `_TURN_ON`, `_TURN_OFF`, `_SHOW`, `_HIDE`, `_TAKE` — с предметом и без | для них нет ветки в `object_property`: в отладочной сборке `NODEFAULT`, в релизе неопределённое поведение |
| предмет не в инвентаре этого НПС | у обработчика НПС нет операторов и свойств чужого предмета |
| предмет не оружие и не граната (кроме `GWP_OBJECT_DEACTIVATE`) | свойства в обработчике заводятся только для `CWeapon` и `CMissile` |
| оружие и `GWP_OBJECT_USE` | у оружия нет свойства «использован» |
| граната и действие кроме `FIRE1`, `IDLE`, `DROP`, `ACTIVATE`, `DEACTIVATE` | у гранаты нет остальных свойств |

Цель без свойства решатель обработчика не находит на каждом шаге: в релизе это исключение в обновлении НПС, в Master Gold — вылет. `GWP_OBJECT_DEACTIVATE` убирает предмет из рук, какой бы он ни был, и принимается с любым своим предметом и без него. Без предмета (`GWP_INVALID_OBJECT_ID`) принимается любое действие из тех, что движок выполняет.

Менеджер состояний стреляет так (`state_mgr.script`): снайперский выстрел — `set_item(object.fire1, wpn, 1, aim)` со случайным `aim` от 500 до 1500 мс, то есть `npc_set_item(self, npc, GWP_OBJECT_FIRE1, weapon, 1, aim)`; обычная стрельба — `set_item(object.fire1, wpn, size, interval)` с параметрами очереди состояния из `state_mgr_weapon.get_queue_params`.

## npc_aim_time и npc_set_aim_time

```c
uint32_t  npc_aim_time(GwpObjectId npc, GwpObjectId weapon);
GwpResult npc_set_aim_time(const GwpPlugin* self, GwpObjectId npc, GwpObjectId weapon, uint32_t aim_time_ms);
```

`npc:aim_time(weapon)` и `npc:aim_time(weapon, ms)`: время прицеливания НПС из оружия `weapon` в миллисекундах. `weapon` должно быть онлайн-оружием в инвентаре этого НПС (Lua-метод обращается к нему без проверки; оператор чужого оружия движок ищет неточно и менял бы время соседнего оператора). Иначе, как и когда `npc` не онлайн-сталкер, `npc_aim_time` возвращает `0xFFFFFFFF` (то же, что Lua при ошибке), `npc_set_aim_time` — `GWP_ERROR_INVALID_ARGUMENT` (не то оружие, `npc` онлайн, но не сталкер, `self == NULL`) или `GWP_ERROR_NOT_FOUND` (объекта с id `npc` нет онлайн); `GWP_ERROR_INVALID_STATE` и `GWP_ERROR_NOT_MAIN_THREAD` — как в "[Общих правилах](#общие-правила)". Менеджер состояний меняет время прицеливания лучшего оружия под состояние и возвращает старое (`get_queue_params` в `state_mgr_weapon.script`).

## Отличия от Lua

| | Lua | Plugin API |
|---|---|---|
| `nil` вместо предмета | «ничего в руках» у `set_item`; у `is_weapon_going_to_be_strapped` — ошибка скрипта, у `aim_time` — обращение по пустому указателю | `GWP_INVALID_OBJECT_ID` у `npc_set_item` — «ничего в руках»; у остальных — `0` / `0xFFFFFFFF` / `GWP_ERROR_INVALID_ARGUMENT` без лога |
| не оружие в `aim_time` | ошибка скрипта `... aim_time (not a weapon passed)!` | `0xFFFFFFFF` / `GWP_ERROR_INVALID_ARGUMENT` |
| предмет не онлайн | в Lua такого объекта нет | `npc_set_item` — `GWP_ERROR_NOT_FOUND` |
| действие, которого обработчик не выполняет, чужой предмет, предмет без нужного свойства | `NODEFAULT` или исключение решателя в обновлении НПС, в Master Gold — вылет | `npc_set_item` — `GWP_ERROR_INVALID_ARGUMENT` |
| чужое оружие в `aim_time` | время меняется у другого оператора | `0xFFFFFFFF` / `GWP_ERROR_INVALID_ARGUMENT` |
| формы `set_item` | по числу аргументов | `GWP_QUEUE_DEFAULT` на месте пропущенных |
| не сталкер | ошибка скрипта `CAI_Stalker : cannot access class member ...!` | значение по умолчанию или код (`GWP_ERROR_INVALID_ARGUMENT`, `GWP_ERROR_NOT_FOUND` — объекта нет онлайн), без ошибки скрипта |
| номер слота | `item_in_slot(n)` со сдвигом при опции совместимости `minus_one_slot_ordering` | `inventory_item_in_slot` — всегда номер движка `GWP_SLOT_*`, без сдвига |
| значения | таблица `object.*` | `GWP_OBJECT_*` — те же числа |

## Пример

`state_mgr_weapon.script`: взять лучшее оружие в руки или убрать его за спину. Функции, которые меняют игру, требуют `self` — хэндл плагина, поэтому помощник хранит его рядом с таблицей движка.

```cpp
// Помощник для оружия НПС. api и self берутся один раз в on_init плагина
// (api() и self() у gwp::Plugin) и живут, пока загружен плагин.
struct Weapons
{
    const GwpEngineApi* api = nullptr;
    const GwpPlugin* self = nullptr; // нужен функциям, которые меняют игру: по нему лог называет плагин

    // Оружие в руках - так же, как проверяет менеджер состояний: активный предмет - лучшее оружие,
    // НПС не собирается убирать его за спину и анимация доставания закончилась.
    bool armed(GwpObjectId npc) const
    {
        const GwpObjectId best = api->npc_best_weapon(npc);
        // inventory_active_item - группа npc (бывшая npc_active_item): что в руках сейчас
        return best != GWP_INVALID_OBJECT_ID && api->inventory_active_item(npc) == best &&
               !api->npc_is_weapon_going_to_be_strapped(npc, best) && api->npc_weapon_unstrapped(npc);
    }

    // set_item(object.idle, best_weapon): держать оружие в руках без действия.
    // Если лучшего оружия нет, best_weapon вернёт GWP_INVALID_OBJECT_ID, и это будет set_item(object.idle, nil) -
    // «ничего в руках», тоже допустимая форма.
    GwpResult arm(GwpObjectId npc) const
    {
        return api->npc_set_item(self, npc, GWP_OBJECT_IDLE, api->npc_best_weapon(npc), GWP_QUEUE_DEFAULT,
            GWP_QUEUE_DEFAULT);
    }

    // Убрать оружие за спину или, если его нет, освободить руки.
    GwpResult strap(GwpObjectId npc) const
    {
        const GwpObjectId best = api->npc_best_weapon(npc);
        if (best != GWP_INVALID_OBJECT_ID) // set_item(object.strap, weap)
            return api->npc_set_item(self, npc, GWP_OBJECT_STRAP, best, GWP_QUEUE_DEFAULT, GWP_QUEUE_DEFAULT);
        // set_item(object.idle, nil): GWP_INVALID_OBJECT_ID на месте предмета - это nil Lua
        return api->npc_set_item(self, npc, GWP_OBJECT_IDLE, GWP_INVALID_OBJECT_ID, GWP_QUEUE_DEFAULT,
            GWP_QUEUE_DEFAULT);
    }

    // Перезаряжает ли владелец (сталкер или актор) оружие из слота автомата.
    // Слот - номер движка GWP_SLOT_*, без сдвига minus_one_slot_ordering; состояние сравниваем
    // с константой, а не с числом: номера состояний отличаются от оригинальной игры.
    bool reloading_rifle(GwpObjectId owner) const
    {
        const GwpObjectId rifle = api->inventory_item_in_slot(owner, GWP_SLOT_RIFLE);
        return rifle != GWP_INVALID_OBJECT_ID && api->item_state(rifle) == GWP_ITEM_STATE_RELOAD;
    }
};
```

Код возврата сеттера стоит хотя бы проверять в отладке: `GWP_ERROR_NOT_FOUND` значит, что НПС (или предмет) ушёл в офлайн между решением и вызовом, `GWP_ERROR_INVALID_ARGUMENT` — что действие или предмет не подходят (см. "[Какие действия и предметы принимаются](#какие-действия-и-предметы-принимаются)").

## Функции группы

| Функция | Поток | Описание |
|---|---|---|
| `npc_best_weapon(npc)` | главный | `best_weapon()`; `GWP_INVALID_OBJECT_ID` — нет |
| `inventory_item_in_slot(owner, slot)` | главный | `item_in_slot(slot)`, любой владелец инвентаря, `slot` — `GWP_SLOT_*` без сдвига; `GWP_INVALID_OBJECT_ID` — пусто |
| `npc_weapon_strapped(npc)` | главный | `weapon_strapped()`: `1` — за спиной |
| `npc_weapon_unstrapped(npc)` | главный | `weapon_unstrapped()`: `1` — в руках |
| `npc_is_weapon_going_to_be_strapped(npc, item)` | главный | `is_weapon_going_to_be_strapped(item)` |
| `npc_set_item(self, npc, action, item, queue_size, queue_interval)` | главный | `set_item(...)`; `GWP_QUEUE_DEFAULT` — аргумент не передан |
| `npc_aim_time(npc, weapon)` | главный | `aim_time(weapon)`; `0xFFFFFFFF` — ошибка |
| `npc_set_aim_time(self, npc, weapon, aim_time_ms)` | главный | `aim_time(weapon, ms)` |
| `item_state(item)` | главный | `get_state()`, `GWP_ITEM_STATE_*`; `GWP_ITEM_STATE_NONE` — не hud-предмет или не онлайн |
| `item_animation_slot(item)` | главный | `animation_slot()`; `GWP_ANIMATION_SLOT_NONE` — нет слота, не hud-предмет или не онлайн |

Константы: `GWP_OBJECT_*`, `GWP_QUEUE_DEFAULT`, `GWP_SLOT_*`, `GWP_ITEM_STATE_*`, `GWP_ANIMATION_SLOT_NONE`.

Функции — в конце `GwpEngineApi`, версия 0.1. Проверка наличия группы: `GWP_API_HAS(api, npc_set_aim_time)`; `item_state` и `item_animation_slot` объявлены позже — `GWP_API_HAS(api, item_animation_slot)`.
