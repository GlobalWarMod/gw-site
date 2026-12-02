---
title: "Plugin API: хранилище объектов"
description: "db.storage[id] — Lua-таблица, которую Lua-биндер заводит для каждого онлайн-объекта и в которой скрипты держат его состояние: активную секцию логики, врага, флаг опасности,…"
sidebar:
  label: "Хранилище объектов"
  order: 55
importedUpdated: 2026-11-18
---

Группа доступна с версии **0.1**.

`db.storage[id]` — Lua-таблица, которую Lua-биндер заводит для каждого онлайн-объекта и в которой скрипты держат его состояние: активную секцию логики, врага, флаг опасности, подтаблицы схем. Для Lua-моддера это обычная таблица, и она такой остаётся. Плагин видит из неё **фиксированный список скалярных полей** (зеркалируемых полей): запись такого поля из Lua доходит до плагина без захода в Lua, запись плагина доходит до Lua. Остальное содержимое записи (таблицы, объекты) остаётся только в Lua.

Обёртки в `gwp::Plugin` для этой группы нет: плагин зовёт сырые функции через `api()` (см. "[Пример](#пример)").

## Что это и чего тут нет

В плане (`plans/lua_to_cpp/02-npc-lua-capabilities-inventory.md` §7.1, `08-wave-w0-native-npc-foundation.md` §5.4) поля записи делились на три уровня: T1 — нативные поля плагина-владельца, T2 — Lua-поля с зеркалом только на чтение, T3 — только Lua. Реализация волны W0 проще: **один список зеркалируемых полей** без разделения на уровни, зеркало **симметричное** (запись из Lua копируется в движок; запись плагина копируется в движок и в Lua-таблицу), и **снимка для рабочих потоков пока нет** — все функции группы вызываются только с главного потока, как и остальной Plugin API. Разделение по владельцам осталось правилом, а не механизмом (см. "[Запись](#запись)").

Движковая сторона — `xray-16/src/xrGame/addon_storage.cpp`, Lua-сторона — `GlobalWar/gamedata/scripts/npc_storage_bridge.script`.

## Зеркалируемые поля

Список `kKeys` в `addon_storage.cpp`; Lua-мост берёт тот же список из `_gw_internal.npc_storage.keys()`. Плагин обращается к полю по индексу в этом списке, а индекс получает по имени во время работы (`storage_key_index`), поэтому новое поле ничего не меняет для собранных плагинов. Поля задают скрипты мода, и список вне гарантии ABI (см. "[Что вне гарантии ABI](../versioning/#что-вне-гарантии-abi)"): у удалённого или переименованного поля `storage_key_index` возвращает `-1`, поэтому плагин проверяет индекс и без поля отключает то, что от него зависит. Поле вида `sub.field` лежит в подтаблице схемы `db.storage[id].sub`. Сейчас в списке 109 полей.

Кто пишет поле — по скриптам GlobalWar на момент написания страницы (строки — для ориентира, они уезжают при правках). Тип — тот, что скрипты туда кладут; поле, которое скрипт ещё не выставил или обнулил, читается как `GWP_T_NIL`.

Поля самой записи:

| Поле | Тип | Что это | Кто пишет |
|---|---|---|---|
| `active_scheme` | string | активная схема логики (`walker`, `camper`, ...) | `xr_logic.script` (`:234`), `axr_logic.script`, `xr_effects.script` |
| `active_section` | string | активная секция логики | `xr_logic.script`, `axr_logic.script` |
| `section_logic` | string | секция `[logic]` объекта | `xr_logic.script`, `axr_logic.script` (`:21`), `xr_effects.script` |
| `gulag_name` | string | префикс работы смарт-террейна (`job.prefix_name`) | `xr_logic.script` (`:82`) |
| `stype` | number | тип скриптового объекта: `modules.stype_stalker` (0), `stype_mobile` (1), ... | `xr_logic.script` (`:84`) |
| `activation_time` | number | `time_global()` включения секции | `xr_logic.script` (`:163`, `:166`, `:1255`) |
| `enemy_id` | number | id врага, выбранного скриптом | `xr_combat_ignore.script` (`:149`), `heli_combat.script` |
| `danger_flag` | bool | результат скриптовой оценки опасности | `xr_danger.script` (`:641`, `:654`, `:1334`) |
| `heli_enemy_flag` | bool | объект — цель вертолёта (`true` или `nil`) | `bind_heli.script` (`:216`), `heli_combat.script`, `axr_radio_in_heli.script`, `axr_companions.script`, `xr_motivator.script` |
| `death_by_id` | number | id убийцы | `xr_motivator.script` (`:514`), `bind_monster.script` (`:228`) |
| `script_combat_type` | string | тип скриптового боя (`camper`, `monolith`, `zombied`, ...) или `nil` | `xr_combat.script` (`:23`) |
| `__update_lane` | string | полоса обновления биндера: `near` / `far` | `xr_motivator.script` (`:614`) |
| `victim_surrender` | number | id того, кому объект сдался, или `MAX_COUNT_ID_SIZE` | `xrs_kill_wounded.script` (`:73`, `:77`, `:357`, `:360`), `xr_wounded.script` (`:128`) |
| `corpse_already_selected` | number | id НПС, который выбрал этот труп; снимается, когда он обыскал труп, вышел из действия обыска, сменил секцию логики, погиб, ушёл в офлайн или у него выключен обыск (`release_corpse_booking`) | `xr_corpse_detection.script` (`try_commit_nearest`, `native_commit`) |
| `wounded_already_selected` | number | id НПС, который идёт помогать этому раненому | `xr_help_wounded.script` (`:153`, `:280`) |
| `rx_dont_shoot` | bool | запрет стрельбы из `rx_ff` | `rx_ff.script` (`:70`) |
| `plugin_note` | любой скаляр | **зарезервировано для плагинов**: скаляр, который плагин передаёт в Lua; ни один скрипт его не пишет | плагины |
| `panicked` | bool | НПС бежит в панике (`true` или `nil`); читают `axr_npc_vs_heli.script`, `rx_ff.script` | `axr_stalker_panic.script` (`:273`, `:479`) |
| `heli_dead` | bool | вертолёт сбит (`true` или `nil`): обломки остаются онлайн, а из `db.heli` он уже убран; по этому полю нативные эвалюаторы `gw_npc` убирают его из своего списка вертолётов | `bind_heli.script`, `heli_die` (`:293`) |

