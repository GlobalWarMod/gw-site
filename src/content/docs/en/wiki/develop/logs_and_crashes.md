---
title: "Logs and crash analysis"
description: "The player sends one file: openxray_<user>.log. If there was a crash, a fresh zip from crashreports is also useful."
sidebar:
  order: 26
importedUpdated: 2026-11-09
---

## Where the logs are

| File | What is inside |
|---|---|
| `appdata\logs\openxray_<user>.log` | The main engine and Lua log. Keeps several recent runs one after another. |
| `appdata\logs\_g_script.log` | A separate log from the mod's Lua logger (`_g.script`). |
| `appdata\crashreports\crash_<date>.zip` | A local crash report: minidump, log, memory statistics. |

The player sends one file: `openxray_<user>.log`. If there was a crash, you also need the fresh zip from `crashreports`.

## Run history in one file

One file keeps the 5 latest runs. Each one starts with a header:

```
========== Game started: 2026-09-17 14:05:33 ==========
```

A normal exit from the game appends this to the end of the session:

```
========== Game finished: 2026-09-17 15:42:10 ==========
```

**No `Game finished` line means the run ended abnormally.** If a player complains about a crash, look for a session without the closing line.

## Command-line keys that affect the log

| Key | Effect |
|---|---|
| `-log_history N` | How many runs to keep. The default is 5, the maximum is 50. `-log_history 1` restores the old behavior: only the current run. |
| `-unique_logs` | A separate file for each run, with the date and time in its name. No history is kept. Old files are not deleted. |
| `-nolog` | Don't write the log to a file at all. |
| `-force_flushlog` | Flush every line to disk right away. Noticeably slower. Use it when the game hangs dead and the end of the log is lost. |
| `-no_call_stack_assert` | Don't write the call stack on asserts. By default the call stack is written. |

## The crash block in the log

On a native crash (an access violation and the like), the log gets a block with the `! [crash]` prefix:

```
! [crash] ===================== UNHANDLED EXCEPTION =====================
! [crash] code: 0xC0000005 EXCEPTION_ACCESS_VIOLATION (write to address 0x0000000000000000)
! [crash] address: 0x00007FF6A1BDDE20 (xrCore.dll+0x000DDE20)
! [crash] thread: 0x1A2C "X-Ray Primary thread"
! [crash] build: 10083, commit 1cf4d985..., branch globalwar
! [crash] modules:
! [crash]   xrCore.dll           base=0x00007FF6A1B00000 size=0x0033B000
! [crash] stack trace:
! [crash]   #00 xrCore.dll+0x000DDE20
! [crash]   #01 xrGame.dll+0x0009A1B0
! [crash] lua stack:
! [crash]    1 : [Lua] gamedata\scripts\xr_logic.script(412) : pick_section
! [crash] ===============================================================
```

Frames are written as `module+offset`, because debug symbols (PDB) are not shipped to players. Function names appear automatically if the PDB files sit next to the DLLs in the `bin` folder.

The block is written once per run. It covers ordinary crashes, heap corruption, and stack overflow.

## How to decode the call stack

You need the PDB files from the same build as the player's. CI builds them: the artifact `Symbols.Release x64 (github-NNNN).7z`. `NNNN` is the build number from the `OpenXRay Release build NNNN` line at the start of the player's log (it is also `build:` in the crash block).

1. Download and unpack the artifact. It is best to name the folder after the commit, for example `symbols\1cf4d98`, so the script warns you about a build mismatch.
2. Run:

```
python GlobalWar/utils/symbolize_crash.py appdata\logs\openxray_user.log --symbols C:\symbols\1cf4d98
```

The script finds the last crash block and fills in function names and source lines:

```
! [crash]   #01 xrGame.dll+0x0009A1B0
    -> CRenderDevice::Create()+0x2C0  [C:\...\src\xrEngine\Device.cpp:412]
```

Useful options:
- `--fetch <run id>` downloads the symbols artifact through the GitHub CLI.
- `-` instead of the log path reads the block from stdin, which is handy for a piece sent in chat.
- `--llvm-symbolizer` uses LLVM instead of the system dbghelp.

If there is no `! [crash]` block but there is a `FATAL ERROR` with a call stack (an `R_ASSERT` assert), the script decodes that too.

## Sentry

Crash reports also go to Sentry (sentry-native + Crashpad). It works, but the free plan quickly runs out of quota and stops accepting dumps. So the main analysis channel is the `! [crash]` block in the log plus the local zip in `appdata\crashreports`.

You can test the whole path with the `-sentry_test_av_crash` key: the game crashes on a null pointer access right after Sentry initializes.
