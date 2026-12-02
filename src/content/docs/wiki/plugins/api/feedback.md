---
title: "Plugin API: сообщения игроку и метки PDA"
description: "Группа feedback: что плагин сообщает игроку — новости в PDA, сообщение посреди HUD, метки на карте PDA — и перевод строк. Текст игроку всегда передаётся id строки перевода…"
sidebar:
  label: "Сообщения игроку и метки PDA"
  order: 66
importedUpdated: 2026-11-18
---

Группа `feedback`: что плагин сообщает игроку — новости в PDA, сообщение посреди HUD, метки на карте PDA — и перевод
строк. Текст игроку всегда передаётся **id строки перевода** (`configs/text/<язык>/*.xml`), а не готовым текстом:
переводит движок.

| Функция | Поток | Что делает | Lua-аналог |
|---|---|---|---|
| `news_send(self, caption_id, text_id, icon, delay_ms, show_ms)` | главный | новость в PDA актору | `db.actor:give_game_news(...)`, `news_manager.send_tip` |
| `hud_message(self, static_id, text_id, show_ms)` | главный | текст посреди HUD на время | `SetHudMsg(msg, n)` (`_g.script`) |
| `hud_message_hide(self, static_id)` | главный | убрать такое сообщение сразу | `hud:RemoveCustomStatic(id)` |
| `hud_text_set(self, static_id, text_id)` | главный | постоянная надпись на HUD, без таймаута и повторов (П13 плана `addon_api_ideas`) | `hud:AddCustomStatic(id, true)` без `m_endTime` |
| `hud_text_clear(self, static_id)` | главный | убрать свою постоянную надпись | `hud:RemoveCustomStatic(id)` |
| `translate(id, out, cap)` | главный | строка по id на текущем языке | `game.translate_string(id)` |
| `map_spot_add(self, object, spot_type, hint_id)` | главный | метка на карте PDA на объекте | `level.map_add_object_spot(id, type, hint)` |
| `map_spot_remove(self, object, spot_type)` | главный | снять метку | `level.map_remove_object_spot(id, type)` |
| `map_spot_has(object, spot_type)` | главный | есть ли метка | `level.map_has_object_spot(id, type)` |
| `map_spot_set_hint(self, object, spot_type, hint_id)` | главный | сменить подсказку метки | `level.map_change_spot_hint(id, type, hint)` |

Проверка наличия: `GWP_API_HAS(api, map_spot_set_hint)`. Звук, партиклы и эффекторы камеры — на странице
"[Звук, партиклы и эффекторы](../effects/)".

## Текст — только id перевода

Плагин не пишет игроку готовый текст: правило проекта то же, что для Lua-скриптов и UI. Строка заводится в файлах
локализации (`configs/text/rus/*.xml` и `configs/text/eng/*.xml`), в вызов передаётся её id.

- Новости и метки хранят **id**, а переводят при показе (`SetTextST`, `CMapLocation::GetHint`). Поэтому смена языка
  переводит и старые новости, а сохранённая метка в сейве остаётся id.
- Текст без перевода показывается как есть (так же ведёт себя Lua): опечатка в id видна на экране сразу.
- Если нужен переведённый текст в самом плагине (собрать строку из частей, записать в лог), его даёт `translate`.

## Новости в PDA

```c
GwpResult news_send(const GwpPlugin* self, const char* caption_id, const char* text_id, const char* icon,
    uint32_t delay_ms, uint32_t show_ms);
```

| Аргумент | Что это |
|---|---|
| `caption_id` | id заголовка; `NULL` — без заголовка |
| `text_id` | id текста, обязателен |
| `icon` | текстура UI: `"ui_iconsTotal_grouping"`, иконка персонажа, иконки `news_manager.tips_icons`; `NULL` или `""` — `"ui_iconsTotal_grouping"` |
| `delay_ms` | задержка до появления, мс реального времени (`0` — сразу, не больше суток — `86400000`) |
| `show_ms` | сколько новость висит на HUD, мс (`0` — 5000, как по умолчанию в движке) |

Новость попадает и в журнал PDA (как у `give_game_news`). Опцию мода «SMS» (`mm_options` → `enable_enable_sms`)
движок не проверяет — это делает Lua `utils.news_params`; плагину, который шлёт частые сообщения, стоит прочитать её сам
(`console_*` / `ini_*`) или дать свою переменную. Звук «пришло сообщение» (`pda_tips`) движок тоже не играет — при
желании `sound_play_2d`.

