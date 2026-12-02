---
title: "Plugin API: звук, партиклы и эффекторы"
description: "Группа effects: звуки, партиклы и эффекторы камеры (постпроцесс и анимация камеры актора), которые запускает плагин. Звуком и партиклами владеет движок, плагин получает на них…"
sidebar:
  label: "Звук, партиклы и эффекторы"
  order: 67
importedUpdated: 2026-11-18
---

Группа `effects`: звуки, партиклы и эффекторы камеры (постпроцесс и анимация камеры актора), которые запускает
плагин. Звуком и партиклами владеет движок, плагин получает на них **дескриптор** — непрозрачное число с поколением.

| Функция | Поток | Что делает | Lua-аналог |
|---|---|---|---|
| `sound_play_at(self, path, pos, volume, flags, out_sound)` | главный | звук в точке мира | `sound_object(path):play_at_pos(obj, pos, 0, sound_object.s3d)` |
| `sound_play_2d(self, path, volume, flags, out_sound)` | главный | звук «в голове» игрока | `sound_object(path):play(db.actor, 0, sound_object.s2d)` |
| `sound_play_attached(self, path, object, bone, volume, flags, out_sound)` | главный | звук, который каждый кадр следует за костью онлайн-объекта | — |
| `sound_stop(self, sound)` | главный | остановить свой звук | `snd:stop()` |
| `sound_is_playing(sound)` | главный | играет ли звук | `snd:playing()` |
| `particles_play_at(self, name, pos, dir, out_particles)` | главный | эффект в точке (с направлением) | `particles_object(name):play_at_pos(pos)` |
| `particles_attach(self, name, object, bone, out_particles)` | главный | эффект на кости объекта, следует за ней | `obj:start_particles(name, bone)` |
| `particles_stop(self, particles, flags)` | главный | остановить свой эффект (сразу или дать догореть) | `ps:stop()` / `ps:stop_deffered()` |
| `particles_is_playing(particles)` | главный | жив ли эффект | `ps:playing()` |
| `pp_effector_add(self, file, id, cyclic)` | главный | постпроцесс-эффектор `.ppe` | `level.add_pp_effector(file, id, cyclic)` |
| `pp_effector_remove(self, id)` | главный | плавно убрать постпроцесс | `level.remove_pp_effector(id)` |
| `pp_effector_set_factor(self, id, factor, speed)` | главный | сила постпроцесса | `level.set_pp_effector_factor(id, f, speed)` |
| `cam_effector_add(self, file, id, cyclic, out_length)` | главный | анимация камеры `.anm` | `level.add_cam_effector(file, id, cyclic, "")` |
| `cam_effector_remove(self, id)` | главный | убрать анимацию камеры | `level.remove_cam_effector(id)` |

Проверка наличия: `GWP_API_HAS(api, cam_effector_remove)`; `sound_play_attached` — `GWP_API_HAS(api, sound_play_attached)`
(шаг 2026-11-14, его же проверяет `GWP_API_HAS(api, task_async)`). Новости, HUD и метки PDA — на странице
"[Сообщения игроку и метки PDA](../feedback/)".

## Дескрипторы звука и партиклов

```c
typedef uint32_t GwpSound;      /* GWP_INVALID_SOUND = 0 */
typedef uint32_t GwpParticles;  /* GWP_INVALID_PARTICLES = 0 */
```

- Дескриптор — непрозрачное число: внутри номер ячейки и её **поколение** (16 бит). Каждое освобождение ячейки
  меняет поколение, поэтому старый дескриптор не попадёт в новый звук, занявший ту же ячейку: все функции его
  отвергают (`sound_is_playing` → `0`, `sound_stop` → `GWP_ERROR_NOT_FOUND`). Свободные ячейки занимаются по кругу
  (таблица сперва дорастает до 1024 ячеек), так что поколение одной ячейки делает круг лишь через десятки миллионов
  звуков. Хранить мёртвый дескриптор часами и потом звать по нему `*_stop` всё равно не стоит — обнуляйте его.
- Дескриптор звука не примет функция партиклов и наоборот.
- Дескриптор чужого плагина `*_stop` не останавливает (`GWP_ERROR_NOT_FOUND`).
- `out_sound` / `out_particles` может быть `NULL`: «запустить и забыть».

**Когда дескриптор умирает** (движок освобождает звук или эффект сам):

