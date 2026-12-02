---
title: "Plugin API: персонаж - деньги, отношения, характеристики"
description: "Группа character: деньги, ранг, репутация, имя и группировка персонажа, личные отношения и отношения группировок, характеристики живых существ (здоровье, выносливость, радиация…"
sidebar:
  label: "Персонаж"
  order: 63
importedUpdated: 2026-11-18
---

Группа `character`: деньги, ранг, репутация, имя и группировка персонажа, личные отношения и отношения группировок,
характеристики живых существ (здоровье, выносливость, радиация и т.д.). На этой же странице — события
`npc_on_before_hit`, `monster_on_before_hit`, `relation_on_changed` и `relation_on_before_action`.

| Функция | Поток | Что делает |
|---|---|---|
| `character_money(id)` | главный | деньги персонажа (`obj:money()`); `0` — не персонаж (и монстр) |
| `character_give_money(self, id, amount)` | главный | дать или (отрицательное `amount`) забрать деньги (`give_money`) |
| `character_transfer_money(self, from, to, amount)` | главный | передать деньги от `from` к `to` (`transfer_money`) |
| `character_rank(id)` | главный | ранг онлайн-персонажа или монстра; `INT32_MIN` — нет |
| `character_reputation(id)` | главный | репутация онлайн-персонажа; `INT32_MIN` — нет |
| `character_name(id, out, cap)` | главный | имя, которое показывает игра (`character_name()`) |
| `character_set_rank(self, id, rank)` | главный | задать ранг, онлайн или офлайн |
| `character_set_reputation(self, id, reputation)` | главный | задать репутацию, онлайн или офлайн |
| `character_set_name(self, id, name)` | главный | задать имя, онлайн или офлайн |
| `character_set_community(self, id, community)` | главный | сменить группировку, онлайн или офлайн |
| `character_goodwill(from, to)` | главный | личное отношение `from` к `to` (`from:goodwill(to)`) |
| `character_set_goodwill(self, from, to, goodwill)` | главный | задать личное отношение (`set_goodwill`) |
| `character_force_goodwill(self, from, to, goodwill)` | главный | подобрать личное отношение так, чтобы итог стал `goodwill` (`force_set_goodwill`) |
| `character_attitude(from, to)` | главный | итоговое отношение, по которому движок решает «друг / враг» (`general_goodwill`) |
| `character_set_relation(self, from, to, relation)` | главный | сделать другом, нейтралом или врагом (`set_relation`) |
| `community_exists(community)` | главный | `1` — группировка с таким именем есть |
| `community_goodwill(community, who)` | главный | отношение группировки к персонажу |
| `community_set_goodwill(self, community, who, goodwill)` | главный | задать отношение группировки к персонажу |
| `community_change_goodwill(self, community, who, delta)` | главный | изменить отношение группировки к персонажу на `delta` |
| `community_relation(from, to)` | главный | отношение группировки `from` к группировке `to` |
| `community_set_relation(self, from, to, goodwill)` | главный | задать отношение группировки к группировке (не сохраняется движком) |
| `creature_condition(id, condition)` | главный | характеристика существа `GWP_COND_*`; `-1.f` — нет |
| `creature_set_condition(self, id, condition, value)` | главный | задать характеристику сразу (абсолютное значение) |
| `creature_change_condition(self, id, condition, delta)` | главный | изменить характеристику на `delta`, как свойства Lua (`obj.health = delta`) |
| `character_start_dialog(self, npc, disable_break)` | главный | актор начинает диалог с онлайн-персонажем, как по клавише «использовать» (`run_talk_dialog`) |

Проверка наличия: `GWP_API_HAS(api, creature_change_condition)`; `character_start_dialog` — `GWP_API_HAS(api, task_async)`
(шаг 2026-11-14, см. "[Версии и совместимость](../versioning/)").

Связанные функции других групп: группировка онлайн-персонажа (`character_community`), отношение существа к
существу (`creature_relation`), здоровье (`creature_health`, `creature_psy_health`) — в
"[Состояние НПС](../npc/#character_community)";
ранг и группировка офлайн-персонажа (`alife_object_rank`, `alife_object_community`) — в
"[Серверные объекты](../alife/)".

## Кто здесь персонаж

- **Персонаж** — инвентарный владелец с профилем: актор, сталкер, торговец. В ALife это серверный объект-«торговец»
  (`CSE_ALifeTraderAbstract`): у монстров его нет.
- **Монстр — не персонаж**, даже если у него есть инвентарь: профиля персонажа у него нет. Деньги
  (`character_money`, `character_give_money`, `character_transfer_money`), репутация (`character_reputation`) и
  итоговое отношение (`character_attitude`) монстра не принимают: функции записи отвечают
  `GWP_ERROR_INVALID_ARGUMENT`, функции чтения — значением «нет». Исключение — чтение ранга: у монстра он есть
  (из его ltx).
- **Существо** (`creature_*`) — любое живое существо: актор, сталкер, монстр.
- Функции-вопросы для неподходящего id возвращают значение «нет» из таблицы выше и в лог ничего не пишут. Вызов
  не с главного потока возвращает то же значение и пишет `! [character] <функция> called outside the main thread, ignored`.
- Функции, которые меняют игру, принимают `self` первым и отвечают кодом (см. "[Результат и ошибки](#результат-и-ошибки)").

## Деньги

```c
uint32_t  character_money(GwpObjectId id);
GwpResult character_give_money(const GwpPlugin* self, GwpObjectId id, int32_t amount);
GwpResult character_transfer_money(const GwpPlugin* self, GwpObjectId from, GwpObjectId to, uint32_t amount);
```

- Только **онлайн**-персонажи: актор, сталкер, торговец. `character_money` для всего остального — `0`.
- Монстр — владелец инвентаря без профиля персонажа: `character_money` для него `0`, `character_give_money` и
  `character_transfer_money` (монстр как `from` или `to`) — `GWP_ERROR_INVALID_ARGUMENT`.
- `character_give_money` — `obj:give_money(amount)`. Отрицательное `amount` забирает деньги. Если у персонажа меньше,
  чем забирается, — `GWP_ERROR_INVALID_STATE`, сумма не меняется. Сумма больше 32 бит — `GWP_ERROR_INVALID_ARGUMENT`.
- `character_transfer_money` — `from:transfer_money(amount, to)`. У `from` меньше `amount` —
  `GWP_ERROR_INVALID_STATE`; `from == to` или переполнение суммы у `to` — `GWP_ERROR_INVALID_ARGUMENT`.
