---
title: "Plugin API: инфопоршни"
description: "Инфопоршень — именованный флаг, который игра помнит про персонажа: «познакомился с торговцем», «задание выполнено», «видел аномалию». На них держится половина логики мода:…"
sidebar:
  label: "Инфопоршни"
  order: 53
importedUpdated: 2026-11-18
---

Группа доступна с версии **0.1**.

Инфопоршень — именованный флаг, который игра помнит про персонажа: «познакомился с торговцем», «задание выполнено», «видел аномалию». На них держится половина логики мода: условия в `condlist`, ветки диалогов, выдача заданий. В Lua это `has_info`, `give_info_portion`, `disable_info_portion` и обёртка `has_alife_info`.

## Чтение

```c
int      info_has(GwpObjectId owner, const char* info);
uint64_t info_time(GwpObjectId owner, const char* info);
```

Читать можно у **любого** персонажа — и у того, кто сейчас рядом, и у НПС на другом конце карты: инфопоршни хранятся в реестре ALife, а не в онлайн-объекте. Это соответствует Lua-вызову `alife():has_info(id, name)`, а не `obj:has_info(name)`.

`info_time` возвращает игровое время получения в миллисекундах (те же часы, что `game_time_ms()`), или 0, если поршня у персонажа нет.

Это **абсолютное** время по игровому календарю, а не «сколько прошло»: само по себе число огромно и смысла не несёт. Полезна разница с текущим временем:

```c
const uint64_t given = api->info_time(actor, "my_addon_visited");
const uint64_t now = api->game_time_ms();
const double hours_ago = now > given ? (now - given) / (3600.0 * 1000.0) : 0.0;
```

Инфопоршни актора — самый частый случай; id актора даёт `actor_id()`.

Без ALife (главное меню), для `GWP_INVALID_OBJECT_ID`, пустого имени (`info_has`, `info_time`) и при вызове не с главного потока функции чтения возвращают `0` / `NULL`; с другого потока в лог пишется `! [info] <функция> called outside the main thread, ignored`.

## Выдача и снятие

```c
GwpResult info_give(const GwpPlugin* self, GwpObjectId owner, const char* info);
GwpResult info_disable(const GwpPlugin* self, GwpObjectId owner, const char* info);
```

Выдача и снятие требуют **онлайн-персонажа**. Причина: инфопоршень — не просто флаг, у него есть описание в конфигах и скриптовые действия, которые движок выполняет в момент выдачи. Для персонажа в офлайне выполнять их не для кого, поэтому функции возвращают `GWP_ERROR_NOT_FOUND`.

| Возврат | Когда |
|---|---|
| `GWP_OK` | поршень выдан или снят |
| `GWP_ERROR_NOT_FOUND` | объекта с таким id нет онлайн (персонаж в офлайне, удалён) |
| `GWP_ERROR_INVALID_ARGUMENT` | `self == NULL` (`! [info] info_give called without the plugin handle (self), ignored`), имя поршня `NULL` или пустое; онлайн-объект — не персонаж, то есть не владелец инвентаря (предмет, физобъект; монстр в этом движке — владелец инвентаря и поршень получает) |
| `GWP_ERROR_INVALID_STATE` | нет уровня (главное меню, загрузка) |
| `GWP_ERROR_NOT_MAIN_THREAD` | вызов не с главного потока (`! [plugin:<id аддона>] [info] info_give called outside the main thread, ignored`) |

С ключом `-addon_debug` отказ из-за объекта пишется в лог с id плагина: `~ [plugin:<id>] info_give: ...` (для снятия — `info_disable`). Порядок проверок и общие правила кодов — "[Изменение игры и коды ошибок](../conventions/#изменение-игры-и-коды-ошибок)".

Выдача идёт тем же путём, что у Lua: сетевое сообщение и загрузка описания поршня. Поэтому подписчики Lua-события `actor_on_info_callback` увидят выдачу от плагина так же, как выдачу из скрипта.

Повторная выдача уже имеющегося поршня ничего не меняет.

## Перебор

```c
uint32_t    info_count(GwpObjectId owner);
const char* info_at(GwpObjectId owner, uint32_t index);
```

