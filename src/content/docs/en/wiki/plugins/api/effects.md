---
title: "Plugin API: sound, particles, and effectors"
description: "The effects group: sounds, particles, and camera effectors (post-process and actor camera animation) that a plugin starts. The engine owns the sound and particles; the plugin gets a descriptor."
sidebar:
  label: "Sound, particles, and effectors"
  order: 67
importedUpdated: 2026-11-18
---

The `effects` group: sounds, particles, and camera effectors (post-process and actor camera animation) that a
plugin starts. The engine owns the sound and particles, and the plugin gets a **descriptor** for them: an opaque number with a generation.

| Function | Thread | What it does | Lua equivalent |
|---|---|---|---|
| `sound_play_at(self, path, pos, volume, flags, out_sound)` | main | a sound at a world point | `sound_object(path):play_at_pos(obj, pos, 0, sound_object.s3d)` |
| `sound_play_2d(self, path, volume, flags, out_sound)` | main | a sound "in the player's head" | `sound_object(path):play(db.actor, 0, sound_object.s2d)` |
| `sound_play_attached(self, path, object, bone, volume, flags, out_sound)` | main | a sound that follows a bone of an online object every frame | — |
| `sound_stop(self, sound)` | main | stop your own sound | `snd:stop()` |
| `sound_is_playing(sound)` | main | whether the sound is playing | `snd:playing()` |
| `particles_play_at(self, name, pos, dir, out_particles)` | main | an effect at a point (with a direction) | `particles_object(name):play_at_pos(pos)` |
| `particles_attach(self, name, object, bone, out_particles)` | main | an effect on an object's bone, follows it | `obj:start_particles(name, bone)` |
| `particles_stop(self, particles, flags)` | main | stop your own effect (at once or let it burn out) | `ps:stop()` / `ps:stop_deffered()` |
| `particles_is_playing(particles)` | main | whether the effect is alive | `ps:playing()` |
| `pp_effector_add(self, file, id, cyclic)` | main | a `.ppe` post-process effector | `level.add_pp_effector(file, id, cyclic)` |
| `pp_effector_remove(self, id)` | main | smoothly remove a post-process | `level.remove_pp_effector(id)` |
| `pp_effector_set_factor(self, id, factor, speed)` | main | the post-process strength | `level.set_pp_effector_factor(id, f, speed)` |
| `cam_effector_add(self, file, id, cyclic, out_length)` | main | a `.anm` camera animation | `level.add_cam_effector(file, id, cyclic, "")` |
| `cam_effector_remove(self, id)` | main | remove a camera animation | `level.remove_cam_effector(id)` |

To check for them, use `GWP_API_HAS(api, cam_effector_remove)`; for `sound_play_attached`, separately
`GWP_API_HAS(api, sound_play_attached)`. News, HUD, and PDA marks are on the page
"[Messages to the player and PDA marks](../feedback/)".

## Sound and particles descriptors

```c
typedef uint32_t GwpSound;      /* GWP_INVALID_SOUND = 0 */
typedef uint32_t GwpParticles;  /* GWP_INVALID_PARTICLES = 0 */
```

- A descriptor is an opaque number: inside it are a slot number and its **generation** (16 bits). Each release of a slot
  changes the generation, so an old descriptor will not land on a new sound that took the same slot: all functions
  reject it (`sound_is_playing` → `0`, `sound_stop` → `GWP_ERROR_NOT_FOUND`). It is better to zero a dead descriptor
  than to keep it.
- A sound descriptor is not accepted by a particles function, and vice versa.
- A descriptor of another plugin is not stopped by `*_stop` (`GWP_ERROR_NOT_FOUND`).
- `out_sound` / `out_particles` can be `NULL`: "fire and forget".

**When a descriptor dies** (the engine releases the sound or effect itself):

| Event | Sound | Particles |
|---|---|---|
| the sound finished / the effect burned out (not looped) | yes | yes |
| `sound_stop` / `particles_stop` without flags | yes | yes |
| `particles_stop` with `GWP_PARTICLES_STOP_DEFERRED` | — | when the last particles burn out |
| the `particles_attach` object went offline or was deleted (even if its id was at once taken by a new object) | — | the effect stops as deferred and burns out in place |
| the `sound_play_attached` object went offline or was deleted (even if its id was at once taken by a new object) | yes, the sound stops | — |
| the plugin is unloaded, crashed, or reloaded (`plugin_reload`) | yes | yes |
| a new game or a save load | yes | yes |
| leaving the level (exit to the menu, level change) | yes | yes |

