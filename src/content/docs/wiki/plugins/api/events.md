---
title: "Plugin API: события"
description: "Шина событий позволяет плагину узнавать о том, что происходит в игре: старт игры, загрузка уровня, сохранение, смерть НПС, подбор предмета и т.д. Плагин также может объявлять и…"
sidebar:
  label: "События"
  order: 44
importedUpdated: 2026-11-20
---

Группа доступна с версии **0.1**.

Шина событий позволяет плагину узнавать о том, что происходит в игре: старт игры, загрузка уровня, сохранение, смерть НПС, подбор предмета и т.д. Плагин также может объявлять и отправлять собственные события, на которые подпишутся Lua-скрипты и другие плагины.

Список событий с аргументами — на странице "[Список событий](../events_list/)".

## Как устроена шина

В движке **одна** шина событий, общая для Lua-скриптов и плагинов. Событие отправляется один раз, и его получают все подписчики: и Lua-функции, и обработчики плагинов.

Откуда приходят события:

| Источник | Как отправляет | Примеры |
|---|---|---|
| Lua-скрипты | `SendScriptCallback(name, ...)` → `axr_main.make_callback` → `event_bus.emit`, либо `event_bus.emit` напрямую | `save_state`, `load_state`, `squad_on_update` |
| Движок | встроенные события жизненного цикла и события объектов этапа B (все шесть групп, раньше их отправляли Lua-биндеры), отправляются из C++ (см. "[Источник события](#источник-события-lua-или-движок)") | `alife_on_start`, `level_on_frame`, `alife_on_before_save`, `npc_on_death_callback`, `actor_on_reinit` |
| Плагины | `api->event_emit` | свои события плагина |

Lua-функции `RegisterScriptCallback` / `UnregisterScriptCallback` / `SendScriptCallback` и `axr_main.callback_set` / `callback_unset` / `make_callback` — тонкие обёртки над шиной. Поэтому:

- плагин получает скриптовые события точно так же, как Lua-подписчики, без изменений в скриптах;
- Lua-скрипт может подписаться на встроенное событие движка или на событие плагина обычным `RegisterScriptCallback`.

Рассылка **синхронная**: `emit` возвращается, когда все подписчики отработали.

## Имена и id событий

Событие определяется **именем** (`"actor_on_reinit"`, `"level_on_frame"`). Имя — непустая строка длиной до 256 байт.

Движок один раз переводит имя в числовой `GwpEventId`. Функция `event_id` возвращает id имени и регистрирует имя, если его ещё не было:

```c
GwpEventId event_id(const char* name); // 0 (GWP_INVALID_EVENT_ID) - только для NULL, пустого или слишком длинного
                                       // имени и для вызова не с главного потока
```

- id не меняется, пока запущена игра. Получите его один раз (например, в `gwp_plugin_init`) и дальше отправляйте событие по id.
- Между запусками игры id может быть другим: не сохраняйте id в файлы и в сейв, храните имя.
- Подписка идёт по имени (`event_subscribe`), отправка — по id (`event_emit`).

## Подписка и отписка

```c
GwpSubscriptionId event_subscribe(const GwpPlugin* self, const char* name, GwpEventHandler handler, void* user);
void              event_unsubscribe(const GwpPlugin* self, GwpSubscriptionId subscription);
```

`event_subscribe` подписывает `handler` на событие `name` и возвращает id подписки. Указатель `user` движок передаёт обратно в обработчик при каждом вызове.

| Возврат | Когда |
|---|---|
| id подписки (не 0) | подписка создана |
| `GWP_INVALID_SUBSCRIPTION_ID` (0) | вызов не с главного потока, `self` или `handler` равны `NULL`, пустое или слишком длинное имя (кроме `self == NULL`, причина пишется в лог) |

Особенности:

- Подписаться можно **на ещё не объявленное событие** и **до запуска Lua**, прямо в `gwp_plugin_init`: шина запоминает имя. Так подписываются на скриптовые события, которые объявит `axr_main.script` позже.
- Один и тот же обработчик можно подписать несколько раз: каждый вызов — отдельная подписка, обработчик будет вызываться столько раз, сколько подписок. (У Lua-подписчиков иначе: повторная подписка той же функции на то же событие с тем же `object` остаётся одной подпиской — меняет её параметры и возвращает тот же id, см. "[Lua API](#lua-api-таблица-event_bus)".)
- Подписка через `event_subscribe` вызывает обработчик на каждую рассылку. Троттлинг (не чаще раза в интервал) и доставка пачками раз в кадр — через `event_subscribe_ex`, см. "[Подписка с опциями](#подписка-с-опциями-троттлинг-и-пачки-event_subscribe_ex)".

`event_unsubscribe` снимает подписку по её id. Неизвестный id и чужая подписка (другого плагина) молча игнорируются. Отписаться можно в любой момент, в том числе из обработчика этого же события.

### Через gwp::Plugin

C++-плагин на базе класса `gwp::Plugin` подписывается методом `subscribe(name, fn)`: обработчик — лямбда (или метод класса), которая получает `gwp::EventView`; функция с `GWP_CALL`, указатель `user` и структура состояния не нужны — состояние лежит в полях класса, лямбда захватывает `this`. Класс хранит обработчик до выгрузки, снимать подписку не нужно. Возвращает `false`, если движок отказал (пустое или слишком длинное имя). Подробно — "[Класс gwp::Plugin: события](../plugin/#события-subscribe-и-subscribe_batch)". Рабочий пример — образец `GlobalWar/addons/examples/gw_sample_events`.

```cpp
#include <gwp/gwp.hpp>

class MyPlugin : public gwp::Plugin
{
    uint32_t deaths = 0; // состояние - поле класса; объект живёт от gwp_plugin_init до on_unload

    GwpResult on_init() override
    {
        // Подписываемся по имени, обработчик - лямбда с this. Событие движка level_on_start уже объявлено,
        // но подписаться можно и на ещё неизвестное имя (скриптовое событие, которое объявит axr_main позже).
        if (!subscribe("level_on_start", [this](const gwp::EventView& e) {
                // level_on_start(level_name): первый аргумент - строка с именем уровня.
                // string_view указывает в память движка и живёт только до выхода из обработчика.
                log().info("level started: {}", e.string(0));
            }))
        {
            log().error("cannot subscribe to level_on_start");
            return GWP_ERROR; // движок сам снимет уже сделанные подписки и выгрузит DLL
        }

        // npc_on_death_callback(victim, killer): смерть онлайн-НПС, событие отправляет движок (этап B).
        // object(1) вернёт GWP_INVALID_OBJECT_ID, если убийцы нет (NIL).
        subscribe("npc_on_death_callback", [this](const gwp::EventView& e) {
            ++deaths;
            log().info("npc {} killed by {} (total {})", object_name(e.object(0)), object_name(e.object(1)), deaths);
        });
        return GWP_OK;
    }
};

GWP_DEFINE_PLUGIN(MyPlugin)
```

Исключения из обработчика класс ловит и пишет в лог, подписки при этом остаются (см. "[Исключения в обработчиках](../plugin/#исключения-в-обработчиках)").

### Без обёртки

Пример: подписка в точке входа на сыром C-интерфейсе.

```cpp
#include <gwp/gwp.hpp>

namespace
{
struct PluginState
{
    const GwpEngineApi* api = nullptr; // таблица функций движка
    const GwpPlugin* self = nullptr;   // наш дескриптор
    gwp::Logger log;                   // форматированный лог
    GwpSubscriptionId frame_sub = GWP_INVALID_SUBSCRIPTION_ID; // id подписки на кадр: пригодится для отписки
};

PluginState g_state; // всё состояние плагина; указатель на него уйдёт в обработчики через user

// Обработчик события. Сигнатура одна для всех событий: user - то, что мы передали в event_subscribe,
// event - данные события (имя, аргументы, результат). Вызывается на главном потоке.
void GWP_CALL on_level_start(void* user, const GwpEvent* event)
{
    auto* state = static_cast<PluginState*>(user); // возвращаем себе своё состояние
    const gwp::EventView view(event);             // типизированный доступ к аргументам
    // level_on_start(level_name): первый аргумент - строка с именем уровня.
    // string_view указывает в память движка и живёт только до выхода из обработчика.
    state->log.info("level started: {}", view.string(0));
}
} // namespace

GWP_PLUGIN_INIT
{
    // ... проверка версии и заполнение out, как в шаблоне плагина (entry_point.md) ...

    g_state.api = api;
    g_state.self = self;
    g_state.log.reset(api, self);

    // Подписываемся по имени. Последний аргумент - user: движок вернёт его в обработчик.
    // Событие движка level_on_start уже объявлено, но подписаться можно и на ещё неизвестное имя.
    if (api->event_subscribe(self, "level_on_start", &on_level_start, &g_state) == GWP_INVALID_SUBSCRIPTION_ID)
    {
        g_state.log.error("cannot subscribe to level_on_start");
        return GWP_ERROR; // движок сам снимет уже сделанные подписки и выгрузит DLL
    }
    return GWP_OK;
}
```

## Подписка с опциями: троттлинг и пачки (event_subscribe_ex)

```c
GwpSubscriptionId event_subscribe_ex(const GwpPlugin* self, const char* name, const GwpSubscribeOptions* options,
                                     GwpEventHandler handler, void* user);
```

`event_subscribe_ex` — та же подписка, что `event_subscribe`, но с опциями. Опции дают два режима:

- **троттлинг** — обработчик вызывается не чаще раза в `throttle_ms` миллисекунд, как `throttle_ms` у Lua-подписчиков;
- **пачки** (`GWP_SUBSCRIBE_BATCH`) — движок не вызывает плагин на каждую рассылку, а копит события и отдаёт их **одним вызовом** в начале следующего кадра.

Зачем это нужно. Самые частые скриптовые события приходят по одному разу на каждый объект: `npc_on_update` — на каждого живого НПС (около 0.8 / 1.5 / 3.5 с в зависимости от расстояния до актора), `monster_on_update` — на каждого монстра каждые 100–250 мс, `squad_on_update` — на каждый отряд (см. "[Список событий](../events_list/)"). Обычная подписка на такое событие — это десятки и сотни вызовов плагина за секунду. В режиме пачек плагин получает все эти обновления одним вызовом за кадр и может обработать их разом.

Функция добавлена в конец таблицы `GwpEngineApi`, после функций таймеров. Если плагин должен работать и на движке без неё, проверяйте наличие через `GWP_API_HAS(api, event_subscribe_ex)` и при её отсутствии подписывайтесь обычным `event_subscribe` (см. "[Версии и совместимость](../versioning/)").

### Опции GwpSubscribeOptions

```c
typedef struct GwpSubscribeOptions
{
    uint32_t size;        /* sizeof(GwpSubscribeOptions) плагина */
    uint32_t flags;       /* GWP_SUBSCRIBE_* */
    uint32_t throttle_ms; /* не чаще раза в интервал, мс; 0 - на каждую рассылку */
    uint32_t max_batch;   /* только для пачек: сколько записей копить между доставками; 0 = 4096 */
    GwpEventBatchHandler batch_handler; /* только для пачек, обязателен */
    GwpObjectId object;   /* только с GWP_SUBSCRIBE_OBJECT: объект, он должен быть онлайн */
    uint16_t reserved;    /* 0 */
    uint32_t reserved2;   /* 0; занимает хвост, который выравнивание оставило бы на 64-битной платформе */
    int32_t priority;     /* порядок среди подписчиков своего вида: больше - раньше; 0 - по умолчанию */
    uint32_t reserved3;   /* 0; занимает хвост на 64-битной платформе */
} GwpSubscribeOptions;

typedef void (GWP_CALL* GwpEventBatchHandler)(void* user, uint32_t count, const GwpEvent* events, uint32_t stride);

#define GWP_SUBSCRIBE_BATCH 0x1u
#define GWP_SUBSCRIBE_OBJECT 0x2u
```

| Поле | Что значит |
|---|---|
| `size` | `sizeof(GwpSubscribeOptions)` в плагине. Обязательно |
| `flags` | `GWP_SUBSCRIBE_BATCH` — режим пачек; `GWP_SUBSCRIBE_OBJECT` — только события одного объекта (см. "[Подписка на события одного объекта](#подписка-на-события-одного-объекта-gwp_subscribe_object)"); флаги можно сочетать. `0` — обычные вызовы по одному событию |
| `throttle_ms` | без пачек: вызывать обработчик не чаще раза в указанное число миллисекунд. С пачками: минимальный интервал между доставками. `0` — без ограничения |
| `max_batch` | только с `GWP_SUBSCRIBE_BATCH`: сколько записей подписка копит между доставками; `0` — 4096 |
| `batch_handler` | только с `GWP_SUBSCRIBE_BATCH`: обработчик пачки, обязателен |
| `object` | только с `GWP_SUBSCRIBE_OBJECT`: id объекта; объект должен быть онлайн в момент подписки |
| `reserved` | `0`; другое значение — отказ |
| `reserved2` | `0`; другое значение — отказ (если `size` покрывает поле). Без него на 64-битной платформе в конце первой версии структуры остался бы хвост выравнивания, и `sizeof` не совпадал бы с концом последнего поля |
| `priority` | порядок вызова среди подписчиков своего вида: больше — раньше, `0` — по умолчанию (так стоят все подписки, сделанные без поля). Отрицательные значения разрешены. См. "[Приоритет подписчиков](#приоритет-подписчиков-priority)". Дописано в конец структуры позже: движок без поля его не читает |
| `reserved3` | `0`; другое значение — отказ (если `size` покрывает поле). Закрывает хвост выравнивания после `priority` |

**Правило `size`.** Обнулите структуру целиком (`GwpSubscribeOptions options{};` в C++, `= {0}` или `memset` в C) и запишите `size = sizeof(options)`. Движок копирует из структуры плагина только первые `size` байт, остальные поля считает нулевыми. Так в структуру можно дописывать поля в следующих версиях: плагин со старым заголовком передаст меньший `size`, и новые поля у него будут нулями; поля, которых движок не знает, он просто не читает.

- `options == NULL` — обычная подписка, как `event_subscribe` (нужен `handler`).
- `size` меньше конца поля `object` (поля первой версии структуры обязательны) — отказ.
- Неизвестный бит в `flags` (флаг из более новой версии API, которого этот движок не знает) — отказ, а не молчаливое игнорирование: иначе плагин думал бы, что флаг работает. Известны только `GWP_SUBSCRIBE_BATCH` и `GWP_SUBSCRIBE_OBJECT`.
- `reserved != 0` — отказ: поле зарезервировано под будущие версии.
- `reserved2 != 0`, если `size` покрывает это поле целиком (`size >= offsetof(GwpSubscribeOptions, reserved2) + 4`), — отказ по той же причине. У структуры меньшего размера (из более раннего заголовка) поле не проверяется: движок считает его нулём.
- `reserved3 != 0`, если `size` покрывает это поле целиком, — отказ по той же причине. Структура из заголовка без `priority` и `reserved3` (меньший `size`) принимается: `priority` у неё `0`.

Каждый отказ пишется в лог строкой `! [plugin:<id>] event_subscribe_ex '<имя>': <причина>, the subscription is not made`.

| Возврат | Когда |
|---|---|
| id подписки (не 0) | подписка создана |
| `GWP_INVALID_SUBSCRIPTION_ID` (0) | вызов не с главного потока; `self` равен `NULL`; `options->size` меньше конца поля `object`; неизвестный бит в `flags`; `reserved != 0`; `reserved2 != 0` или `reserved3 != 0` (если `size` их покрывает); без `GWP_SUBSCRIBE_BATCH` — `handler` равен `NULL`; с `GWP_SUBSCRIBE_BATCH` — `batch_handler` равен `NULL`; с `GWP_SUBSCRIBE_OBJECT` — объект `object` не онлайн (в логе `! [plugin:<id>] event_subscribe_ex '<имя>': object <N> is not online`); пустое или слишком длинное имя |

Всё остальное — как у `event_subscribe`: подписаться можно на ещё не объявленное событие и прямо в `gwp_plugin_init`, снимается подписка тем же `event_unsubscribe`, после `on_unload` движок снимает её сам.

### Троттлинг

С `throttle_ms > 0` и без `GWP_SUBSCRIBE_BATCH` обработчик вызывается не чаще раза в `throttle_ms` миллисекунд. Работает так же, как `throttle_ms` у Lua-подписчиков:

- время — `time_global` (в движке `Device.dwTimeGlobal`), в миллисекундах;
- первая рассылка после подписки проходит всегда, дальше рассылка пропускается, если с прошлого вызова прошло меньше `throttle_ms`;
- пропущенные рассылки **теряются**: движок их не запоминает и потом не доставляет;
- интервал считается **на подписку**, а не на объект.

Последний пункт важен для событий «по объекту». Подписка на `npc_on_update` с `throttle_ms = 1000` получит одно обновление одного НПС в секунду, а обновления остальных НПС за эту секунду пропустит. Троттлинг подходит для событий «раз в кадр» (`actor_on_update_slow`, `level_on_frame`), когда нужна логика реже кадра. Чтобы видеть все объекты, используйте пачки.

### Приоритет подписчиков (priority)

Поле `priority` задаёт порядок вызова подписок на одно событие:

