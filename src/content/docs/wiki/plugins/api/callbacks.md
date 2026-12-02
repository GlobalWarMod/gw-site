---
title: "Plugin API: решения движка"
description: "В двух решениях движка «да/нет» у скриптов есть голос через колбэк объекта: npc:setenemycallback(fn, obj) — «считать ли этого врага врагом» (так работает xrcombatignore.script)…"
sidebar:
  label: "Решения движка"
  order: 57
importedUpdated: 2026-11-18
---

Группа доступна с версии **0.1**.

В двух решениях движка «да/нет» у скриптов есть голос через колбэк объекта: `npc:set_enemy_callback(fn, obj)` — «считать ли этого врага врагом» (так работает `xr_combat_ignore.script`) и `npc:set_patrol_extrapolate_callback(fn, obj)` — «идти ли дальше по направлению патрульного пути, пока выбирается следующая точка» (`motivator_binder:extrapolate_callback` в `xr_motivator.script`). Слот у объекта один, и его занимают скрипты. Группа даёт плагинам свой голос в этих решениях, не трогая Lua-слот.

Обёртки в `gwp::Plugin` для этой группы нет: плагин зовёт сырые функции через `api()` (см. "[Пример](#пример)").

## Как это устроено

- Колбэк регистрируется **на плагин**, а не на объект, и спрашивается для каждого НПС — сталкеров и монстров. Кого касается решение, плагин выбирает сам, по id.
- Порядок: проверки движка → Lua-колбэк объекта (если скрипт его поставил) → колбэки плагинов в порядке регистрации. Ответ — логическое «и»: «да», только если все сказали «да». Первое «нет» заканчивает опрос: остальные в этот раз не спрашиваются.
- Lua-слот объекта не трогается: скрипты ставят и снимают свои колбэки как раньше.
- Все колбэки вызываются на главном потоке, во время обновления НПС. Из колбэка можно регистрировать и снимать колбэки, в том числе свой: снятый удаляется после опроса, новый спрашивается со следующего вопроса.
- Пока колбэков нет, движок не делает ничего лишнего.

## Фильтр врагов: enemy_filter_register

```c
/* Может ли npc считать enemy врагом? 1 - да, 0 - игнорировать (НПС с ним не воюет). */
typedef int(GWP_CALL* GwpEnemyFilterFn)(void* user, GwpObjectId npc, GwpObjectId enemy);

GwpCallbackId enemy_filter_register(const GwpPlugin* self, GwpEnemyFilterFn fn, void* user);
```

**Когда спрашивается.** Движок выбирает врага НПС из тех, кого НПС помнит. Фильтр спрашивается только о кандидатах, которых движок уже принял:

1. кандидат жив и виден для ИИ;
2. это не сам НПС, и отношение — враждебное;
3. кандидат стоит на вершине AI-графа уровня;
4. для НПС-человека — не отсеян фильтром монстров движка (неопасный монстр дальше `max_ignore_distance`, `ignore_monster_threshold` в секции НПС);
5. Lua-колбэк НПС (`set_enemy_callback`), если он есть, сказал «да».

Затем по очереди спрашиваются фильтры плагинов.

**Что значит ответ.** `1` — кандидат остаётся врагом. `0` — НПС его игнорирует: не выбирает врагом (`best_enemy`) и не воюет с ним.

**Риск: `0` прячет врага.** Фильтр, который отвечает `0` слишком широко, делает НПС слепыми: они перестают отвечать на огонь актора, не реагируют на напавших монстров. Отвечайте `0` только для пар, про которые точно знаете, что их надо развести, во всех остальных случаях — `1`. Помните и про кэш ниже: ошибочное «нет» держится до 250 мс даже после исправления.

Возвращает id колбэка или `GWP_INVALID_CALLBACK_ID` (0): `fn == NULL` или `self == NULL` (`! [plugin:<id>] enemy_filter_register: no plugin handle or no function`), вызов не с главного потока (`! [callbacks] enemy_filter_register called outside the main thread, ignored`). Регистрация сбрасывает кэш решения всех онлайн-НПС: ответы, запомненные без нового фильтра, не должны его перекрыть. С ключом `-addon_debug` пишет `* [plugin:<id>] enemy_filter_register registered as #<N>`.

