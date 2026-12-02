---
title: "Plugin API: анимации НПС"
description: "Скриптовые анимации сталкера — очередь, которую заполняет npc:addanimation(...), а проигрывает движок одну за другой. На ней держатся анимации менеджера состояний…"
sidebar:
  label: "Анимации НПС"
  order: 74
importedUpdated: 2026-11-18
---

Группа доступна с версии **0.1**.

Скриптовые анимации сталкера — очередь, которую заполняет `npc:add_animation(...)`, а проигрывает движок одну за другой. На ней держатся анимации менеджера состояний (`state_mgr_animation.script`: сесть, выпить, поговорить по рации и так далее). Конец каждой анимации Lua узнаёт из колбэка `npc:set_callback(callback.script_animation, ...)`; плагин — из события движка `npc_on_script_animation_end`.

Каждая функция вызывает тот же метод движка, что и Lua-вызов (`CScriptGameObject::add_animation` и соседние), поэтому движок делает то же, что для Lua. До вызова хост проверяет поток, хэндл плагина, класс объекта и аргументы: неверный вызов возвращает точный код ошибки (см. "[Общие правила](#общие-правила)") без ошибки скрипта `CGameObject : cannot access class member ...!` в логе.

Обёртки в `gwp::Plugin` для этой группы нет: плагин зовёт сырые функции через `api()` (см. "[Пример](#пример)").

## Общие правила

- Все функции работают только с **онлайн-сталкером** (класс `AI_STL_S`), как и Lua-методы.
- Функции, которые меняют очередь (`npc_add_animation`, `npc_add_animation_at`, `npc_clear_animations`), первым аргументом принимают `const GwpPlugin* self` — хэндл плагина из `gwp_plugin_init` (в `gwp::Plugin` — `self()`): по нему лог отклонённого вызова называет плагин. Правило общее для всего API, см. "[Изменение игры и коды ошибок](../conventions/#изменение-игры-и-коды-ошибок)".
- `npc_animation_count` и `npc_has_script_animation_callback` только читают и `self` не принимают: для объекта, который не онлайн-сталкер, и с другого потока они возвращают `-1` и `0` (с другого потока ещё и `! [npc_anim] <функция> called outside the main thread, ignored` в логе).
- Только главный поток.

Коды функций, которые меняют очередь, в порядке проверок:

| Возврат | Когда |
|---|---|
| `GWP_OK` | анимация встала в очередь / очередь очищена |
| `GWP_ERROR_NOT_MAIN_THREAD` | вызов не с главного потока; в логе — `! [plugin:<id аддона>] [npc_anim] <функция> called outside the main thread, ignored` |
| `GWP_ERROR_INVALID_ARGUMENT` | `self == NULL` (в логе — `! [npc_anim] <функция> called without the plugin handle (self), ignored`); объект онлайн, но не сталкер; `name == NULL`; для `npc_add_animation_at` — `position` или `rotation` равны `NULL` или содержат `NaN` / бесконечность |
| `GWP_ERROR_NOT_FOUND` | онлайн-объекта с таким id нет (в том числе `GWP_INVALID_OBJECT_ID`); у модели НПС нет анимации `name` |
| `GWP_ERROR_INVALID_STATE` | вызов сейчас невозможен: уровень не загружен; у НПС стоит глобальный селектор анимаций |

Отклонённый вызов не пишет ошибку скрипта, как Lua. С ключом запуска `-addon_debug` причина отказа попадает в лог с именем плагина: `~ [plugin:<id аддона>] <функция>: <причина>`.

## npc_add_animation

```c
GwpResult npc_add_animation(const GwpPlugin* self, GwpObjectId npc, const char* name, int hand_usage,
                            int use_movement_controller);
```

`npc:add_animation(name, hand_usage, use_movement_controller)` — поставить анимацию в конец очереди.

| Аргумент | Что значит |
|---|---|
| `name` | имя анимации (motion) модели НПС |
| `hand_usage` | как в Lua; менеджер состояний всегда передаёт `true` (`1`) |
| `use_movement_controller` | анимация сама двигает НПС (root motion): `npc:add_animation(anm, true, true)` |

| Возврат | Когда |
|---|---|
| `GWP_OK` | анимация встала в очередь |
| `GWP_ERROR_NOT_MAIN_THREAD` | вызов не с главного потока |
| `GWP_ERROR_INVALID_ARGUMENT` | `self == NULL`; объект онлайн, но не сталкер; `name == NULL` |
| `GWP_ERROR_NOT_FOUND` | онлайн-объекта с таким id нет; у модели НПС нет анимации `name` (Lua в этом случае пишет в лог и ничего не ставит в очередь) |
| `GWP_ERROR_INVALID_STATE` | у НПС стоит глобальный селектор анимаций (Lua пишет ошибку скрипта `Cannot add animation ...: global selector is set ...` и ничего не ставит; функция отказывает без неё); уровень не загружен |