Подтаблицы схем (их читают нативные эвалюаторы `gw_npc`):

| Поле | Тип | Кто пишет |
|---|---|---|
| `meet.meet_set` | bool | `xr_meet.script` (`:850`) |
| `meet.gtfo` | bool | `xr_meet.script` (`:87`) |
| `meet.dtimer` | number | `xr_meet.script` (`:84`) |
| `meet.commander_threat` | bool | `xr_meet.script` (`:100`) |
| `danger.danger_time` | number | `xr_danger.script` (`:627`) |
| `danger.inertion` | number | `xr_danger.script` (`:628`) |
| `danger.type` | number | `xr_danger.script` (`:629`) |
| `help_wounded.selected_id` | number | `xr_help_wounded.script` |
| `gather_items.selected_id` | number | `xr_gather_items.script` (`:227`) |
| `corpse_detection.selected_corpse_id` | number | `xr_corpse_detection.script` (`:343`) |
| `kill_wounded.selected_id` | number | `xrs_kill_wounded.script` (`:173`) |
| `turn_on_campfire.selected_id` | number | `axr_turn_on_campfire.script` (`:132`) |
| `overrides.min_post_combat_time` | number | `xr_logic.script`, `cfg_get_overrides` (`:1009`, `:1011`) |
| `overrides.max_post_combat_time` | number | `xr_logic.script`, `cfg_get_overrides` (`:1009`, `:1011`) |
| `smartcover.cover_name` | string | `xr_smartcover.script`, `set_scheme` (`:284`, `:294`); читает `state_mgr_smartcover.script` |
| `smartcover.loophole_name` | string | `xr_smartcover.script`, `set_scheme` (`:297`) |
| `combat.enabled` | bool | схема боя включена для НПС: `xr_combat.script`, `setup_generic_scheme` (`:86`) и `disable_scheme` (`:122`) |
| `wounded.wound_state` | string | состояние ранения схемы `xr_wounded`, `"nil"` — не ранен: `xr_wounded.script`, `Cwound_manager:update` (`:193`), его зовёт `update_wound_state` из биндера |
| `wounded.wound_fight` | string | дерётся ли раненый НПС: `"true"` / `"false"`; там же (`:194`) |
| `wounded.wounded_set` | bool | схема `xr_wounded` включена для НПС (`true` или `nil`): `xr_wounded.script` (`:470`) |
| `combat.script_combat_type` | string | тип боя, который выбрала схема `xr_combat` (его читает `evaluator_check_combat`; поле записи `script_combat_type` пишет ещё и `set_combat_type` из `overrides` активной секции): `xr_combat.script` (`:25`) |
| `danger.danger_result` | bool | ответ проверки опасности, который читают эвалюаторы опасности: `xr_danger.script`, `update_danger` из биндера (`:1297`) |
| `danger.script_danger_result` | bool | ответ проверки скриптовой опасности: там же (`:1305`) |
| `meet.commander_threat_active` | bool | итог проверки угрозы командиру за проход (`true` или `nil`): `xr_meet.script`, `update_contact` из биндера (`:489`, `:538`) |
| `meet.contact_distance` | number | дистанция контакта для эвалюатора `meet_contact`: `xr_meet.script`, `Cmeet_manager:sync_distance` (`:243`) |
| `rx_ff.__result` | bool | ответ `eva_dont_shoot` (не стрелять: свой на линии огня): `rx_ff.script`, `update_dont_shoot` из биндера (`:201`) |
| `rx_ff.__enemy_id` | number | враг, для которого посчитан `rx_ff.__result`: там же (`:198`) |
| `corpse_detection.analse_mode` | string | `"true"` / `"false"` из condlist схемы: `xr_corpse_detection.script`, `update_scan` из биндера (`:521`) |
| `corpse_detection.enabled` | string | `"true"` / `"false"` из condlist схемы: там же (`:522`) |
| `corpse_detection.cstackprevent` | bool | защита сканера трупов от повторного входа (`true` или `nil`): `xr_corpse_detection.script`, `scan_corpse` (`:414`, `:421`) |
| `gather_items.items_enabled` | string | `"true"` / `"false"` из condlist схемы: `xr_gather_items.script`, `update_scan` из биндера (`:448`) |
| `gather_items.cstackprevent` | bool | защита сканера предметов от повторного входа (`true` или `nil`): `xr_gather_items.script`, `scan_item` (`:293`, `:304`) |
| `help_wounded.help_wounded_enabled` | string или bool | значение `help_wounded_enabled` из секции логики, `true`, если его нет: `xr_help_wounded.script`, `reset_generic_scheme` (`:480`) |
| `danger.__danger_eval_expire` | number | до какого `time_global()` (мс) свеж `danger.danger_result`: время пересчёта + `npc_perf_danger_eval_ttl_ms` (по умолчанию 150). Биндер пересчитывает раз в ~180–1500 мс, поэтому эвалюатор опасности (Lua и нативный), увидев истёкший срок или `nil`, сам зовёт `update_danger` (нативный — `xr_danger.update_danger_for` через `script_call`) и читает ответ заново: `xr_danger.script`, `update_danger` (`:1298`) |
| `danger.__script_danger_eval_expire` | number | то же для `danger.script_danger_result`, TTL — `npc_perf_script_danger_eval_ttl_ms`: там же (`:1306`) |
| `post_combat_wait.timer` | number или nil | таймер ожидания после боя: `post_combat_idle.script` (`__init`, `update_combat_enemy`, `arm_post_combat_timer`) (W2-7) |
| `post_combat_wait.anim_active` | bool | идёт анимация ожидания после боя: `action_post_combat_wait` (`initialize` / `finalize`) (W2-7) |
| `abuse.abused_until` | number | до какого `time_global()` (мс) НПС считает, что актор его достаёт: `CAbuseManager:addAbuse` / `clearAbuse` (W2-7) |
| `camper.radius` | number | радиус схемы кемпера: `xr_camper.script`, `set_scheme` (W2-7) |
| `camper.locked` | bool | защёлка ближнего боя кемпера: `xr_camper.script` (W2-7) |
| `patrol.patrol_commander` | bool | НПС командует своим патрулём: `xr_patrol.script` (W2-7) |
| `animpoint.am_i_reached` | bool | НПС дошёл до анимационной точки: `xr_animpoint.script` (W2-7) |
| `animpoint.reach_distance` | number | квадрат расстояния, с которого точка считается достигнутой (W2-7) |
| `animpoint.point_x` | number | позиция анимационной точки (`calculate_position`), X (W2-7) |
| `animpoint.point_y` | number | то же, Y (W2-7) |
| `animpoint.point_z` | number | то же, Z (W2-7) |
| `animpoint.current_action` | string или nil | текущее действие на анимационной точке (W2-7) |
| `facer.target_id` | number или false | цель схемы фейсера, зеркало pstor `facer_target`: `xrs_facer.script` (W2-7) |
| `facer.check_time` | number | время следующей проверки фейсера (W2-7) |
| `facer.abtime` | number | время ответного удара фейсера (W2-7) |
| `fight_from_cover.fight_from_point` | number или false | точка боя из укрытия, зеркало pstor `fight_from_point` (W2-7) |
| `kill_wounded.scan_enabled` | bool | схема добивания включена для НПС: `xrs_kill_wounded.script` (W3-5.4, читают нативные сканеры) |
| `help_wounded.scan_enabled` | bool | схема помощи раненым включена для НПС: `xr_help_wounded.script` (W3-5.4) |
| `wounded.not_for_help` | bool | этому раненому никто не помогает: `xr_wounded.script` (W3-5.4) |
| `kill_wounded.vertex_id` | number | вершина выбранной жертвы добивания: `xrs_kill_wounded.script` (W3-5.4) |
| `kill_wounded.timer` | number | `time_global()` (мс) выбора жертвы: `xrs_kill_wounded.script` (W3-5.4) |
| `wounded.__hp_gate` | number или false | наибольший из первых порогов таблиц `hp_state`, `hp_fight`, `hp_victim` (`xr_wounded.hp_gate_of`, в шкале ×100), `false` — все три пусты; пишет `xr_wounded.init_wounded` раз за секцию, читает нативный `gw_npc_input_wounded` (W3-5.3) |
| `wounded.__psy_gate` | number или false | то же для `psy_state` (W3-5.3) |
| `meet.__last_update` | number | `time_global()` (мс) последнего `update` менеджера встречи; пишет `Cmeet_manager:update` (`xr_meet.script`, кто бы его ни вызвал), читает нативный `gw_npc_input_meet` — свежий маркер разрешает пропустить догоняющий вызов (W3-5) |
| `state_target` | string | целевое состояние нативного менеджера состояний (`gw_npc`, W1-5): единственный писатель — нативный `StateManager::set_state` (при каждом переключении; начальное `"idle"` — при создании менеджера), читает Lua-прокладка `state_mgr_native.script` как `shim.target_state` (у прокладки больше нет своего поля — нативный экшен `act_state_mgr_to_idle` главного планировщика переключает состояние без захода в Lua) и будущие нативные читатели через `storage_get` |
| `wounded.enable_talk` | bool | разговор с раненым разрешён конфигом секции `wounded` (`nil` — конфиг не записан, скрипт читает его как ложь): `xr_wounded.script`, `init_wounded` (`:460`, `:474`); читает нативный usability-вход `gw_npc` — ветка «раненый дружественен актору» сама делает `enable/disable_talk`, без захода в Lua (W3-5) |
| `meet.use` | string | эффективное значение `use` менеджера встречи (`"true"` / `"false"` / `"self"` или `nil`), разобранный кондлист живёт в `meet.use_cfg`: `xr_meet.script`, `Cmeet_manager:update` (`:420`, рядом с собственным полем менеджера); под разговорный «хвост» нативного usability-входа (W3-5) |
| `animpoint.point_gen` | number | поколение точки анимации: `+1` при каждом `xr_animpoint:calculate_position`; нативные экшены анимточки (W5-2) перечитывают направление точки по его смене |
| `animpoint.started` | bool | флаг `started` объекта анимточки, пишут `animpoint:start` / `:stop` рядом со своим полем; нативный шаг анимточки зовёт `start` только пока он не взведён |
| `danger.last_danger_type`, `danger.last_danger_time`, `danger.last_danger_object_id`, `danger.last_eval_time`, `danger.last_eval_result`, `danger.last_script_candidate` | number / bool | снимок оценки `eval_danger` плоскими полями (вместо подтаблицы `__danger_snapshot`): тип, время и объект опасности (`0` — объекта нет), время оценки (`time_global`, мс), её ответ и «может быть скриптовой опасностью»; пишут `xr_danger.update_danger_snapshot` и нативный `eval_danger` (план 20, этап 2) |
| `danger.last_script_danger_type`, `danger.last_script_danger_time`, `danger.last_script_danger_object_id`, `danger.last_script_eval_time`, `danger.last_script_eval_result` | number / bool | окно повтора 150 мс `eval_script_danger_inner` (план 20, этап 3) |
| `script_danger.danger_time`, `script_danger.danger_inertion`, `script_danger.who_id`, `script_danger.pos_x`, `script_danger.pos_y`, `script_danger.pos_z` | number | взведённая скриптовая опасность НПС (таблица модуля `xr_danger.script_danger[id]`, зеркалируется в подтаблицу `db.storage[id].script_danger`): время взвода (`nil` — не взведена), инерция в мс, кто, позиция (`pos_x = nil` — без позиции); пишет только `xr_danger.set_script_danger`: нативные обработчики хита и звука фильтруют события и для взвода зовут её (модульную таблицу читает экшен `action_danger_scripted`, а подтаблицу умеет создать только Lua); натив только читает |
| `monster_kick`, `monster_enemy_release`, `monster_follow_mode`, `monster_follow_x` / `_y` / `_z`, `monster_follow_lvid`, `monster_follow_gvid`, `monster_follow_squad` | bool / string / number | compute-часть `bind_monster.script` (контракт в самом файле): можно ли пнуть монстра (раз за жизнь), есть ли враг (движок забирает управление), режим следования за командиром (`"none"` / `"release"` / `"teleport"` / `"walk"` / `"run"`), целевая позиция и для телепорта вершины и отряд (`nil` — позиции нет); пишет нативный биндер монстров (A4, план 16), читает Lua `apply_*` |

