---
title: "Как сделать: новый мутант"
description: "Короткие ответы для аддона, который добавляет мутанта: секция существа, звуки, отряды в симуляции, лут. Всё делается патчами DLTX и Lua, файлы базы не копируются."
sidebar:
  label: "Мутанты"
  order: 100
importedUpdated: 2026-11-09
---

Короткие ответы для аддона, который добавляет мутанта: секция существа, звуки, отряды в симуляции, лут. Всё делается патчами DLTX и Lua, файлы базы не копируются.

## Как добавить нового мутанта?

Объявите секцию патчем и унаследуйте её от похожего мутанта базы (`configs\creatures\m_<вид>.ltx`). Класс, вид, анимации и поведение берутся у родителя. Свои у новой секции — только отличающиеся ключи.

```
my_dogs\
  addon.ltx
      [addon]: id, version, type
  gamedata\
    configs\creatures\mod_m_dog_my_dogs.ltx
        секция мутанта (патч m_dog.ltx и всего дерева system.ltx)
    meshes\monsters\my_dogs\my_dog.ogf
    meshes\monsters\my_dogs\my_dog_dead.ogf
        своя модель (необязательно)
    sounds\monsters\my_dogs\...
        свои звуки (необязательно)
```

```ini
; gamedata\configs\creatures\mod_m_dog_my_dogs.ltx
; Новый мутант от чёрной собаки базы: класс SM_DOG_S, species = dog
[my_dog_alpha]:dog_strong_black
; модель живого и мёртвого, путь от meshes\ без .ogf
visual          = monsters\my_dogs\my_dog
corpse_visual   = monsters\my_dogs\my_dog_dead
MaxHealthValue  = 1.6                 ; у собак базы 0.75...1.33
immunities_sect = my_dog_alpha_immunities

; Иммунитеты: множитель урона, меньше - крепче.
; Наследуем иммунитеты сильной собаки, меняем два ключа
[my_dog_alpha_immunities]:dog_immunities_strong
fire_wound_immunity = 0.3             ; пули
burn_immunity       = 0.4             ; огонь
```

- Проверка: `g_spawn my_dog_alpha` в консоли (сборки не MASTER_GOLD) — мутант появится у актора. В логе — `* [addon:my_dogs] ...mod_m_dog_my_dogs.ltx patches ...system.ltx`.
- Модель берите с костями и анимациями вида родителя: класс собаки ждёт анимации собаки.
- Правка `![dog_normal]` изменит всех собак базы. Для нового мутанта — новая секция.

