---
title: "Как сделать: ПДА — энциклопедия, метки, сообщения"
description: "Статья в энциклопедии, своя метка на карте ПДА и сообщение игроку. Заголовки, тексты и подсказки — id строк в text\\rus\\ и text\\eng\\, см. \"Как добавить свои строки перевода?\".…"
sidebar:
  label: "ПДА"
  order: 105
importedUpdated: 2026-11-20
---

Статья в энциклопедии, своя метка на карте ПДА и сообщение игроку. Заголовки, тексты и подсказки — id строк в `text\rus\` и `text\eng\`, см. "[Как добавить свои строки перевода?](../configs_strings/#как-добавить-свои-строки-перевода)". Свою вкладку ПДА — см. "[Интерфейс](../ui/)".

## Как добавить статью в энциклопедию ПДА?

Статьи — `configs\plugins\encyclopedia.ltx`: категории перечислены в `[encyclopedia]`, статьи — строками в секции категории. Заголовок — строка с id статьи, текст — строка `<id>_text`.

```ini
; gamedata\configs\plugins\mod_encyclopedia_my_npc.ltx
![encyclopedia_characters]
; id статьи; строки: encyclopedia_characters_my_npc и ..._text
encyclopedia_characters_my_npc
```

```lua
-- открыть статью: новость в ПДА и переход к статье
addons.encyclopedia_unlock("encyclopedia_characters_my_npc")
-- без новости и без перехода; проверка; ПДА сразу на статье
addons.encyclopedia_unlock("encyclopedia_characters_my_npc", {silent = true, select = false})
if addons.encyclopedia_is_unlocked("encyclopedia_characters_my_npc") then
  addons.encyclopedia_show("encyclopedia_characters_my_npc")
end
```

- Новая статья закрыта: название видно сразу, текст — после `encyclopedia_unlock` (старый вызов `dxr_encyclopedia.unlock_article(section)` работает так же). Флаги из шапки файла (`unlocked=1`, `tier`, режимы) скрипт вкладки сейчас не читает.
- Открытые статьи сохраняются в сейв. Исправлено 2026-11-14: раньше после загрузки сейва они снова показывались закрытыми (`guide_articles` хранился списком, а проверялся по ключу); старые сейвы читаются правильно. Подробно — "[Энциклопедия ПДА](../../lua_api/#энциклопедия-пда)".

Подробнее: код вкладки — `scripts\ui_pda_encyclopedia_tab.script`, `scripts\dxr_encyclopedia.script`.

## Как поставить метку на карту ПДА?

Тип метки — узел в `configs\ui\map_spots.xml`. Свой тип добавьте патчем XMLOverride: узел типа (его имя передаёт скрипт) и узел значка. У файла есть вариант `map_spots_16.xml` — патч нужен на оба. Метку на объект ставит `level.map_add_object_spot_ser(id, тип, подсказка)` или `level.map_add_object_spot(id, тип, подсказка)`. В сейв метка уходит, если у её типа в `map_spots.xml` есть атрибут `store` (любое значение, даже `store="0"`: движок проверяет только наличие) **или** её поставили вариантом `_ser`. Метка типа без `store`, поставленная без `_ser`, после загрузки пропадает. Плагин (`map_spot_add`) варианта `_ser` не имеет: его метка сохраняется только по `store`.

```xml
<?xml version="1.0" encoding="utf-8"?>
<!-- gamedata\configs\ui\mod_map_spots_my_npc.xml -->
<!-- то же - в mod_map_spots_16_my_npc.xml (вариант 16:9) -->
<map_spots>
  <!-- тип: значок на карте ПДА и на миникарте -->
  <my_npc_spot hint="st_my_npc_spot" override="add">
    <level_map spot="my_npc_spot_icon"/>
    <mini_map spot="my_npc_spot_icon"/>
  </my_npc_spot>
  <!-- значок: текстура базы -->
  <my_npc_spot_icon width="19" height="19" stretch="1"
      alignment="c" override="add">
    <texture>ui_inGame2_PDA_icon_Stalker_Trader</texture>
  </my_npc_spot_icon>