Подтаблицу схемы создаёт `xr_logic.assign_storage_and_bind` (`db.storage[id][scheme] = {}`) при настройке логики объекта; `overrides` — `xr_logic` при выборе секции (`db.storage[id].overrides = cfg_get_overrides(...)`). Пока подтаблицы нет, её поля читаются как `GWP_T_NIL`, а записать их нельзя (см. "[storage_set](#storage_set)").

## Хэндлы и поколения

```c
typedef uint32_t GwpStorageHandle;                 /* (поколение << 16) | id объекта; 0 = нет записи */
#define GWP_INVALID_STORAGE_HANDLE ((GwpStorageHandle)0u)
#define GWP_STORAGE_HANDLE_OBJECT(handle) ((GwpObjectId)((handle) & 0xFFFFu))
```

Движок переиспользует id объектов (`GwpObjectId`, 16 бит): после ухода объекта в офлайн тот же id достаётся другому объекту. Поэтому запись адресуется не по id, а хэндлом, в который вшито **поколение** записи: 16-битный счётчик, который растёт при каждой новой записи с этим id (после `0xFFFF` идёт `1`, `0` не бывает у живой записи). Хэндл, сохранённый в прошлом кадре, либо указывает на ту же запись, либо устарел — `storage_valid` отличает одно от другого, а `storage_get` для устаревшего хэндла возвращает `0` и `GWP_T_NIL`, поля другого объекта прочитать нельзя.

