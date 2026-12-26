"""Join two thin dylibs into one universal file: fat.py OUT x86.dylib arm.dylib"""
import struct, sys
out, *src = sys.argv[1:]
data = [open(p, "rb").read() for p in src]
off, head, pos = [], struct.pack(">II", 0xCAFEBABE, len(data)), 1 << 14
for d in data:
    cpu, sub = struct.unpack("<II", d[4:12])
    head += struct.pack(">IIIII", cpu, sub, pos, len(d), 14)
    off.append(pos)
    pos = (pos + len(d) + (1 << 14) - 1) >> 14 << 14
with open(out, "wb") as f:
    f.write(head)
    for o, d in zip(off, data):
        f.seek(o)
        f.write(d)