**Limit:** `GWP_SOUND_MAX_PER_PLUGIN` (128) sounds and `GWP_PARTICLES_MAX_PER_PLUGIN` (128) effects of one plugin
at the same time. Over the limit gives `GWP_ERROR_INVALID_STATE`; finished ones are released before the limit check.

## Sound

```c
GwpResult sound_play_at(const GwpPlugin* self, const char* path, const float pos[3], float volume, uint32_t flags,
    GwpSound* out_sound);
GwpResult sound_play_2d(const GwpPlugin* self, const char* path, float volume, uint32_t flags, GwpSound* out_sound);
GwpResult sound_stop(const GwpPlugin* self, GwpSound sound);
int       sound_is_playing(GwpSound sound);
```

- `path` is a file in `$game_sounds$` without `.ogg`, with backslashes: `"ambient\\rnd_outdoor\\rnd_crow_1"`.
- `volume` is the loudness, `>= 0` (`1` is as recorded).
- `flags`: `GWP_SOUND_LOOPED` means the sound plays until it is stopped (or an event from the table above happens).
  An unknown bit gives `GWP_ERROR_NOT_SUPPORTED`.
- AI does not hear the sound (type `SOUND_TYPE_NO_SOUND`, like `sound_object(path)` without the second argument).
- With the `-nosound` key (or without a sound card), the call succeeds: the sound system exists, but without a device, so the sound does not
  play, `sound_is_playing` answers `0`, and the descriptor is released at the nearest cleanup. This is not an error: the plugin
  works the same as with sound turned off.

| Code | When |
|---|---|
| `GWP_ERROR_NOT_FOUND` | no such file; for `sound_stop`, the sound has already finished or the descriptor belongs to another plugin |
| `GWP_ERROR_INVALID_ARGUMENT` | no `self`, `path`, or `pos`; `path` is longer than 255 characters; `pos` with NaN or infinity; the volume is negative or not a number |
| `GWP_ERROR_INVALID_STATE` | the plugin limit; no sound system at all (the engine has already destroyed it: game exit). With `-nosound` this code does not occur |

### Sound at an object's bone: sound_play_attached

```c
GwpResult sound_play_attached(const GwpPlugin* self, const char* path, GwpObjectId object, const char* bone,
    float volume, uint32_t flags, GwpSound* out_sound);
```

A plugin sound that is moved to a bone of an online object **every frame**: an NPC speaks, a radio on a belt, a car
engine. The same as `sound_play_at`, but an object and a bone instead of a point.

- `bone` is the bone name; `NULL` or `""` is the root bone of an object with a skeleton, and for an object without a skeleton its position.
- An NPC's voice line goes to the head bone `"bip01_head"`: the sound comes from the mouth and follows turns and animations.
- If the object goes offline or is deleted, the sound stops and the descriptor is released.
- `GWP_ERROR_NOT_FOUND` means there is no such online object, bone (including any named bone on an object without a
  skeleton), or file. Without a level it is `GWP_ERROR_INVALID_STATE`.
- The other rules are as for `sound_play_at`: `path`, `volume`, `flags` (`GWP_SOUND_LOOPED`), the limit
  `GWP_SOUND_MAX_PER_PLUGIN`, the descriptor, `sound_stop` / `sound_is_playing`, AI does not hear the sound.

```cpp
// An NPC speaks a line: the sound is at its head, not at the point where it stood when the sound started.
// self is the plugin descriptor: the sound belongs to the plugin and goes away with it on unload
GwpSound SayLine(const GwpEngineApi* api, const GwpPlugin* self, GwpObjectId npc, const char* line)
{
    if (!GWP_API_HAS(api, sound_play_attached)) // an old engine: a sound at a point, without following
        return GWP_INVALID_SOUND;

    GwpSound sound = GWP_INVALID_SOUND;
    // line is a path in $game_sounds$ without .ogg, for example "characters_voice\\human\\stalker_1\\talk\\hello_1".
    // Volume 1 is as recorded; flags 0 means once, not looped
    const GwpResult r = api->sound_play_attached(self, line, npc, "bip01_head", 1.f, 0, &sound);
    if (r == GWP_ERROR_NOT_FOUND)
        return GWP_INVALID_SOUND; // no file, the NPC is already offline, or the model has no bip01_head bone
    // The descriptor is needed to cut the line off (sound_stop) if the NPC is interrupted, or to
    // not start the next one while sound_is_playing(sound) == 1
    return r == GWP_OK ? sound : GWP_INVALID_SOUND;
}
```