Перебор в порядке получения. `info_at` возвращает `NULL`, если индекс за пределами списка.

Строка живёт, пока персонаж не получит или не потеряет поршень: если нужна дольше — копируйте.

## Свои инфопоршни

Плагин может завести свои имена — как имена событий и переменных консоли, их стоит начинать с id аддона (`my_addon_visited_base`). Тогда они не столкнутся с поршнями мода и других аддонов.

Свой поршень **не обязан** быть описан в конфигах: движок выдаст его и запомнит. Описание нужно только там, где поршень должен запускать скриптовые действия.

## Стоимость

Проверка поршня — это поиск в карте по id владельца и **линейный проход** по его списку поршней (список не отсортирован). У актора в долгой игре там сотни записей.

Для разовой проверки это незаметно. Если проверяете в цикле по НПС или каждый кадр — кэшируйте результат на кадр. Индекс для ускорения в движке пока не сделан: сначала замер, потом оптимизация.

## Отличия от Lua

| | Lua | Plugin API |
|---|---|---|
| чтение у дальнего НПС | `alife():has_info(id, name)` | `info_has(id, name)` — так же работает для офлайна |
| чтение у актора | `has_alife_info(name)` (обёртка над `db.actor:has_info`) | `info_has(actor_id(), name)` |
| выдача | `obj:give_info_portion(name)` — нужен онлайн-объект | то же, `GWP_ERROR_NOT_FOUND` для офлайна |
| время получения | `obj:get_info_time(name)` возвращает `CTime` | `info_time` возвращает миллисекунды игрового времени |
| перебор | `alife():iterate_info(id, functor)` | `info_count` + `info_at` |

## Пример

```cpp
#include <gwp/gwp.hpp>

class QuestPlugin : public gwp::Plugin
{
    // Имя с префиксом аддона: не столкнётся с поршнями мода.
    static constexpr const char* kVisited = "my_addon_visited";

    GwpResult on_init() override
    {
        subscribe("actor_on_spawn", [this](const gwp::EventView&) { on_actor(); });

        // Инфопоршни НПС читаются и без его присутствия на уровне.
        subscribe("npc_on_death_callback", [this](const gwp::EventView& e) {
            const GwpObjectId victim = e.object(0);
            if (api()->info_has(victim, "my_addon_marked"))
                log().info("убит отмеченный НПС");
        });
        return GWP_OK;
    }

    void on_actor()
    {
        const GwpObjectId actor = api()->actor_id();
        if (actor == GWP_INVALID_OBJECT_ID)
            return;

        if (api()->info_has(actor, kVisited))
        {
            // Разница с текущим временем, а не само значение: info_time - абсолютное игровое время.
            const uint64_t given = api()->info_time(actor, kVisited);
            const uint64_t now = api()->game_time_ms();
            log().info("актор был здесь {:.1f} игровых часов назад",
                now > given ? (now - given) / (3600.0 * 1000.0) : 0.0);
            return;
        }

        // Выдача требует онлайн-персонажа; актор на уровне - значит можно.
        if (api()->info_give(self(), actor, kVisited) != GWP_OK)
            log().warn("не удалось выдать '{}'", kVisited);
    }
};

GWP_DEFINE_PLUGIN(QuestPlugin)
```

Готовый аддон-образец — `GlobalWar/addons/examples/gw_sample_world`.

## Функции группы

| Функция | Поток | Описание |
|---|---|---|
| `info_has(owner, info)` | главный | есть ли поршень; работает и для офлайн-персонажа |
| `info_give(self, owner, info)` | главный | выдать поршень; нужен онлайн-персонаж |
| `info_disable(self, owner, info)` | главный | снять поршень; нужен онлайн-персонаж |
| `info_time(owner, info)` | главный | игровое время получения в мс; 0 — поршня нет |
| `info_count(owner)` | главный | сколько поршней у персонажа |
| `info_at(owner, index)` | главный | имя поршня по индексу |

Функции — в конце `GwpEngineApi`, версия 0.1. Проверка наличия группы: `GWP_API_HAS(api, info_at)`.
