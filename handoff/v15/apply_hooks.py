"""Puts the v15 crates, barrels and front gate into the game source.
python3 handoff/v15/apply_hooks.py source/last-light-harbor
Copies x_ar_yard.js into src/ and makes the edits in hooks.json. Each edit must fit exactly once; one that doesn't
(because the code changed since) is listed and skipped, so you can make it by hand. A game that already has v15 is left alone."""
import json, os, shutil, sys
H = os.path.dirname(os.path.abspath(__file__)); D = sys.argv[1]; txt = {}; miss = []; n = 0
if os.path.exists(os.path.join(D, "src", "x_ar_yard.js")): sys.exit("v15 is already in this copy of the game (src/x_ar_yard.js exists): nothing to do.")
for m in ("x_ar_yard.js",): shutil.copy(os.path.join(H, m), os.path.join(D, "src", m))
for h in json.load(open(os.path.join(H, "hooks.json"), encoding="utf8")):
    f = os.path.join(D, h["file"]); t = txt[f] if f in txt else open(f, encoding="utf8", newline="").read()
    if "\r\n" in t: h = {**h, "find": h["find"].replace("\n", "\r\n"), "replace": h["replace"].replace("\n", "\r\n")}      # Windows checkout
    if t.count(h["replace"]) == 1: txt[f] = t; continue
    if t.count(h["find"]) != 1: miss.append(h); txt[f] = t; continue
    txt[f] = t.replace(h["find"], h["replace"]); n += 1
for f, t in txt.items(): open(f, "w", encoding="utf8", newline="").write(t)
print(n, "edits made")
for h in miss: print("DO BY HAND:", h["file"], "-", h["what"], "\n  find:   ", h["find"], "\n  replace:", h["replace"])
