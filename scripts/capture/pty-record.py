#!/usr/bin/env python3
"""Records a scripted console session as an asciicast v2 file.

Runs inside the capture container (see scripts/capture/terminal.mjs):

    pty-record.py <out.cast> <steps.json> <cols> <rows> -- <command...>

steps.json is a list of [expect, text]: wait until `expect` has appeared in
the program's output (since the previous step), pause briefly, then type
`text` one key at a time like a person ("\n" is Enter). The terminal itself
echoes the keys, exactly as when someone uses the program.
"""
import json
import os
import pty
import select
import struct
import sys
import time
import fcntl
import termios

out_file, steps_file, cols, rows = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4])
command = sys.argv[sys.argv.index("--") + 1:]
steps = json.load(open(steps_file))

pid, fd = pty.fork()
if pid == 0:
    os.environ["TERM"] = "xterm"
    os.execvp(command[0], command)

fcntl.ioctl(fd, termios.TIOCSWINSZ, struct.pack("HHHH", rows, cols, 0, 0))
start = time.time()
events = []
seen = ""  # output since the last step


def pump(timeout):
    """Reads whatever the program prints within `timeout` seconds."""
    global seen
    end = time.time() + timeout
    while True:
        left = end - time.time()
        if left <= 0:
            return True
        ready, _, _ = select.select([fd], [], [], left)
        if not ready:
            continue
        try:
            data = os.read(fd, 4096)
        except OSError:
            return False  # the program has ended
        if not data:
            return False
        text = data.decode("utf-8", "replace")
        events.append([round(time.time() - start, 3), "o", text])
        seen += text


alive = True
for expect, text in steps:
    deadline = time.time() + 20
    while alive and expect not in seen and time.time() < deadline:
        alive = pump(0.1)
    if expect not in seen:
        sys.exit(f"pty-record: did not see {expect!r}; last output: {seen[-300:]!r}")
    alive = pump(0.7)  # a short pause, as a reader would
    seen = ""
    for ch in text:
        os.write(fd, b"\r" if ch == "\n" else ch.encode())
        alive = pump(0.075)

# Let the program finish its last output.
for _ in range(30):
    if not pump(0.1):
        break

header = {"version": 2, "width": cols, "height": rows, "timestamp": int(start)}
with open(out_file, "w") as f:
    f.write(json.dumps(header) + "\n")
    for e in events:
        f.write(json.dumps(e) + "\n")