| Код | Когда |
|---|---|
| `GWP_OK` | новость отправлена (или поставлена в очередь с задержкой) |
| `GWP_ERROR_INVALID_ARGUMENT` | нет `self` или `text_id`; `delay_ms` больше суток (движок складывает задержку с 32-битным временем, огромная задержка переполнила бы его и новость пришла бы сразу) |
| `GWP_ERROR_INVALID_STATE` | нет актора: игра не загружена |
| `GWP_ERROR_NOT_MAIN_THREAD` | вызов не с главного потока |

## Сообщение посреди HUD

```c
GwpResult hud_message(const GwpPlugin* self, const char* static_id, const char* text_id, uint32_t show_ms);
GwpResult hud_message_hide(const GwpPlugin* self, const char* static_id);
```

Сообщение — это «custom static» из `configs/ui/ui_custom_msgs.xml`: узел файла задаёт место, шрифт и цвет.
`static_id = NULL` (или `""`) — узел `not_enough_money_mine`, тот же, что у Lua `SetHudMsg`. Свой вид сообщения —
свой узел в `ui_custom_msgs.xml` (аддон подменяет файл целиком, поэтому чаще хватает стандартного узла).

- `show_ms > 0`: через это время движок убирает сообщение сам (`CUIGameCustom::OnFrame`). Статус, который должен
  висеть всё время, — `hud_text_set` (ниже): повторять `hud_message` по таймеру не нужно.
- Повторное сообщение в тот же узел заменяет текст и заново отсчитывает время.
- `GWP_ERROR_NOT_FOUND`: в `ui_custom_msgs.xml` нет такого узла (Lua `AddCustomStatic` здесь останавливает игру);
  для `hud_message_hide` — сообщение не показано. `GWP_ERROR_INVALID_STATE`: нет HUD (нет уровня).
- Узел общий с Lua: `SetHudMsg` и плагин в одном узле перебивают друг друга, последний вызов побеждает.
- `static_id` — имя узла, а не путь: длиннее 127 символов или с `:` — `GWP_ERROR_INVALID_ARGUMENT` (разбор пути в XML
  движка рассчитан на короткие строки и на длинной останавливает игру).
- Нет `self` или `text_id`, `show_ms == 0` — `GWP_ERROR_INVALID_ARGUMENT`.

### Постоянная надпись: hud_text_set

```c
GwpResult hud_text_set(const GwpPlugin* self, const char* static_id, const char* text_id);
GwpResult hud_text_clear(const GwpPlugin* self, const char* static_id);
```

Добавлены аддитивно (план `addon_api_ideas`, П13): проверка — `GWP_API_HAS(api, hud_text_clear)`.

Тот же «custom static» из `ui_custom_msgs.xml`, но без таймаута: надпись висит, пока плагин её не уберёт. Движок
помнит надпись сам — повторять вызов по таймеру не нужно, а смена значения — это новый `hud_text_set` в тот же узел
(текст меняется сразу, без мигания).

- `static_id` обязателен — свой узел в `ui_custom_msgs.xml` (аддон подменяет файл или дописывает узел патчем
  XMLOverride). Общий узел `SetHudMsg` здесь запрещён: постоянный текст закрыл бы все Lua-сообщения.
- `text_id` — id строки (переводится при показе; id без перевода виден как есть).
- Смена уровня: движок сам показывает надпись на HUD нового уровня. Новая игра и загрузка сейва надписи снимают
  (ставьте снова в `level_on_start`), как и остановка плагина (выгрузка, падение, `plugin_reload`).
- Узел держит одна надпись: последний вызов (в том числе другого плагина) забирает узел. `hud_message` или
  `SetHudMsg` в тот же узел перебивают её на экране до следующего уровня.
- Не больше 64 постоянных надписей у всех плагинов вместе.

| Код | Когда |
|---|---|
| `GWP_OK` | надпись показана (или обновлена) / убрана |
| `GWP_ERROR_INVALID_ARGUMENT` | нет `self`; `static_id` `NULL`, пустой, длиннее 127 символов или с `:`; `text_id` `NULL` или пустой |
| `GWP_ERROR_NOT_FOUND` | `hud_text_set`: нет такого узла; `hud_text_clear`: у плагина нет надписи в этом узле |
| `GWP_ERROR_INVALID_STATE` | нет HUD (нет уровня) или уже 64 надписи |