- Новая сумма доходит до серверного объекта сетевым событием и остаётся в сейве.
- У персонажа с бесконечными деньгами (сюжетный торговец) сумма не уменьшается — так устроен сам движок.

## Ранг, репутация, имя и группировка

```c
int32_t   character_rank(GwpObjectId id);
int32_t   character_reputation(GwpObjectId id);
uint32_t  character_name(GwpObjectId id, char* out, uint32_t cap);
GwpResult character_set_rank(const GwpPlugin* self, GwpObjectId id, int32_t rank);
GwpResult character_set_reputation(const GwpPlugin* self, GwpObjectId id, int32_t reputation);
GwpResult character_set_name(const GwpPlugin* self, GwpObjectId id, const char* name);
GwpResult character_set_community(const GwpPlugin* self, GwpObjectId id, const char* community);
```

**Чтение — только онлайн.** `character_rank` / `character_reputation` — `obj:character_rank()` /
`character_reputation()`. У монстра тоже есть ранг — из его ltx, а репутации нет: `character_reputation` для
монстра — `INT32_MIN`. `INT32_MIN` — не онлайн или не персонаж (ранг офлайн-объекта — `alife_object_rank`). `character_name` — `obj:character_name()`: имя, которое показывает
игра; пишет в `out` не больше `cap - 1` байт и ноль, возвращает полную длину без нуля (`out` может быть `NULL`).
Принимает любого онлайн-владельца инвентаря, монстра тоже; `0` — не онлайн или не владелец инвентаря.

**Запись — онлайн и офлайн.**

- Онлайн-персонаж меняется так же, как Lua `set_character_rank` / `set_character_reputation` /
  `set_character_name`, и вместе с ним его серверный объект: значение остаётся в сейве и при следующем спавне.
- Офлайн-персонаж меняется на серверном объекте. Ранг и репутацию офлайн-персонажа движок задаёт при первом выборе
  его профиля, поэтому функция сначала выбирает профиль, а потом пишет значение — оно не перезапишется позже.
- Ранг монстра берётся из ltx: `character_set_rank` для монстра — `GWP_ERROR_INVALID_ARGUMENT`.
- `character_set_name` с пустым именем — `GWP_ERROR_INVALID_ARGUMENT`.
- `character_set_community` — `set_character_community(community)` Lua с текущими отрядом и группой: меняются
  группировка и команда движка (`team`), отряд и группа остаются. Команду меняет только живой персонаж, у мёртвого
  меняется лишь группировка. У офлайн-персонажа меняются группировка и команда серверного объекта: он выйдет в
  онлайн уже в новой группировке и команде. Неизвестная группировка — `GWP_ERROR_INVALID_ARGUMENT`.

## Личные отношения

```c
int32_t   character_goodwill(GwpObjectId from, GwpObjectId to);
GwpResult character_set_goodwill(const GwpPlugin* self, GwpObjectId from, GwpObjectId to, int32_t goodwill);
GwpResult character_force_goodwill(const GwpPlugin* self, GwpObjectId from, GwpObjectId to, int32_t goodwill);
int32_t   character_attitude(GwpObjectId from, GwpObjectId to);
GwpResult character_set_relation(const GwpPlugin* self, GwpObjectId from, GwpObjectId to, uint32_t relation);
```

Личное отношение хранится в реестре отношений ALife по id, поэтому работает для онлайн- и офлайн-персонажей:
актора, сталкеров, торговцев. Числа — те же, что в `configs\creatures\game_relations.ltx`.

- `character_goodwill` — `from:goodwill(to)`: личное отношение `from` к `to`. `0` (нейтрально) — его ещё не задавали.
- **Допустимые значения записи** — `-1000000 .. 1000000`; за этими границами — `GWP_ERROR_INVALID_ARGUMENT`. Это
  намного шире пределов конфигов и нужно, чтобы не переполнились суммы, которые считает движок (итоговое отношение
  складывает пять чисел).
- `character_set_goodwill` — `from:set_goodwill(value, to)`. Значение ограничивается пределами
  `personal_goodwill_limits`.
- `character_force_goodwill` — `from:force_set_goodwill(value, to)`: личное отношение подбирается так, чтобы
  вместе с частями группировок (отношение группировки `from` к `to` и отношение группировки к группировке) получилось
  `value`. Оба должны быть ALife-персонажами. Пределами `personal_goodwill_limits` **не ограничивается** — только
  диапазоном `-1000000 .. 1000000` выше.
- `character_attitude` — `from:general_goodwill(to)`: сумма, по которой движок решает «друг / враг»: личное
  отношение + репутация + ранг + отношение группировки к персонажу + отношение группировки к группировке. Только
  **онлайн**-персонажи (актор, сталкер, торговец); для монстра и всего остального — `0`.
- `character_set_relation` — `from:set_relation(relation, to)`: личное отношение становится значением
  `goodwill_friend` / `goodwill_neutal` / `goodwill_enemy` из `game_relations.ltx` (имя `goodwill_neutal` — так в
  самом конфиге). `relation` — `GWP_RELATION_FRIEND` (0), `GWP_RELATION_NEUTRAL` (1), `GWP_RELATION_ENEMY` (2).
  `GWP_RELATION_WORST_ENEMY` (3) отклоняется: Lua на нём падает. Работает и для офлайн-персонажей.
- `from == to` — `GWP_ERROR_INVALID_ARGUMENT`.

Числа `GWP_RELATION_*` — те же, что возвращает `creature_relation` и что в Lua `game_object.friend` / `neutral` /
`enemy`. `GWP_RELATION_WORST_ENEMY` бывает только в ответах о монстрах.

