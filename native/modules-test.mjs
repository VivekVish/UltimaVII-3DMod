import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {resolve} from 'node:path';
import {registerModules} from './modules.mjs';

const dist=resolve(import.meta.dirname,'../dist');
registerModules(dist);

test('only game imports select the DirectX renderer, movies and save previews',()=>{
  const game=createRequire(resolve(dist,'first-person/game.js'));
  const player=createRequire(import.meta.url);
  assert.equal(game.resolve('three'),player.resolve('./three.mjs'));
  assert.equal(game.resolve('./lib/three.module.min.js'),player.resolve('./three.mjs'));
  assert.equal(game.resolve('./intro-player.js'),player.resolve('./movie-player.mjs'));
  assert.equal(game.resolve('./save-preview.js'),player.resolve('./ui-art.mjs'));
  assert.equal(player.resolve('../dist/first-person/intro-player.js'),resolve(dist,'first-person/intro-player.js'));
});

test('the DirectX adapter and Three add-ons share the shipped Three classes',async()=>{
  const three=await import('three');
  const adapter=await import('./three.mjs');
  const {HDRLoader}=await import('three/addons/loaders/HDRLoader.js');
  assert.equal(three,await import('../dist/first-person/lib/three.module.min.js'));
  assert.equal(adapter.Object3D,three.Object3D);
  assert.notEqual(adapter.WebGLRenderer,three.WebGLRenderer);
  assert.ok(new HDRLoader() instanceof three.Loader);
});