- больше `priority` — раньше; равные — в порядке подписки. `0` — значение по умолчанию: так стоят подписки `event_subscribe` и `event_subscribe_ex` без поля. Отрицательные значения разрешены;
- приоритет действует **внутри своего вида** подписчиков: при любой отправке сначала вызываются Lua-подписчики (их порядок задаёт опция `{priority = N}` в `event_bus.subscribe`, см. "[Lua API](#lua-api-таблица-event_bus)"), затем плагины. Этот порядок сохраняется: плагин с любым приоритетом не встанет перед Lua-подписчиком;
- подписки в режиме пачек (`GWP_SUBSCRIBE_BATCH`): приоритет задаёт порядок их доставок одного события в кадре;
- подписка, сделанная во время рассылки этого события, как и раньше, начинает действовать со следующей рассылки; на своё место по приоритету она встаёт после конца текущей рассылки.

Зачем это нужно. У событий с результатом (`npc_on_before_hit`, `actor_on_before_hit_ex` и др., см. "[Результат события](#результат-события)") побеждает последний записавший. Плагин, которому нужно итоговое значение после всех остальных, подписывается с низким приоритетом, а плагин, чья правка должна идти первой и которую другие могут поправить, — с высоким.

**Старый движок.** Поле дописано в конец структуры вместе с шагом API, в который входит `task_async` (движок получает весь шаг целиком или ничего). Движок без этого шага читает только первые поля структуры (свой `size`), подписку принимает, а `priority` молча считает нулём. Если порядок важен, проверьте `GWP_API_HAS(api, task_async)` (см. "[Версии и совместимость](../versioning/)").

```cpp
#include <gwp/gwp.hpp>

namespace
{
struct HitStats
{
    double total_force = 0; // сумма итоговых сил хитов по НПС
    uint32_t cancelled = 0; // сколько хитов отменили другие подписчики
};
HitStats g_stats;

// npc_on_before_hit: результат - итоговая сила хита после всех подписчиков, вызванных раньше нас.
void GWP_CALL on_final_hit(void* user, const GwpEvent* event)
{
    auto* stats = static_cast<HitStats*>(user);
    if (event->result == nullptr)
        return; // результата нет (так не бывает у этого события, но проверка дешёвая)
    const GwpValue& r = *event->result;
    if (r.type == GWP_T_BOOL && r.u.b == 0)
    {
        ++stats->cancelled; // кто-то записал false - хит отменён целиком
        return;
    }
    // NUMBER - новая сила; true или NIL - кто-то вернул исходную силу, она во втором аргументе события
    const gwp::EventView e(event);
    stats->total_force += r.type == GWP_T_NUMBER ? r.u.n : e.number(1);
}
} // namespace

// В gwp_plugin_init или on_init:
void subscribe_final_hit(const GwpEngineApi* api, const GwpPlugin* self)
{
    GwpSubscribeOptions options{}; // всё обнулено, в том числе reserved3
    options.size = sizeof(options); // размер новой структуры: движок прочитает и priority
    options.priority = -1000;       // ниже, чем у всех подписок по умолчанию (0): нас вызовут последними среди плагинов
    // На движке без шага task_async подписка тоже создастся, но priority будет 0 - порядок не гарантирован.
    if (!GWP_API_HAS(api, task_async))
        api->log(self, GWP_LOG_WARNING, "priority is not supported by this engine, the hit statistics may be early");
    api->event_subscribe_ex(self, "npc_on_before_hit", &options, &on_final_hit, &g_stats);
}
```

### Пачки (GWP_SUBSCRIBE_BATCH)

В режиме пачек обработчик `handler` (4-й аргумент `event_subscribe_ex`) не используется и может быть `NULL`. Каждая рассылка события добавляет запись в очередь подписки, а движок потом вызывает `batch_handler` со всеми накопленными записями сразу:

```c
void GWP_CALL on_batch(void* user, uint32_t count, const GwpEvent* events, uint32_t stride);
```

`events` — массив из `count` записей, которые лежат через `stride` байт друг от друга. **Шагайте по массиву через `stride`, а не через `sizeof(GwpEvent)` своего заголовка:** в следующих версиях в конец `GwpEvent` могут добавиться поля, и тогда запись движка станет длиннее записи плагина, собранного со старым заголовком. `stride` всегда не меньше размера `GwpEvent` движка (`events[i].size`).

```cpp
// i-я запись пачки: адрес начала массива + i * stride байт
const GwpEvent* record = reinterpret_cast<const GwpEvent*>(reinterpret_cast<const char*>(events) + size_t(i) * stride);
```

**Когда доставляется.**

- В начале каждого кадра (`CGamePersistent::OnFrame`), в том числе в главном меню. События, отправленные за кадр, приходят в начале следующего кадра: задержка — до одного кадра.
- Перед событием `level_on_stop` (выход с уровня, загрузка сейва) — чтобы id объектов в пачке ещё были действительны, пока объекты уровня не уничтожены. При загрузке из игры сейва того же уровня `level_on_stop` не приходит, но пачки так же доставляются перед удалением объектов уровня.
- Пустая очередь не доставляется: обработчик вызывается только если есть хотя бы одна запись.
- С `throttle_ms > 0` это минимальный интервал между доставками: пока он не прошёл, доставка пропускается, а записи продолжают копиться (до `max_batch`). Первая доставка после подписки проходит всегда. Доставка перед `level_on_stop` (и перед удалением объектов при загрузке сейва того же уровня) интервал не проверяет: пачка приходит всегда, пока id объектов ещё действительны. События, отправленные уже во время `level_on_stop` и уничтожения объектов уровня, попадут в следующую пачку — их id к тому моменту недействительны.

**Что в записи.** Каждая запись — обычный `GwpEvent`: `size`, `flags` (`GWP_EVENT_FLAG_ENGINE`, если эту отправку сделал движок), `id` и `name` события, `argc`, `argv`. Аргументы — **глубокие копии**, сделанные в момент отправки события: строки, байты (`GWP_T_BYTES`) и элементы массивов (`GWP_T_ARRAY`, с вложенными) скопированы. Поэтому:

- указатели `events`, `argv` и строки действительны только до выхода из обработчика пачки: что нужно хранить, копируйте;
- id объектов (`GWP_T_OBJECT`, `GWP_T_SERVER_OBJECT`) относятся к моменту отправки: к моменту доставки объект мог уйти в офлайн или исчезнуть. Проверяйте его через `object_exists` и другие функции "[Игровых объектов](../objects/)" — они вернут 0 / `NULL` для офлайн-объекта;
- `GWP_T_LUA_REF` и в пачке остаётся просто пометкой «здесь Lua-таблица», содержимое недоступно.

**Порядок.** Записи идут в том порядке, в котором событие отправлялось. Один объект может встретиться в пачке несколько раз (например, монстр с интервалом обновления 100 мс при доставке раз в секунду). Пачки разных событий доставляются отдельными вызовами, порядок между ними не гарантируется.

**Переполнение.** Между доставками подписка хранит не больше `max_batch` записей (`0` — 4096). Когда очередь полна, **новые** записи отбрасываются, уже накопленные остаются. В лог один раз на очередь (до следующей доставки) пишется:

```
~ [plugin:<id>] batch of event '<имя>' is full (<N> records), new records are dropped until the next delivery
```

Если сообщение появляется, увеличьте `max_batch` или уменьшите `throttle_ms`.

**Нет результата.** У записей в пачке `result == NULL`, даже если у события есть результат: к моменту доставки рассылка уже закончилась. Подписчик в режиме пачек не может менять результат события. Если нужно влиять на результат, подписывайтесь обычным обработчиком (см. "[Результат события](#результат-события)").

**Реентрантность.** Перед вызовом движок забирает очередь целиком и заводит новую. Поэтому из обработчика пачки можно:

- отправить это же событие — запись попадёт в следующую пачку, а не в текущую;
- отписаться или подписаться — это безопасно.

**Отписка и падение.** Записи, которые ещё не доставлены, при снятии подписки (`event_unsubscribe`, выгрузка плагина) отбрасываются. Падение в обработчике пачки обрабатывается как падение обычного обработчика (см. "[Падение обработчика](#падение-обработчика)"): плагин останавливается целиком, в общей строке хоста `<что>` — `a batch handler of event '<имя>'`.

**Цена.** Пачка экономит вызовы плагина, но не перевод аргументов: движок по-прежнему переводит аргументы в `GwpValue` при каждой отправке события, а для пачки ещё и копирует их. Команда `event_list` помечает события с подписками в режиме пачек пометкой `(batch)`.

### Через gwp::Plugin

Метод `subscribe_batch(name, throttle_ms, max_batch, fn)` класса `gwp::Plugin` заполняет `GwpSubscribeOptions` сам. Обработчик получает `std::span<const GwpEvent>` — «окно» на массив записей движка (указатель плюс число элементов, без копирования): по нему идёт обычный `for`, есть `size()` и `operator[]`. Каждая запись оборачивается в `gwp::EventView(&raw)` и читается как обычное событие. Действителен только во время вызова. Возвращает `false` на движке без `event_subscribe_ex` — тогда плагин сам решает, подписаться ли обычным `subscribe`.

```cpp
GwpResult on_init() override
{
    // Пачка: движок копит все monster_on_update(monster, storage) и отдаёт их одним вызовом
    // не чаще раза в секунду (throttle_ms = 1000); между доставками хранится до 4096 записей (max_batch = 0).
    const bool batched = subscribe_batch("monster_on_update", 1000, 0, [this](std::span<const GwpEvent> events) {
        // Собираем уникальные id: один монстр обновляется каждые 100-250 мс, а пачка приходит раз в секунду,
        // поэтому в ней он встречается несколько раз.
        std::unordered_set<GwpObjectId> updated;
        updated.reserve(events.size());
        for (const GwpEvent& raw : events)
        {
            const gwp::EventView e(&raw);          // запись пачки читается так же, как обычное событие
            const GwpObjectId id = e.object(0);    // аргумент 0 - монстр; 1 - Lua-таблица (GWP_T_LUA_REF), недоступна
            if (id != GWP_INVALID_OBJECT_ID)
                updated.insert(id);
        }
        // Записи - копии на момент отправки: за секунду монстр мог уйти в офлайн. Проверяем перед запросами.
        uint32_t online = 0;
        for (const GwpObjectId id : updated)
            online += api()->object_exists(id) ? 1 : 0;
        log().debug("monster_on_update: {} records, {} monsters, {} still online", events.size(), updated.size(), online);
    });

    if (!batched)
    {
        // Старый движок без event_subscribe_ex: пачек нет, подписываемся обычным обработчиком -
        // он будет вызываться на каждое обновление каждого монстра.
        subscribe("monster_on_update", [this](const gwp::EventView& e) { /* ... по одному монстру ... */ });
    }
    return GWP_OK;
}
```

Троттлинг без пачек, приоритет и отписку по id класс тоже оборачивает: `subscribe_throttled`, `subscribe_ex`, `subscribe_batch_ex`, `unsubscribe` — см. "[gwp::Plugin: подписки с id и отписка](#gwpplugin-подписки-с-id-и-отписка)". Ниже — то же на сыром `event_subscribe_ex`.

### Пример без обёртки

Плагин считает, сколько монстров обновилось за последнюю секунду и сколько из них ещё в онлайне. Пачки приходят не чаще раза в секунду. Если движок старый и `event_subscribe_ex` нет, плагин подписывается обычным обработчиком.

```cpp
#include <gwp/gwp.hpp>

#include <unordered_set>

namespace
{
struct PluginState
{
    const GwpEngineApi* api = nullptr; // таблица функций движка
    const GwpPlugin* self = nullptr;   // наш дескриптор
    gwp::Logger log;                   // форматированный лог
};

PluginState g_state; // указатель на него уйдёт в обработчики через user

// Обработчик пачки monster_on_update(monster, storage).
// count - сколько записей накопилось с прошлой доставки, events - начало массива записей,
// stride - расстояние между записями в байтах (размер GwpEvent движка, он может быть больше нашего).
// Записи идут в порядке отправки; один монстр встречается несколько раз, потому что
// обновляется каждые 100-250 мс, а пачка приходит раз в секунду.
void GWP_CALL on_monster_update_batch(void* user, uint32_t count, const GwpEvent* events, uint32_t stride)
{
    auto* state = static_cast<PluginState*>(user); // возвращаем себе своё состояние

    // Собираем уникальные id: нас интересует, КТО обновлялся, а не сколько раз.
    std::unordered_set<GwpObjectId> updated;
    updated.reserve(count);
    for (uint32_t i = 0; i < count; ++i)
    {
        // Шагаем через stride, а не через events[i]: движок новее плагина может класть записи длиннее
        // нашего sizeof(GwpEvent). Поля, которых мы не знаем, просто лежат после известных.
        const auto* record =
            reinterpret_cast<const GwpEvent*>(reinterpret_cast<const char*>(events) + size_t(i) * stride);
        // EventView работает с записью пачки так же, как с обычным событием.
        const gwp::EventView event(record);
        // Аргумент 0 - монстр (GWP_T_OBJECT). Аргумент 1 - Lua-таблица db.storage (GWP_T_LUA_REF),
        // её содержимое плагину недоступно, поэтому его не читаем.
        const GwpObjectId id = event.object(0);
        if (id != GWP_INVALID_OBJECT_ID)
            updated.insert(id);
    }

    // Аргументы - копии на момент отправки: за время до доставки (до кадра, здесь до секунды)
    // монстр мог уйти в офлайн. Прежде чем что-то спрашивать у объекта, проверяем, что он онлайн.
    uint32_t online = 0;
    for (const GwpObjectId id : updated)
        online += state->api->object_exists(id) ? 1 : 0;

    // result у записей всегда NULL: менять результат события из пачки нельзя (у этого события его и нет).
    state->log.debug("monster_on_update: {} records, {} monsters, {} still online", count, updated.size(), online);
}

// Запасной вариант для старого движка: обычный обработчик, вызывается на каждое обновление каждого монстра.
void GWP_CALL on_monster_update(void* user, const GwpEvent* raw)
{
    // ... та же логика, но по одному монстру за вызов ...
    (void)user; (void)raw;
}
} // namespace

GWP_PLUGIN_INIT
{
    // ... проверка версии и заполнение out, как в шаблоне плагина (entry_point.md) ...

    g_state.api = api;
    g_state.self = self;
    g_state.log.reset(api, self);

    GwpSubscriptionId sub = GWP_INVALID_SUBSCRIPTION_ID;

    // event_subscribe_ex добавлена в конец таблицы движка: на старом движке этого поля нет,
    // обращение к нему прочитало бы мусор. Поэтому сначала проверяем наличие.
    if (GWP_API_HAS(api, event_subscribe_ex))
    {
        // Обнуляем ВСЮ структуру: поля, которые мы не заполняем, должны быть нулями.
        GwpSubscribeOptions options{};
        // size - сколько байт структуры знает наш плагин. Движок прочитает только их,
        // поэтому плагин, собранный со старым заголовком, работает и с новым движком.
        options.size = sizeof(options);
        // Режим пачек: копить события и отдавать их одним вызовом в начале кадра.
        options.flags = GWP_SUBSCRIBE_BATCH;
        // В режиме пачек это минимальный интервал между доставками: не чаще раза в секунду.
        // Пока интервал не прошёл, записи копятся.
        options.throttle_ms = 1000;
        // Лимит записей между доставками. 0 - по умолчанию (4096). При переполнении новые записи
        // отбрасываются с предупреждением в логе; 4096 обычно хватает на секунду обновлений монстров.
        options.max_batch = 0;
        // Обработчик пачки обязателен в режиме пачек.
        options.batch_handler = &on_monster_update_batch;

        // 4-й аргумент (handler) в режиме пачек не используется - передаём nullptr.
        // Последний аргумент - user: движок вернёт его в обработчик пачки.
        sub = api->event_subscribe_ex(self, "monster_on_update", &options, nullptr, &g_state);
    }
    else
    {
        // Старый движок: пачек нет, подписываемся обычным обработчиком.
        sub = api->event_subscribe(self, "monster_on_update", &on_monster_update, &g_state);
    }

    if (sub == GWP_INVALID_SUBSCRIPTION_ID)
    {
        g_state.log.error("cannot subscribe to monster_on_update");
        return GWP_ERROR; // движок сам снимет уже сделанные подписки и выгрузит DLL
    }
    return GWP_OK;
}
```

Только троттлинг, без пачек — для события «раз в кадр», которое нужно реже:

```cpp
// actor_on_update_slow приходит каждый кадр. Нам хватит раза в 500 мс.
GwpSubscribeOptions options{};  // всё обнулено: flags = 0, то есть обычные вызовы по одному событию
options.size = sizeof(options); // обязательно
options.throttle_ms = 500;      // не чаще раза в 500 мс по time_global; пропущенные кадры просто теряются
// batch_handler не нужен: без GWP_SUBSCRIBE_BATCH вызывается обычный handler (4-й аргумент).
api->event_subscribe_ex(self, "actor_on_update_slow", &options, &on_actor_update, &g_state);
```

Рабочий пример подписки в режиме пачек на `npc_on_update` (через `subscribe_batch`) — в аддоне-образце `GlobalWar/addons/examples/gw_sample_events`.

### gwp::Plugin: подписки с id и отписка

Обычный `subscribe(name, fn)` живёт до `on_unload` и id не возвращает. Методы ниже (защищённые методы класса `gwp::Plugin`, `gwp.hpp`) заполняют `GwpSubscribeOptions` сами и возвращают **id подписки** для `unsubscribe(id)`; `GWP_INVALID_SUBSCRIPTION_ID` — подписки нет (движок отказал, причина в логе; или у движка нет `event_subscribe_ex`, а она нужна).