Каждое реальное изменение — событие [`relation_on_changed`](#relation_on_changed).

## Группировки

```c
int       community_exists(const char* community);
int32_t   community_goodwill(const char* community, GwpObjectId who);
GwpResult community_set_goodwill(const GwpPlugin* self, const char* community, GwpObjectId who, int32_t goodwill);
GwpResult community_change_goodwill(const GwpPlugin* self, const char* community, GwpObjectId who, int32_t delta);
int32_t   community_relation(const char* from, const char* to);
GwpResult community_set_relation(const GwpPlugin* self, const char* from, const char* to, int32_t goodwill);
```

Группировки задаются именами из `game_relations.ltx`: `"stalker"`, `"dolg"`, `"actor_dolg"` и т.д.

**Храните имя (id) группировки, а не её номер.** Список группировок перечитывается при каждой сборке контента в
главном меню: аддон может добавить группировку или изменить их порядок, и внутренние индексы движка после смены
контента могут стать другими. Плагин, загруженный при старте игры, проходит `on_load` ещё на данных базы, до
монтирования аддонов. Поэтому свои таблицы «по группировкам» плагин держит с ключом-именем и строит их при старте
партии (`alife_on_start`), а не в `on_load`:

```cpp
// Свои множители награды по группировкам. Ключ - имя: его движок понимает при любом наборе аддонов,
// а номер группировки в списке после смены контента может указывать уже на другую.
std::unordered_map<std::string, float> g_bounty;

// kBountyConfig - пары «имя группировки, множитель», прочитанные из своего ltx плагина
void OnAlifeStart()                                    // из подписки на alife_on_start: контент партии уже собран
{
    g_bounty.clear();                                  // набор группировок мог измениться после прошлой партии
    for (const auto& [name, factor] : kBountyConfig)
        if (api()->community_exists(name.c_str()))     // группировки может не быть в этом наборе аддонов
            g_bounty[name] = factor;
}
```

- `community_exists` — `1` для известного имени.
- `community_goodwill` — `relation_registry.community_goodwill(community, who)`: как группировка относится к
  персонажу (онлайн или офлайн). `0` — неизвестная группировка или отношение не задавали.
- `community_set_goodwill` / `community_change_goodwill` — `set_community_goodwill` / `change_community_goodwill`.
  Итог ограничивается пределами `community_goodwill_limits`. `who` должен быть ALife-персонажем. Само значение
  (`goodwill`) и прибавка (`delta`) — в диапазоне `-1000000 .. 1000000`, иначе `GWP_ERROR_INVALID_ARGUMENT`.
- `community_relation` — `relation_registry.community_relation(from, to)`. Отношение **направленное**: `(a, b)` и
  `(b, a)` — два разных значения. `0` — неизвестное имя.
- `community_set_relation` — `set_community_relation`: задаёт одно направление `from → to`. Значение — в диапазоне
  `-1000000 .. 1000000`, иначе `GWP_ERROR_INVALID_ARGUMENT`.
- **До загрузки данных группировок данных нет.** Плагины грузятся на старте игры раньше, чем движок читает
  группировки, их отношения, ранги и профили (это происходит до построения главного меню). Поэтому в `on_init` плагина,
  загруженного на старте, `community_exists` возвращает `0`, `community_goodwill` и `community_relation` — `0`, а
  `community_set_relation`, `community_set_goodwill`, `community_change_goodwill` и `character_set_community` —
  `GWP_ERROR_INVALID_STATE`. Читайте группировки по событию `addons_content_applied` или позже (`alife_on_start`).

**Таблица отношений группировок к группировкам движком не сохраняется.** Она собирается из конфигов (вместе с
файлами аддонов) при каждой сборке контента — на старте игры до построения меню, при смене слота или пака в меню — и
живёт в памяти процесса: загрузка сейва её не восстанавливает, к значениям конфигов её возвращает только
`relation_registry.reset_relations_to_default()` (событие `relation_on_changed` с видом `reset`). Плагин, который
меняет эту таблицу, хранит свои изменения сам (`save_write`, см. "[Данные в сейве](../save/)")
и повторяет их после каждой загрузки — см. "[Пример: отношения группировок в сейве](#пример-отношения-группировок-в-сейве)".

Скрипты мода ведут свою таблицу так же: `game_relations.set_factions_community_num_save` пишет пары в переменные
сейва актора, а Lua-событие `on_game_load` (оно приходит при спавне актора, после `alife_on_after_load`)
восстанавливает их. Если плагин меняет те же пары, повторяйте свои значения позже — в `actor_on_spawn`. На новой игре
`util_relations` при первом обновлении актора сбрасывает таблицу к конфигам и заново применяет свою.

Отношения группировки к персонажу (`community_goodwill`) хранятся в реестре отношений ALife и сохраняются вместе с ним.

## Характеристики существ

```c
float     creature_condition(GwpObjectId id, uint32_t condition);
GwpResult creature_set_condition(const GwpPlugin* self, GwpObjectId id, uint32_t condition, float value);
GwpResult creature_change_condition(const GwpPlugin* self, GwpObjectId id, uint32_t condition, float delta);
```

| Константа | Число | Что это | Lua |
|---|---|---|---|
| `GWP_COND_HEALTH` | 0 | здоровье, `-0.01 .. GWP_COND_HEALTH_MAX`; на `0` существо умирает | `obj.health` |
| `GWP_COND_POWER` | 1 | выносливость, `0 .. GWP_COND_POWER_MAX` | `obj.power` |
| `GWP_COND_RADIATION` | 2 | доза радиации, `0 ..` максимум существа (по умолчанию `1`) | `obj.radiation` |
| `GWP_COND_BLEEDING` | 3 | скорость кровотечения всех открытых ран; записать можно только закрытие ран | `obj.bleeding` |
| `GWP_COND_PSY_HEALTH` | 4 | пси-здоровье, `0 .. 1` | `obj.psy_health` |
| `GWP_COND_MORALE` | 5 | мораль, `0 .. 1` | `obj.morale` |
| `GWP_COND_SATIETY` | 6 | сытость, `0 .. 1`, только актор | `obj.satiety` (всегда `1`, см. ниже) |
| `GWP_COND_ALCOHOL` | 7 | опьянение, `0 .. 1`, только актор | — |
| `GWP_COND_HEALTH_MAX` | 8 | верхняя граница здоровья, `0 < max <= 1` (`1`, если ничто её не снизило); не сохраняется | — |
| `GWP_COND_POWER_MAX` | 9 | верхняя граница выносливости, `0.1 .. 1`; не сохраняется | — |

`GWP_COND_COUNT` (10) — число характеристик.

**Верхние границы не сохраняются.** `GWP_COND_HEALTH_MAX` и `GWP_COND_POWER_MAX` живут только в онлайн-объекте: при
следующем спавне существа (выход в онлайн) и при загрузке сейва они возвращаются к значениям из ltx. Плагин, которому
нужна постоянная граница, хранит её сам (`save_write`) и задаёт заново после спавна.

**creature_condition** — значение сейчас. `-1.f` — неизвестная характеристика, не онлайн-существо, сытость и
опьянение не у актора. Сытость — **настоящая** сытость актора: Lua `obj.satiety` всегда возвращает `1` (дефект
движка: читается базовый класс условий, а не условия актора).

**creature_set_condition** — абсолютное значение, сразу, с ограничением диапазоном:

- здоровье — как `set_health_ex` Lua: на `0` и ниже существо умрёт на своём следующем обновлении;
- кровотечение — только `0`: закрываются все раны. Другое значение — `GWP_ERROR_NOT_SUPPORTED`: раны появляются
  только от хитов;
- `GWP_COND_HEALTH_MAX` — `0 < max <= 1`, иначе `GWP_ERROR_INVALID_ARGUMENT`;
- `GWP_COND_POWER_MAX` — ограничивается диапазоном `0.1 .. 1`;
- то, что хиты и Lua изменили в этом кадре, добавится сверху на следующем обновлении существа.

**creature_change_condition** — так, как работают свойства Lua: в Lua `obj.health = x` **не задаёт** здоровье, а
добавляет `x`, и прибавка применяется на следующем обновлении условий существа (`UpdateCondition`). Функция делает
то же:

- здоровье, выносливость, радиация, пси-здоровье, мораль — `delta` добавляется на следующем обновлении. Отрицательная
  прибавка здоровья неуязвимому существу (режим бога) игнорируется, как в Lua;
- кровотечение — отрицательная `delta` закрывает раны на `|delta|` (Lua `obj.bleeding = amount` лечит на `amount`);
  `0` ничего не делает; положительная — `GWP_ERROR_NOT_SUPPORTED`;
- сытость, опьянение и обе верхние границы меняются сразу. Опьянение сразу ограничивается диапазоном `0 .. 1`:
  чтение сразу после вызова уже в диапазоне. Новая граница здоровья (текущая + `delta`) должна быть в пределах
  `0 < max <= 1`, иначе `GWP_ERROR_INVALID_ARGUMENT` и граница не меняется; граница выносливости ограничивается
  диапазоном `0.1 .. 1`.

Обе функции записи отказывают мёртвому существу (`GWP_ERROR_INVALID_STATE`), а для сытости и опьянения не у актора —
`GWP_ERROR_INVALID_ARGUMENT`. NaN и бесконечность — `GWP_ERROR_INVALID_ARGUMENT`.

## Диалог: character_start_dialog

```c
GwpResult character_start_dialog(const GwpPlugin* self, GwpObjectId npc, int disable_break);
```

Актор начинает диалог с онлайн-персонажем — как игрок, нажавший «использовать» на нём, или Lua
`db.actor:run_talk_dialog(npc, disable_break)`. Окно разговора открывается, только когда говорить могут оба: актор
жив и ещё не в диалоге, персонаж жив и разговор у него включён (`character_is_talk_enabled`). Персонаж может
отказаться.

- `disable_break = 1` — игрок не может выйти из диалога клавишей Esc, только фразой.
- `GWP_OK` — диалог начался (окно открыто).
- `GWP_ERROR_INVALID_STATE` — нет уровня или живого актора; актор уже в диалоге; персонаж отказался (разговор
  выключен, мёртв).
- `GWP_ERROR_NOT_FOUND` — с этим id нет онлайн-объекта; `GWP_ERROR_INVALID_ARGUMENT` — это не персонаж (или сам
  актор).
- Реплика НПС голосом — звук у кости головы: `sound_play_attached(self, path, npc, "bip01_head", ...)` группы
  "[Звук, партиклы и эффекторы](../effects/#звук-у-кости-объекта-sound_play_attached)".

```cpp
// Сталкер сам заговаривает с актором, когда тот подошёл ближе 3 м (проверка расстояния - в вызывающем коде).
// npc - id онлайн-сталкера, self() - описатель плагина: функция меняет игру и принимает его первым
void Approach(gwp::Plugin& plugin, GwpObjectId npc)
{
    const GwpEngineApi* api = plugin.api();
    if (!GWP_API_HAS(api, character_start_dialog))
        return; // старый движок: диалог только по клавише игрока

    // disable_break = 0: игрок может уйти из разговора по Esc - навязанный диалог не должен запирать игрока
    const GwpResult r = api->character_start_dialog(plugin.self(), npc, 0);
    if (r == GWP_ERROR_INVALID_STATE)
        return; // актор уже говорит, мёртв или сталкер не хочет говорить - попробуем при следующем подходе
    // GWP_OK - окно открыто; события диалога (фразы) идут дальше обычным путём, как у диалога игрока
}
```

## События

### npc_on_before_hit и monster_on_before_hit

Хит по **живому** сталкеру (`CAI_Stalker::Hit`) или монстру (`CBaseMonster::Hit`) до того, как движок начал его
обрабатывать. Отправляются, только если у события есть подписчики.

| # | Тип | Что |
|---|---|---|
| 0 | `OBJECT` | сталкер / монстр, по которому пришёл хит |
| 1 | `NUMBER` | сила хита — **сырая** сила оружия |
| 2 | `VEC3` | направление хита в мировых координатах |
| 3 | `OBJECT` или `NIL` | кто нанёс хит |
| 4 | `INT` | кость попадания, `-1` — без кости |
| 5 | `INT` | тип хита `GWP_HIT_*` (числа `hit.*` Lua, см. "[object_hit](../objects/#object_hit)") |
| 6 | `NUMBER` | импульс хита |

- **Сталкер:** событие приходит до иммунитета ранга и брони костей, до звука ранения, памяти о хите, Lua-колбэка
  `hit` и `npc_on_hit_callback`. Сила — та, что пришла от оружия, ещё без защиты НПС. По **неуязвимому** сталкеру
  событие не приходит: движок всё равно отбрасывает его хиты.
- **Монстр:** до брони шкуры, критического ранения, урона и `monster_on_hit_callback`. Не приходит для неуязвимого
  монстра и для хита столкновением, который монстр игнорирует.
- **Монстр, чей собственный `Hit` перехватывает хит раньше `CBaseMonster::Hit`,** события не получает: щит бюрера,
  фантом пси-собаки, кровосос с выключенными хитами столкновения. Крысы и вороны — не `CBaseMonster`, событий у них
  нет вообще.
- У полтергейста реакция на хит и у зомби ложная смерть срабатывают **и при отменённом хите**: они стоят в коде
  монстра вокруг вызова `CBaseMonster::Hit` и отмену хита не учитывают.
- Торговцы (`CAI_Trader`) и актор этих событий не получают. Для актора — `actor_on_before_hit_ex` с той же схемой
  (см. [ниже](#actor_on_before_hit_ex)) и скриптовое `actor_on_before_hit`.

**Результат.** Перед рассылкой результат — `NUMBER`, сила хита. Обработчик может записать:

| Результат после рассылки | Что сделает движок |
|---|---|
| `NUMBER` (конечное) больше `0` | новая сила хита; больше `FLT_MAX` — ограничивается `FLT_MAX` |
| `INT` больше `0` | новая сила хита |
| `NUMBER` или `INT` `<= 0` | хит **отменяется целиком**, как `false` |
| `BOOL` `false` | хит **отменяется целиком**: ни урона, ни импульса, ни колбэков |
| `BOOL` `true` | хит с исходной силой (аргумент 1) |
| `NIL`, NaN, бесконечность, другой тип | хит с исходной силой (аргумент 1) |

**Почему `0` — это отмена, а не «хит без урона».** После события движок сам добавляет урон: добивание раненого
сталкера — сила `1000`, у монстра с бронёй шкуры к силе прибавляется `powerMonster`. Хит с силой `0` всё равно
нанёс бы урон, поэтому «без урона» бывает только тогда, когда хита нет совсем. Отрицательное число тоже не
превращается в `0`, а отменяет хит.

**Результат общий, побеждает последний записавший.** Сначала результат меняют Lua-подписчики, потом нативные
плагины; следующий видит то, что записал предыдущий. `true` или `nil` возвращают исходную силу и **перечёркивают**
число, которое записал предыдущий подписчик. Поэтому читайте текущее значение результата, а не аргумент 1, если
хотите сложить свою поправку с чужой, и не пишите `true`, чтобы «пропустить» хит, — просто ничего не пишите.

- Нативный подписчик читает и меняет результат через `gwp::EventView` (`result_number`, `set_result_number`,
  `set_result(false)`) или напрямую `*event->result` (структура `GwpValue`, см.
  "[Результат события](../events/#результат-события)").
  `set_result` принимает только `bool`: вызов с числом не скомпилируется (`set_result(T) = delete`), новая сила
  записывается `set_result_number`.
- Lua-подписчик получает последним аргументом таблицу `{ret_value = сила}` и меняет `flags.ret_value`.
- Подписка пачками (`GWP_SUBSCRIBE_BATCH`) результата не видит: у записей пачки `result == NULL`.
- База сама подписана на `npc_on_before_hit` из Lua: резисты напарников игрока (`axr_companions.script`, приоритет
  `-100`, по умолчанию пули ×0.7, взрывы ×0.6) уменьшают силу хита по бойцу отряда-напарника. Плагин вызывается
  после всех Lua-подписчиков и видит силу уже с резистом, аргумент 1 — без него. См. "[Резисты напарников к
  урону](../../../addons/lua_api/#резисты-напарников-к-урону)".

### actor_on_before_hit_ex

Хит по **живому** актору в читаемом виде — замена `actor_on_before_hit` для плагинов. В скриптовом
`actor_on_before_hit` хит приходит плагину как `LUA_REF` (userdata Lua `hit`, полей не прочитать); здесь — числами,
по схеме `npc_on_before_hit`. Отправляется, только если у события есть подписчики. Добавлено 2026-11-14 (шаг
`GWP_API_HAS(api, task_async)`); строка события — в "[Списке событий](../events_list/)".

| # | Тип | Что |
|---|---|---|
| 0 | `OBJECT` | актор |
| 1 | `NUMBER` | сила хита **после** артефактов на поясе и Lua-обработчиков `actor_on_before_hit` |
| 2 | `VEC3` | направление хита в мировых координатах |
| 3 | `OBJECT` или `NIL` | кто нанёс хит |
| 4 | `INT` | кость попадания, `-1` — без кости |
| 5 | `INT` | тип хита `GWP_HIT_*` |
| 6 | `NUMBER` | импульс хита |

- **Порядок.** Сначала `_G.CActor__BeforeHitCallback` (Lua-событие `actor_on_before_hit`); если он пропустил хит —
  `actor_on_before_hit_ex`; потом Lua-колбэк `hit` и `actor_on_hit_callback`. Хит, который отменил Lua, сюда не
  приходит. Старое событие `actor_on_before_hit` не меняется.
- В режиме бога (неуязвимость) и по мёртвому актору не приходит.
- **Результат — как у `npc_on_before_hit`** (таблица выше): перед рассылкой `NUMBER` сила; подписчик пишет новую
  силу, `false` или силу `<= 0` — хит отменяется целиком (ни урона, ни колбэков); `true`, `nil` и другой тип —
  исходная сила. Результат общий, сначала Lua-подписчики, потом плагины, побеждает последний записавший.
- `GWP_SUBSCRIBE_OBJECT` с объектом-актором здесь работает: первый аргумент — `OBJECT` (у `actor_on_update` первый
  аргумент — `LUA_REF` биндера, фильтр по объекту там не срабатывает никогда).

```cpp
// Подписка в on_init(). Броня "на удачу": каждый пятый хит пулей по актору ослабляется на 25 %
subscribe("actor_on_before_hit_ex", [this](const gwp::EventView& e) {
    // Тип хита - аргумент 5; пулевые ранения - GWP_HIT_FIRE_WOUND
    if (e.integer(5, -1) != GWP_HIT_FIRE_WOUND)
        return;
    if (++m_bullet_hits % 5 != 0) // uint32_t m_bullet_hits - член класса плагина
        return;
    // Силу берём из результата, а не из аргумента 1: другой подписчик (Lua или плагин) мог её уже изменить,
    // и наша поправка должна сложиться с его, а не перечеркнуть её
    const double power = e.result_number(e.number(1));
    e.set_result_number(power * 0.75);
});
```

### relation_on_changed

Реальное изменение отношения в реестре. Отправляется, только если у события есть подписчики. Запись того же
значения события не даёт.

| # | `goodwill` | `community_goodwill` | `community_relation` | `reset` |
|---|---|---|---|---|
| 0 | `STRING` `"goodwill"` | `STRING` `"community_goodwill"` | `STRING` `"community_relation"` | `STRING` `"reset"` |
| 1 | `INT` id того, чьё отношение (`from`) | `STRING` группировка | `STRING` группировка `from` | `NIL` |
| 2 | `INT` id того, к кому отношение (`to`) | `INT` id персонажа | `STRING` группировка `to` | `NIL` |
| 3 | `NUMBER` прежнее значение | `NUMBER` прежнее значение | `NUMBER` прежнее значение | `NIL` |
| 4 | `NUMBER` новое значение | `NUMBER` новое значение | `NUMBER` новое значение | `NIL` |

- `goodwill` — личное отношение: `character_set_goodwill`, `character_force_goodwill`, `character_set_relation`,
  Lua `set_goodwill`, `change_goodwill`, `force_set_goodwill`, `set_relation`, и изменения, которые движок делает
  сам (действия реестра отношений при хитах, убийствах, помощи). У `force_set_goodwill` новое значение — личная часть,
  а не итог, который просили.
- `community_goodwill` — отношение группировки к персонажу: `community_set_goodwill`, `community_change_goodwill`,
  Lua `set_community_goodwill`, `change_community_goodwill` и действия движка.
- `community_relation` — отношение группировки к группировке: `community_set_relation`, Lua `set_community_relation`.
- `reset` — `relation_registry.reset_relations_to_default()` вернул таблицу группировок к конфигам. Приходит при
  **каждом** вызове, даже если таблица уже была как в конфигах и ничего не изменилось. Отдельные
  `community_relation` на каждую пару при этом не приходят.
- Новое значение `set_goodwill` / `set_community_goodwill` — уже после ограничения пределами из
  `game_relations.ltx`. У `force_set_goodwill` (`character_force_goodwill`) пределов нет: значение не ограничивается.
- Id приходят числами (`INT`), а не объектами: персонаж может быть офлайн.
- **Осторожно с изменением отношений внутри обработчика.** Обработчик, который сам меняет отношение (например,
  откатывает чужое изменение «назад»), вызывает `relation_on_changed` повторно, внутри себя. Откат, который снова
  меняет значение, гоняет событие по кругу до предела вложенности шины (32), дальше рассылка пропускается — и
  последние изменения подписчики уже не увидят. Проверяйте, что значение действительно нужно менять (сравнивайте с
  аргументом 4), и не откатывайте свои же записи.

### relation_on_before_action

Движок вот-вот изменит личное отношение к тому, кто действовал: актор или сталкер ударил сталкера, убил его или
помог ему в драке. Это действия реестра отношений (`RELATION_REGISTRY::Action`), их числа берутся из секции
`[action_points]` файла `configs\creatures\game_relations.ltx`. Событие с результатом: подписчик может заменить
изменение или отменить его. Отправляется, только если у события есть подписчики.

| # | Тип | Что |
|---|---|---|
| 0 | `STRING` | действие: `attack` (хит, который сталкер пережил), `kill` (убийство), `fight_help_human` / `fight_help_monster` (помощь в драке с человеком / монстром) |
| 1 | `OBJECT` | кто действовал: актор или сталкер |
| 2 | `OBJECT` | сталкер, по которому пришло действие (у помощи — тот, кому помогли) |
| 3 | `INT` | отношение этого сталкера к действующему до действия, `GWP_RELATION_*`; `-1` — неизвестно |
| 4 | `NUMBER` | изменение личного отношения, которое посчитал движок |
| 5 | `BOOL` | `attack`: взята таблица `danger_*` (у сталкера выбран враг — человек, враждебный действующему), иначе `free_*`; у остальных действий `false` |
| 6 | `INT` | `attack`: тип хита `GWP_HIT_*` (удар ножом приходит как `GWP_HIT_WOUND`); у остальных `-1` |
| 7 | `NUMBER` | `attack`: сколько здоровья снял хит, `0..1`; у остальных `0` |

- **Результат.** Перед рассылкой результат — `NUMBER`, изменение движка. Подписчик пишет другое число
  (`set_result_number`) или `false` (`set_result(false)`) — тогда отношение не меняется. `0` тоже отменяет
  изменение. Результат общий: сначала его получают Lua-подписчики, потом плагины, побеждает последний записавший.
  Читайте `result_number()`, а не аргумент 4, чтобы не перечеркнуть того, кто изменил число раньше.
- **Кому применяется.** Новое изменение получают все, кого движок и так менял: члены группы сталкера с теми же
  team / squad / group (у `kill` — без убитого). Часть группировки (`Sympathy`) меняется в той же пропорции.
  Репутация и ранг действующего меняются как обычно, их событие не трогает.
- **Когда не приходит.** Когда движок и так ничего не меняет: изменение `0`, хит сталкера по сталкеру, убийство
  своего сталкером той же группировки, `attack` чаще, чем раз в `min_attack_delta_time` при непрерывной стрельбе.
  Летальный хит даёт только `kill`, без `attack`.
- **Порядок.** `kill` приходит из `CEntityAlive::Die` раньше Lua-колбэка `death` и `npc_on_death_callback`.
  `fight_help_*` приходит внутри обработки хита, раньше `attack` того же хита. Записанные движком изменения потом
  приходят в `relation_on_changed`.
- Событие использует плагин `gw_npc` (часть `relation_guard`, настройки в `configs\plugins\gw_npc\relation_guard.ltx`): огонь
  по своим в бою смягчается, обида отряда копится и проходит со временем.

Пример: хит по своим взрывом стоит вдвое меньше.

```cpp
// Подписка в on_init(). Аргументы и результат - как в таблице выше
subscribe("relation_on_before_action", [this](const gwp::EventView& e) {
    // Только хиты актора: отношение сталкеров к другим сталкерам не трогаем
    if (e.string(0) != "attack" || e.object(1) != api()->actor_id())
        return;
    // Изменение берём из результата: другой подписчик мог его уже поменять
    const double delta = e.result_number(e.number(4));
    // Только штраф (бонус и -1 по врагу оставляем как есть) и только взрыв
    if (delta < -1.0 && e.integer(6, -1) == GWP_HIT_EXPLOSION)
        e.set_result_number(delta * 0.5); // движок сам округлит до целого
});
```

## Результат и ошибки

| Код | Когда |
|---|---|
| `GWP_OK` | изменение сделано |
| `GWP_ERROR_NOT_MAIN_THREAD` | вызов не с главного потока; в логе `! [plugin:<id аддона>] [character] <функция> called outside the main thread, ignored` |
| `GWP_ERROR_INVALID_ARGUMENT` | `self == NULL` (в логе `! [character] <функция> called without the plugin handle (self), ignored`); объект есть, но не персонаж / не существо (монстр для денег и записи ранга, репутации, имени, группировки; предмет и т.п.); `from == to`; пустое имя; неизвестная группировка; `relation` не `FRIEND` / `NEUTRAL` / `ENEMY`; значение или прибавка отношения вне `-1000000 .. 1000000`; сумма денег не помещается в 32 бита; неизвестная характеристика; сытость или опьянение не у актора; NaN или бесконечность; верхняя граница здоровья вне `0 < max <= 1` |
| `GWP_ERROR_NOT_FOUND` | объекта с этим id нет: для денег и характеристик — онлайн; для ранга, репутации, имени, группировки и отношений — ни онлайн, ни в ALife |
| `GWP_ERROR_NOT_SUPPORTED` | кровотечение: `creature_set_condition` не с `0`, `creature_change_condition` с положительной `delta` |
| `GWP_ERROR_INVALID_STATE` | нет игры (ALife) или уровня; у персонажа меньше денег, чем забирается или передаётся; существо мертво; `character_start_dialog` — нет живого актора, актор уже в диалоге, персонаж отказался |

Отказы, кроме вызова без `self` и не с главного потока, пишутся в лог только с ключом `-addon_debug`:
`~ [plugin:<id аддона>] <функция>: <причина>`.

## Пример: огонь по своим и пули по ветеранам

Плагин отменяет хиты сталкеров своей же группировки (огонь по своим) и снижает на 30 % силу пуль по ветеранам.

```cpp
#include <gwp/gwp.hpp>

#include <cstring>

// Хэндлы движка нужны внутри обработчика: передаём их через user
struct HitState
{
    const GwpEngineApi* api = nullptr;
    const GwpPlugin* self = nullptr;
};

// Ранг, с которого сталкер считается ветераном: строка rating в configs\creatures\game_relations.ltx
// (..., professional, 7000, veteran, 9000, ...) - ветеран начинается с 7000
constexpr int32_t kVeteranRank = 7000;

void GWP_CALL OnNpcBeforeHit(void* user, const GwpEvent* raw)
{
    const HitState& state = *static_cast<const HitState*>(user);
    const GwpEngineApi* api = state.api;
    // EventView читает аргументы и результат с проверкой типа: неверный тип даёт fallback, а не мусор из union
    const gwp::EventView event(raw);

    // Событие может отправить и плагин (event_emit) с меньшим числом аргументов или без результата: проверяем
    if (event.size() < 7 || !event.has_result())
        return;

    // Другой подписчик уже отменил хит (result = false) - ничего не делаем.
    // result_bool(true): fallback true, если результат не BOOL (обычно там NUMBER - сила)
    if (!event.result_bool(true))
        return;

    const GwpObjectId victim = event.object(0);
    if (victim == GWP_INVALID_OBJECT_ID)
        return;
    // Нападавшего может не быть (NIL): например, хит от аномалии - тогда object(3) даёт GWP_INVALID_OBJECT_ID
    const GwpObjectId who = event.object(3);
    const int64_t hit_type = event.integer(5, -1);

    // 1. Огонь по своим: у нападавшего та же группировка - отменяем хит целиком.
    // character_community (npc.md) возвращает NULL для объектов без инвентаря (аномалия), у монстра - "monster"
    if (who != GWP_INVALID_OBJECT_ID && who != api->actor_id())
    {
        const char* victim_community = api->character_community(victim);
        const char* who_community = api->character_community(who);
        if (victim_community && who_community && std::strcmp(victim_community, who_community) == 0)
        {
            // Пишем в общий результат BOOL false: движок не нанесёт ни урона, ни импульса, колбэков не будет.
            // Плагин, подписанный позже, может перезаписать результат: побеждает последний записавший
            event.set_result(false);
            return;
        }
    }

    // 2. Ветераны: только пули (GWP_HIT_FIRE_WOUND) и только ранг от kVeteranRank
    if (hit_type != GWP_HIT_FIRE_WOUND || api->character_rank(victim) < kVeteranRank)
        return;

    // Текущая сила - из результата, а не из аргумента 1: другой подписчик мог её уже изменить.
    // result_number понимает и NUMBER, и INT; если там другой тип (NIL от Lua), берём исходную силу из аргумента 1
    const double power = event.result_number(event.number(1));

    // Сила здесь сырая (до брони костей и иммунитета ранга), движок применит их уже к нашему числу.
    // Новую силу пишем set_result_number: set_result принимает только bool (вызов с числом не скомпилируется).
    // Число <= 0 отменило бы хит целиком - здесь power * 0.7 остаётся положительным
    event.set_result_number(power * 0.7);
}

// Подписка - из инициализации плагина. state должен жить, пока жива подписка (статическая переменная или поле класса)
bool SubscribeHits(HitState& state, const GwpEngineApi* api, const GwpPlugin* self)
{
    state.api = api;
    state.self = self;
    return api->event_subscribe(self, "npc_on_before_hit", &OnNpcBeforeHit, &state) != GWP_INVALID_SUBSCRIPTION_ID;
}
```

То же из Lua: таблица флагов приходит последним аргументом, сила — в `flags.ret_value`.

```lua
event_bus.subscribe("npc_on_before_hit", function(npc, power, dir, who, bone, hit_type, impulse, flags)
  -- Хит уже отменили (false) или кто-то записал не число - не вмешиваемся
  if type(flags.ret_value) ~= "number" then
    return
  end
  -- Пуля актора: who - game_object нападавшего или nil, hit_type - числа hit.* (bone здесь не нужен)
  if who and db.actor and who:id() == db.actor:id() and hit_type == hit.fire_wound then
    -- Удваиваем текущую силу: движок прочитает flags.ret_value после всех Lua-обработчиков
    flags.ret_value = flags.ret_value * 2
  end
end)
```

## Пример: отношения группировок в сейве

Движок не сохраняет таблицу «группировка к группировке». Плагин запоминает свои изменения, пишет их в свой блок
сейва и повторяет после загрузки.

```cpp
#include <gwp/gwp.hpp>

#include <map>
#include <sstream>
#include <string>
#include <utility>

// Изменения плагина: (from, to) -> значение. Это данные самого плагина, движок их не хранит
struct RelationsState
{
    const GwpEngineApi* api = nullptr;
    const GwpPlugin* self = nullptr;
    std::map<std::pair<std::string, std::string>, int32_t> changes;
};

// Меняем отношение и запоминаем его: только через эту функцию, чтобы ничего не потерять при сохранении
GwpResult SetCommunityRelation(RelationsState& state, const char* from, const char* to, int32_t goodwill)
{
    const GwpResult r = state.api->community_set_relation(state.self, from, to, goodwill);
    if (r == GWP_OK)
        state.changes[{ from, to }] = goodwill; // одно направление: (to, from) - другая запись
    return r;
}

// Повторить все изменения: таблица в памяти после загрузки может быть любой (конфиги или прошлая сессия)
void ApplyAll(RelationsState& state)
{
    for (const auto& [pair, goodwill] : state.changes)
        state.api->community_set_relation(state.self, pair.first.c_str(), pair.second.c_str(), goodwill);
}

// alife_on_start: новая сессия - сбрасываем своё состояние, данные сейва прочитаются позже (alife_on_load)
void GWP_CALL OnAlifeStart(void* user, const GwpEvent*)
{
    static_cast<RelationsState*>(user)->changes.clear();
}

// alife_on_before_save: пишем изменения текстом "from to value" по строке на пару
void GWP_CALL OnBeforeSave(void* user, const GwpEvent*)
{
    RelationsState& state = *static_cast<RelationsState*>(user);
    std::ostringstream text;
    for (const auto& [pair, goodwill] : state.changes)
        text << pair.first << ' ' << pair.second << ' ' << goodwill << '\n';
    const std::string data = text.str();
    // Версия формата 1: если формат поменяется, save_read вернёт номер, и старый сейв можно будет прочитать
    state.api->save_write(state.self, 1, data.data(), static_cast<uint32_t>(data.size()));
}

// alife_on_load: читаем свой блок; GWP_ERROR_NOT_FOUND - сейв без данных плагина, это не ошибка
void GWP_CALL OnLoad(void* user, const GwpEvent*)
{
    RelationsState& state = *static_cast<RelationsState*>(user);
    uint32_t version = 0;
    const void* data = nullptr;
    uint32_t size = 0;
    if (state.api->save_read(state.self, &version, &data, &size) != GWP_OK || version != 1)
        return;
    // Указатель принадлежит движку: разбираем сразу
    std::istringstream text(std::string(static_cast<const char*>(data), size));
    std::string from, to;
    int32_t goodwill = 0;
    while (text >> from >> to >> goodwill)
        state.changes[{ from, to }] = goodwill;
}

// actor_on_spawn: приходит после каждой загрузки и ПОСЛЕ Lua on_game_load, где скрипты мода
// восстанавливают свои пары. Применяем свои значения последними, чтобы их не перезаписали
void GWP_CALL OnActorSpawn(void* user, const GwpEvent*)
{
    ApplyAll(*static_cast<RelationsState*>(user));
}

bool InitRelations(RelationsState& state, const GwpEngineApi* api, const GwpPlugin* self)
{
    state.api = api;
    state.self = self;
    // Подписки - из инициализации плагина; state живёт столько же, сколько плагин
    return api->event_subscribe(self, "alife_on_start", &OnAlifeStart, &state) != GWP_INVALID_SUBSCRIPTION_ID &&
        api->event_subscribe(self, "alife_on_before_save", &OnBeforeSave, &state) != GWP_INVALID_SUBSCRIPTION_ID &&
        api->event_subscribe(self, "alife_on_load", &OnLoad, &state) != GWP_INVALID_SUBSCRIPTION_ID &&
        api->event_subscribe(self, "actor_on_spawn", &OnActorSpawn, &state) != GWP_INVALID_SUBSCRIPTION_ID;
}
```

## Правила

- Ранг, репутацию, имя и группировку офлайн-персонажа меняйте функциями этой группы: они пишут серверный объект,
  и значение доживает до спавна и сейва. Читать офлайн — `alife_object_rank` / `alife_object_community`.
- Для эффекта «как в Lua» (`obj.health = delta`) используйте `creature_change_condition`; для точного значения —
  `creature_set_condition`.
- Сытость актора читайте через `creature_condition(id, GWP_COND_SATIETY)`, не через Lua `obj.satiety`.
- Изменения таблицы группировок к группировкам храните сами и повторяйте после загрузки.
- В обработчике `npc_on_before_hit` / `monster_on_before_hit` читайте текущий результат, а не аргумент 1, и не
  затирайте `false` другого подписчика. Не пишите `true` или `nil` «на всякий случай»: это вернёт исходную силу и
  перечеркнёт чужое число.
- Чтобы хит не нанёс урона, отменяйте его (`false`): сила `<= 0` тоже отменяет хит целиком, а «хита без урона» не
  бывает — движок добавляет урон сам после события.
- Новую силу в нативном обработчике пишите `set_result_number` (или напрямую в `GwpValue` с типом `GWP_T_NUMBER`),
  а не `set_result`: у него есть только перегрузка для `bool`.
- `relation_on_changed` приходит и на изменения, которые движок делает сам (хит, убийство): обработчик должен быть
  дешёвым. Меняя отношение внутри обработчика, помните о повторном входе в событие (предел вложенности — 32).
- Значения отношений, которые пишет плагин, — в диапазоне `-1000000 .. 1000000`.
- Верхние границы здоровья и выносливости не сохраняются: задавайте их заново после спавна или загрузки.

## Отличия от Lua

- Lua-метод на объекте не того класса пишет ошибку скрипта и возвращает что-то по умолчанию; функции группы отвечают
  кодом или значением «нет» без записи в лог.
- Неизвестная группировка в Lua `relation_registry.community_goodwill` / `set_community_goodwill` /
  `community_relation` / `set_community_relation` — вылет игры (`R_ASSERT` «item not found»); здесь —
  `GWP_ERROR_INVALID_ARGUMENT` или `0`.
- `character_set_relation` с `GWP_RELATION_WORST_ENEMY` отклоняется; Lua `set_relation` на нём падает.
  `character_set_relation` работает и для офлайн-персонажей, Lua-метод — только для онлайн-объектов.
- `character_set_name` пишет и серверный объект: имя переживает сейв и уход в офлайн. Lua `set_character_name`
  меняет только клиентский объект.
- Ранг, репутацию, имя и группировку можно задать офлайн-персонажу; Lua-методы `game_object` есть только у
  онлайн-объектов.
- `character_give_money` не уводит сумму ниже нуля: при нехватке — `GWP_ERROR_INVALID_STATE`, сумма не меняется.
- Lua `obj.satiety` всегда `1`; `creature_condition` возвращает настоящую сытость актора.
- Lua-свойства (`obj.health = x` и т.д.) — прибавки на следующем обновлении; `creature_change_condition` повторяет
  это поведение, `creature_set_condition` задаёт абсолютное значение сразу.
- `npc_on_before_hit` / `monster_on_before_hit` приходят **до** урона и позволяют изменить или отменить хит;
  Lua-колбэки `npc_on_hit_callback` / `monster_on_hit_callback` приходят уже после.