## Кэш решения и npc_enemy_filter_reset

```c
GwpResult npc_enemy_filter_reset(const GwpPlugin* self, GwpObjectId npc);
```

Движок кэширует **сводный** ответ (Lua-колбэк и все фильтры плагинов) для каждой пары «НПС + враг» на 250 мс; у одного НПС — до 32 врагов, при переполнении выпадает самая старая запись. Повторный вопрос в течение 250 мс получает ответ из кэша: ни Lua, ни фильтры не вызываются.

Поэтому плагин, который **передумал** (например, кончилось перемирие), вызывает `npc_enemy_filter_reset(self, npc)`; `GWP_INVALID_OBJECT_ID` — сбросить кэш всех онлайн-НПС. `self` — хэндл плагина, который передумал: сброс меняет поведение игры, и лог отказанного вызова называет плагин. Без сброса новое решение подействует с задержкой до 250 мс.

Возврат — коды отказа изменяющей функции (общее правило — "[Изменение игры и коды ошибок](../conventions/#изменение-игры-и-коды-ошибок)"):

| Возврат | Когда |
|---|---|
| `GWP_OK` | кэш сброшен |
| `GWP_ERROR_NOT_MAIN_THREAD` | вызов не с главного потока (`! [plugin:<id>] [callbacks] npc_enemy_filter_reset called outside the main thread, ignored`) |
| `GWP_ERROR_INVALID_ARGUMENT` | `self == NULL` (`! [callbacks] npc_enemy_filter_reset called without the plugin handle (self), ignored`); онлайн-объект с этим id — не НПС (не сталкер и не монстр) |
| `GWP_ERROR_NOT_FOUND` | с этим id нет онлайн-объекта (офлайн, нет в игре): кэша у него нет, сбрасывать нечего |
| `GWP_ERROR_INVALID_STATE` | нет уровня |

Результат сравнивайте с `GWP_OK`; отказ ничего не ломает — запомненный ответ всё равно истечёт через 250 мс.

Движок сбрасывает кэш сам:

| Когда | Чей кэш |
|---|---|
| регистрация и снятие фильтра плагина, выгрузка плагина с фильтром | всех онлайн-НПС |
| Lua ставит или снимает `set_enemy_callback` | этого НПС |
| у НПС сменился враг, объект пропал из его памяти, НПС перезагрузил секцию | этого НПС |

## Экстраполяция патрульного пути: patrol_extrapolate_register

```c
/* Может ли npc экстраполировать путь в точке point_index (идти дальше в направлении пути, пока
   выбирается следующая точка)? 1 - да. */
typedef int(GWP_CALL* GwpPatrolExtrapolateFn)(void* user, GwpObjectId npc, uint32_t point_index);

GwpCallbackId patrol_extrapolate_register(const GwpPlugin* self, GwpPatrolExtrapolateFn fn, void* user);
```

Когда НПС идёт по патрульному пути, движок в текущей точке спрашивает, продолжать ли движение по направлению пути (плавный проход без остановки в точке). `point_index` — индекс текущей точки пути. Сначала спрашивается Lua-колбэк НПС (`set_patrol_extrapolate_callback`); если его нет, ответ Lua — «да». Колбэки плагинов спрашиваются, только если Lua сказал «да». Кэша у этого решения нет.

Возврат и сообщения — как у `enemy_filter_register` (`patrol_extrapolate_register called outside the main thread, ignored`, `* [plugin:<id>] patrol_extrapolate_register registered as #<N>`).

## callback_unregister

```c
GwpResult callback_unregister(const GwpPlugin* self, GwpCallbackId callback);
```

Снимает колбэк любого из двух видов. Снятие фильтра врагов сбрасывает кэш решения всех онлайн-НПС: запомненное «нет» этого фильтра не должно его пережить.

| Возврат | Когда |
|---|---|
| `GWP_OK` | колбэк снят |
| `GWP_ERROR_INVALID_ARGUMENT` | `self == NULL` или `callback == GWP_INVALID_CALLBACK_ID` (`0`) |
| `GWP_ERROR_NOT_FOUND` | нет такого колбэка: неизвестный id или уже снятый (с `-addon_debug`: `~ [plugin:<id>] callback_unregister: no callback #<N>`) |
| `GWP_ERROR_ACCESS_DENIED` | колбэк другого плагина (с `-addon_debug`: `~ [plugin:<id>] callback_unregister: callback #<N> belongs to another plugin`) |
| `GWP_ERROR_NOT_MAIN_THREAD` | вызов не с главного потока |

