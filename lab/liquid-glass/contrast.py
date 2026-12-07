from pathlib import Path
from PIL import Image
import json,math
p=Path(__file__).parent
d=json.loads((p/'verification.json').read_text())
def luminance(rgb):
    linear=[v/255/12.92 if v/255<=.04045 else ((v/255+.055)/1.055)**2.4 for v in rgb]
    return sum(v*k for v,k in zip(linear,[.2126,.7152,.0722]))
results=[]
for run in d['runs']:
    if 'measurementFile' not in run:continue
    im=Image.open(p/'measurements'/run['measurementFile']).convert('RGB')
    minimum=100
    for measurement in run['measurements']:
        color=measurement['color']
        foreground=luminance(tuple(map(int,color.strip('rgb()').split(',')[:3])))
        box=measurement['rect']
        bounds=(max(0,math.ceil(box['x'])),max(0,math.ceil(box['y'])),min(im.width,math.floor(box['x']+box['width'])),min(im.height,math.floor(box['y']+box['height'])))
        for pixel in im.crop(bounds).getdata():
            bg=luminance(pixel)
            minimum=min(minimum,(max(foreground,bg)+.05)/(min(foreground,bg)+.05))
    result={k:run[k] for k in ['engine','width','level','background']}
    if 'tone' in run:result['tone']=run['tone']
    result['minimum']=round(minimum,3)
    results.append(result)
(p/'contrast.json').write_text(json.dumps(results,indent=2)+'\n',encoding='utf-8')
print('Minimum ratio:',min(r['minimum'] for r in results))
print('Below 4.5:',[r for r in results if r['minimum']<4.5])
