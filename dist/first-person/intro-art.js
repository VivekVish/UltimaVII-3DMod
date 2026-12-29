import * as T from 'three'
import {flexEntry,paintFrame} from './intro-data.js'

// Keep the installed palette and the original anchors, including negative
// offsets. Only decode sheets needed for a model, texture or story caption.
const sheets={
  presents:[320,200,3,[[17,0,0]]],
  forest:[320,200,4,[[18,0,0]]],
  logo:[320,60,4,[[13,160,25]]],
  wings:[100,50,4,[[14,48,18]]],
  monitor:[160,99,1,[[29,80,49]]],
  hand:[80,180,1,[[-1,0,178]]],
  desk:[515,252,1,[[7,160,100],[9,160,100],[8,160,100],[10,160,100],[6,320,0],[11,514,199]]],
  left:[320,200,5,[[0,319,0]]],
  right:[320,200,5,[[1,0,0]]]
}

export function readIntroArt(shapes,palettes,resources){
  const images=new Map(), maps=new Map()
  function decode([width,height,index,layers],frame){
    const palette=flexEntry(palettes,index)
    const pixels=new Uint8Array(width*height*4)
    for(const [id,ox,oy] of layers){
      const shape=id===-1?flexEntry(resources,13):flexEntry(shapes,id)
      paintFrame(shape,frame,(x,y,c)=>{
        x+=ox
        y+=oy
        if(x<0||y<0||x>=width||y>=height)return
        const i=(y*width+x)*4
        for(let j=0;j<3;j++)pixels[i+j]=Math.round(palette[6*c+j*2]*255/63)
        pixels[i+3]=255
      })
    }
    return {width,height,pixels}
  }
  function raw(name,frame=0){
    const key=name+frame
    if(!images.has(key))images.set(key,decode(sheets[name],frame))
    return images.get(key)
  }
  function texture(name,frame=0){
    const key=name+frame
    if(!maps.has(key)){
      const {pixels,width,height}=raw(name,frame)
      const map=new T.DataTexture(pixels,width,height)
      map.colorSpace=T.SRGBColorSpace
      map.flipY=true
      map.magFilter=T.LinearFilter
      map.minFilter=T.LinearMipmapLinearFilter
      map.generateMipmaps=true
      map.needsUpdate=true
      maps.set(key,map)
    }
    return maps.get(key)
  }
  function lettering(){
    const atlas=new Uint8Array(320*400*4)
    for(const id of [21,22,23,24,25,26,28]){
      const {pixels}=decode([320,50,id<25?1:5,[[id,160,0]]],0)
      atlas.set(pixels,(id-21)*320*50*4)
    }
    const {width,height,pixels}=enlarge(atlas,320,400)
    const map=new T.DataTexture(pixels,width,height)
    map.magFilter=map.minFilter=T.LinearFilter
    map.needsUpdate=true
    return map
  }
  return {raw,texture,lettering,dispose(){for(const map of maps.values())map.dispose()}}
}

// Only the on-screen story lettering stays in screen space.
// Interpolate along the diagonal whose endpoints agree, particularly on
// narrow strokes. In flat areas or at a crossing the blend becomes bilinear.
// Do this once, before playback, so the contours stay stable during pans.
function enlarge(source,w,h){
  const scale=3, out=new Uint8Array(w*h*scale*scale*4)
  const row=w*scale*4
  const distance=(i,j)=>Math.abs(source[i]-source[j])+Math.abs(source[i+1]-source[j+1])+
    Math.abs(source[i+2]-source[j+2])+Math.abs(source[i+3]-source[j+3])
  for(let v=-1;v<h;v++)for(let u=-1;u<w;u++){
    const a=4*(Math.max(0,v)*w+Math.max(0,u))
    const b=u<0||u===w-1?a:a+4
    const c=v<0||v===h-1?a:a+w*4
    const d=c+b-a
    const ad=distance(a,d),bc=distance(b,c)
    const bias=(bc-ad)/(ad+bc+24)
    for(let j=0;j<scale;j++){
      const py=v*scale+1+j
      if(py<0||py>=h*scale)continue
      for(let i=0;i<scale;i++){
        const px=u*scale+1+i
        if(px<0||px>=w*scale)continue
        const X=i/scale,Y=j/scale
        const delta=bias*(bias>0?Math.min(X,Y)-X*Y:X*Y-Math.max(0,X+Y-1))
        const k=py*row+px*4
        for(let ch=0;ch<4;ch++){
          out[k+ch]=Math.round(source[a+ch]*((1-X)*(1-Y)+delta)+source[b+ch]*(X*(1-Y)-delta)+
            source[c+ch]*((1-X)*Y-delta)+source[d+ch]*(X*Y+delta))
        }
      }
    }
  }
  return {width:w*scale,height:h*scale,pixels:out}
}
