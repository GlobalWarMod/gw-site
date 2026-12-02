---
title: "Как сделать: модели и текстуры"
description: "Короткие ответы про аддоны с моделями, текстурами и ретекстурами. Подробности — по ссылкам в конце каждого ответа."
sidebar:
  label: "Модели и текстуры"
  order: 79
importedUpdated: 2026-11-09
---

Короткие ответы про аддоны с моделями, текстурами и ретекстурами. Подробности — по ссылкам в конце каждого ответа.

## Как сделать аддон со своей моделью и текстурами?

Положите `.ogf` в `gamedata\meshes\`, `.dds` в `gamedata\textures\` аддона, а предмет на этой модели объявите патчем DLTX. Свои файлы держите в папке с id аддона: так они не совпадут с файлами базы и других аддонов.

```
my_kettle\
  addon.ltx                               [addon]: id, version, type = content
  gamedata\
    meshes\dynamics\my_kettle\kettle.ogf  модель; имя текстуры зашито в OGF
                                          при экспорте: my_kettle\kettle
    textures\my_kettle\kettle.dds         текстура модели
                                          (путь = имя из OGF + .dds)
    textures\ui\ui_icon_equipment\items\my_kettle.dds
                                          иконка в инвентаре
                                          (у каждого предмета своя .dds)
    configs\mod_system_my_kettle.ltx      патч дерева system.ltx: новый предмет
    configs\text\rus\st_my_kettle.xml     название и описание
                                          (те же id - в text\eng\)
```

```ini
; gamedata\configs\mod_system_my_kettle.ltx
; Новая секция наследует базовую консерву: все параметры еды, HUD
; и размер иконки берутся у неё, меняем только модель, иконку и строки.
[my_kettle]:conserva
; путь от meshes\, с .ogf
visual         = dynamics\my_kettle\kettle.ogf
; путь от textures\ui\, без .dds
inv_icon       = ui_icon_equipment\items\my_kettle
; id строки, не текст
inv_name       = st_my_kettle
inv_name_short = st_my_kettle
description    = st_my_kettle_descr
```

- Модель и текстуры аддона видны игре, пока аддон работает; файлы игры не меняются.
- Проверка: `g_spawn my_kettle` в консоли (сборки не MASTER_GOLD) — предмет у ног; `addon_resource dynamics\my_kettle\kettle` — какой слой отдаёт модель.
- Новые файлы видны после перезапуска игры: список файлов аддона собирается при монтировании.

Подробнее: [Замена файлов и конфликты](../../files/#замена-файла-базы), рабочий образец предмета на модели аддона — `GlobalWar\addons\tests\test_alias`.

## Как заменить текстуру или модель базы?

Положите файл по тому же пути и с тем же именем, что у базы, в `gamedata\` аддона — игра возьмёт его вместо базового.

```
my_tex\
  addon.ltx                       [addon]: id, version, type = graphics
                                  (api_min не нужен - кода нет)
  gamedata\
    textures\wpn\wpn_ak74.dds     закрывает textures\wpn\wpn_ak74.dds базы
    meshes\dynamics\weapons\wpn_bas\wpn_ak74_n\wpn_ak74_n_world.ogf
                                  закрывает мировую модель АК базы
```

- В логе — `~ [addon:my_tex] replaces N base files (console: addon_files my_tex)`; `~` здесь пометка, а не ошибка.
- Точное имя базового файла (база лежит в архивах `.db`) подскажет `addon_resource textures\wpn\wpn_ak74`.
- Замена публичная: перекрасятся **все** модели, которые ссылаются на эту текстуру.

Подробнее: [Рецепт 1. Замена текстуры](../../recipes/#рецепт-1-замена-текстуры).

## Как дать моей модели свою текстуру, не трогая базовую?

Если модель аддона ссылается на базовое имя текстуры (например, сделана из базовой), положите свою текстуру под тем же именем и закройте её секцией `[private]`. Тогда её видят только модели этого аддона (через алиас `@<id>`), а модели базы берут базовую.

```ini
; addon.ltx
[addon]
id      = my_conserva
version = 1.0.0
type    = content

; Маски от корня gamedata\ аддона, по одной на строку, без "=" и значения;
; "*" - любые символы.
[private]
; своя версия базовой текстуры: только для моделей этого аддона
textures\item\item_food.dds
```

```
my_conserva\gamedata\
  meshes\dynamics\my_conserva\conserva.ogf  в OGF - базовое имя item\item_food
  textures\item\item_food.dds               приватная: игра и другие аддоны
                                            по-прежнему видят базовую
