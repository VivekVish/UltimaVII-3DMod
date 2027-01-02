// The dialog owns the selection and paints the destination on its own canvas.
// Keep that map and the actions visible while a long stone list scrolls.
import {chrome,all,read,clamp,gold,ivory,system} from './ui-chrome.mjs';
import {emblem} from './ui-maps.mjs';

function gem(g,x,y,r,color){
  g.save();
  g.translate(x,y);
  g.beginPath();
  for(let i=0;i<8;i++){
    const angle=(i+.5)*Math.PI/4;
    g.lineTo(r*Math.cos(angle),r*Math.sin(angle));
  }
  g.closePath();
  g.fillStyle=color;g.fill();
  g.strokeStyle='#efd9a8ad';g.stroke();
  for(const tint of ['#0004','#0008','#0005','#0002','#fff5','#fffa','#fff5','#fff1']){
    g.beginPath();
    g.moveTo(.92*r,-.38*r);g.lineTo(.92*r,.38*r);
    g.lineTo(.53*r,.22*r);g.lineTo(.53*r,-.22*r);
    g.fillStyle=tint;g.fill();
    g.rotate(Math.PI/4);
  }
  g.restore();
}

export function paintStones(ui){
  const {g,W,H,dialog,hit}=ui;
  const {find,frame,backdrop,cover,rect,gradient,label,caps,hover,focus,scroll,wrap}=chrome(ui);
  const list=find('.stone-list'),rows=all(dialog,'.stone-row'),picking=rows.length>0;
  const name=find('.stone-name'),map=find('.stone-map'),buttons=all(dialog,'footer button');
  const stacked=picking&&W<490&&H>350,compact=H<=530||stacked;
  const em=clamp(14,Math.min(W*.021,H*.023),19),gap=em*(compact?.5:1);
  const head=em*(compact?2.5:3.3),foot=em*(compact?3.1:3.8);
  const w=Math.min(W-32,Math.max(340,H*.73)+gap*2+(picking?em*15:0),picking?940:660);
  const x=(W-w)/2,left=x+gap,span=w-2*gap;
  const hint=read(find('.stone-hint')),hintH=picking?em*(span<440?3:2.2):0;
  const columns=stacked?2:1,rowCount=Math.ceil(rows.length/columns);
  const listW=stacked?span:picking?Math.min(span*.39,em*15):0;
  const previewW=span-(stacked||!picking?0:listW+gap),cx=left+span-previewW/2;
  const namesH=em*(compact?4:5),listH=stacked?Math.min(rowCount*em*3.4,H*.25):0;
  const fixed=head+foot+hintH+(stacked?listH+gap:0);
  const previewH=Math.min(H-32-fixed,previewW+namesH);
  const h=fixed+previewH,y=(H-h)/2,top=y+head,bottom=y+h-foot;
  const rim='#b6915357';
  backdrop();
  frame(x-9,y-9,w+18,h+18);
  hit(find('h2'),x,y,w,head);
  hit(find('.stone-body'),x,top,w,bottom-top);
  hit(find('footer'),x,bottom,w,foot);
  cover(ui.art?.wood,x,y,w,h);
  rect(x,y,w,h,gradient(x,y,x+w,y+h,'#162b38db',[.49,'#0a1220e8'],'#101c2de6'));
  rect(x,y,w,head,'#040a108a');
  caps(read(find('h2')),W/2,y+head/2,em*(compact?1.35:1.6),'#ffe4af',span,'center');
  rect(x,top-1,w,1,rim);
  if(picking){
    const view=stacked?listH:previewH-gap;
    const row=clamp(37,view/Math.ceil(8/columns),em*3.75);
    const width=(listW-(row*rowCount>view?9:0))/columns;
    const active=rows.indexOf(document.activeElement);
    if(active!==list.lastActive||view!==list.nativeRect?.height){
      list.lastActive=active;
      const at=Math.floor(active/columns)*row;
      if(active>=0)list.scrollTop=clamp(at+row-view,list.scrollTop,at);
    }
    scroll(list,left,top+gap/2,listW,view,row*rowCount,(start,clipHit)=>{
      rows.forEach((el,i)=>{
        const bx=left+i%columns*width,by=start+Math.floor(i/columns)*row,mid=by+row/2;
        const selected=el.getAttribute('aria-pressed')==='true',hot=hover(el)||focus(el);
        rect(bx,by,width-2,row-2,selected?gradient(bx,by,bx+width,by,'#2d6885cf','#3a637964'):
          hot?'#d1a56724':'#08141d7d',focus(el)?ivory:selected?gold:rim);
        if(el.dataset.vehicle){
          const solid=el.dataset.vehicle!=='carpet',size=em*1.9;
          emblem(g,el.querySelector('svg'),bx+em*1.35-size/2,mid-size/2,size,size,el.dataset.color,solid,solid?1.3:1.6);
        }else gem(g,bx+em*1.35,mid-1,em*.82,el.dataset.color);
        const tx=bx+em*2.65;
        label(read(el.querySelector('b')),tx,mid-em*.62,em,selected?gold:ivory,bx+width-tx-7);
        label(read(el.querySelector('small')),tx,mid+em*.53,em*.85,'#bfced7',bx+width-tx-7,'left','',system);
        clipHit(el,bx,by,width-2,row-2);
      });
    });
  }
  const start=top+(stacked?listH+gap:0),side=previewH-namesH,my=start+namesH/4;
  label(read(name),cx,my,em*1.18,gold,previewW,'center');
  if(!map.hidden){
    const mx=cx-side/2,ty=start+namesH/2;
    rect(mx-2,ty-2,side+4,side+4,'#081019','#b69153');
    g.drawImage(map.nativeImage,mx,ty,side,side);
    hit(map,mx,ty,side,side);
  }else gem(g,cx,start+previewH/2,Math.min(side*.25,em*4),name.dataset.color);
  label(read(find('.stone-place')),cx,start+previewH-namesH/4,em,ivory,previewW,'center');
  if(hint){
    const lines=wrap(hint,span,em*.92,'',system);
    lines.forEach((s,i)=>label(s,W/2,bottom-hintH/2+(i+.5-lines.length/2)*em*1.2,
      em*.92,'#bfced7',span,'center','',system));
  }
  rect(x,bottom,w,foot,'#040a108a');rect(x,bottom,w,1,rim);
  const bw=Math.min((span-gap*(buttons.length-1))/buttons.length,em*8.5),bh=foot*.69,cy=bottom+foot/2;
  buttons.forEach((el,i)=>{
    const bx=W/2+(i-buttons.length/2)*(bw+gap)+gap/2,by=cy-bh/2;
    const primary=el.dataset.action==='cast'&&!el.disabled,hot=(hover(el)||focus(el))&&!el.disabled;
    rect(bx,by,bw,bh,primary?gradient(0,by,0,by+bh,hot?'#fff2ce':'#f0d39b','#c99754'):
      hot?'#594828':'#0b1920',hot?ivory:el.disabled?rim:gold);
    if(primary)rect(bx+3,by+3,bw-6,bh-6,null,'#77502975');
    label(read(el),bx+bw/2,cy,em,primary?'#19150e':el.disabled?'#acb2ba':ivory,bw-10,'center');
    hit(el,bx,by,bw,bh);
  });
}
