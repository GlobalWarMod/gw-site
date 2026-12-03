---
title: "Plugin API: worker threads"
description: "The threads group: a plugin's heavy loop over its own data is split across the engine's worker threads, and long or blocking work (a file, the network) goes to a background thread."
sidebar:
  label: "Worker threads"
  order: 68
importedUpdated: 2026-11-18
---

The `threads` group: a plugin's heavy loop over its own data is split across the engine's worker threads, and long or
blocking work (a file, the network) goes to a background thread without stopping the game.

| Function | Thread | What it does |
|---|---|---|
| `task_parallel_for(self, count, grain, fn, user)` | main | splits `[0, count)` into pieces and calls `fn` for each on worker threads and on the caller; returns when all pieces are done |
| `task_worker_count()` | any | the number of threads on which the engine's task scheduler runs tasks, including the game logic thread; `0` until the scheduler is created |
| `task_async(self, work, done, user)` | main | puts `work` into the background thread queue and returns at once; `done` is then called on the main thread at the start of a frame |

To check for them, use `GWP_API_HAS(api, task_worker_count)`; for `task_async`, `GWP_API_HAS(api, task_async)` (see
"[Versions and compatibility](../versioning/)").

## How it works

For a plugin, the game is single-threaded: objects, NPCs, Lua, and almost all API functions can be touched only from the game
logic thread (`@thread main`, see "[Interface rules and threads](../conventions/)").
So working with threads goes in three steps, and all three are inside one plugin call on the main thread:

1. **Snapshot.** The plugin reads everything it needs from the game (positions, health, ids) into its own arrays.
2. **Computation.** `task_parallel_for` hands out pieces of the array to worker threads. A piece function works only with its own
   data: it must not touch the game, and it can call only functions marked `@thread any`.
3. **Apply.** After `task_parallel_for` returns, the plugin is on the main thread again and writes the results into the game.

The snapshot and the deferred write are the plugin's own data; the engine stores nothing for them.

```c
typedef void(GWP_CALL* GwpTaskRangeFn)(void* user, uint32_t begin, uint32_t end);

GwpResult task_parallel_for(const GwpPlugin* self, uint32_t count, uint32_t grain, GwpTaskRangeFn fn, void* user);
uint32_t  task_worker_count(void);
```

- `count` is the number of elements; `fn` gets non-overlapping pieces `[begin, end)`, which together cover the whole range.
- `grain` is the smallest desired piece size; `0` means the engine picks (roughly `count / task_worker_count()`).
  There are never more than 16 pieces per thread: the engine's task queues are limited, and with a small `grain` on a large `count` the engine
  makes the pieces bigger itself. A small piece balances the load better, but each piece is a call and a scheduler task: for
  cheap work per element, take pieces of hundreds of elements.
- The order of pieces and the thread of each piece are not defined; several pieces run at the same time.
- The calling thread does not sit idle: while it waits, it runs pieces itself (and possibly other engine tasks).

## Result and errors

| Code | When |
|---|---|
| `GWP_OK` | all pieces are done; with `count == 0`, at once |
| `GWP_ERROR_CRASHED` | a piece crashed or threw a C++ exception |
| `GWP_ERROR_INVALID_ARGUMENT` | `self` or `fn` is `NULL` |
| `GWP_ERROR_NOT_MAIN_THREAD` | the call is not from the main thread or is from a piece function; the log has, once per launch, `! [threads] task_parallel_for called outside the main thread (or from a task_parallel_for piece), ignored (reported once)` (one line for both functions: the name of the one called first is written) |
| `GWP_ERROR_INVALID_STATE` | there is no task scheduler (game exit) |

A piece crash is handled like any plugin crash: the stack of the thread on which the piece crashed is written to the log,
and the plugin is stopped entirely. If several pieces crash in one call, the full `! [crash]` block goes to the
first crash, and the others get short lines with an address; the Lua stack in the block is the stack of the game logic thread, not of the
crashed one (see "[Plugin crash and restart](../../loading/#plugin-crash-and-restart)").
Pieces that have not started yet are skipped; those already running finish. The plugin is stopped after all
pieces return, on the main thread.

## Example: the nearest enemy for a hundred NPCs