## Particles

```c
GwpResult particles_play_at(const GwpPlugin* self, const char* name, const float pos[3], const float dir[3],
    GwpParticles* out_particles);
GwpResult particles_attach(const GwpPlugin* self, const char* name, GwpObjectId object, const char* bone,
    GwpParticles* out_particles);
GwpResult particles_stop(const GwpPlugin* self, GwpParticles particles, uint32_t flags);
int       particles_is_playing(GwpParticles particles);
```

- `name` is an effect or group from the particles library: `"explosions\\explosion_dynamite"`. An unknown name gives
  `GWP_ERROR_NOT_FOUND` (Lua stops the game here).
- `particles_play_at`: `dir` (can be `NULL`) rotates the effect so that its Z axis looks along `dir`.
- `particles_attach`: the effect is moved every frame to the bone `bone` of an online object (`NULL` or `""` is the root
  bone), and the effect's axis looks up, like `obj:start_particles`. Unlike Lua, the bone can be any, not only from the model's
  `particle_bones` list. `GWP_ERROR_NOT_FOUND` means there is no such online object or bone,
  `GWP_ERROR_INVALID_ARGUMENT` means the object has no skeleton.
- A non-looped effect ends by itself; a looped one lives until `particles_stop`.
- `particles_stop`: without flags the effect disappears at once; `GWP_PARTICLES_STOP_DEFERRED` means the emitters go out, the particles
  burn out, and the descriptor lives to the end (`particles_is_playing` = `1`). An unknown bit gives `GWP_ERROR_NOT_SUPPORTED`.
- `GWP_ERROR_INVALID_ARGUMENT` means no `self` or `name`; for `particles_play_at`, `pos == NULL`, `pos` or `dir` with NaN or
  infinity, or a zero `dir`.
- Without a level it is `GWP_ERROR_INVALID_STATE`. On a dedicated server it is `GWP_ERROR_NOT_SUPPORTED`.

## Camera effectors

```c
GwpResult pp_effector_add(const GwpPlugin* self, const char* file, uint32_t id, int cyclic);
GwpResult pp_effector_remove(const GwpPlugin* self, uint32_t id);
GwpResult pp_effector_set_factor(const GwpPlugin* self, uint32_t id, float factor, float speed);
GwpResult cam_effector_add(const GwpPlugin* self, const char* file, uint32_t id, int cyclic, float* out_length);
GwpResult cam_effector_remove(const GwpPlugin* self, uint32_t id);
```

- `file` is a file in `$game_anims$` (or in the level folder): `.ppe` for post-process (`"teleport.ppe"`), `.anm` / `.anms`
  for the camera (`"camera_effects\\hit_back_left.anm"`). Another extension gives `GWP_ERROR_INVALID_ARGUMENT`, no file gives
  `GWP_ERROR_NOT_FOUND` (Lua stops the game here). Only the presence of the file is checked: an existing but broken
  file (a wrong `.anm` / `.anms` format version) is still treated by the engine loader as a fatal error, as in Lua.
- **`id` is separate for each plugin**, `0..GWP_EFFECTOR_ID_MAX` (65535). The engine maps it into its own range: the ids of
  plugins and of Lua (`level.add_pp_effector(file, 2006, ...)`) do not overlap, and two plugins do not need to agree.
  The same id of the same plugin replaces the effector.
- `cyclic`: `1` means looped until removed, `0` means once.
- `cam_effector_add` puts the animation length in seconds into `out_length` (can be `NULL`). The engine
  attaches a camera effector at the next camera update; `cam_effector_remove` (and plugin unload) removes it even before that.
