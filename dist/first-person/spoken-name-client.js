// Identical local protocol over a WebView message or a native pipe. A host
// that never replies must not block character creation or a conversation.
export function spokenNameClient(send,listen){
  const pending=new Map();
  let serial=0;
  listen(reply=>{
    if(reply===null){
      for(const finish of pending.values())finish(null);
      return;
    }
    pending.get(reply?.spokenName)?.(reply?.value);
  });
  return async(action,name,line='')=>{
    if(!['status','download','generate','cancel','remove','read'].includes(action)||
       !/^[a-zA-Z0-9 '.-]{1,16}$/.test(name)||!/^[0-9-]{0,20}$/.test(line))
      throw Error('Invalid spoken name request');
    const id=++serial;
    const value=await new Promise(resolve=>{
      const finish=answer=>{clearTimeout(timer);pending.delete(id);resolve(answer);};
      const timer=setTimeout(()=>finish(null),action==='read'?700:5000);
      pending.set(id,finish);
      try{send(['spoken',id,action,name,line].join('|'));}
      catch{finish(null);}
    });
    if(action!=='read')return value??{state:'unavailable'};
    if(!Array.isArray(value)||value.length<1||value.length>3)return null;
    return value.map(encoded=>{
      if(Uint8Array.fromBase64)return Uint8Array.fromBase64(encoded).buffer;
      const raw=atob(encoded),bytes=new Uint8Array(raw.length);
      for(let i=0;i<bytes.length;i++)bytes[i]=raw.charCodeAt(i);
      return bytes.buffer;
    });
  };
}