| Метод | Что делает |
|---|---|
| `subscribe_ex(name, options, fn)` | подписка `fn(const gwp::EventView&)` с опциями `Plugin::SubscribeOptions` (таблица ниже). Все опции по умолчанию — обычный `event_subscribe` (работает и на движке без `event_subscribe_ex`) |
| `subscribe_throttled(name, throttle_ms, fn)` | не чаще раза в `throttle_ms` мс игрового времени, без пачек (см. "[Троттлинг](#троттлинг)") |
| `subscribe_object(name, object, fn, throttle_ms = 0)` | только отправки, где первый аргумент — онлайн-объект `object` (`GWP_SUBSCRIBE_OBJECT`, см. "[Подписка на события одного объекта](#подписка-на-события-одного-объекта-gwp_subscribe_object)") |
| `subscribe_batch_ex(name, throttle_ms, max_batch, fn, priority = 0)` | `subscribe_batch` с id для `unsubscribe` и приоритетом: порядок доставок пачек этого события в кадре |
| `unsubscribe(id)` | снимает подписку, сделанную методами выше. `false` — у класса нет такой живой подписки (уже снята или это id не отсюда) |

```cpp
struct SubscribeOptions // gwp::Plugin::SubscribeOptions, все поля можно не задавать
{
    uint32_t throttle_ms = 0;                   // не чаще раза в интервал (игровое время, мс); 0 - на каждую отправку
    GwpObjectId object = GWP_INVALID_OBJECT_ID; // только отправки про этот онлайн-объект (GWP_SUBSCRIBE_OBJECT)
    int32_t priority = 0;                       // больше - раньше среди плагинов (GwpSubscribeOptions::priority)
};
```

- `unsubscribe` безопасен **внутри обработчика этой же подписки**: объект-обработчик класс удаляет после возврата из него.
- Подписка `subscribe_object` **кончается сама**, когда объект уходит в офлайн (её снимает движок). Её запись в классе освобождается при следующем `subscribe_*` с объектом или вызовом `unsubscribe`.
- `priority` на движке без шага `task_async` молча считается нулём: если порядок важен, проверьте `GWP_API_HAS(api(), task_async)` (см. "[Приоритет подписчиков](#приоритет-подписчиков-priority)").
- **Ловушка `subscribe_object`.** Фильтр сравнивает **первый аргумент** события. У `actor_on_update` и `actor_on_update_slow` первый аргумент — биндер (`LUA_REF`), а не объект, поэтому подписка на актора по ним **не получит ни одного вызова**. Берите события, у которых первый аргумент — `OBJECT`: `npc_on_update`, `npc_on_hit_callback`, `actor_on_before_hit_ex` и т.п. (схемы — в "[Списке событий](../events_list/)").

```cpp
#include <gwp/gwp.hpp>

class TrackerPlugin : public gwp::Plugin
{
    GwpSubscriptionId m_frame_sub = GWP_INVALID_SUBSCRIPTION_ID;  // кадровая логика: снимем, когда станет не нужна
    GwpSubscriptionId m_target_sub = GWP_INVALID_SUBSCRIPTION_ID; // слежка за одним НПС
    uint32_t m_target_updates = 0;

    GwpResult on_init() override
    {
        // level_on_frame приходит каждый кадр, нам хватит раза в 250 мс игрового времени.
        m_frame_sub = subscribe_throttled("level_on_frame", 250, [this](const gwp::EventView&) {
            // ... логика реже кадра ...
        });

        // Обработчик хита по актору: хотим вызываться раньше других плагинов, чтобы они видели нашу силу.
        // actor_on_before_hit_ex - событие с результатом, первый аргумент - сам актор (OBJECT).
        SubscribeOptions early;
        early.priority = 100; // больше 0 - раньше подписок по умолчанию; старый движок примет подписку с приоритетом 0
        subscribe_ex("actor_on_before_hit_ex", early, [this](const gwp::EventView& e) {
            // ... e.number(1) - сила хита, результат пишется в event->result (см. "Результат события") ...
        });
        return GWP_OK;
    }

    // Начать слежку за НПС (например, из консольной команды плагина). npc должен быть онлайн.
    void track(GwpObjectId npc)
    {
        unsubscribe(m_target_sub); // прежняя цель больше не нужна; невалидный id - просто false
        m_target_updates = 0;
        // npc_on_update: первый аргумент - НПС (OBJECT), фильтр по объекту работает.
        // С actor_on_update так нельзя: там первый аргумент - биндер (LUA_REF), вызовов не будет.
        m_target_sub = subscribe_object("npc_on_update", npc, [this](const gwp::EventView& e) {
            if (++m_target_updates < 10)
                return;
            log().info("npc {}: 10 updates, stop tracking", e.object(0));
            // Отписка из собственного обработчика безопасна: лямбда удалится после возврата.
            unsubscribe(m_target_sub);
            m_target_sub = GWP_INVALID_SUBSCRIPTION_ID;
        });
        // НПС ушёл в офлайн - подписка кончилась сама, движок её снял: повторно отписываться не нужно.
    }
};

GWP_DEFINE_PLUGIN(TrackerPlugin)
```

## Подписка на события одного объекта (GWP_SUBSCRIBE_OBJECT)

С флагом `GWP_SUBSCRIBE_OBJECT` подписка получает только те отправки события, где **первый аргумент** — объект `object`: `GWP_T_OBJECT` или `GWP_T_SERVER_OBJECT` с этим id. Это нативная замена колбэкам одного объекта (`npc:set_callback(callback.hit, ...)` в Lua): после этапа B колбэки объектов приходят событиями шины, а флаг оставляет плагину только события своего объекта. Фильтр работает в диспетчере шины до вызова плагина: чужие отправки до плагина не доходят.

- Подходит для событий, у которых первый аргумент — объект: `npc_on_hit_callback`, `npc_on_death_callback`, `npc_on_update`, `npc_on_net_destroy`, `monster_on_hit_callback`, `actor_on_before_hit_ex` и другие (схемы — в "[Списке событий](../events_list/)"). Если первый аргумент — число id, строка, Lua-значение (`LUA_REF`) или его нет, отправка фильтр не проходит. Частая ошибка — `actor_on_update` / `actor_on_update_slow`: их первый аргумент — биндер актора (`LUA_REF`), подписка на актора по ним не получит ни одного вызова.
- Объект должен быть **онлайн в момент подписки**. Иначе — `GWP_INVALID_SUBSCRIPTION_ID` и `! [plugin:<id>] event_subscribe_ex '<имя>': object <N> is not online`. Причина: подписку заканчивает уход объекта в офлайн, а id объекта не на уровне может достаться другому объекту раньше, чем что-то её снимет.
- Подписка **кончается сама**, когда объект уходит в офлайн: в `net_Destroy` объекта, **после** его Lua-биндера, так что события, которые отправляет `net_destroy` Lua-биндера, и `npc_on_net_destroy` ещё доходят. Плагин об этом не извещается: id подписки просто становится недействительным, `event_unsubscribe` с ним ничего не делает. Вернулся объект онлайн — нужна новая подписка (удобное место — `on_spawn` биндера).
- Подписка **переживает `reinit`** объекта: она лежит в шине, а не в объекте, и `reinit` её не видит, в отличие от Lua-колбэков объекта, которые `reinit` стирает при каждом спавне.
- Флаг сочетается с `throttle_ms` и `GWP_SUBSCRIBE_BATCH`. С пачками записи, не доставленные к уходу объекта в офлайн, отбрасываются вместе с подпиской: события последнего кадра объекта не придут.
- С биндером: `on_destroy` биндера плагина приходит **до** Lua `net_destroy`, а подписка кончается **после** него, поэтому обработчик может получить событие объекта уже после `on_destroy`. Не рассчитывайте в обработчике на состояние, которое удалили в `on_destroy`.
- На движке, собранном до появления флага, флаг и поле `object` не читаются, и подписка получает **все** отправки. Флаг появился вместе с группой "[Решения движка](../callbacks/)": проверяйте `GWP_API_HAS(api, callback_unregister)`.

В `gwp::Plugin` для этого есть `subscribe_object(name, object, fn)` (см. "[gwp::Plugin: подписки с id и отписка](#gwpplugin-подписки-с-id-и-отписка)"). Биндер ниже — отдельный класс, поэтому подписывается сырым `event_subscribe_ex`. Пример — хиты по каждому охраннику (секции `my_guard_*`): биндер подписывается на `npc_on_hit_callback` своего объекта в `on_spawn`, отписываться не нужно.

```cpp
#include <gwp/gwp.hpp>

#include <cstdio>
#include <string_view>
#include <unordered_map>

class GuardWatch : public gwp::Binder
{
public:
    const GwpEngineApi* api = nullptr; // заполняет плагин в on_init
    const GwpPlugin* self = nullptr;
    std::unordered_map<GwpObjectId, GwpSubscriptionId> subscriptions; // охранник -> его подписка

    void on_spawn(GwpObjectId id, std::string_view /*section*/) override
    {
        // Объект уже онлайн - подписка на него разрешена. Обработчик получит только хиты этого НПС:
        // первый аргумент npc_on_hit_callback - сам НПС.
        GwpSubscribeOptions options{};
        options.size = sizeof(options);
        options.flags = GWP_SUBSCRIBE_OBJECT;
        options.object = id;
        const GwpSubscriptionId sub = api->event_subscribe_ex(self, "npc_on_hit_callback", &options, &on_hit, this);
        if (sub != GWP_INVALID_SUBSCRIPTION_ID)
            subscriptions[id] = sub; // id нужен, только если захочется отписаться раньше
    }

    // Подписка кончится сама в net_Destroy объекта, после его Lua-биндера. Её id больше не нужен.
    void on_destroy(GwpObjectId id) override { subscriptions.erase(id); }

    // npc_on_hit_callback(npc, amount, dir, who, bone): 0 - НПС, 1 - урон.
    static void GWP_CALL on_hit(void* user, const GwpEvent* event)
    {
        const auto* watch = static_cast<const GuardWatch*>(user);
        const gwp::EventView e(event);
        char text[96];
        std::snprintf(text, sizeof(text), "guard %u hit, damage %.2f", static_cast<unsigned>(e.object(0)), e.number(1));
        watch->api->log(watch->self, GWP_LOG_INFO, text);
    }
};

class GuardsPlugin : public gwp::Plugin
{
    GuardWatch m_guards; // должен пережить привязку биндера: поле плагина подходит

    GwpResult on_init() override
    {
        // Нужны биндеры и флаг GWP_SUBSCRIBE_OBJECT (он пришёл вместе с группой callbacks).
        if (!has_binders() || !GWP_API_HAS(api(), callback_unregister))
            return GWP_OK;
        m_guards.api = api();
        m_guards.self = self();
        bind("AI_STL_S", "my_guard_*", m_guards); // сталкеры с секцией my_guard_*
        return GWP_OK;
    }
};

GWP_DEFINE_PLUGIN(GuardsPlugin)
```

## Обработчик и GwpEvent

```c
typedef void (GWP_CALL* GwpEventHandler)(void* user, const GwpEvent* event);

typedef struct GwpEvent
{
    uint32_t size;         // sizeof(GwpEvent) движка: в следующих версиях в конец могут добавиться поля
    uint32_t flags;        // GWP_EVENT_FLAG_*
    GwpEventId id;         // id события
    uint32_t argc;         // число аргументов
    const char* name;      // имя события: один обработчик можно подписать на несколько событий и различать их по имени
    const GwpValue* argv;  // аргументы (массив из argc элементов)
    GwpValue* result;      // изменяемый результат, общий для всех обработчиков; NULL, если у события его нет
} GwpEvent;

#define GWP_EVENT_FLAG_ENGINE 0x1u // событие отправил сам движок (не Lua-скрипт и не плагин)
```

- `size` — размер структуры у движка. Поля, которые появятся в следующих версиях, читайте, только если `size` их покрывает (`event->size >= offsetof(GwpEvent, новое_поле) + sizeof(новое_поле)`). Поля текущей версии есть всегда.
- `flags` — `GWP_EVENT_FLAG_ENGINE`, если событие отправил движок (встроенные события, события объектов этапа B, таймеры). Отправки из Lua (`SendScriptCallback`, `event_bus.emit`) и из плагинов (`event_emit`) приходят с `flags == 0`. Так можно отличить настоящее событие движка от того же события, отправленного скриптом. Остальные биты сейчас всегда 0; новые биты могут появиться в следующих версиях — проверяйте только те, что знаете.

- Обработчик объявляется с `GWP_CALL`.
- Структура `GwpEvent`, массив `argv` и все строки в нём действительны **только во время вызова**. Нужно сохранить — копируйте.
- Исключения не должны выходить из обработчика: оборачивайте тело в `try` / `catch`, если внутри что-то может бросить. (Обработчики, подписанные через `gwp::Plugin::subscribe`, вызываются через трамплин класса, который ловит исключения сам.)
- Число и типы аргументов задаёт источник события. У события может быть объявлена схема аргументов (см. "[Схема аргументов](#схема-аргументов)"), но движок только сверяет с ней отправку и пишет предупреждение в лог, а событие рассылает как есть: всегда смотрите на `type` аргумента (или пользуйтесь `gwp::EventView`, который делает это сам).

Пример обработчика без C++-помощников, на чистом C-интерфейсе:

```cpp
// npc_on_death_callback(victim, who): движок отправляет два объекта (убийца может быть NIL), плагин получает их id.
void GWP_CALL on_npc_death(void* user, const GwpEvent* event)
{
    // Проверяем, что аргументов хватает: событие может отправить и плагин, передав меньше аргументов.
    if (event->argc < 2)
        return;

    const GwpValue& victim = event->argv[0]; // первый аргумент
    const GwpValue& killer = event->argv[1]; // второй аргумент

    // Читаем поле union только после проверки типа, иначе прочитаем мусор.
    // Онлайн-объект (game_object) приходит как GWP_T_OBJECT с id в u.id.
    if (victim.type != GWP_T_OBJECT)
        return;

    // Убийца может прийти другим типом (например, серверный объект) или nil - проверяем отдельно.
    const GwpObjectId killer_id = killer.type == GWP_T_OBJECT ? killer.u.id : GWP_INVALID_OBJECT_ID;

    // ... дальше работаем с id: api->object_section(victim.u.id) и т.д. (objects.md) ...
    (void)user;
    (void)killer_id;
}
```

## Значения GwpValue

Аргументы события и результат передаются как `GwpValue` — значение с типом:

```c
typedef struct GwpValue
{
    uint32_t type;     // GwpValueType; целое фиксированного размера, потому что размер enum зависит от компилятора
    uint32_t reserved; // всегда 0: значение с другим reserved движок отвергает (GWP_ERROR_INVALID_ARGUMENT)
    union
    {
        int32_t b;       // GWP_T_BOOL: 0 или 1
        int64_t i;       // GWP_T_INT
        double n;        // GWP_T_NUMBER
        GwpString s;     // GWP_T_STRING и GWP_T_BYTES: указатель и длина
        float v[3];      // GWP_T_VEC3: x, y, z
        GwpObjectId id;  // GWP_T_OBJECT и GWP_T_SERVER_OBJECT
        GwpArray a;      // GWP_T_ARRAY: элементы и их число
    } u;
} GwpValue;

typedef struct GwpString
{
    const char* ptr; // UTF-8; НЕ всегда заканчивается нулём (строки из Lua) - используйте len
    uint32_t len;    // длина в байтах
} GwpString;

typedef struct GwpArray
{
    const struct GwpValue* items; // элементы: массив из count значений (вложенные массивы тоже GwpValue)
    uint32_t count;               // число элементов, до 4096
} GwpArray;
```

| `type` | Поле | Что это |
|---|---|---|
| `GWP_T_NIL` | — | пусто (Lua `nil`) |
| `GWP_T_BOOL` | `u.b` | логическое, 0 или 1 |
| `GWP_T_INT` | `u.i` | целое 64 бит. Из Lua не приходит никогда (см. ниже), его могут отправлять движок и плагины |
| `GWP_T_NUMBER` | `u.n` | число с плавающей точкой (`double`) |
| `GWP_T_STRING` | `u.s` | строка UTF-8 с длиной; живёт до выхода из обработчика |
| `GWP_T_VEC3` | `u.v` | вектор из трёх `float` (Lua `vector`) |
| `GWP_T_OBJECT` | `u.id` | id онлайн-объекта (Lua `game_object`) |
| `GWP_T_SERVER_OBJECT` | `u.id` | id серверного объекта ALife (Lua `cse_abstract` и наследники) |
| `GWP_T_LUA_REF` | — | Lua-таблица или userdata без нативной формы; содержимое плагину недоступно, известен только сам факт аргумента |
| `GWP_T_BYTES` | `u.s` | двоичные данные: любые байты, `len` — их число. В Lua это обычная строка |
| `GWP_T_ARRAY` | `u.a` | массив значений: `items[0 .. count-1]`, элементы любых типов, кроме `GWP_T_LUA_REF`, в том числе вложенные массивы (до 8 уровней) |

**Время жизни.** Строки, байты и элементы массивов, которые передаёт движок, живут столько же, сколько само значение: в обработчике — до выхода из него, в пачке — до выхода из обработчика пачки. Нужно хранить — копируйте всё дерево (строки и элементы вложенных массивов тоже).

**Неизвестный тип.** В следующих версиях могут появиться новые типы. Плагин, который встретил незнакомый `type`, должен считать значение `GWP_T_LUA_REF`: «аргумент есть, содержимое недоступно». Не падайте на нём и не считайте его ошибкой. Движок поступает так же там, где читает значение: значение неизвестного ему типа Lua получает как `nil`. Отправить такой тип плагин не может: `event_emit`, `data_set`, `timer_start`, `script_call` проверяют значения заранее и отклоняют тип выше `GWP_T_ARRAY` (см. ниже).

**Что проверяет движок.** Значения, которые плагин передаёт движку (аргументы и результат `event_emit`), проверяются до рассылки. Отказ (`GWP_ERROR_INVALID_ARGUMENT`, событие не рассылается) — если у значения или у любого элемента его массивов:

- `reserved != 0`;
- `type` больше `GWP_T_ARRAY` (тип из более новой версии API);
- строка или байты с `ptr == NULL` и `len > 0`;
- строка или байты длиннее 1 МиБ (1 048 576 байт);
- массив с `items == NULL` и `count > 0`, больше 4096 элементов или больше 8 уровней вложенности;
- всего больше 65 536 значений в одном значении: само значение плюс элементы всех его массивов, вложенные тоже. Массив, на который ссылаются несколько элементов, считается при каждой ссылке: дерево `4096 × 4096 × ...` из одной общей строки иначе разворачивалось бы в миллиарды копий;
- всего больше 16 МиБ (16 777 216 байт) строк и байтов в одном значении: сумма `len` всех строк и байтов, вложенные тоже; строка, на которую ссылаются несколько элементов, считается при каждой ссылке (копируется каждая). Иначе 65 536 ссылок на одну строку в 1 МиБ скопировались бы в 64 ГиБ. Отдельная строка по-прежнему не длиннее 1 МиБ.

Строка с `ptr == NULL` и `len == 0` допустима: в Lua это `nil` (у `GWP_T_BYTES` — пустая строка). В копиях, которые движок хранит (пачки, шина данных, аргументы таймеров, результаты `script_call` и `plugins.call`), и внутри массивов `event_emit` такая строка становится пустой строкой — так же, как после сохранения.

Перед рассылкой `event_emit` копирует строки, байты и массивы аргументов: если обработчик поменяет или освободит то, на что указывает `argv` (например, вызовет `script_call` того же плагина, а аргумент — его прошлый результат), следующие обработчики этого не заметят.

Пример: плагин отправляет массив из трёх id и блок байт.

```cpp
// Событие my_addon_on_squad_formed(ids, blob): ids - массив id бойцов, blob - сырые байты состояния.
// Значения собираются на стеке: движок читает их только во время event_emit и сам ничего не хранит.
void emit_squad_formed(const GwpEngineApi* api, const GwpPlugin* self, GwpEventId id,
                       const GwpObjectId (&members)[3], const std::vector<uint8_t>& blob)
{
    GwpValue items[3] = {};  // обнуляем: reserved обязан быть 0, иначе event_emit вернёт INVALID_ARGUMENT
    for (int i = 0; i < 3; ++i)
    {
        items[i].type = GWP_T_OBJECT;   // элемент - онлайн-объект; Lua получит game_object или nil
        items[i].u.id = members[i];
    }

    GwpValue args[2] = {};
    args[0].type = GWP_T_ARRAY;          // первый аргумент - массив
    args[0].u.a.items = items;           // элементы лежат в нашем локальном массиве
    args[0].u.a.count = 3;
    args[1].type = GWP_T_BYTES;          // второй - двоичные данные (могут содержать нулевые байты)
    args[1].u.s.ptr = reinterpret_cast<const char*>(blob.data());
    args[1].u.s.len = static_cast<uint32_t>(blob.size());

    // Lua-подписчик получит (ids, blob): ids = {obj1, obj2, obj3} (новая таблица 1..3), blob - строка.
    if (api->event_emit(self, id, 2, args, nullptr) != GWP_OK)
    {
        // INVALID_ARGUMENT - ошибка в собранных значениях (см. список выше), причина - в логе
    }
}
```

## Как Lua-значения становятся GwpValue и обратно

Когда событие отправляет Lua, аргументы переводятся в `GwpValue` так:

| Lua-значение | `GwpValue` |
|---|---|
| `nil` (и отсутствующий аргумент) | `GWP_T_NIL` |
| boolean | `GWP_T_BOOL` |
| число | **всегда** `GWP_T_NUMBER`: в Lua все числа — `double`, даже id объектов и коды клавиш |
| строка | `GWP_T_STRING`, указатель прямо в Lua-строку |
| `game_object` | `GWP_T_OBJECT`, id объекта |
| `vector` | `GWP_T_VEC3` |
| серверный объект: `cse_abstract` и наследники, в том числе скриптовые классы `se_stalker`, `se_actor`, `sim_squad_scripted`, `se_smart_terrain` | `GWP_T_SERVER_OBJECT`, id объекта |
| таблица с ключами ровно `1..n` (n ≤ 4096, в том числе пустая `{}`), все элементы которой переводятся по этой же таблице (без `GWP_T_LUA_REF`), вложенные таблицы — по тому же правилу, до 8 уровней, не больше 65 536 значений и 16 МиБ строк всего | `GWP_T_ARRAY`, элементы по порядку ключей |
| любая другая таблица (строковые ключи, дырки, больше 4096 элементов, элемент-функция, больше 65 536 значений или 16 МиБ строк вместе с вложенными и т.п.), функция, прочая userdata (`hit`, окна UI, `CTime` и т.д.) | `GWP_T_LUA_REF` без содержимого |

Лимит 65 536 значений считает само значение и элементы всех вложенных таблиц, лимит 16 МиБ — сумму длин всех строк в них; таблица или строка, которая лежит в нескольких местах, считается в каждом. Таблица сверх любого из лимитов целиком становится `GWP_T_LUA_REF`, в лог один раз пишется `! [events] a value with more than 65536 values or 16 MiB of strings in total ...: a Lua table has no native form, GWP_T_LUA_REF (reported once)`. То же правило действует для `data_bus.set`, `timer_bus.start`, `plugins.call` и результата `script_call`.

Строки внутри массива указывают в строки, которые хранит сама таблица: как и строки-аргументы, они действительны только до выхода из обработчика. Плагины-подписчики получают массивы Lua-события копией (строки элементов тоже скопированы): обработчик, который вызывает Lua (`script_call`), может поменять исходную таблицу, а копия от этого не пострадает. Lua-строка всегда переводится в `GWP_T_STRING`, тип `GWP_T_BYTES` из Lua не приходит (различить их в Lua нельзя).

Пример: Lua отправляет список, плагин читает его как массив.

```lua
-- Таблица {1..3} без других ключей - плагин получит GWP_T_ARRAY из трёх строк.
SendScriptCallback("my_addon_on_list", {"wpn_ak74", "wpn_pm", "bandage"})
-- Таблица со строковым ключом - уже не массив: плагин получит GWP_T_LUA_REF (содержимое недоступно).
SendScriptCallback("my_addon_on_list", {section = "wpn_ak74"})
```

```cpp
void GWP_CALL on_list(void* user, const GwpEvent* event)
{
    // Сначала тип: та же таблица может прийти и как LUA_REF, если скрипт положил в неё что-то кроме 1..n
    if (event->argc < 1 || event->argv[0].type != GWP_T_ARRAY)
        return;
    const GwpArray& list = event->argv[0].u.a;
    for (uint32_t i = 0; i < list.count; ++i)
    {
        const GwpValue& item = list.items[i];   // элементы - обычные GwpValue
        if (item.type != GWP_T_STRING)          // типы элементов тоже проверяем: массив может быть смешанным
            continue;
        // строка НЕ обязательно заканчивается нулём: берём ровно len байт
        const std::string_view section(item.u.s.ptr, item.u.s.len);
        // ... section живёт только до выхода из обработчика: нужно хранить - копируйте в std::string ...
        (void)section;
    }
    (void)user;
}
```

Целые числа из Lua читайте через `gwp::EventView::integer()` — он принимает и `GWP_T_NUMBER` без дробной части, и `GWP_T_INT`.

Перевод аргументов в `GwpValue` делается, только если у события есть подписчики-плагины, включена проверка схемы (до первого предупреждения по этому событию) или `event_trace`. Пока плагин не подписан и диагностика выключена, скриптовое событие ничего лишнего не стоит. Таблица-аргумент при переводе просматривается (не больше 4097 ключей, на первом неподходящем ключе просмотр прекращается), поэтому большая таблица-массив стоит больше, чем раньше стоил `GWP_T_LUA_REF`. Перевод делается уже после Lua-подписчиков: если Lua-обработчик поменял таблицу, плагин увидит её новое содержимое.

Когда событие отправляет движок или плагин, Lua-подписчики получают значения так:

| `GwpValue` | Lua-значение |
|---|---|
| `GWP_T_NIL` | `nil` |
| `GWP_T_BOOL` | boolean |
| `GWP_T_INT`, `GWP_T_NUMBER` | число |
| `GWP_T_STRING` | строка (при `ptr == NULL` — `nil`) |
| `GWP_T_BYTES` | строка с теми же байтами (при `ptr == NULL` и `len == 0` — пустая строка) |
| `GWP_T_ARRAY` | **новая** таблица `{items[0], ..., items[count-1]}` с ключами `1..count`; элементы переводятся по этой же таблице (элемент-`nil`, например ушедший в офлайн объект, оставляет дырку). Массив глубже 8 уровней — `nil`, в лог один раз пишется `! [events] an array deeper than 8 levels ... went to Lua as nil` |
| `GWP_T_VEC3` | `vector` |
| `GWP_T_OBJECT` | `game_object`, если объект с таким id сейчас онлайн на уровне, иначе `nil` |
| `GWP_T_SERVER_OBJECT` | серверный объект из реестра ALife, если он есть, иначе `nil` |
| `GWP_T_LUA_REF` и неизвестный тип | `nil` |
| массив больше 65 536 значений или 16 МиБ строк вместе с вложенными (так может выйти только у движка или у результата обработчика: аргументы плагина такого размера отклоняются) | `nil`, в лог один раз `! [events] a value with more than 65536 values or 16 MiB of strings in total ...: went to Lua as nil (reported once)` |

### Больше 4096 элементов: делите на куски

Лимиты значения одни для всего API — события, шина данных (`data_set`, `data_bus.set`), аргументы таймеров, `script_call`, `plugins.call` и их результаты: **массив — до 4096 элементов**, вложенность — до 8 уровней, во всём значении — до 65 536 значений и 16 МиБ строк. Сверх лимита данные не обрезаются, а теряются целиком, и по-разному в двух направлениях:

- **из Lua** таблица-массив длиннее 4096 элементов молча становится `GWP_T_LUA_REF`: плагин видит «аргумент есть, содержимого нет», в лог ничего не пишется (строка в лог — только при превышении 65 536 значений или 16 МиБ);
- **из плагина** такой массив отклоняется целиком: `event_emit`, `data_set`, `timer_start`, `script_call` возвращают `GWP_ERROR_INVALID_ARGUMENT`, событие не рассылается, а вместо такого ответа экспорта `plugins.call` отдаёт Lua `nil` (и строку в лог).

Поэтому список, который может вырасти больше 4096 элементов (все отряды, все смарты, все сталкеры, записи за кадр), сразу передавайте **кусками**:

- плоские записи из нескольких полей кладите подряд (`{id, ранг, id, ранг, ...}`) и считайте лимит в значениях, а не в записях: 2048 пар — это 4096 значений;
- до 65 536 значений в одном значении — массив кусков (`{count, кусок1, кусок2, ...}`, каждый кусок до 4096): один вызов, одна копия. Так отвечает экспорт `gw_eoc.pda_rank_candidates` (куски по 2048 пар);
- больше — несколько событий или вызовов (страницы по номеру или пачки за кадр): так плагин `gw_eoc` шлёт `gw_eoc_offline_contact` и `gw_eoc_offline_combat_result` не больше 4096 записей в событии.

```cpp
#include <gwp/gwp.hpp>

#include <algorithm>
#include <vector>

// Плагин отдаёт Lua список пар (id сталкера, ранг) любой длины одним событием my_addon_on_ranks.
// Один массив вмещает не больше 4096 значений, поэтому пары идут кусками по 2048 (2 значения на пару),
// а сами куски - элементами внешнего массива. Всё значение не должно превышать 65 536 значений:
// при большем списке плагин разбил бы его ещё и на несколько событий.
void emit_ranks(const GwpEngineApi* api, const GwpPlugin* self, GwpEventId event,
                const std::vector<std::pair<GwpObjectId, int32_t>>& ranks)
{
    constexpr size_t kPairsPerChunk = 2048;      // 2048 пар x 2 значения = 4096 - предел одного массива
    // Всё значение: 2 значения на пару + куски + число пар + сам массив. 32 000 пар - это 64 018 значений,
    // в 65 536 влезает; больше - event_emit отклонит событие целиком, такой список шлите несколькими событиями
    if (ranks.size() > 32000)
        return;
    std::vector<GwpValue> flat(ranks.size() * 2); // все пары подряд: куски ссылаются в этот буфер
    for (size_t i = 0; i < ranks.size(); ++i)
    {
        flat[i * 2] = GwpValue{};                 // обнуляем: reserved обязан быть 0
        flat[i * 2].type = GWP_T_SERVER_OBJECT;   // Lua получит серверный объект (или nil, если его уже нет)
        flat[i * 2].u.id = ranks[i].first;
        flat[i * 2 + 1] = GwpValue{};
        flat[i * 2 + 1].type = GWP_T_INT;         // в Lua - обычное число
        flat[i * 2 + 1].u.i = ranks[i].second;
    }

    // Внешний массив: первым элементом - число пар, чтобы Lua не считал их сам, дальше куски
    std::vector<GwpValue> outer(1);
    outer[0] = GwpValue{};
    outer[0].type = GWP_T_INT;
    outer[0].u.i = static_cast<int64_t>(ranks.size());
    for (size_t first = 0; first < ranks.size(); first += kPairsPerChunk)
    {
        const size_t pairs = std::min(kPairsPerChunk, ranks.size() - first);
        GwpValue chunk{};
        chunk.type = GWP_T_ARRAY;
        chunk.u.a.items = flat.data() + first * 2; // кусок - окно в общий буфер, без копии
        chunk.u.a.count = static_cast<uint32_t>(pairs * 2);
        outer.push_back(chunk);
    }

    GwpValue arg{};
    arg.type = GWP_T_ARRAY;
    arg.u.a.items = outer.data();
    arg.u.a.count = static_cast<uint32_t>(outer.size());
    // Движок читает значения только во время вызова: локальные буферы flat и outer здесь годятся.
    // INVALID_ARGUMENT - значение не прошло проверку (причина в логе), событие не ушло
    api->event_emit(self, event, 1, &arg, nullptr);
}
```

```lua
-- Lua-подписчик собирает куски обратно. Элемент 1 - число пар, дальше куски {obj, rank, obj, rank, ...}
RegisterScriptCallback("my_addon_on_ranks", function(ranks)
	local result = {}
	for k = 2, #ranks do
		local chunk = ranks[k]
		for i = 1, #chunk, 2 do
			-- серверный объект, которого уже нет, приходит nil - такую пару пропускаем
			if chunk[i] then
				result[chunk[i].id] = chunk[i + 1]
			end
		end
	end
	-- ranks[1] - сколько пар отправил плагин; #result может быть меньше на ушедшие объекты
end)
```

В обратную сторону то же: большую Lua-таблицу передавайте плагину кусками по 4096 элементов (несколько вызовов `plugins.call` или массив кусков), иначе плагин получит `GWP_T_LUA_REF`.

## Результат события

У некоторых событий есть изменяемый результат: подписчик может, например, отменить хит по актору. Плагин видит его как `event->result`; у событий без результата это `NULL`. Подписки в режиме пачек результат не видят и изменить не могут: у записей пачки `result` всегда `NULL` (см. "[Подписка с опциями](#подписка-с-опциями-троттлинг-и-пачки-event_subscribe_ex)").

**Время жизни результата.** Результат движок не копирует: это значение того, кто отправил событие, и все обработчики читают и меняют его на месте, пока `event_emit` не вернулся. Обработчик видит его до своего возврата. Строка, байты или массив, которые обработчик кладёт в `result`, должны пережить его возврат — до момента, когда отправитель прочитает результат (например, литерал или буфер-член плагина, но не локальная `std::string` обработчика). Отправитель после `event_emit` сразу копирует из результата то, что ему нужно.

**Скриптовые события с результатом.** Lua передаёт результат таблицей флагов в одном из аргументов. Движок знает эти события и связывает поле таблицы с `GwpEvent::result`:

| Событие | Таблица флагов (аргумент Lua) | Поле | Начальное значение | Что значит изменение |
|---|---|---|---|---|
| `actor_on_before_hit` | 3-й аргумент | `ret_value` | `true` | `false` — хит по актору не применяется |
| `actor_on_before_death` | 2-й аргумент | `ret_value` | `true` | `false` — скрипт не убивает актора |
| `level_input_on_key_press` | 3-й аргумент | `ret` | `false` | `true` — клавиша обработана: `level_input` и движок дальше её не обрабатывают |
| `on_before_item_use` | 3-й аргумент | `ret_value` | `true` | `false` — остальная обработка использования предмета отменяется |

Подробнее о каждом — в "[Списке событий](../events_list/)".

Из этих четырёх Lua сейчас отправляет только `actor_on_before_hit`. `actor_on_before_death`, `level_input_on_key_press` и `on_before_item_use` с этапа B отправляет движок (их отправка из Lua отбрасывается, см. "[Источник события](#источник-события-lua-или-движок)"): результат передаётся так, как описано ниже в «События движка и плагинов с результатом», с тем же начальным значением и тем же полем таблицы флагов у Lua-подписчиков.

Как это работает при отправке из Lua:

