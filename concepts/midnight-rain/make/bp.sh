#!/bin/bash
# bp.sh script.py args: Blender's Python
exec uv run -q --python 3.13 --with bpy==5.1.2 --with numpy --with pillow --with scikit-image --with scipy --with OpenEXR --with fonttools --with brotli python "$@" 2> >(grep -v "^Picked" >&2)
