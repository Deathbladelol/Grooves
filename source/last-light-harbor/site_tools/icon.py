from PIL import Image
import sys
C = {'.': None, 'N': '#1d2b4a', 'n': '#26385e', 'W': '#2f7fae', 'w': '#4cb0d6', 'f': '#eef9fb', 'S': '#f3dc9e', 's': '#e3c47f', 'G': '#b6d35b', 'g': '#8fb04a',
     'k': '#2b2a33', 'r': '#8d8a99', 'R': '#b0adbb', 'o': '#ff9a2e', 'y': '#ffd24a', 'x': '#ff6a2e', 'e': '#fff6c2', 'b': '#8f522b', 'T': '#3d8a43', 't': '#4fa04a', '*': '#fff6c2'}
rows = [
 'NNNNNNNNNNNNNNNNNNNNNNNN',
 'NNN*NNNNNNNNNNNNNNN*NNNN',
 'NNNNNNNNNNNNNNNNNNNNNNNN',
 'NNNNNNNNNNNNNNNN*NNNNNNN',
 'NNNNNNNNNNNyNNNNNNNNNNNN',
 'NN*NNNNNNNyeyNNNNNNNNNNN',
 'nnnnnnnnnyoeyynnnnnnnnnn',
 'nnnnnnnnnyoeoynnnnnnnnnn',
 'nnnnnnnnyoxeooynnnnn*nnn',
 'nnnnnnnnyoxyxoynnnnnnnnn',
 'nnnnnnnnoxxyxxonnnnnnnnn',
 'nnnnnnnnkbxxxbknnnnnnnnn',
 'nnnnnnnRrkbbbkrRnnnnnnnn',
 'WWWWWWGGRrrrrrrRGGWWWWWW',
 'WWWWGGGGGGGGGGGGGGGGWWWW',
 'WWWGGgGGGGGGGGGGGgGGGWWW',
 'WWwSGGGGGGGgGGGGGGGGSwWW',
 'WWWSSSGGGGGGGGGGGGSSSWWW',
 'WWfWSSSSSSSSSSSSSSSSWfWW',
 'WWWWWsSSSSSSSSSSSSsWWWWW',
 'WWWWWWWssssssssssWWWWWWW',
 'WwWWWWffWWWWWWWWffWWWwWW',
 'WWWWWWWWWWWwWWWWWWWWWWWW',
 'WWWWWWWWWWWWWWWWWWWWWWWW',
]
assert all(len(r) == 24 for r in rows)
im = Image.new('RGBA', (24, 24))
for y, r in enumerate(rows):
    for x, c in enumerate(r):
        col = C[c]
        im.putpixel((x, y), tuple(int(col[i:i+2], 16) for i in (1, 3, 5)) + (255,))
out = sys.argv[1]
for n in (512, 192, 180, 32):
    k = max(1, n // 24); big = im.resize((24 * k, 24 * k), Image.NEAREST)
    can = Image.new('RGBA', (n, n), (29, 43, 74, 255)); can.paste(big, ((n - big.width) // 2, (n - big.height) // 2)); can.save(f'{out}/icon-{n}.png')
# maskable: art inside the middle 80%
k = 16; big = im.resize((384, 384), Image.NEAREST); can = Image.new('RGBA', (512, 512), (29, 43, 74, 255)); can.paste(big, (64, 64)); can.save(f'{out}/icon-maskable-512.png')
