---
title: "Plugin API: инвентарь и предметы"
description: "Группа items: что лежит в инвентаре или ящике, перемещение и выброс предметов, слоты актора, предметы на модели владельца, состояние предмета, магазин оружия и апгрейды."
sidebar:
  label: "Инвентарь и предметы"
  order: 64
importedUpdated: 2026-11-18
---

Группа `items`: что лежит в инвентаре или ящике, перемещение и выброс предметов, слоты актора, предметы на модели
владельца, состояние предмета, магазин оружия и апгрейды.

| Функция | Поток | Что делает |
|---|---|---|
| `inventory_find(owner, section)` | главный | первый предмет секции у владельца инвентаря или в ящике (`obj:object(section)`); `GWP_INVALID_OBJECT_ID` — нет |
| `inventory_items(owner, out, max)` | главный | все предметы инвентаря или ящика (`iterate_inventory`, `iterate_inventory_box`); возвращает полное число |
| `inventory_transfer(self, item, from, to)` | главный | передать предмет от `from` к `to` (`from:transfer_item(item, to)`); сетевое событие |
| `inventory_drop(self, owner, item, position)` | главный | владелец выбрасывает предмет (`drop_item` / `drop_item_and_teleport`); сетевое событие |
| `inventory_active_slot(owner)` | главный | слот предмета в руках (`GWP_SLOT_*`), `GWP_SLOT_NONE` — руки пусты |
| `inventory_activate_slot(self, owner, slot)` | главный | актор берёт в руки предмет слота (`actor:activate_slot(slot)`) |
| `item_set_attachable(self, item, enable)` | главный | показать или скрыть предмет на модели владельца (`enable_attachable_item`) |
| `item_attachable_enabled(item)` | главный | `1` — предмет показан на модели, `0` — скрыт или это не attachable-предмет |
| `item_condition(item)` | главный | состояние предмета `0 .. 1`; `-1.f` — не онлайн-предмет |
| `item_set_condition(self, item, condition)` | главный | задать состояние предмета (`set_condition`) |
| `item_ammo_elapsed(item)` | главный | патронов в магазине (`get_ammo_in_magazine`); `-1` — не оружие |
| `item_magazine_size(item)` | главный | размер магазина; `-1` — не оружие |
| `item_set_ammo_elapsed(self, item, count)` | главный | задать число патронов в магазине (`set_ammo_elapsed`) |
| `item_ammo_type(item)` | главный | индекс текущего типа патронов (`get_ammo_type`); `-1` — не оружие |
| `item_set_ammo_type(self, item, type)` | главный | тип патронов, которыми оружие зарядится дальше (`set_ammo_type`) |
| `item_ammo_type_count(item)` | главный | длина списка типов патронов оружия; `0` — не оружие |
| `item_ammo_section(item, type, out, cap)` | главный | ltx-секция типа патронов (`weapon_get_ammo_section`) |
| `item_has_upgrade(item, upgrade)` | главный | `1` — апгрейд установлен (`has_upgrade`) |
| `item_upgrade_count(item)` | главный | число установленных апгрейдов |
| `item_upgrade_at(item, index, out, cap)` | главный | секция установленного апгрейда по номеру (`iterate_installed_upgrades`) |
| `item_install_upgrade(self, item, upgrade, flags)` | главный | установить апгрейд (`install_upgrade` / `add_upgrade`) или только проверить |
| `item_params(item, out)` | главный | параметры предмета, как движок их сейчас применяет: секция плюс установленные апгрейды (`GwpItemParams`); только чтение |

Проверка наличия: `GWP_API_HAS(api, item_install_upgrade)`; `item_params` — `GWP_API_HAS(api, item_params)` (шаг
2026-11-14, его же проверяет `GWP_API_HAS(api, task_async)`, см. "[Версии и совместимость](../versioning/)").

Что у сталкера или актора в слоте (`inventory_item_in_slot`), что в руках (`inventory_active_item`) и как НПС
обращается с оружием (`npc_set_item`) — в "[Оружие и предметы НПС](../inventory/)"
и "[Состояние НПС](../npc/#inventory_active_item)".
Где лежит предмет — `object_parent` группы "[Игровые объекты](../objects/#object_parent)".
Создать и удалить предмет — `alife_create` / `alife_release` группы "[Серверные объекты](../alife/#спавн-alife_create)".

## Общие правила

- Все функции работают только с **онлайн-объектами**. Предмет у офлайн-НПС этими функциями не виден.
- **Владелец инвентаря** — онлайн-объект с инвентарём: актор, сталкер, торговец, монстр. `inventory_find`,
  `inventory_items` и `inventory_transfer` (как `from` и как `to`) принимают ещё и **ящик** (`inventory_box`).
- Машина (`CCar`) — ни владелец инвентаря, ни ящик: её багажник функции группы не видят и предметы из него не
  передают.
- Функции-вопросы для неподходящего id (не онлайн, другой класс, `GWP_INVALID_OBJECT_ID`) возвращают значение по
  умолчанию из таблицы выше и в лог ничего не пишут. Вызов не с главного потока возвращает то же значение и пишет
  `! [items] <функция> called outside the main thread, ignored`.
