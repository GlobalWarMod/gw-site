---
title: "Plugin API: сервисы плагинов"
description: "Группа services: один плагин публикует свой интерфейс, другие находят его по имени и вызывают напрямую."
sidebar:
  label: "Сервисы плагинов"
  order: 69
importedUpdated: 2026-11-18
---

Группа `services`: один плагин публикует свой интерфейс, другие находят его по имени и вызывают напрямую.

| Функция | Поток | Что делает |
|---|---|---|
| `service_register(self, name, version, iface)` | главный | опубликовать интерфейс под именем `"<id аддона>/<имя>"` |
| `service_unregister(self, name)` | главный | снять свой сервис |
| `service_get(self, name, min_version, out_version)` | главный | найти сервис: указатель на интерфейс или `NULL` |

События: `service_on_register(name, version)`, `service_on_unregister(name)` (см. "[Список событий](../events_list/)").
Проверка наличия: `GWP_API_HAS(api, service_get)`.

## Когда нужен сервис

Обычный обмен между плагинами и Lua — это [события](../events/) и [шина данных](../data/): они не связывают плагины
напрямую и переживают выгрузку любого из них. Сервис нужен, когда другому плагину надо часто и быстро вызывать функции
провайдера: прямой вызов по указателю, без перевода аргументов в `GwpValue`. Цена — связь: потребитель зависит от
провайдера и должен следить, жив ли тот.

## Интерфейс

Интерфейс — структура указателей на функции, её объявляет сам провайдер в своём заголовке и раздаёт потребителям.
Движок хранит только указатель, версию и владельца и никогда не вызывает функции интерфейса.

Чтобы интерфейс можно было расширять, не ломая потребителей:

- первым полем — `uint32_t size` (размер структуры у провайдера);
- новые функции — только в конец, старые не удалять и не менять;
- `version` в `service_register` растёт с каждым дополнением; потребитель просит минимальную нужную ему версию.

## Функции

```c
GwpResult   service_register(const GwpPlugin* self, const char* name, uint32_t version, const void* iface);
GwpResult   service_unregister(const GwpPlugin* self, const char* name);
const void* service_get(const GwpPlugin* self, const char* name, uint32_t min_version, uint32_t* out_version);
```

**`service_register`.** Имя — `"<id аддона>/<имя>"` не длиннее 127 символов, версия — от `1`.

| Код | Когда |
|---|---|
| `GWP_ERROR_INVALID_ARGUMENT` | `self == NULL`, имя без `/` или пустая часть, длиннее 127 символов, версия `0`, `iface == NULL`; строка в логе `service_register: the name must be '<id>/<name>' ...` |
| `GWP_ERROR_ACCESS_DENIED` | имя под чужим id (строка в логе `'<имя>' is not under the id of this addon`) или имя уже занято сервисом другого плагина |
| `GWP_ERROR_INVALID_STATE` | плагин уже остановлен падением (он ещё работает до выгрузки в следующем кадре) |
| `GWP_ERROR_NOT_MAIN_THREAD` | вызов не с главного потока; в логе один раз за запуск `! [services] <функция> called outside the main thread, ignored (reported once)` (так же у `service_unregister` и `service_get`, который тогда отвечает `NULL`) |

Повторная регистрация того же имени заменяет интерфейс и версию: потребители получают два события — сначала
`service_on_unregister` старого интерфейса, затем `service_on_register` нового. Указатель `iface` должен оставаться
действительным до `service_unregister` или выгрузки плагина: обычно это статическая структура или поле объекта
плагина.

Сервис, опубликованный во время `on_init` (`gwp_plugin_init`), объявляется только после успешной загрузки плагина:
до этого `service_get` его не находит, а `service_on_register` приходит сразу после загрузки. Если `on_init` закончился
отказом, такой сервис снимается без событий — о нём никто не узнал.

**`service_unregister`.** Отправляет `service_on_unregister(name)`. Коды: `GWP_ERROR_INVALID_ARGUMENT` — `self` или `name` равен `NULL`; `GWP_ERROR_NOT_FOUND` — такого сервиса нет; `GWP_ERROR_ACCESS_DENIED` — сервис другого плагина; `GWP_ERROR_NOT_MAIN_THREAD` — вызов не с главного потока.

