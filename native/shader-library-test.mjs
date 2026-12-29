import assert from 'node:assert/strict';
import {test} from 'node:test';
import {mkdtempSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {GL} from '@luma.gl/constants';
import {ShaderLibrary,libraryFile,readLibrary,packState,unpackState} from './shader-library.mjs';
import {ProgramState} from './program-state.mjs';

test('the shipped shader library is current, unique and contains compiled DXBC',()=>{
  const {programs,stages}=readLibrary(libraryFile);
  assert.ok(programs.length>0);
  assert.equal(new Set(programs.map(p=>p.key)).size,programs.length);
  assert.equal(new Set(stages).size,stages.length);
  for(const stage of stages)if(stage)assert.equal(Buffer.from(stage,'base64').toString('ascii',0,4),'DXBC');
  for(const {key,code,states} of programs){
    assert.match(key,/^[a-f0-9]{64}$/);
    assert.equal(code.length,3);
    assert.ok(stages[code[0]]&&stages[code[1]]&&typeof stages[code[2]]==='string');
    assert.equal(new Set(states.map(s=>s.join())).size,states.length);
    for(const state of states)unpackState(state,1,4);
  }
});

test('pipeline recordings strip resource IDs, offsets and counts and cap samples per device',()=>{
  const packet=new Uint32Array(43).fill(8888);
  packet[12]=4;
  packet.fill(0,18,31);
  packet.set([1,1,5,8888,GL.FLOAT,3,0,8888,8888,1],31);
  const state=packState(packet,{type:GL.UNSIGNED_BYTE,samples:4},{});
  assert.ok(!state.includes(8888));
  const p=unpackState(state,17,2);
  assert.deepEqual([...p.slice(0,5)],[7,17,GL.UNSIGNED_BYTE,1,2]);
  assert.deepEqual([...p.slice(31)],[1,0,5,0,GL.FLOAT,3,0,0,0,1]);
  assert.deepEqual(packState(p,null,{samples:1}).slice(0,3),[0xffffffff,1,1]);
  assert.throws(()=>unpackState([1,2],1,4),/Invalid vertex layout/);
});

test('new scenery compiles off-thread once and the next startup preloads its program and pipeline',async t=>{
  const cacheDir=mkdtempSync(join(tmpdir(),'dx12-library-'));
  t.after(()=>rmSync(cacheDir,{recursive:true,force:true}));
  const library=new ShaderLibrary();
  t.after(()=>library.close());
  let id=0;
  const alloc=()=>++id;
  const player={samples:()=>4,program(){},warm(){}};
  await library.prepare({cacheDir,alloc,player},()=>{});
  const gl=new ProgramState({cacheDir,alloc,player,library});
  function shader(){
    const p=gl.createProgram();
    for(const [stage,source] of [
      [GL.VERTEX_SHADER,'in vec3 position; void main(){gl_Position=vec4(position,1.);}'],
      [GL.FRAGMENT_SHADER,'out vec4 color; void main(){color=vec4(0.875,0.,0.,1.);}']
    ]){
      const s=gl.createShader(stage);
      gl.shaderSource(s,'#version 300 es\nprecision highp float;\n'+source);
      gl.compileShader(s);
      gl.attachShader(p,s);
    }
    gl.preparing=true;
    gl.linkProgram(p);
    gl.preparing=false;
    return p;
  }
  const a=shader(),b=shader();
  assert.equal(gl.getProgramParameter(a,GL.COMPLETION_STATUS_KHR),false);
  await Promise.all([a.pending,b.pending]);
  assert.ok(gl.getProgramParameter(a,GL.COMPLETION_STATUS_KHR)&&b.linked);
  assert.equal(a.id,b.id);
  assert.equal(library.compiled,1);
  assert.equal(library.pending.size,0);
  const packet=new Uint32Array(33);
  packet[12]=4;
  library.learn(a.key,packet,{type:GL.UNSIGNED_BYTE,samples:1},null);
  await library.close();
  const next=new ShaderLibrary(),warmed=new Set();
  await next.prepare({cacheDir,alloc,player:{...player,warm:p=>warmed.add(p[1])}},()=>{});
  assert.equal(next.prepared,library.prepared+1);
  assert.ok(warmed.has(id));
  assert.equal(next.compiled,0);
  writeFileSync(next.index,'{');
  const recovered=new ShaderLibrary();
  await recovered.prepare({cacheDir,alloc,player},()=>{});
  assert.equal(recovered.prepared,library.prepared);
});