- Функции, которые меняют игру, принимают `self` первым и отвечают кодом (см. "[Результат и ошибки](#результат-и-ошибки)").
  Порядок кодов — общий для API, см. "[Изменение игры и коды ошибок](../conventions/#изменение-игры-и-коды-ошибок)".
- Функции, которые копируют строку (`item_ammo_section`, `item_upgrade_at`), пишут в `out` не больше `cap - 1`
  байт и ноль, а возвращают **полную** длину без нуля. `out` может быть `NULL` — так узнают нужный размер.
  При ошибке в `out` пишется пустая строка, результат `0`.

## Что лежит в инвентаре: inventory_find и inventory_items

```c
GwpObjectId inventory_find(GwpObjectId owner, const char* section);
uint32_t    inventory_items(GwpObjectId owner, GwpObjectId* out, uint32_t max);
```

- `inventory_find` — первый предмет секции `section`, как `obj:object(section)` в Lua. У владельца инвентаря поиск
  идёт по всему инвентарю, у ящика — по его предметам (только онлайн). `GWP_INVALID_OBJECT_ID` — такого предмета
  нет, `owner` не владелец и не ящик, `section` пустая или `NULL`.
- `inventory_items` — **все** предметы в порядке, в котором их хранит инвентарь (порядок поступления): как
  `iterate_inventory` в Lua, вместе с квестовыми предметами и предметами в слотах. Lua-метод `inventory_for_each`
  перечисляет меньше — только то, что можно продать (фильтр торговли). У ящика — его предметы, которые сейчас онлайн
  (`iterate_inventory_box`).
- `inventory_items` пишет в `out` не больше `max` id и возвращает **полное** число предметов: если оно больше
  `max`, увеличьте буфер и вызовите снова. `out` может быть `NULL` (с `max = 0`) — тогда функция только считает.
  Для всего, что не владелец и не ящик, — `0`.

## Перемещение: inventory_transfer и inventory_drop

```c
GwpResult inventory_transfer(const GwpPlugin* self, GwpObjectId item, GwpObjectId from, GwpObjectId to);
GwpResult inventory_drop(const GwpPlugin* self, GwpObjectId owner, GwpObjectId item, const float* position);
```

Обе функции — **сетевые события** движка, как и Lua-методы. Сразу после вызова предмет ещё на старом месте:
он переместится, когда движок обработает события (в этом кадре или в следующем). `GWP_OK` значит «события
отправлены», а не «предмет уже у получателя». Где предмет оказался, проверяйте на следующем кадре через
`object_parent` ("[Игровые объекты](../objects/#object_parent)").

- `inventory_transfer` — `from:transfer_item(item, to)` в Lua: предмет уходит от `from` к `to`. `from` — текущий
  держатель предмета (`object_parent(item) == from`), и это должен быть владелец инвентаря или ящик. Другие
  держатели — багажник машины, аномалия со своим артефактом — `GWP_ERROR_INVALID_ARGUMENT`: они не обрабатывают
  событие «отдать», и сервер переместил бы предмет, а клиент оставил бы его и у старого держателя. `to` — владелец
  инвентаря или ящик, не равный `from`. Движок сначала отправляет «отдать» от `from`, затем «взять» к `to` — в этом
  порядке, иначе сервер не прикрепит предмет к получателю.
- Сталкер, который не может унести предмет (предел веса), **сразу выбрасывает** его на землю: после передачи
  предмет может оказаться не у `to`, а в мире.
- `inventory_drop` — `obj:drop_item(item)`: владелец (`owner`, владелец инвентаря, не ящик) выбрасывает предмет.
  `position == NULL` — предмет падает там, где его бросает движок (у владельца). Иначе после выброса предмет
  переносится в `position` — как `drop_item_and_teleport(item, position)`.

## Слоты: inventory_active_slot и inventory_activate_slot

```c
uint32_t  inventory_active_slot(GwpObjectId owner);
GwpResult inventory_activate_slot(const GwpPlugin* self, GwpObjectId owner, uint32_t slot);
```

Номера слотов — константы `GWP_SLOT_*` (номера самого движка, `inventory_space.h`): `GWP_SLOT_KNIFE` (1),
`GWP_SLOT_PISTOL` (2), `GWP_SLOT_RIFLE` (3), ... `GWP_SLOT_BACKPACK` (13), `GWP_SLOT_COUNT` (14).
`GWP_SLOT_NONE` (0) — «нет слота». Мод может добавить слоты выше именованных (`slot_persistent_N` в секции
`[inventory]` файла `system.ltx`): в GlobalWar есть слот 14 (слот скриптовой анимации, его берёт `quickdraw.script`). Функции
принимают любой слот до последнего слота инвентаря. Полная таблица — в "[Оружие и предметы НПС](../inventory/#какое-оружие-у-нпс)".

- `inventory_active_slot` — `obj:active_slot()`: слот предмета в руках. `GWP_SLOT_NONE` — руки пусты или у объекта
  нет инвентаря.
- `inventory_activate_slot` — `actor:activate_slot(slot)`: актор берёт предмет слота. Предмет, который сейчас в
  руках, сначала убирается, поэтому переключение занимает время анимаций: сразу после вызова активным может быть
  ещё старый слот. `GWP_SLOT_NONE` — убрать предмет из рук.
