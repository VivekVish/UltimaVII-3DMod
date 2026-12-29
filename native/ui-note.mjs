// Keep source offsets alongside each wrapped line. A note can contain
// deliberate spacing and blank lines, and may be much taller than the page.
export function noteLines(value,width,measure){
  const rows=[];
  let start=0;
  for(const paragraph of value.split('\n')){
    let line='';
    function finish(){
      rows.push({start,text:line});
      start+=line.length;
      line='';
    }
    for(let word of paragraph.match(/\S+\s*|\s+/g)??[]){
      if(line&&measure(line+word)>width)finish();
      while(word.length>1&&measure(word)>width){
        let a=1,b=word.length;
        while(b-a>1){
          const m=(a+b)>>1;
          if(measure(word.slice(0,m))<=width)a=m;
          else b=m;
        }
        line=word.slice(0,a);
        finish();
        word=word.slice(a);
      }
      line+=word;
    }
    finish();
    start++;
  }
  return rows;
}

export function paintNote(el,x,y,w,h,px,{measure,label,rect,scroll,active,ink}){
  const width=w-1.5*px,lineH=px*1.45,l=x+.68*px;
  const size=text=>measure(text,px);
  const prev=el.nativeNote;
  const rows=prev?.value===el.value&&prev.width===width&&prev.px===px
    ?prev.rows:noteLines(el.value,width,size);
  const caret=()=>el.selectionDirection==='backward'?el.selectionStart:el.selectionEnd;
  const lineAt=pos=>rows.findLastIndex(r=>r.start<=pos);
  const distance=(row,pos)=>size(row.text.slice(0,Math.max(0,pos-row.start)));
  function nearest(row,dx){
    let lo=0,hi=row.text.length;
    while(lo<hi){
      const mid=(lo+hi)>>1;
      const before=size(row.text.slice(0,mid)),after=size(row.text.slice(0,mid+1));
      if(dx>(before+after)/2)lo=mid+1;else hi=mid;
    }
    return row.start+lo;
  }
  function select(pos,extend){
    const anchor=extend?(el.selectionDirection==='backward'?el.selectionEnd:el.selectionStart):pos;
    el.setSelectionRange(Math.min(anchor,pos),Math.max(anchor,pos),anchor>pos?'backward':'forward');
  }
  function point(clientX,clientY,extend){
    const i=Math.floor((clientY-y+el.scrollTop-8)/lineH);
    select(i<0?0:i>=rows.length?el.value.length:nearest(rows[i],clientX-l),extend);
  }
  function move({key,shiftKey,ctrlKey}){
    const pos=caret(),i=lineAt(pos),row=rows[i],selected=el.selectionStart!==el.selectionEnd;
    let next;
    if(key==='Home')next=ctrlKey?0:row.start;
    else if(key==='End')next=ctrlKey?el.value.length:row.start+row.text.length;
    else if(key==='ArrowLeft')next=selected&&!shiftKey?el.selectionStart:Math.max(0,pos-1);
    else if(key==='ArrowRight')next=selected&&!shiftKey?el.selectionEnd:Math.min(el.value.length,pos+1);
    else if(['ArrowUp','ArrowDown','PageUp','PageDown'].includes(key)){
      const amount=key.startsWith('Page')?Math.max(1,Math.floor((h-16)/lineH)):1;
      const target=i+(key.endsWith('Up')?-amount:amount);
      next=target<0?0:target>=rows.length?el.value.length:nearest(rows[target],distance(row,pos));
    }else return false;
    select(next,shiftKey);
    return true;
  }
  const pos=caret(),line=lineAt(pos);
  // Preserve the player's manual scroll position until the caret moves.
  if(active&&(pos!==prev?.pos||rows!==prev?.rows||h!==prev?.h)){
    const top=lineH*line;
    el.scrollTop=Math.min(top,Math.max(el.scrollTop,top+lineH+16-h));
  }
  el.nativeNote={rows,width,px,value:el.value,h,pos,point,move};
  scroll(el,x,y,w,h,rows.length*lineH+16,t=>{
    if(!el.value)label(el.placeholder,l,t+8+lineH/2,px,'#64422e',width);
    rows.forEach((row,i)=>{
      const top=t+8+lineH*i;
      if(top+lineH<y||top>y+h)return;
      if(active){
        const a=distance(row,el.selectionStart),b=distance(row,el.selectionEnd);
        if(b>a)rect(l+a,top,b-a,lineH,'#bd935677');
        if(line===i)rect(l+distance(row,pos),top+lineH*.12,1,lineH*.76,ink);
      }
      label(row.text,l,top+lineH/2,px,ink,width);
    });
  },'#915c2a80');
}