Это тот же принцип, что у конфигов (`GwpIni`, поколение `ini_generation()`), см. "[Правила интерфейса и потоки](../conventions/#правила-интерфейса)", только поколение здесь у каждой записи своё и лежит внутри хэндла. Id объекта из хэндла — `GWP_STORAGE_HANDLE_OBJECT(handle)`.

## Когда запись существует

| Момент | Что происходит |
|---|---|
| Lua-биндер присваивает `db.storage[id] = {...}` | запись начинается: метатаблица карты `db.storage` (`db.script`) отдаёт таблицу в `npc_storage_bridge.install`, тот делает её прокси и берёт слот в движке (`_gw_internal.npc_storage.acquire`) — новое поколение. Сталкеры (`motivator_binder:reinit`, `xr_motivator.script`), монстры (`bind_monster.script`) и актор (`bind_stalker.script`) делают это в `reinit` |
| присваивание, когда `db.storage[id]` уже есть (биндер заменил таблицу без `db.del_obj`) | метатаблица карты ловит только **новый** ключ: новая таблица ложится в карту как есть, без прокси и без зеркала, а слот в движке остаётся за старой таблицей (тот же хэндл, её поля). Чтобы запись началась заново, сначала `db.del_obj(obj)` |
| ключ снят мимо `db.del_obj` (`db.storage[id] = nil`), слот в движке ещё жив, и затем присвоена новая таблица | для карты это новый ключ: старая запись заканчивается, начинается новая с другим поколением; хэндлы старой устаревают. С `-addon_debug` в лог: `~ [storage] entry of object <id> replaced while live: new generation` |
| `db.del_obj(obj)` в Lua | запись заканчивается (`npc_storage_bridge.release`) |
| `net_Destroy` объекта в движке | запись заканчивается — **после** `on_destroy` биндеров плагинов и событий `npc_on_net_destroy` / `actor_on_net_destroy` и **до** `net_destroy` Lua-биндера. Кто из `db.del_obj` и `net_Destroy` случился первым, тот и заканчивает запись; второй — пустой вызов |
| новое состояние Lua (перезапуск скриптового движка) | все записи сбрасываются вместе с ним; биндеры следующего уровня создают их заново |
| таблица с метатаблицей (объект класса) в `db.storage[id]` | прокси не ставится, зеркала нет, `storage_handle` даёт `0`; с отладкой в лог Lua: `npc_storage_bridge.install: db.storage[<id>] is an object with a metatable, not mirrored` |

