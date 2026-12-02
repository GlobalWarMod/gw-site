---
title: "Как сделать: звуки, музыка и локализация"
description: "Короткие ответы про звуковые аддоны, треки меню и аддоны-переводы. Подробности — по ссылкам в конце каждого ответа."
sidebar:
  label: "Звуки, музыка и локализация"
  order: 82
importedUpdated: 2026-11-09
---

Короткие ответы про звуковые аддоны, треки меню и аддоны-переводы. Подробности — по ссылкам в конце каждого ответа.

## Как заменить звук игры?

Положите `.ogg` по тому же пути, что у звука базы, в `gamedata\sounds\` аддона. У файла должен быть ogg-комментарий X-Ray (см. следующий вопрос).

```
my_sounds\
  addon.ltx                     [addon]: type = audio
  gamedata\sounds\
    weapons\ak74\ak74_draw.ogg  закрывает sounds\weapons\ak74\ak74_draw.ogg базы
    weapons\ak74\ak74_reload.ogg
```

- В логе — `~ [addon:my_sounds] replaces N base files (console: addon_files my_sounds)`; какой слой отдаёт звук — `addon_resource sounds\weapons\ak74\ak74_draw.ogg`.
- Два аддона с одним звуком не сливаются: работает файл аддона ниже в порядке (см. [Модели и текстуры](../models_textures/)).
- Правки видны после перезапуска игры; `addon_reload` звуки не перечитывает.

Подробнее: [Замена файла базы](../../files/#замена-файла-базы).

## Что такое ogg-комментарий и зачем он нужен?

В первом комментарии `.ogg` X-Ray хранит параметры звука: минимальную и максимальную дистанцию, громкость, тип звука для ИИ. Без комментария максимальная дистанция равна нулю, и движок звук не загружает.

- Проще всего взять параметры у заменяемого файла базы: добавьте комментарий X-Ray своим инструментом для ogg-комментариев (SDK или редактор комментариев), с теми же значениями.
- В сборках не MASTER_GOLD движок пишет `! Missing ogg-comment, file: ...` или `! Invalid ogg-comment version, file: ...`.

## Как дать оружию свои звуки?

Положите свои `.ogg` в свою папку и укажите их патчем DLTX. Пути звуков — от `sounds\`, без `.ogg`.

```
my_ak_sounds\gamedata\
  sounds\weapons\my_ak_sounds\draw.ogg      свои файлы - в папке с id аддона:
                                            не закроют чужие
  sounds\weapons\my_ak_sounds\reload.ogg
  configs\weapons\mod_weapon_sounds_my_ak_sounds.ltx
                                            патч weapons\weapon_sounds.ltx
```

```ini
; gamedata\configs\weapons\mod_weapon_sounds_my_ak_sounds.ltx
; Звуки АК-74 базы лежат в секции [wpn_ak74_sounds] (её наследует wpn_ak74_n).
![wpn_ak74_sounds]
snd_draw   = weapons\my_ak_sounds\draw  ; sounds\weapons\my_ak_sounds\draw.ogg
snd_reload = weapons\my_ak_sounds\reload
```

- Так звуки базы остаются на месте: аддон не конфликтует с другими звуковыми паками по файлам.
- Чужой звук в патче не нужен: ключи, которых нет в патче, остаются как в базе.

Подробнее: [Патчи конфигов](../../patches/#синтаксис).

## Как добавить трек в музыку главного меню?

Зарегистрируйте трек из Lua-части аддона: `addons.register_menu_track` в `on_load`. Треки аддонов играют после треков базы.

```
my_menu_music\
  addon.ltx
  gamedata\sounds\music\my_menu_music\theme.ogg   файл трека: россыпью, не в .db
  gamedata\scripts\my_menu_music_main.script      точка входа
  gamedata\configs\text\rus\st_my_menu_music.xml  название трека;
                                                  те же id - в text\eng\
```

```ini
; addon.ltx
[addon]
id      = my_menu_music
version = 1.0.0
type    = audio
api_min = 0.1.0                  ; у аддона есть код
[lua]
entry   = my_menu_music_main     ; gamedata\scripts\my_menu_music_main.script
```

```lua
-- gamedata\scripts\my_menu_music_main.script
function on_load(ctx)
  addons.register_menu_track{
    -- путь в sounds\ без .ogg
    file     = "music\\my_menu_music\\theme",
    -- id строки: название под кнопкой музыки
    title    = "st_my_menu_music_theme",
    -- размер файла в байтах: проверка, что файл тот самый
    size     = 3829,
    -- Adler-32 всего файла
    adler    = 2834429967,
  }
