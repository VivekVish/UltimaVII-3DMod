// Static Black Gate objects, separate from the active scene and saved game.
// Both the atlas and distant scenery read these immutable archives. IFIX
// packs a chunk offset into one byte, IREG uses two superchunk offsets.
export function fixedChunks(fs){
  const archives=[];
  return (x,y,visit)=>{
    const region=(y>>8)*12+(x>>8);
    if(!archives[region]){
      const bytes=fs.readFile('/blackgate/static/u7ifix'+region.toString(16).padStart(2,'0'));
      archives[region]=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
    }
    const data=archives[region],index=128+8*((y>>4&15)*16+(x>>4&15));
    const start=data.getUint32(index,true),end=start+data.getUint32(index+4,true);
    for(let p=start;p+4<=end&&p+4<=data.byteLength;p+=4){
      const xy=data.getUint8(p);
      visit(x+(xy>>4),y+(xy&15),data.getUint8(p+1)&15,data.getUint16(p+2,true));
    }
  };
}

// The raised sentry rooms and the initial drawbridge decks use six-byte
// records. Never read these from live gamedat or treat them as handles.
export function initialSpans(bytes,shape){
  const data=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  const spans=[],decoder=new TextDecoder();
  for(let i=0;i<data.getUint32(84,true);i++){
    const start=data.getUint32(128+i*8,true),length=data.getUint32(132+i*8,true);
    if(length<=13||start+length>bytes.length)continue;
    const match=/^u7ireg([0-9a-f]{2})\0/i.exec(decoder.decode(bytes.subarray(start,start+13)));
    if(!match)continue;
    const region=parseInt(match[1],16);
    for(let p=start+13;p<start+length;){
      const n=bytes[p++];
      if(n<2)continue;
      if(n===6&&p+n<=start+length&&(data.getUint16(p+2,true)&1023)===shape)
        spans.push({x:region%12*256+bytes[p],y:Math.floor(region/12)*256+bytes[p+1],
          z:bytes[p+4]>>4,frame:bytes[p+3]>>2,shape});
      p+=n;
    }
  }
  return spans;
}
