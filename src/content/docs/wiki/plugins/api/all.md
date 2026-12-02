---
title: "Plugin API: полный список"
description: "Plugin API 0.1.0: 422 функций движка, 237 методов C++-помощников."
sidebar:
  label: "Полный список API"
  order: 114
importedUpdated: 2026-11-18
---

> Страница создаётся автоматически скриптом `xray-16/src/gw_plugins/gen_plugin_api_index.py` из заголовков `gwp_api.h` и `gwp.hpp` при каждой сборке плагинов. Не редактируйте её вручную: изменения будут перезаписаны. Подробные описания — на страницах групп по ссылкам в таблицах.

Plugin API **0.1.0**: 422 функций движка, 237 методов C++-помощников.

Колонка «Поток»: **главный** — вызывать только с потока игровой логики (обычно это главный поток процесса, но не всегда, см. «Потоки» в [Правилах интерфейса](../conventions/#потоки)); **любой** — можно с любого потока.

## Функции движка (GwpEngineApi)

Вызываются через таблицу, которую движок передаёт в `gwp_plugin_init`: `api->имя(...)`.

| Функция | Сигнатура | Поток | Группа |
|---|---|---|---|
| `log` | `void log(const GwpPlugin* self, GwpLogLevel level, const char* text)` | любой | [Базовые функции](../core/) |
| `addon_id` | `const char* addon_id(const GwpPlugin* self)` | главный | [Базовые функции](../core/) |
| `addon_version` | `const char* addon_version(const GwpPlugin* self)` | главный | [Базовые функции](../core/) |
| `addon_dir` | `const char* addon_dir(const GwpPlugin* self)` | главный | [Базовые функции](../core/) |
| `engine_build_id` | `uint32_t engine_build_id(void)` | главный | [Базовые функции](../core/) |
| `is_main_thread` | `int is_main_thread(void)` | любой | [Базовые функции](../core/) |
| `is_debug_log` | `int is_debug_log(void)` | любой | [Базовые функции](../core/) |
| `event_id` | `GwpEventId event_id(const char* name)` | главный | [События](../events/) |
| `event_subscribe` | `GwpSubscriptionId event_subscribe(const GwpPlugin* self, const char* name, GwpEventHandler handler, void* user)` | главный | [События](../events/) |
| `event_unsubscribe` | `void event_unsubscribe(const GwpPlugin* self, GwpSubscriptionId subscription)` | главный | [События](../events/) |
| `event_declare` | `GwpResult event_declare(const GwpPlugin* self, const char* name, uint32_t flags)` | главный | [События](../events/) |
| `event_emit` | `GwpResult event_emit(const GwpPlugin* self, GwpEventId id, uint32_t argc, const GwpValue* argv, GwpValue* result)` | главный | [События](../events/) |
| `object_exists` | `int object_exists(GwpObjectId id)` | главный | [Игровые объекты](../objects/) |
| `object_section` | `const char* object_section(GwpObjectId id)` | главный | [Игровые объекты](../objects/) |
| `object_name` | `const char* object_name(GwpObjectId id)` | главный | [Игровые объекты](../objects/) |
| `object_position` | `int object_position(GwpObjectId id, float out_xyz[3])` | главный | [Игровые объекты](../objects/) |
| `object_is_alive` | `int object_is_alive(GwpObjectId id)` | главный | [Игровые объекты](../objects/) |
| `actor_id` | `GwpObjectId actor_id(void)` | главный | [Игровые объекты](../objects/) |
| `save_write` | `GwpResult save_write(const GwpPlugin* self, uint32_t data_version, const void* data, uint32_t size)` | главный | [Данные в сейве](../save/) |
| `save_read` | `GwpResult save_read(const GwpPlugin* self, uint32_t* data_version, const void** data, uint32_t* size)` | главный | [Данные в сейве](../save/) |
| `data_set` | `GwpResult data_set(const GwpPlugin* self, const char* key, const GwpValue* value, uint32_t flags)` | главный | [Шина данных](../data/) |
| `data_erase` | `GwpResult data_erase(const GwpPlugin* self, const char* key)` | главный | [Шина данных](../data/) |
| `data_get` | `GwpResult data_get(const char* key, GwpValue* out)` | главный | [Шина данных](../data/) |
| `timer_start` | `GwpResult timer_start(const GwpPlugin* self, const char* name, const char* event, double delay_seconds, double period_seconds, uint32_t flags, uint32_t argc, const GwpValue* argv)` | главный | [Таймеры](../timers/) |
| `timer_stop` | `GwpResult timer_stop(const GwpPlugin* self, const char* name)` | главный | [Таймеры](../timers/) |
| `timer_remaining` | `GwpResult timer_remaining(const GwpPlugin* self, const char* name, double* out_seconds)` | главный | [Таймеры](../timers/) |
| `game_time_ms` | `uint64_t game_time_ms(void)` | главный | [Таймеры](../timers/) |
| `game_time_factor` | `double game_time_factor(void)` | главный | [Таймеры](../timers/) |
| `event_subscribe_ex` | `GwpSubscriptionId event_subscribe_ex(const GwpPlugin* self, const char* name, const GwpSubscribeOptions* options, GwpEventHandler handler, void* user)` | главный | [События](../events/) |
| `event_declare_ex` | `GwpResult event_declare_ex(const GwpPlugin* self, const char* name, const char* schema, uint32_t flags)` | главный | [События](../events/) |
| `event_schema` | `const char* event_schema(GwpEventId id)` | главный | [События](../events/) |
| `ini_system` | `GwpIni ini_system(void)` | главный | [Конфиги](../ini/) |
| `ini_open` | `GwpIni ini_open(const GwpPlugin* self, const char* path)` | главный | [Конфиги](../ini/) |
| `ini_close` | `void ini_close(const GwpPlugin* self, GwpIni ini)` | главный | [Конфиги](../ini/) |
| `ini_generation` | `uint32_t ini_generation(void)` | главный | [Конфиги](../ini/) |
| `ini_section` | `GwpIniSection ini_section(GwpIni ini, const char* name)` | главный | [Конфиги](../ini/) |
| `ini_line_exists` | `int ini_line_exists(GwpIniSection section, const char* line)` | главный | [Конфиги](../ini/) |
| `ini_read_string` | `const char* ini_read_string(GwpIniSection section, const char* line, const char* def)` | главный | [Конфиги](../ini/) |
| `ini_read_number` | `double ini_read_number(GwpIniSection section, const char* line, double def)` | главный | [Конфиги](../ini/) |
| `ini_read_bool` | `int ini_read_bool(GwpIniSection section, const char* line, int def)` | главный | [Конфиги](../ini/) |
| `ini_read_vec3` | `int ini_read_vec3(GwpIniSection section, const char* line, float out_xyz[3])` | главный | [Конфиги](../ini/) |
| `ini_line_count` | `uint32_t ini_line_count(GwpIniSection section)` | главный | [Конфиги](../ini/) |
| `ini_line_at` | `int ini_line_at(GwpIniSection section, uint32_t index, const char** out_name, const char** out_value)` | главный | [Конфиги](../ini/) |
| `cvar_exists` | `int cvar_exists(const char* name)` | главный | [Консоль и профиль](../console/) |
| `cvar_get_int` | `int cvar_get_int(const char* name, int def)` | главный | [Консоль и профиль](../console/) |
| `cvar_get_float` | `double cvar_get_float(const char* name, double def)` | главный | [Консоль и профиль](../console/) |
| `cvar_get_string` | `uint32_t cvar_get_string(const char* name, char* out, uint32_t size)` | главный | [Консоль и профиль](../console/) |
| `cvar_register_int` | `GwpResult cvar_register_int(const GwpPlugin* self, const char* name, int def, int min, int max)` | главный | [Консоль и профиль](../console/) |
| `cvar_register_float` | `GwpResult cvar_register_float(const GwpPlugin* self, const char* name, double def, double min, double max)` | главный | [Консоль и профиль](../console/) |
| `cvar_set_int` | `GwpResult cvar_set_int(const GwpPlugin* self, const char* name, int value)` | главный | [Консоль и профиль](../console/) |
| `cvar_set_float` | `GwpResult cvar_set_float(const GwpPlugin* self, const char* name, double value)` | главный | [Консоль и профиль](../console/) |
| `console_execute` | `GwpResult console_execute(const GwpPlugin* self, const char* command)` | главный | [Консоль и профиль](../console/) |
| `console_execute_deferred` | `GwpResult console_execute_deferred(const GwpPlugin* self, const char* command)` | главный | [Консоль и профиль](../console/) |
| `profile_stage` | `uint32_t profile_stage(const GwpPlugin* self, const char* name)` | главный | [Консоль и профиль](../console/) |
| `profile_add` | `void profile_add(uint32_t stage, uint64_t ticks)` | любой | [Консоль и профиль](../console/) |
| `profile_ticks` | `uint64_t profile_ticks(void)` | любой | [Консоль и профиль](../console/) |
| `level_present` | `int level_present(void)` | главный | [Уровень и мир](../level/) |
| `level_name` | `const char* level_name(void)` | главный | [Уровень и мир](../level/) |
| `level_time_parts` | `int level_time_parts(uint32_t out_parts[7])` | главный | [Уровень и мир](../level/) |
| `level_object_count` | `uint32_t level_object_count(void)` | главный | [Уровень и мир](../level/) |
| `level_objects` | `uint32_t level_objects(GwpObjectId* out, uint32_t max)` | главный | [Уровень и мир](../level/) |
| `level_vertex_at_position` | `uint32_t level_vertex_at_position(const float xyz[3])` | главный | [Уровень и мир](../level/) |
| `level_vertex_valid` | `int level_vertex_valid(uint32_t vertex_id)` | главный | [Уровень и мир](../level/) |
| `level_vertex_position` | `int level_vertex_position(uint32_t vertex_id, float out_xyz[3])` | главный | [Уровень и мир](../level/) |
| `level_vertex_in_direction` | `uint32_t level_vertex_in_direction(uint32_t vertex_id, const float dir[3], float distance)` | главный | [Уровень и мир](../level/) |
| `level_ray_pick` | `int level_ray_pick(const float from_xyz[3], const float dir[3], float distance, uint32_t targets, GwpObjectId ignore, float* out_distance, GwpObjectId* out_object)` | главный | [Уровень и мир](../level/) |
| `info_has` | `int info_has(GwpObjectId owner, const char* info)` | главный | [Инфопоршни](../info/) |
| `info_give` | `GwpResult info_give(const GwpPlugin* self, GwpObjectId owner, const char* info)` | главный | [Инфопоршни](../info/) |
| `info_disable` | `GwpResult info_disable(const GwpPlugin* self, GwpObjectId owner, const char* info)` | главный | [Инфопоршни](../info/) |
| `info_time` | `uint64_t info_time(GwpObjectId owner, const char* info)` | главный | [Инфопоршни](../info/) |
| `info_count` | `uint32_t info_count(GwpObjectId owner)` | главный | [Инфопоршни](../info/) |
| `info_at` | `const char* info_at(GwpObjectId owner, uint32_t index)` | главный | [Инфопоршни](../info/) |
| `object_direction` | `int object_direction(GwpObjectId id, float out_xyz[3])` | главный | [Игровые объекты](../objects/) |
| `binder_register` | `GwpBinderId binder_register(const GwpPlugin* self, const char* class_id, const char* section_mask, const GwpBinderVTable* vtable, void* user)` | главный | [Биндеры объектов](../binders/) |
| `binder_unregister` | `GwpResult binder_unregister(const GwpPlugin* self, GwpBinderId binder)` | главный | [Биндеры объектов](../binders/) |
| `binder_object_count` | `uint32_t binder_object_count(GwpBinderId binder)` | главный | [Биндеры объектов](../binders/) |
| `object_class_id` | `uint32_t object_class_id(GwpObjectId id, char* out, uint32_t cap)` | главный | [Игровые объекты](../objects/) |
| `storage_handle` | `GwpStorageHandle storage_handle(GwpObjectId id)` | главный | [Хранилище объектов](../storage/) |
| `storage_valid` | `int storage_valid(GwpStorageHandle handle)` | главный | [Хранилище объектов](../storage/) |
| `storage_key_index` | `int32_t storage_key_index(const char* key)` | главный | [Хранилище объектов](../storage/) |
| `storage_key_count` | `uint32_t storage_key_count(void)` | главный | [Хранилище объектов](../storage/) |
| `storage_key_name` | `const char* storage_key_name(uint32_t key)` | главный | [Хранилище объектов](../storage/) |
| `storage_get` | `int storage_get(GwpStorageHandle handle, uint32_t key, GwpValue* out)` | главный | [Хранилище объектов](../storage/) |
| `storage_set` | `GwpResult storage_set(const GwpPlugin* self, GwpStorageHandle handle, uint32_t key, const GwpValue* value)` | главный | [Хранилище объектов](../storage/) |
| `enemy_filter_register` | `GwpCallbackId enemy_filter_register(const GwpPlugin* self, GwpEnemyFilterFn fn, void* user)` | главный | [Решения движка](../callbacks/) |
| `patrol_extrapolate_register` | `GwpCallbackId patrol_extrapolate_register(const GwpPlugin* self, GwpPatrolExtrapolateFn fn, void* user)` | главный | [Решения движка](../callbacks/) |
| `callback_unregister` | `GwpResult callback_unregister(const GwpPlugin* self, GwpCallbackId callback)` | главный | [Решения движка](../callbacks/) |
| `npc_enemy_filter_reset` | `GwpResult npc_enemy_filter_reset(const GwpPlugin* self, GwpObjectId npc)` | главный | [Решения движка](../callbacks/) |
| `evaluator_register` | `GwpEvaluatorId evaluator_register(const GwpPlugin* self, uint32_t planner, uint32_t property_id, const char* lua_name, GwpEvaluatorFn fn, void* user, uint32_t mode)` | главный | [Планировщик НПС](../goap/) |
| `evaluator_unregister` | `GwpResult evaluator_unregister(const GwpPlugin* self, GwpEvaluatorId evaluator)` | главный | [Планировщик НПС](../goap/) |
| `evaluator_set_mode` | `GwpResult evaluator_set_mode(const GwpPlugin* self, GwpEvaluatorId evaluator, uint32_t mode)` | главный | [Планировщик НПС](../goap/) |
| `evaluator_stats` | `int evaluator_stats(GwpEvaluatorId evaluator, GwpEvaluatorStats* out)` | главный | [Планировщик НПС](../goap/) |
| `npc_best_enemy` | `GwpObjectId npc_best_enemy(GwpObjectId npc)` | главный | [Состояние НПС](../npc/) |
| `npc_best_danger` | `int npc_best_danger(GwpObjectId npc, GwpDanger* out)` | главный | [Состояние НПС](../npc/) |
| `npc_memory_time` | `uint32_t npc_memory_time(GwpObjectId npc, GwpObjectId other)` | главный | [Состояние НПС](../npc/) |
| `npc_memory_position` | `int npc_memory_position(GwpObjectId npc, GwpObjectId other, float out_xyz[3])` | главный | [Состояние НПС](../npc/) |
| `character_community` | `const char* character_community(GwpObjectId id)` | главный | [Состояние НПС](../npc/) |
| `script_call` | `GwpResult script_call(const GwpPlugin* self, const char* function, uint32_t argc, const GwpValue* argv, GwpValue* result)` | главный | [Вызов Lua](../script/) |
| `level_time_ms` | `uint32_t level_time_ms(void)` | главный | [Уровень и мир](../level/) |
| `profile_zone_site` | `GwpZoneSite profile_zone_site(const GwpPlugin* self, const char* name, const char* file, uint32_t line, uint32_t color)` | главный | [Консоль и профиль](../console/) |
| `profile_zone_begin` | `GwpZone profile_zone_begin(GwpZoneSite site)` | любой | [Консоль и профиль](../console/) |
| `profile_zone_text` | `void profile_zone_text(GwpZone zone, const char* text, uint32_t length)` | любой | [Консоль и профиль](../console/) |
| `profile_zone_end` | `void profile_zone_end(GwpZone zone)` | любой | [Консоль и профиль](../console/) |
| `inventory_active_item` | `GwpObjectId inventory_active_item(GwpObjectId owner)` | главный | [Состояние НПС](../npc/) |
| `npc_feel_touch` | `uint32_t npc_feel_touch(GwpObjectId npc, GwpObjectId* out, uint32_t max)` | главный | [Состояние НПС](../npc/) |
| `object_visual` | `const char* object_visual(GwpObjectId id)` | главный | [Игровые объекты](../objects/) |
| `alife_object_squad` | `GwpObjectId alife_object_squad(GwpObjectId id)` | главный | [Серверные объекты](../alife/) |
| `alife_squad_commander` | `GwpObjectId alife_squad_commander(GwpObjectId squad)` | главный | [Серверные объекты](../alife/) |
| `npc_critically_wounded` | `int npc_critically_wounded(GwpObjectId npc)` | главный | [Состояние НПС](../npc/) |
| `npc_in_smart_cover` | `int npc_in_smart_cover(GwpObjectId npc)` | главный | [Состояние НПС](../npc/) |
| `planner_create` | `GwpPlannerId planner_create(const GwpPlugin* self, GwpObjectId npc)` | главный | [Планировщик НПС](../goap/) |
| `planner_destroy` | `GwpResult planner_destroy(const GwpPlugin* self, GwpPlannerId planner)` | главный | [Планировщик НПС](../goap/) |
| `planner_add_evaluator` | `GwpResult planner_add_evaluator(const GwpPlugin* self, GwpPlannerId planner, uint32_t property, const char* name, GwpEvaluatorFn fn, void* user)` | главный | [Планировщик НПС](../goap/) |
| `planner_add_action` | `GwpResult planner_add_action(const GwpPlugin* self, GwpPlannerId planner, uint32_t action_id, const char* name, const GwpActionVTable* vtable, void* user, const GwpWorldProperty* conditions, uint32_t condition_count, const GwpWorldProperty* effects, uint32_t effect_count)` | главный | [Планировщик НПС](../goap/) |
| `planner_set_goal` | `GwpResult planner_set_goal(const GwpPlugin* self, GwpPlannerId planner, const GwpWorldProperty* goal, uint32_t count)` | главный | [Планировщик НПС](../goap/) |
| `planner_update` | `GwpResult planner_update(const GwpPlugin* self, GwpPlannerId planner)` | главный | [Планировщик НПС](../goap/) |
| `planner_current_action` | `uint32_t planner_current_action(GwpPlannerId planner)` | главный | [Планировщик НПС](../goap/) |
| `planner_evaluate` | `int planner_evaluate(GwpPlannerId planner, uint32_t property)` | главный | [Планировщик НПС](../goap/) |
| `script_export` | `GwpResult script_export(const GwpPlugin* self, const char* name, GwpExportFn fn, void* user)` | главный | [Вызов Lua](../script/) |
| `npc_see` | `int npc_see(GwpObjectId npc, GwpObjectId other)` | главный | [Состояние НПС](../npc/) |
| `npc_set_movement_type` | `GwpResult npc_set_movement_type(const GwpPlugin* self, GwpObjectId npc, uint32_t movement_type)` | главный | [Движение и тело НПС](../npc_body/) |
| `npc_set_body_state` | `GwpResult npc_set_body_state(const GwpPlugin* self, GwpObjectId npc, uint32_t body_state)` | главный | [Движение и тело НПС](../npc_body/) |
| `npc_set_mental_state` | `GwpResult npc_set_mental_state(const GwpPlugin* self, GwpObjectId npc, uint32_t mental_state)` | главный | [Движение и тело НПС](../npc_body/) |
| `npc_set_path_type` | `GwpResult npc_set_path_type(const GwpPlugin* self, GwpObjectId npc, uint32_t path_type)` | главный | [Движение и тело НПС](../npc_body/) |
| `npc_movement_type` | `uint32_t npc_movement_type(GwpObjectId npc)` | главный | [Движение и тело НПС](../npc_body/) |
| `npc_target_movement_type` | `uint32_t npc_target_movement_type(GwpObjectId npc)` | главный | [Движение и тело НПС](../npc_body/) |
| `npc_target_body_state` | `uint32_t npc_target_body_state(GwpObjectId npc)` | главный | [Движение и тело НПС](../npc_body/) |
| `npc_target_mental_state` | `uint32_t npc_target_mental_state(GwpObjectId npc)` | главный | [Движение и тело НПС](../npc_body/) |
| `npc_is_body_turning` | `int npc_is_body_turning(GwpObjectId npc)` | главный | [Движение и тело НПС](../npc_body/) |
| `npc_movement_enabled` | `int npc_movement_enabled(GwpObjectId npc)` | главный | [Движение и тело НПС](../npc_body/) |
| `npc_enable_movement` | `GwpResult npc_enable_movement(const GwpPlugin* self, GwpObjectId npc, int enable)` | главный | [Движение и тело НПС](../npc_body/) |
| `npc_special_danger_move` | `int npc_special_danger_move(GwpObjectId npc)` | главный | [Движение и тело НПС](../npc_body/) |
| `npc_set_special_danger_move` | `GwpResult npc_set_special_danger_move(const GwpPlugin* self, GwpObjectId npc, int value)` | главный | [Движение и тело НПС](../npc_body/) |
| `npc_inactualize_patrol_path` | `GwpResult npc_inactualize_patrol_path(const GwpPlugin* self, GwpObjectId npc)` | главный | [Движение и тело НПС](../npc_body/) |
| `object_level_vertex` | `uint32_t object_level_vertex(GwpObjectId id)` | главный | [Игровые объекты](../objects/) |
| `object_hit` | `GwpResult object_hit(const GwpPlugin* self, GwpObjectId id, const GwpHit* hit)` | главный | [Игровые объекты](../objects/) |
| `npc_set_sight_type` | `GwpResult npc_set_sight_type(const GwpPlugin* self, GwpObjectId npc, uint32_t sight_type, int torso_look, int path)` | главный | [Взгляд НПС](../npc_sight/) |
| `npc_set_sight_position` | `GwpResult npc_set_sight_position(const GwpPlugin* self, GwpObjectId npc, uint32_t sight_type, const float* point_xyz)` | главный | [Взгляд НПС](../npc_sight/) |
| `npc_set_sight_direction` | `GwpResult npc_set_sight_direction(const GwpPlugin* self, GwpObjectId npc, uint32_t sight_type, const float dir[3], int torso_look)` | главный | [Взгляд НПС](../npc_sight/) |
| `npc_set_sight_object` | `GwpResult npc_set_sight_object(const GwpPlugin* self, GwpObjectId npc, GwpObjectId target, int torso_look, int fire_object, int no_pitch)` | главный | [Взгляд НПС](../npc_sight/) |
| `npc_sight_params` | `int npc_sight_params(GwpObjectId npc, GwpSightParams* out)` | главный | [Взгляд НПС](../npc_sight/) |
| `npc_add_animation` | `GwpResult npc_add_animation(const GwpPlugin* self, GwpObjectId npc, const char* name, int hand_usage, int use_movement_controller)` | главный | [Анимации НПС](../npc_anim/) |
| `npc_add_animation_at` | `GwpResult npc_add_animation_at(const GwpPlugin* self, GwpObjectId npc, const char* name, int hand_usage, const float position[3], const float rotation[3], int local_animation)` | главный | [Анимации НПС](../npc_anim/) |
| `npc_clear_animations` | `GwpResult npc_clear_animations(const GwpPlugin* self, GwpObjectId npc)` | главный | [Анимации НПС](../npc_anim/) |
| `npc_animation_count` | `int32_t npc_animation_count(GwpObjectId npc)` | главный | [Анимации НПС](../npc_anim/) |
| `npc_best_weapon` | `GwpObjectId npc_best_weapon(GwpObjectId npc)` | главный | [Оружие и предметы НПС](../inventory/) |
| `inventory_item_in_slot` | `GwpObjectId inventory_item_in_slot(GwpObjectId owner, uint32_t slot)` | главный | [Оружие и предметы НПС](../inventory/) |
| `npc_weapon_strapped` | `int npc_weapon_strapped(GwpObjectId npc)` | главный | [Оружие и предметы НПС](../inventory/) |
| `npc_weapon_unstrapped` | `int npc_weapon_unstrapped(GwpObjectId npc)` | главный | [Оружие и предметы НПС](../inventory/) |
| `npc_is_weapon_going_to_be_strapped` | `int npc_is_weapon_going_to_be_strapped(GwpObjectId npc, GwpObjectId item)` | главный | [Оружие и предметы НПС](../inventory/) |
| `npc_set_item` | `GwpResult npc_set_item(const GwpPlugin* self, GwpObjectId npc, uint32_t action, GwpObjectId item, uint32_t queue_size, uint32_t queue_interval)` | главный | [Оружие и предметы НПС](../inventory/) |
| `npc_aim_time` | `uint32_t npc_aim_time(GwpObjectId npc, GwpObjectId weapon)` | главный | [Оружие и предметы НПС](../inventory/) |
| `npc_set_aim_time` | `GwpResult npc_set_aim_time(const GwpPlugin* self, GwpObjectId npc, GwpObjectId weapon, uint32_t aim_time_ms)` | главный | [Оружие и предметы НПС](../inventory/) |
| `npc_use_smart_covers_only` | `int npc_use_smart_covers_only(GwpObjectId npc)` | главный | [Смарт-укрытия](../smart_cover/) |
| `npc_set_use_smart_covers_only` | `GwpResult npc_set_use_smart_covers_only(const GwpPlugin* self, GwpObjectId npc, int value)` | главный | [Смарт-укрытия](../smart_cover/) |
| `npc_set_dest_smart_cover` | `GwpResult npc_set_dest_smart_cover(const GwpPlugin* self, GwpObjectId npc, const char* cover_name)` | главный | [Смарт-укрытия](../smart_cover/) |
| `npc_dest_smart_cover_name` | `const char* npc_dest_smart_cover_name(GwpObjectId npc)` | главный | [Смарт-укрытия](../smart_cover/) |
| `npc_set_dest_loophole` | `GwpResult npc_set_dest_loophole(const GwpPlugin* self, GwpObjectId npc, const char* loophole_name)` | главный | [Смарт-укрытия](../smart_cover/) |
| `npc_set_smart_cover_target` | `GwpResult npc_set_smart_cover_target(const GwpPlugin* self, GwpObjectId npc, const float* point_xyz)` | главный | [Смарт-укрытия](../smart_cover/) |
| `npc_set_smart_cover_target_object` | `GwpResult npc_set_smart_cover_target_object(const GwpPlugin* self, GwpObjectId npc, GwpObjectId target)` | главный | [Смарт-укрытия](../smart_cover/) |
| `npc_clear_smart_cover_target_selector` | `GwpResult npc_clear_smart_cover_target_selector(const GwpPlugin* self, GwpObjectId npc)` | главный | [Смарт-укрытия](../smart_cover/) |
| `item_state` | `uint32_t item_state(GwpObjectId item)` | главный | [Оружие и предметы НПС](../inventory/) |
| `item_animation_slot` | `uint32_t item_animation_slot(GwpObjectId item)` | главный | [Оружие и предметы НПС](../inventory/) |
| `npc_has_script_animation_callback` | `int npc_has_script_animation_callback(GwpObjectId npc)` | главный | [Анимации НПС](../npc_anim/) |
| `npc_main_action` | `uint32_t npc_main_action(GwpObjectId npc)` | главный | [Состояние НПС](../npc/) |
| `npc_memory_visible_objects` | `uint32_t npc_memory_visible_objects(GwpObjectId npc, GwpObjectId* out, uint32_t max)` | главный | [Состояние НПС](../npc/) |
| `creature_relation` | `int creature_relation(GwpObjectId id, GwpObjectId other)` | главный | [Состояние НПС](../npc/) |
| `npc_wounded` | `int npc_wounded(GwpObjectId npc)` | главный | [Состояние НПС](../npc/) |
| `npc_best_danger_dependent` | `GwpObjectId npc_best_danger_dependent(GwpObjectId npc)` | главный | [Состояние НПС](../npc/) |
| `creature_health` | `float creature_health(GwpObjectId id)` | главный | [Состояние НПС](../npc/) |
| `creature_psy_health` | `float creature_psy_health(GwpObjectId id)` | главный | [Состояние НПС](../npc/) |
| `object_bone_position` | `int object_bone_position(GwpObjectId id, const char* bone, float out_xyz[3])` | главный | [Игровые объекты](../objects/) |
| `object_parent` | `GwpObjectId object_parent(GwpObjectId id)` | главный | [Игровые объекты](../objects/) |
| `object_death_time` | `uint32_t object_death_time(GwpObjectId id)` | главный | [Игровые объекты](../objects/) |
| `npc_accessible` | `int npc_accessible(GwpObjectId npc, uint32_t level_vertex)` | главный | [Движение и тело НПС](../npc_body/) |
| `character_is_talking` | `int character_is_talking(GwpObjectId id)` | главный | [Состояние НПС](../npc/) |
| `action_register` | `GwpActionRegId action_register(const GwpPlugin* self, uint32_t planner, uint32_t action_id, const char* lua_name, const GwpActionVTable* vtable, void* user, uint32_t mode)` | главный | [Планировщик НПС](../goap/) |
| `action_unregister` | `GwpResult action_unregister(const GwpPlugin* self, GwpActionRegId action)` | главный | [Планировщик НПС](../goap/) |
| `action_set_mode` | `GwpResult action_set_mode(const GwpPlugin* self, GwpActionRegId action, uint32_t mode)` | главный | [Планировщик НПС](../goap/) |
| `action_stats` | `int action_stats(GwpActionRegId action, GwpActionStats* out)` | главный | [Планировщик НПС](../goap/) |
| `npc_action_running_mode` | `int32_t npc_action_running_mode(GwpObjectId npc, uint32_t planner, uint32_t action_id)` | главный | [Планировщик НПС](../goap/) |
| `alife_squad_assigned_target` | `GwpObjectId alife_squad_assigned_target(GwpObjectId squad)` | главный | [Серверные объекты](../alife/) |
| `alife_squad_current_target` | `GwpObjectId alife_squad_current_target(GwpObjectId squad)` | главный | [Серверные объекты](../alife/) |
| `alife_squad_smart` | `GwpObjectId alife_squad_smart(GwpObjectId squad)` | главный | [Серверные объекты](../alife/) |
| `alife_squad_current_action` | `int32_t alife_squad_current_action(GwpObjectId squad)` | главный | [Серверные объекты](../alife/) |
| `alife_squad_script_target` | `GwpObjectId alife_squad_script_target(GwpObjectId squad)` | главный | [Серверные объекты](../alife/) |
| `alife_squad_always_arrived` | `int alife_squad_always_arrived(GwpObjectId squad)` | главный | [Серверные объекты](../alife/) |
| `alife_squad_is_monster` | `int alife_squad_is_monster(GwpObjectId squad)` | главный | [Серверные объекты](../alife/) |
| `alife_squad_npc_count` | `uint32_t alife_squad_npc_count(GwpObjectId squad)` | главный | [Серверные объекты](../alife/) |
| `alife_object_position` | `int alife_object_position(GwpObjectId id, float out_xyz[3])` | главный | [Серверные объекты](../alife/) |
| `alife_object_game_vertex` | `uint32_t alife_object_game_vertex(GwpObjectId id)` | главный | [Серверные объекты](../alife/) |
| `alife_object_level_vertex` | `uint32_t alife_object_level_vertex(GwpObjectId id)` | главный | [Серверные объекты](../alife/) |
| `alife_object_level_id` | `int32_t alife_object_level_id(GwpObjectId id)` | главный | [Серверные объекты](../alife/) |
| `alife_object_class_id` | `uint32_t alife_object_class_id(GwpObjectId id, char* out, uint32_t cap)` | главный | [Серверные объекты](../alife/) |
| `alife_object_smart` | `GwpObjectId alife_object_smart(GwpObjectId id)` | главный | [Серверные объекты](../alife/) |
| `alife_smart_arrive_dist` | `float alife_smart_arrive_dist(GwpObjectId smart)` | главный | [Серверные объекты](../alife/) |
| `character_enable_talk` | `GwpResult character_enable_talk(const GwpPlugin* self, GwpObjectId id)` | главный | [Состояние НПС](../npc/) |
| `character_disable_talk` | `GwpResult character_disable_talk(const GwpPlugin* self, GwpObjectId id)` | главный | [Состояние НПС](../npc/) |
| `character_stop_talk` | `GwpResult character_stop_talk(const GwpPlugin* self, GwpObjectId id)` | главный | [Состояние НПС](../npc/) |
| `character_is_talk_enabled` | `int character_is_talk_enabled(GwpObjectId id)` | главный | [Состояние НПС](../npc/) |
| `object_set_tip_text` | `GwpResult object_set_tip_text(const GwpPlugin* self, GwpObjectId id, const char* text)` | главный | [Состояние НПС](../npc/) |
| `npc_set_dest_level_vertex` | `GwpResult npc_set_dest_level_vertex(const GwpPlugin* self, GwpObjectId npc, uint32_t level_vertex)` | главный | [Движение и тело НПС](../npc_body/) |
| `npc_set_dest_game_vertex` | `GwpResult npc_set_dest_game_vertex(const GwpPlugin* self, GwpObjectId npc, uint32_t game_vertex)` | главный | [Движение и тело НПС](../npc_body/) |
| `npc_set_desired_position` | `GwpResult npc_set_desired_position(const GwpPlugin* self, GwpObjectId npc, const float* xyz)` | главный | [Движение и тело НПС](../npc_body/) |
| `npc_set_desired_direction` | `GwpResult npc_set_desired_direction(const GwpPlugin* self, GwpObjectId npc, const float* dir)` | главный | [Движение и тело НПС](../npc_body/) |
| `npc_set_detail_path_type` | `GwpResult npc_set_detail_path_type(const GwpPlugin* self, GwpObjectId npc, uint32_t detail_path_type)` | главный | [Движение и тело НПС](../npc_body/) |
| `npc_set_movement_selection_type` | `GwpResult npc_set_movement_selection_type(const GwpPlugin* self, GwpObjectId npc, uint32_t selection_type)` | главный | [Движение и тело НПС](../npc_body/) |
| `npc_path_type` | `uint32_t npc_path_type(GwpObjectId npc)` | главный | [Движение и тело НПС](../npc_body/) |
| `npc_detail_path_type` | `uint32_t npc_detail_path_type(GwpObjectId npc)` | главный | [Движение и тело НПС](../npc_body/) |
| `npc_mental_state` | `uint32_t npc_mental_state(GwpObjectId npc)` | главный | [Движение и тело НПС](../npc_body/) |
| `npc_accessible_position` | `int npc_accessible_position(GwpObjectId npc, const float xyz[3])` | главный | [Движение и тело НПС](../npc_body/) |
| `npc_accessible_nearest` | `uint32_t npc_accessible_nearest(GwpObjectId npc, const float xyz[3], float out_xyz[3])` | главный | [Движение и тело НПС](../npc_body/) |
| `npc_location_on_path` | `uint32_t npc_location_on_path(GwpObjectId npc, float distance, float out_xyz[3])` | главный | [Движение и тело НПС](../npc_body/) |
| `npc_path_completed` | `int npc_path_completed(GwpObjectId npc)` | главный | [Движение и тело НПС](../npc_body/) |
| `object_game_vertex` | `uint32_t object_game_vertex(GwpObjectId id)` | главный | [Движение и тело НПС](../npc_body/) |
| `alife_squad_members` | `uint32_t alife_squad_members(GwpObjectId squad, GwpObjectId* out, uint32_t max)` | главный | [Серверные объекты](../alife/) |
| `npc_dest_level_vertex` | `uint32_t npc_dest_level_vertex(GwpObjectId npc)` | главный | [Движение и тело НПС](../npc_body/) |
| `npc_dest_game_vertex` | `uint32_t npc_dest_game_vertex(GwpObjectId npc)` | главный | [Движение и тело НПС](../npc_body/) |
| `patrol_find` | `GwpPatrol patrol_find(const char* name)` | главный | [Патрульные пути](../patrol/) |
| `patrol_point_count` | `uint32_t patrol_point_count(GwpPatrol path)` | главный | [Патрульные пути](../patrol/) |
| `patrol_point_position` | `int patrol_point_position(GwpPatrol path, uint32_t point, float out_xyz[3])` | главный | [Патрульные пути](../patrol/) |
| `patrol_point_level_vertex` | `uint32_t patrol_point_level_vertex(GwpPatrol path, uint32_t point)` | главный | [Патрульные пути](../patrol/) |
| `patrol_point_game_vertex` | `uint32_t patrol_point_game_vertex(GwpPatrol path, uint32_t point)` | главный | [Патрульные пути](../patrol/) |
| `patrol_point_flags` | `uint32_t patrol_point_flags(GwpPatrol path, uint32_t point)` | главный | [Патрульные пути](../patrol/) |
| `patrol_point_terminal` | `int patrol_point_terminal(GwpPatrol path, uint32_t point)` | главный | [Патрульные пути](../patrol/) |
| `patrol_point_name` | `uint32_t patrol_point_name(GwpPatrol path, uint32_t point, char* out, uint32_t cap)` | главный | [Патрульные пути](../patrol/) |
| `patrol_point_index` | `uint32_t patrol_point_index(GwpPatrol path, const char* point_name)` | главный | [Патрульные пути](../patrol/) |
| `patrol_nearest_point` | `uint32_t patrol_nearest_point(GwpPatrol path, const float xyz[3])` | главный | [Патрульные пути](../patrol/) |
| `npc_set_patrol_path` | `GwpResult npc_set_patrol_path(const GwpPlugin* self, GwpObjectId npc, const char* name, uint32_t start_type, uint32_t route_type, int random)` | главный | [Движение и тело НПС](../npc_body/) |
| `npc_set_start_point` | `GwpResult npc_set_start_point(const GwpPlugin* self, GwpObjectId npc, uint32_t point)` | главный | [Движение и тело НПС](../npc_body/) |
| `npc_patrol_point_index` | `uint32_t npc_patrol_point_index(GwpObjectId npc)` | главный | [Движение и тело НПС](../npc_body/) |
| `npc_patrol_path_name` | `uint32_t npc_patrol_path_name(GwpObjectId npc, char* out, uint32_t cap)` | главный | [Движение и тело НПС](../npc_body/) |
| `level_high_cover_in_direction` | `float level_high_cover_in_direction(uint32_t level_vertex, const float dir[3])` | главный | [Уровень и мир](../level/) |
| `level_low_cover_in_direction` | `float level_low_cover_in_direction(uint32_t level_vertex, const float dir[3])` | главный | [Уровень и мир](../level/) |
| `npc_body_state` | `uint32_t npc_body_state(GwpObjectId npc)` | главный | [Движение и тело НПС](../npc_body/) |
| `npc_play_sound` | `GwpResult npc_play_sound(const GwpPlugin* self, GwpObjectId npc, uint32_t sound_type, uint32_t max_start_ms, uint32_t min_start_ms, uint32_t max_stop_ms, uint32_t min_stop_ms)` | главный | [Движение и тело НПС](../npc_body/) |
| `npc_sniper_update_rate` | `int npc_sniper_update_rate(GwpObjectId npc)` | главный | [Движение и тело НПС](../npc_body/) |
| `npc_set_sniper_update_rate` | `GwpResult npc_set_sniper_update_rate(const GwpPlugin* self, GwpObjectId npc, int value)` | главный | [Движение и тело НПС](../npc_body/) |
| `npc_target_path_type` | `uint32_t npc_target_path_type(GwpObjectId npc)` | главный | [Движение и тело НПС](../npc_body/) |
| `npc_target_detail_path_type` | `uint32_t npc_target_detail_path_type(GwpObjectId npc)` | главный | [Движение и тело НПС](../npc_body/) |
| `npc_current_enemy` | `GwpObjectId npc_current_enemy(GwpObjectId npc)` | главный | [Состояние НПС](../npc/) |
| `task_parallel_for` | `GwpResult task_parallel_for(const GwpPlugin* self, uint32_t count, uint32_t grain, GwpTaskRangeFn fn, void* user)` | главный | [Рабочие потоки](../threads/) |
| `task_worker_count` | `uint32_t task_worker_count(void)` | любой | [Рабочие потоки](../threads/) |
| `service_register` | `GwpResult service_register(const GwpPlugin* self, const char* name, uint32_t version, const void* iface)` | главный | [Сервисы плагинов](../services/) |
| `service_unregister` | `GwpResult service_unregister(const GwpPlugin* self, const char* name)` | главный | [Сервисы плагинов](../services/) |
| `service_get` | `const void* service_get(const GwpPlugin* self, const char* name, uint32_t min_version, uint32_t* out_version)` | главный | [Сервисы плагинов](../services/) |
| `event_has_subscribers` | `int event_has_subscribers(GwpEventId id)` | главный | [События](../events/) |
| `alife_present` | `int alife_present(void)` | главный | [Серверные объекты](../alife/) |
| `alife_free_ids` | `uint32_t alife_free_ids(void)` | главный | [Серверные объекты](../alife/) |
| `alife_object_exists` | `int alife_object_exists(GwpObjectId id)` | главный | [Серверные объекты](../alife/) |
| `alife_object_section` | `uint32_t alife_object_section(GwpObjectId id, char* out, uint32_t cap)` | главный | [Серверные объекты](../alife/) |
| `alife_object_name` | `uint32_t alife_object_name(GwpObjectId id, char* out, uint32_t cap)` | главный | [Серверные объекты](../alife/) |
| `alife_object_parent` | `GwpObjectId alife_object_parent(GwpObjectId id)` | главный | [Серверные объекты](../alife/) |
| `alife_object_online` | `int alife_object_online(GwpObjectId id)` | главный | [Серверные объекты](../alife/) |
| `alife_object_alive` | `int alife_object_alive(GwpObjectId id)` | главный | [Серверные объекты](../alife/) |
| `alife_object_community` | `uint32_t alife_object_community(GwpObjectId id, char* out, uint32_t cap)` | главный | [Серверные объекты](../alife/) |
| `alife_object_rank` | `int32_t alife_object_rank(GwpObjectId id)` | главный | [Серверные объекты](../alife/) |
| `alife_object_by_name` | `GwpObjectId alife_object_by_name(const char* name)` | главный | [Серверные объекты](../alife/) |
| `alife_objects` | `uint32_t alife_objects(GwpObjectId* out, uint32_t max, const GwpAlifeFilter* filter)` | главный | [Серверные объекты](../alife/) |
| `story_object_id` | `GwpObjectId story_object_id(const char* name)` | главный | [Серверные объекты](../alife/) |
| `object_story_id` | `uint32_t object_story_id(GwpObjectId id, char* out, uint32_t cap)` | главный | [Серверные объекты](../alife/) |
| `alife_create` | `GwpResult alife_create(const GwpPlugin* self, const char* section, const float position[3], uint32_t level_vertex, uint32_t game_vertex, GwpObjectId parent, GwpObjectId* out_id)` | главный | [Серверные объекты](../alife/) |
| `alife_create_ammo` | `GwpResult alife_create_ammo(const GwpPlugin* self, const char* section, const float position[3], uint32_t level_vertex, uint32_t game_vertex, GwpObjectId parent, uint32_t count, GwpObjectId* out_id)` | главный | [Серверные объекты](../alife/) |
| `alife_release` | `GwpResult alife_release(const GwpPlugin* self, GwpObjectId id)` | главный | [Серверные объекты](../alife/) |
| `alife_teleport` | `GwpResult alife_teleport(const GwpPlugin* self, GwpObjectId id, uint32_t game_vertex, uint32_t level_vertex, const float position[3])` | главный | [Серверные объекты](../alife/) |
| `alife_set_switch_online` | `GwpResult alife_set_switch_online(const GwpPlugin* self, GwpObjectId id, int value)` | главный | [Серверные объекты](../alife/) |
| `alife_set_switch_offline` | `GwpResult alife_set_switch_offline(const GwpPlugin* self, GwpObjectId id, int value)` | главный | [Серверные объекты](../alife/) |
| `alife_switch_offline` | `GwpResult alife_switch_offline(const GwpPlugin* self, GwpObjectId id)` | главный | [Серверные объекты](../alife/) |
| `object_kill` | `GwpResult object_kill(const GwpPlugin* self, GwpObjectId id, GwpObjectId who)` | главный | [Серверные объекты](../alife/) |
| `squad_create` | `GwpResult squad_create(const GwpPlugin* self, const char* section, GwpObjectId smart, const float position[3], uint32_t level_vertex, uint32_t game_vertex, GwpObjectId* out_id)` | главный | [Отряды и смарты](../squads/) |
| `squad_remove` | `GwpResult squad_remove(const GwpPlugin* self, GwpObjectId squad)` | главный | [Отряды и смарты](../squads/) |
| `squad_assign_smart` | `GwpResult squad_assign_smart(const GwpPlugin* self, GwpObjectId squad, GwpObjectId smart)` | главный | [Отряды и смарты](../squads/) |
| `squad_set_target` | `GwpResult squad_set_target(const GwpPlugin* self, GwpObjectId squad, GwpObjectId target)` | главный | [Отряды и смарты](../squads/) |
| `squad_teleport` | `GwpResult squad_teleport(const GwpPlugin* self, GwpObjectId squad, uint32_t game_vertex, uint32_t level_vertex, const float position[3])` | главный | [Отряды и смарты](../squads/) |
| `squad_community` | `uint32_t squad_community(GwpObjectId squad, char* out, uint32_t cap)` | главный | [Отряды и смарты](../squads/) |
| `squad_set_community` | `GwpResult squad_set_community(const GwpPlugin* self, GwpObjectId squad, const char* community)` | главный | [Отряды и смарты](../squads/) |
| `smart_find` | `GwpObjectId smart_find(const char* name)` | главный | [Отряды и смарты](../squads/) |
| `graph_vertex_count` | `uint32_t graph_vertex_count(void)` | главный | [Игровой граф, погода и время](../world/) |
| `graph_vertex_level_id` | `int32_t graph_vertex_level_id(uint32_t game_vertex)` | главный | [Игровой граф, погода и время](../world/) |
| `graph_vertex_level_vertex` | `uint32_t graph_vertex_level_vertex(uint32_t game_vertex)` | главный | [Игровой граф, погода и время](../world/) |
| `graph_vertex_position` | `int graph_vertex_position(uint32_t game_vertex, float out_xyz[3])` | главный | [Игровой граф, погода и время](../world/) |
| `graph_vertex_by_level_vertex` | `uint32_t graph_vertex_by_level_vertex(uint32_t level_vertex)` | главный | [Игровой граф, погода и время](../world/) |
| `level_name_by_id` | `uint32_t level_name_by_id(int32_t level_id, char* out, uint32_t cap)` | главный | [Игровой граф, погода и время](../world/) |
| `level_id_by_name` | `int32_t level_id_by_name(const char* name)` | главный | [Игровой граф, погода и время](../world/) |
| `level_current_id` | `int32_t level_current_id(void)` | главный | [Игровой граф, погода и время](../world/) |
| `object_teleport` | `GwpResult object_teleport(const GwpPlugin* self, GwpObjectId id, const float position[3])` | главный | [Игровой граф, погода и время](../world/) |
| `actor_set_direction` | `GwpResult actor_set_direction(const GwpPlugin* self, const float dir[3])` | главный | [Игровой граф, погода и время](../world/) |
| `object_explode` | `GwpResult object_explode(const GwpPlugin* self, GwpObjectId id)` | главный | [Игровой граф, погода и время](../world/) |
| `weather_get` | `uint32_t weather_get(char* out, uint32_t cap)` | главный | [Игровой граф, погода и время](../world/) |
| `weather_set` | `GwpResult weather_set(const GwpPlugin* self, const char* name, int forced)` | главный | [Игровой граф, погода и время](../world/) |
| `weather_fx_start` | `GwpResult weather_fx_start(const GwpPlugin* self, const char* name, float time_left)` | главный | [Игровой граф, погода и время](../world/) |
| `weather_fx_stop` | `GwpResult weather_fx_stop(const GwpPlugin* self)` | главный | [Игровой граф, погода и время](../world/) |
| `weather_fx_playing` | `int weather_fx_playing(void)` | главный | [Игровой граф, погода и время](../world/) |
| `weather_fx_time` | `float weather_fx_time(void)` | главный | [Игровой граф, погода и время](../world/) |
| `weather_rain_factor` | `float weather_rain_factor(void)` | главный | [Игровой граф, погода и время](../world/) |
| `game_time_advance` | `GwpResult game_time_advance(const GwpPlugin* self, uint64_t milliseconds)` | главный | [Игровой граф, погода и время](../world/) |
| `game_time_set_factor` | `GwpResult game_time_set_factor(const GwpPlugin* self, double factor)` | главный | [Игровой граф, погода и время](../world/) |
| `news_send` | `GwpResult news_send(const GwpPlugin* self, const char* caption_id, const char* text_id, const char* icon, uint32_t delay_ms, uint32_t show_ms)` | главный | [Сообщения игроку и метки PDA](../feedback/) |
| `hud_message` | `GwpResult hud_message(const GwpPlugin* self, const char* static_id, const char* text_id, uint32_t show_ms)` | главный | [Сообщения игроку и метки PDA](../feedback/) |
| `hud_message_hide` | `GwpResult hud_message_hide(const GwpPlugin* self, const char* static_id)` | главный | [Сообщения игроку и метки PDA](../feedback/) |
| `translate` | `uint32_t translate(const char* id, char* out, uint32_t cap)` | главный | [Сообщения игроку и метки PDA](../feedback/) |
| `map_spot_add` | `GwpResult map_spot_add(const GwpPlugin* self, GwpObjectId object, const char* spot_type, const char* hint_id)` | главный | [Сообщения игроку и метки PDA](../feedback/) |
| `map_spot_remove` | `GwpResult map_spot_remove(const GwpPlugin* self, GwpObjectId object, const char* spot_type)` | главный | [Сообщения игроку и метки PDA](../feedback/) |
| `map_spot_has` | `int map_spot_has(GwpObjectId object, const char* spot_type)` | главный | [Сообщения игроку и метки PDA](../feedback/) |
| `map_spot_set_hint` | `GwpResult map_spot_set_hint(const GwpPlugin* self, GwpObjectId object, const char* spot_type, const char* hint_id)` | главный | [Сообщения игроку и метки PDA](../feedback/) |
| `sound_play_at` | `GwpResult sound_play_at(const GwpPlugin* self, const char* path, const float pos[3], float volume, uint32_t flags, GwpSound* out_sound)` | главный | [Звук, партиклы и эффекторы](../effects/) |
| `sound_play_2d` | `GwpResult sound_play_2d(const GwpPlugin* self, const char* path, float volume, uint32_t flags, GwpSound* out_sound)` | главный | [Звук, партиклы и эффекторы](../effects/) |
| `sound_stop` | `GwpResult sound_stop(const GwpPlugin* self, GwpSound sound)` | главный | [Звук, партиклы и эффекторы](../effects/) |
| `sound_is_playing` | `int sound_is_playing(GwpSound sound)` | главный | [Звук, партиклы и эффекторы](../effects/) |
| `particles_play_at` | `GwpResult particles_play_at(const GwpPlugin* self, const char* name, const float pos[3], const float dir[3], GwpParticles* out_particles)` | главный | [Звук, партиклы и эффекторы](../effects/) |
| `particles_attach` | `GwpResult particles_attach(const GwpPlugin* self, const char* name, GwpObjectId object, const char* bone, GwpParticles* out_particles)` | главный | [Звук, партиклы и эффекторы](../effects/) |
| `particles_stop` | `GwpResult particles_stop(const GwpPlugin* self, GwpParticles particles, uint32_t flags)` | главный | [Звук, партиклы и эффекторы](../effects/) |
| `particles_is_playing` | `int particles_is_playing(GwpParticles particles)` | главный | [Звук, партиклы и эффекторы](../effects/) |
| `pp_effector_add` | `GwpResult pp_effector_add(const GwpPlugin* self, const char* file, uint32_t id, int cyclic)` | главный | [Звук, партиклы и эффекторы](../effects/) |
| `pp_effector_remove` | `GwpResult pp_effector_remove(const GwpPlugin* self, uint32_t id)` | главный | [Звук, партиклы и эффекторы](../effects/) |
| `pp_effector_set_factor` | `GwpResult pp_effector_set_factor(const GwpPlugin* self, uint32_t id, float factor, float speed)` | главный | [Звук, партиклы и эффекторы](../effects/) |
| `cam_effector_add` | `GwpResult cam_effector_add(const GwpPlugin* self, const char* file, uint32_t id, int cyclic, float* out_length)` | главный | [Звук, партиклы и эффекторы](../effects/) |
| `cam_effector_remove` | `GwpResult cam_effector_remove(const GwpPlugin* self, uint32_t id)` | главный | [Звук, партиклы и эффекторы](../effects/) |
| `inventory_find` | `GwpObjectId inventory_find(GwpObjectId owner, const char* section)` | главный | [Инвентарь и предметы](../items/) |
| `inventory_items` | `uint32_t inventory_items(GwpObjectId owner, GwpObjectId* out, uint32_t max)` | главный | [Инвентарь и предметы](../items/) |
| `inventory_transfer` | `GwpResult inventory_transfer(const GwpPlugin* self, GwpObjectId item, GwpObjectId from, GwpObjectId to)` | главный | [Инвентарь и предметы](../items/) |
| `inventory_drop` | `GwpResult inventory_drop(const GwpPlugin* self, GwpObjectId owner, GwpObjectId item, const float* position)` | главный | [Инвентарь и предметы](../items/) |
| `inventory_active_slot` | `uint32_t inventory_active_slot(GwpObjectId owner)` | главный | [Инвентарь и предметы](../items/) |
| `inventory_activate_slot` | `GwpResult inventory_activate_slot(const GwpPlugin* self, GwpObjectId owner, uint32_t slot)` | главный | [Инвентарь и предметы](../items/) |
| `item_set_attachable` | `GwpResult item_set_attachable(const GwpPlugin* self, GwpObjectId item, int enable)` | главный | [Инвентарь и предметы](../items/) |
| `item_attachable_enabled` | `int item_attachable_enabled(GwpObjectId item)` | главный | [Инвентарь и предметы](../items/) |
| `item_condition` | `float item_condition(GwpObjectId item)` | главный | [Инвентарь и предметы](../items/) |
| `item_set_condition` | `GwpResult item_set_condition(const GwpPlugin* self, GwpObjectId item, float condition)` | главный | [Инвентарь и предметы](../items/) |
| `item_ammo_elapsed` | `int32_t item_ammo_elapsed(GwpObjectId item)` | главный | [Инвентарь и предметы](../items/) |
| `item_magazine_size` | `int32_t item_magazine_size(GwpObjectId item)` | главный | [Инвентарь и предметы](../items/) |
| `item_set_ammo_elapsed` | `GwpResult item_set_ammo_elapsed(const GwpPlugin* self, GwpObjectId item, uint32_t count)` | главный | [Инвентарь и предметы](../items/) |
| `item_ammo_type` | `int32_t item_ammo_type(GwpObjectId item)` | главный | [Инвентарь и предметы](../items/) |
| `item_set_ammo_type` | `GwpResult item_set_ammo_type(const GwpPlugin* self, GwpObjectId item, uint32_t type)` | главный | [Инвентарь и предметы](../items/) |
| `item_ammo_type_count` | `uint32_t item_ammo_type_count(GwpObjectId item)` | главный | [Инвентарь и предметы](../items/) |
| `item_ammo_section` | `uint32_t item_ammo_section(GwpObjectId item, uint32_t type, char* out, uint32_t cap)` | главный | [Инвентарь и предметы](../items/) |
| `item_has_upgrade` | `int item_has_upgrade(GwpObjectId item, const char* upgrade)` | главный | [Инвентарь и предметы](../items/) |
| `item_upgrade_count` | `uint32_t item_upgrade_count(GwpObjectId item)` | главный | [Инвентарь и предметы](../items/) |
| `item_upgrade_at` | `uint32_t item_upgrade_at(GwpObjectId item, uint32_t index, char* out, uint32_t cap)` | главный | [Инвентарь и предметы](../items/) |
| `item_install_upgrade` | `GwpResult item_install_upgrade(const GwpPlugin* self, GwpObjectId item, const char* upgrade, uint32_t flags)` | главный | [Инвентарь и предметы](../items/) |
| `character_money` | `uint32_t character_money(GwpObjectId id)` | главный | [Персонаж: деньги, отношения, характеристики](../character/) |
| `character_give_money` | `GwpResult character_give_money(const GwpPlugin* self, GwpObjectId id, int32_t amount)` | главный | [Персонаж: деньги, отношения, характеристики](../character/) |
| `character_transfer_money` | `GwpResult character_transfer_money(const GwpPlugin* self, GwpObjectId from, GwpObjectId to, uint32_t amount)` | главный | [Персонаж: деньги, отношения, характеристики](../character/) |
| `character_rank` | `int32_t character_rank(GwpObjectId id)` | главный | [Персонаж: деньги, отношения, характеристики](../character/) |
| `character_reputation` | `int32_t character_reputation(GwpObjectId id)` | главный | [Персонаж: деньги, отношения, характеристики](../character/) |
| `character_name` | `uint32_t character_name(GwpObjectId id, char* out, uint32_t cap)` | главный | [Персонаж: деньги, отношения, характеристики](../character/) |
| `character_set_rank` | `GwpResult character_set_rank(const GwpPlugin* self, GwpObjectId id, int32_t rank)` | главный | [Персонаж: деньги, отношения, характеристики](../character/) |
| `character_set_reputation` | `GwpResult character_set_reputation(const GwpPlugin* self, GwpObjectId id, int32_t reputation)` | главный | [Персонаж: деньги, отношения, характеристики](../character/) |
| `character_set_name` | `GwpResult character_set_name(const GwpPlugin* self, GwpObjectId id, const char* name)` | главный | [Персонаж: деньги, отношения, характеристики](../character/) |
| `character_set_community` | `GwpResult character_set_community(const GwpPlugin* self, GwpObjectId id, const char* community)` | главный | [Персонаж: деньги, отношения, характеристики](../character/) |
| `character_goodwill` | `int32_t character_goodwill(GwpObjectId from, GwpObjectId to)` | главный | [Персонаж: деньги, отношения, характеристики](../character/) |
| `character_set_goodwill` | `GwpResult character_set_goodwill(const GwpPlugin* self, GwpObjectId from, GwpObjectId to, int32_t goodwill)` | главный | [Персонаж: деньги, отношения, характеристики](../character/) |
| `character_force_goodwill` | `GwpResult character_force_goodwill(const GwpPlugin* self, GwpObjectId from, GwpObjectId to, int32_t goodwill)` | главный | [Персонаж: деньги, отношения, характеристики](../character/) |
| `character_attitude` | `int32_t character_attitude(GwpObjectId from, GwpObjectId to)` | главный | [Персонаж: деньги, отношения, характеристики](../character/) |
| `character_set_relation` | `GwpResult character_set_relation(const GwpPlugin* self, GwpObjectId from, GwpObjectId to, uint32_t relation)` | главный | [Персонаж: деньги, отношения, характеристики](../character/) |
| `community_exists` | `int community_exists(const char* community)` | главный | [Персонаж: деньги, отношения, характеристики](../character/) |
| `community_goodwill` | `int32_t community_goodwill(const char* community, GwpObjectId who)` | главный | [Персонаж: деньги, отношения, характеристики](../character/) |
| `community_set_goodwill` | `GwpResult community_set_goodwill(const GwpPlugin* self, const char* community, GwpObjectId who, int32_t goodwill)` | главный | [Персонаж: деньги, отношения, характеристики](../character/) |
| `community_change_goodwill` | `GwpResult community_change_goodwill(const GwpPlugin* self, const char* community, GwpObjectId who, int32_t delta)` | главный | [Персонаж: деньги, отношения, характеристики](../character/) |
| `community_relation` | `int32_t community_relation(const char* from, const char* to)` | главный | [Персонаж: деньги, отношения, характеристики](../character/) |
| `community_set_relation` | `GwpResult community_set_relation(const GwpPlugin* self, const char* from, const char* to, int32_t goodwill)` | главный | [Персонаж: деньги, отношения, характеристики](../character/) |
| `creature_condition` | `float creature_condition(GwpObjectId id, uint32_t condition)` | главный | [Персонаж: деньги, отношения, характеристики](../character/) |
| `creature_set_condition` | `GwpResult creature_set_condition(const GwpPlugin* self, GwpObjectId id, uint32_t condition, float value)` | главный | [Персонаж: деньги, отношения, характеристики](../character/) |
| `creature_change_condition` | `GwpResult creature_change_condition(const GwpPlugin* self, GwpObjectId id, uint32_t condition, float delta)` | главный | [Персонаж: деньги, отношения, характеристики](../character/) |
| `zone_inside` | `int zone_inside(GwpObjectId zone, const float position[3], float radius)` | главный | [Зоны, физика и модели объектов](../object_ext/) |
| `object_in_zone` | `int object_in_zone(GwpObjectId zone, GwpObjectId id)` | главный | [Зоны, физика и модели объектов](../object_ext/) |
| `physics_apply_impulse` | `GwpResult physics_apply_impulse(const GwpPlugin* self, GwpObjectId id, const float dir[3], float power, const char* bone)` | главный | [Зоны, физика и модели объектов](../object_ext/) |
| `object_set_visual` | `GwpResult object_set_visual(const GwpPlugin* self, GwpObjectId id, const char* visual)` | главный | [Зоны, физика и модели объектов](../object_ext/) |
| `alife_smart_owner` | `uint32_t alife_smart_owner(GwpObjectId smart, char* out, uint32_t cap)` | главный | [Серверные объекты](../alife/) |
| `alife_smart_targets` | `uint32_t alife_smart_targets(GwpObjectId smart, GwpObjectId* out, uint32_t max)` | главный | [Серверные объекты](../alife/) |
| `alife_smart_global_position` | `int alife_smart_global_position(GwpObjectId smart, float out_xyz[3])` | главный | [Серверные объекты](../alife/) |
| `alife_squad_registered` | `int alife_squad_registered(GwpObjectId squad)` | главный | [Серверные объекты](../alife/) |
| `alife_field_get` | `GwpResult alife_field_get(GwpObjectId id, uint32_t field, GwpValue* out)` | главный | [Серверные объекты](../alife/) |
| `alife_field_set` | `GwpResult alife_field_set(const GwpPlugin* self, GwpObjectId id, uint32_t field, const GwpValue* value)` | главный | [Серверные объекты](../alife/) |
| `alife_update_hook_register` | `GwpUpdateHookId alife_update_hook_register(const GwpPlugin* self, const char* class_id, GwpAlifeUpdateFn fn, void* user, uint32_t mode)` | главный | [Серверные объекты](../alife/) |
| `alife_update_hook_set_mode` | `GwpResult alife_update_hook_set_mode(const GwpPlugin* self, GwpUpdateHookId hook, uint32_t mode)` | главный | [Серверные объекты](../alife/) |
| `alife_update_hook_unregister` | `GwpResult alife_update_hook_unregister(const GwpPlugin* self, GwpUpdateHookId hook)` | главный | [Серверные объекты](../alife/) |
| `alife_squads_state` | `GwpResult alife_squads_state(const GwpObjectId* ids, uint32_t count, GwpSquadState* out, uint32_t stride, uint32_t fields)` | главный | [Серверные объекты](../alife/) |
| `level_ray_pick_ex` | `int level_ray_pick_ex(const float from_xyz[3], const float dir[3], float distance, uint32_t targets, GwpObjectId ignore, float* out_distance, GwpObjectId* out_object, float out_normal[3], uint32_t* out_material)` | главный | [Уровень и мир](../level/) |
| `level_material_name` | `const char* level_material_name(uint32_t material)` | главный | [Уровень и мир](../level/) |
| `user_data_dir` | `uint32_t user_data_dir(const GwpPlugin* self, char* out, uint32_t cap)` | любой | [Файлы в профиле пользователя](../user_data/) |
| `user_data_read` | `GwpResult user_data_read(const GwpPlugin* self, const char* name, void* out, uint32_t cap, uint32_t* size)` | любой | [Файлы в профиле пользователя](../user_data/) |
| `user_data_write` | `GwpResult user_data_write(const GwpPlugin* self, const char* name, const void* data, uint32_t size)` | любой | [Файлы в профиле пользователя](../user_data/) |
| `user_data_lock` | `GwpResult user_data_lock(const GwpPlugin* self, const char* name, uint32_t timeout_ms, GwpUserDataLock* out_lock)` | любой | [Файлы в профиле пользователя](../user_data/) |
| `user_data_unlock` | `GwpResult user_data_unlock(const GwpPlugin* self, GwpUserDataLock lock)` | любой | [Файлы в профиле пользователя](../user_data/) |
| `user_data_remove` | `GwpResult user_data_remove(const GwpPlugin* self, const char* name)` | любой | [Файлы в профиле пользователя](../user_data/) |
| `user_data_list` | `uint32_t user_data_list(const GwpPlugin* self, char* out, uint32_t cap)` | любой | [Файлы в профиле пользователя](../user_data/) |
| `fs_stat` | `GwpResult fs_stat(const char* path, uint32_t* out_size, int64_t* out_mtime)` | главный | [Конфиги](../ini/) |
| `fs_read` | `GwpResult fs_read(const char* path, void* out, uint32_t cap, uint32_t* size)` | главный | [Конфиги](../ini/) |
| `fs_list` | `uint32_t fs_list(const char* folder, const char* mask, uint32_t flags, char* out, uint32_t cap)` | главный | [Конфиги](../ini/) |
| `cvar_register_string` | `GwpResult cvar_register_string(const GwpPlugin* self, const char* name, const char* def)` | главный | [Консоль и профиль](../console/) |
| `cvar_set_string` | `GwpResult cvar_set_string(const GwpPlugin* self, const char* name, const char* value)` | главный | [Консоль и профиль](../console/) |
| `console_command_register` | `GwpResult console_command_register(const GwpPlugin* self, const char* name, GwpConsoleCommandFn fn, void* user, const char* help)` | главный | [Консоль и профиль](../console/) |
| `console_command_unregister` | `GwpResult console_command_unregister(const GwpPlugin* self, const char* name)` | главный | [Консоль и профиль](../console/) |
| `log_set_level` | `GwpResult log_set_level(const GwpPlugin* self, GwpLogLevel min_level)` | любой | [Базовые функции](../core/) |
| `game_save` | `GwpResult game_save(const GwpPlugin* self, const char* name)` | главный | [Данные в сейве](../save/) |
| `item_params` | `GwpResult item_params(GwpObjectId item, GwpItemParams* out)` | главный | [Инвентарь и предметы](../items/) |
| `draw_line` | `GwpResult draw_line(const GwpPlugin* self, const char* id, const float a[3], const float b[3], uint32_t color)` | главный | [Уровень и мир](../level/) |
| `draw_circle` | `GwpResult draw_circle(const GwpPlugin* self, const char* id, const float center[3], float radius, uint32_t color, uint32_t segments)` | главный | [Уровень и мир](../level/) |
| `draw_sphere` | `GwpResult draw_sphere(const GwpPlugin* self, const char* id, const float center[3], float radius, uint32_t color)` | главный | [Уровень и мир](../level/) |
| `draw_box` | `GwpResult draw_box(const GwpPlugin* self, const char* id, const float center[3], const float half[3], const float hpb[3], uint32_t color)` | главный | [Уровень и мир](../level/) |
| `draw_arrow` | `GwpResult draw_arrow(const GwpPlugin* self, const char* id, const float from[3], const float to[3], uint32_t color, float head)` | главный | [Уровень и мир](../level/) |
| `draw_remove` | `GwpResult draw_remove(const GwpPlugin* self, const char* id)` | главный | [Уровень и мир](../level/) |
| `input_key_down` | `int input_key_down(int dik)` | главный | [Уровень и мир](../level/) |
| `input_action_down` | `int input_action_down(const char* action)` | главный | [Уровень и мир](../level/) |
| `input_action_key` | `int input_action_key(const char* action, uint32_t index)` | главный | [Уровень и мир](../level/) |
| `task_async` | `GwpResult task_async(const GwpPlugin* self, GwpAsyncFn work, GwpAsyncFn done, void* user)` | главный | [Рабочие потоки](../threads/) |
| `level_objects_in_radius` | `uint32_t level_objects_in_radius(const float center[3], float radius, const char* class_id, GwpObjectId* out, uint32_t cap)` | главный | [Уровень и мир](../level/) |
| `character_start_dialog` | `GwpResult character_start_dialog(const GwpPlugin* self, GwpObjectId npc, int disable_break)` | главный | [Персонаж: деньги, отношения, характеристики](../character/) |
| `sound_play_attached` | `GwpResult sound_play_attached(const GwpPlugin* self, const char* path, GwpObjectId object, const char* bone, float volume, uint32_t flags, GwpSound* out_sound)` | главный | [Звук, партиклы и эффекторы](../effects/) |
| `object_luminosity` | `GwpResult object_luminosity(GwpObjectId id, float* out)` | главный | [Состояние НПС](../npc/) |
| `npc_visibility_of` | `GwpResult npc_visibility_of(GwpObjectId npc, GwpObjectId target, float* out)` | главный | [Состояние НПС](../npc/) |
| `weather_lock` | `GwpResult weather_lock(const GwpPlugin* self, const char* name, int forced)` | главный | [Игровой граф, погода и время](../world/) |
| `weather_unlock` | `GwpResult weather_unlock(const GwpPlugin* self)` | главный | [Игровой граф, погода и время](../world/) |
| `weather_locked` | `uint32_t weather_locked(char* out, uint32_t cap)` | главный | [Игровой граф, погода и время](../world/) |
| `hud_text_set` | `GwpResult hud_text_set(const GwpPlugin* self, const char* static_id, const char* text_id)` | главный | [Сообщения игроку и метки PDA](../feedback/) |
| `hud_text_clear` | `GwpResult hud_text_clear(const GwpPlugin* self, const char* static_id)` | главный | [Сообщения игроку и метки PDA](../feedback/) |
| `actor_change_level` | `GwpResult actor_change_level(const GwpPlugin* self, uint32_t game_vertex, uint32_t level_vertex, const float position[3], const float angles[3])` | главный | [Игровой граф, погода и время](../world/) |
| `actor_change_level_to` | `GwpResult actor_change_level_to(const GwpPlugin* self, const char* level_name)` | главный | [Игровой граф, погода и время](../world/) |
| `imgui_tool_register` | `GwpResult imgui_tool_register(const GwpPlugin* self, const GwpImGuiToolDesc* desc)` | главный | [ImGui-инструменты](../imgui/) |
| `imgui_tool_unregister` | `GwpResult imgui_tool_unregister(const GwpPlugin* self, const char* id)` | главный | [ImGui-инструменты](../imgui/) |
| `imgui_tool_set_open` | `GwpResult imgui_tool_set_open(const GwpPlugin* self, const char* id, int open, uint32_t flags)` | главный | [ImGui-инструменты](../imgui/) |
| `imgui_tool_is_open` | `int imgui_tool_is_open(const GwpPlugin* self, const char* id)` | главный | [ImGui-инструменты](../imgui/) |

Заголовок таблицы (одинаков во всех версиях, всегда в начале):

| Поле | Тип |
|---|---|
| `abi_major` | `uint32_t` |
| `size` | `uint32_t` |
| `api_version` | `uint32_t` |
| `reserved` | `uint32_t` |

## Точка входа

Экспортируется каждым плагином, объявляется макросом `GWP_PLUGIN_INIT`:

```c
GwpResult gwp_plugin_init(const GwpEngineApi* api, const GwpPlugin* self, GwpPluginDesc* out);
```

## Описание плагина (GwpPluginDesc)

Заполняется плагином в `gwp_plugin_init`.

| Поле | Тип |
|---|---|
| `abi_major` | `uint32_t` |
| `size` | `uint32_t` |
| `api_min` | `uint32_t` |
| `on_unload` | `void (*)(void* user)` |
| `user` | `void*` |
| `api_built` | `uint32_t` |
| `reserved` | `uint32_t` |

## C++-помощники (gwp.hpp)

### gwp::Logger

| Метод | Сигнатура | Поток | Группа |
|---|---|---|---|
| `Logger` | `Logger() noexcept` | любой | [Форматированный лог](../logger/) |
| `Logger` | `Logger(const GwpEngineApi* api, const GwpPlugin* self) noexcept` | любой | [Форматированный лог](../logger/) |
| `reset` | `void reset(const GwpEngineApi* api, const GwpPlugin* self) noexcept` | любой | [Форматированный лог](../logger/) |
| `valid` | `bool valid() const noexcept` | любой | [Форматированный лог](../logger/) |
| `debug_enabled` | `bool debug_enabled() const noexcept` | любой | [Форматированный лог](../logger/) |
| `set_level` | `bool set_level(GwpLogLevel level) noexcept` | любой | [Форматированный лог](../logger/) |
| `debug` | `void debug(std::format_string<Args...> fmt, Args&&... args) const noexcept` | любой | [Форматированный лог](../logger/) |
| `info` | `void info(std::format_string<Args...> fmt, Args&&... args) const noexcept` | любой | [Форматированный лог](../logger/) |
| `warn` | `void warn(std::format_string<Args...> fmt, Args&&... args) const noexcept` | любой | [Форматированный лог](../logger/) |
| `error` | `void error(std::format_string<Args...> fmt, Args&&... args) const noexcept` | любой | [Форматированный лог](../logger/) |
| `print` | `void print(GwpLogLevel level, std::format_string<Args...> fmt, Args&&... args) const noexcept` | любой | [Форматированный лог](../logger/) |
| `write` | `void write(GwpLogLevel level, std::string_view text) const noexcept` | любой | [Форматированный лог](../logger/) |

### gwp::ValueView

| Метод | Сигнатура | Поток | Группа |
|---|---|---|---|
| `ValueView` | `explicit ValueView(const GwpValue* value = nullptr) noexcept` | любой | [События](../events/) |
| `type` | `uint32_t type() const noexcept` | любой | [События](../events/) |
| `number` | `double number(double fallback = 0.0) const noexcept` | любой | [События](../events/) |
| `integer` | `int64_t integer(int64_t fallback = 0) const noexcept` | любой | [События](../events/) |
| `boolean` | `bool boolean(bool fallback = false) const noexcept` | любой | [События](../events/) |
| `string` | `std::string_view string() const noexcept` | любой | [События](../events/) |
| `bytes` | `std::span<const uint8_t> bytes() const noexcept` | любой | [События](../events/) |
| `object` | `GwpObjectId object() const noexcept` | любой | [События](../events/) |
| `server_object` | `GwpObjectId server_object() const noexcept` | любой | [События](../events/) |
| `vec3` | `bool vec3(float out[3]) const noexcept` | любой | [События](../events/) |
| `is_array` | `bool is_array() const noexcept` | любой | [События](../events/) |
| `array` | `std::span<const GwpValue> array() const noexcept` | любой | [События](../events/) |
| `size` | `uint32_t size() const noexcept` | любой | [События](../events/) |
| `item` | `ValueView item(uint32_t index) const noexcept` | любой | [События](../events/) |
| `raw` | `const GwpValue* raw() const noexcept` | любой | [События](../events/) |

### gwp::EventView

| Метод | Сигнатура | Поток | Группа |
|---|---|---|---|
| `EventView` | `explicit EventView(const GwpEvent* event) noexcept` | главный | [События](../events/) |
| `args` | `static GwpEvent args(uint32_t argc, const GwpValue* argv) noexcept` | любой | [События](../events/) |
| `name` | `std::string_view name() const noexcept` | главный | [События](../events/) |
| `size` | `uint32_t size() const noexcept` | главный | [События](../events/) |
| `from_engine` | `bool from_engine() const noexcept` | главный | [События](../events/) |
| `value` | `ValueView value(uint32_t index) const noexcept` | главный | [События](../events/) |
| `type` | `uint32_t type(uint32_t index) const noexcept` | главный | [События](../events/) |
| `number` | `double number(uint32_t index, double fallback = 0.0) const noexcept` | главный | [События](../events/) |
| `integer` | `int64_t integer(uint32_t index, int64_t fallback = 0) const noexcept` | главный | [События](../events/) |
| `boolean` | `bool boolean(uint32_t index, bool fallback = false) const noexcept` | главный | [События](../events/) |
| `string` | `std::string_view string(uint32_t index) const noexcept` | главный | [События](../events/) |
| `bytes` | `std::span<const uint8_t> bytes(uint32_t index) const noexcept` | главный | [События](../events/) |
| `array` | `std::span<const GwpValue> array(uint32_t index) const noexcept` | главный | [События](../events/) |
| `object` | `GwpObjectId object(uint32_t index) const noexcept` | главный | [События](../events/) |
| `server_object` | `GwpObjectId server_object(uint32_t index) const noexcept` | главный | [События](../events/) |
| `vec3` | `bool vec3(uint32_t index, float out[3]) const noexcept` | главный | [События](../events/) |
| `has_result` | `bool has_result() const noexcept` | главный | [События](../events/) |
| `result_bool` | `bool result_bool(bool fallback = true) const noexcept` | главный | [События](../events/) |
| `result_number` | `double result_number(double fallback = 0.0) const noexcept` | главный | [События](../events/) |
| `result` | `ValueView result() const noexcept` | главный | [События](../events/) |
| `set_result` | `void set_result(bool value) const noexcept` | главный | [События](../events/) |
| `set_result` | `void set_result(T value) const = delete` | главный | [События](../events/) |
| `set_result_number` | `void set_result_number(double value) const noexcept` | главный | [События](../events/) |
| `set_result_value` | `void set_result_value(const GwpValue& value) const noexcept` | главный | [События](../events/) |

### gwp::Value

| Метод | Сигнатура | Поток | Группа |
|---|---|---|---|
| `nil` | `static GwpValue nil() noexcept` | любой | [События](../events/) |
| `boolean` | `static GwpValue boolean(bool b) noexcept` | любой | [События](../events/) |
| `integer` | `static GwpValue integer(int64_t i) noexcept` | любой | [События](../events/) |
| `number` | `static GwpValue number(double n) noexcept` | любой | [События](../events/) |
| `string` | `static GwpValue string(std::string_view text) noexcept` | любой | [События](../events/) |
| `vec3` | `static GwpValue vec3(float x, float y, float z) noexcept` | любой | [События](../events/) |
| `object` | `static GwpValue object(GwpObjectId id) noexcept` | любой | [События](../events/) |
| `server_object` | `static GwpValue server_object(GwpObjectId id) noexcept` | любой | [События](../events/) |
| `bytes` | `static GwpValue bytes(const void* data, uint32_t size) noexcept` | любой | [События](../events/) |
| `array` | `static GwpValue array(std::span<const GwpValue> items) noexcept` | любой | [События](../events/) |

### gwp::BinaryWriter

| Метод | Сигнатура | Поток | Группа |
|---|---|---|---|
| `write` | `void write(const T& value)` | любой | [Данные в сейве](../save/) |
| `write_bytes` | `void write_bytes(const void* data, size_t size)` | любой | [Данные в сейве](../save/) |
| `write_string` | `void write_string(std::string_view text)` | любой | [Данные в сейве](../save/) |
| `begin_chunk` | `size_t begin_chunk(uint32_t tag)` | любой | [Данные в сейве](../save/) |
| `end_chunk` | `void end_chunk(size_t mark) noexcept` | любой | [Данные в сейве](../save/) |
| `chunk` | `void chunk(uint32_t tag, F&& fn)` | любой | [Данные в сейве](../save/) |
| `data` | `const void* data() const noexcept` | любой | [Данные в сейве](../save/) |
| `size` | `uint32_t size() const noexcept` | любой | [Данные в сейве](../save/) |
| `empty` | `bool empty() const noexcept` | любой | [Данные в сейве](../save/) |
| `clear` | `void clear() noexcept` | любой | [Данные в сейве](../save/) |

### gwp::BinaryReader

| Метод | Сигнатура | Поток | Группа |
|---|---|---|---|
| `BinaryReader` | `BinaryReader() noexcept` | любой | [Данные в сейве](../save/) |
| `BinaryReader` | `BinaryReader(const void* data, size_t size) noexcept` | любой | [Данные в сейве](../save/) |
| `next_chunk` | `bool next_chunk(uint32_t& tag, BinaryReader& body)` | любой | [Данные в сейве](../save/) |
| `read` | `bool read(T& out)` | любой | [Данные в сейве](../save/) |
| `read_or` | `T read_or(T fallback)` | любой | [Данные в сейве](../save/) |
| `read_bytes` | `bool read_bytes(void* out, size_t size)` | любой | [Данные в сейве](../save/) |
| `read_string` | `bool read_string(std::string& out)` | любой | [Данные в сейве](../save/) |
| `ok` | `bool ok() const noexcept` | любой | [Данные в сейве](../save/) |
| `remaining` | `size_t remaining() const noexcept` | любой | [Данные в сейве](../save/) |

### gwp::Zone

| Метод | Сигнатура | Поток | Группа |
|---|---|---|---|
| `site` | `static GwpZoneSite site(const GwpEngineApi* api, const GwpPlugin* self, const char* name, const char* file, uint32_t line, uint32_t color = 0) noexcept` | главный | [Класс gwp::Plugin](../plugin/) |
| `Zone` | `Zone(const GwpEngineApi* api, GwpZoneSite site) noexcept` | любой | [Класс gwp::Plugin](../plugin/) |
| `~Zone` | `~Zone()` | любой | [Класс gwp::Plugin](../plugin/) |
| `Zone` | `Zone(const Zone&) = delete` | любой | [Класс gwp::Plugin](../plugin/) |
| `operator=` | `Zone& operator=(const Zone&) = delete` | любой | [Класс gwp::Plugin](../plugin/) |
| `text` | `void text(std::string_view value) const noexcept` | любой | [Класс gwp::Plugin](../plugin/) |
| `text_number` | `void text_number(uint64_t value) const noexcept` | любой | [Класс gwp::Plugin](../plugin/) |

### gwp::Binder

| Метод | Сигнатура | Поток | Группа |
|---|---|---|---|
| `Binder` | `Binder()` | главный | [Класс gwp::Plugin](../plugin/) |
| `~Binder` | `virtual ~Binder()` | главный | [Класс gwp::Plugin](../plugin/) |
| `on_reinit` | `virtual void on_reinit(GwpObjectId id)` | главный | [Класс gwp::Plugin](../plugin/) |
| `on_spawn` | `virtual void on_spawn(GwpObjectId id, std::string_view section)` | главный | [Класс gwp::Plugin](../plugin/) |
| `on_destroy` | `virtual void on_destroy(GwpObjectId id)` | главный | [Класс gwp::Plugin](../plugin/) |
| `on_update` | `virtual void on_update(std::span<const GwpBinderUpdate> updates)` | главный | [Класс gwp::Plugin](../plugin/) |
| `saves_state` | `virtual bool saves_state() const` | главный | [Класс gwp::Plugin](../plugin/) |
| `on_save` | `virtual void on_save(GwpObjectId id, BinaryWriter& out)` | главный | [Класс gwp::Plugin](../plugin/) |
| `on_load` | `virtual void on_load(GwpObjectId id, BinaryReader& in)` | главный | [Класс gwp::Plugin](../plugin/) |

### gwp::UiScope

| Метод | Сигнатура | Поток | Группа |
|---|---|---|---|
| `UiScope` | `UiScope() noexcept` | главный | [ImGui-инструменты](../imgui/) |
| `UiScope` | `UiScope(bool open, void(GWP_CALL* end)()) noexcept` | главный | [ImGui-инструменты](../imgui/) |
| `~UiScope` | `~UiScope()` | главный | [ImGui-инструменты](../imgui/) |
| `UiScope` | `UiScope(UiScope&& other) noexcept` | главный | [ImGui-инструменты](../imgui/) |
| `operator=` | `UiScope& operator=(UiScope&& other) noexcept` | главный | [ImGui-инструменты](../imgui/) |
| `UiScope` | `UiScope(const UiScope&) = delete` | главный | [ImGui-инструменты](../imgui/) |
| `operator=` | `UiScope& operator=(const UiScope&) = delete` | главный | [ImGui-инструменты](../imgui/) |
| `bool` | `explicit operator bool() const noexcept` | главный | [ImGui-инструменты](../imgui/) |
| `end` | `void end() noexcept` | главный | [ImGui-инструменты](../imgui/) |

### gwp::Ui

| Метод | Сигнатура | Поток | Группа |
|---|---|---|---|
| `Ui` | `explicit Ui(const GwpImGuiApi* api) noexcept` | главный | [ImGui-инструменты](../imgui/) |
| `raw` | `const GwpImGuiApi* raw() const noexcept` | главный | [ImGui-инструменты](../imgui/) |
| `same_line` | `void same_line(float offset_from_start_x = 0.f, float spacing = -1.f) const` | главный | [ImGui-инструменты](../imgui/) |
| `new_line` | `void new_line() const` | главный | [ImGui-инструменты](../imgui/) |
| `spacing` | `void spacing() const` | главный | [ImGui-инструменты](../imgui/) |
| `separator` | `void separator() const` | главный | [ImGui-инструменты](../imgui/) |
| `separator_text` | `void separator_text(std::string_view label) const` | главный | [ImGui-инструменты](../imgui/) |
| `dummy` | `void dummy(float w, float h) const` | главный | [ImGui-инструменты](../imgui/) |
| `indent` | `[[nodiscard]] UiScope indent(float w = 0.f) const` | главный | [ImGui-инструменты](../imgui/) |
| `group` | `[[nodiscard]] UiScope group() const` | главный | [ImGui-инструменты](../imgui/) |
| `child` | `[[nodiscard]] UiScope child(std::string_view id, float w = 0.f, float h = 0.f, uint32_t child_flags = 0, uint32_t window_flags = 0) const` | главный | [ImGui-инструменты](../imgui/) |
| `set_next_item_width` | `void set_next_item_width(float w) const` | главный | [ImGui-инструменты](../imgui/) |
| `item_width` | `[[nodiscard]] UiScope item_width(float w) const` | главный | [ImGui-инструменты](../imgui/) |
| `align_text_to_frame_padding` | `void align_text_to_frame_padding() const` | главный | [ImGui-инструменты](../imgui/) |
| `content_region_avail` | `UiVec2 content_region_avail() const` | главный | [ImGui-инструменты](../imgui/) |
| `window_size` | `UiVec2 window_size() const` | главный | [ImGui-инструменты](../imgui/) |
| `cursor_pos` | `UiVec2 cursor_pos() const` | главный | [ImGui-инструменты](../imgui/) |
| `set_cursor_pos` | `void set_cursor_pos(float x, float y) const` | главный | [ImGui-инструменты](../imgui/) |
| `calc_text_size` | `UiVec2 calc_text_size(std::string_view text, float wrap_width = 0.f) const` | главный | [ImGui-инструменты](../imgui/) |
| `text_line_height` | `float text_line_height() const` | главный | [ImGui-инструменты](../imgui/) |
| `frame_height` | `float frame_height() const` | главный | [ImGui-инструменты](../imgui/) |
| `text` | `void text(std::string_view value) const` | главный | [ImGui-инструменты](../imgui/) |
| `text_fmt` | `void text_fmt(std::format_string<Args...> fmt, Args&&... args) const` | главный | [ImGui-инструменты](../imgui/) |
| `text_colored` | `void text_colored(uint32_t argb, std::string_view value) const` | главный | [ImGui-инструменты](../imgui/) |
| `text_disabled` | `void text_disabled(std::string_view value) const` | главный | [ImGui-инструменты](../imgui/) |
| `text_wrapped` | `void text_wrapped(std::string_view value) const` | главный | [ImGui-инструменты](../imgui/) |
| `label_text` | `void label_text(std::string_view label, std::string_view value) const` | главный | [ImGui-инструменты](../imgui/) |
| `bullet_text` | `void bullet_text(std::string_view value) const` | главный | [ImGui-инструменты](../imgui/) |
| `bullet` | `void bullet() const` | главный | [ImGui-инструменты](../imgui/) |
| `text_wrap_pos` | `[[nodiscard]] UiScope text_wrap_pos(float wrap_local_pos_x = 0.f) const` | главный | [ImGui-инструменты](../imgui/) |
| `button` | `bool button(std::string_view label, float w = 0.f, float h = 0.f) const` | главный | [ImGui-инструменты](../imgui/) |
| `small_button` | `bool small_button(std::string_view label) const` | главный | [ImGui-инструменты](../imgui/) |
| `invisible_button` | `bool invisible_button(std::string_view id, float w, float h) const` | главный | [ImGui-инструменты](../imgui/) |
| `arrow_button` | `bool arrow_button(std::string_view id, uint32_t dir) const` | главный | [ImGui-инструменты](../imgui/) |
| `checkbox` | `bool checkbox(std::string_view label, bool& value) const` | главный | [ImGui-инструменты](../imgui/) |
| `checkbox_flags` | `bool checkbox_flags(std::string_view label, uint32_t& flags, uint32_t flags_value) const` | главный | [ImGui-инструменты](../imgui/) |
| `radio_button` | `bool radio_button(std::string_view label, bool active) const` | главный | [ImGui-инструменты](../imgui/) |
| `radio_button` | `bool radio_button(std::string_view label, int& value, int button_value) const` | главный | [ImGui-инструменты](../imgui/) |
| `progress_bar` | `void progress_bar(float fraction, std::string_view overlay = "", float w = 0.f, float h = 0.f) const` | главный | [ImGui-инструменты](../imgui/) |
| `slider_float` | `bool slider_float(std::string_view label, float& v, float v_min, float v_max, const char* fmt = nullptr, uint32_t flags = 0) const` | главный | [ImGui-инструменты](../imgui/) |
| `slider_float_n` | `bool slider_float_n(std::string_view label, std::span<float> v, float v_min, float v_max, const char* fmt = nullptr, uint32_t flags = 0) const` | главный | [ImGui-инструменты](../imgui/) |
| `slider_int` | `bool slider_int(std::string_view label, int& v, int v_min, int v_max, const char* fmt = nullptr, uint32_t flags = 0) const` | главный | [ImGui-инструменты](../imgui/) |
| `slider_int_n` | `bool slider_int_n(std::string_view label, std::span<int> v, int v_min, int v_max, const char* fmt = nullptr, uint32_t flags = 0) const` | главный | [ImGui-инструменты](../imgui/) |
| `slider_angle` | `bool slider_angle(std::string_view label, float& v_rad, float v_degrees_min = -360.f, float v_degrees_max = 360.f, const char* fmt = nullptr, uint32_t flags = 0) const` | главный | [ImGui-инструменты](../imgui/) |
| `drag_float` | `bool drag_float(std::string_view label, float& v, float v_speed = 1.f, float v_min = 0.f, float v_max = 0.f, const char* fmt = nullptr, uint32_t flags = 0) const` | главный | [ImGui-инструменты](../imgui/) |
| `drag_float_n` | `bool drag_float_n(std::string_view label, std::span<float> v, float v_speed = 1.f, float v_min = 0.f, float v_max = 0.f, const char* fmt = nullptr, uint32_t flags = 0) const` | главный | [ImGui-инструменты](../imgui/) |
| `drag_int` | `bool drag_int(std::string_view label, int& v, float v_speed = 1.f, int v_min = 0, int v_max = 0, const char* fmt = nullptr, uint32_t flags = 0) const` | главный | [ImGui-инструменты](../imgui/) |
| `drag_int_n` | `bool drag_int_n(std::string_view label, std::span<int> v, float v_speed = 1.f, int v_min = 0, int v_max = 0, const char* fmt = nullptr, uint32_t flags = 0) const` | главный | [ImGui-инструменты](../imgui/) |
| `input_float` | `bool input_float(std::string_view label, float& v, float step = 0.f, float step_fast = 0.f, const char* fmt = nullptr, uint32_t flags = 0) const` | главный | [ImGui-инструменты](../imgui/) |
| `input_float_n` | `bool input_float_n(std::string_view label, std::span<float> v, const char* fmt = nullptr, uint32_t flags = 0) const` | главный | [ImGui-инструменты](../imgui/) |
| `input_int` | `bool input_int(std::string_view label, int& v, int step = 1, int step_fast = 100, uint32_t flags = 0) const` | главный | [ImGui-инструменты](../imgui/) |
| `input_text` | `bool input_text(std::string_view label, char* buf, uint32_t cap, uint32_t flags = 0) const` | главный | [ImGui-инструменты](../imgui/) |
| `input_text` | `bool input_text(std::string_view label, std::string& value, uint32_t max_bytes = 255, uint32_t flags = 0) const` | главный | [ImGui-инструменты](../imgui/) |
| `input_text_with_hint` | `bool input_text_with_hint(std::string_view label, std::string_view hint, std::string& value, uint32_t max_bytes = 255, uint32_t flags = 0) const` | главный | [ImGui-инструменты](../imgui/) |
| `input_text_multiline` | `bool input_text_multiline(std::string_view label, std::string& value, uint32_t max_bytes = 4095, float w = 0.f, float h = 0.f, uint32_t flags = 0) const` | главный | [ImGui-инструменты](../imgui/) |
| `combo` | `bool combo(std::string_view label, int& current, std::span<const char* const> items, int popup_max_height_in_items = -1) const` | главный | [ImGui-инструменты](../imgui/) |
| `combo` | `[[nodiscard]] UiScope combo(std::string_view label, std::string_view preview, uint32_t flags = 0) const` | главный | [ImGui-инструменты](../imgui/) |
| `selectable` | `bool selectable(std::string_view label, bool selected = false, uint32_t flags = 0, float w = 0.f, float h = 0.f) const` | главный | [ImGui-инструменты](../imgui/) |
| `list_box` | `bool list_box(std::string_view label, int& current, std::span<const char* const> items, int height_in_items = -1) const` | главный | [ImGui-инструменты](../imgui/) |
| `list_box` | `[[nodiscard]] UiScope list_box(std::string_view label, float w = 0.f, float h = 0.f) const` | главный | [ImGui-инструменты](../imgui/) |
| `color_edit3` | `bool color_edit3(std::string_view label, float (&rgb)[3], uint32_t flags = 0) const` | главный | [ImGui-инструменты](../imgui/) |
| `color_edit4` | `bool color_edit4(std::string_view label, float (&rgba)[4], uint32_t flags = 0) const` | главный | [ImGui-инструменты](../imgui/) |
| `color_button` | `bool color_button(std::string_view id, uint32_t argb, uint32_t flags = 0, float w = 0.f, float h = 0.f) const` | главный | [ImGui-инструменты](../imgui/) |
| `tree` | `[[nodiscard]] UiScope tree(std::string_view label, uint32_t flags = 0) const` | главный | [ImGui-инструменты](../imgui/) |
| `collapsing_header` | `bool collapsing_header(std::string_view label, uint32_t flags = 0) const` | главный | [ImGui-инструменты](../imgui/) |
| `set_next_item_open` | `void set_next_item_open(bool open, uint32_t cond = 0) const` | главный | [ImGui-инструменты](../imgui/) |
| `tab_bar` | `[[nodiscard]] UiScope tab_bar(std::string_view id, uint32_t flags = 0) const` | главный | [ImGui-инструменты](../imgui/) |
| `tab_item` | `[[nodiscard]] UiScope tab_item(std::string_view label, bool* open = nullptr, uint32_t flags = 0) const` | главный | [ImGui-инструменты](../imgui/) |
| `table` | `[[nodiscard]] UiScope table(std::string_view id, int columns, uint32_t flags = 0, float outer_w = 0.f, float outer_h = 0.f) const` | главный | [ImGui-инструменты](../imgui/) |
| `table_next_row` | `void table_next_row(uint32_t row_flags = 0, float min_row_height = 0.f) const` | главный | [ImGui-инструменты](../imgui/) |
| `table_next_column` | `bool table_next_column() const` | главный | [ImGui-инструменты](../imgui/) |
| `table_set_column_index` | `bool table_set_column_index(int column) const` | главный | [ImGui-инструменты](../imgui/) |
| `table_setup_column` | `void table_setup_column(std::string_view label, uint32_t flags = 0, float init_width_or_weight = 0.f) const` | главный | [ImGui-инструменты](../imgui/) |
| `table_setup_scroll_freeze` | `void table_setup_scroll_freeze(int cols, int rows) const` | главный | [ImGui-инструменты](../imgui/) |
| `table_headers_row` | `void table_headers_row() const` | главный | [ImGui-инструменты](../imgui/) |
| `table_headers` | `void table_headers(std::initializer_list<std::string_view> labels) const` | главный | [ImGui-инструменты](../imgui/) |
| `plot_lines` | `void plot_lines(std::string_view label, std::span<const float> values, float scale_min = GWP_IMGUI_AUTO_SCALE, float scale_max = GWP_IMGUI_AUTO_SCALE, float w = 0.f, float h = 0.f, std::string_view overlay = "", uint32_t values_offset = 0) const` | главный | [ImGui-инструменты](../imgui/) |
| `plot_histogram` | `void plot_histogram(std::string_view label, std::span<const float> values, float scale_min = GWP_IMGUI_AUTO_SCALE, float scale_max = GWP_IMGUI_AUTO_SCALE, float w = 0.f, float h = 0.f, std::string_view overlay = "", uint32_t values_offset = 0) const` | главный | [ImGui-инструменты](../imgui/) |
| `set_tooltip` | `void set_tooltip(std::string_view value) const` | главный | [ImGui-инструменты](../imgui/) |
| `set_item_tooltip` | `void set_item_tooltip(std::string_view value) const` | главный | [ImGui-инструменты](../imgui/) |
| `set_clipboard_text` | `bool set_clipboard_text(std::string_view value) const` | главный | [ImGui-инструменты](../imgui/) |
| `tooltip` | `[[nodiscard]] UiScope tooltip() const` | главный | [ImGui-инструменты](../imgui/) |
| `item_tooltip` | `[[nodiscard]] UiScope item_tooltip() const` | главный | [ImGui-инструменты](../imgui/) |
| `open_popup` | `void open_popup(std::string_view id, uint32_t popup_flags = 0) const` | главный | [ImGui-инструменты](../imgui/) |
| `popup` | `[[nodiscard]] UiScope popup(std::string_view id, uint32_t window_flags = 0) const` | главный | [ImGui-инструменты](../imgui/) |
| `popup_modal` | `[[nodiscard]] UiScope popup_modal(std::string_view name, bool* open = nullptr, uint32_t window_flags = 0) const` | главный | [ImGui-инструменты](../imgui/) |
| `popup_context_item` | `[[nodiscard]] UiScope popup_context_item(std::string_view id = "", uint32_t popup_flags = 0) const` | главный | [ImGui-инструменты](../imgui/) |
| `close_current_popup` | `void close_current_popup() const` | главный | [ImGui-инструменты](../imgui/) |
| `is_popup_open` | `bool is_popup_open(std::string_view id, uint32_t popup_flags = 0) const` | главный | [ImGui-инструменты](../imgui/) |
| `menu_bar` | `[[nodiscard]] UiScope menu_bar() const` | главный | [ImGui-инструменты](../imgui/) |
| `menu` | `[[nodiscard]] UiScope menu(std::string_view label, bool enabled = true) const` | главный | [ImGui-инструменты](../imgui/) |
| `menu_item` | `bool menu_item(std::string_view label, std::string_view shortcut = "", bool* selected = nullptr, bool enabled = true) const` | главный | [ImGui-инструменты](../imgui/) |
| `is_item_hovered` | `bool is_item_hovered(uint32_t flags = 0) const` | главный | [ImGui-инструменты](../imgui/) |
| `is_item_active` | `bool is_item_active() const` | главный | [ImGui-инструменты](../imgui/) |
| `is_item_clicked` | `bool is_item_clicked(int mouse_button = GWP_IMGUI_MOUSE_LEFT) const` | главный | [ImGui-инструменты](../imgui/) |
| `is_item_edited` | `bool is_item_edited() const` | главный | [ImGui-инструменты](../imgui/) |
| `is_item_deactivated_after_edit` | `bool is_item_deactivated_after_edit() const` | главный | [ImGui-инструменты](../imgui/) |
| `is_window_focused` | `bool is_window_focused(uint32_t flags = 0) const` | главный | [ImGui-инструменты](../imgui/) |
| `is_window_hovered` | `bool is_window_hovered(uint32_t flags = 0) const` | главный | [ImGui-инструменты](../imgui/) |
| `set_keyboard_focus_here` | `void set_keyboard_focus_here(int offset = 0) const` | главный | [ImGui-инструменты](../imgui/) |
| `set_item_default_focus` | `void set_item_default_focus() const` | главный | [ImGui-инструменты](../imgui/) |
| `id` | `[[nodiscard]] UiScope id(std::string_view value) const` | главный | [ImGui-инструменты](../imgui/) |
| `id` | `[[nodiscard]] UiScope id(int value) const` | главный | [ImGui-инструменты](../imgui/) |
| `style_color` | `[[nodiscard]] UiScope style_color(uint32_t idx, uint32_t argb) const` | главный | [ImGui-инструменты](../imgui/) |
| `style_var` | `[[nodiscard]] UiScope style_var(uint32_t idx, float value) const` | главный | [ImGui-инструменты](../imgui/) |
| `style_var` | `[[nodiscard]] UiScope style_var(uint32_t idx, float x, float y) const` | главный | [ImGui-инструменты](../imgui/) |
| `disabled` | `[[nodiscard]] UiScope disabled(bool disabled = true) const` | главный | [ImGui-инструменты](../imgui/) |

### gwp::ImGuiTool

| Метод | Сигнатура | Поток | Группа |
|---|---|---|---|
| `ImGuiTool` | `ImGuiTool()` | главный | [ImGui-инструменты](../imgui/) |
| `~ImGuiTool` | `virtual ~ImGuiTool()` | главный | [ImGui-инструменты](../imgui/) |
| `draw` | `virtual void draw(Ui& ui, const GwpImGuiFrame& frame)` | главный | [ImGui-инструменты](../imgui/) |
| `on_open` | `virtual void on_open()` | главный | [ImGui-инструменты](../imgui/) |
| `on_close` | `virtual void on_close()` | главный | [ImGui-инструменты](../imgui/) |

### gwp::Plugin

| Метод | Сигнатура | Поток | Группа |
|---|---|---|---|
| `Plugin` | `Plugin()` | главный | [Класс gwp::Plugin](../plugin/) |
| `~Plugin` | `virtual ~Plugin()` | главный | [Класс gwp::Plugin](../plugin/) |
| `init` | `GwpResult init(const GwpEngineApi* api, const GwpPlugin* self, GwpPluginDesc* out, uint32_t api_min = GWP_API_VERSION) noexcept` | главный | [Класс gwp::Plugin](../plugin/) |
| `api` | `const GwpEngineApi* api() const noexcept` | любой | [Класс gwp::Plugin](../plugin/) |
| `self` | `const GwpPlugin* self() const noexcept` | любой | [Класс gwp::Plugin](../plugin/) |
| `addon_id` | `const std::string& addon_id() const noexcept` | любой | [Класс gwp::Plugin](../plugin/) |
| `log` | `Logger& log() noexcept` | главный | [Класс gwp::Plugin](../plugin/) |
| `object_name` | `std::string_view object_name(GwpObjectId id) const noexcept` | главный | [Класс gwp::Plugin](../plugin/) |
| `has_user_data` | `bool has_user_data() const noexcept` | любой | [Файлы в профиле пользователя](../user_data/) |
| `user_data_dir` | `std::string user_data_dir() const` | любой | [Файлы в профиле пользователя](../user_data/) |
| `user_data_read` | `GwpResult user_data_read(const char* name, std::string& out) const` | любой | [Файлы в профиле пользователя](../user_data/) |
| `user_data_write` | `GwpResult user_data_write(const char* name, std::string_view data) const` | любой | [Файлы в профиле пользователя](../user_data/) |
| `user_data_remove` | `GwpResult user_data_remove(const char* name) const` | любой | [Файлы в профиле пользователя](../user_data/) |
| `user_data_list` | `std::vector<std::string> user_data_list() const` | любой | [Файлы в профиле пользователя](../user_data/) |
| `user_data_update` | `GwpResult user_data_update(const char* name, F&& fn, uint32_t timeout_ms = GWP_USER_DATA_LOCK_TIMEOUT_DEFAULT) const` | любой | [Файлы в профиле пользователя](../user_data/) |
| `has_imgui_tools` | `bool has_imgui_tools() const noexcept` | любой | [ImGui-инструменты](../imgui/) |
| `imgui_tool_register` | `GwpResult imgui_tool_register(ImGuiTool& tool, const ImGuiToolOptions& options)` | главный | [ImGui-инструменты](../imgui/) |
| `imgui_tool_unregister` | `GwpResult imgui_tool_unregister(std::string_view id)` | главный | [ImGui-инструменты](../imgui/) |
| `imgui_tool_set_open` | `GwpResult imgui_tool_set_open(std::string_view id, bool open, bool show_editor = false)` | главный | [ImGui-инструменты](../imgui/) |
| `imgui_tool_is_open` | `bool imgui_tool_is_open(std::string_view id) const` | главный | [ImGui-инструменты](../imgui/) |

## Типы

| Имя | Определение |
|---|---|
| `GwpPlugin` | непрозрачная структура (`struct GwpPlugin`) |
| `GwpString` | структура, описание на странице группы |
| `GwpArray` | структура, описание на странице группы |
| `GwpValue` | структура, описание на странице группы |
| `GwpEvent` | структура, описание на странице группы |
| `GwpSubscribeOptions` | структура, описание на странице группы |
| `GwpBinderUpdate` | структура, описание на странице группы |
| `GwpBinderVTable` | структура, описание на странице группы |
| `GwpEvaluatorStats` | структура, описание на странице группы |
| `GwpActionStats` | структура, описание на странице группы |
| `GwpWorldProperty` | структура, описание на странице группы |
| `GwpActionVTable` | структура, описание на странице группы |
| `GwpDanger` | структура, описание на странице группы |
| `GwpHit` | структура, описание на странице группы |
| `GwpSightParams` | структура, описание на странице группы |
| `GwpAlifeFilter` | структура, описание на странице группы |
| `GwpSquadState` | структура, описание на странице группы |
| `GwpItemParams` | структура, описание на странице группы |
| `GwpImGuiFrame` | структура, описание на странице группы |
| `GwpImGuiApi` | структура, описание на странице группы |
| `GwpImGuiToolDesc` | структура, описание на странице группы |
| `GwpObjectId` | `uint16_t` |
| `GwpResult` | `int32_t` |
| `GwpLogLevel` | `int32_t` |
| `GwpEventId` | `uint32_t` |
| `GwpSubscriptionId` | `uint32_t` |
| `GwpIni` | `uint32_t` |
| `GwpIniSection` | `uint32_t` |
| `GwpBinderId` | `uint32_t` |
| `GwpStorageHandle` | `uint32_t` |
| `GwpCallbackId` | `uint32_t` |
| `GwpEvaluatorId` | `uint32_t` |
| `GwpActionRegId` | `uint32_t` |
| `GwpPlannerId` | `uint32_t` |
| `GwpZoneSite` | `uint32_t` |
| `GwpZone` | `uint64_t` |
| `GwpPatrol` | `uint32_t` |
| `GwpUpdateHookId` | `uint32_t` |
| `GwpSound` | `uint32_t` |
| `GwpParticles` | `uint32_t` |
| `GwpUserDataLock` | `uint64_t` |
| `GwpEventHandler` | `void (*)(void* user, const GwpEvent* event)` |
| `GwpEventBatchHandler` | `void (*)(void* user, uint32_t count, const GwpEvent* events, uint32_t stride)` |
| `GwpEnemyFilterFn` | `int (*)(void* user, GwpObjectId npc, GwpObjectId enemy)` |
| `GwpPatrolExtrapolateFn` | `int (*)(void* user, GwpObjectId npc, uint32_t point_index)` |
| `GwpEvaluatorFn` | `int (*)(void* user, GwpObjectId npc)` |
| `GwpExportFn` | `GwpResult (*)(void* user, uint32_t argc, const GwpValue* argv, GwpValue* result)` |
| `GwpTaskRangeFn` | `void (*)(void* user, uint32_t begin, uint32_t end)` |
| `GwpAlifeUpdateFn` | `int (*)(void* user, GwpObjectId id, uint32_t phase)` |
| `GwpConsoleCommandFn` | `void (*)(void* user, const char* args)` |
| `GwpAsyncFn` | `void (*)(void* user)` |
| `GwpImGuiDrawFn` | `void (*)(void* user, const GwpImGuiApi* ui, const GwpImGuiFrame* frame)` |
| `GwpImGuiToolFn` | `void (*)(void* user)` |
| `GwpPluginInitFn` | `GwpResult (*)(const GwpEngineApi* api, const GwpPlugin* self, GwpPluginDesc* out)` |

## Перечисления

| Тип | Значения |
|---|---|
| `GwpValueType` | `GWP_T_NIL = 0`, `GWP_T_BOOL = 1`, `GWP_T_INT = 2`, `GWP_T_NUMBER = 3`, `GWP_T_STRING = 4`, `GWP_T_VEC3 = 5`, `GWP_T_OBJECT = 6`, `GWP_T_SERVER_OBJECT = 7`, `GWP_T_LUA_REF = 8`, `GWP_T_BYTES = 9`, `GWP_T_ARRAY = 10` |

## Макросы и константы

| Имя | Значение |
|---|---|
| `GWP_EXPORT` | несколько определений (зависит от платформы или языка C/C++) |
| `GWP_CALL` | несколько определений (зависит от платформы или языка C/C++) |
| `GWP_DEPRECATED` |  |
| `GWP_STATIC_ASSERT_CONCAT_(a, b)` | макрос-функция |
| `GWP_STATIC_ASSERT_CONCAT(a, b)` | макрос-функция |
| `GWP_STATIC_ASSERT(cond, msg)` | несколько определений (зависит от платформы или языка C/C++) |
| `GWP_API_VERSION_MAJOR` | `0u` |
| `GWP_API_VERSION_MINOR` | `1u` |
| `GWP_API_VERSION_PATCH` | `0u` |
| `GWP_MAKE_VERSION(major, minor, patch)` | макрос-функция |
| `GWP_API_VERSION` | `GWP_MAKE_VERSION(GWP_API_VERSION_MAJOR, GWP_API_VERSION_MINOR, GWP_API_VERSION_PATCH)` |
| `GWP_INVALID_OBJECT_ID` | `((GwpObjectId)0xFFFFu)` |
| `GWP_OK` | `0` |
| `GWP_ERROR` | `1` |
| `GWP_ERROR_VERSION_MISMATCH` | `2` |
| `GWP_ERROR_NOT_MAIN_THREAD` | `3` |
| `GWP_ERROR_INVALID_ARGUMENT` | `4` |
| `GWP_ERROR_ACCESS_DENIED` | `5` |
| `GWP_ERROR_NOT_FOUND` | `6` |
| `GWP_ERROR_NOT_SUPPORTED` | `7` |
| `GWP_ERROR_INVALID_STATE` | `8` |
| `GWP_ERROR_CRASHED` | `9` |
| `GWP_LOG_DEBUG` | `0` |
| `GWP_LOG_INFO` | `1` |
| `GWP_LOG_WARNING` | `2` |
| `GWP_LOG_ERROR` | `3` |
| `GWP_INVALID_EVENT_ID` | `((GwpEventId)0u)` |
| `GWP_INVALID_SUBSCRIPTION_ID` | `((GwpSubscriptionId)0u)` |
| `GWP_EVENT_HAS_RESULT` | `0x1u` |
| `GWP_DATA_PERSISTENT` | `0x1u` |
| `GWP_TIMER_REAL_TIME` | `0x1u` |
| `GWP_TIMER_PERSISTENT` | `0x2u` |
| `GWP_SAVE_MAX_SIZE` | `(64u * 1024u * 1024u)` |
| `GWP_INVALID_INI` | `((GwpIni)0u)` |
| `GWP_INVALID_INI_SECTION` | `((GwpIniSection)0u)` |
| `GWP_INVALID_LEVEL_VERTEX` | `((uint32_t)0xFFFFFFFFu)` |
| `GWP_RAY_OBJECT` | `0x1u` |
| `GWP_RAY_STATIC` | `0x2u` |
| `GWP_RAY_SHAPE` | `0x4u` |
| `GWP_RAY_OBSTACLE` | `0x8u` |
| `GWP_RAY_ANY` | `(GWP_RAY_OBJECT \| GWP_RAY_STATIC)` |
| `GWP_INVALID_MATERIAL` | `((uint32_t)0xFFFFFFFFu)` |
| `GWP_EVENT_FLAG_ENGINE` | `0x1u` |
| `GWP_SUBSCRIBE_BATCH` | `0x1u` |
| `GWP_SUBSCRIBE_OBJECT` | `0x2u` |
| `GWP_INVALID_BINDER_ID` | `((GwpBinderId)0u)` |
| `GWP_BINDER_VTABLE_MIN_SIZE` | `((uint32_t)offsetof(GwpBinderVTable, on_save))` |
| `GWP_BINDER_SAVE_MAX_SIZE` | `((uint32_t)65536u)` |
| `GWP_INVALID_STORAGE_HANDLE` | `((GwpStorageHandle)0u)` |
| `GWP_STORAGE_HANDLE_OBJECT(handle)` | макрос-функция |
| `GWP_INVALID_CALLBACK_ID` | `((GwpCallbackId)0u)` |
| `GWP_INVALID_EVALUATOR_ID` | `((GwpEvaluatorId)0u)` |
| `GWP_EVALUATOR_LUA` | `0u` |
| `GWP_EVALUATOR_NATIVE` | `1u` |
| `GWP_EVALUATOR_SHADOW` | `2u` |
| `GWP_MODE_MASK` | `0x0000FFFFu` |
| `GWP_MODE_FLAGS_MASK` | `0xFFFF0000u` |
| `GWP_PLANNER_MAIN` | `0xFFFFFFFFu` |
| `GWP_INVALID_ACTION_REG_ID` | `((GwpActionRegId)0u)` |
| `GWP_ACTION_LUA` | `0u` |
| `GWP_ACTION_NATIVE` | `1u` |
| `GWP_ACTION_VERIFY` | `2u` |
| `GWP_INVALID_PLANNER_ID` | `((GwpPlannerId)0u)` |
| `GWP_INVALID_ACTION_ID` | `0xFFFFFFFFu` |
| `GWP_DANGER_BULLET_RICOCHET` | `0u` |
| `GWP_DANGER_ATTACK_SOUND` | `1u` |
| `GWP_DANGER_ENTITY_ATTACKED` | `2u` |
| `GWP_DANGER_ENTITY_DEATH` | `3u` |
| `GWP_DANGER_FRESH_ENTITY_CORPSE` | `4u` |
| `GWP_DANGER_ATTACKED` | `5u` |
| `GWP_DANGER_GRENADE` | `6u` |
| `GWP_DANGER_ENEMY_SOUND` | `7u` |
| `GWP_INVALID_ZONE_SITE` | `((GwpZoneSite)0u)` |
| `GWP_MOVEMENT_WALK` | `0u` |
| `GWP_MOVEMENT_RUN` | `1u` |
| `GWP_MOVEMENT_STAND` | `2u` |
| `GWP_BODY_CROUCH` | `0u` |
| `GWP_BODY_STAND` | `1u` |
| `GWP_MENTAL_DANGER` | `0u` |
| `GWP_MENTAL_FREE` | `1u` |
| `GWP_MENTAL_PANIC` | `2u` |
| `GWP_PATH_GAME` | `0u` |
| `GWP_PATH_LEVEL` | `1u` |
| `GWP_PATH_PATROL` | `2u` |
| `GWP_PATH_NONE` | `3u` |
| `GWP_DETAIL_PATH_SMOOTH` | `0u` |
| `GWP_DETAIL_PATH_SMOOTH_DODGE` | `1u` |
| `GWP_DETAIL_PATH_SMOOTH_CRITERIA` | `2u` |
| `GWP_ALIFE_MOVEMENT_MASK` | `0u` |
| `GWP_ALIFE_MOVEMENT_RANDOM` | `1u` |
| `GWP_INVALID_GAME_VERTEX` | `((uint32_t)0xFFFFFFFFu)` |
| `GWP_INVALID_PATROL` | `0u` |
| `GWP_INVALID_PATROL_POINT` | `((uint32_t)0xFFFFFFFFu)` |
| `GWP_PATROL_START_FIRST` | `0u` |
| `GWP_PATROL_START_LAST` | `1u` |
| `GWP_PATROL_START_NEAREST` | `2u` |
| `GWP_PATROL_START_POINT` | `3u` |
| `GWP_PATROL_START_NEXT` | `4u` |
| `GWP_PATROL_ROUTE_STOP` | `0u` |
| `GWP_PATROL_ROUTE_CONTINUE` | `1u` |
| `GWP_STALKER_SOUND_DIE` | `0u` |
| `GWP_STALKER_SOUND_DIE_IN_ANOMALY` | `1u` |
| `GWP_STALKER_SOUND_INJURING` | `2u` |
| `GWP_STALKER_SOUND_HUMMING` | `3u` |
| `GWP_STALKER_SOUND_ALARM` | `4u` |
| `GWP_STALKER_SOUND_ATTACK_NO_ALLIES` | `5u` |
| `GWP_STALKER_SOUND_ATTACK_ALLIES_SINGLE_ENEMY` | `6u` |
| `GWP_STALKER_SOUND_ATTACK_ALLIES_SEVERAL_ENEMIES` | `7u` |
| `GWP_STALKER_SOUND_BACKUP` | `8u` |
| `GWP_STALKER_SOUND_DETOUR` | `9u` |
| `GWP_STALKER_SOUND_SEARCH1_WITH_ALLIES` | `10u` |
| `GWP_STALKER_SOUND_SEARCH1_NO_ALLIES` | `11u` |
| `GWP_STALKER_SOUND_ENEMY_LOST_NO_ALLIES` | `12u` |
| `GWP_STALKER_SOUND_ENEMY_LOST_WITH_ALLIES` | `13u` |
| `GWP_STALKER_SOUND_INJURING_BY_FRIEND` | `14u` |
| `GWP_STALKER_SOUND_PANIC_HUMAN` | `15u` |
| `GWP_STALKER_SOUND_PANIC_MONSTER` | `16u` |
| `GWP_STALKER_SOUND_TOLLS` | `17u` |
| `GWP_STALKER_SOUND_WOUNDED` | `18u` |
| `GWP_STALKER_SOUND_GRENADE_ALARM` | `19u` |
| `GWP_STALKER_SOUND_FRIENDLY_GRENADE_ALARM` | `20u` |
| `GWP_STALKER_SOUND_NEED_BACKUP` | `21u` |
| `GWP_STALKER_SOUND_RUNNING_IN_DANGER` | `22u` |
| `GWP_STALKER_SOUND_KILL_WOUNDED` | `23u` |
| `GWP_STALKER_SOUND_ENEMY_CRITICALLY_WOUNDED` | `24u` |
| `GWP_STALKER_SOUND_ENEMY_KILLED_OR_WOUNDED` | `25u` |
| `GWP_STALKER_SOUND_THROW_GRENADE` | `26u` |
| `GWP_STALKER_SOUND_SCRIPT` | `27u` |
| `GWP_SLOT_NONE` | `0u` |
| `GWP_SLOT_KNIFE` | `1u` |
| `GWP_SLOT_PISTOL` | `2u` |
| `GWP_SLOT_RIFLE` | `3u` |
| `GWP_SLOT_GRENADE` | `4u` |
| `GWP_SLOT_BINOCULAR` | `5u` |
| `GWP_SLOT_BOLT` | `6u` |
| `GWP_SLOT_OUTFIT` | `7u` |
| `GWP_SLOT_PDA` | `8u` |
| `GWP_SLOT_DETECTOR` | `9u` |
| `GWP_SLOT_TORCH` | `10u` |
| `GWP_SLOT_ARTEFACT` | `11u` |
| `GWP_SLOT_HELMET` | `12u` |
| `GWP_SLOT_BACKPACK` | `13u` |
| `GWP_SLOT_COUNT` | `14u` |
| `GWP_ITEM_STATE_HIDDEN` | `0u` |
| `GWP_ITEM_STATE_IDLE` | `1u` |
| `GWP_ITEM_STATE_SHOWING` | `2u` |
| `GWP_ITEM_STATE_HIDING` | `3u` |
| `GWP_ITEM_STATE_BORE` | `4u` |
| `GWP_ITEM_STATE_BOLT_THROW_START` | `5u` |
| `GWP_ITEM_STATE_BOLT_THROW_IDLE` | `6u` |
| `GWP_ITEM_STATE_BOLT_THROW_END` | `7u` |
| `GWP_ITEM_STATE_ZOOM_START` | `8u` |
| `GWP_ITEM_STATE_ZOOM_IDLE` | `9u` |
| `GWP_ITEM_STATE_ZOOM_END` | `10u` |
| `GWP_ITEM_STATE_LAST_BASE` | `11u` |
| `GWP_ITEM_STATE_FIRE` | `12u` |
| `GWP_ITEM_STATE_FIRE2` | `13u` |
| `GWP_ITEM_STATE_RELOAD` | `14u` |
| `GWP_ITEM_STATE_MISFIRE` | `15u` |
| `GWP_ITEM_STATE_MAG_EMPTY` | `16u` |
| `GWP_ITEM_STATE_SWITCH` | `17u` |
| `GWP_ITEM_STATE_UNMISFIRE` | `18u` |
| `GWP_ITEM_STATE_AIM_START` | `19u` |
| `GWP_ITEM_STATE_AIM_END` | `20u` |
| `GWP_ITEM_STATE_NONE` | `65535u` |
| `GWP_ANIMATION_SLOT_NONE` | `0xFFFFFFFFu` |
| `GWP_CLASS_ID_SIZE` | `9u` |
| `GWP_SOUND_WEAPON` | `0x80000000u` |
| `GWP_SOUND_ITEM` | `0x40000000u` |
| `GWP_SOUND_MONSTER` | `0x20000000u` |
| `GWP_SOUND_ANOMALY` | `0x10000000u` |
| `GWP_SOUND_WORLD` | `0x08000000u` |
| `GWP_SOUND_PICKING_UP` | `0x04000000u` |
| `GWP_SOUND_DROPPING` | `0x02000000u` |
| `GWP_SOUND_HIDING` | `0x01000000u` |
| `GWP_SOUND_TAKING` | `0x00800000u` |
| `GWP_SOUND_USING` | `0x00400000u` |
| `GWP_SOUND_SHOOTING` | `0x00200000u` |
| `GWP_SOUND_EMPTY_CLICKING` | `0x00100000u` |
| `GWP_SOUND_BULLET_HIT` | `0x00080000u` |
| `GWP_SOUND_RECHARGING` | `0x00040000u` |
| `GWP_SOUND_DYING` | `0x00020000u` |
| `GWP_SOUND_INJURING` | `0x00010000u` |
| `GWP_SOUND_STEP` | `0x00008000u` |
| `GWP_SOUND_TALKING` | `0x00004000u` |
| `GWP_SOUND_ATTACKING` | `0x00002000u` |
| `GWP_SOUND_EATING` | `0x00001000u` |
| `GWP_SOUND_IDLE` | `0x00000800u` |
| `GWP_SOUND_OBJECT_BREAKING` | `0x00000400u` |
| `GWP_SOUND_OBJECT_COLLIDING` | `0x00000200u` |
| `GWP_SOUND_OBJECT_EXPLODING` | `0x00000100u` |
| `GWP_SOUND_AMBIENT` | `0x00000080u` |
| `GWP_SIGHT_CURRENT_DIRECTION` | `0u` |
| `GWP_SIGHT_PATH_DIRECTION` | `1u` |
| `GWP_SIGHT_DIRECTION` | `2u` |
| `GWP_SIGHT_POSITION` | `3u` |
| `GWP_SIGHT_OBJECT` | `4u` |
| `GWP_SIGHT_COVER` | `5u` |
| `GWP_SIGHT_SEARCH` | `6u` |
| `GWP_SIGHT_LOOK_OVER` | `7u` |
| `GWP_SIGHT_COVER_LOOK_OVER` | `8u` |
| `GWP_SIGHT_FIRE_OBJECT` | `9u` |
| `GWP_SIGHT_FIRE_POSITION` | `10u` |
| `GWP_SIGHT_ANIMATION_DIRECTION` | `11u` |
| `GWP_SIGHT_DUMMY` | `0xFFFFFFFFu` |
| `GWP_OBJECT_SWITCH1` | `0u` |
| `GWP_OBJECT_SWITCH2` | `1u` |
| `GWP_OBJECT_RELOAD1` | `2u` |
| `GWP_OBJECT_RELOAD2` | `3u` |
| `GWP_OBJECT_AIM1` | `4u` |
| `GWP_OBJECT_AIM2` | `5u` |
| `GWP_OBJECT_FIRE1` | `6u` |
| `GWP_OBJECT_FIRE2` | `8u` |
| `GWP_OBJECT_IDLE` | `9u` |
| `GWP_OBJECT_STRAP` | `10u` |
| `GWP_OBJECT_DROP` | `11u` |
| `GWP_OBJECT_ACTIVATE` | `16u` |
| `GWP_OBJECT_DEACTIVATE` | `17u` |
| `GWP_OBJECT_USE` | `18u` |
| `GWP_OBJECT_TURN_ON` | `19u` |
| `GWP_OBJECT_TURN_OFF` | `20u` |
| `GWP_OBJECT_SHOW` | `21u` |
| `GWP_OBJECT_HIDE` | `22u` |
| `GWP_OBJECT_TAKE` | `23u` |
| `GWP_QUEUE_DEFAULT` | `0xFFFFFFFFu` |
| `GWP_HIT_BURN` | `0u` |
| `GWP_HIT_SHOCK` | `1u` |
| `GWP_HIT_CHEMICAL_BURN` | `2u` |
| `GWP_HIT_RADIATION` | `3u` |
| `GWP_HIT_TELEPATIC` | `4u` |
| `GWP_HIT_WOUND` | `5u` |
| `GWP_HIT_FIRE_WOUND` | `6u` |
| `GWP_HIT_STRIKE` | `7u` |
| `GWP_HIT_EXPLOSION` | `8u` |
| `GWP_HIT_WOUND_2` | `9u` |
| `GWP_HIT_LIGHT_BURN` | `10u` |
| `GWP_HIT_PHYSIC_STRIKE` | `11u` |
| `GWP_HIT_MIN_SIZE` | `((uint32_t)(offsetof(GwpHit, bone) + sizeof(const char*)))` |
| `GWP_ALIFE_STALKER` | `0x1u` |
| `GWP_ALIFE_MONSTER` | `0x2u` |
| `GWP_ALIFE_ACTOR` | `0x4u` |
| `GWP_ALIFE_ITEM` | `0x8u` |
| `GWP_ALIFE_SQUAD` | `0x10u` |
| `GWP_ALIFE_SMART` | `0x20u` |
| `GWP_ALIFE_ONLINE` | `0x100u` |
| `GWP_ALIFE_OFFLINE` | `0x200u` |
| `GWP_ALIFE_ALIVE` | `0x400u` |
| `GWP_ALIFE_DEAD` | `0x800u` |
| `GWP_ALIFE_NO_PARENT` | `0x1000u` |
| `GWP_FIELD_SQUAD_SCRIPTED_TARGET` | `1u` |
| `GWP_FIELD_SQUAD_ARRIVE_TIME` | `2u` |
| `GWP_FIELD_SQUAD_WAIT_TIME` | `3u` |
| `GWP_FIELD_SQUAD_ASSIGNED_TARGET` | `4u` |
| `GWP_FIELD_SQUAD_COMBAT_TARGET` | `5u` |
| `GWP_FIELD_SQUAD_CURRENT_ACTION` | `6u` |
| `GWP_FIELD_SMART_TARGETS` | `7u` |
| `GWP_FIELD_SMART_MAX_POPULATION` | `8u` |
| `GWP_FIELD_SQUAD_CURRENT_TARGET` | `9u` |
| `GWP_FIELD_SQUAD_LATEST_TARGET` | `10u` |
| `GWP_FIELD_SQUAD_STAY_TIME` | `11u` |
| `GWP_FIELD_SQUAD_IDLE_TIME` | `12u` |
| `GWP_FIELD_SQUAD_LOCKED` | `13u` |
| `GWP_FIELD_SQUAD_REGISTERED` | `14u` |
| `GWP_FIELD_SQUAD_SMART` | `15u` |
| `GWP_FIELD_SQUAD_DISABLED` | `16u` |
| `GWP_FIELD_SMART_OWNER` | `17u` |
| `GWP_FIELD_SMART_DISABLED` | `18u` |
| `GWP_FIELD_SQUAD_RUSH_TO_TARGET` | `19u` |
| `GWP_FIELD_SQUAD_PROTECT` | `20u` |
| `GWP_FIELD_SQUAD_DIST_TO_ACTOR` | `21u` |
| `GWP_FIELD_SQUAD_META_COMBAT_SMART` | `22u` |
| `GWP_UPDATE_LUA` | `0u` |
| `GWP_UPDATE_NATIVE` | `1u` |
| `GWP_UPDATE_SHADOW` | `2u` |
| `GWP_UPDATE_PHASE_QUERY` | `0u` |
| `GWP_UPDATE_PHASE_RUN` | `1u` |
| `GWP_UPDATE_PHASE_SHADOW` | `2u` |
| `GWP_UPDATE_FALLBACK` | `0` |
| `GWP_UPDATE_HANDLE` | `1` |
| `GWP_INVALID_UPDATE_HOOK_ID` | `((GwpUpdateHookId)0u)` |
| `GWP_SQUAD_STATE_LEVEL` | `0x1u` |
| `GWP_SQUAD_STATE_NPC_COUNT` | `0x2u` |
| `GWP_SQUAD_STATE_ACTION` | `0x4u` |
| `GWP_SQUAD_STATE_REGISTERED` | `0x8u` |
| `GWP_COND_HEALTH` | `0u` |
| `GWP_COND_POWER` | `1u` |
| `GWP_COND_RADIATION` | `2u` |
| `GWP_COND_BLEEDING` | `3u` |
| `GWP_COND_PSY_HEALTH` | `4u` |
| `GWP_COND_MORALE` | `5u` |
| `GWP_COND_SATIETY` | `6u` |
| `GWP_COND_ALCOHOL` | `7u` |
| `GWP_COND_HEALTH_MAX` | `8u` |
| `GWP_COND_POWER_MAX` | `9u` |
| `GWP_COND_COUNT` | `10u` |
| `GWP_RELATION_FRIEND` | `0u` |
| `GWP_RELATION_NEUTRAL` | `1u` |
| `GWP_RELATION_ENEMY` | `2u` |
| `GWP_RELATION_WORST_ENEMY` | `3u` |
| `GWP_UPGRADE_NO_CHECKS` | `0x1u` |
| `GWP_UPGRADE_CHECK_ONLY` | `0x2u` |
| `GWP_INVALID_SOUND` | `((GwpSound)0u)` |
| `GWP_INVALID_PARTICLES` | `((GwpParticles)0u)` |
| `GWP_SOUND_MAX_PER_PLUGIN` | `128u` |
| `GWP_PARTICLES_MAX_PER_PLUGIN` | `128u` |
| `GWP_SOUND_LOOPED` | `0x1u` |
| `GWP_PARTICLES_STOP_DEFERRED` | `0x1u` |
| `GWP_EFFECTOR_ID_MAX` | `0xFFFFu` |
| `GWP_USER_DATA_MAX_FILE_SIZE` | `(4u * 1024u * 1024u)` |
| `GWP_USER_DATA_MAX_NAME` | `64u` |
| `GWP_USER_DATA_LOCK_TIMEOUT_DEFAULT` | `500u` |
| `GWP_USER_DATA_LOCK_TIMEOUT_MAX` | `10000u` |
| `GWP_INVALID_USER_DATA_LOCK` | `((GwpUserDataLock)0u)` |
| `GWP_FS_MAX_FILE_SIZE` | `(64u * 1024u * 1024u)` |
| `GWP_FS_LIST_FILES` | `0x1u` |
| `GWP_FS_LIST_FOLDERS` | `0x2u` |
| `GWP_FS_LIST_RECURSIVE` | `0x4u` |
| `GWP_CVAR_STRING_MAX` | `255u` |
| `GWP_ITEM_KIND_OTHER` | `0u` |
| `GWP_ITEM_KIND_OUTFIT` | `1u` |
| `GWP_ITEM_KIND_HELMET` | `2u` |
| `GWP_ITEM_KIND_ARTEFACT` | `3u` |
| `GWP_ITEM_KIND_BACKPACK` | `4u` |
| `GWP_HIT_TYPE_COUNT` | `12u` |
| `GWP_RESTORE_HEALTH` | `0u` |
| `GWP_RESTORE_RADIATION` | `1u` |
| `GWP_RESTORE_SATIETY` | `2u` |
| `GWP_RESTORE_POWER` | `3u` |
| `GWP_RESTORE_BLEEDING` | `4u` |
| `GWP_RESTORE_COUNT` | `5u` |
| `GWP_ASYNC_THREADS` | `2u` |
| `GWP_ASYNC_MAX_PER_PLUGIN` | `256u` |
| `GWP_DRAW_MAX_ID` | `56u` |
| `GWP_IMGUI_FRAME_LIGHT` | `0x1u` |
| `GWP_IMGUI_FRAME_FIRST` | `0x2u` |
| `GWP_IMGUI_FRAME_IN_GAME` | `0x4u` |
| `GWP_IMGUI_TOOL_DEV_ONLY` | `0x1u` |
| `GWP_IMGUI_TOOL_HIDE_IN_LIGHT` | `0x2u` |
| `GWP_IMGUI_TOOL_NO_SAVE_OPEN` | `0x4u` |
| `GWP_IMGUI_SHOW_EDITOR` | `0x1u` |
| `GWP_IMGUI_WINDOW_AUTO_RESIZE` | `0x1u` |
| `GWP_IMGUI_WINDOW_NO_RESIZE` | `0x2u` |
| `GWP_IMGUI_WINDOW_NO_COLLAPSE` | `0x4u` |
| `GWP_IMGUI_WINDOW_NO_SCROLLBAR` | `0x8u` |
| `GWP_IMGUI_WINDOW_HORIZONTAL_SCROLLBAR` | `0x10u` |
| `GWP_IMGUI_WINDOW_MENU_BAR` | `0x20u` |
| `GWP_IMGUI_CHILD_BORDERS` | `0x1u` |
| `GWP_IMGUI_CHILD_ALWAYS_USE_WINDOW_PADDING` | `0x2u` |
| `GWP_IMGUI_CHILD_RESIZE_X` | `0x4u` |
| `GWP_IMGUI_CHILD_RESIZE_Y` | `0x8u` |
| `GWP_IMGUI_CHILD_AUTO_RESIZE_X` | `0x10u` |
| `GWP_IMGUI_CHILD_AUTO_RESIZE_Y` | `0x20u` |
| `GWP_IMGUI_CHILD_FRAME_STYLE` | `0x40u` |
| `GWP_IMGUI_TABLE_RESIZABLE` | `0x1u` |
| `GWP_IMGUI_TABLE_REORDERABLE` | `0x2u` |
| `GWP_IMGUI_TABLE_HIDEABLE` | `0x4u` |
| `GWP_IMGUI_TABLE_CONTEXT_MENU_IN_BODY` | `0x8u` |
| `GWP_IMGUI_TABLE_ROW_BG` | `0x10u` |
| `GWP_IMGUI_TABLE_BORDERS_INNER_H` | `0x20u` |
| `GWP_IMGUI_TABLE_BORDERS_OUTER_H` | `0x40u` |
| `GWP_IMGUI_TABLE_BORDERS_INNER_V` | `0x80u` |
| `GWP_IMGUI_TABLE_BORDERS_OUTER_V` | `0x100u` |
| `GWP_IMGUI_TABLE_BORDERS_H` | `(GWP_IMGUI_TABLE_BORDERS_INNER_H \| GWP_IMGUI_TABLE_BORDERS_OUTER_H)` |
| `GWP_IMGUI_TABLE_BORDERS_V` | `(GWP_IMGUI_TABLE_BORDERS_INNER_V \| GWP_IMGUI_TABLE_BORDERS_OUTER_V)` |
| `GWP_IMGUI_TABLE_BORDERS_INNER` | `(GWP_IMGUI_TABLE_BORDERS_INNER_H \| GWP_IMGUI_TABLE_BORDERS_INNER_V)` |
| `GWP_IMGUI_TABLE_BORDERS_OUTER` | `(GWP_IMGUI_TABLE_BORDERS_OUTER_H \| GWP_IMGUI_TABLE_BORDERS_OUTER_V)` |
| `GWP_IMGUI_TABLE_BORDERS` | `(GWP_IMGUI_TABLE_BORDERS_INNER \| GWP_IMGUI_TABLE_BORDERS_OUTER)` |
| `GWP_IMGUI_TABLE_NO_BORDERS_IN_BODY` | `0x200u` |
| `GWP_IMGUI_TABLE_SIZING_FIXED_FIT` | `0x400u` |
| `GWP_IMGUI_TABLE_SIZING_FIXED_SAME` | `0x800u` |
| `GWP_IMGUI_TABLE_SIZING_STRETCH_PROP` | `0x1000u` |
| `GWP_IMGUI_TABLE_SIZING_STRETCH_SAME` | `0x2000u` |
| `GWP_IMGUI_TABLE_NO_HOST_EXTEND_X` | `0x4000u` |
| `GWP_IMGUI_TABLE_NO_HOST_EXTEND_Y` | `0x8000u` |
| `GWP_IMGUI_TABLE_NO_KEEP_COLUMNS_VISIBLE` | `0x10000u` |
| `GWP_IMGUI_TABLE_PRECISE_WIDTHS` | `0x20000u` |
| `GWP_IMGUI_TABLE_NO_CLIP` | `0x40000u` |
| `GWP_IMGUI_TABLE_PAD_OUTER_X` | `0x80000u` |
| `GWP_IMGUI_TABLE_NO_PAD_OUTER_X` | `0x100000u` |
| `GWP_IMGUI_TABLE_NO_PAD_INNER_X` | `0x200000u` |
| `GWP_IMGUI_TABLE_SCROLL_X` | `0x400000u` |
| `GWP_IMGUI_TABLE_SCROLL_Y` | `0x800000u` |
| `GWP_IMGUI_TABLE_HIGHLIGHT_HOVERED_COLUMN` | `0x1000000u` |
| `GWP_IMGUI_TABLE_COLUMN_DEFAULT_HIDE` | `0x1u` |
| `GWP_IMGUI_TABLE_COLUMN_WIDTH_STRETCH` | `0x2u` |
| `GWP_IMGUI_TABLE_COLUMN_WIDTH_FIXED` | `0x4u` |
| `GWP_IMGUI_TABLE_COLUMN_NO_RESIZE` | `0x8u` |
| `GWP_IMGUI_TABLE_COLUMN_NO_REORDER` | `0x10u` |
| `GWP_IMGUI_TABLE_COLUMN_NO_HIDE` | `0x20u` |
| `GWP_IMGUI_TABLE_COLUMN_NO_CLIP` | `0x40u` |
| `GWP_IMGUI_TABLE_COLUMN_NO_HEADER_LABEL` | `0x80u` |
| `GWP_IMGUI_TABLE_COLUMN_NO_HEADER_WIDTH` | `0x100u` |
| `GWP_IMGUI_TABLE_COLUMN_INDENT_ENABLE` | `0x200u` |
| `GWP_IMGUI_TABLE_COLUMN_INDENT_DISABLE` | `0x400u` |
| `GWP_IMGUI_TABLE_ROW_HEADERS` | `0x1u` |
| `GWP_IMGUI_TREE_SELECTED` | `0x1u` |
| `GWP_IMGUI_TREE_FRAMED` | `0x2u` |
| `GWP_IMGUI_TREE_ALLOW_OVERLAP` | `0x4u` |
| `GWP_IMGUI_TREE_DEFAULT_OPEN` | `0x8u` |
| `GWP_IMGUI_TREE_OPEN_ON_DOUBLE_CLICK` | `0x10u` |
| `GWP_IMGUI_TREE_OPEN_ON_ARROW` | `0x20u` |
| `GWP_IMGUI_TREE_LEAF` | `0x40u` |
| `GWP_IMGUI_TREE_BULLET` | `0x80u` |
| `GWP_IMGUI_TREE_FRAME_PADDING` | `0x100u` |
| `GWP_IMGUI_TREE_SPAN_AVAIL_WIDTH` | `0x200u` |
| `GWP_IMGUI_TREE_SPAN_FULL_WIDTH` | `0x400u` |
| `GWP_IMGUI_TREE_SPAN_ALL_COLUMNS` | `0x800u` |
| `GWP_IMGUI_INPUT_CHARS_DECIMAL` | `0x1u` |
| `GWP_IMGUI_INPUT_CHARS_HEXADECIMAL` | `0x2u` |
| `GWP_IMGUI_INPUT_CHARS_SCIENTIFIC` | `0x4u` |
| `GWP_IMGUI_INPUT_CHARS_UPPERCASE` | `0x8u` |
| `GWP_IMGUI_INPUT_CHARS_NO_BLANK` | `0x10u` |
| `GWP_IMGUI_INPUT_ALLOW_TAB_INPUT` | `0x20u` |
| `GWP_IMGUI_INPUT_ENTER_RETURNS_TRUE` | `0x40u` |
| `GWP_IMGUI_INPUT_ESCAPE_CLEARS_ALL` | `0x80u` |
| `GWP_IMGUI_INPUT_CTRL_ENTER_FOR_NEW_LINE` | `0x100u` |
| `GWP_IMGUI_INPUT_READ_ONLY` | `0x200u` |
| `GWP_IMGUI_INPUT_PASSWORD` | `0x400u` |
| `GWP_IMGUI_INPUT_AUTO_SELECT_ALL` | `0x800u` |
| `GWP_IMGUI_INPUT_NO_UNDO_REDO` | `0x1000u` |
| `GWP_IMGUI_SLIDER_LOGARITHMIC` | `0x1u` |
| `GWP_IMGUI_SLIDER_NO_ROUND_TO_FORMAT` | `0x2u` |
| `GWP_IMGUI_SLIDER_NO_INPUT` | `0x4u` |
| `GWP_IMGUI_SLIDER_ALWAYS_CLAMP` | `0x8u` |
| `GWP_IMGUI_SLIDER_WRAP_AROUND` | `0x10u` |
| `GWP_IMGUI_COLOR_NO_ALPHA` | `0x1u` |
| `GWP_IMGUI_COLOR_NO_PICKER` | `0x2u` |
| `GWP_IMGUI_COLOR_NO_OPTIONS` | `0x4u` |
| `GWP_IMGUI_COLOR_NO_SMALL_PREVIEW` | `0x8u` |
| `GWP_IMGUI_COLOR_NO_INPUTS` | `0x10u` |
| `GWP_IMGUI_COLOR_NO_TOOLTIP` | `0x20u` |
| `GWP_IMGUI_COLOR_NO_LABEL` | `0x40u` |
| `GWP_IMGUI_COLOR_NO_DRAG_DROP` | `0x80u` |
| `GWP_IMGUI_COLOR_NO_BORDER` | `0x100u` |
| `GWP_IMGUI_COLOR_ALPHA_BAR` | `0x200u` |
| `GWP_IMGUI_COLOR_DISPLAY_RGB` | `0x400u` |
| `GWP_IMGUI_COLOR_DISPLAY_HSV` | `0x800u` |
| `GWP_IMGUI_COLOR_DISPLAY_HEX` | `0x1000u` |
| `GWP_IMGUI_COLOR_UINT8` | `0x2000u` |
| `GWP_IMGUI_COLOR_FLOAT` | `0x4000u` |
| `GWP_IMGUI_SELECTABLE_NO_AUTO_CLOSE_POPUPS` | `0x1u` |
| `GWP_IMGUI_SELECTABLE_SPAN_ALL_COLUMNS` | `0x2u` |
| `GWP_IMGUI_SELECTABLE_ALLOW_DOUBLE_CLICK` | `0x4u` |
| `GWP_IMGUI_SELECTABLE_DISABLED` | `0x8u` |
| `GWP_IMGUI_SELECTABLE_ALLOW_OVERLAP` | `0x10u` |
| `GWP_IMGUI_SELECTABLE_HIGHLIGHT` | `0x20u` |
| `GWP_IMGUI_COMBO_POPUP_ALIGN_LEFT` | `0x1u` |
| `GWP_IMGUI_COMBO_HEIGHT_SMALL` | `0x2u` |
| `GWP_IMGUI_COMBO_HEIGHT_REGULAR` | `0x4u` |
| `GWP_IMGUI_COMBO_HEIGHT_LARGE` | `0x8u` |
| `GWP_IMGUI_COMBO_HEIGHT_LARGEST` | `0x10u` |
| `GWP_IMGUI_COMBO_NO_ARROW_BUTTON` | `0x20u` |
| `GWP_IMGUI_COMBO_NO_PREVIEW` | `0x40u` |
| `GWP_IMGUI_COMBO_WIDTH_FIT_PREVIEW` | `0x80u` |
| `GWP_IMGUI_TAB_BAR_REORDERABLE` | `0x1u` |
| `GWP_IMGUI_TAB_BAR_AUTO_SELECT_NEW_TABS` | `0x2u` |
| `GWP_IMGUI_TAB_BAR_TAB_LIST_POPUP_BUTTON` | `0x4u` |
| `GWP_IMGUI_TAB_BAR_NO_CLOSE_WITH_MIDDLE_MOUSE_BUTTON` | `0x8u` |
| `GWP_IMGUI_TAB_BAR_NO_TAB_LIST_SCROLLING_BUTTONS` | `0x10u` |
| `GWP_IMGUI_TAB_BAR_NO_TOOLTIP` | `0x20u` |
| `GWP_IMGUI_TAB_ITEM_UNSAVED_DOCUMENT` | `0x1u` |
| `GWP_IMGUI_TAB_ITEM_SET_SELECTED` | `0x2u` |
| `GWP_IMGUI_TAB_ITEM_NO_CLOSE_WITH_MIDDLE_MOUSE_BUTTON` | `0x4u` |
| `GWP_IMGUI_TAB_ITEM_NO_TOOLTIP` | `0x8u` |
| `GWP_IMGUI_TAB_ITEM_NO_REORDER` | `0x10u` |
| `GWP_IMGUI_COND_ALWAYS` | `0x1u` |
| `GWP_IMGUI_COND_ONCE` | `0x2u` |
| `GWP_IMGUI_COND_FIRST_USE_EVER` | `0x4u` |
| `GWP_IMGUI_COND_APPEARING` | `0x8u` |
| `GWP_IMGUI_DIR_LEFT` | `0u` |
| `GWP_IMGUI_DIR_RIGHT` | `1u` |
| `GWP_IMGUI_DIR_UP` | `2u` |
| `GWP_IMGUI_DIR_DOWN` | `3u` |
| `GWP_IMGUI_MOUSE_LEFT` | `0` |
| `GWP_IMGUI_MOUSE_RIGHT` | `1` |
| `GWP_IMGUI_MOUSE_MIDDLE` | `2` |
| `GWP_IMGUI_HOVERED_CHILD_WINDOWS` | `0x1u` |
| `GWP_IMGUI_HOVERED_ROOT_WINDOW` | `0x2u` |
| `GWP_IMGUI_HOVERED_ANY_WINDOW` | `0x4u` |
| `GWP_IMGUI_HOVERED_ALLOW_WHEN_BLOCKED_BY_POPUP` | `0x8u` |
| `GWP_IMGUI_HOVERED_ALLOW_WHEN_BLOCKED_BY_ACTIVE_ITEM` | `0x10u` |
| `GWP_IMGUI_HOVERED_ALLOW_WHEN_OVERLAPPED` | `0x20u` |
| `GWP_IMGUI_HOVERED_ALLOW_WHEN_DISABLED` | `0x40u` |
| `GWP_IMGUI_HOVERED_FOR_TOOLTIP` | `0x80u` |
| `GWP_IMGUI_HOVERED_STATIONARY` | `0x100u` |
| `GWP_IMGUI_HOVERED_DELAY_SHORT` | `0x200u` |
| `GWP_IMGUI_HOVERED_DELAY_NORMAL` | `0x400u` |
| `GWP_IMGUI_FOCUSED_CHILD_WINDOWS` | `0x1u` |
| `GWP_IMGUI_FOCUSED_ROOT_WINDOW` | `0x2u` |
| `GWP_IMGUI_FOCUSED_ANY_WINDOW` | `0x4u` |
| `GWP_IMGUI_POPUP_MOUSE_LEFT` | `0x1u` |
| `GWP_IMGUI_POPUP_MOUSE_MIDDLE` | `0x2u` |
| `GWP_IMGUI_POPUP_NO_REOPEN` | `0x4u` |
| `GWP_IMGUI_POPUP_NO_OPEN_OVER_EXISTING_POPUP` | `0x8u` |
| `GWP_IMGUI_POPUP_ANY_POPUP_ID` | `0x10u` |
| `GWP_IMGUI_POPUP_ANY_POPUP_LEVEL` | `0x20u` |
| `GWP_IMGUI_COL_TEXT` | `0u` |
| `GWP_IMGUI_COL_TEXT_DISABLED` | `1u` |
| `GWP_IMGUI_COL_WINDOW_BG` | `2u` |
| `GWP_IMGUI_COL_CHILD_BG` | `3u` |
| `GWP_IMGUI_COL_POPUP_BG` | `4u` |
| `GWP_IMGUI_COL_BORDER` | `5u` |
| `GWP_IMGUI_COL_FRAME_BG` | `6u` |
| `GWP_IMGUI_COL_FRAME_BG_HOVERED` | `7u` |
| `GWP_IMGUI_COL_FRAME_BG_ACTIVE` | `8u` |
| `GWP_IMGUI_COL_CHECK_MARK` | `9u` |
| `GWP_IMGUI_COL_SLIDER_GRAB` | `10u` |
| `GWP_IMGUI_COL_SLIDER_GRAB_ACTIVE` | `11u` |
| `GWP_IMGUI_COL_BUTTON` | `12u` |
| `GWP_IMGUI_COL_BUTTON_HOVERED` | `13u` |
| `GWP_IMGUI_COL_BUTTON_ACTIVE` | `14u` |
| `GWP_IMGUI_COL_HEADER` | `15u` |
| `GWP_IMGUI_COL_HEADER_HOVERED` | `16u` |
| `GWP_IMGUI_COL_HEADER_ACTIVE` | `17u` |
| `GWP_IMGUI_COL_SEPARATOR` | `18u` |
| `GWP_IMGUI_COL_TAB` | `19u` |
| `GWP_IMGUI_COL_TAB_HOVERED` | `20u` |
| `GWP_IMGUI_COL_TAB_SELECTED` | `21u` |
| `GWP_IMGUI_COL_PLOT_LINES` | `22u` |
| `GWP_IMGUI_COL_PLOT_LINES_HOVERED` | `23u` |
| `GWP_IMGUI_COL_PLOT_HISTOGRAM` | `24u` |
| `GWP_IMGUI_COL_PLOT_HISTOGRAM_HOVERED` | `25u` |
| `GWP_IMGUI_COL_TABLE_HEADER_BG` | `26u` |
| `GWP_IMGUI_COL_TABLE_BORDER_STRONG` | `27u` |
| `GWP_IMGUI_COL_TABLE_BORDER_LIGHT` | `28u` |
| `GWP_IMGUI_COL_TABLE_ROW_BG` | `29u` |
| `GWP_IMGUI_COL_TABLE_ROW_BG_ALT` | `30u` |
| `GWP_IMGUI_COL_TEXT_SELECTED_BG` | `31u` |
| `GWP_IMGUI_COL_COUNT` | `32u` |
| `GWP_IMGUI_STYLE_ALPHA` | `0u` |
| `GWP_IMGUI_STYLE_DISABLED_ALPHA` | `1u` |
| `GWP_IMGUI_STYLE_WINDOW_PADDING` | `2u` |
| `GWP_IMGUI_STYLE_FRAME_PADDING` | `3u` |
| `GWP_IMGUI_STYLE_FRAME_ROUNDING` | `4u` |
| `GWP_IMGUI_STYLE_FRAME_BORDER_SIZE` | `5u` |
| `GWP_IMGUI_STYLE_ITEM_SPACING` | `6u` |
| `GWP_IMGUI_STYLE_ITEM_INNER_SPACING` | `7u` |
| `GWP_IMGUI_STYLE_INDENT_SPACING` | `8u` |
| `GWP_IMGUI_STYLE_CELL_PADDING` | `9u` |
| `GWP_IMGUI_STYLE_GRAB_MIN_SIZE` | `10u` |
| `GWP_IMGUI_STYLE_GRAB_ROUNDING` | `11u` |
| `GWP_IMGUI_STYLE_CHILD_ROUNDING` | `12u` |
| `GWP_IMGUI_STYLE_CHILD_BORDER_SIZE` | `13u` |
| `GWP_IMGUI_STYLE_BUTTON_TEXT_ALIGN` | `14u` |
| `GWP_IMGUI_STYLE_SELECTABLE_TEXT_ALIGN` | `15u` |
| `GWP_IMGUI_STYLE_COUNT` | `16u` |
| `GWP_IMGUI_AUTO_SCALE` | `3.402823466e+38F` |
| `GWP_IMGUI_MAX_STACK_DEPTH` | `64u` |
| `GWP_IMGUI_MAX_INPUT_TEXT` | `16384u` |
| `GWP_IMGUI_MAX_INPUT_TEXT_MULTILINE` | `65536u` |
| `GWP_IMGUI_MAX_LIST_ITEMS` | `1024u` |
| `GWP_IMGUI_MAX_PLOT_VALUES` | `4096u` |
| `GWP_IMGUI_MAX_FORMAT` | `64u` |
| `GWP_IMGUI_MAX_ID` | `63u` |
| `GWP_IMGUI_MAX_TITLE` | `127u` |
| `GWP_IMGUI_MAX_MENU` | `127u` |
| `GWP_IMGUI_MAX_MENU_DEPTH` | `3u` |
| `GWP_IMGUI_MAX_TOOLTIP` | `511u` |
| `GWP_IMGUI_MAX_TOOLS_PER_ADDON` | `32u` |
| `GWP_IMGUI_MAX_TOOLS` | `256u` |
| `GWP_IMGUI_HAS(ui, field)` | макрос-функция |
| `GWP_API_HAS(api, field)` | макрос-функция |
| `GWP_API_FITS(api, api_min)` | макрос-функция |
| `GWP_PLUGIN_DESC_MAX_SIZE` | `4096u` |
| `GWP_PLUGIN_ENTRY_NAME` | `"gwp_plugin_init"` |
| `GWP_PLUGIN_API_BUILT_NAME` | `"gwp_plugin_api_built"` |
| `GWP_PLUGIN_INIT` | несколько определений (зависит от платформы или языка C/C++) |