Результат сравнивайте с `GWP_OK`: следующая версия может вернуть код, которого нет в вашем заголовке.

При выгрузке плагина движок снимает его колбэки сам.

## Ошибки и падения

Вызов колбэка защищён так же, как остальные функции плагина: исключение C++ или (на Windows) аппаратное исключение внутри библиотеки плагина перехватывается, игра продолжается.

- Упавший вызов считается ответом «да»: решение принимается так, будто плагина нет.
- Падение останавливает **весь плагин**: снимаются все его колбэки обоих видов, а вместе с ними подписки, биндеры, хуки офлайн-апдейта ALife, эвалюаторы и экспорты; библиотека выгружается в следующем кадре и загружается снова при следующей загрузке сейва или новой игре (не больше 2 раз за запуск игры). В общей строке хоста `<что>` — `enemy filter` или `patrol extrapolate callback`. Подробно, со строками лога, — "[Падение и перезапуск плагина](../../loading/#падение-и-перезапуск-плагина)".

## Почему колбэк не хранится в объекте

`reinit()` объекта, который движок вызывает при каждом спавне, очищает оба Lua-слота (`set_enemy_callback`, `set_patrol_extrapolate_callback`), и скрипты ставят свои колбэки заново. Колбэк, положенный в объект, пропадал бы вместе с ними и спорил бы со скриптом за единственный слот. Регистрация плагина лежит в реестре движка: `reinit` её не видит, объектов у неё нет, и она действует на всех НПС, в том числе заспавненных позже.

## Консоль: callback_list

Команда `callback_list` печатает в лог все колбэки:

```
- [callbacks] 2 engine callback(s): 1 enemy filter(s), 1 patrol extrapolate
-   #1    my_truce                 enemy_filter       calls=15230 vetoes=412
-   #2    my_patrol                patrol_extrapolate calls=880 vetoes=0
```

Колонки: `#` — id колбэка, id аддона, вид, `calls` — сколько раз спрашивали, `vetoes` — сколько раз ответ был «нет». Ответы из кэша движка в `calls` не входят.

Следом та же команда печатает хуки офлайн-апдейта ALife (`alife_update_hook_register`, группа "[Серверные объекты](../alife/#хук-офлайн-апдейта-alife_update_hook_)"):

```
- [alife] 2 alife update hook(s), 2 active
-   #1    gw_eoc                   ON_OFF_S native queries=48211 handled=47950 fallbacks=261 shadows=0 fn_ms=812.40
-   #2    gw_eoc                   SMRTTRRN native queries=9120 handled=9120 fallbacks=0 shadows=0 fn_ms=301.75
```

Колонки: id хука, id аддона, класс, режим (`lua`, `native`, `shadow`), `queries` — вопросов `GWP_UPDATE_PHASE_QUERY`, `handled` — апдейтов, которые забрал плагин, `fallbacks` — отданных Lua (в том числе отряды без бойцов, о которых функцию не спрашивают), `shadows` — вызовов `GWP_UPDATE_PHASE_SHADOW`, `fn_ms` — время в функции хука. `active` — хуки в режимах `NATIVE` и `SHADOW` (у режима `LUA` функция не вызывается).

## Отличия от Lua

| | Lua (`set_enemy_callback`, `set_patrol_extrapolate_callback`) | Plugin API |
|---|---|---|
| сколько | один слот на объект | сколько угодно, у разных плагинов |
| на кого | на один объект | на все НПС; фильтр по id на стороне плагина |
| порядок | первым | после Lua, только если Lua сказал «да» |
| переживает `reinit` | нет, скрипт ставит заново | да, живёт до снятия или выгрузки |
| кэш врагов | общий сводный кэш 250 мс | тот же кэш; сброс — `npc_enemy_filter_reset` |
| ошибка | ошибка Lua в логе | ответ «да», все колбэки плагина сняты |

## Пример

