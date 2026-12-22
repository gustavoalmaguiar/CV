import osmium,json,sys,collections
B=(-27.42,38.60,-27.00,38.84)
class H(osmium.SimpleHandler):
    def __init__(s): super().__init__(); s.w=[];s.n=[];s.c=collections.Counter()
    def node(s,n):
        if n.tags and B[0]<n.location.lon<B[2] and B[1]<n.location.lat<B[3]:
            s.n.append(dict(p=[n.location.lon,n.location.lat],t=dict(n.tags)))
    def way(s,w):
        try: g=[(round(n.lon,7),round(n.lat,7)) for n in w.nodes]
        except Exception: return
        if not g or not(B[0]<g[0][0]<B[2] and B[1]<g[0][1]<B[3]): return
        t=dict(w.tags); s.w.append(dict(id=w.id,g=g,t=t))
        for k in('building','highway','barrier','natural','landuse','aeroway','man_made','historic','amenity'):
            if k in t: s.c[k+'='+t[k]]+=1
h=H();h.apply_file(sys.argv[1],locations=True)
json.dump(dict(w=h.w,n=h.n),open(sys.argv[2],'w'));print(len(h.w),'ways',len(h.n),'nodes');print(h.c.most_common(75))
import re
for q in ['Algar','Misericórdia','Sé|Catedral','Memória','Cruzinhas','Serra do Cume','Miradouro','Farol','Porto Oceânico|Porto da Praia','Império','São João Baptista','Alfândega']:
    r=[(o['t'].get('name'),(o['g'][0] if 'g' in o else o['p']),{k:v for k,v in o['t'].items() if k in('building','historic','amenity','tourism','natural','man_made','height')}) for o in h.w+h.n if re.search(q,o['t'].get('name',''))]
    print('##',q,len(r),r[:7])
