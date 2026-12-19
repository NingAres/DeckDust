"""Write text to the local Windows clipboard for browser-restricted previews."""
from __future__ import annotations

import sys
import time


def write_clipboard_text(text: str) -> None:
    if not isinstance(text, str) or not 1 <= len(text) <= 20000:
        raise ValueError('复制内容无效。')
    if sys.platform != 'win32':
        raise OSError('当前系统不支持本机剪贴板写入。')

    import ctypes
    from ctypes import wintypes

    user32 = ctypes.WinDLL('user32', use_last_error=True)
    kernel32 = ctypes.WinDLL('kernel32', use_last_error=True)
    user32.OpenClipboard.argtypes = [wintypes.HWND]
    user32.OpenClipboard.restype = wintypes.BOOL
    user32.EmptyClipboard.restype = wintypes.BOOL
    user32.SetClipboardData.argtypes = [wintypes.UINT, wintypes.HANDLE]
    user32.SetClipboardData.restype = wintypes.HANDLE
    user32.CloseClipboard.restype = wintypes.BOOL
    kernel32.GlobalAlloc.argtypes = [wintypes.UINT, ctypes.c_size_t]
    kernel32.GlobalAlloc.restype = wintypes.HANDLE
    kernel32.GlobalLock.argtypes = [wintypes.HANDLE]
    kernel32.GlobalLock.restype = wintypes.LPVOID
    kernel32.GlobalUnlock.argtypes = [wintypes.HANDLE]
    kernel32.GlobalUnlock.restype = wintypes.BOOL
    kernel32.GlobalFree.argtypes = [wintypes.HANDLE]
    kernel32.GlobalFree.restype = wintypes.HANDLE

    for _ in range(10):
        if user32.OpenClipboard(None):
            break
        time.sleep(0.01)
    else:
        raise OSError('系统剪贴板正忙，请重试。')
    try:
        if not user32.EmptyClipboard():
            raise OSError('无法清空系统剪贴板。')
        payload = (text + '\0').encode('utf-16-le')
        handle = kernel32.GlobalAlloc(0x0002, len(payload))
        if not handle:
            raise OSError('无法分配剪贴板内存。')
        pointer = kernel32.GlobalLock(handle)
        if not pointer:
            kernel32.GlobalFree(handle)
            raise OSError('无法写入剪贴板内存。')
        try:
            ctypes.memmove(pointer, payload, len(payload))
        finally:
            kernel32.GlobalUnlock(handle)
        if not user32.SetClipboardData(13, handle):
            kernel32.GlobalFree(handle)
            raise OSError('无法写入系统剪贴板。')
    finally:
        user32.CloseClipboard()