Если НПС в смарт-укрытии, движок, как и для Lua, пишет ошибку скрипта `Cannot add animation [<имя>]: object [<имя НПС>] is in smart_cover!`, но анимацию в очередь ставит.

## npc_add_animation_at

```c
GwpResult npc_add_animation_at(const GwpPlugin* self, GwpObjectId npc, const char* name, int hand_usage,
                               const float position[3], const float rotation[3], int local_animation);
```

Вторая форма Lua: `npc:add_animation(name, hand_usage, position, rotation, local_animation)` — анимация начинается в точке `position` с поворотом `rotation` (углы x / y / z в градусах; менеджер состояний передаёт `vector():set(0, rot_y, 0)`), `local_animation` — как в Lua. Возвраты — как у `npc_add_animation`; кроме того, `position` или `rotation`, равные `NULL` или с `NaN` / бесконечностью, — `GWP_ERROR_INVALID_ARGUMENT`.

## npc_clear_animations и npc_animation_count

```c
GwpResult npc_clear_animations(const GwpPlugin* self, GwpObjectId npc);
int32_t   npc_animation_count(GwpObjectId npc);
```

- `npc_clear_animations` — `npc:clear_animations()`: очистить очередь. Коды — см. "[Общие правила](#общие-правила)".
- `npc_animation_count` — `npc:animation_count()`: длина очереди; `-1` — объект не онлайн-сталкер (то же число, что возвращает Lua, но без ошибки скрипта).

## npc_has_script_animation_callback

```c
int npc_has_script_animation_callback(GwpObjectId npc);
```

`1` — у сталкера сейчас стоит Lua-колбэк `callback.script_animation` (`npc:set_callback(callback.script_animation, f)`): концом его скриптовых анимаций владеет Lua-объект анимаций какого-то скрипта. Нативный автомат, который делит НПС с Lua-скриптами, пока это `1`, оставляет `npc_on_script_animation_end` этому владельцу. `0` — колбэка нет, объект не онлайн-сталкер или вызов не с главного потока. Функция объявлена позже остальной группы, проверка наличия — `GWP_API_HAS(api, npc_has_script_animation_callback)`.

## Событие npc_on_script_animation_end

```
npc_on_script_animation_end(npc, remaining)
```

| Аргумент | Тип | Что это |
|---|---|---|
| 0 | `OBJECT` | сталкер |
| 1 | `INT` | длина очереди после конца анимации |

- Приходит на конец **каждой** скриптовой анимации сталкера — там же, где движок зовёт Lua-колбэк `callback.script_animation`, и **сразу после** него. Есть у НПС Lua-колбэк или нет — не важно.
- `remaining` считается после Lua-колбэка: если колбэк поставил следующую анимацию, она уже в `remaining`. `0` — очередь пуста.
- Событие отправляет движок, со схемой `oI`. Объявляется оно лениво — когда событие понадобилось впервые (у какого-то сталкера появилась скриптовая анимация); подписаться можно и раньше, прямо в `on_init`: шина запоминает имя (см. "[События](../events/)"). На странице "[Список событий](../events_list/)" оно стоит отдельной строкой после таблицы встроенных событий: саму таблицу генератор собирает из `kBuiltinNames` движка и `axr_main.script`, а это событие объявляется лениво.
- Событие отправляется и без подписчиков, как другие события движка: `event_trace` его видит.
- Для одного НПС подписывайтесь с `GWP_SUBSCRIBE_OBJECT` (см. "[Подписка на события одного объекта](../events/#подписка-на-события-одного-объекта-gwp_subscribe_object)"): обработчик получит только его события.

## Почему движок обновляет анимации невидимых НПС

Треки анимаций видимого сталкера обновляются при отрисовке. Невидимому движок обновляет их сам только тогда, когда это нужно (`CStalkerAnimationManager::need_update`), иначе его анимация не доходит до конца, пока НПС не увидят. Один из таких случаев — НПС с Lua-колбэком `callback.script_animation` и непустой очередью скриптовых анимаций: иначе колбэк не пришёл бы вовремя.

Пока у события `npc_on_script_animation_end` есть **хотя бы один подписчик** (плагин или Lua, с фильтром по объекту или без), движок так же обновляет треки **каждого** сталкера с непустой очередью скриптовых анимаций, видимого или нет. Без этого плагин, заменивший Lua-колбэк, не узнал бы о конце анимации невидимого НПС. Цена — обновление скелетов таких НПС; `GWP_SUBSCRIBE_OBJECT` сужает доставку событий, но не это обновление. Поэтому подписывайтесь, пока событие действительно нужно, и снимайте подписку, когда нет.