end
```

- `size` и `adler` посчитайте командой `python -c "import sys,zlib;b=open(sys.argv[1],'rb').read();print(len(b),zlib.adler32(b))" theme.ogg`. Без них трек играет, но в логе `not fully checked`; с неверными трек отклоняется.
- `duration` (мс) необязательна: без неё берётся длина звука.

Подробнее: [Музыка главного меню](../../lua_api/#музыка-главного-меню), образец — `GlobalWar\addons\tests\test_hooks`.

## Как сделать музыку или эмбиент, которые игрок выбирает?

Для альтернативы целой подсистеме есть слоты `audio.music` (музыка в игре), `audio.ambient` (эмбиент уровней), `ui.menu_music` (музыка меню). Аддон-провайдер кладёт свои файлы в набор слота: они накладываются, только пока игрок выбрал этот провайдер.

```ini
; addon.ltx
[addon]
id      = my_ambient
version = 1.0.0
type    = audio

[slot.audio.ambient]
name        = st_my_ambient_name     ; id строки: название в окне выбора
description = st_my_ambient_desc     ; id строки описания (необязательно)
```

```
my_ambient\
  addon.ltx
  gamedata\configs\text\rus\st_my_ambient.xml  строки названия - в общем
                                               контенте: они нужны до выбора
  slots\audio.ambient\gamedata\sounds\...      набор: звуки (и конфиги),
                                               которые заменяет провайдер
```

- Движок не проверяет, какие файлы в наборе: кладите то, что меняете.
- Смена провайдера — в главном меню без загруженной игры.

Подробнее: [Слоты](../../slots/).

## Почему звук не играет?

| Симптом | Причина |
|---|---|
| `Can't find sound '...'` в логе (сборки не MASTER_GOLD) | путь в конфиге не совпадает с файлом; путь пишется от `sounds\` и без `.ogg` |
| файл на месте, звука нет | нет ogg-комментария X-Ray или в нём нулевая дистанция |
| трек меню: `file missing or unreadable` | файл лежит в архиве `.db` или путь неверный |
| трек меню: `integrity check failed` / `unexpected file size` | `adler` или `size` не от этого файла |
| звук не сменился | папка `sounds\` не в `gamedata\` аддона; нужен перезапуск игры |

- `[private]` и алиас `@<id>` для звуков не работают: приватный звук не услышит никто.

Подробнее: [Ограничения и диагностика](../../troubleshooting/).

## Как сделать аддон-перевод?

Аддон `type = localization` с таблицами строк в `text\<язык>\`: строки с id базы заменяют её текст, потому что аддоны читаются после базы и при одинаковом id побеждает более поздний файл.

```
my_rus_fix\
  addon.ltx                                    [addon]: type = localization
  gamedata\configs\text\rus\st_my_rus_fix.xml  только строки, которые меняете
```

```xml
<?xml version="1.0" encoding="utf-8"?>
<!-- gamedata\configs\text\rus\st_my_rus_fix.xml - UTF-8 без BOM -->
<string_table>
	<string id="st_wpn_ak74_n">              <!-- id строки базы -->
		<text>АК-74 (исправленное название)</text>
	</string>
</string_table>
```

- В логе — `* [addon:my_rus_fix] replaces N strings of the base (rus)`.
- Можно класть файлы в подпапки: `text\rus\my_rus_fix\*.xml`.
- Аддону только со строками `api_min` не нужен.

Подробнее: [Таблицы строк](../../patches/#таблицы-строк).

## Как перевести строки другого аддона?

Те же id в своей таблице строк, и ваш аддон должен стоять **после** переводимого: строку, которую дали два аддона, получает тот, кто ниже в порядке.

```ini
; addon.ltx
[addon]
id         = other_pack_eng
version    = 1.0.0
type       = localization
; встать после other_pack, если он установлен: тогда побеждают ваши строки
load_after = other_pack
```

- При одинаковых id в логе — конфликт строк: `~ [addon:<id>] string id [<id>] (...) is given by addon '<другой>' too - '<победитель>' wins`. Для перевода это ожидаемо.
- Проверить победителя — консоль `dltx_conflicts`.

Подробнее: [Конфликты патчей](../../patches/#конфликты-патчей), [Зависимости и load_after](../../layout/#зависимости-и-load_after).

## Можно ли добавить новый язык?

Надёжно — нет: переводите строки существующего языка (`rus`, `eng`). Язык из `localization.ltx` движок проверяет при запуске, раньше, чем подключаются аддоны. Если там записан язык, папка `text\<код>\` которого есть только в аддоне, запуск останавливается ошибкой `Check localization.ltx!`.

- Список языков в настройках («Геймплей») — `rus` и `eng`.

## Как заменить шрифты?

Шрифты — файлы `gamedata\fonts\<язык>\<имя>.ttf`, имена берутся из `configs\fonts.ltx`. Если шрифта нет в папке текущего языка, движок ищет его в `fonts\eng\`.

```
my_fonts\gamedata\fonts\rus\Letterica.ttf  закрывает шрифт базы с тем же именем
```

- Шрифты держит главное меню: замена действует после перезапуска игры. Набор шрифтов на выбор игрока — слот `ui.fonts` (`apply = restart`).
- Кириллица в UTF-8 выводится через FreeType: шрифт должен содержать нужные символы.

Подробнее: [Слоты](../../slots/), [Ограничения](../../troubleshooting/#что-не-подхватывается-или-требует-перезапуска).