Относительно колбэков биндера плагина (группа "[Биндеры объектов](../binders/#жизненный-цикл-колбэки)"): `on_reinit` приходит сразу после `reinit` Lua-биндера, так что для объектов, чей Lua-биндер создаёт запись в `reinit`, она уже есть в `on_reinit`, `on_load`, `on_spawn` и `on_update`, и ещё есть в `on_save` и `on_destroy` при уходе в офлайн. Объект без Lua-биндера, или чей биндер ещё не создал таблицу, записи не имеет: `storage_handle` возвращает `0`. Проверяйте результат, а не полагайтесь на класс объекта.

## Чтение

1. Индексы полей разрешите один раз — `storage_key_index("active_section")` в `on_init`; `-1` означает, что такого поля в этом движке нет (плагин собран под более новый список).
2. Хэндл берите у объекта — `storage_handle(id)`; `0` — записи нет.
3. Каждое чтение — `storage_get(handle, key, &out)`: `0` — хэндл устарел или ключ вне списка (`out` = `GWP_T_NIL`), `1` — значение в `out`.

Типы значения в `out`:

| `out.type` | Когда | Где значение |
|---|---|---|
| `GWP_T_NIL` | поле не выставлено или обнулено (`st.enemy_id = nil`) | — |
| `GWP_T_BOOL` | Lua `true` / `false` | `u.b` |
| `GWP_T_NUMBER` | любое число: числа Lua — всегда `double`, и целое, записанное плагином через `GWP_T_INT`, хранится и читается как `GWP_T_NUMBER` | `u.n` |
| `GWP_T_STRING` | строка; своя копия движка (не общий пул `shared_str`), живёт до следующей записи **этого** поля или до конца записи объекта — копируйте, если нужно дольше. Хранится по длине: байты `NUL` внутри строки Lua сохраняются, длину берите из `u.s.len` | `u.s` |
| `GWP_T_OBJECT` | Lua положила в поле игровой объект | `u.id` |
| `GWP_T_LUA_REF` | Lua положила таблицу, вектор, серверный объект — содержимое недоступно | — |

## Запись

`storage_set(self, handle, key, &value)` пишет поле **на обеих сторонах**: сначала в Lua-таблицу записи (скрипты видят значение сразу, обычным `st.field`), затем в копию движка. Разрешённые типы: `GWP_T_NIL` (стирает поле), `GWP_T_BOOL`, `GWP_T_INT`, `GWP_T_NUMBER`, `GWP_T_STRING`, `GWP_T_BYTES`; строку движок копирует по длине `u.s.len` (байты `NUL` внутри сохраняются), а строка с `u.s.ptr == NULL` считается `GWP_T_NIL` на обеих сторонах. `GWP_T_BYTES` — та же строка Lua с произвольными байтами: пишется как строка и читается обратно как `GWP_T_STRING`. Поле `reserved` значения должно быть `0`. Для поля `sub.field` подтаблица `sub` должна уже существовать на Lua-стороне, иначе `GWP_ERROR_INVALID_STATE` — движок не создаёт подтаблицы схем за скрипты.

**Правило владения.** Плагин пишет только свои поля. Скрипты не ждут, что их поля (`active_section`, `enemy_id`, `danger_flag`, ...) поменяются под ними: запись туда из плагина — способ сломать логику, а не API. Свободное поле для плагина — `plugin_note`: его ни один скрипт не пишет, читать его из Lua можно как `db.storage[id].plugin_note`. Смена `active_section` из плагина, как и из Lua, ставит объект в очередь перепроверки нативных эвалуаторов и действий GOAP.

## storage_handle

```c
GwpStorageHandle storage_handle(GwpObjectId id);
```

Хэндл живой записи объекта; `GWP_INVALID_STORAGE_HANDLE` (`0`), пока записи нет: до `reinit` Lua-биндера, у объекта без биндера, после ухода в офлайн, при вызове не с главного потока (в лог: `! [storage] storage_handle called outside the main thread, ignored`).

## storage_valid

```c
int storage_valid(GwpStorageHandle handle);
```

`1`, если хэндл указывает на живую запись того же поколения; `0` для `0`, устаревшего хэндла (запись закончилась, даже если у id уже есть новая) и при вызове не с главного потока (`! [storage] storage_valid called outside the main thread, ignored`).

## storage_key_index, storage_key_count, storage_key_name

```c
int32_t storage_key_index(const char* key);
uint32_t storage_key_count(void);
const char* storage_key_name(uint32_t key);
```

`storage_key_index` — индекс поля по имени (`"active_section"`, `"meet.gtfo"`), `-1` для `NULL`, пустой строки и имени вне списка. `storage_key_count` — длина списка, `storage_key_name` — имя по индексу (`NULL` вне списка; строка статическая). Эти три функции не проверяют поток и годятся для перебора списка при старте.