- `pp_effector_remove` fades the post-process out smoothly over a second, like Lua.
- `pp_effector_set_factor`: the target strength (`0..1`) and the speed of its change per second. NaN, infinity, or a
  negative speed give `GWP_ERROR_INVALID_ARGUMENT`.
- A plugin's effectors are removed when it is unloaded or crashes. A new game, a load, and a level change remove them together
  with the actor.
- An `id` greater than `GWP_EFFECTOR_ID_MAX` gives `GWP_ERROR_INVALID_ARGUMENT`. So does a `file` path longer than 255 characters. Without an actor (the game is not loaded) it is `GWP_ERROR_INVALID_STATE`; the same when the engine has run out of effector id ranges for plugins. `remove` / `set_factor` of an effector that is not playing gives `GWP_ERROR_NOT_FOUND`.

## Example: an anomalous burst near the actor

```cpp
#include <gwp/gwp.hpp>

// Plugin state: descriptors that we must be able to stop later
struct Burst
{
    GwpSound hum = GWP_INVALID_SOUND;         // the looped hum
    GwpParticles glow = GWP_INVALID_PARTICLES; // the looped glow on the actor's bone
};

// Our own post-process id. It lives in the plugin's space: it will not overlap with Lua ids and other plugins
constexpr uint32_t kBurstPp = 1;

void StartBurst(const GwpEngineApi* api, const GwpPlugin* self, Burst& burst, const float pos[3])
{
    if (!GWP_API_HAS(api, cam_effector_remove))
        return; // the engine is older than the effects group

    // 1. A one-shot sound at a point: no descriptor needed - out_sound = NULL ("fire and forget")
    api->sound_play_at(self, "anomaly\\anomaly_gravy_blast1", pos, 1.f, 0, NULL);

    // 2. A looped hum in the player's head. We keep the descriptor: without sound_stop it will play until the plugin is unloaded
    //    or the level is left
    if (api->sound_play_2d(self, "ambient\\earthquake", 0.6f, GWP_SOUND_LOOPED, &burst.hum) != GWP_OK)
        burst.hum = GWP_INVALID_SOUND; // no file or the limit: just without the hum

    // 3. A flash at a point, pointed up (the effect's Z axis looks along dir)
    const float up[3] = { 0.f, 1.f, 0.f };
    api->particles_play_at(self, "anomaly2\\gravi_anomaly_shield_00", pos, up, NULL);

    // 4. A glow on the actor's head: the effect itself follows the bone every frame
    api->particles_attach(self, "anomaly2\\electra_idle_kill", api->actor_id(), "bip01_head", &burst.glow);

    // 5. Post-process and camera shake. No file - GWP_ERROR_NOT_FOUND instead of stopping the game
    api->pp_effector_add(self, "teleport.ppe", kBurstPp, 1);
    float length = 0.f;
    api->cam_effector_add(self, "camera_effects\\earthquake.anm", 1, 0, &length); // once, length in seconds
}

void StopBurst(const GwpEngineApi* api, const GwpPlugin* self, Burst& burst)
{
    // A dead descriptor (the sound has already ended, the level was left) is not an error: GWP_ERROR_NOT_FOUND and nothing
    // happens, so there is no need to check sound_is_playing beforehand
    api->sound_stop(self, burst.hum);
    burst.hum = GWP_INVALID_SOUND;

    // We do not cut the glow off, we let it burn out
    api->particles_stop(self, burst.glow, GWP_PARTICLES_STOP_DEFERRED);
    burst.glow = GWP_INVALID_PARTICLES;

    api->pp_effector_remove(self, kBurstPp); // smoothly, over a second
}
```

The file and effect names in the example are illustrative: take ones that exist in the mod resources.

## Differences from Lua

- In Lua, a `sound_object` / `particles_object` lives while the script holds a reference to it and is stopped by the
  garbage collector. For a plugin the owner is the engine: a sound and an effect live to the end or until an event from the table
  "When a descriptor dies"; they cannot leak after the plugin is unloaded.
- Errors on which Lua stops the game (an unknown effect, no animation file) are here the code
  `GWP_ERROR_NOT_FOUND`. A broken animation file stops the game here too.
- Effector ids do not need to be agreed with Lua and other plugins.
- `particles_attach` is your own effect with a descriptor; `obj:start_particles` in Lua puts the effect into the object's shared
  player, and it can be stopped only by name.
