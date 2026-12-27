#!/usr/bin/env python3
"""Prepares the art and sound the Godot project shares with ../rally (run once after checkout, and after art changes).

Photo surfaces are packed two to a pair: NAME_c.png = colour + height, NAME_n.png = normal xy, roughness, occlusion.
Files the C++ code reads itself (people, scans, engine recordings, font) are copied as they are and marked "keep", so
Godot ships them untouched.
"""
import pathlib
import shutil
from PIL import Image

HERE = pathlib.Path(__file__).resolve().parent.parent
SRC = HERE.parent / "rally" / "assets"
TEX = HERE / "assets" / "tex"
SHARED = HERE / "assets" / "shared"
SURFACES = ["grass", "soil", "rock", "snow", "sand", "gravel", "asphalt", "concrete", "brick", "bark", "plaster"]
IMPORT = """[remap]

importer="texture"
type="CompressedTexture2D"

[params]

compress/mode={mode}
compress/high_quality=false
mipmaps/generate=true
process/fix_alpha_border={border}
detect_3d/compress_to=0
"""


def pack(name):
    c = Image.open(SRC / "tex" / f"{name}.jpg").convert("RGB")
    h = Image.open(SRC / "tex" / f"{name}_h.jpg").convert("L").resize(c.size)
    n = Image.open(SRC / "tex" / f"{name}_n.jpg").convert("RGB")
    a = Image.open(SRC / "tex" / f"{name}_ao.jpg").convert("L").resize(n.size)
    c.putalpha(h)
    n.putalpha(a)
    for img, suffix in ((c, "c"), (n, "n")):
        img.save(TEX / f"{name}_{suffix}.png")
        (TEX / f"{name}_{suffix}.png.import").write_text(IMPORT.format(mode=0, border="false"))


def keep(src, dst):
    dst.parent.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(src, dst)
    pathlib.Path(str(dst) + ".import").write_text('[remap]\n\nimporter="keep"\n')


def main():
    TEX.mkdir(parents=True, exist_ok=True)
    for s in SURFACES:
        pack(s)
    for png in (HERE / "assets").glob("*.png"):
        imp = pathlib.Path(str(png) + ".import")
        if not imp.exists():
            imp.write_text(IMPORT.format(mode=0, border="false"))
    # the C++ code looks for these under res://assets/
    for sub in ("people", "models"):
        for f in (SRC / sub).iterdir():
            if f.suffix in (".hum", ".dlm"):
                keep(f, HERE / "assets" / sub / f.name)
    for f in SRC.glob("engine_*.wav"):
        keep(f, HERE / "assets" / f.name)
    keep(SRC / "display.ttf", HERE / "assets" / "display.ttf")
    keep(SRC / "font.ttf", SHARED / "font.ttf")
    for f in ("ui.ttf", "display.ttf"):
        shutil.copyfile(SRC / f, SHARED / f"hud_{f}")
    print("assets ready")


if __name__ == "__main__":
    main()
