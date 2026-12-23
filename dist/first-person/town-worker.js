import {townMesh} from './town-mesh.js';

self.onmessage=({data:{fixtures,revision}})=>{
  const mesh=townMesh(fixtures);
  const buffers=mesh?Object.values(mesh).map(a=>a.buffer):[];
  self.postMessage({mesh,revision},buffers);
};