| Событие | Звук | Партиклы |
|---|---|---|
| звук доиграл / эффект догорел (не зацикленный) | да | да |
| `sound_stop` / `particles_stop` без флагов | да | да |
| `particles_stop` с `GWP_PARTICLES_STOP_DEFERRED` | — | когда догорят последние частицы |
| объект `particles_attach` ушёл в офлайн или удалён (даже если его id тут же занял новый объект) | — | эффект останавливается как отложенный и догорает на месте |
| объект `sound_play_attached` ушёл в офлайн или удалён (даже если его id тут же занял новый объект) | да, звук останавливается | — |
| плагин выгружен, упал или перезагружен (`plugin_reload`) | да | да |
| новая игра или загрузка сейва | да | да |
| уход с уровня (выход в меню, смена уровня) | да | да |

**Лимит:** `GWP_SOUND_MAX_PER_PLUGIN` (128) звуков и `GWP_PARTICLES_MAX_PER_PLUGIN` (128) эффектов одного плагина
одновременно. Сверх лимита — `GWP_ERROR_INVALID_STATE`; доигравшие освобождаются до проверки лимита.

## Звук

```c
GwpResult sound_play_at(const GwpPlugin* self, const char* path, const float pos[3], float volume, uint32_t flags,
    GwpSound* out_sound);
GwpResult sound_play_2d(const GwpPlugin* self, const char* path, float volume, uint32_t flags, GwpSound* out_sound);
GwpResult sound_stop(const GwpPlugin* self, GwpSound sound);
int       sound_is_playing(GwpSound sound);
```

- `path` — файл в `$game_sounds$` без `.ogg`, с обратными слешами: `"ambient\\rnd_outdoor\\rnd_crow_1"`.
- `volume` — громкость, `>= 0` (`1` — как записано).
- `flags`: `GWP_SOUND_LOOPED` — звук играет, пока его не остановят (или не наступит событие из таблицы выше).
  Неизвестный бит — `GWP_ERROR_NOT_SUPPORTED`.
- ИИ звук не слышит (тип `SOUND_TYPE_NO_SOUND`, как у `sound_object(path)` без второго аргумента).
- С ключом `-nosound` (или без звуковой карты) вызов успешен: звуковая система есть, но без устройства — звук не
  играет, `sound_is_playing` отвечает `0`, дескриптор освобождается при ближайшей уборке. Это не ошибка: плагин
  работает так же, как с выключенным звуком.

| Код | Когда |
|---|---|
| `GWP_ERROR_NOT_FOUND` | нет такого файла; `sound_stop` — звук уже доиграл или дескриптор чужой |
| `GWP_ERROR_INVALID_ARGUMENT` | нет `self`, `path` или `pos`, `path` длиннее 255 символов, `pos` с NaN или бесконечностью, громкость отрицательная или не число |
| `GWP_ERROR_INVALID_STATE` | лимит плагина; звуковой системы нет совсем (движок её уже уничтожил — выход из игры). С `-nosound` этого кода нет |

### Звук у кости объекта: sound_play_attached

```c
GwpResult sound_play_attached(const GwpPlugin* self, const char* path, GwpObjectId object, const char* bone,
    float volume, uint32_t flags, GwpSound* out_sound);
```

Звук плагина, который **каждый кадр** переносится на кость онлайн-объекта: НПС говорит, рация на поясе, мотор
машины. То же, что `sound_play_at`, только вместо точки — объект и кость.

- `bone` — имя кости; `NULL` или `""` — корневая кость объекта со скелетом, у объекта без скелета — его позиция.
- Реплика НПС голосом — кость головы `"bip01_head"`: звук идёт изо рта и следует за поворотами и анимациями.
- Объект ушёл в офлайн или удалён — звук останавливается, дескриптор освобождается.
- `GWP_ERROR_NOT_FOUND` — нет такого онлайн-объекта, кости (в том числе любая названная кость у объекта без
  скелета) или файла. Без уровня — `GWP_ERROR_INVALID_STATE`.
- Остальные правила — как у `sound_play_at`: `path`, `volume`, `flags` (`GWP_SOUND_LOOPED`), лимит
  `GWP_SOUND_MAX_PER_PLUGIN`, дескриптор, `sound_stop` / `sound_is_playing`, ИИ звук не слышит.

