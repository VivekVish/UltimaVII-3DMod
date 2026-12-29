import {flexEntry,paintFrame} from './intro-data.js'

// Positions in source pixels. Keep the original anchors, including negative
// offsets on the hand and the two silhouettes framing the clearing.
const width=1024, height=720, scale=3
const boxes={
  presents:[0,0,320,200], forest:[320,0,320,200], clearing:[640,0,320,200],
  desk:[0,200,515,252], monitor:[516,200,160,99], logo:[680,200,320,60],
  hand:[516,300,80,180], wings:[840,264,100,50],
  words:[0,480,320,50], branches:[640,520,320,200]
}

export const atlasLayout=Object.entries(boxes)
  .map(([key,rect])=>'const vec4 '+key+'Box=vec4('+rect.join(',')+');').join('\n')+
  '\nconst vec2 atlasSize=vec2('+width+','+height+');'

// Interpolate along the diagonal whose endpoints agree, particularly on
// narrow strokes. In flat areas or at a crossing the blend becomes bilinear.
// Do this once, before playback, so the contours stay stable during pans.
function enlarge(source,x,y,w,h,out){
  const row=width*scale*4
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
        const k=(y*scale+py)*row+(x*scale+px)*4
        for(let ch=0;ch<4;ch++){
          out[k+ch]=Math.round(source[a+ch]*((1-X)*(1-Y)+delta)+source[b+ch]*(X*(1-Y)-delta)+
            source[c+ch]*((1-X)*Y-delta)+source[d+ch]*(X*Y+delta))
        }
      }
    }
  }
}

export function readIntroArt(shapes,palettes,resources){
  const pixels=new Uint8Array(width*height*scale*scale*4)
  const hand=flexEntry(resources,13)
  function plate(box,index,layers,dx=0,dy=0){
    const [x,y,w,h]=box
    const palette=flexEntry(palettes,index)
    const rgba=new Uint8Array(w*h*4)
    for(const [id,ox,oy,frame=0] of layers){
      paintFrame(id===-1?hand:flexEntry(shapes,id),frame,(u,v,color)=>{
        u+=ox
        v+=oy
        if(u<0||v<0||u>=w||v>=h)return
        const k=(v*w+u)*4
        if(id===0||id===1){
          rgba[k+id]=255
          return
        }
        if(id===13){
          // Keep the title's ink, rim and enamel separate. The numbered
          // gradient can be filtered without softening the outlines.
          rgba[k]=color<112?0:Math.round((color-112)*255/12)
          rgba[k+1]=color>=112?255:Math.round(palette[6*color]*255/63)
          rgba[k+2]=color>=112?255:0
          rgba[k+3]=255
          return
        }
        // Store the gate's palette phase as a unit vector. This avoids
        // seams across the end of the cycle during the final push in.
        if(box===boxes.clearing&&color>=240&&color<255){
          const phase=2*Math.PI*(color-255)/15
          rgba[k]=Math.round(127.5+127.5*Math.cos(phase))
          rgba[k+1]=Math.round(127.5+127.5*Math.sin(phase))
          rgba[k+3]=255
        }else{
          for(let j=0;j<3;j++)rgba[k+j]=Math.round(palette[6*color+j*2]*255/63)
          // Opaque backgrounds use alpha for material masks.
          if(box===boxes.desk)rgba[k+3]=id===11&&color>=250?255:0
          else if(box===boxes.forest)rgba[k+3]=color>=16&&color<=29?255:0
          else rgba[k+3]=box===boxes.clearing?0:255
        }
      })
    }
    enlarge(rgba,x+dx,y+dy,w,h,pixels)
  }

  plate(boxes.presents,3,[[17,0,0]])
  plate(boxes.forest,4,[[18,0,0]])
  plate(boxes.logo,4,[[13,160,25]])
  for(let i=0;i<5;i++)plate(boxes.wings,4,[[14,48,18,i]],0,i*50)
  plate(boxes.desk,1,[[7,160,100],[9,160,100],[8,160,100],[10,160,100],[6,320,0],[11,514,199]])
  plate(boxes.monitor,1,[[29,80,49]])
  for(let i=0;i<4;i++)plate(boxes.hand,1,[[-1,0,178,i]],i*80)
  plate(boxes.clearing,5,[2,3,4,5].map(i=>[i,161,101]))
  plate(boxes.branches,5,[[0,319,0],[1,0,0]])
  for(const id of [21,22,23,24,25,26,28]){
    const k=id-21
    plate(boxes.words,id<25?1:5,[[id,160,0]],(k%2)*320,Math.floor(k/2)*50)
  }
  return {pixels,width:width*scale,height:height*scale}
}