## storage_get

```c
int storage_get(GwpStorageHandle handle, uint32_t key, GwpValue* out);
```

Читает зеркалируемое поле: `1` и значение в `out`; `0` и `out` = `GWP_T_NIL`, если `out == NULL`, ключ вне списка, хэндл `0` или устарел, вызов не с главного потока (`! [storage] storage_get called outside the main thread, ignored`). Ошибочный аргумент в лог не пишется — функция рассчитана на вызов в горячем цикле. Типы значения — в разделе "[Чтение](#чтение)".

## storage_set

```c
GwpResult storage_set(const GwpPlugin* self, GwpStorageHandle handle, uint32_t key, const GwpValue* value);
```

| Возврат | Когда |
|---|---|
| `GWP_OK` | записано на обеих сторонах |
| `GWP_ERROR_NOT_MAIN_THREAD` | вызов не с главного потока (`! [storage] storage_set called outside the main thread, ignored`) |
| `GWP_ERROR_INVALID_ARGUMENT` | `self` или `value` — `NULL`; ключ вне списка; `value->reserved != 0` (с `-addon_debug`: `~ [plugin:<id>] storage_set '<поле>': the reserved field of the value is <N>, must be 0`); тип, который записать нельзя — вектор, объект, серверный объект, `LUA_REF`, массив (с `-addon_debug`: `~ [plugin:<id>] storage_set '<поле>': only nil, bool, int, number, string and bytes can be written`) |
| `GWP_ERROR_NOT_SUPPORTED` | тип значения из следующей версии API, этот движок его не знает (с `-addon_debug`: `~ [plugin:<id>] storage_set '<поле>': unknown value type <N>`); подтаблица `sub` — объект со своей метатаблицей, а не прокси моста: её метаметоды движок не вызывает (с `-addon_debug`: `~ [plugin:<id>] storage_set '<поле>': the '<sub>' table of this object has a metatable of its own, not written`) |
| `GWP_ERROR_NOT_FOUND` | хэндл `0` или устарел — записи объекта нет (объект ушёл в офлайн или записи не было; с `-addon_debug`: `~ [plugin:<id>] storage_set '<поле>': stale handle 0x<хэндл>`). Возьмите новый хэндл через `storage_handle` |
| `GWP_ERROR_INVALID_STATE` | Lua-сторона сейчас не может принять запись: у записи ещё нет подтаблицы `sub` для ключа `sub.field` — схема не инициализирована (с `-addon_debug`: `~ [plugin:<id>] storage_set '<поле>': the scripts have no '<sub>' table for this object yet`); скриптовый движок перезапущен и запись от прежнего состояния Lua. Повторите позже |

Порядок: сначала Lua-таблица, потом копия движка — при любом отказе обе стороны остаются как были. Результат сравнивайте с `GWP_OK`: следующая версия может вернуть код, которого нет в вашем заголовке.

## Lua-сторона: прокси записи

Мост `npc_storage_bridge.script` делает каждую запись `db.storage[id]` прокси, не меняя биндеры и схемы:

- поля записи лежат в отдельной **backing-таблице**; чтение `st.field` идёт через `__index = backing`, то есть обычным табличным поиском без вызова функции;
- запись `st.field = v` идёт через `__newindex`: значение кладётся в backing, и если ключ зеркалируемый — уходит в движок (`_gw_internal.npc_storage.set`); незеркалируемые поля просто лежат в backing;
- подтаблицы схем из списка (`st.meet`, `st.danger`, `st.overrides`, ...) оборачиваются так же в момент присваивания `st.meet = {}`; замена или снятие подтаблицы (`st.meet = nil`) обнуляет её поля в движке. Повторное присваивание той же подтаблицы (`st.meet = st.meet`) ничего не меняет; присваивание уже готовой прокси (снятой раньше или подтаблицы другого объекта) отправляет в движок её текущие поля, но дальнейшие записи в прокси другого объекта уходят в зеркало того объекта;
- прокси ставится на ту самую таблицу, которую создал биндер: `self.st` и `db.storage[id]` — один объект, как раньше;
- нативная запись плагина попадает в backing (сырой `rawset`, метаметоды скриптов не вызываются) и в движок, скрипты видят её обычным `st.field`.

Ограничения прокси, которые важно знать скриптам:

- `pairs` / `next` по записи видят **пустую таблицу** — по отдельной записи никто не итерирует, по карте `db.storage` можно (она обычная). Очищать запись — через `_g.empty_table(t)`: она берёт поля из backing (`npc_storage_bridge.backing_of`);
- `rawget` / `rawset` по записи минуют backing и зеркало — не использовать;
- без группы `storage` в движке (таблицы `_gw_internal.npc_storage` нет) мост ничего не делает, таблицы остаются обычными.

Функции моста для скриптов: `npc_storage_bridge.handle(id)` — хэндл живой записи числом (или `nil`), сверяется с тем, что плагин получил из `storage_handle`; `npc_storage_bridge.backing_of(t)` — backing-таблица прокси (или `nil` для обычной таблицы). Таблица движка `_gw_internal.npc_storage` (`acquire` / `release` / `set` / `keys` / `handle`) — внутренний интерфейс моста, из других скриптов её не вызывают; это не API для аддонов (см. "[Внутренние Lua-имена](../versioning/#внутренние-lua-имена)").

## Сообщения в логе