Перемирие: пока включена переменная `my_truce_enabled`, НПС группировки `stalker` не считают актора врагом. Фильтр отвечает `0` только для этой пары, всё остальное — `1`. При смене переменной кэш решения сбрасывается у всех НПС, иначе запомненные ответы держались бы ещё до 250 мс.

```cpp
#include <gwp/gwp.hpp>

#include <cstring>

class TrucePlugin : public gwp::Plugin
{
    GwpCallbackId m_filter = GWP_INVALID_CALLBACK_ID;
    bool m_truce = false;

    // Спрашивается для каждого НПС и каждого врага, которого движок уже принял: должен быть дешёвым.
    static int GWP_CALL enemy_filter(void* user, GwpObjectId npc, GwpObjectId enemy)
    {
        auto* self = static_cast<TrucePlugin*>(user);
        if (!self->m_truce || enemy != self->api()->actor_id())
            return 1; // не наша пара - не мешаем
        // Группировка персонажа (группа npc): строка живёт, пока НПС онлайн. У монстра профиля
        // персонажа нет - character_community вернёт NULL, и монстр продолжит считать актора врагом.
        // Колбэк только читает игру, поэтому self ему не нужен: функции чтения self не принимают.
        const char* community = self->api()->character_community(npc);
        return community && std::strcmp(community, "stalker") == 0 ? 0 : 1;
    }

    GwpResult on_init() override
    {
        // Старый движок может не знать нужных функций: проверяем по полю таблицы API, а не по версии.
        // character_community объявлена позже фильтра врагов, поэтому её наличие значит и наличие колбэков.
        if (!GWP_API_HAS(api(), character_community))
        {
            log().info("the engine has no callbacks / npc groups");
            return GWP_OK;
        }
        api()->cvar_register_int(self(), "my_truce_enabled", 0, 0, 1);
        m_filter = api()->enemy_filter_register(self(), &enemy_filter, this);

        subscribe("level_on_frame", [this](const gwp::EventView&) {
            const bool truce = api()->cvar_get_int("my_truce_enabled", 0) != 0;
            if (truce == m_truce)
                return;
            m_truce = truce;
            // Решение поменялось: без сброса НПС ещё до 250 мс отвечали бы по-старому.
            // self() - хэндл этого плагина: сброс меняет игру, и лог отказа назовёт плагин.
            // GWP_INVALID_OBJECT_ID - сбросить кэш у всех онлайн-НПС, а не у одного.
            // Отказ (например, GWP_ERROR_INVALID_STATE: уровня уже нет) не страшен - запомненные
            // ответы всё равно истекут через 250 мс, поэтому код только пишем в лог.
            const GwpResult reset = api()->npc_enemy_filter_reset(self(), GWP_INVALID_OBJECT_ID);
            if (reset != GWP_OK)
                log().warn("npc_enemy_filter_reset failed: {}", static_cast<int>(reset));
            log().info("truce {}", truce ? "on" : "off");
        });
        return GWP_OK;
    }
};

GWP_DEFINE_PLUGIN(TrucePlugin)
```

Снимать фильтр в `on_unload` не нужно: движок снимет его сам и сбросит кэш.

## Функции группы

| Функция | Поток | Описание |
|---|---|---|
| `enemy_filter_register(self, fn, user)` | главный | голос плагина в выборе врага; `GWP_INVALID_CALLBACK_ID` — отказ |
| `patrol_extrapolate_register(self, fn, user)` | главный | голос плагина в экстраполяции патрульного пути; `GWP_INVALID_CALLBACK_ID` — отказ |
| `callback_unregister(self, callback)` | главный | снять свой колбэк; `GWP_ERROR_NOT_FOUND` — неизвестный, `GWP_ERROR_ACCESS_DENIED` — чужой |
| `npc_enemy_filter_reset(self, npc)` | главный | сбросить кэш решения о врагах у НПС; `GWP_INVALID_OBJECT_ID` — у всех онлайн-НПС; `GwpResult` |

Типы: `GwpCallbackId` (`0` = `GWP_INVALID_CALLBACK_ID`), `GwpEnemyFilterFn`, `GwpPatrolExtrapolateFn`.

Функции — в `GwpEngineApi` после группы `storage` (`storage_set`), версия 0.1. Проверка наличия группы: `GWP_API_HAS(api, npc_enemy_filter_reset)`.
