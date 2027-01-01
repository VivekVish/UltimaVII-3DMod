// Both renderers rotate the same artwork about its tip. Draw at 3x
// only when the pace changes, keeping the point at (16, 3) CSS pixels.
function paint(canvas,pace){
  const g=canvas.getContext('2d');
  const end=pace<0?23:pace>0?49:35;
  g.setTransform(3,0,0,3,48,9);
  g.clearRect(-16,-3,32,56);
  g.lineJoin='round';
  function face(color,...points){
    g.beginPath();
    g.moveTo(points[0],points[1]);
    for(let i=2;i<points.length;i+=2)g.lineTo(points[i],points[i+1]);
    g.closePath();g.fillStyle=color;g.fill();
  }
  // Dark keyline, bright edge and a bevel down the green spearhead
  // keep the tip readable against sunlit cobbles and dark foliage.
  face('#26cd72',0,0,9,16,2.4,13,2.4,end-7,5,end-4,5,end,0,end-2.5,
    -5,end,-5,end-4,-2.4,end-7,-2.4,13,-9,16);
  g.strokeStyle='#071810';g.lineWidth=3.8;g.stroke();
  g.fill();g.strokeStyle='#fff6af';g.lineWidth=1.1;g.stroke();
  face('#c5ffac',0,1.5,0,9.6,-7.5,14.5);
  face('#00884f',0,1.5,7.5,14.5,0,9.6);
  face('#006345',0,10,1.8,12,1.8,end-6,4.4,end-1,0,end-3.2);
  face('#aaffac',-1.8,12,-.6,11,-.6,end-4,-4.3,end-1.2,-1.8,end-6);
  g.fillStyle='#ffdf79';
  g.fillRect(-2.4,end-8,4.8,1.6);
}

export function showWalkArrow(reticle,point,sprint){
  if(point?.angle==null){
    if(reticle.hasAttribute('data-pace')){
      reticle.removeAttribute('data-pace');
      reticle.style.removeProperty('--turn');
      window.invalidateOverlay?.();
    }
    return;
  }
  const pace=sprint?1:point.pace,turn=point.angle.toFixed(5)+'rad';
  if(reticle.dataset.pace!==String(pace)){
    paint(reticle.firstElementChild,pace);
    reticle.dataset.pace=String(pace);
  }else if(reticle.style.getPropertyValue('--turn')===turn)return;
  reticle.style.setProperty('--turn',turn);
  window.invalidateOverlay?.();
}