- Только **актор**. Сталкер берёт оружие через `npc_set_item` ("[Оружие и предметы НПС](../inventory/#npc_set_item)").
- `GWP_ERROR_INVALID_STATE` — движок не начал переключение: пустой слот, слот, который не может быть активным,
  заблокированный инвентарь. Lua в этих случаях молча ничего не делает. Проверка: после вызова слот должен быть
  активным или следующим в очереди переключения.
- **Слот гранат.** Если он пуст, движок переносит в него гранату из рюкзака, но в руки её не берёт: функция
  возвращает `GWP_ERROR_INVALID_STATE`. Вызовите её ещё раз — теперь слот не пуст, и актор возьмёт гранату.

## Предметы на модели: item_set_attachable и item_attachable_enabled

```c
GwpResult item_set_attachable(const GwpPlugin* self, GwpObjectId item, int enable);
int       item_attachable_enabled(GwpObjectId item);
```

Attachable-предмет — тот, что модель владельца умеет показывать: фонарь, реквизит специальных анимаций менеджера
состояний (кружка, сигарета, гитара и т.п.). `item_set_attachable` — `item:enable_attachable_item(enable)`:
`enable != 0` показывает предмет на модели владельца, `0` скрывает.

Это **локальное** изменение клиентского объекта, без сетевого события, как и в Lua: оно действует сразу, но
серверный объект о нём не знает.

`item_attachable_enabled` — `1`, если предмет показан; `0` — скрыт, не онлайн или это не attachable-предмет.

## Состояние предмета: item_condition и item_set_condition

```c
float     item_condition(GwpObjectId item);
GwpResult item_set_condition(const GwpPlugin* self, GwpObjectId item, float condition);
```

- Состояние — от `0` (сломан) до `1` (новый): `item:condition()` / `item:set_condition(value)` в Lua.
- `item_condition` для всего, кроме онлайн-предмета инвентаря, возвращает `-1.f`.
- `item_set_condition` ограничивает значение диапазоном `0 .. 1`. NaN и бесконечность — `GWP_ERROR_INVALID_ARGUMENT`.
- Оружие, костюмы и шлемы передают состояние серверному объекту своим следующим сетевым обновлением. Любой
  предмет хранит состояние в собственных данных сейва.

## Магазин и патроны

```c
int32_t   item_ammo_elapsed(GwpObjectId item);
int32_t   item_magazine_size(GwpObjectId item);
GwpResult item_set_ammo_elapsed(const GwpPlugin* self, GwpObjectId item, uint32_t count);
int32_t   item_ammo_type(GwpObjectId item);
GwpResult item_set_ammo_type(const GwpPlugin* self, GwpObjectId item, uint32_t type);
uint32_t  item_ammo_type_count(GwpObjectId item);
uint32_t  item_ammo_section(GwpObjectId item, uint32_t type, char* out, uint32_t cap);
```

Оружие здесь — любое оружие с патронами (класс `CWeapon`). Оружие с подствольным гранатомётом в режиме гранатомёта
отвечает за **гранаты**: движок при переключении режима меняет местами два магазина.

- `item_ammo_elapsed` — `get_ammo_in_magazine()`: патронов в магазине. `item_magazine_size` — сколько помещается.
  Для всего, кроме оружия, — `-1`.
- `item_set_ammo_elapsed` — `set_ammo_elapsed(count)`: патроны **текущего** типа добавляются в магазин или
  убираются из него. Они берутся из ниоткуда и пропадают в никуда: инвентарь (пачки патронов) не меняется.
  `count` больше размера магазина — `GWP_ERROR_INVALID_ARGUMENT`. Добавление патронов оружию без текущего типа
  патронов (индекс вне списка) — тоже `GWP_ERROR_INVALID_ARGUMENT`.
- `item_ammo_type` — `get_ammo_type()`: индекс текущего типа патронов в списке оружия (`-1` — не оружие).
- `item_set_ammo_type` — `set_ammo_type(index)`: тип, которым оружие будет заряжаться **дальше**. Патроны, которые
  уже в магазине, остаются прежними (как в Lua). Индекс вне списка — `GWP_ERROR_INVALID_ARGUMENT`.
- `item_ammo_type_count` — длина списка типов патронов (`0` — не оружие). Допустимые индексы —
  `0 .. item_ammo_type_count - 1`.
- `item_ammo_section` — ltx-секция типа патронов с индексом `type` (`weapon_get_ammo_section` в Lua). `0` — индекс
  вне списка или не оружие.

Чтобы магазин целиком состоял из патронов другого типа, его нужно опустошить, сменить тип и снова наполнить — см.
"[Пример: зарядить магазин другими патронами](#пример-зарядить-магазин-другими-патронами)".

## Апгрейды

```c
int       item_has_upgrade(GwpObjectId item, const char* upgrade);
uint32_t  item_upgrade_count(GwpObjectId item);
uint32_t  item_upgrade_at(GwpObjectId item, uint32_t index, char* out, uint32_t cap);
GwpResult item_install_upgrade(const GwpPlugin* self, GwpObjectId item, const char* upgrade, uint32_t flags);

#define GWP_UPGRADE_NO_CHECKS  0x1u // как item:add_upgrade: только "ещё не установлен"
#define GWP_UPGRADE_CHECK_ONLY 0x2u // ничего не ставить: GWP_OK, если апгрейд можно поставить сейчас
```

