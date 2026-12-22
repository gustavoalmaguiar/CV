import json,urllib.request,concurrent.futures as cf,sys,os
D=sys.argv[1]+'/ph';H={'User-Agent':'island-scene-builder/1.0'}
def get(u):return urllib.request.urlopen(urllib.request.Request(u,headers=H),timeout=90).read()
tex='grass_path_2 leafy_grass aerial_grass_rock asphalt_02 asphalt_04 dark_rock lichen_rock mossy_rock old_stone_wall mossy_stone_wall clay_roof_tiles_02 clay_roof_tiles_03 painted_plaster_wall cobblestone_floor_08 cobblestone_01 patterned_cobblestone coast_sand_01 brown_mud_leaves_01 forrest_ground_01 aerial_rocks_02'.split()
mod='fir_tree_01 fir_sapling_medium island_tree_02 tree_small_02 pine_tree_01 shrub_02 shrub_04 fern_02 grass_medium_01 weed_plant_02 cannon_01 vintage_oil_lamp wine_barrel_01 coast_rocks_01 coast_land_rocks_03 namaqualand_boulder_03 street_lamp_01 rock_moss_set_01 nettle_plant dandelion_01'.split()
def t(n):
    try:
        f=json.loads(get('https://api.polyhaven.com/files/'+n));r=[]
        for k,o in (('Diffuse','d'),('nor_gl','n'),('arm','a')):
            if k in f:open(f'{D}/{n}_{o}.jpg','wb').write(get(f[k]['1k']['jpg']['url']));r.append(o)
        return n,''.join(r)
    except Exception as e:return n,str(e)
def m(n):
    try:
        g=json.loads(get('https://api.polyhaven.com/files/'+n))['gltf']['1k']['gltf'];o=f'{D}/m_{n}';os.makedirs(o,exist_ok=True);open(f'{o}/m.gltf','wb').write(get(g['url']));s=0
        for p,i in g['include'].items():
            q=os.path.normpath(o+'/'+p);assert q.startswith(o);os.makedirs(os.path.dirname(q),exist_ok=True);b=get(i['url']);s+=len(b);open(q,'wb').write(b)
        j=json.load(open(o+'/m.gltf'));tri=sum(j['accessors'][p['indices']]['count']//3 for me in j['meshes'] for p in me['primitives']);return n,s//1024,'KB',tri,'tris',[x.get('name') for x in j['nodes']][:8]
    except Exception as e:return n,str(e)
with cf.ThreadPoolExecutor(10) as e:
    a=e.map(t,tex);b=e.map(m,mod);print('tex',list(a));[print(*x) for x in b]