```cpp
#include <gwp/gwp.hpp>

#include <vector>

// A snapshot of one NPC: only what the computation needs. Read on the main thread before task_parallel_for
struct NpcSample
{
    GwpObjectId id;
    float pos[3];
};

// The data of one run: input (the snapshot) and output (one cell per NPC). Each piece writes only to its own cells
// [begin, end), so no locks are needed
struct NearestJob
{
    std::vector<NpcSample> npcs;
    std::vector<uint32_t> nearest; // the index of the nearest neighbor in npcs
};

// The piece function: runs on a worker thread, does not touch the game - only the job arrays
static void GWP_CALL FindNearest(void* user, uint32_t begin, uint32_t end)
{
    NearestJob& job = *static_cast<NearestJob*>(user);
    for (uint32_t i = begin; i < end; ++i)
    {
        float best = 1e30f;
        uint32_t best_index = i;
        for (uint32_t j = 0; j < job.npcs.size(); ++j)
        {
            if (j == i)
                continue;
            const float dx = job.npcs[i].pos[0] - job.npcs[j].pos[0];
            const float dz = job.npcs[i].pos[2] - job.npcs[j].pos[2];
            const float d2 = dx * dx + dz * dz;
            if (d2 < best)
            {
                best = d2;
                best_index = j;
            }
        }
        job.nearest[i] = best_index;
    }
}

void Recalculate(const GwpEngineApi* api, const GwpPlugin* self, const std::vector<GwpObjectId>& ids)
{
    NearestJob job;
    // 1. Snapshot: positions are read on the main thread, object functions work only here
    for (GwpObjectId id : ids)
    {
        NpcSample sample{ id, {} };
        if (api->object_position(id, sample.pos))
            job.npcs.push_back(sample);
    }
    job.nearest.resize(job.npcs.size());

    // 2. Computation: O(n^2) over our own arrays on all cores; pieces of 16 NPCs
    if (api->task_parallel_for(self, static_cast<uint32_t>(job.npcs.size()), 16, &FindNearest, &job) != GWP_OK)
        return; // GWP_ERROR_CRASHED: the plugin is already stopped, the results are incomplete - do not apply

    // 3. Apply: the main thread again, you can write into the game. Here the result goes into the plugin's storage:
    // job.nearest[i] is the neighbor for job.npcs[i].id (writing through storage_set, data_set, etc. - only here)
    api->log(self, GWP_LOG_DEBUG, "nearest neighbours computed");
}
```

## Background task: task_async

```c
typedef void(GWP_CALL* GwpAsyncFn)(void* user);

#define GWP_ASYNC_THREADS        2u   // task_async background threads for all plugins together
#define GWP_ASYNC_MAX_PER_PLUGIN 256u // tasks of one plugin in the queue and in progress at the same time

GwpResult task_async(const GwpPlugin* self, GwpAsyncFn work, GwpAsyncFn done, void* user);
```

`task_parallel_for` waits until all pieces are done: it is for computation within a frame. `task_async` does not wait: `work(user)`
runs on one of the engine's `GWP_ASYNC_THREADS` background threads, and the game goes on. When `work` returns,
`done(user)` is called on the **main thread at the start of a frame**: there you can apply the result to the game.

- The background threads are `task_async`'s own (not the scheduler's worker threads that a frame waits for), shared by all
  plugins; tasks are taken in the order they were queued. The threads are created at the first task.
- A blocking call in `work` (reading a big file, the network, compression) is allowed: the frame does not wait for it. But while it runs, it
  occupies one of the two threads of all plugins.
- In `work` you can call only your own code and functions marked `@thread any` (`log`, `user_data_*`, `profile_add`…).
  `@thread main` functions refuse with `GWP_ERROR_NOT_MAIN_THREAD`: you must not touch the game from `work`.
- `done` can be `NULL`: then the result goes nowhere, and the task just runs.
- The `user` pointer belongs to the plugin until `done` returns (or until `work` returns, if `done == NULL`): the data it
  points to must live all that time. A local variable of the calling function does not work:
  allocate the data on the heap and free it in `done`.
- **Plugin unload** (or its crash): tasks of the plugin that have not started yet are thrown away (neither `work` nor
  `done`), the engine waits for the `work` that is running now, and **no `done` arrives after `on_unload`**. Make a long `work`
  interruptible: a flag that the plugin sets in `on_unload` and `work` checks.
- The order on unload: first `on_unload`, then the engine throws away the queue and waits for the running `work` (the log has `* [plugin:<addon id>] waits for its task_async work to end before the unload`), and only then unloads the library. So a `work` that started before or during `on_unload` is still running **after** it. The `gwp::Plugin` object
  has been deleted by then (`GWP_DEFINE_PLUGIN` deletes it right after `on_unload`): `work` must
  not touch the plugin's `this`. Keep the stop flag and the task data outside the plugin object: static
  variables of the library live until it is unloaded, that is, longer than any `work`. Do not free task data in `on_unload`:
  a task still in the queue may start while `on_unload` is running.
- A crash in `work` stops the plugin, like a crash in an event handler.

Codes:

- `GWP_OK`: the task is queued.
- `GWP_ERROR_INVALID_ARGUMENT`: `self` or `work` is `NULL`.
- `GWP_ERROR_INVALID_STATE`: the plugin already has `GWP_ASYNC_MAX_PER_PLUGIN` tasks in the queue, in progress, or waiting for
  `done` (the refusal is written to the log only with `-addon_debug`).
- `GWP_ERROR_NOT_MAIN_THREAD`: the call is not from the main thread (including from `work` or from a `task_parallel_for` piece).