Апгрейды предмета берутся из дерева апгрейдов его секции (`configs\inventory\upgrades`).

- `item_has_upgrade` — `item:has_upgrade(upgrade)`. `0` — не установлен, не онлайн-предмет, секции `upgrade` нет в
  конфигах.
- `item_upgrade_count` / `item_upgrade_at` — установленные апгрейды в порядке установки (`iterate_installed_upgrades`
  в Lua). `item_upgrade_at` копирует секцию апгрейда с номером `index`; `0` — номер вне списка.
- `item_install_upgrade` с `flags = 0` — `item:install_upgrade(upgrade)` Lua: проверки дерева (апгрейд ещё не
  установлен, порядок групп, Lua-предусловия апгрейда), магазин разряжается в инвентарь, апгрейд и его эффекты
  применяются.
- `GWP_UPGRADE_NO_CHECKS` — `item:add_upgrade(upgrade)`: проверяется только «ещё не установлен»; нет порядка групп,
  Lua-предусловий, разрядки магазина и эффектов.
- `GWP_UPGRADE_CHECK_ONLY` — ничего не ставить, только ответить: `GWP_OK` — апгрейд можно поставить сейчас,
  `GWP_ERROR_INVALID_STATE` — нельзя. Сочетается с `GWP_UPGRADE_NO_CHECKS` (тогда проверка — как у `add_upgrade`).
- Апгрейд доходит до серверного объекта сетевым событием и остаётся в сейве.
- После установки (и `flags = 0`, и `GWP_UPGRADE_NO_CHECKS`, но не `GWP_UPGRADE_CHECK_ONLY`) движок шлёт событие
  `item_on_upgrade(item, upgrade)` — то же, что при установке в окне техника или из Lua (с 2026-11-14).
- **Снять апгрейд нельзя**: у движка нет обратной операции. Апгрейд меняет свойства приращениями
  (`install_upgrade_impl` предмета и оружия: стоимость, вес, хиты, разброс…), а базовые значения секции после
  `Load` не хранятся — честное снятие требует пересоздать предмет (новый id) или переписать применение апгрейдов
  на «пересчёт с нуля» (пробел П10, `plans/addon_api_ideas/spec.md`).
- Апгрейд не из дерева предмета и предмет без дерева апгрейдов — `GWP_ERROR_INVALID_ARGUMENT`. В Lua релизная
  сборка движка на таком вызове падает (проверка есть только в отладочной сборке).
- Поэтому функции `item_remove_upgrade` в API нет и не будет, пока движок не научится снимать апгрейды.

### Рецепт: изменить параметры одного предмета («виртуальные апгрейды»)

