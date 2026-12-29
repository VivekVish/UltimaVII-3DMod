const heights=new Map([720,900,1080,1440,2160].map(h=>[h+'p',h]));
const scales=new Map([.5,.75,1,1.25,1.5].map(scale=>[String(scale),scale]));

// CSS dimensions are rounded at fractional zoom. Use the player's exact
// client area for the camera, the drawing buffer and the display readout.
export function displayViewport(host=window){
  const ratio=host.devicePixelRatio||1;
  const output=host.nativeFrame??host.ultimaOutputSize??{
    width:Math.round(host.innerWidth*ratio),height:Math.round(host.innerHeight*ratio)
  };
  return {output,width:output.width/ratio,height:output.height/ratio,ratio,displayRatio:host.ultimaDisplayRatio};
}

// The world fills the window at its current aspect ratio. A height preset
// fixes the vertical pixel count even when the window or UI changes size.
export function renderSize(value,{width,height,ratio=1,displayRatio=ratio,directX=false,compact=false,quality=1}){
  const target=heights.get(value),scale=scales.get(String(value));
  const automatic=!target&&!scale;
  if(!(width>0&&height>0))return {width:1,height:1,automatic};
  // WebGL's automatic density limit follows the monitor DPI. Interface
  // zoom still needs to cancel out when converting back to physical pixels.
  const density=target?target/height:scale?ratio*scale:
    ratio*quality*(directX?1:Math.min(1,1.5/displayRatio));
  const factor=Math.min(density,(compact?800:3840)/width,3840/height);
  return {width:Math.max(1,Math.round(width*factor)),height:Math.max(1,Math.round(height*factor)),automatic};
}