## Отличия от Lua

| | Lua | Plugin API |
|---|---|---|
| конец анимации | колбэк `callback.script_animation` у каждого НПС | одно событие `npc_on_script_animation_end` для всех, после Lua-колбэка |
| добавилась ли анимация | не узнать: метод молчит (кроме лога) | `GWP_OK`; нет такой анимации — `GWP_ERROR_NOT_FOUND` |
| глобальный селектор | ошибка скрипта, ничего не добавлено | `GWP_ERROR_INVALID_STATE` без ошибки скрипта |
| не сталкер | ошибка скрипта `CGameObject : cannot access class member ...!`, `animation_count` — `-1` | `GWP_ERROR_INVALID_ARGUMENT` (объекта нет онлайн — `GWP_ERROR_NOT_FOUND`), `-1` |
| кто меняет очередь | любой скрипт, в логе не видно кто | функции принимают `self`: отказ в логе называет плагин |

## Пример

Как `state_mgr_animation.script`: очистить очередь, поставить анимацию и следующую — когда закончится текущая.

```cpp
class MyPlugin : public gwp::Plugin
{
    GwpObjectId m_npc = GWP_INVALID_OBJECT_ID; // НПС, которым управляет плагин
    const char* m_next = nullptr;              // имя следующей анимации или nullptr

    void play(GwpObjectId npc, const char* first, const char* next)
    {
        m_npc = npc;
        m_next = next;
        // self() - хэндл плагина: первый аргумент каждой функции, которая меняет игру. По нему лог
        // отклонённого вызова называет наш плагин, а не «какой-то скрипт».
        api()->npc_clear_animations(self(), npc); // self.npc:clear_animations()
        // npc:add_animation(anm, true, false): hand_usage = 1 (менеджер состояний всегда передаёт true),
        // без root motion. В отличие от Lua, здесь видно, встала ли анимация в очередь и почему нет.
        switch (api()->npc_add_animation(self(), npc, first, 1, 0))
        {
        case GWP_OK:
            break;
        case GWP_ERROR_NOT_FOUND:
            // Либо НПС ушёл в офлайн, либо у его модели нет такой анимации (опечатка в имени, чужая модель)
            log().warn("animation {} not queued for {}: no NPC online or no such motion", first, npc);
            m_next = nullptr; // следующую ставить некуда
            break;
        case GWP_ERROR_INVALID_STATE:
            // Анимациями НПС сейчас владеет глобальный селектор (например, ранение): ждать конца нечего
            log().warn("animation {} not queued for {}: global animation selector is set", first, npc);
            m_next = nullptr;
            break;
        default:
            // GWP_ERROR_INVALID_ARGUMENT - не сталкер или name == nullptr; GWP_ERROR_NOT_MAIN_THREAD - не тот поток
            m_next = nullptr;
            break;
        }
    }

    GwpResult on_init() override
    {
        if (!GWP_API_HAS(api(), npc_animation_count))
            return GWP_OK;
        // Пока эта подписка есть, движок обновляет анимации всех сталкеров с непустой очередью.
        subscribe("npc_on_script_animation_end", [this](const gwp::EventView& e) {
            if (e.object(0) != m_npc || e.integer(1) != 0 || !m_next)
                return; // не наш НПС, в очереди ещё что-то есть или следующей анимации нет
            // Очередь опустела после Lua-колбэка (если он был): ставим следующую анимацию
            api()->npc_add_animation(self(), m_npc, m_next, 1, 0);
            m_next = nullptr;
        });
        return GWP_OK;
    }
};
```

## Функции группы

| Функция | Поток | Описание |
|---|---|---|
| `npc_add_animation(self, npc, name, hand_usage, use_movement_controller)` | главный | `add_animation(name, hand_usage, use_movement_controller)`; `GWP_ERROR_NOT_FOUND` — нет такой анимации, `GWP_ERROR_INVALID_STATE` — стоит глобальный селектор |
| `npc_add_animation_at(self, npc, name, hand_usage, position, rotation, local_animation)` | главный | `add_animation(name, hand_usage, position, rotation, local_animation)` |
| `npc_clear_animations(self, npc)` | главный | `clear_animations()` |
| `npc_animation_count(npc)` | главный | `animation_count()`; `-1` — не онлайн-сталкер |
| `npc_has_script_animation_callback(npc)` | главный | `1` — стоит Lua-колбэк `callback.script_animation`; `0` — нет или не онлайн-сталкер |

Событие: `npc_on_script_animation_end(npc, remaining)`.

Функции — в конце `GwpEngineApi`, версия 0.1. Проверка наличия группы: `GWP_API_HAS(api, npc_animation_count)`; `npc_has_script_animation_callback` объявлена позже — `GWP_API_HAS(api, npc_has_script_animation_callback)`.
