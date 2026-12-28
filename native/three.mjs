// Use the game's exact Three.js release, including the custom material
// compiler. All device work goes through the player's Direct3D 12 backend.
export * from 'three';
export class WebGLRenderer {
  constructor(options={}) {
    return globalThis[Symbol.for('u7.dx12')](options.canvas??document.createElement('canvas'),options);
  }
}