```cpp
// НПС произносит реплику: звук у его головы, а не в точке, где он стоял в момент запуска.
// self - описатель плагина: звук принадлежит плагину и уходит вместе с ним при выгрузке
GwpSound SayLine(const GwpEngineApi* api, const GwpPlugin* self, GwpObjectId npc, const char* line)
{
    if (!GWP_API_HAS(api, sound_play_attached)) // старый движок: звук в точке, без следования
        return GWP_INVALID_SOUND;

    GwpSound sound = GWP_INVALID_SOUND;
    // line - путь в $game_sounds$ без .ogg, например "characters_voice\\human\\stalker_1\\talk\\hello_1".
    // Громкость 1 - как записано; flags 0 - один раз, не по кругу
    const GwpResult r = api->sound_play_attached(self, line, npc, "bip01_head", 1.f, 0, &sound);
    if (r == GWP_ERROR_NOT_FOUND)
        return GWP_INVALID_SOUND; // нет файла, НПС уже офлайн или у модели нет кости bip01_head
    // Дескриптор нужен, чтобы оборвать реплику (sound_stop), если НПС перебили, или
    // не начинать следующую, пока sound_is_playing(sound) == 1
    return r == GWP_OK ? sound : GWP_INVALID_SOUND;
}
```

## Партиклы

```c
GwpResult particles_play_at(const GwpPlugin* self, const char* name, const float pos[3], const float dir[3],
    GwpParticles* out_particles);
GwpResult particles_attach(const GwpPlugin* self, const char* name, GwpObjectId object, const char* bone,
    GwpParticles* out_particles);
GwpResult particles_stop(const GwpPlugin* self, GwpParticles particles, uint32_t flags);
int       particles_is_playing(GwpParticles particles);
```

- `name` — эффект или группа библиотеки партиклов: `"explosions\\explosion_dynamite"`. Неизвестное имя —
  `GWP_ERROR_NOT_FOUND` (Lua здесь останавливает игру).
- `particles_play_at`: `dir` (может быть `NULL`) поворачивает эффект так, что его ось Z смотрит вдоль `dir`.
- `particles_attach`: эффект каждый кадр переносится на кость `bone` онлайн-объекта (`NULL` или `""` — корневая
  кость), ось эффекта смотрит вверх — как у `obj:start_particles`. В отличие от Lua, кость любая, а не только из
  списка `particle_bones` модели. `GWP_ERROR_NOT_FOUND` — нет такого онлайн-объекта или кости,
  `GWP_ERROR_INVALID_ARGUMENT` — у объекта нет скелета.
- Не зацикленный эффект заканчивается сам; зацикленный живёт до `particles_stop`.
- `particles_stop`: без флагов эффект исчезает сразу; `GWP_PARTICLES_STOP_DEFERRED` — эмиттеры гаснут, частицы
  догорают, дескриптор жив до конца (`particles_is_playing` = `1`). Неизвестный бит — `GWP_ERROR_NOT_SUPPORTED`.
- `GWP_ERROR_INVALID_ARGUMENT` — нет `self` или `name`; у `particles_play_at` — `pos == NULL`, `pos` или `dir` с NaN или
  бесконечностью, нулевой `dir`.
- Без уровня — `GWP_ERROR_INVALID_STATE`.

## Эффекторы камеры

```c
GwpResult pp_effector_add(const GwpPlugin* self, const char* file, uint32_t id, int cyclic);
GwpResult pp_effector_remove(const GwpPlugin* self, uint32_t id);
GwpResult pp_effector_set_factor(const GwpPlugin* self, uint32_t id, float factor, float speed);
GwpResult cam_effector_add(const GwpPlugin* self, const char* file, uint32_t id, int cyclic, float* out_length);
GwpResult cam_effector_remove(const GwpPlugin* self, uint32_t id);
```

- `file` — файл в `$game_anims$` (или в папке уровня): `.ppe` для постпроцесса (`"teleport.ppe"`), `.anm` / `.anms`
  для камеры (`"camera_effects\\hit_back_left.anm"`). Другое расширение — `GWP_ERROR_INVALID_ARGUMENT`, нет файла —
  `GWP_ERROR_NOT_FOUND` (Lua здесь останавливает игру). Проверяется только наличие файла: существующий, но битый
  файл (неверная версия формата `.anm` / `.anms`) загрузчик движка по-прежнему считает фатальной ошибкой, как и в Lua.
- **`id` — свой у каждого плагина**, `0..GWP_EFFECTOR_ID_MAX` (65535). Движок переводит его в свой диапазон: id
  плагинов и Lua (`level.add_pp_effector(file, 2006, ...)`) не пересекаются, двум плагинам не нужно договариваться.
  Тот же id того же плагина заменяет эффектор.
- `cyclic`: `1` — по кругу до удаления, `0` — один раз.
- `cam_effector_add` кладёт длину анимации в секундах в `out_length` (может быть `NULL`). Эффектор камеры движок
  подключает при следующем обновлении камеры; `cam_effector_remove` (и выгрузка плагина) снимает его и до этого.
