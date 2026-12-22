import {serve} from './lib.mjs';const s=await serve(+process.env.PORT||8000);console.log(`http://localhost:${s.port}`);