Подробнее: [DLTX: синтаксис](../../patches/#синтаксис); модели — [Модели и текстуры](../models_textures/).

## Какие ключи обычно меняют?

| Ключ | Что задаёт |
|---|---|
| `visual`, `corpse_visual` | модель живого и трупа |
| `immunities_sect` | секция множителей урона по типам (`fire_wound_immunity`, `burn_immunity` ...) |
| `protections_sect` | броня шкуры (`skin_armor`, `hit_fraction_monster`) |
| `attack_params` | секция атак: 3-я колонка строки `stand_attack_N` — сила удара |
| `MaxHealthValue` | живучесть варианта (в базе 0.75 у слабых, 1.33 у чёрной собаки) |
| `sound_*` | звуки (вопрос ниже) |
| `icon` | иконка мутанта в ПДА |

- `class` и `species` не трогайте: см. "[Можно ли сделать свой вид мутанта?](./#можно-ли-сделать-свой-вид-мутанта)".
- `$spawn` нужен только редактору уровней, в игре он ни на что не влияет.

Подробнее: образцы — секции `[dog_*]` в `configs\creatures\m_dog.ltx`.

## Можно ли сделать свой вид мутанта?

Можно, но дорого. Для монстров группировка — это `species`. По нему движок берёт отношения (`[monster_relations]` в `creatures\game_relations.ltx`) и номер `team` (`[monster_communities]`). Неизвестный `species` — вылет `item not found, id`. Поэтому новый мутант берёт `species` и `class` родителя (`dog`, `boar`, `bloodsucker` ...).

Если свой вид всё-таки нужен:

- допишите его в **конец** `communities` секции `[monster_communities]`, с уникальным `team`: номера 107..127 (монстры) заняты, свободные — в "[Какой номер team дать новой группировке?](../factions/#какой-номер-team-дать-новой-группировке)";
- добавьте строку вида в `[monster_relations]` и новый столбец в **каждую** строку матрицы;
- выберите `class` из зарегистрированных в `scripts\class_registrator.script`;
- `species` используют и скрипты: окно разделки (`ui_mutant_loot.script`, по умолчанию выключено) знает только виды базы.

Совпадёт `team` с группировкой людей — монстры этого вида не видят её NPC и игрока и не нападают.

Подробнее: "[Какой номер team дать новой группировке?](../factions/#какой-номер-team-дать-новой-группировке)" (таблица номеров), [Что не подхватывается или требует перезапуска](../../troubleshooting/#что-не-подхватывается-или-требует-перезапуска).

## Как дать мутанту свои звуки?

Ключи `sound_*` — префиксы путей от `sounds\` без `.ogg`. Движок берёт файл `<префикс>.ogg` и нумерованные `<префикс>0.ogg`, `<префикс>1.ogg` ... — сколько есть.

```ini
![my_dog_alpha]
; sounds\monsters\my_dogs\idle_0.ogg, idle_1.ogg ...
sound_idle        = monsters\my_dogs\idle_
sound_aggressive  = monsters\my_dogs\attack_  ; преследует противника
sound_take_damage = monsters\my_dogs\hurt_
sound_die         = monsters\my_dogs\die_
```

- Остальные звуки (`sound_eat`, `sound_threaten`, `sound_panic` ...) остаются от родителя.
- Делайте звуки моно: стерео-звук движок (OpenAL) не размещает в пространстве, его не слышно «откуда».

Подробнее: [Как заменить звук игры?](../sounds_localization/#как-заменить-звук-игры)

## Как мутант попадёт в мир?

Мутанты живут отрядами (`faction = monster`). На логова (смарты с `lair = 1`) их ставит симуляция: отряд выбирается из списка уровня в опциях новой игры (вкладка мутантов). Проще всего дописать мутанта в отряды базы — он появится везде, где они:

```ini
; gamedata\configs\misc\squad_descr\mod_monsters_squads_my_dogs.ltx
; патч monsters_squads.ltx: дописать в состав стаи собак базы
![simulation_dog]
>npc_random = my_dog_alpha
```

Своя стая — своя секция. Имя начинайте с `simulation_` или `monster_sim_squad_`: только такие отряды видит вкладка мутантов в опциях.

```ini
; тот же файл: своя стая
[simulation_my_dogs]:online_offline_group
faction      = monster
npc_random   = my_dog_alpha, dog_strong_black
npc_in_squad = 3, 5
```

- Списки отрядов по уровням — опции игрока (`axr_options.ltx`), патч их не меняет. Свою стаю игрок добавляет в список сам, или её ставит Lua (следующий вопрос).
- Старый сейв: отряды, которые уже стоят в мире, не изменятся. Новый состав получат только новые отряды.

Подробнее: [Как описать свой отряд?](../world_spawn/#как-описать-свой-отряд)

## Как ставить свою стаю на логова без настройки игроком?

Хук на `sim_smart.spawn_mutants(smart, limit)`: его зовёт симуляция, когда логову положен отряд мутантов. Иногда создавайте свою стаю вместо отряда из опций.

```lua
-- gamedata\scripts\my_dogs_main.script ([lua] entry аддона)
function on_load(ctx)
  addons.hook("sim_smart.spawn_mutants", function(next, smart, limit)
    -- на каждом пятом логове - своя стая
    if math.random(5) == 1 then
      sim_squad.create_squad(smart, nil, nil, "simulation_my_dogs", nil, 1)
      return
    end
    return next(smart, limit)            -- иначе - как в базе
  end)
end
```

- Когда и сколько отрядов ставить, по-прежнему решает симуляция. Хук меняет только, какой отряд.

Подробнее: [Как изменить функцию базы, не копируя её скрипт?](../lua_gameplay/#как-изменить-функцию-базы-не-копируя-её-скрипт)

## Как заспавнить мутанта для проверки?

- Одного — `g_spawn my_dog_alpha` (у актора).
- Стаю на смарте — `run_string alun_utils.create_squad("simulation_my_dogs", "esc_smart_terrain_lair_far_east")`.
- Из кода аддона — `alife():create("my_dog_alpha", pos, lvid, gvid)` (см. "[Как поставить объект или NPC в точную точку?](../world_spawn/#как-поставить-объект-или-npc-в-точную-точку)").

Обе консольные команды — только в сборках без `MASTER_GOLD`.

Подробнее: "[Как выполнить Lua из консоли?](../console/#как-выполнить-lua-из-консоли)", "[Как быстро проверить свой предмет?](../console/#как-быстро-проверить-свой-предмет)".

## Какой лут даст мой мутант?

Части выдаются по **классу**, а не по секции: `itms_manager.loot_mutant` берёт секцию класса (`dog`, `boar` ...) из `configs\plugins\itms_manager.ltx`. Строка — `часть, количество, вероятность`. Мутант с классом собаки сам получит лут собаки. Свою часть сверх этого выдайте по событию осмотра трупа:

```ini
; gamedata\configs\misc\items\mod_mutant_part_my_dogs.ltx
; своя часть: модель и свойства - от хвоста собаки
[mutant_part_my_dog_fang]:mutant_part_dog_tail
inv_name       = st_my_dog_fang          ; id строк, не текст
inv_name_short = st_my_dog_fang
description    = st_my_dog_fang_descr
cost           = 900
```

```lua
-- gamedata\scripts\my_dogs_main.script
local function on_use(obj, who)
  if obj:section() ~= "my_dog_alpha" or obj:alive() then
    return
  end
  -- свой флаг: каждый труп даёт клык один раз
  if utils.load_var(obj, "my_dogs_looted") then
    return
  end
  utils.save_var(obj, "my_dogs_looted", true)
  alife():create("mutant_part_my_dog_fang", db.actor:position(),
    0, 0, db.actor:id())                 -- сразу в инвентарь актора
  news_manager.relocate_item(db.actor, "in", "mutant_part_my_dog_fang", 1)
end

function on_game_start()
  RegisterScriptCallback("monster_on_actor_use_callback", on_use)
end
```

```xml
<?xml version="1.0" encoding="utf-8"?>
<!-- gamedata\configs\text\rus\st_my_dogs.xml; в text\eng\ - те же id -->
<string_table>
	<string id="st_my_dog_fang"><text>Клык вожака</text></string>
	<string id="st_my_dog_fang_descr"><text>Клык вожака стаи.</text></string>
</string_table>
```

- Совсем другой лут вместо лута класса без правки скрипта базы не сделать: `loot_mutant` получает только класс.
- Ключи `Spawn_Inventory_Item_*` в секциях мутантов базы почти везде выключены, лут идёт скриптом.

Подробнее: [Как добавить новое оружие?](../items_npc/#как-добавить-новое-оружие) (новый предмет и строки).

## Чего не делать?

- Не меняйте `class` на свой: класс должен быть зарегистрирован в `class_registrator.script`, на нём держатся лут, статистика убийств и новости.
- Не вводите новый `species` без полного набора правок из вопроса выше: вылет при появлении мутанта.
- Не копируйте `m_dog.ltx` и `game_relations.ltx` целиком: копия теряет правки базы и конфликтует с другими аддонами. Только патчи.
- Не дописывайте `team` из занятых номеров: монстры перестанут замечать людей этого номера.

Подробнее: [Частые ошибки патчей](../../patches/#частые-ошибки).