```cpp
// Пример: счётчик патронов в своём узле "my_hud_ammo" (ui_custom_msgs.xml аддона).
// Строка "st_my_hud_ammo_low" заведена в text\rus и text\eng.
void Plugin::on_ammo_changed(int ammo)
{
    if (!GWP_API_HAS(api(), hud_text_set))
        return; // движок старее правки: остаётся hud_message по таймеру
    if (ammo < 5)
        api()->hud_text_set(self(), "my_hud_ammo", "st_my_hud_ammo_low"); // обновить только при смене состояния
    else
        api()->hud_text_clear(self(), "my_hud_ammo"); // GWP_ERROR_NOT_FOUND, если надписи нет, - не ошибка
}
```

## Перевод строки

```c
uint32_t translate(const char* id, char* out, uint32_t cap);
```

Строки по соглашению API: результат — полная длина перевода в байтах без нуля, `out` может быть `NULL` (узнать длину),
текст обрезается по `cap - 1` байт **по границе символа UTF-8** и всегда завершается нулём. Id без перевода
возвращает сам id. `0` — для `NULL` или пустого id.

## Метки на карте PDA

```c
GwpResult map_spot_add(const GwpPlugin* self, GwpObjectId object, const char* spot_type, const char* hint_id);
GwpResult map_spot_remove(const GwpPlugin* self, GwpObjectId object, const char* spot_type);
int       map_spot_has(GwpObjectId object, const char* spot_type);
GwpResult map_spot_set_hint(const GwpPlugin* self, GwpObjectId object, const char* spot_type, const char* hint_id);
```

- `object` — id серверного объекта, онлайн или офлайн: метка следует за ним (тайник, отряд, НПС).
- `spot_type` — узел `configs/ui/map_spots.xml` (`"red_location"`, `"treasure"`, ...). Тип задаёт иконку, подсказку
  по умолчанию, сохранение в сейв (атрибут `store`: движок проверяет только его наличие, `store="0"` тоже сохраняет)
  и время жизни (`ttl`). Метка плагина сохраняется **только по типу**: у Lua есть ещё `level.map_add_object_spot_ser`,
  который сохраняет метку любого типа, у плагина такого варианта нет.
- `hint_id` — id строки подсказки под курсором; `NULL` или `""` — подсказка типа метки. Специальное значение
  `"disable_hint"` выключает подсказку (как в Lua).
- `map_spot_add` на объект, у которого уже есть метка этого типа, меняет только подсказку. Lua в этом случае добавляет
  вторую одинаковую метку.
- Метки — **игровое состояние**, а не ресурс плагина: при выгрузке или падении плагина они остаются, метки типа со
  `store` сохраняются в сейв. Снимать их — дело плагина (`map_spot_remove`).

**Подсказка, которую строит Lua: `level.map_set_spot_hint_provider`.** Это экспорт движка для Lua-скриптов, не Plugin
API, но он меняет то, как работает `map_spot_set_hint` на чужой метке:

```lua
-- Подсказка метки строится при показе, а не при каждом изменении данных:
-- function(object_id) -> строка (id строки перевода или готовый текст; движок прогоняет её через перевод)
level.map_set_spot_hint_provider(smart.id, "red_location", "my_module.smart_hint") -- false - у объекта нет такой метки
level.map_set_spot_hint_provider(smart.id, "red_location", "")                    -- пустое имя снимает провайдер
```

- Функция вызывается, когда подсказку показывают (наведение на метку в PDA, окно свойств метки), не чаще раза в 400 мс
  реального времени на метку; между вызовами показывается последний построенный текст.
- Ответ — текст как есть: `"disable_hint"` из провайдера — обычная строка, подсказку он не выключает. Ошибка Lua или
  ответ не строкой оставляют прежний текст и пишут `! map spot hint provider '<функция>' (object <id>): <причина>`
  (не больше 20 строк за запуск).