</map_spots>
```

```lua
-- метка на NPC аддона; подсказка - id строки
local function mark_npc()
  local id = get_story_object_id("my_npc")
  -- map_has_object_spot возвращает число: 0 - метки нет
  if id and level.map_has_object_spot(id, "my_npc_spot") == 0 then
    level.map_add_object_spot_ser(id, "my_npc_spot", "st_my_npc_spot")
  end
end
-- снять: level.map_remove_object_spot(id, "my_npc_spot")
```

- Типа нет в `map_spots.xml` — вылет `XML node not found in file map_spots.xml`. Без своего XML можно взять тип базы: `ui_pda2_trader_location`, `treasure` и др.
- Стрелку к метке за краем карты даёт атрибут `pointer` — имя узла-картинки из `map_spots.xml` (например, `pointer="quest_pointer"`): в `level_map` — на карте ПДА, в `mini_map` — на миникарте.
- NPC с `level_spot` в логике значок ставит сама игра — метка нужна для прочего.
- Метки на смарте иконка смарта не стирает: при смене владельца и после загрузки `sim_smart` меняет только свою иконку (`replace_smart_spot`), остальные метки объекта остаются. Метка, которую снял кто-то другой (`level.map_set_object_spot` снимает все метки объекта), сама не вернётся — проверяйте `map_has_object_spot` раз в несколько секунд и ставьте снова. Метки заданий аддона это делают сами — "[Как поставить метки на карте?](../quests/#как-поставить-метки-на-карте)".
- Подсказку, которая меняется (число предметов, владелец), строит функция-провайдер при показе: `addons.map_spot_hint_provider(id, тип, "модуль.функция")`. В отличие от `level.map_set_spot_hint_provider`, провайдер переживает сохранение — "[Подсказка метки после загрузки](../../lua_api/#подсказка-метки-после-загрузки)".
- Узнать, что метку сняли (скрипт, плагин, объект исчез, кончился `ttl`, метку заменили), — событие `map_spot_on_removed(id, spot_type)`. Оно приходит на следующем кадре, а не в момент снятия, и для всех меток, в том числе автоматических меток НПС, — фильтруйте по типу: "[Снятие метки на карте](../../lua_api/#снятие-метки-на-карте-map_spot_on_removed)". На старом движке без события проверяйте `level.map_has_object_spot`.
- Список всех меток карты — `level.map_spots([тип])` (массив `{id, type, user, serializable}`), о новой метке сообщает событие `map_spot_on_added(id, spot_type)`: "[Список меток карты](../../lua_api/#список-меток-карты-levelmap_spots)". Клики мыши по карте (левая, правая, средняя; по метке и по пустому месту) — `addons.register_map_click`, событие `map_on_click`: "[Клики по карте](../../lua_api/#клики-по-карте-addonsregister_map_click-и-событие-map_on_click)". Нужен новый движок.

Подробнее: [XMLOverride: патчи XML](../../patches/#xmloverride-патчи-xml).

## Как отправить сообщение в ПДА?

`news_manager.send_tip(db.actor, id строки, задержка в секундах, отправитель)`. Отправитель — ключ `news_manager.tips_icons` (`trader`, `barman`, `ecolog` ...) или NPC: тогда значок — его портрет.

```lua
-- через 2 секунды, значок торговца; вместо "trader" - объект NPC
news_manager.send_tip(db.actor, "st_my_npc_tip", 2, "trader")
```

- Игрок выключил SMS в настройках — сообщение не показывается. Заголовок — строка `st_tip`. Шестой аргумент — `story_id` отправителя: мёртвый или тяжелораненый не пишет.

Подробнее: `scripts\news_manager.script`.
