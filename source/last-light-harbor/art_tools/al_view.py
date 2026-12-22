# contact sheet of raw hero sheets: rows = directions
import sys
from PIL import Image
D=sys.argv[1]+'/sprites/'
for n,fw in [('machete-slash',128),('walk',48),('thrust',96),('shovel-dig',128)]:
    im=Image.open(D+f'hero_{n}_sheet.png').convert('RGBA'); 
    bg=Image.new('RGBA',im.size,(90,140,70,255)); bg.alpha_composite(im); s=3 if fw==48 else 2
    bg.resize((im.width*s,im.height*s),0).convert('RGB').save(f'{sys.argv[2]}/raw_{n}.png')
