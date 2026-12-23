const width=640,height=360;

// Call immediately after the final WebGL pass, before a resize or the
// browser's next composite can discard this frame. Resize directly into
// the thumbnail so a large viewport never becomes a full-size JPEG.
export function capturePreview(canvas,redraw) {
  if(!canvas?.width||!canvas.height)return null;
  try {
    if(canvas.getContext('webgl2')?.isContextLost())return null;
    // The redraw belongs to the thumbnail too. A graphics failure must
    // leave the archive and camera pose available to the save manager.
    redraw?.();
    const preview=canvas.ownerDocument.createElement('canvas');
    preview.width=width;
    preview.height=height;
    const ctx=preview.getContext('2d',{alpha:false});
    if(!ctx)return null;
    const scale=Math.min(canvas.width/width,canvas.height/height);
    const w=width*scale,h=height*scale;
    ctx.imageSmoothingQuality='high';
    ctx.drawImage(canvas,(canvas.width-w)/2,(canvas.height-h)/2,w,h,0,0,width,height);
    const url=preview.toDataURL('image/jpeg',.8);
    return url.startsWith('data:image/jpeg;base64,')?url:null;
  } catch {
    // A blocked canvas readback must never prevent saving the game.
    return null;
  }
}