1. Сначала отрабатывают Lua-подписчики. Затем, перед вызовом обработчиков плагинов, движок читает поле из таблицы: boolean → `GWP_T_BOOL`, число → `GWP_T_NUMBER`, иначе `GWP_T_NIL`.
2. Обработчики плагинов читают и меняют `*event->result`. Значение общее: следующий обработчик видит изменения предыдущего.
3. Если обработчики плагинов **изменили** результат, в поле таблицы записывается boolean: для `GWP_T_BOOL` — само значение, для `GWP_T_NUMBER` / `GWP_T_INT` — «не ноль», для остальных типов — `false`. Если результат не меняли, таблица не трогается.
4. Код Lua, отправивший событие, читает поле таблицы как обычно.

Сама таблица флагов плагину аргументом **не передаётся**, если она последний аргумент (так у всех четырёх событий): плагин получает только аргументы до неё (`argc` на один меньше, чем передал Lua), а значение — через `event->result`. В схему события таблица тоже не входит. Если после таблицы Lua передал ещё аргументы, таблица остаётся среди аргументов как `GWP_T_LUA_REF`. Если Lua передал на месте таблицы что-то другое, `result` будет `NULL`, а этот аргумент приходит плагину как есть.

**События движка и плагинов с результатом.** Если источник передал в `emit` указатель `result`, обработчики плагинов получают его как `event->result`, а Lua-обработчики — дополнительным **последним** аргументом, таблицей флагов с текущим значением. Поле таблицы называется так же, как у скриптового события с этим именем: `ret` для `level_input_on_key_press`, для всех остальных событий — `ret_value`. После Lua-обработчиков поле читается обратно: boolean или число записываются в результат, `nil` делает результат `GWP_T_NIL`, значения других типов игнорируются. У большинства встроенных событий движка (`alife_on_*`, `level_on_*` и т.д.) результата нет. Результат есть у событий этапа B `actor_on_before_death`, `level_input_on_key_press`, `on_before_item_use` и у встроенных `npc_on_before_hit` / `monster_on_before_hit`: у них результат — `NUMBER`, сила хита (запишите другое число, чтобы изменить силу, или `false`, чтобы отменить хит целиком), а Lua-обработчик получает последним аргументом таблицу `{ret_value = <сила>}`. Подробно — в "[Персонаж: npc_on_before_hit и monster_on_before_hit](../character/#npc_on_before_hit-и-monster_on_before_hit)".

С 2026-11-14 движок шлёт с результатом ещё пять событий (пробелы П08, П30): `trade_on_item_price` (результат — `NUMBER` / `INT`, новая цена предмета в торговле с актором, обрезается до 1..1000000; не число — цена не меняется), отменяемые `actor_on_before_trade_deal`, `actor_on_before_item_take`, `actor_on_before_item_drop`, `news_on_before_show` (начальное значение `true`, `false` отменяет). Поле таблицы флагов у Lua — `ret_value`. Без результата добавлено `item_on_upgrade`. Аргументы — в "[Список событий](../events_list/)". Пример плагина — наценка 10 % на всё, что покупает актор:

```cpp
// Обработчик C API (GwpEventHandler); подписка в on_load:
// api->event_subscribe(self, "trade_on_item_price", &OnItemPrice, nullptr).
// Аргументы: 0 - предмет, 1 - другая сторона сделки, 2 - BOOL "актор покупает", 3 - цена движка.
static void GWP_CALL OnItemPrice(void* /*user*/, const GwpEvent* event)
{
    if (event->argc < 4 || !event->result || event->argv[2].type != GWP_T_BOOL || !event->argv[2].u.b)
        return; // актор продаёт - цену не трогаем
    // result уже держит цену (движка или предыдущего подписчика): умножаем её, чтобы наценки складывались
    double price = event->result->type == GWP_T_INT ? (double)event->result->u.i : event->result->u.n;
    event->result->type = GWP_T_NUMBER;
    event->result->u.n = price * 1.1; // движок обрежет до 1..1000000 и округлит вниз
}
```

Пример: плагин отменяет хит по актору, если тот стоит в своей «безопасной зоне».

```cpp
// Lua отправляет actor_on_before_hit(hit, bone_id, flags). Плагин получает два аргумента:
// hit - Lua-userdata (приходит как GWP_T_LUA_REF), bone_id - число. Таблицу flags {ret_value = true}
// плагин аргументом не получает: её поле ret_value связано с event->result.
void GWP_CALL on_before_hit(void* user, const GwpEvent* raw)
{
    auto* state = static_cast<PluginState*>(user);
    const gwp::EventView event(raw);

    // У этого события результат есть всегда, когда Lua передал таблицу флагов. Проверка - на всякий случай:
    // set_result без результата ничего не делает, но лишнюю работу лучше не делать.
    if (!event.has_result())
        return;

    // result_bool(true): текущее значение результата; если там не bool - вернётся true (хит проходит).
    // Другой подписчик (Lua или плагин) мог уже отменить хит - тогда ничего не делаем.
    if (!event.result_bool(true))
        return;

    // Своя логика плагина: актор в безопасной зоне? (in_safe_zone - функция самого плагина)
    if (in_safe_zone(state))
        event.set_result(false); // false -> после рассылки в flags.ret_value попадёт false, и хит не применится
}
```

Пример: плагин ослабляет хиты по сталкерам вдвое и отменяет совсем слабые (`npc_on_before_hit`, результат — `NUMBER`, сила хита).

```cpp
subscribe("npc_on_before_hit", [](const gwp::EventView& e) {
    // Результат общий для всех подписчиков: читаем текущую силу, а не аргумент 1 -
    // другой обработчик мог её уже изменить или отменить хит (тогда там false, а не число).
    if (e.result().type() == GWP_T_BOOL)
        return; // хит уже отменён (false) или возвращён к исходной силе (true): не вмешиваемся
    const double power = e.result_number(e.number(1));
    if (power < 0.05)
        e.set_result(false);              // false - движок отменит хит целиком
    else
        e.set_result_number(power * 0.5); // число - новая сила хита
    // e.set_result(power * 0.5) не скомпилируется: числа в set_result запрещены (иначе стало бы true)
});
```

## Свои события: объявление и отправка

```c
GwpResult event_declare(const GwpPlugin* self, const char* name, uint32_t flags);
GwpResult event_emit(const GwpPlugin* self, GwpEventId id, uint32_t argc, const GwpValue* argv, GwpValue* result);
```

`event_declare` объявляет событие, которое принадлежит плагину. Объявление нужно, чтобы шина знала, что событие существует: подписка из Lua и отправка **необъявленного** события работают, но движок один раз пишет в лог предупреждение:

```
~ [events] Lua: subscription of undeclared event 'my_addon_on_something' (declare it: axr_main intercepts, event_bus.declare, event_declare)
```

Скриптовые события объявлены в таблице `intercepts` в `axr_main.script`, встроенные события движка объявлены самим движком.

Объявить событие сразу со схемой аргументов — `event_declare_ex`, см. "[Схема аргументов](#схема-аргументов)".

`flags` — флаги события, сейчас один: `GWP_EVENT_HAS_RESULT` (у события есть результат). Сейчас флаг только информационный: он сохраняется в реестре событий, но на рассылку не влияет. Результат у события есть, только если отправитель передал в `event_emit` указатель `result`.

| `event_declare` возвращает | Когда |
|---|---|
| `GWP_OK` | событие объявлено (повторное объявление тоже `GWP_OK`, флаги добавляются) |
| `GWP_ERROR_INVALID_ARGUMENT` | пустое или слишком длинное имя; в `flags` бит, кроме `GWP_EVENT_HAS_RESULT` (флаг более новой версии API: движок его не знает и отказывает, а не игнорирует молча) |
| `GWP_ERROR_NOT_MAIN_THREAD` | вызов не с главного потока |

`event_emit` отправляет событие всем подписчикам, Lua и плагинам, синхронно. `result` может быть `NULL`. Обработчики плагинов получают такую отправку с `GwpEvent::flags == 0`.

| `event_emit` возвращает | Когда |
|---|---|
| `GWP_OK` | событие разослано (или у него нет подписчиков) |
| `GWP_ERROR_INVALID_ARGUMENT` | id равен 0; `argc > 0` и `argv == NULL`; аргумент или результат не прошёл проверку (`reserved != 0`, неизвестный тип, строка или массив без данных, строка длиннее 1 МиБ, слишком длинный или глубокий массив, больше 65 536 значений или 16 МиБ строк в одном значении — см. "[Значения GwpValue](#значения-gwpvalue)"). Событие не рассылается, причина пишется в лог |
| `GWP_ERROR_NOT_FOUND` | id, которого `event_id` в этом запуске не выдавал |
| `GWP_ERROR_INVALID_STATE` | вложенные отправки глубже 32 уровней: рассылка пропущена (см. "[Порядок вызова](#порядок-вызова-вложенные-события-подписка-во-время-рассылки)") |
| `GWP_ERROR_NOT_MAIN_THREAD` | вызов не с главного потока; событие не рассылается |

Сравнивайте результат с `GWP_OK`, а не с конкретным кодом ошибки: в следующих версиях могут появиться новые коды.

Перед тем как собирать дорогие аргументы, можно спросить, слушает ли кто-нибудь событие:

```c
int event_has_subscribers(GwpEventId id); // 1 - есть Lua- или нативный подписчик (в том числе в режиме пачек), 0 - нет
```

Фильтры подписчиков (`GWP_SUBSCRIBE_OBJECT`, `throttle_ms`) здесь не учитываются: `1` значит «кто-то подписан», а сама отправка всё равно может их пропустить (событие другого объекта, интервал троттлинга ещё не прошёл).

```cpp
// Аргументы собираем, только если событие кому-то нужно: перебор объектов уровня - дорогая работа.
// GWP_API_HAS: функция добавлена в конец таблицы, на старом движке её нет - тогда просто отправляем всегда.
if (!GWP_API_HAS(api, event_has_subscribers) || api->event_has_subscribers(g_zone_enter))
{
    // ... собрать аргументы и вызвать event_emit ...
}
```

Ответ верен только на момент вызова: обработчик другого события может подписаться позже. Для неизвестного или нулевого id и вне главного потока — 0.

Строки в `argv` движок не копирует: они должны жить до возврата из `event_emit` (локальный буфер или `std::string` на время вызова подходят).

Имена своих событий начинайте с id аддона, чтобы не пересечься с другими: `my_addon_on_zone_enter`.

Пример: плагин объявляет событие «актор вошёл в зону» и отправляет его.

```cpp
namespace
{
GwpEventId g_zone_enter = GWP_INVALID_EVENT_ID; // id нашего события; получаем один раз при загрузке
}

GWP_PLUGIN_INIT
{
    // ... проверка версии и заполнение out ...

    // Объявляем событие: теперь подписка на него из Lua не даёт предупреждения в логе.
    // flags = 0: у события нет результата.
    if (api->event_declare(self, "my_addon_on_zone_enter", 0) != GWP_OK)
        return GWP_ERROR;

    // Имя -> id один раз. id не меняется до выхода из игры, отправлять будем по нему.
    g_zone_enter = api->event_id("my_addon_on_zone_enter");
    return GWP_OK;
}

// Где-то в логике плагина (на главном потоке, например в обработчике level_on_frame):
void notify_zone_enter(const GwpEngineApi* api, const GwpPlugin* self, GwpObjectId actor, const char* zone_name)
{
    // Аргументы собираем помощником gwp::Value. Строку движок не копирует:
    // zone_name должна жить до возврата из event_emit - здесь это так.
    const GwpValue args[] = {
        gwp::Value::object(actor),      // Lua получит game_object актора
        gwp::Value::string(zone_name),  // Lua получит строку
    };
    // Рассылка синхронная: когда event_emit вернётся, все подписчики уже отработали.
    // result = nullptr: у события нет результата.
    api->event_emit(self, g_zone_enter, 2, args, nullptr);
}
```

Подписка на это событие из Lua ничем не отличается от подписки на скриптовое:

```lua
-- Функция-обработчик: аргументы приходят в том же порядке, в каком плагин положил их в argv.
local function on_zone_enter(actor, zone_name)
  -- actor - game_object (или nil, если объект уже не онлайн), zone_name - строка
  utils.debug("actor entered zone %s", zone_name)
end

function on_game_start()
  -- RegisterScriptCallback - обёртка над event_bus.subscribe, та же шина
  RegisterScriptCallback("my_addon_on_zone_enter", on_zone_enter)
end
```

Пример: своё событие с результатом, которое другие подписчики могут «запретить».

```cpp
// При загрузке: объявляем событие с результатом.
api->event_declare(self, "my_addon_on_before_teleport", GWP_EVENT_HAS_RESULT);
g_before_teleport = api->event_id("my_addon_on_before_teleport");

// Перед телепортом:
bool can_teleport(const GwpEngineApi* api, const GwpPlugin* self, GwpObjectId who)
{
    const GwpValue args[] = { gwp::Value::object(who) };   // кого телепортируем
    GwpValue result = gwp::Value::boolean(true);           // по умолчанию телепорт разрешён
    // Плагины увидят &result как event->result; Lua-обработчики - последним аргументом {ret_value = true}.
    api->event_emit(self, g_before_teleport, 1, args, &result);
    // После рассылки в result - итоговое значение: false, если кто-то запретил.
    return !(result.type == GWP_T_BOOL && result.u.b == 0);
}
```

```lua
-- Lua-подписчик события с результатом: таблица флагов приходит последним аргументом.
local function on_before_teleport(who, flags)
  -- who - game_object (или nil, если объект не онлайн); db.actor - game_object актора
  if who and db.actor and who:id() == db.actor:id() then
    flags.ret_value = false -- запрещаем телепорт актора; плагин прочитает false из result
  end
end
RegisterScriptCallback("my_addon_on_before_teleport", on_before_teleport)
```

## Схема аргументов

Схема — строка, которая описывает аргументы события: по одному коду на аргумент, в порядке аргументов. Например, `oNvo?I` у `actor_on_hit_callback`: объект, число, вектор, объект или `nil`, целое. Схемы всех известных событий — в колонке «Схема» на странице "[Список событий](../events_list/)".

| Код | Какой `GwpValue` подходит |
|---|---|
| `b` | `GWP_T_BOOL` |
| `I` | целое: `GWP_T_INT` или `GWP_T_NUMBER` без дробной части (числа из Lua всегда `GWP_T_NUMBER`) |
| `N` | число: `GWP_T_NUMBER` или `GWP_T_INT` |
| `s` | `GWP_T_STRING` |
| `v` | `GWP_T_VEC3` |
| `o` | `GWP_T_OBJECT` |
| `O` | `GWP_T_SERVER_OBJECT` |
| `t` | Lua-таблица или userdata: `GWP_T_LUA_REF` или `GWP_T_ARRAY` (таблица с ключами `1..n` приходит массивом) |
| `*` | любой тип, в том числе `GWP_T_NIL` и отсутствующий аргумент |
| `?` после кода | аргумент может быть `GWP_T_NIL` или отсутствовать |

Пустая строка `""` — у события нет аргументов. Отсутствие схемы (`NULL` в C, `nil` в Lua) — схема не задана, проверки нет.

Что важно знать:

