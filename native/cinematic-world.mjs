// The renderer tests read scenery from the same verified installation as the
// running game. The controlled actors and the two vessels are synthetic.
import {terrainReader} from '../dist/first-person/surface-chart.js'
import {fixedChunks} from '../dist/first-person/fixtures.js'

export function locationData(fs){
 const read=terrainReader(fs),fixed=fixedChunks(fs)
 const file=name=>Buffer.from(fs.readFile('/blackgate/static/'+name))
 const tfa=file('tfa.dat'),initial=file('initgame.dat'),names=file('text.flx')
 const water=new Set([2,7,8,13,19,20,26,30,64,65,113,114,115,116,117])
 const active=[]
 for(let i=0;i<initial.readUInt32LE(84);i++){
   const start=initial.readUInt32LE(128+8*i),n=initial.readUInt32LE(132+8*i)
   if(n<14||start+n>initial.length)continue
   const row=initial.toString('ascii',start,start+13).match(/^u7ireg([0-9a-f]{2})/i)
   if(!row)continue
   const region=parseInt(row[1],16)
   for(let p=start+13;p<start+n;){
     const len=initial[p++]
     if(len<2)continue
     if([6,10,12,18].includes(len)&&p+len<=start+n)
        active.push([region%12*256+initial[p],Math.floor(region/12)*256+initial[p+1],initial[p+(len===12?9:4)]>>4,initial.readUInt16LE(p+2),initial[p+5]])
     p+=len
   }
 }
 function make(x,y,z,word,quality){
   const shape=word&1023,frame=word>>10,dim=tfa[3*shape+2],a=1+(dim&7),b=1+((dim>>3)&7),flags=tfa[3*shape+1],h=tfa[3*shape]>>5
   const index=128+shape*8,off=names.readUInt32LE(index)
   const name=names.toString('latin1',off,off+names.readUInt32LE(index+4)).replace(/\0.*$/,'').replaceAll('/','')
   return {x,y,z,shape,frame,quality,w:frame&32?b:a,d:frame&32?a:b,h,solid:tfa[3*shape]&8?1:0,body:+[867,414].includes(shape),name,light:+!!(dim&64),door:+!!(flags&32)}
 }
 function region(x,y,radius=24){
   const objects=[],side=2*radius+1,cells=new Uint16Array(side*side)
   function add(u,v,z,word,quality){if(Math.abs(u-x)<=radius&&Math.abs(v-y)<=radius)objects.push(make(u,v,z,word,quality))}
   for(let v=(y-radius)&~15;v<=y+radius;v+=16)for(let u=(x-radius)&~15;u<=x+radius;u+=16)fixed(u,v,add)
   for(let i=0;i<cells.length;i++){
     const u=x-radius+i%side,v=y-radius+Math.floor(i/side),word=read.packed(u,v),shape=word&1023
     if(shape>=150)add(u,v,0,word)
     cells[i]=shape|(water.has(shape)?0x8000:0)
   }
   for(const row of active)add(...row)
   objects.forEach((o,i)=>o.id=i+1)
   return {x,y,radius,cells,objects}
 }
 return {read,region}
}

const object=(shape,x,y,z=0,w=1,d=1,h=1,frame=0,name='')=>({shape,x,y,z,w,d,h,frame,name})
function shipParts(){
  const p=[object(199,0,0,1,2,1,7),object(251,1,-1,5,2,1,7,2),object(251,-1,-1,5,2,1,7,1),
    object(665,0,-10,3,2,1,7,0),object(665,0,11,3,2,1,7,4),
    object(405,0,4,0,2,2,1),object(1017,1,-10,0,4,1,3,0),object(1017,1,11,0,4,1,3,2)]
  for(const [i,z] of [-6,-2,2,6,10].entries()){
    p.push(object(700,1,z,0,4,4,1,[4,0,8,2,5][i]))
    for(const x of [-3,2]){
      if(i===2){
        p.push(object(680,x,z,0,1,4,1,x>0?0:2))
        p.push(object(781,x,z,1,1,4,2,x>0?0:2))
      } else p.push(object(775,x,z,0,1,4,3,(x>0?[4,0,0,1,5]:[7,3,0,2,6])[i]))
    }
  }
  for(const x of [-3,2])for(const z of [-10,11])
    p.push(object(791,x,z,0,1,1,3,x>0?(z<0?0:1):(z<0?3:2)))
  return p
}
function carpetParts(){
  const parts=[]
  for(let i=0;i<12;i++)for(let j=0;j<6;j++){
    const frame=i===0?(j===0?0:j===5?1:20):i===11?(j===0?3:j===5?2:22):(j===0?8:j===5?10:12)
    parts.push(object(840,i-6,j-3,0,1,1,1,frame))
  }
  for(const x of [-5,-2,1,4])for(const z of [-2,1])
    parts.push(object(292,x,z,1,1,1,2,13))
  return parts
}
export {shipParts,carpetParts}
