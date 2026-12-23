"""Prepare songs for the truck radio. usage: radio.py <folder with .m4a files and tracks.json>
The songs belong to the artist: they are scrambled so the site never serves a playable file, and site/assets/radio
is ignored by git so they never reach the public repository. This stops casual saving, not someone recording the sound."""
import sys,os,json,random
S=sys.argv[1];O=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','site','assets','radio');os.makedirs(O,exist_ok=True)
def scramble(b,k):
    o=bytearray(len(b))
    for i,c in enumerate(b):
        k=(k*1664525+1013904223)&0xffffffff;o[i]=c^(k>>24)
    return bytes(o)
out=[]
for i,t in enumerate(json.load(open(S+'/tracks.json'))):
    k=random.randrange(1,2**32);n=f'{i+1:02d}.bin';open(O+'/'+n,'wb').write(scramble(open(S+'/'+t['file'],'rb').read(),k));out.append(dict(f=n,k=k,t=t['title'],s=t['seconds']));print(n,t['title'],t['seconds'],'s')
json.dump(dict(artist='Vtype',tracks=out),open(O+'/radio.json','w'),ensure_ascii=False)
