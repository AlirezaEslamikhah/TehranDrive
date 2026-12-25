#!/bin/sh
set -e
"${ZIG:-zig}" cc -target wasm32-freestanding -O3 -ffast-math -nostdlib -Wl,--no-entry -Wl,--export=begin -Wl,--export=draw -Wl,--export=setup -Wl,--export=__heap_base tools/render.c -o assets/render.wasm