- **Схема описывает то, что получает плагин**, то есть аргументы в виде `GwpValue`. Таблица флагов события с результатом в схему не входит: плагину она аргументом не передаётся (см. "[Результат события](#результат-события)"). Если у события есть [Lua-адаптер](#lua-адаптер-аргументов), Lua-подписчики могут получать другие аргументы — схема описывает исходные.
- **Кто задаёт схему.** Схемы встроенных событий задаёт движок. Схемы скриптовых событий — значения в таблице `intercepts` в `axr_main.script` (`npc_on_use = "oo?"`), скрипт объявляет их через `event_bus.declare(name, schema)`. Своё событие плагин объявляет со схемой через `event_declare_ex`.
- **Первая схема остаётся.** Если событие объявляют второй раз с другой схемой, новая схема игнорируется, а в лог один раз пишется `~ [events] <кто>: schema '<новая>' of '<имя>' ignored, the event already has '<старая>'`. Повторное объявление той же схемы — не ошибка. Неправильная строка схемы не принимается: из Lua — с сообщением `! [events] Lua: invalid schema ...`, из плагина `event_declare_ex` возвращает `GWP_ERROR_INVALID_ARGUMENT`.
- **Проверка.** Консольная команда `gw_event_schema_check` включает сверку каждой отправки события со схемой: `auto` (по умолчанию) — включена, только если игра запущена с ключом `-addon_debug`; `1` / `on` — включена всегда; `0` — выключена. Значение не сохраняется между запусками. Проверяется отправка из Lua, из движка и из плагинов: число аргументов (лишние аргументы — ошибка, недостающие допустимы только на местах с `?` и `*`) и тип каждого. При несовпадении движок пишет в лог **одно** предупреждение на событие с фактическими аргументами (`sent from Lua` — отправка из Lua, `sent from engine` — из движка, `sent from plugin:<id>` — из плагина):

```
~ [events] 'npc_on_death_callback' sent from Lua: arguments (server object 1234, nil) do not match the schema 'oo?'
```

- **Проверка ничего не запрещает.** Событие с несовпавшими аргументами рассылается как есть. Поэтому обработчик всё равно проверяет типы (`gwp::EventView` делает это сам). Предупреждение о несовпадении аргументов пишется один раз на событие до перезапуска игры. Сообщение о конфликте схем считается отдельно (тоже один раз на событие) и это предупреждение не отключает.

### Схема в плагине: event_declare_ex и event_schema

```c
GwpResult   event_declare_ex(const GwpPlugin* self, const char* name, const char* schema, uint32_t flags);
const char* event_schema(GwpEventId id);
```

`event_declare_ex` — `event_declare` со схемой: объявляет событие, добавляет флаги (`GWP_EVENT_HAS_RESULT`) и задаёт схему. `schema == NULL` — объявить без схемы (как `event_declare`).

| `event_declare_ex` возвращает | Когда |
|---|---|
| `GWP_OK` | событие объявлено; схема задана или уже была (другая схема при этом игнорируется с предупреждением в логе) |
| `GWP_ERROR_INVALID_ARGUMENT` | пустое или слишком длинное имя, неправильная строка схемы; событие при этом не объявляется |
| `GWP_ERROR_NOT_MAIN_THREAD` | вызов не с главного потока |

`event_schema` возвращает схему события по id: `""` — у события нет аргументов, `NULL` — схемы нет (а также для неизвестного id и при вызове не с главного потока). Строка живёт, пока запущена игра.

Обе функции добавлены в конец таблицы `GwpEngineApi`, после `event_subscribe_ex`. Проверяйте наличие через `GWP_API_HAS(api, event_declare_ex)` и `GWP_API_HAS(api, event_schema)` (см. "[Версии и совместимость](../versioning/)"). У `gwp::Plugin` своих методов для схем нет — вызывайте функции через `api()`.

Пример: плагин объявляет своё событие со схемой и перед разбором аргументов чужого события проверяет, что его схема та, на которую рассчитан код.

```cpp
#include <gwp/gwp.hpp>

#include <cstring> // std::strcmp

GWP_PLUGIN_INIT
{
    // ... проверка версии и заполнение out, подписка on_script_start на engine_on_script_start ...

    // Своё событие my_addon_on_zone_enter(actor, zone_name): объект и строка.
    // На движке без event_declare_ex (старая версия) объявляем без схемы - событие работает так же,
    // просто движок не сможет проверить аргументы.
    if (GWP_API_HAS(api, event_declare_ex))
    {
        // "os": аргумент 0 - game_object (GWP_T_OBJECT), аргумент 1 - строка (GWP_T_STRING).
        // Неправильная строка схемы (например, "ox") вернёт GWP_ERROR_INVALID_ARGUMENT.
        if (api->event_declare_ex(self, "my_addon_on_zone_enter", "os", 0) != GWP_OK)
            return GWP_ERROR;
    }
    else if (api->event_declare(self, "my_addon_on_zone_enter", 0) != GWP_OK)
    {
        return GWP_ERROR;
    }

    // Чужое событие: разбор аргументов в нашем обработчике рассчитан на схему "oNvo?I"
    // (npc_on_hit_callback). Если схему поменяют, лучше узнать об этом из лога, чем читать не те аргументы.
    // Скриптовые схемы объявляет axr_main.script, то есть после загрузки Lua, а не во время
    // gwp_plugin_init - поэтому проверяем позже, например в обработчике engine_on_script_start.
    return GWP_OK;
}

// Обработчик engine_on_script_start: axr_main.script уже загружен, схемы скриптовых событий объявлены.
void GWP_CALL on_script_start(void* user, const GwpEvent* /*event*/)
{
    auto* state = static_cast<PluginState*>(user);
    if (!GWP_API_HAS(state->api, event_schema))
        return; // старый движок: схем нет, проверять нечего

    // event_id регистрирует имя, если его ещё нет; схема - NULL, если событие объявлено без неё.
    const char* schema = state->api->event_schema(state->api->event_id("npc_on_hit_callback"));
    if (!schema || std::strcmp(schema, "oNvo?I") != 0)
        state->log.warn("npc_on_hit_callback: schema is '{}', the handler expects 'oNvo?I'", schema ? schema : "(none)");
}
```

### Схема в Lua: event_bus.declare и event_bus.schema

```lua
-- Объявление события со схемой: второй аргумент необязателен.
-- "Os" - серверный объект и строка. Неправильная строка схемы пишет в лог
-- "! [events] Lua: invalid schema ...", событие при этом всё равно объявляется, но без схемы.
event_bus.declare("my_addon_on_squad_arrived", "Os")

-- Схема события: строка ("" - нет аргументов) или nil, если схема не задана.
local schema = event_bus.schema("npc_on_use") -- "oo?" (из intercepts в axr_main.script)
if schema ~= "oo?" then
  utils.debug("npc_on_use schema changed: %s", tostring(schema))
end
```

## Источник события: Lua или движок

На этапе B логика перенесена из Lua в движок: события объектов (`actor_on_*`, `npc_on_*`, `monster_on_*`, `physic_object_on_*`, `heli_on_hit_callback`, `on_key_*`, `level_input_on_key_press`, `on_before_item_use`, события жизненного цикла актора), которые раньше отправляли Lua-биндеры через `SendScriptCallback`, отправляет сам движок из C++ — в тех местах, где он вызывает Lua-колбэк биндера. Для подписчиков имя события не меняется.

События поделены на **группы**, группы переводятся на движок по очереди:

| Группа | События |
|---|---|
| `actor` | колбэки актора: `actor_on_hit_callback`, `actor_on_before_death`, `actor_on_item_*`, `actor_item_to_*`, `actor_on_trade`, `actor_on_info_callback`, `on_key_press` / `_release` / `_hold`, `actor_on_weapon_*`, `actor_on_hud_animation_end`, `actor_on_torch_*`, `actor_on_*_vehicle` |
| `input` | `level_input_on_key_press`, `on_before_item_use` |
| `monster` | `monster_on_hit_callback`, `monster_on_death_callback`, `monster_on_actor_use_callback`, `monster_on_net_spawn` |
| `physic` | `physic_object_on_hit_callback`, `physic_object_on_use_callback`, `heli_on_hit_callback` |
| `npc` | `npc_on_hit_callback`, `npc_on_death_callback`, `npc_on_use`, `npc_on_item_take` / `_drop`, `npc_on_net_spawn`, `npc_on_net_destroy`, `npc_on_hear_callback` (`npc_on_update` в группу не входит, см. ниже) |
| `lifecycle` | `actor_on_init`, `actor_on_reinit`, `on_game_load`, `actor_on_net_destroy`, `actor_on_first_update`, `actor_on_update`, `actor_on_update_fast` / `_slow`, `on_level_changing` |

Точный список с группой каждого события — колонка «Источник» на странице "[Список событий](../events_list/)": «Lua; переедет в движок: группа X» или «движок (группа X)».

**Сейчас реализованы группы `actor`, `input` (итерация B-1), `monster`, `physic` (B-2) и `npc` (B-3) и `lifecycle` (B-4) — все группы этапа B**: их события отправляет движок сразу после того, как Lua-биндер отработал колбэк. В итерации B-5 строки `SendScriptCallback` этих событий удалены из биндеров (`bind_stalker`, `bind_stalker_ext`, `xr_motivator`, `bind_monster`, `bind_physic_object`, `bind_heli`, `xr_hear`, `level_input`), функция `_G.CInventory__eat` удалена из `_g.script` и движка. Биндер актора больше не ставит слоты колбэков, у которых не осталось своей Lua-логики (подбор и выброс предметов, клавиши, хиты, оружие, транспорт, инфопорции, торговля, `actor_before_death`). Слоты с собственной работой остались: `task_state`, `use_object`, `on_detach_vehicle`, `item_to_slot`, `item_to_ruck`. В B-4 перенесён жизненный цикл актора (`actor_on_init/reinit`, `on_game_load`, `actor_on_net_destroy`, `actor_on_first_update`, `actor_on_update*`, `on_level_changing`): первый аргумент — биндер актора, плагин получает `GWP_T_LUA_REF`, Lua-подписчики — `db.actor_binder` через Lua-адаптер; `actor_on_net_destroy` приходит до Lua-биндера; `on_level_changing` — один раз за переход. Что изменилось в B-3: `npc_on_death_callback` приходит на каждую смерть онлайн-НПС (в том числе от аномалии, вертолёта и без убийцы — `nil`), офлайн-смерть лидера фракции — отдельное событие `npc_on_death_offline`; `npc_on_hit_callback` не приходит при смерти с костью `"from_death_callback"`; `npc_on_net_destroy` приходит до Lua-биндера; `npc_on_hear_callback` плагину отдаёт тип звука числом (маска `snd_type`), Lua-подписчикам — строкой через Lua-адаптер. `npc_on_update` ни в одну группу не входит: его отправляет движок на фазе колбэка биндера (этап D, W3-2; с 2026-10-28 гейт включён всегда, консольная переменная `npc_perf_motivator_native_gate` удалена), и Lua свою отправку при этом пропускает (запасной путь Lua отправляет сам); плагин вторым аргументом получает `GWP_T_LUA_REF`, Lua-подписчики — `db.storage[id]` через Lua-адаптер. `gw_event_engine_sources` на него не влияет, отправка из Lua не отбрасывается. Что изменилось в B-2: `monster_on_hit_callback` не приходит при смерти с костью `"from_death_callback"` (смерть — это `monster_on_death_callback`), `monster_on_death_callback` приходит и без убийцы (`nil`), `monster_on_actor_use_callback` — для любого мёртвого монстра, `physic_object_on_*` — для всех физобъектов, `heli_on_hit_callback` — со всеми аргументами (импульс и тип хита вместо `nil`). Что изменилось для подписчиков в B-1: `actor_on_weapon_jammed` приходит с оружием (раньше — с актором), `on_before_item_use` приходит до применения предмета и `false` его отменяет, `actor_on_weapon_no_ammo`, `actor_on_hud_animation_end` и `actor_on_torch_enabled/disabled` теперь приходят, `actor_on_before_death` отправляет движок и сам завершает смерть. Числа из движка приходят как `GWP_T_INT`, а не `GWP_T_NUMBER` (схема `I` принимает оба).

**Что меняется, когда группа реализована.** Группа **активна**, если она реализована в этой сборке движка и включена консольной командой `gw_event_engine_sources`. Событие активной группы отправляет движок. Если то же событие отправляют из Lua (`SendScriptCallback`, `event_bus.emit`) — это двойная рассылка: сторонний скрипт (аддон, старый мод) отправляет чужое имя. Скрипты самого GW после B-5 такие события не отправляют. Такая отправка **отбрасывается** (подписчики её не получают). Без ключа `-addon_debug` — молча; с ключом в лог один раз на событие пишется:

```
~ [events] Lua emit of engine-sourced event '<имя>' dropped (the engine sends it; console gw_event_engine_sources disables engine groups)
```

и следом печатается стек Lua — по нему видно, какой скрипт отправил событие. Отправка из плагина (`event_emit`) не отбрасывается.

**Команда `gw_event_engine_sources`** — диагностика, значение не сохраняется между запусками:

| Значение | Что делает |
|---|---|
| `all` (по умолчанию) | все реализованные группы активны |
| `none` | ни одна группа не активна: движок не отправляет события этих групп, отправка из стороннего Lua-скрипта снова проходит. Скрипты GW эти события больше не отправляют, поэтому подписчики их не получают |
| список групп через запятую, например `actor,npc` | активны только перечисленные (из реализованных) |

Без аргумента команда показывает текущее значение и список реализованных групп, например `all (implemented: all)`. Неизвестное имя группы — ошибка `! [events] gw_event_engine_sources: unknown group '<имя>' ...`, значение при этом не меняется.

Строки `SendScriptCallback` в биндерах удалены в B-5, поэтому выключение группы значит «событие не приходит вообще»: подписчики его не получат. Это способ проверить, что сломается без события, а не рабочий режим и не откат на Lua (откат — только прошлой версией скриптов и движка). Одно исключение сделано ради игры: при выключенной группе `actor` актор умирает как обычно, если никто не занял слот колбэка `actor_before_death` (биндер GW его больше не ставит). Если слот занят сторонним скриптом, решение о смерти принимает этот скрипт, как было до этапа B.

## Lua-адаптер аргументов

У некоторых событий, которые отправляет движок, есть аргументы, которые существуют только в Lua: например, объект биндера актора (`actor_binder`) у `actor_on_*` или таблица `db.storage[id]`. Движок таких значений не знает и отправляет вместо них заглушку. Чтобы Lua-подписчики получали то же, что сейчас, `axr_main.script` регистрирует **адаптер** внутренней функцией шины (она в таблице `_gw_internal`, это не API для аддонов, см. "[Внутренние Lua-имена](../versioning/#внутренние-lua-имена)"):

```lua
_gw_internal.event_bus_set_lua_adapter(name, fn) -- fn = nil снимает адаптер
```

Как работает:

- Адаптер вызывается, только когда событие отправил **движок** и у события есть Lua-подписчики. Отправка из Lua и из плагина (`event_emit`) адаптер не вызывает: Lua-подписчики получают аргументы как есть. Без Lua-подписчиков движок не вызывает ни адаптер, ни Lua вообще.
- Адаптер вызывается **один раз на отправку**, до Lua-подписчиков. Он получает исходные аргументы (так же переведённые в Lua-значения, как для подписчиков) и возвращает аргументы для Lua-подписчиков: сколько вернул, столько подписчики и получат. Таблица флагов события с результатом добавляется после них, как обычно.
- Плагины получают исходные аргументы: адаптер на них не влияет. Схема и её проверка относятся к исходным аргументам.
- Если адаптер упал с ошибкой, Lua-подписчики получают исходные аргументы, а в лог один раз пишется `! [events] Lua adapter of '<имя>' failed: <ошибка>` (после повторной регистрации адаптера сообщение может появиться снова).
- Адаптеры снимаются вместе с Lua-подписками при перезапуске Lua; скрипт регистрирует их заново при загрузке.

Пример:

```lua
-- Движок отправляет actor_on_first_update(binder, delta) сам и вместо binder передаёт
-- заглушку (nil у Lua). Адаптер подставляет настоящий биндер актора, чтобы старые
-- подписчики с сигнатурой function(binder, delta) работали без изменений.
_gw_internal.event_bus_set_lua_adapter("actor_on_first_update", function(_, delta)
  -- первый аргумент движка отбрасываем, возвращаем то, что ждут Lua-подписчики
  return db.actor_binder, delta
end)
```

Все шесть групп событий объектов движок в этой сборке отправляет (см. "[Источник события](#источник-события-lua-или-движок)"), и `axr_main.script` регистрирует адаптеры: `npc_on_hear_callback` (тип звука: число от движка — имя для Lua-подписчиков), `npc_on_update` (вторым аргументом — `db.storage[id]`; работает, когда событие отправляет движок, см. выше), `actor_on_init` / `actor_on_reinit` / `on_game_load` / `actor_on_net_destroy` (первым аргументом — `db.actor_binder`) и `actor_on_first_update` / `actor_on_update` / `actor_on_update_fast` / `_slow` (`db.actor_binder` и дельта).

Звуки для `npc_on_hear_callback` движок копит (`CScriptEntity::sound_callback`), только пока у события есть подписчики (Lua или плагины) или у НПС стоит Lua-колбэк звука. Пока звуки взводит натив плагина `gw_npc` (переключателя больше нет, с загруженным плагином это всегда так), `xr_danger.script` снимает свою Lua-подписку на это событие: без Lua-подписчиков шина не зовёт ни Lua, ни адаптер имени звука.

## Порядок вызова, вложенные события, подписка во время рассылки

**Порядок вызова подписчиков.** При любой отправке — из Lua, движка или плагина — сначала вызываются Lua-подписчики, затем плагины; этот порядок сохраняется. Внутри каждого вида порядок задаёт приоритет подписки: `GwpSubscribeOptions::priority` у плагинов (см. "[Приоритет подписчиков](#приоритет-подписчиков-priority)"), `{priority = N}` у Lua — больше раньше, равные в порядке подписки. Подписки с одинаковым приоритетом (по умолчанию у всех `0`) от разных плагинов идут в порядке подписки, а он зависит от порядка загрузки плагинов — не стройте на нём логику; если порядок важен, задайте приоритет явно.

**Вложенные события разрешены.** Обработчик может отправить другое событие или то же самое. Скрипты делают так постоянно: например, `squad_on_switched_to_online` отправляется изнутри обработчика `squad_on_update`. Общая глубина вложенности всех событий ограничена **32** уровнями — защита от бесконечной рекурсии. Более глубокая рассылка пропускается с сообщением в логе:

```
! [events] event 'my_addon_on_something': nested emits deeper than 32, dispatch skipped
```

**Подписка и отписка во время рассылки** безопасны:

- подписка, сделанная во время рассылки события, начинает действовать со **следующей** рассылки этого события (на своё место по приоритету она встаёт после конца текущей рассылки);
- снятая подписка больше не вызывается, в том числе в текущей рассылке, если до неё ещё не дошла очередь.

Пример: одноразовый обработчик, который отписывается сам.

```cpp
struct OneShot
{
    const GwpEngineApi* api = nullptr;
    const GwpPlugin* self = nullptr;
    GwpSubscriptionId sub = GWP_INVALID_SUBSCRIPTION_ID; // id своей подписки, чтобы снять её из обработчика
};
OneShot g_first_update;

// actor_on_first_update: нужно только первое срабатывание после загрузки.
void GWP_CALL on_first_update(void* user, const GwpEvent* /*event*/)
{
    auto* s = static_cast<OneShot*>(user);
    // ... разовая работа ...
    // Отписка из собственного обработчика безопасна: шина не ломает текущую рассылку.
    s->api->event_unsubscribe(s->self, s->sub);
    s->sub = GWP_INVALID_SUBSCRIPTION_ID; // помечаем, что подписки больше нет
}

// Подписка (например, в обработчике alife_on_load):
g_first_update.sub = api->event_subscribe(self, "actor_on_first_update", &on_first_update, &g_first_update);
```

## Потоки

Шина работает **только на главном потоке**:

- все обработчики вызываются на главном потоке;
- функции группы `events` вызываются только с главного потока. Вызов с другого потока ничего не делает: функции возвращают 0 или `GWP_ERROR_NOT_MAIN_THREAD`, в лог пишется `! [plugin:<id>] event_emit called outside the main thread, ignored` (с именем вызванной функции; `event_schema` возвращает `NULL`, а `event_has_subscribers` — `0` без сообщения).
- движок тоже отправляет события только из потока игровой логики: отправка с другого потока пропускается, а в лог один раз за запуск пишется `! [events] event <id> emitted outside the game logic thread, ignored (reported once)`.

Если результат работы своего потока нужно отправить событием, передайте его на главный поток (например, через свою очередь, которую разбирает обработчик `level_on_frame`) и вызывайте `event_emit` оттуда.

Методы `gwp::Value` можно вызывать с любого потока: они только заполняют структуру и движок не вызывают.

## Падение обработчика

Движок вызывает обработчики плагинов под защитой:

- **исключение C++**, вылетевшее из обработчика, перехватывается всегда, на всех платформах;
- **аппаратное исключение** (обращение по неверному адресу, деление на ноль и т.п.) перехватывается только на Windows и только если оно произошло **внутри библиотеки самого плагина**. Если под обработчиком плагина упал код движка, срабатывает обычный обработчик падений игры. Точки останова (`EXCEPTION_BREAKPOINT`) не перехватываются, поэтому отладчик работает как обычно.

Если исключение перехвачено, игра не закрывается, а плагин останавливается **целиком**, как при падении любой его функции:

- снимаются все подписки плагина на все события, а также его биндеры, колбэки движка, хуки офлайн-апдейта ALife (отряды и смарты снова получают Lua-апдейт), эвалюаторы, планировщики и экспорты;
- в общей строке хоста `<что>` — `a handler of event '<имя>'` (для обработчика пачки — `a batch handler of event '<имя>'`), в строках `[events]` и `[plugins]` про само исключение — имя события;
- в начале следующего кадра библиотека выгружается (с вызовом `on_unload`), при следующей загрузке сейва или новой игре загружается снова (не больше 2 раз за запуск игры) и получает `alife_on_start`.

Строки лога, перезапуск и команда `plugin_reload` — в "[Падение и перезапуск плагина](../../loading/#падение-и-перезапуск-плагина)".

Состояние плагина после падения может быть испорчено, поэтому рассчитывать на эту защиту нельзя: это страховка от вылета игры, а не способ обработки ошибок. На Linux и macOS аппаратные исключения не перехватываются — такое падение роняет игру. Исключения C++ ловите внутри обработчика сами: так плагин сам решает, что делать, и продолжает работать.

У плагинов на `gwp::Plugin` исключение C++ из обработчика до движка не доходит: его ловит трамплин класса, пишет `! [plugin:<id>] handler of <событие> failed: <текст>` и оставляет подписки на месте. Аппаратные исключения класс не ловит — с ними движок поступает как описано выше. См. "[Исключения в обработчиках](../plugin/#исключения-в-обработчиках)".

Ошибка в Lua-обработчике пишется в лог как `! Script callback [<имя>] failed: <текст ошибки>` и не мешает остальным подписчикам.

## Когда подписки снимаются

Подписки плагина снимает движок:

- после `on_unload` при выходе из игры — отписываться вручную в `on_unload` не нужно;
- если `gwp_plugin_init` вернул не `GWP_OK` или заголовок `GwpPluginDesc` не прошёл проверку — подписки, сделанные внутри `gwp_plugin_init`, снимаются перед выгрузкой библиотеки;
- после падения любой функции плагина (см. "[Падение обработчика](#падение-обработчика)");
- подписку с `GWP_SUBSCRIBE_OBJECT` — когда её объект уходит в офлайн (см. "[Подписка на события одного объекта](#подписка-на-события-одного-объекта-gwp_subscribe_object)").

Недоставленные записи подписки в режиме пачек при её снятии отбрасываются.

Lua-подписку с `object` движок снимает, когда объект уходит в офлайн, подписку с `once = true` — перед её первым вызовом (см. "[Lua API](#lua-api-таблица-event_bus)").

Подписки плагинов **переживают перезапуск Lua**: движок перезапускает Lua при новой игре, загрузке сейва и переходе на другой уровень (если игра запущена без ключа `-keep_lua`), но подписки плагинов остаются. Lua-подписки при перезапуске Lua снимаются вместе со старым Lua-состоянием, скрипты подписываются заново.

### Перезагрузка плагина посреди игры: plugin_on_reloaded

Консольные команды `plugin_reload` и `addon_reload` выгружают плагин и загружают его заново (см. "[Падение и перезапуск плагина](../../loading/#падение-и-перезапуск-плагина)"). Новый экземпляр подписывается в `gwp_plugin_init` / `on_init`, но если игра уже идёт, `alife_on_start` этой игры он **не получит**: событие давно прошло. Онлайн-объекты сохраняют то, что им выдал старый экземпляр, и в лог пишется `~ ... plugin '<имя>' reloaded inside a game: it got no alife_on_start of this game ...`.

Поэтому после успешной перезагрузки движок в начале кадра отправляет встроенное событие `plugin_on_reloaded(addon_id, how, level)` (схема — в "[Списке событий](../events_list/)"):

| Аргумент | Что значит |
|---|---|
| 0: `STRING` | id аддона, чей плагин перезагружен |
| 1: `STRING` | `plugin_reload` или `addon_reload` — какой командой |
| 2: `STRING` или `NIL` | имя уровня, если идёт игра; `NIL` — главное меню |

Событие получают все подписчики (другие плагины и Lua), поэтому фильтруйте по id своего аддона. Если третий аргумент не `NIL`, плагин сам заново настраивает то, что обычно делает в `alife_on_start` (обходит онлайн-объекты, перечитывает состояние).

```cpp
#include <gwp/gwp.hpp>

class MyPlugin : public gwp::Plugin
{
    GwpResult on_init() override
    {
        // Подписка из on_init нового экземпляра успевает к событию: движок шлёт его после загрузки плагина.
        subscribe("plugin_on_reloaded", [this](const gwp::EventView& e) {
            if (e.string(0) != addon_id())
                return; // перезагрузили чужой плагин - нас это не касается
            if (e.type(2) == GWP_T_NIL)
                return; // главное меню: игры нет, alife_on_start придёт как обычно
            // Игра идёт, alife_on_start этой игры мы не получим: настраиваемся сами.
            log().info("reloaded by {} on level {}, setting up again", e.string(1), e.string(2));
            setup_online_objects();
        });
        return GWP_OK;
    }

    void on_game_start(std::string_view) override { setup_online_objects(); } // обычный путь: alife_on_start

    void setup_online_objects()
    {
        // ... то, что плагин делает при старте игры: найти нужные онлайн-объекты, повесить подписки, таймеры ...
    }
};

GWP_DEFINE_PLUGIN(MyPlugin)
```

Событие добавлено вместе с шагом API, в который входит `task_async` (движок получает весь шаг целиком или ничего): на движке без него оно не приходит.

## C++-помощники: gwp::EventView и gwp::Value

Все три класса — `gwp::EventView`, `gwp::ValueView` и `gwp::Value` — в `gwp.hpp`, компилируются внутрь плагина и на совместимость с движком не влияют. Базовый класс плагина с методами `subscribe` / `subscribe_batch` описан на отдельной странице "[Класс gwp::Plugin](../plugin/)".

### gwp::EventView

Типизированное чтение аргументов внутри обработчика. Каждый метод возвращает значение по умолчанию, если индекс за пределами `argc` или у аргумента другой тип, поэтому обработчик никогда не прочитает не то поле union.

| Метод | Что возвращает |
|---|---|
| `EventView(const GwpEvent*)` | оборачивает событие; действителен только во время вызова обработчика |
| `EventView::args(argc, argv)` | статический метод, любой поток: собирает запись `GwpEvent` вокруг простого массива аргументов (например, аргументов `GwpExportFn`), чтобы читать их через `EventView`. У записи `id` — `GWP_INVALID_EVENT_ID`, имя пустое, результата нет; при `argv == nullptr` аргументов 0 |
| `name()` | имя события (`std::string_view`) |
| `size()` | число аргументов |
| `from_engine()` | `true`, если событие отправил сам движок (бит `GWP_EVENT_FLAG_ENGINE` в `flags`); `false` — Lua или плагин |
| `value(i)` | аргумент как `gwp::ValueView` (см. ниже); при `i >= size()` — отсутствующее значение. Остальные геттеры `EventView` — это геттеры `ValueView` по индексу |
| `type(i)` | тип аргумента (`GwpValueType`); `GWP_T_NIL`, если `i >= size()` |
| `number(i, fallback = 0.0)` | число из `GWP_T_NUMBER` или `GWP_T_INT` |
| `integer(i, fallback = 0)` | целое из `GWP_T_INT` или `GWP_T_NUMBER` без дробной части (по модулю меньше `9e15`) |
| `boolean(i, fallback = false)` | значение `GWP_T_BOOL` |
| `string(i)` | `std::string_view` из `GWP_T_STRING`, для других типов пустая; живёт до выхода из обработчика |
| `bytes(i)` | `std::span<const uint8_t>` из `GWP_T_BYTES`, для других типов пустой; живёт до выхода из обработчика |
| `array(i)` | `std::span<const GwpValue>` элементов `GWP_T_ARRAY` (Lua-таблица с ключами 1..n), для других типов пустой; живёт до выхода из обработчика |
| `object(i)` | id из `GWP_T_OBJECT`, иначе `GWP_INVALID_OBJECT_ID` |
| `server_object(i)` | id из `GWP_T_SERVER_OBJECT`, иначе `GWP_INVALID_OBJECT_ID` |
| `vec3(i, out)` | `true` и три координаты в `out` для `GWP_T_VEC3`; для других типов `false`, `out` не меняется |
| `has_result()` | есть ли у события результат |
| `result_bool(fallback = true)` | текущий результат, если он `GWP_T_BOOL`, иначе `fallback` |
| `set_result(bool)` | записать результат `GWP_T_BOOL`; без результата ничего не делает |
| `result_number(fallback = 0.0)` | текущий результат, если он `GWP_T_NUMBER` или `GWP_T_INT`, иначе `fallback` (сила хита в `npc_on_before_hit` / `monster_on_before_hit`) |
| `result()` | текущий результат как `gwp::ValueView`; без результата — пустой |
| `set_result_number(double)` | записать результат `GWP_T_NUMBER`; без результата ничего не делает. `set_result(0.5)` не компилируется: числа в `set_result` запрещены, иначе `0.5` молча стало бы `true` |
| `set_result_value(const GwpValue&)` | записать любое значение; строка, байты или массив должны жить до конца рассылки (литерал, поле плагина): движок читает результат после возврата из обработчика |

```cpp
// npc_on_hear_callback(obj, who_id, sound_type, distance_sq, power, position) - пример разбора
// аргументов разных типов через EventView.
void GWP_CALL on_hear(void* user, const GwpEvent* raw)
{
    const gwp::EventView event(raw);

    const GwpObjectId listener = event.object(0);   // game_object -> id; GWP_INVALID_OBJECT_ID, если там не объект
    const int64_t who = event.integer(1, -1);       // id источника: движок отправляет INT, integer() читает и INT, и NUMBER
    const int64_t kind = event.integer(2);          // тип звука: битовая маска GWP_SOUND_*; имя ("WPN_shoot") получают только Lua-подписчики
    const double power = event.number(4);           // сила звука

    float pos[3];                                   // координаты источника звука
    if (!event.vec3(5, pos))                        // false - аргумент не vector: не трогаем pos
        return;

    // ... логика плагина ...
    (void)user; (void)listener; (void)who; (void)kind; (void)power;
}
```

Тип звука в аргументе 2 события `npc_on_hear_callback` — битовая маска движка (`ESoundTypes`, тот же `snd_type`, что у Lua-колбэков слуха). В маске один бит источника (`WEAPON`, `ITEM`, `MONSTER`, `ANOMALY`, `WORLD`) и биты, уточняющие звук; составной тип — их OR: попадание пули — `GWP_SOUND_WEAPON | GWP_SOUND_BULLET_HIT`. Lua получает имя звука через `xr_hear.get_sound_type` — цепочку проверок по приоритету (маска с `SHOOTING` и `BULLET_HIT` даёт `"WPN_shoot"`, а не `"WPN_hit"`). Плагину, которому нужны те же имена, придётся повторить этот порядок.

| Константа | Значение | Константа | Значение |
|---|---|---|---|
| `GWP_SOUND_WEAPON` | `0x80000000` | `GWP_SOUND_RECHARGING` | `0x00040000` |
| `GWP_SOUND_ITEM` | `0x40000000` | `GWP_SOUND_DYING` | `0x00020000` |
| `GWP_SOUND_MONSTER` | `0x20000000` | `GWP_SOUND_INJURING` | `0x00010000` |
| `GWP_SOUND_ANOMALY` | `0x10000000` | `GWP_SOUND_STEP` | `0x00008000` |
| `GWP_SOUND_WORLD` | `0x08000000` | `GWP_SOUND_TALKING` | `0x00004000` |
| `GWP_SOUND_PICKING_UP` | `0x04000000` | `GWP_SOUND_ATTACKING` | `0x00002000` |
| `GWP_SOUND_DROPPING` | `0x02000000` | `GWP_SOUND_EATING` | `0x00001000` |
| `GWP_SOUND_HIDING` | `0x01000000` | `GWP_SOUND_IDLE` | `0x00000800` |
| `GWP_SOUND_TAKING` | `0x00800000` | `GWP_SOUND_OBJECT_BREAKING` | `0x00000400` |
| `GWP_SOUND_USING` | `0x00400000` | `GWP_SOUND_OBJECT_COLLIDING` | `0x00000200` |
| `GWP_SOUND_SHOOTING` | `0x00200000` | `GWP_SOUND_OBJECT_EXPLODING` | `0x00000100` |
| `GWP_SOUND_EMPTY_CLICKING` | `0x00100000` | `GWP_SOUND_AMBIENT` | `0x00000080` |
| `GWP_SOUND_BULLET_HIT` | `0x00080000` | | |

```cpp
// Проверка битов маски: это попадание пули из оружия?
const uint32_t mask = static_cast<uint32_t>(event.integer(2)); // аргумент 2 - маска типа звука
const bool is_weapon = (mask & GWP_SOUND_WEAPON) != 0;          // звук от оружия (бит источника)
const bool is_hit = (mask & GWP_SOUND_BULLET_HIT) != 0;         // попадание пули (уточняющий бит)
if (is_weapon && is_hit)
{
    // НПС услышал попадание пули рядом: например, переключить его в тревогу
}
```

### gwp::ValueView

Типизированное чтение одного `GwpValue`: аргумента события или экспорта, элемента массива `GWP_T_ARRAY`, результата события, значения `data_get`. Как и у `EventView`, каждый геттер возвращает запасное значение, если значения нет (`nullptr`) или у него другой тип; тип, неизвестный заголовку, читается как отсутствующее значение. Все методы можно вызывать с любого потока; строки, байты и элементы живут, пока живёт само значение.

| Метод | Что возвращает |
|---|---|
| `ValueView(const GwpValue* value = nullptr)` | оборачивает значение; `nullptr` — отсутствующее значение |
| `type()` | тип значения (`GwpValueType`); `GWP_T_NIL`, если значения нет |
| `number(fallback = 0.0)` | число из `GWP_T_NUMBER` или `GWP_T_INT` |
| `integer(fallback = 0)` | целое из `GWP_T_INT` или `GWP_T_NUMBER` без дробной части (по модулю меньше `9e15`) |
| `boolean(fallback = false)` | значение `GWP_T_BOOL` |
| `string()` | `std::string_view` из `GWP_T_STRING`, для других типов пустая |
| `bytes()` | `std::span<const uint8_t>` из `GWP_T_BYTES`, для других типов пустой |
| `object()`, `server_object()` | id из `GWP_T_OBJECT` / `GWP_T_SERVER_OBJECT`, иначе `GWP_INVALID_OBJECT_ID` |
| `vec3(out)` | `true` и три координаты в `out` для `GWP_T_VEC3`; для других типов `false`, `out` не меняется |
| `is_array()` | `true` для `GWP_T_ARRAY` |
| `array()` | `std::span<const GwpValue>` элементов массива, для других типов пустой |
| `size()` | число элементов массива; `0` для других типов |
| `item(i)` | элемент массива как `ValueView`, нумерация с нуля: `item(0)` — это `t[1]` в Lua; за пределами массива — отсутствующее значение |
| `raw()` | обёрнутый `const GwpValue*` (`nullptr`, если значения нет) |

Пример: Lua-скрипт отправляет событие `my_addon_on_scores` с таблицей `{10, 20, 30}`, плагин складывает числа.

```cpp
// Внутри on_init класса-наследника gwp::Plugin аддона my_addon.
subscribe("my_addon_on_scores", [this](const gwp::EventView& e) {
    // Первый аргумент как ValueView. Lua-таблица с ключами ровно 1..n приходит как GWP_T_ARRAY.
    const gwp::ValueView list = e.value(0);
    if (!list.is_array()) // не массив (nil, число, таблица с другими ключами) - нечего считать
        return;

    double total = 0.0;
    for (uint32_t i = 0; i < list.size(); ++i) // size() - число элементов
        total += list.item(i).number();        // item(0) - это t[1]; не число - запасное 0.0

    log().info("scores total {}", total);
    // в логе: * [plugin:my_addon] scores total 60
});
```

### gwp::Value

Сборка аргументов для `event_emit`. Все методы статические, их можно вызывать с любого потока.

| Метод | Результат |
|---|---|
| `Value::nil()` | `GWP_T_NIL` |
| `Value::boolean(bool)` | `GWP_T_BOOL` |
| `Value::integer(int64_t)` | `GWP_T_INT` (Lua получит число) |
| `Value::number(double)` | `GWP_T_NUMBER` |
| `Value::string(std::string_view)` | `GWP_T_STRING`; текст **не копируется**, он должен жить до возврата из `event_emit` |
| `Value::vec3(x, y, z)` | `GWP_T_VEC3` |
| `Value::object(id)` | `GWP_T_OBJECT` (Lua получит `game_object` или `nil`) |
| `Value::server_object(id)` | `GWP_T_SERVER_OBJECT` (Lua получит серверный объект или `nil`) |
| `Value::bytes(data, size)` | `GWP_T_BYTES` (Lua получит строку с этими байтами); байты **не копируются**, они должны жить до конца вызова |
| `Value::array(items)` | `GWP_T_ARRAY` из `std::span<const GwpValue>` (Lua получит таблицу `1..n`); элементы **не копируются**, они должны жить до конца вызова; элемент сам может быть массивом, вложенность — до 8 уровней |

```cpp
std::string text = "anomaly"; // строка живёт до конца функции - дольше, чем вызов event_emit
const GwpValue args[] = {
    gwp::Value::object(npc_id),            // кто
    gwp::Value::number(12.5),              // сколько
    gwp::Value::string(text),              // string_view на text: не копируется, text должен жить во время вызова
    gwp::Value::vec3(pos[0], pos[1], pos[2]), // где
};
api->event_emit(self, my_event_id, 4, args, nullptr); // 4 = число элементов args
```

## Lua API: таблица event_bus

Движок создаёт глобальную таблицу `event_bus` в каждом новом Lua-состоянии до загрузки скриптов. Обычно скрипты пользуются обёртками `RegisterScriptCallback` / `UnregisterScriptCallback` / `SendScriptCallback` из `_g.script`, но функции можно вызывать и напрямую.

| Функция | Что делает |
|---|---|
| `event_bus.declare(name [, schema])` | объявляет событие; строка `schema` — его схема аргументов (см. "[Схема аргументов](#схема-аргументов)"). `axr_main.script` объявляет так все имена из своей таблицы `intercepts` со схемами из неё |
| `event_bus.schema(name)` | схема события: строка (`""` — нет аргументов) или `nil`, если схема не задана или шина такого события не знает. Имя не регистрируется (как и в `has_subscribers` и `unsubscribe(name, handler)`): имена, собранные на лету, не копятся в шине |
| `event_bus.subscribe(name, handler [, options])` | подписывает `handler`: функцию или таблицу/userdata с методом, названным как событие (вызывается как `handler[name](handler, ...)`). Возвращает **id подписки** (число) или `nil`, если подписка не создана (неверное имя или `handler`, объект не онлайн). `options` — число `throttle_ms` или таблица, см. ниже |
| `event_bus.unsubscribe(id)` | снимает подписку по id, который вернул `subscribe`. Возвращает `true`, если подписка была и снята |
| `event_bus.unsubscribe(name, handler)` | снимает **все** подписки `handler` на событие `name`, с любым `object` (прежний способ, им пользуется `UnregisterScriptCallback`). Возвращает `true`, если хоть одна подписка была и снята |
| `event_bus.emit(name, ...)` | синхронно рассылает событие всем подписчикам, Lua и плагинам. Событие, которое сейчас отправляет движок, отбрасывается (см. "[Источник события](#источник-события-lua-или-движок)") |
| `event_bus.has_subscribers(name)` | `true`, если у события сейчас есть хоть один подписчик, Lua или плагин (как `event_has_subscribers` у плагинов). Фильтры подписок (`object`, `throttle_ms`) не учитываются: `true` не значит, что конкретная рассылка до кого-то дойдёт |
| `event_bus.list()` | таблица всех событий, которые знает шина (массив в порядке id): у каждого `name`, `declared` (объявлено ли), `schema` (строка или `nil`), `lua_subscribers`, `native_subscribers` (подписки плагинов, пачки входят), `batch_subscribers`, `builtin` (встроенное событие движка), `engine` (событие сейчас отправляет движок, этап B), `emits` (сколько раз отправлено с запуска игры). Те же данные, что у консольной команды `event_list` |

**Опции подписки.** Третий аргумент `subscribe`:

| Значение | Что значит |
|---|---|
| нет, `nil`, `0` | вызывать на каждую рассылку |
| число `N > 0` | `throttle_ms`: не чаще раза в `N` мс по `time_global` (пропущенные рассылки теряются, интервал — на подписку) |
| таблица `{throttle_ms = N, object = obj, once = true, priority = N}` | любые поля можно опустить. `throttle_ms` — как число выше. `object` — `game_object`, серверный объект или id: подписка получает только рассылки, где **первый аргумент** — этот объект (как `GWP_SUBSCRIBE_OBJECT` у плагинов); объект должен быть онлайн в момент подписки, иначе подписка не создаётся (`nil` и строка в логе), а когда объект уходит в офлайн, подписка снимается сама. `once = true` — подписка снимается перед первым вызовом: обработчик сработает ровно один раз. `priority` — число (дробное округляется вниз до целого, не число — `0`): порядок среди **Lua-подписчиков** события, больше — раньше, равные — в порядке подписки; плагины всё равно вызываются после всех Lua-подписчиков |

**Повторная подписка.** Подписка той же функции (того же объекта-обработчика) на то же событие с тем же `object` (или снова без `object`) **не создаёт вторую подписку**: у существующей заменяются опции (`throttle_ms`, `once`, `priority` — те, что переданы сейчас; не переданные сбрасываются) и возвращается тот же id; при другом `priority` подписка переезжает на новое место в порядке вызова (повторный `RegisterScriptCallback` той же функции передаёт только число и сбрасывает её приоритет в `0`). Так сделано потому, что скрипты мода вызывают `RegisterScriptCallback` повторно (например, при каждой загрузке), и обработчик не должен начать срабатывать дважды. Другой `object` (или подписка без `object` при уже существующей с `object`, и наоборот) — это **отдельная** подписка со своим id: одна функция может следить за несколькими объектами, а обычная повторная регистрация не превращает подписку `{object = npc, once = true}` в постоянную. `event_bus.unsubscribe(name, handler)` снимает их все; отдельную снимайте по её id. У плагинов: каждый вызов `event_subscribe` — отдельная подписка.

Фильтр `object` сравнивает первый аргумент **до** Lua-адаптера аргументов: у событий движка с адаптером (например, `npc_on_update`) это объект из нативных аргументов.

```lua
-- Одноразовая подписка на хит конкретного НПС: только хиты, где первый аргумент - этот npc,
-- и только первый из них. Подписка снимется сама и после хита, и если НПС уйдёт в офлайн раньше.
local function watch_first_hit(npc)
  local id = event_bus.subscribe("npc_on_hit_callback", function(victim, amount, dir, who)
    utils.debug("first hit of %s: %s", victim:name(), tostring(amount))
  end, {object = npc, once = true})
  -- id == nil: объект уже не онлайн (или неверное имя события) - подписки нет
  return id
end

-- Подписка с троттлингом и отписка по id: id удобнее, чем хранить саму функцию.
local frame_sub = event_bus.subscribe("level_on_frame", function(dt)
  -- ... логика раз в 200 мс ...
end, {throttle_ms = 200})

function stop_frame_logic()
  if frame_sub and event_bus.unsubscribe(frame_sub) then
    frame_sub = nil  -- снята; повторная отписка по тому же id вернёт false
  end
end

-- Отправлять дорогое событие, только если его кто-то слушает.
if event_bus.has_subscribers("my_addon_on_scan") then
  SendScriptCallback("my_addon_on_scan", collect_scan_results())
end

-- Список событий с подписчиками - в лог (например, из отладочной консоли).
for _, e in ipairs(event_bus.list()) do
  if e.lua_subscribers + e.native_subscribers > 0 then
    utils.debug("%s: lua %d, native %d, schema %s", e.name, e.lua_subscribers, e.native_subscribers, e.schema or "-")
  end
end
```

Служебные функции шины для скриптов GW — адаптер аргументов (`_gw_internal.event_bus_set_lua_adapter`, см. "[Lua-адаптер аргументов](#lua-адаптер-аргументов)") и проверка источника события (`_gw_internal.event_bus_is_engine_source`) — лежат не в `event_bus`, а во внутренней таблице `_gw_internal`: это не API для аддонов, имена и аргументы могут измениться в любой сборке (см. "[Внутренние Lua-имена](../versioning/#внутренние-lua-имена)").

Обёртки из `_g.script`:

| Обёртка | Вызывает |
|---|---|
| `RegisterScriptCallback(name, handler, throttle_ms)` | `axr_main.callback_set` → `event_bus.subscribe` (третий аргумент — только число; id подписки обёртка не возвращает) |
| `UnregisterScriptCallback(name, handler)` | `axr_main.callback_unset` → `event_bus.unsubscribe` |
| `SendScriptCallback(name, ...)` | `axr_main.make_callback` → `event_bus.emit`; затем, если событие объявлено в `intercepts` и в `axr_main` есть функция с таким именем, вызывает и её |

```lua
-- Подписка на встроенное событие движка из Lua: level_on_frame(dt) приходит каждый кадр
-- активного уровня без паузы; dt - время кадра в секундах.
local function on_frame(dt)
  -- ... кадровая логика скрипта ...
end

-- Обычный скриптовый обработчик: npc_on_update(npc, storage).
local function on_npc_update(npc, st)
  -- ... логика по НПС ...
end

-- Подписка объектом: у таблицы есть метод с именем события, шина вызовет tracker:alife_on_after_save(save_name).
local tracker = {}
function tracker:alife_on_after_save(save_name)
  utils.debug("saved: %s", save_name)
end

function on_game_start()
  RegisterScriptCallback("level_on_frame", on_frame)            -- функция
  RegisterScriptCallback("alife_on_after_save", tracker)        -- объект с методом
  RegisterScriptCallback("npc_on_update", on_npc_update, 1000)  -- не чаще раза в секунду на этот обработчик
end
```

## Консольные команды шины

Все команды доступны во всех сборках движка и пишут в лог игры. Значения `gw_event_schema_check`, `gw_event_engine_log` и `gw_event_engine_sources` не сохраняются между запусками.

| Команда | Что делает |
|---|---|
| `event_list` | список событий, у которых есть подписчики или которые отправлялись, см. ниже |
| `event_trace <имя> [on\|off]` | лог каждой отправки события с аргументами, см. ниже |
| `gw_event_schema_check 0\|1\|auto` | проверка аргументов по схеме, см. "[Схема аргументов](#схема-аргументов)" |
| `gw_event_engine_log 0\|1\|auto` | лог каждой отправки событий, перенесённых в движок (этап B), с аргументами: `  [events] engine emit 'имя' #номер: аргументы`. Одно событие пишется не чаще раза в 500 мс, пропущенные отправки считаются (`+N not logged`). `auto` (по умолчанию) — включено с `-addon_debug`. Встроенные события движка (`level_on_frame` и т.п.) сюда не попадают |
| `gw_event_engine_sources all\|none\|<группы>` | какие группы событий отправляет движок, см. "[Источник события](#источник-события-lua-или-движок)" |

### event_list

`event_list` печатает события, у которых есть подписчики или которые хотя бы раз отправлялись с запуска игры. Пример вывода (числа условные):

```
- [events] events with subscribers or emits: name, lua / native subscribers, who emitted it (engine = C++ of the engine or the host, lua, plugin; before any emit: the declared source), emits, schema
-   npc_on_death_callback                      9 / 1   engine              37  oo?
-   npc_on_update                             14 / 1   lua               5210  ot (batch)
-   level_on_frame                             2 / 0   engine            8120  N
-   npc_on_script_animation_end                0 / 40  engine            3738  oI
-   my_addon_ready                             0 / 1   plugin               1  -
-   opt_menu_on_accepted                       1 / 0   lua                  0  ()
-   my_addon_on_zone_enter                     1 / 0   lua+plugin           3  - (undeclared)
- [events] 140 event(s) known, 131 declared, 57 with subscribers, 51 moved to the engine (stage B)
```

| Колонка | Что значит |
|---|---|
| имя | имя события |
| `lua / native` | число Lua-подписок и подписок плагинов (подписки в режиме пачек входят в число нативных) |
| кто отправлял | кто на самом деле отправлял событие с запуска игры: `engine` — C++ движка или хоста плагинов (события этапа B, встроенные события вроде `level_on_frame`, конец скриптовой анимации, таймеры плагинов), `lua` — `event_bus.emit` / `SendScriptCallback`, `plugin` — `event_emit` плагина; несколько источников — через `+`. Пока событие ни разу не отправлялось, в колонке объявленный источник: `engine` для встроенных и активных событий этапа B, иначе `lua` |
| emits | сколько раз событие отправлено с запуска игры (из Lua, движка и плагинов; отброшенные отправки из Lua не считаются). Счётчик не сбрасывается при загрузке сейва |
| schema | схема аргументов; `()` — аргументов нет, `-` — схема не задана |

Пометки после схемы: `(batch)` — у события есть хотя бы одна подписка плагина в режиме пачек (см. "[Подписка с опциями](#подписка-с-опциями-троттлинг-и-пачки-event_subscribe_ex)"); `(trace)` — для события включён `event_trace`; `(undeclared)` — событие не объявлено: проверьте имя на опечатку или добавьте объявление.

В итоговой строке: сколько имён событий знает шина, сколько из них объявлено, у скольких есть подписчики и сколько событий этапа B сейчас отправляет движок (`moved to the engine (stage B)`; встроенные события сюда не входят).

### event_trace

`event_trace <имя>` или `event_trace <имя> on` (также `1`) включает для события лог каждой отправки, `event_trace <имя> off` (любое другое второе слово) — выключает. Команда отвечает `- [events] trace of '<имя>': on` / `off`. Трассировка работает до выключения или до выхода из игры, перезапуск Lua её не снимает. Имя может быть ещё неизвестным: шина его запомнит. Ошибка `! [events] event_trace: invalid event name '<имя>'` — только для пустого или слишком длинного имени.

Каждая отправка пишется строкой (даже если у события нет подписчиков):

```
  [events] trace 'npc_on_use' from Lua: object 4521, object 0
```

`from Lua` — отправка из Lua, `from engine` — из движка, `from plugin:<id>` — из плагина (`event_emit`). Аргументы показаны так, как их получает плагин (без таблицы флагов события с результатом). Отправка из Lua события, которое сейчас отправляет движок, отбрасывается до трассировки и в лог не попадает. Трассировка помогает найти двойную рассылку: одно и то же событие приходит и `from Lua`, и `from engine`.

Пример: включить трассировку хитов по НПС, повторить ситуацию в игре, выключить.

```
event_trace npc_on_hit_callback
event_trace npc_on_hit_callback off
```

## Функции группы

| Функция | Поток | Описание |
|---|---|---|
| `event_id(name)` | главный | id события по имени; регистрирует новое имя |
| `event_subscribe(self, name, handler, user)` | главный | подписка на событие по имени |
| `event_unsubscribe(self, subscription)` | главный | снятие своей подписки |
| `event_declare(self, name, flags)` | главный | объявление своего события |
| `event_emit(self, id, argc, argv, result)` | главный | синхронная рассылка события |
| `event_subscribe_ex(self, name, options, handler, user)` | главный | подписка с опциями: троттлинг, пачки, события одного объекта, приоритет |
| `event_declare_ex(self, name, schema, flags)` | главный | объявление своего события со схемой аргументов |
| `event_schema(id)` | главный | схема аргументов события или `NULL` |
| `event_has_subscribers(id)` | главный | 1, если у события есть Lua- или нативный подписчик; фильтры подписок (`GWP_SUBSCRIBE_OBJECT`, `throttle_ms`) не учитываются |

Первые пять функций — в таблице `GwpEngineApi` сразу после базовых функций (группа `core`), версия 0.1. Если плагин должен работать и на движке без них, проверяйте наличие через `GWP_API_HAS(api, event_emit)` (см. "[Версии и совместимость](../versioning/)"). `event_subscribe_ex` добавлена позже, в конец таблицы, после функций таймеров: её наличие проверяйте отдельно, через `GWP_API_HAS(api, event_subscribe_ex)`. `event_declare_ex` и `event_schema` добавлены ещё позже, сразу после `event_subscribe_ex`: проверяйте `GWP_API_HAS(api, event_declare_ex)` и `GWP_API_HAS(api, event_schema)`. `event_has_subscribers` добавлена после функций группы `services` (`service_get`): `GWP_API_HAS(api, event_has_subscribers)`. Поле `GwpSubscribeOptions::priority` и событие `plugin_on_reloaded` пришли с тем же шагом API, что и `task_async`: `GWP_API_HAS(api, task_async)`.

Коды ошибок функций группы:

| Функция | Ошибка | Когда |
|---|---|---|
| `event_declare`, `event_declare_ex` | `GWP_ERROR_INVALID_ARGUMENT` | неверное имя, неверная схема (`event_declare_ex`), неизвестный бит `flags` |
| `event_emit` | `GWP_ERROR_INVALID_ARGUMENT` | id 0, `argv == NULL` при `argc > 0`, неверное значение аргумента или результата |
| `event_emit` | `GWP_ERROR_NOT_FOUND` | неизвестный id |
| `event_emit` | `GWP_ERROR_INVALID_STATE` | вложенность отправок больше 32 |
| все с `GwpResult` | `GWP_ERROR_NOT_MAIN_THREAD` | вызов не с главного потока |
| `event_subscribe`, `event_subscribe_ex` | `GWP_INVALID_SUBSCRIPTION_ID` | см. таблицы возврата выше; причина пишется в лог |
