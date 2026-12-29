// Used only for new off-camera material variants outside the shipped library.
// The worker compiles bytecode, never opens a device or accesses game data.
import {parentPort} from 'node:worker_threads';
import {loadBinary} from './binaries.mjs';
import {buildProgram} from './program-state.mjs';

const compiler=loadBinary('player.node');
parentPort.on('message',({key,vertex,fragment,locations})=>{
  try {
    parentPort.postMessage({key,record:buildProgram(compiler,vertex,fragment,locations)});
  }catch(error){parentPort.postMessage({key,error:error.message});}
});
