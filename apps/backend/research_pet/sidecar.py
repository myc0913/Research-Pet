"""PyInstaller entry point for the Research Pet FastAPI sidecar."""

from __future__ import annotations

import argparse
import ctypes
import os
import threading
import time

import uvicorn

from research_pet.core.config import get_settings
from research_pet.main import app

WATCHDOG_POLL_SECONDS = 1.0
STILL_ACTIVE = 259
PROCESS_QUERY_LIMITED_INFORMATION = 0x1000
ERROR_ACCESS_DENIED = 5


def parse_args() -> argparse.Namespace:
    """Parse sidecar-only args without interfering with direct smoke runs."""
    parser = argparse.ArgumentParser(add_help=False)
    parser.add_argument("--parent-pid", type=int, default=None)
    args, _unknown = parser.parse_known_args()
    return args


def is_process_alive(pid: int) -> bool:
    if pid <= 0:
        return False

    if os.name == "nt":
        return is_windows_process_alive(pid)

    try:
        os.kill(pid, 0)
    except ProcessLookupError:
        return False
    except PermissionError:
        return True
    return True


def is_windows_process_alive(pid: int) -> bool:
    kernel32 = ctypes.WinDLL("kernel32", use_last_error=True)
    kernel32.OpenProcess.argtypes = [ctypes.c_ulong, ctypes.c_bool, ctypes.c_ulong]
    kernel32.OpenProcess.restype = ctypes.c_void_p
    kernel32.GetExitCodeProcess.argtypes = [
        ctypes.c_void_p,
        ctypes.POINTER(ctypes.c_ulong),
    ]
    kernel32.GetExitCodeProcess.restype = ctypes.c_bool
    kernel32.CloseHandle.argtypes = [ctypes.c_void_p]
    kernel32.CloseHandle.restype = ctypes.c_bool

    handle = kernel32.OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, False, pid)
    if not handle:
        return ctypes.get_last_error() == ERROR_ACCESS_DENIED

    try:
        exit_code = ctypes.c_ulong()
        if not kernel32.GetExitCodeProcess(handle, ctypes.byref(exit_code)):
            return False
        return exit_code.value == STILL_ACTIVE
    finally:
        kernel32.CloseHandle(handle)


def start_parent_watchdog(parent_pid: int | None) -> None:
    """Exit the packaged sidecar if the Tauri parent disappears."""
    if parent_pid is None:
        return

    current_pid = os.getpid()
    if parent_pid == current_pid:
        print(
            f"research-pet sidecar watchdog ignored self parent pid {parent_pid}",
            flush=True,
        )
        return

    def watch_parent() -> None:
        print(
            f"research-pet sidecar watchdog watching parent pid {parent_pid}",
            flush=True,
        )
        while True:
            time.sleep(WATCHDOG_POLL_SECONDS)
            if not is_process_alive(parent_pid):
                print(
                    f"research-pet sidecar parent pid {parent_pid} is gone; exiting",
                    flush=True,
                )
                os._exit(0)

    threading.Thread(
        target=watch_parent,
        name="research-pet-parent-watchdog",
        daemon=True,
    ).start()


def main() -> None:
    """Run the backend without dev reload for packaged sidecar use."""
    args = parse_args()
    print(f"research-pet sidecar process started pid {os.getpid()}", flush=True)
    start_parent_watchdog(args.parent_pid)

    settings = get_settings()
    uvicorn.run(
        app,
        host=settings.backend_host,
        port=settings.backend_port,
        reload=False,
        log_level=settings.log_level.lower(),
    )


if __name__ == "__main__":
    main()
