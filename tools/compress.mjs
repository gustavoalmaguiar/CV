// node compress.mjs <in.glb> <out.glb> <texSize> [simplifyRatio] [join]
import {createRequire} from 'module';const rq=createRequire(process.cwd()+'/x.js');
const {NodeIO}=rq('@gltf-transform/core'),{ALL_EXTENSIONS,EXTMeshoptCompression}=rq('@gltf-transform/extensions'),F=rq('@gltf-transform/functions'),{MeshoptDecoder,MeshoptEncoder,MeshoptSimplifier}=await import(process.cwd()+'/node_modules/meshoptimizer/index.js').catch(()=>rq('meshoptimizer')),sharp=rq('sharp');
await MeshoptDecoder.ready;await MeshoptEncoder.ready;await MeshoptSimplifier.ready;
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.decoder':MeshoptDecoder,'meshopt.encoder':MeshoptEncoder});
const [,,i,o,sz,ratio,join]=process.argv;const d=await io.read(i);const has=d.getRoot().listSkins().length;
await d.transform(F.dedup(),F.prune());if(join)await d.transform(F.flatten(),F.join());
if(+ratio)await d.transform(F.weld(),F.simplify({simplifier:MeshoptSimplifier,ratio:+ratio,error:.002}));
await d.transform(F.textureCompress({encoder:sharp,targetFormat:'webp',resize:[+sz,+sz],quality:82}),F.prune(),F.meshopt({encoder:MeshoptEncoder,level:'medium'}));
await io.write(o,d);console.log(o.split('/').pop(),(await import('fs')).statSync(o).size>>10,'KB');