```

- Модель «принадлежит» аддону, из чьего слоя пришёл её `.ogf`: только у такой модели имя `item\item_food` заменяется на `@my_conserva\item\item_food`.
- Алиас работает только для текстур и моделей: не для звуков, партиклов, UI-текстур (`textures_descr`) и ссылок из ltx. `[private]` для `configs\`, `scripts\`, `sounds\` не ставьте — такие файлы не увидит никто.
- В логе — `* [addon:my_conserva] 1 private files (only under @my_conserva\)`.

Подробнее: [Приватные файлы](../../files/#приватные-файлы-private), [Алиас @&lt;id&gt;](../../files/#алиас-id), образец `GlobalWar\addons\tests\test_alias`.

## Как сделать ретекстур-пак?

Это обычный аддон с `type = graphics`, в котором лежат только заменённые `.dds` по путям базы. Кода нет — `api_min` не нужен.

```ini
; addon.ltx
[addon]
id      = my_hd_weapons
version = 1.0.0
; для каталога (фильтр по типу); движок от типа ничего не меняет
type    = graphics
```

```
my_hd_weapons\gamedata\textures\
  wpn\wpn_ak74.dds          только те файлы, которые вы действительно поменяли
  wpn\wpn_ak74_bump.dds     карта нормалей - если меняли и её
                            (см. следующий вопрос)
  wpn\wpn_ak74_bump#.dds
```

- Кладите файлы россыпью: архивы `.db` / `.xdb` внутри аддона не подключаются (`! FS: layer ...: archives are not mounted from a layer`).
- Не копируйте неизменённые файлы базы: каждый лишний файл — лишний конфликт с другими паками.
- Перед публикацией — `python gw_addon_tool.pyz check <папка аддона>` (код выхода 0 — READY).

Подробнее: [Устройство и подключение](../../layout/#раскладка-папки), [Публикация в каталоге](../../publishing/).

## Нужны ли .thm и bump-текстуры?

`.thm` (описание текстуры: bump, detail и т.п.) — отдельный файл рядом с `.dds`. Если вы его не положили, остаётся базовый `.thm` с тем же именем; кладите свой, только если меняете описание. Карту нормалей меняют парой файлов, имена которых указаны в `.thm`.

```
gamedata\textures\wpn\
  wpn_ak74.dds          цвет
  wpn_ak74.thm          необязательно: только если меняете описание
                        (bump_name, detail_name ...)
  wpn_ak74_bump.dds     пара карт нормалей - имена как в bump_name описания
  wpn_ak74_bump#.dds
```

- Для приватной текстуры (`@<id>`) без своего `.thm` берётся описание базовой; `bump_name` и `detail_name` переводятся в `@<id>\...`, если у аддона есть эти файлы. Для bump нужны **оба** файла (`<bump>.dds` и `<bump>#.dds`), иначе берётся общий.

Подробнее: [Алиас @&lt;id&gt;](../../files/#алиас-id).

## Что будет, если два аддона заменяют одну текстуру?

Текстуры, модели и звуки не сливаются: работает файл одного аддона — того, что **ниже в порядке аддонов**. Слияние бывает только у `.ltx`, `.xml` и `.script`.

```
~ [addons] 1 file(s) come from more than one addon: the one lower in the order of the addons wins, ... (console addon_conflicts)
~   conflict file textures\wpn\wpn_ak74.dds addons: my_hd_weapons, other_retex winner: addon:other_retex (order)
```

Как выбрать победителя:

- игрок: поменять порядок в лаунчере или выбрать файл на экране «Конфликты аддонов»; в игре — `addon_file_winner textures\wpn\wpn_ak74.dds my_hd_weapons` (записывает правило `file:` в `appdata\addons.ltx`);
- автор: `load_after = other_retex` в `[addon]` — «если он установлен, встать после него».

- Приватные файлы и файлы под `@<id>` конфликтов не дают.

Подробнее: [Конфликт файлов](../../files/#конфликт-файлов), [Кто побеждает](../../files/#кто-побеждает), [Порядок аддонов](../../layout/#порядок-аддонов).

## Как узнать, чей файл сейчас используется?

Консольные команды показывают состояние после последней сборки контента:

```
addon_resource wpn\wpn_ak74  какой слой сейчас отдаёт текстуру/модель
                             (все найденные варианты)
addon_resource @my_conserva\item\item_food
                             то же для приватной версии аддона
addon_files my_tex           что заменил аддон (was: base | <слой>),
                             приватные файлы, алиасы
addon_conflicts              все конфликты файлов и победители
```

- Те же данные — в `appdata\logs\addons_report.json` (`conflicts[]`).

Подробнее: [Консольные команды](../../files/#консольные-команды).

## Почему моя текстура или модель не появилась?

Проверьте по порядку:

| Симптом в логе или в игре | Что исправить |
|---|---|
| `folder 'textures' at the root of the addon is not mounted` | папки контента должны лежать в `gamedata\` аддона |
| `... move the contents of ... up into ...` | архив распакован в лишнюю папку (`my_tex\my_tex\addon.ltx`) |
| аддон `disabled`, `not listed in appdata/addons.ltx` | включите его в лаунчере или запускайте с `-addon_dir` |
| `addon_resource` показывает базу | путь или имя файла не совпадает с базой (опечатка, другая папка) |
| файл заменён, но в меню старая картинка | текстуры, которые держит главное меню, обновятся после перезапуска |
| модель аддона берёт базовую текстуру | у аддона нет файла с именем из OGF (проверьте `addon_resource @<id>\<имя>`) или имя в OGF начинается с `@` / `$` — такие имена не переписываются |

- Правки и новые файлы видны после перезапуска игры; `addon_reload` текстуры и модели не перечитывает.
- Алиас не действует на геометрию уровней, партиклы и материалы `world_material_N` / `hud_material_N`.

Подробнее: [Ограничения и диагностика](../../troubleshooting/).