```cpp
#include <gwp/gwp.hpp>

#include <atomic>
#include <list>
#include <string>

// The plugin reads a big file from its own profile folder in the background: on the main thread this would be a freeze.
//
// Everything that work touches lives OUTSIDE the plugin object - in static variables of the library. The reason: on
// unload the engine first calls on_unload (GWP_DEFINE_PLUGIN deletes the plugin object right there), and only then waits for the
// running work and unloads the library. Static variables live until the library is unloaded - longer than any work
namespace
{
// The data of one task: input and result. work writes here on a background thread, done reads on the main thread
struct LoadJob
{
    const GwpEngineApi* api = nullptr; // copies of the pointers: the engine table and the descriptor outlive the plugin,
    const GwpPlugin* self = nullptr;   // but work must not touch the plugin object (this)
    std::string text;
    bool ok = false;
};

// The stop flag: on_unload sets it, work checks it. atomic - it is read from another thread
std::atomic<bool> g_stopping{ false };
// The owner of the task data. Touched only from the main thread (queuing and done); tasks for which done never
// arrived (unload) are freed by the list destructor when the library is unloaded - after the engine has waited for work
std::list<LoadJob> g_jobs;
} // namespace

class AsyncLoadPlugin : public gwp::Plugin
{
    // The background thread: only your own code and @thread any functions. No objects, no events, no Lua, no this
    static void GWP_CALL Work(void* user)
    {
        LoadJob& job = *static_cast<LoadJob*>(user);
        if (g_stopping.load())
            return; // the plugin is unloading: the engine waits for this work - do not delay the unload
        // user_data_read is marked @thread any: reading your own profile file here is allowed.
        // The first call with cap 0 learns the size, the second copies
        uint32_t size = 0;
        if (job.api->user_data_read(job.self, "cache.bin", nullptr, 0, &size) != GWP_ERROR_INVALID_ARGUMENT ||
            size == 0)
            return; // NOT_FOUND - no file; with cap 0 an existing file answers INVALID_ARGUMENT and the size
        job.text.resize(size);
        job.ok = job.api->user_data_read(job.self, "cache.bin", job.text.data(), size, &size) == GWP_OK;
    }

    // The main thread, start of a frame: here you can touch the game. We will not come here after on_unload,
    // so this is still alive here
    static void GWP_CALL Done(void* user)
    {
        LoadJob* job = static_cast<LoadJob*>(user);
        if (job->ok)
            job->api->log(job->self, GWP_LOG_INFO, "cache loaded");
        // the engine no longer needs user: after done it does not touch it - remove the task from the list
        g_jobs.remove_if([job](const LoadJob& j) { return &j == job; });
    }

    GwpResult on_init() override
    {
        if (!GWP_API_HAS(api(), task_async))
            return GWP_OK; // an old engine without task_async: we would read synchronously

        g_stopping = false; // in case the same copy of the library is initialized again
        LoadJob& job = g_jobs.emplace_back();
        job.api = api();
        job.self = self();
        // std::list does not move elements: the address of job is stable until done removes it
        if (api()->task_async(self(), &Work, &Done, &job) != GWP_OK)
            g_jobs.pop_back(); // the task was not queued - neither work nor done will happen
        return GWP_OK;
    }

    void on_unload() override
    {
        // A running work will see the flag and finish earlier; tasks not started the engine will throw away itself.
        // We do NOT free task data here: a task from the queue may start while on_unload is running
        g_stopping = true;
    }
};

GWP_DEFINE_PLUGIN(AsyncLoadPlugin)
```

## Rules

- From a piece function you must not touch the game: objects, NPCs, Lua, the console, events. All functions marked `@thread main`
  refuse inside a piece (`GWP_ERROR_NOT_MAIN_THREAD`, `is_main_thread()` gives `0`) on any thread, including the
  game logic thread that runs pieces while it waits. You can call functions marked `@thread any`
  (`task_worker_count`, `log`, `profile_add`, `profile_ticks`, Tracy zones; see
  "[Interface rules and threads](../conventions/)").
- Pieces of one call must not write into the same data without synchronization. The simplest way is for each piece
  to write only to its own indices `[begin, end)`.
- A nested `task_parallel_for` from a piece function is impossible: it is marked `@thread main` and refuses.
- `user` and the data it points to must live until `task_parallel_for` returns; this is true for local
  variables of the calling function.
- There is a gain only with noticeable work: on dozens of elements with a cheap operation, handing out pieces costs more than the
  computation itself.
- `task_async` is for work that a frame must not wait for (a file, the network, a long computation); apply the result in
  `done`. For a computation needed in the same frame, use `task_parallel_for`.
- `work` from `task_async` follows the same rules as a piece: only your own code and `@thread any` functions; do not touch the
  plugin object after `on_unload` (see "[Background task: task_async](#background-task-task_async)").

## Differences from Lua

Lua has no worker threads: the mod's scripts run only on the game logic thread.