- Провайдер не сохраняется: в сейв уходит последний построенный текст, после загрузки владелец метки ставит провайдер
  заново вместе с меткой. Lua-аддон может взять `addons.map_spot_hint_provider(id, тип, функция)`: база запоминает
  провайдер в сейве и ставит снова после загрузки (`gw_map_spots.script`).
- Если у метки есть провайдер, `map_spot_add` / `map_spot_set_hint` плагина (и `level.map_change_spot_hint`) меняют
  текст только до следующего показа — его перепишет провайдер. Исключение — `"disable_hint"`: он выключает подсказку
  метки совсем, провайдер больше не вызывается, и флаг уходит в сейв.
- Провайдер может снять свою же метку (`level.map_remove_object_spot`): удаление откладывается до следующего обновления
  карты.

Так строят подсказки меток смартов и отрядов скрипты `sim_smart.script` и `sim_squad.script` (на движке без экспорта —
прежний путь: текст собирается при каждом изменении, проверка — `level.map_set_spot_hint_provider ~= nil`).

| Код | Когда |
|---|---|
| `GWP_ERROR_NOT_FOUND` | `map_spot_add`: нет такого объекта или такого типа в `map_spots.xml` (Lua здесь останавливает игру); `map_spot_remove` / `map_spot_set_hint`: у объекта нет метки этого типа |
| `GWP_ERROR_INVALID_STATE` | нет уровня |
| `GWP_ERROR_INVALID_ARGUMENT` | нет `self` или `spot_type`; `spot_type` длиннее 127 символов или с `:` (имя узла, а не путь) |

## Пример: метка тайника и новость о ней

```cpp
#include <gwp/gwp.hpp>

#include <string>

// Строки заведены в configs/text/rus/st_my_addon.xml и configs/text/eng/st_my_addon.xml:
//   my_addon_stash_caption - "Тайник" / "Stash"
//   my_addon_stash_found   - "Координаты тайника отмечены в PDA" / "The stash is marked in the PDA"
//   my_addon_stash_hint    - "Тайник сталкера" / "Stalker stash"
// В коде плагина только id: перевод делает движок, игрок видит текст на своём языке.

void MarkStash(const GwpEngineApi* api, const GwpPlugin* self, GwpObjectId stash_id)
{
    // Функции группы появились в 0.1: старый движок их не даст - проверяем, чтобы не вызвать NULL
    if (!GWP_API_HAS(api, map_spot_set_hint))
        return;

    // 1. Метка: тип "treasure" из map_spots.xml, своя подсказка. Повторный вызов не создаст вторую метку,
    //    а только сменит подсказку, поэтому функцию можно звать и при каждой загрузке
    const GwpResult spot = api->map_spot_add(self, stash_id, "treasure", "my_addon_stash_hint");
    if (spot == GWP_ERROR_NOT_FOUND)
    {
        // Нет объекта (тайник уже удалён) или типа метки (другой мод заменил map_spots.xml) - сообщать нечего
        api->log(self, GWP_LOG_WARNING, "stash spot is not added: no such object or spot type");
        return;
    }
    if (spot != GWP_OK)
        return; // нет уровня и т.п.: попробуем при следующем событии

    // 2. Новость: заголовок и текст - id, иконка стандартная (NULL), появится через секунду, висит 7 секунд
    api->news_send(self, "my_addon_stash_caption", "my_addon_stash_found", NULL, 1000, 7000);

    // 3. Короткая подсказка посреди экрана на 3 секунды - узел SetHudMsg (static_id = NULL)
    api->hud_message(self, NULL, "my_addon_stash_found", 3000);
}

// Переведённый текст в самом плагине (например, для своей строки лога): сначала длина, потом копия
std::string Translated(const GwpEngineApi* api, const char* id)
{
    const uint32_t length = api->translate(id, NULL, 0); // длина в байтах UTF-8 без нуля
    std::string text(length, '\0');
    api->translate(id, text.data(), length + 1);         // cap с местом под завершающий ноль
    return text;
}
```

## Отличия от Lua

- Ошибки конфигов, на которых Lua останавливает игру (`R_ASSERT` в `LoadSpot`, `InitStatic`), здесь — код
  `GWP_ERROR_NOT_FOUND`.
- `map_spot_add` не плодит одинаковые метки на одном объекте.
- `hud_message` убирает сообщение сам по времени движка; Lua `SetHudMsg` убирает его своим колбэком в
  `bind_stalker_ext`.
