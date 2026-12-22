import json,urllib.request,concurrent.futures as cf,sys,os,io
from PIL import Image
D=sys.argv[1];H={'User-Agent':'island-scene-builder/1.0'}
p=[x['path'] for x in json.load(open(D+'/api/rocket.json'))['tree']]
who='Gardener_Male_01 Construction_Male_01 Delivery_Male_01 Male_Adult_02 Male_Adult_03 Male_Adult_05 Male_Adult_14 Female_Adult_05 Female_Adult_07 Female_Adult_09 Cow_Black_01 Bull_Brown_01 Dog_GermanShepard_01'.split()
q=[a for a in p if a.startswith('Assets/') and a.split('/')[-3:-2] and any('/'+w+'/' in a for w in who) and (a.endswith('.tga') and ('color' in a or 'normal' in a) or a.endswith('.fbx') and 'facial' not in a)]
an=[a for a in p if '/Animations/' in a and a.endswith('.fbx')]
sel=[a for a in an if 'motextr_xyz' not in a and 'motextr_xy/' in a+'' or 'static' in a]
json.dump(an,open(D+'/api/anims.json','w'))
def g(a):
    n=a.split('/');o=f'{D}/rbx/{n[3]}';os.makedirs(o,exist_ok=True)
    for k in range(3):
        try:b=urllib.request.urlopen(urllib.request.Request('https://raw.githubusercontent.com/microsoft/Microsoft-Rocketbox/master/'+a,headers=H),timeout=50).read();break
        except Exception as e:b=None
    if b is None:return a+' FAIL'
    if a.endswith('.tga'):
        i=Image.open(io.BytesIO(b));i.thumbnail((1024,1024),Image.LANCZOS);i.save(f'{o}/{n[-1][:-4]}.png')
    else:open(f'{o}/{n[-1]}','wb').write(b)
with cf.ThreadPoolExecutor(12) as e:r=[x for x in e.map(g,q) if x];print(len(q),'files',r)
print(len(an),sorted({a.split('/')[-1][:-8] for a in an if any(k in a for k in('walk_n','walk_0','walk_f','walk_s','idle_n','idle_b','wave','watch','neutral_01','sit_ch','sit_t','walk_loop','walk_d'))})[:80])