| Сообщение | Что случилось |
|---|---|
| `! [storage] storage_handle called outside the main thread, ignored` (также `storage_valid`, `storage_get`, `storage_set`) | функция вызвана из рабочего потока плагина; результат — `0` / `GWP_ERROR_NOT_MAIN_THREAD` |
| `~ [plugin:<id>] storage_set '<поле>': only nil, bool, int, number, string and bytes can be written` | только с `-addon_debug`: в `storage_set` передан вектор, объект, серверный объект, массив или `GWP_T_LUA_REF` |
| `~ [plugin:<id>] storage_set '<поле>': the reserved field of the value is <N>, must be 0` / `unknown value type <N>` | только с `-addon_debug`: `value->reserved != 0` (`GWP_ERROR_INVALID_ARGUMENT`) / тип значения из следующей версии API (`GWP_ERROR_NOT_SUPPORTED`) |
| `~ [plugin:<id>] storage_set '<поле>': stale handle 0x<хэндл>` | только с `-addon_debug`: хэндл `0` или устарел |
| `~ [plugin:<id>] storage_set '<поле>': the scripts have no '<sub>' table for this object yet` | только с `-addon_debug`: ключ `sub.field`, а подтаблицы у записи ещё нет; вернулся `GWP_ERROR_INVALID_STATE` |
| `~ [plugin:<id>] storage_set '<поле>': the '<sub>' table of this object has a metatable of its own, not written` | только с `-addon_debug`: подтаблица `sub` — объект со своей метатаблицей, а не прокси моста; её метаметоды движок не вызывает, вернулся `GWP_ERROR_NOT_SUPPORTED` |
| `~ [storage] entry of object <id> replaced while live: new generation` | только с `-addon_debug`: Lua-биндер присвоил `db.storage[id]` заново без `db.del_obj`; старые хэндлы устарели |
| `! [storage] npc_storage.<функция>: the object id must be a number, got <тип>` / `! [storage] npc_storage.<функция>: object id <n> is out of range` / `! [storage] npc_storage.acquire: the backing table is missing` | ошибка внутри Lua-моста (id не число, не в `0..65534`, нет backing-таблицы) — в нормальной работе не встречается |
| `npc_storage_bridge.install: db.storage[<id>] is an object with a metatable, not mirrored` | отладочный лог Lua (`utils.debug`): в карту положили объект класса, зеркала у этой записи нет |
| `! [storage] corrupted field '<поле>' (#<индекс>) of object <id> (generation <g>, live` / `released): <что нарушено>. Found by <путь> at frame <F>, time <T> ms; the slot was last found clean at frame <F0>, time <T0> ms` и следом `! [storage]   field at <адрес> (offset <смещение> in the slot at <адрес слота>, <размер> bytes): type=<тип> length=<длина> number=0x<биты double> string=<указатель>; raw: <байты поля в hex>` | поле зеркала испорчено чужой записью в память: нарушен инвариант (указатель или длина строки не под заголовком `STRING`, `STRING` без строки, `bool` не `0` / `1`, `object` не id, неизвестный тип и т.п.). Проверяется при записи из Lua и плагином, при `storage_get`, окончании записи и `storage_list`. Поле сбрасывается в `nil` (значение в Lua-таблице цело, зеркало получит его при следующей записи); окно `[F0, F]` — когда случилась порча. Печатаются первые 32 случая, затем `! [storage] 32 corrupted fields reported, further ones are only counted (storage_list)` |

## Консоль: storage_list

`storage_list` без аргумента печатает счётчики, `storage_list <id>` — зеркалируемые поля одной записи (только выставленные):

```
- [storage] 41 live entries, 109 mirrored key(s), 0 corrupted field(s) found
- [storage] storage_list <id> prints the mirrored fields of one entry
```

```
- [storage] 41 live entries, 109 mirrored key(s), 0 corrupted field(s) found
- [storage] object 1187, generation 3, handle 0x000304a3:
-   active_scheme                        string  'walker'
-   active_section                       string  'walker@home'
-   section_logic                        string  'logic'
-   stype                                number  0
-   activation_time                      number  1273412
-   danger_flag                          bool    0
-   __update_lane                        string  'near'
-   danger.type                          number  4
-   overrides.min_post_combat_time       number  10
-   overrides.max_post_combat_time       number  15
```

Первая строка: живые записи, длина списка полей и сколько испорченных полей найдено за сессию (см. `! [storage] corrupted field` в "[Сообщениях в логе](#сообщения-в-логе)"); перед печатью `storage_list <id>` проверяет все поля записи. Колонки: имя поля, тип (`bool`, `number`, `string`, `object`, `lua`), значение: строка в кавычках (до первого байта `NUL`, если он есть внутри), число как `%g` (`bool` — `0` / `1`, `object` — id), для `lua` — `(not a scalar)`. Для id без живой записи: `- [storage] object <id> has no live entry`.

## Отличия от чтения через Lua

| | Lua (`db.storage[id]`) | Plugin API |
|---|---|---|
| адресация | по id: после реюза id таблица уже другого объекта | хэндл с поколением: устаревший хэндл читается как «нет записи» |
| какие поля | все | только зеркалируемые (`storage_key_name`), остальное — `GWP_T_LUA_REF` или недоступно |
| подтаблицы схем | любые | только перечисленные поля перечисленных подтаблиц |
| числа | `number` | `GWP_T_NUMBER` (double), даже если плагин писал `GWP_T_INT` |
| таблица, объект в поле | значение | `GWP_T_LUA_REF` / `GWP_T_OBJECT` (id) |
| перебор полей | `pairs` по записи — пустая (прокси), по карте — работает | `storage_key_count` / `storage_key_name` — список полей, не записей |
| стоимость | доступ к таблице | вызов через границу без входа в Lua |