**`service_get`.** Указатель на интерфейс или `NULL`: сервиса нет или его версия меньше `min_version`. В
`out_version` (может быть `NULL`) — опубликованная версия, `0` без сервиса. Так можно отличить «нет сервиса» от
«слишком старый провайдер».

## Время жизни

- Сервисы плагина снимаются, когда он останавливается: выгрузка, `plugin_reload`, падение. Каждый снятый сервис —
  событие `service_on_unregister(name)`, и оно приходит **до** `on_unload` провайдера и до выгрузки его библиотеки.
- Потребитель держит указатель только до `service_on_unregister` своего сервиса и **не вызывает** функции интерфейса
  из этого обработчика: состояние провайдера может быть уже недоступно. Вызов функции выгруженной библиотеки —
  падение игры.
- Подписчик пачками (`GWP_SUBSCRIBE_BATCH`) получает `service_on_unregister` только в начале следующего кадра — уже
  после выгрузки библиотеки провайдера. Подписывайтесь на это событие обычным обработчиком.
- Аппаратное падение внутри функции провайдера, вызванной потребителем, защита плагинов не ловит (код другой
  библиотеки): игра закроется. Исключение C++, вылетевшее из функции провайдера, поймает защита потребителя и
  остановит **потребителя**; при разных компиляторах провайдера и потребителя это неопределённое поведение.
  Провайдер обязан ловить свои исключения внутри функций интерфейса.
- Плагины загружаются без гарантированного порядка: в `on_init` потребителя сервиса может ещё не быть. Ищите его снова
  в `service_on_register` или в `alife_on_start`.
- Список сервисов печатает `addon_list` (строки `[services]`).

## Пример

Провайдер, аддон `gw_heat_map`: карта «опасности» уровня, которую другие плагины спрашивают по позиции.

```cpp
// gw_heat_map/include/heat_map_service.h - заголовок, который провайдер раздаёт потребителям
#include <cstdint>

#include <gwp/gwp_api.h> // GWP_CALL: соглашение о вызове, одно у провайдера и потребителя

struct HeatMapService
{
    uint32_t size; // sizeof(HeatMapService) у провайдера: новые функции дописываются в конец
    // Опасность в точке, 0..1
    float(GWP_CALL* danger_at)(const float pos[3]);
};
constexpr uint32_t kHeatMapServiceVersion = 1; // растёт с каждым дополнением структуры
```

```cpp
// Провайдер: публикует интерфейс в on_init. Структура статическая - живёт до выгрузки библиотеки
static float GWP_CALL DangerAt(const float pos[3])
{
    // Функция интерфейса не должна выпускать исключения: падение здесь закроет игру
    return pos[1] > 10.f ? 0.f : 0.5f;
}

static const HeatMapService kService{ sizeof(HeatMapService), &DangerAt };

GwpResult HeatMapPlugin::on_init()
{
    // Имя - только со своим id аддона
    return api()->service_register(self(), "gw_heat_map/danger", kHeatMapServiceVersion, &kService);
}
```

```cpp
// Потребитель: ищет сервис при старте игры и при появлении, бросает указатель при снятии
class Consumer : public gwp::Plugin
{
    const HeatMapService* m_heat = nullptr;

    void find_heat_map()
    {
        uint32_t version = 0;
        m_heat = static_cast<const HeatMapService*>(
            api()->service_get(self(), "gw_heat_map/danger", kHeatMapServiceVersion, &version));
        // version != 0 и m_heat == nullptr: провайдер есть, но старее нужной версии
    }

    GwpResult on_init() override
    {
        find_heat_map(); // провайдер может загрузиться позже - тогда придёт service_on_register
        subscribe("service_on_register", [this](const gwp::EventView&) { find_heat_map(); });
        subscribe("service_on_unregister", [this](const gwp::EventView& event) {
            // Указатель недействителен с этого момента: библиотека провайдера будет выгружена
            if (event.string(0) == "gw_heat_map/danger")
                m_heat = nullptr;
        });
        return GWP_OK;
    }

    float danger(const float pos[3]) const { return m_heat ? m_heat->danger_at(pos) : 0.f; }
};
```

## Отличия от Lua

Lua сервисы не видит: интерфейс — это указатели на функции C. Чтобы дать Lua доступ к тем же функциям, провайдер
регистрирует ещё и [экспорт](../script/) (`script_export`, `plugins.call`).