Записи параметров экземпляра нет (см. "[Параметры предмета](#параметры-предмета-item_params)"), но апгрейд движок
сохраняет с предметом и применяет заново после загрузки. Поэтому «этот костюм легче на 1 кг» делается апгрейдом,
которого механик не видит: аддон объявляет его в своём DLTX в дереве предмета (клетки в шаблоне окна у него нет), а
плагин ставит `item_install_upgrade`. Конфиги целиком (секции апгрейдов, группы, обязательные ключи, свои функторы
вместо `inventory_upgrades.*_functor_a`, `inv_upgrade_icon` у предмета) — в "[Как сделать: апгрейды → виртуальные
апгрейды](../../../addons/howto/upgrades/#как-поменять-параметры-одного-предмета-из-кода-виртуальные-апгрейды)".

```cpp
#include <gwp/gwp.hpp>

// Ступени облегчения костюма, объявленные в DLTX аддона (up_my_light_1..3 в дереве specops_outfit).
// Каждая ступень - в своей группе: из одной группы движок ставит только один апгрейд
static const char* const kLightSteps[] = {"up_my_light_1", "up_my_light_2", "up_my_light_3"};

// Облегчает костюм актора на одну ступень. GWP_OK - поставлено, иначе код причины
GwpResult LightenActorOutfit(const GwpEngineApi* api, const GwpPlugin* self)
{
    if (!GWP_API_HAS(api, item_install_upgrade))
        return GWP_ERROR_NOT_SUPPORTED; // старый движок: функции нет в таблице

    const GwpObjectId outfit = api->inventory_item_in_slot(api->actor_id(), GWP_SLOT_OUTFIT);
    if (outfit == GWP_INVALID_OBJECT_ID)
        return GWP_ERROR_NOT_FOUND; // костюма нет

    for (const char* step : kLightSteps)
    {
        if (api->item_has_upgrade(outfit, step))
            continue; // эта ступень уже стоит - следующая

        // flags = 0: как Lua install_upgrade - проверки дерева, функторы апгрейда, ключи up_sect_* применяются сразу,
        // движок шлёт item_on_upgrade. Не GWP_UPGRADE_NO_CHECKS: тот только записал бы апгрейд, вес изменился бы
        // лишь после загрузки сейва. Костюм другой секции (ступеней нет в его дереве) - GWP_ERROR_INVALID_ARGUMENT,
        // без вылета
        return api->item_install_upgrade(self, outfit, step, 0);
    }
    return GWP_ERROR_INVALID_STATE; // все ступени уже стоят, а снять апгрейд нельзя
}
```

- Значения дискретные: только объявленные секции `up_sect_*`. Снять апгрейд нельзя — эффект только в одну сторону.
- Новый вес видно сразу: `item_params(outfit, ...)` вернёт `weight` с учётом ступени.

## Параметры предмета: item_params

```c
GwpResult item_params(GwpObjectId item, GwpItemParams* out);

#define GWP_ITEM_KIND_OTHER    0u // любой другой предмет инвентаря: вес, цена, состояние, иммунитеты
#define GWP_ITEM_KIND_OUTFIT   1u // костюм (CCustomOutfit)
#define GWP_ITEM_KIND_HELMET   2u // шлем (CHelmet)
#define GWP_ITEM_KIND_ARTEFACT 3u // артефакт (CArtefact)
#define GWP_ITEM_KIND_BACKPACK 4u // рюкзак (CBackpack)

#define GWP_HIT_TYPE_COUNT 12u    // число настоящих типов хита GWP_HIT_* (0 .. GWP_HIT_PHYSIC_STRIKE)

#define GWP_RESTORE_HEALTH    0u  // индексы GwpItemParams::restore
#define GWP_RESTORE_RADIATION 1u
#define GWP_RESTORE_SATIETY   2u
#define GWP_RESTORE_POWER     3u
#define GWP_RESTORE_BLEEDING  4u
#define GWP_RESTORE_COUNT     5u
```

Параметры одного экземпляра предмета **так, как движок их применяет сейчас**: значения секции плюс эффекты
установленных апгрейдов. Читать их из ltx-секции недостаточно: апгрейды меняют вес, цену, защиту и скорости
восстановления у конкретного предмета.

Структуру обнулите и задайте `size = sizeof(GwpItemParams)`: движок заполняет только то, что покрывает `size`
плагина, и оставляет `size` прежним. Поля, которые к виду предмета не относятся, — `0`.

| Поле | Вид | Значение |
|---|---|---|
| `size` | — | `sizeof(GwpItemParams)` плагина |
| `kind` | все | `GWP_ITEM_KIND_*` |
| `weight` | все | вес в инвентаре (`inv_weight` + апгрейды) |
| `cost` | все | базовая цена (`cost` + апгрейды), до торговых коэффициентов торговца |
| `condition` | все | состояние `0 .. 1` |
| `additional_weight` | костюм, рюкзак, артефакт | костюм и рюкзак — `additional_inventory_weight` (вес, с которым актор ещё ходит); артефакт — его `additional_inventory_weight` (актор получает его умноженным на состояние) |
| `additional_weight_max` | костюм, рюкзак | `additional_inventory_weight2` (предельный вес) |
| `power_loss` | костюм, шлем, рюкзак | `power_loss`, как его применяет движок (у костюма — `GetPowerLoss`) |
| `artefact_count` | костюм | слотов под артефакты на поясе |
| `restore[GWP_RESTORE_COUNT]` | костюм, шлем, артефакт | скорости восстановления по индексам `GWP_RESTORE_*`; артефакт на поясе даёт их умноженными на состояние |
| `protection[GWP_HIT_TYPE_COUNT]` | костюм, шлем, артефакт | по `GWP_HIT_*`: у костюма и шлема — защита, которую показывает интерфейс (значение с учётом состояния); у артефакта — поглощение хита из `hit_absorbation_sect` (собственный коэффициент движка, состояние не учитывается) |
| `immunity[GWP_HIT_TYPE_COUNT]` | все | по `GWP_HIT_*`: собственные `immunities_sect` предмета — доля урона, которую хит наносит состоянию самого предмета (`1` — полный) |

- `GWP_OK` — структура заполнена. `GWP_ERROR_NOT_FOUND` — с этим id нет онлайн-объекта. `GWP_ERROR_INVALID_STATE` —
  уровень не загружен. `GWP_ERROR_INVALID_ARGUMENT` — объект не предмет инвентаря, `out == NULL` или `out->size`
  меньше полей до `artefact_count` включительно. Не с главного потока — `GWP_ERROR_NOT_MAIN_THREAD` и строка
  `! [items] item_params called outside the main thread, ignored`.
- `self` функция не принимает: она ничего не меняет.
- **Только чтение, записи нет.** Движок не хранит правку параметров отдельного предмета ни в сейве, ни при смене
  уровня, ни при уходе в офлайн: при спавне и загрузке предмет собирается заново из своей секции и установленных
  апгрейдов, и любая запись пропала бы. Поменять параметры конкретного предмета можно только апгрейдом
  (`item_install_upgrade`); снять апгрейд нельзя (см. "[Апгрейды](#апгрейды)"). Готовый приём — "[Рецепт: изменить
  параметры одного предмета](#рецепт-изменить-параметры-одного-предмета-виртуальные-апгрейды)".

Пример: сколько веса даёт надетый костюм и как он защищает от радиации.

```cpp
#include <gwp/gwp.hpp>

#include <string>

// Пишет в лог параметры костюма актора. Значения берём у самого предмета, а не из ltx-секции:
// установленные апгрейды уже учтены движком
void LogActorOutfit(const GwpEngineApi* api, const GwpPlugin* self)
{
    // item_params появилась в шаге 2026-11-14: на старом движке поля в таблице нет
    if (!GWP_API_HAS(api, item_params))
        return;

    // Костюм в слоте актора: inventory_item_in_slot из группы inventory (inventory.md)
    const GwpObjectId outfit = api->inventory_item_in_slot(api->actor_id(), GWP_SLOT_OUTFIT);
    if (outfit == GWP_INVALID_OBJECT_ID)
        return; // костюма нет

    // Обнуляем и задаём size: движок заполнит ровно столько полей, сколько знает плагин.
    // Плагин, собранный со старым заголовком, получит только свои поля - без выхода за структуру
    GwpItemParams params{};
    params.size = sizeof(params);
    if (api->item_params(outfit, &params) != GWP_OK)
        return; // NOT_FOUND - предмет ушёл из онлайна; INVALID_ARGUMENT - это не предмет

    // kind говорит, какие поля заполнены: у не-костюма artefact_count и additional_weight_max были бы 0
    if (params.kind != GWP_ITEM_KIND_OUTFIT)
        return;

    // protection - то, что показывает окно костюма: уже умножено на состояние,
    // поэтому изношенный костюм покажет меньше, чем записано в секции
    const float radiation = params.protection[GWP_HIT_RADIATION];
    const std::string line = "outfit: +" + std::to_string(params.additional_weight) + " kg, " +
        std::to_string(params.artefact_count) + " artefact slots, radiation " + std::to_string(radiation);
    api->log(self, GWP_LOG_INFO, line.c_str());
}
```

## Результат и ошибки

| Код | Когда |
|---|---|
| `GWP_OK` | изменение сделано; у `inventory_transfer` и `inventory_drop` — сетевые события отправлены; у `item_install_upgrade` с `GWP_UPGRADE_CHECK_ONLY` — апгрейд можно поставить |
| `GWP_ERROR_NOT_MAIN_THREAD` | вызов не с главного потока; в логе `! [plugin:<id аддона>] [items] <функция> called outside the main thread, ignored` |
| `GWP_ERROR_INVALID_ARGUMENT` | `self == NULL` (в логе `! [items] <функция> called without the plugin handle (self), ignored`); объект онлайн, но не того вида: не предмет, не оружие, не attachable-предмет, не владелец инвентаря, не актор у `inventory_activate_slot`; предмет не у `from` / `owner`; `from` не владелец инвентаря и не ящик (багажник машины, аномалия с артефактом); `to` без инвентаря или `to == from`; NaN или бесконечность; слот больше последнего слота инвентаря; патронов больше, чем помещается в магазин, или у оружия нет текущего типа патронов; индекс вне списка патронов; нет секции апгрейда, у предмета нет дерева апгрейдов, апгрейд не из его дерева; неизвестный флаг |
| `GWP_ERROR_NOT_FOUND` | с этим id нет онлайн-объекта |
| `GWP_ERROR_INVALID_STATE` | уровень не загружен; `inventory_activate_slot` — движок не начал переключение (в том числе пустой слот гранат, куда движок только перенёс гранату из рюкзака); `item_install_upgrade` — нет игры (ALife), проверки дерева не пускают апгрейд сейчас (уже установлен, предусловие), движок отказал при установке |

Отказы, кроме вызова без `self` и не с главного потока, пишутся в лог только с ключом `-addon_debug`:
`~ [plugin:<id аддона>] <функция>: <причина>`.

## Пример: зарядить магазин другими патронами

```cpp
#include <gwp/gwp.hpp>

#include <string>

// Заряжает автомат актора в слоте GWP_SLOT_RIFLE полным магазином патронов второго типа из списка оружия
// (обычно это бронебойные). Патроны берутся "из ниоткуда": пачки в инвентаре не тратятся
GwpResult LoadSecondAmmoType(const GwpEngineApi* api, const GwpPlugin* self)
{
    // Оружие в слоте актора: inventory_item_in_slot из группы inventory (inventory.md)
    const GwpObjectId rifle = api->inventory_item_in_slot(api->actor_id(), GWP_SLOT_RIFLE);
    if (rifle == GWP_INVALID_OBJECT_ID)
        return GWP_ERROR_NOT_FOUND; // слот пуст - заряжать нечего

    // У оружия должно быть хотя бы два типа патронов: индексы 0 .. count - 1
    if (api->item_ammo_type_count(rifle) < 2)
        return GWP_ERROR_INVALID_ARGUMENT;

    // Узнаём секцию второго типа - для лога. Первый вызов с NULL даёт длину, второй копирует строку
    const uint32_t length = api->item_ammo_section(rifle, 1, nullptr, 0);
    std::string section(length, '\0');
    api->item_ammo_section(rifle, 1, section.data(), length + 1); // +1: место под завершающий ноль

    // set_ammo_type меняет только тип БУДУЩИХ патронов, магазин остаётся прежним.
    // Поэтому сначала опустошаем магазин: патроны текущего типа просто исчезают (в инвентарь они не возвращаются)
    GwpResult r = api->item_set_ammo_elapsed(self, rifle, 0);
    if (r != GWP_OK)
        return r; // NOT_FOUND - оружие ушло из онлайна, INVALID_ARGUMENT - это не оружие

    // Теперь тип 1: следующие добавленные патроны будут этого типа
    r = api->item_set_ammo_type(self, rifle, 1);
    if (r != GWP_OK)
        return r;

    // Наполняем магазин до размера: item_set_ammo_elapsed добавит патроны текущего (уже нового) типа.
    // В режиме подствольника это был бы магазин гранат - здесь мы этого не проверяем
    const int32_t capacity = api->item_magazine_size(rifle);
    if (capacity > 0)
        r = api->item_set_ammo_elapsed(self, rifle, static_cast<uint32_t>(capacity));

    // Пишем в лог, чем зарядили (уровень DEBUG виден только с ключом -addon_debug)
    api->log(self, GWP_LOG_DEBUG, ("rifle loaded with " + section).c_str());
    return r;
}
```

## Пример: реквизит анимации (special_attach)

Менеджер состояний НПС в специальных анимациях показывает в руках реквизит: действие `a` прикрепляет предмет
секции, `d` открепляет и удаляет его. В `gw_npc` это делает `process_special_action` в
`GlobalWar/addons/gw_npc/src/state_mgr/animation.cpp`: нативно через группы `items` и `alife` (`inventory_find` +
`item_set_attachable` + `alife_create` / `alife_release`), а если в движке этих функций нет — через Lua
`state_mgr_native.special_attach` / `special_detach` из `state_mgr_native.script`. Ниже тот же алгоритм отдельно:

- созданный предмет выходит в онлайн через кадры: плагин проверяет его **каждый кадр** и показывает, как только он
  онлайн;
- второе `a` той же секции, пока первый реквизит ещё не онлайн, **не создаёт** второй предмет (Lua создал бы лишний:
  `npc:object(section)` ещё не видит первый, и лишний остался бы в инвентаре);
- `d`, пришедшее раньше, чем реквизит вышел в онлайн, удаляет ожидающий предмет — иначе он появился бы позже и
  остался в руках;
- отказ `alife_create` пишется в лог.

```cpp
#include <gwp/gwp.hpp>

#include <string>
#include <utility>
#include <vector>

// Реквизит, который уже создан в ALife, но ещё не вышел в онлайн: чей он, его id и секция.
// Секция нужна, чтобы узнать "этот реквизит уже ждёт" при повторном "a" и найти его при "d"
struct PendingProp
{
    GwpObjectId npc;
    GwpObjectId id;
    std::string section; // копия строки: указатель вызывающего может не дожить до следующего кадра
};

// Состояние реквизита: хэндлы движка и ожидающие предметы всех НПС.
// Живёт столько же, сколько плагин (например, поле класса плагина или статическая переменная)
struct PropState
{
    const GwpEngineApi* api = nullptr;
    const GwpPlugin* self = nullptr;
    std::vector<PendingProp> pending; // предметы, которые надо показать, как только они появятся онлайн
};

// Действие "a": показать предмет секции section на модели НПС (Lua: special_attach)
void SpecialAttach(PropState& state, GwpObjectId npc, const char* section)
{
    const GwpEngineApi* api = state.api;

    // npc:object(section): предмет уже лежит у НПС - просто включаем его на модели
    const GwpObjectId item = api->inventory_find(npc, section);
    if (item != GWP_INVALID_OBJECT_ID)
    {
        api->item_set_attachable(state.self, item, 1); // локально и сразу, без сетевого события
        return;
    }

    // Предмет этой секции уже создан для этого НПС и ещё не онлайн: он покажется сам, когда выйдет.
    // inventory_find его пока не видит, поэтому без этой проверки мы создали бы второй предмет,
    // и лишний остался бы в инвентаре НПС (так ведёт себя Lua)
    for (const PendingProp& prop : state.pending)
    {
        if (prop.npc == npc && prop.section == section)
            return;
    }

    // Предмета нет - создаём его в инвентаре НПС (alife():create(section, vector(), 0, 0, npc:id()) в Lua).
    // position = NULL допустим с владельцем: берутся место и вершины НПС
    GwpObjectId created = GWP_INVALID_OBJECT_ID;
    const GwpResult r = api->alife_create(state.self, section, nullptr, GWP_INVALID_LEVEL_VERTEX,
        GWP_INVALID_GAME_VERTEX, npc, &created);
    if (r != GWP_OK || created == GWP_INVALID_OBJECT_ID)
    {
        // NOT_FOUND - нет такой секции, INVALID_ARGUMENT - секция не предмет или НПС не персонаж.
        // Пишем в лог: иначе анимация молча пройдёт без реквизита, и причину не найти
        const std::string text = "special_attach: the prop '" + std::string(section) + "' was not created (alife_create: " +
            std::to_string(static_cast<int>(r)) + ")";
        api->log(state.self, GWP_LOG_WARNING, text.c_str());
        return;
    }

    // Серверный объект есть сразу, игровой появится через кадры: показать его можно только онлайн.
    // Запоминаем и включаем предмет в OnFrame (в Lua то же делает CreateTimeEvent + delayed_attach)
    state.pending.push_back({ npc, created, section });
}

// Обработчик level_on_frame: каждый кадр включает созданные предметы, которые уже вышли в онлайн
void GWP_CALL OnFrame(void* user, const GwpEvent* /*event*/)
{
    PropState& state = *static_cast<PropState*>(user);
    for (size_t i = 0; i < state.pending.size();)
    {
        const GwpObjectId id = state.pending[i].id;

        if (state.api->object_exists(id))
        {
            // Предмет онлайн - показываем его на модели. Ответ не важен: запись в любом случае больше не нужна
            state.api->item_set_attachable(state.self, id, 1);
        }
        else if (state.api->alife_object_exists(id))
        {
            // Онлайн-объекта ещё нет, но серверный объект жив - ждём следующего кадра
            ++i;
            continue;
        }
        // Предмет показан или его уже нет в ALife (удалён) - ждать нечего, иначе ждали бы вечно.
        // Убираем запись: последний элемент встаёт на её место, i не увеличиваем
        state.pending[i] = std::move(state.pending.back());
        state.pending.pop_back();
    }
}

// Действие "d": скрыть предмет секции и удалить его (Lua: special_detach)
void SpecialDetach(PropState& state, GwpObjectId npc, const char* section)
{
    const GwpEngineApi* api = state.api;
    const GwpObjectId item = api->inventory_find(npc, section);
    if (item == GWP_INVALID_OBJECT_ID)
    {
        // Онлайн-предмета нет, но реквизит от "a" может ещё ждать выхода в онлайн. Если его не удалить сейчас,
        // OnFrame покажет его позже, и он останется в руках НПС уже после анимации
        for (size_t i = 0; i < state.pending.size(); ++i)
        {
            if (state.pending[i].npc == npc && state.pending[i].section == section)
            {
                api->alife_release(state.self, state.pending[i].id); // удаляем серверный объект
                state.pending[i] = std::move(state.pending.back());
                state.pending.pop_back();
                return;
            }
        }
        return; // у НПС такого предмета нет - откреплять нечего
    }

    // Сначала скрываем с модели: это видно сразу, а удаление онлайн-предмета идёт сетевым событием
    api->item_set_attachable(state.self, item, 0);

    // Удаляем предмет из игры: онлайн-объект уничтожится к следующему кадру (GE_DESTROY), см. alife.md
    api->alife_release(state.self, item);
}

// Подписка на кадры - из инициализации плагина (gwp_plugin_init или on_init класса gwp::Plugin)
bool InitProps(PropState& state, const GwpEngineApi* api, const GwpPlugin* self)
{
    state.api = api;
    state.self = self;
    // level_on_frame приходит каждый кадр активного уровня, пока игра не на паузе
    return api->event_subscribe(self, "level_on_frame", &OnFrame, &state) != GWP_INVALID_SUBSCRIPTION_ID;
}
```

## Правила

- Перемещение и выброс — сетевые события: не рассчитывайте, что предмет уже у получателя сразу после вызова.
  Проверяйте `object_parent` на следующем кадре.
- Передавая предмет сталкеру, помните о пределе веса: лишний предмет он сразу выбросит.
- Перечисляя инвентарь, вызывайте `inventory_items` второй раз, если вернувшееся число больше `max`.
- `inventory_activate_slot` — только для актора; сталкером управляет `npc_set_item`. Пустой слот гранат даёт
  `GWP_ERROR_INVALID_STATE`, но движок уже переложил в него гранату из рюкзака: второй вызов её возьмёт.
- `inventory_transfer` забирает предмет только у владельца инвентаря или ящика; из багажника машины и у аномалии
  с артефактом — нет.
- Чтобы перезарядить магазин другим типом, опустошите его, смените тип и наполните заново: `item_set_ammo_type`
  сам магазин не трогает.
- Апгрейд нельзя снять. Сомневаетесь — сначала спросите `GWP_UPGRADE_CHECK_ONLY`.
- Параметры экземпляра (`item_params`) только читаются: движок пересобирает предмет из секции и апгрейдов при
  каждом спавне и загрузке, поэтому записи параметров отдельного предмета в API нет.
- Новый предмет (`alife_create`) появляется онлайн через кадры: функции этой группы видят его только после этого.

## Отличия от Lua

- Lua-метод на объекте не того класса пишет ошибку скрипта (`cannot access class member ...`) и возвращает что-то
  по умолчанию; функции группы отвечают кодом (`GWP_ERROR_INVALID_ARGUMENT` / `GWP_ERROR_NOT_FOUND`) или
  значением «нет» (`-1`, `0`, `GWP_INVALID_OBJECT_ID`) без записи в лог.
- `item_set_ammo_type` с индексом вне списка отказывает. Lua `set_ammo_type` принимает любой индекс, и движок потом
  читает за пределами списка патронов.
- `item_install_upgrade` с апгрейдом не из дерева предмета или для предмета без дерева отказывает. Lua
  `install_upgrade` / `add_upgrade` на релизной сборке движка в этом случае падает.
- `inventory_activate_slot` возвращает `GWP_ERROR_INVALID_STATE`, если переключения не будет; Lua `activate_slot`
  молча ничего не делает. Lua-метод есть у любого владельца инвентаря, функция плагина — только у актора.
- `item_set_ammo_elapsed` отказывает, если патронов больше размера магазина; Lua `set_ammo_elapsed` передаёт число
  движку как есть.
- `item_ammo_type` для не-оружия возвращает `-1`, Lua `get_ammo_type` — `255`.
- Номера слотов у `inventory_active_slot` / `inventory_activate_slot` те же, что у Lua `active_slot` /
  `activate_slot`. Сдвиг опции `minus_one_slot_ordering` касается только Lua `item_in_slot` (см.
  "[Оружие и предметы НПС](../inventory/)").