## Пример

Биндер на сталкеров: индексы полей разрешаются в `on_init`, в `on_update` читается активная секция и враг, в `plugin_note` пишется счётчик обновлений. Обёртки нет — сырые функции через `api()` и `self()` класса `gwp::Plugin`.

```cpp
#include <gwp/gwp.hpp>

#include <span>
#include <string>
#include <string_view>

class StorageWatch : public gwp::Plugin
{
    // Индексы зеркалируемых полей: разрешаются один раз, -1 - поля нет в этом движке.
    int32_t m_active_section = -1;
    int32_t m_enemy_id = -1;
    int32_t m_plugin_note = -1;

    struct Stalkers : gwp::Binder
    {
        StorageWatch* owner = nullptr;
        void on_update(std::span<const GwpBinderUpdate> batch) override
        {
            for (const GwpBinderUpdate& u : batch)
                owner->on_stalker_update(u.id);
        }
    } m_stalkers;

    GwpResult on_init() override
    {
        // Группа могла не попасть в этот движок: без неё индексы остаются -1 и ниже ничего не читается.
        if (!GWP_API_HAS(api(), storage_set))
        {
            log().warn("storage group is not available");
            return GWP_OK;
        }
        m_active_section = api()->storage_key_index("active_section");
        m_enemy_id = api()->storage_key_index("enemy_id");
        m_plugin_note = api()->storage_key_index("plugin_note");

        m_stalkers.owner = this;
        bind("AI_STL_S", nullptr, m_stalkers);
        return GWP_OK;
    }

    void on_stalker_update(GwpObjectId id)
    {
        // Хэндл берём на каждое чтение: 0 - записи ещё (или уже) нет, например у объекта без Lua-биндера.
        const GwpStorageHandle h = api()->storage_handle(id);
        if (h == GWP_INVALID_STORAGE_HANDLE || m_active_section < 0)
            return;

        GwpValue section;
        if (api()->storage_get(h, static_cast<uint32_t>(m_active_section), &section) && section.type == GWP_T_STRING)
        {
            // Строка живёт до следующей записи этого поля: для лога хватает, хранить - только копию.
            const std::string_view text(section.u.s.ptr, section.u.s.len);
            if (text.starts_with("combat"))
                log().info("stalker {} in section {}", id, text);
        }

        GwpValue enemy;
        if (m_enemy_id >= 0 && api()->storage_get(h, static_cast<uint32_t>(m_enemy_id), &enemy) &&
            enemy.type == GWP_T_NUMBER)
            log().info("stalker {} enemy {}", id, static_cast<GwpObjectId>(enemy.u.n)); // числа Lua - double

        if (m_plugin_note < 0)
            return; // поля нет в этом списке (мод его убрал): писать некуда
        // plugin_note - единственное поле, которое плагин может писать не глядя на скрипты.
        // Lua прочитает его как db.storage[id].plugin_note. Целое сохранится как number.
        GwpValue note;
        if (api()->storage_get(h, static_cast<uint32_t>(m_plugin_note), &note) && note.type == GWP_T_NUMBER)
            note = gwp::Value::number(note.u.n + 1.0);
        else
            note = gwp::Value::number(1.0);
        api()->storage_set(self(), h, static_cast<uint32_t>(m_plugin_note), &note);
    }
};

GWP_DEFINE_PLUGIN(StorageWatch)
```

Хэндл можно держать между кадрами (например, положить в состояние биндера в `on_spawn`), тогда перед чтением его проверяет сам `storage_get` — `0` означает, что запись закончилась; `storage_valid` нужен, когда хочется отличить «записи нет» от «запись сменилась» без чтения поля.

Готовый аддон-образец — `GlobalWar/addons/examples/gw_sample_binders`: раз в 10 секунд читает `active_section`, `active_scheme`, `enemy_id` и `meet.gtfo` одного сталкера, пишет ему `plugin_note` и сверяет прочитанное обратно значение.

## Функции группы

| Функция | Поток | Описание |
|---|---|---|
| `storage_handle(id)` | главный | хэндл живой записи объекта; `0` — записи нет |
| `storage_valid(handle)` | главный | `1`, если хэндл указывает на живую запись того же поколения |
| `storage_key_index(key)` | главный | индекс зеркалируемого поля по имени; `-1` — нет в списке |
| `storage_key_count()` | главный | сколько зеркалируемых полей |
| `storage_key_name(key)` | главный | имя поля по индексу; `NULL` вне списка |
| `storage_get(handle, key, out)` | главный | прочитать поле: `1` и значение, `0` — устаревший хэндл или неверный ключ |
| `storage_set(self, handle, key, value)` | главный | записать поле на обеих сторонах; `GWP_ERROR_INVALID_ARGUMENT`, `GWP_ERROR_NOT_FOUND`, `GWP_ERROR_INVALID_STATE`, `GWP_ERROR_NOT_SUPPORTED` — см. выше |

Типы: `GwpStorageHandle` (`0` = `GWP_INVALID_STORAGE_HANDLE`), макрос `GWP_STORAGE_HANDLE_OBJECT(handle)`.

Функции — в `GwpEngineApi` после `object_class_id`, версия 0.1. Проверка наличия группы: `GWP_API_HAS(api, storage_set)`.