- `pp_effector_remove` гасит постпроцесс плавно, за секунду, как Lua.
- `pp_effector_set_factor`: целевая сила (`0..1`) и скорость её изменения в секунду. NaN, бесконечность или
  отрицательная скорость — `GWP_ERROR_INVALID_ARGUMENT`.
- Эффекторы плагина снимаются, когда он выгружается или падает. Новая игра, загрузка и смена уровня убирают их вместе
  с актором.
- `id` больше `GWP_EFFECTOR_ID_MAX` — `GWP_ERROR_INVALID_ARGUMENT`. Без актора (игра не загружена) —
  `GWP_ERROR_INVALID_STATE`; `remove` / `set_factor` эффектора, который не играет, — `GWP_ERROR_NOT_FOUND`.

## Пример: аномальный выброс рядом с актором

```cpp
#include <gwp/gwp.hpp>

// Состояние плагина: дескрипторы, которые надо уметь остановить позже
struct Burst
{
    GwpSound hum = GWP_INVALID_SOUND;         // зацикленный гул
    GwpParticles glow = GWP_INVALID_PARTICLES; // зацикленное свечение на кости актора
};

// Свой id постпроцесса. Он живёт в пространстве плагина: с id Lua и других плагинов не пересечётся
constexpr uint32_t kBurstPp = 1;

void StartBurst(const GwpEngineApi* api, const GwpPlugin* self, Burst& burst, const float pos[3])
{
    if (!GWP_API_HAS(api, cam_effector_remove))
        return; // движок старее группы effects

    // 1. Разовый звук в точке: дескриптор не нужен - out_sound = NULL ("запустить и забыть")
    api->sound_play_at(self, "anomaly\\anomaly_gravy_blast1", pos, 1.f, 0, NULL);

    // 2. Зацикленный гул в голове игрока. Дескриптор сохраняем: без sound_stop он будет играть до выгрузки плагина
    //    или до выхода с уровня
    if (api->sound_play_2d(self, "ambient\\earthquake", 0.6f, GWP_SOUND_LOOPED, &burst.hum) != GWP_OK)
        burst.hum = GWP_INVALID_SOUND; // нет файла или лимит: просто без гула

    // 3. Вспышка в точке, направленная вверх (ось Z эффекта смотрит вдоль dir)
    const float up[3] = { 0.f, 1.f, 0.f };
    api->particles_play_at(self, "anomaly2\\gravi_anomaly_shield_00", pos, up, NULL);

    // 4. Свечение на голове актора: эффект сам следует за костью каждый кадр
    api->particles_attach(self, "anomaly2\\electra_idle_kill", api->actor_id(), "bip01_head", &burst.glow);

    // 5. Постпроцесс и тряска камеры. Нет файла - GWP_ERROR_NOT_FOUND вместо остановки игры
    api->pp_effector_add(self, "teleport.ppe", kBurstPp, 1);
    float length = 0.f;
    api->cam_effector_add(self, "camera_effects\\earthquake.anm", 1, 0, &length); // один раз, length - секунды
}

void StopBurst(const GwpEngineApi* api, const GwpPlugin* self, Burst& burst)
{
    // Мёртвый дескриптор (звук уже кончился, был выход с уровня) - не ошибка: GWP_ERROR_NOT_FOUND и ничего не
    // происходит, поэтому проверять sound_is_playing заранее не нужно
    api->sound_stop(self, burst.hum);
    burst.hum = GWP_INVALID_SOUND;

    // Свечение не обрываем, а даём догореть
    api->particles_stop(self, burst.glow, GWP_PARTICLES_STOP_DEFERRED);
    burst.glow = GWP_INVALID_PARTICLES;

    api->pp_effector_remove(self, kBurstPp); // плавно, за секунду
}
```

Имена файлов и эффектов в примере условные — берите существующие в ресурсах мода.

## Отличия от Lua

- В Lua объект `sound_object` / `particles_object` живёт, пока на него есть ссылка в скрипте, и останавливается
  сборщиком мусора. У плагина владелец — движок: звук и эффект живут до конца или до события из таблицы
  «Когда дескриптор умирает»; утечь после выгрузки плагина они не могут.
- Ошибки, на которых Lua останавливает игру (неизвестный эффект, нет файла анимации), здесь — код
  `GWP_ERROR_NOT_FOUND`. Битый файл анимации останавливает игру и здесь.
- Id эффекторов не нужно согласовывать с Lua и другими плагинами.
- `particles_attach` — свой эффект с дескриптором; `obj:start_particles` в Lua ставит эффект в общий
  проигрыватель объекта, остановить его можно только по имени.
