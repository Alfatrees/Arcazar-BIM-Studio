"""Runs a command on GitHub's Windows machine as it would run for an ordinary person.

    python as_person.py <program> [arguments]

The person there is an administrator, and what such a person makes belongs to the administrators,
not to them. PostgreSQL gives those rights up before it works, and then may not read a folder that
Python made for its owner alone. Here what is made belongs to the person, as on any other computer.
"""

import ctypes
import subprocess
import sys

TOKEN_QUERY, TOKEN_ADJUST_DEFAULT = 0x0008, 0x0080
TOKEN_USER, TOKEN_OWNER = 1, 4

if sys.platform == "win32":
    kernel = ctypes.WinDLL("kernel32", use_last_error=True)
    rights = ctypes.WinDLL("advapi32", use_last_error=True)
    kernel.GetCurrentProcess.restype = ctypes.c_void_p
    token = ctypes.c_void_p()
    size = ctypes.c_ulong()
    me = ctypes.c_void_p(kernel.GetCurrentProcess())
    asked = TOKEN_QUERY | TOKEN_ADJUST_DEFAULT
    assert rights.OpenProcessToken(me, asked, ctypes.byref(token)), ctypes.get_last_error()
    user = ctypes.create_string_buffer(256)
    assert rights.GetTokenInformation(token, TOKEN_USER, user, 256, ctypes.byref(size))
    # The first field of both is the address of a person.
    pointer = ctypes.sizeof(ctypes.c_void_p)
    assert rights.SetTokenInformation(token, TOKEN_OWNER, user, pointer), ctypes.get_last_error()
sys.exit(subprocess.run(sys.argv[1:], check=False).returncode)
