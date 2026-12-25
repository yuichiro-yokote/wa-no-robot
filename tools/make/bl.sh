#!/bin/sh
# Blender で舞台を作る。使い方：sh tools/make/bl.sh <舞台> [preview [hype]]
PYTHONPATH="$(pwd -W)/tools/make" exec .cache/blender/blender-5.3.1-windows-x64/blender.exe -b --factory-startup --python-use-system-env -P tools/make/bake.py -- "$@" > .cache/log_$1_$2.txt 2>&1
