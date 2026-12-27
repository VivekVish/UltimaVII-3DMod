import {bookplate,drawBinding,drawDogEar} from './reader-art.js';
import {correctSpelling} from './spelling.js';

// These markers are part of the original script. Preserve verse, signatures,
// and deliberate page breaks, including blank leaves between two stars.
export function readingSections(text,scroll=false,{folded=false}={}) {
  const sheets=text.replace(/@/g,'').replace(/\^(.)/g,(_,c)=>c.toUpperCase())
    .split('*').map(sheet=>sheet.split(/~|\r?\n/)
      .map(s=>correctSpelling(s.replace(/\s+/g,' ').trim())));
  if(sheets.length>1&&!sheets.at(-1).some(Boolean))sheets.pop();
  let initial=true;
  return sheets.map((sheet,i)=>{
    const lines=sheet.filter(Boolean);
    const title=!scroll&&!i&&lines[0]?.length<110&&lines.length<=5&&
      (sheets.length>1||/^[^a-z]*[A-Z]{3}/.test(lines[0]))&&lines.join(' ').length<=215;
    const parts=[];
    let gap=false;
    for(const text of sheet) {
      if(!text){gap=!!parts.length;continue;}
      let style='body';
      if(scroll&&folded&&text.startsWith('--'))style='signature';
      else if(title)style=parts.length?'byline':'title';
      else if(initial) {
        if(!scroll&&/^[A-Z][a-z]/.test(text)&&text.length>65)style='initial';
        initial=false;
      }
      parts.push({text,style,gap});
      gap=false;
    }
    return parts;
  });
}

function paragraph(text,style,gap) {
  const p=document.createElement('p');
  p.className=style+(gap?' gap':'');
  p.textContent=text;
  return p;
}

// Measure with the actual browser font. Each leaf has an offset into the
// document so a resize or type-size change can keep the same passage in view.
function paginate(column,sections) {
  const leaves=[];
  let offset=0;
  function newLeaf() {
    leaves.push({offset,content:[]});
    column.replaceChildren();
  }
  const fits=()=>column.scrollHeight<=column.clientHeight;
  for(const section of sections) {
    newLeaf();
    for(const part of section) {
      let {text,style,gap}=part;
      while(text) {
        const leaf=leaves.at(-1);
        const node=paragraph(text,style,gap);
        column.append(node);
        let end=text.length;
        if(!fits()) {
          let lo=0,hi=end;
          while(hi-lo>1) {
            const mid=(lo+hi)>>1;
            node.textContent=text.slice(0,mid);
            if(fits())lo=mid;
            else hi=mid;
          }
          const space=text.lastIndexOf(' ',lo);
          end=space>0?space:lo;
          // Keep short paragraphs and the decorated initial together.
          if(leaf.content.length&&(lo<34||text.length<60||style==='initial')) {
            newLeaf();continue;
          }
          end=Math.max(1,end);
          node.textContent=text.slice(0,end);
        }
        leaf.content.push(node);
        const rest=text.slice(end).trimStart();
        offset+=text.length-rest.length;
        text=rest;
        if(text) {
          newLeaf();
          style='continued';
          gap=false;
        }
      }
    }
  }
  return leaves;
}

export function createReader(finish,sound) {
  const dialog=document.createElement('dialog');
  dialog.className='reader';
  dialog.innerHTML=`
    <div class="volume">
      <canvas class="binding" aria-hidden="true"></canvas>
      <article><div></div><span></span></article>
      <article><div></div><span></span></article>
      <canvas class="dog-ear left" aria-hidden="true" hidden></canvas>
      <canvas class="dog-ear right" aria-hidden="true" hidden></canvas>
    </div>
    <nav aria-label="Reading controls">
      <div>
        <button aria-label="Smaller text">A−</button>
        <button aria-label="Larger text">A+</button>
      </div>
      <div class="pages">
        <button aria-label="Previous page" title="Previous page (←)">‹</button>
        <output aria-live="polite"></output>
        <button aria-label="Next page" title="Next page (→ or Space)">›</button>
      </div>
      <button class="shut" autofocus><kbd>Esc</kbd> Close</button>
    </nav>
    <div class="reader-notice" role="status" hidden></div>`;
  document.body.append(dialog);
  const volume=dialog.querySelector('.volume');
  const articles=[...dialog.querySelectorAll('article')];
  const indicator=dialog.querySelector('output');
  const notice=dialog.querySelector('.reader-notice');
  let noticeTimer;
  const [smaller,larger,prev,next,close]=dialog.querySelectorAll('button');
  const [cover,leftEar,rightEar]=volume.querySelectorAll('canvas');
  drawDogEar(leftEar);
  drawDogEar(rightEar);
  leftEar.title=prev.title;
  rightEar.title=next.title;
  const preference='u7.3d.readingSize';
  let size=0;
  try {size=Math.min(3,Math.max(-1,Number(localStorage.getItem(preference))||0));}catch{}
  let sections,leaves,index,scroll,columns,level,sent,art,stamp,onLastPage;
  function display(direction=0) {
    const last=Math.min(index+columns,leaves.length);
    articles.forEach((article,i)=>{
      article.hidden=i>=columns;
      const n=index+i,leaf=leaves[n];
      const frame=article.firstElementChild;
      frame.replaceChildren(...(leaf?.content||[]));
      const title=leaf?.content[0]?.classList.contains('title');
      frame.classList.toggle('frontispiece',!!title);
      if(title)frame.prepend(stamp??=bookplate());
      article.lastElementChild.textContent=leaf&&(!scroll||leaves.length>1)?n+1:'';
      article.classList.toggle('endpaper',!leaf);
      if(direction&&!matchMedia('(prefers-reduced-motion: reduce)').matches)
        frame.animate([{opacity:.2,transform:'translateX('+direction*5+'px)'},{opacity:1,transform:'none'}],{duration:180});
    });
    prev.disabled=!index;
    next.disabled=last===leaves.length;
    leftEar.hidden=scroll||prev.disabled;
    rightEar.hidden=scroll||next.disabled;
    indicator.textContent=(last===index+1?last:index+1+'–'+last)+' / '+leaves.length;
    dialog.querySelector('.pages').hidden=leaves.length<=columns;
    smaller.disabled=size<=-1;
    larger.disabled=size>=3;
    if(next.disabled&&onLastPage){
      const complete=onLastPage;
      onLastPage=null;
      complete();
    }
    if(direction)sound(false,level);
  }
  function layout() {
    const anchor=leaves?.[index]?.offset||0;
    columns=scroll||innerWidth<720||innerWidth/innerHeight<.95?1:2;
    const kind=scroll?'scroll':columns===1?'leaf':'book';
    dialog.dataset.kind=kind;
    const silverleaf=dialog.classList.contains('silverleaf');
    const narwhal=dialog.classList.contains('narwhal');
    const folded=dialog.classList.contains('folded');
    const foldout=narwhal&&innerWidth>=740&&innerWidth>=innerHeight;
    dialog.classList.toggle('foldout',foldout);
    dialog.classList.toggle('note',scroll&&!folded&&!silverleaf&&!narwhal&&sections.length===1&&sections[0].length<=3&&
      sections[0].reduce((n,p)=>n+p.text.length,0)<135);
    volume.style.setProperty('--scale',1+size*.13);
    const binding=folded?'folded':narwhal?(foldout?'narwhal-wide':'narwhal'):
      silverleaf?'silverleaf':dialog.classList.contains('motley')?'motley':kind;
    if(binding!==art) {
      drawBinding(cover,binding);
      art=binding;
    }
    const column=articles[0].firstElementChild;
    column.classList.remove('frontispiece');
    leaves=paginate(column,sections);
    index=Math.max(0,leaves.findLastIndex(leaf=>leaf.offset<=anchor));
    index-=index%columns;
    display();
  }
  function turn(direction) {
    const n=index+direction*columns;
    if(n<0||n>=leaves.length||sent)return;
    index=n;
    display(direction);
  }
  function done(){
    if(sent||!dialog.open)return;
    sent=true;finish();
  }
  function resize(delta) {
    size+=delta;
    try {localStorage.setItem(preference,size);}catch{}
    layout();
  }
  smaller.onclick=()=>resize(-1);
  larger.onclick=()=>resize(1);
  prev.onclick=()=>turn(-1);
  next.onclick=()=>turn(1);
  close.onclick=done;
  dialog.oncancel=e=>{e.preventDefault();done();};
  volume.onclick=e=>{
    if(!window.getSelection()?.isCollapsed)return;
    const rect=volume.getBoundingClientRect();
    turn(e.clientX-rect.left<rect.width/2?-1:1);
  };
  window.addEventListener('keydown',e=>{
    if(!dialog.open||e.ctrlKey||e.altKey||e.metaKey)return;
    e.stopImmediatePropagation();
    if(e.code==='Tab'||e.code==='Enter'&&e.target.closest('button'))return;
    e.preventDefault();
    if(e.repeat||sent)return;
    if(e.code==='Escape')done();
    else if(e.code==='F5'){
      notice.textContent=scroll?'Close the scroll before saving.':'Close the book before saving.';
      notice.hidden=false;
      clearTimeout(noticeTimer);
      noticeTimer=setTimeout(()=>notice.hidden=true,2600);
    }
    else if(['ArrowLeft','PageUp'].includes(e.code))turn(-1);
    else if(['ArrowRight','PageDown'].includes(e.code))turn(1);
    else if(['Space','Enter','KeyE'].includes(e.code))next.disabled?done():turn(1);
  },true);
  window.addEventListener('resize',()=>{if(dialog.open)layout();});
  return {
    get open(){return dialog.open;},
    show(text,isScroll,volume,options={}) {
      scroll=isScroll;level=volume;sent=false;
      onLastPage=options.onLastPage;
      dialog.classList.toggle('motley',!!options.motley);
      dialog.classList.toggle('silverleaf',!!options.silverleaf);
      dialog.classList.toggle('narwhal',!!(scroll&&options.narwhal));
      dialog.classList.toggle('folded',!!(scroll&&options.folded));
      sections=readingSections(text,scroll,options);
      if(scroll&&options.narwhal)for(const part of sections.flat()){
        if(part.text==='Owen of Minoc')part.style='shipwright';
      }
      // 031d supplies the two versions. Decorate the actual signatures
      // in the script, without creating a signature or substituting text.
      if(options.silverleaf)for(const part of sections.flat()){
        if(part.text==='Salamon')part.style='elder';
        if(part.text==='Ben, the logger')part.style='logger';
      }
      leaves=null;
      dialog.setAttribute('aria-label',scroll&&options.folded?'Folded note':scroll?'Scroll':'Book');
      dialog.showModal();
      layout();
      sound(true,level);
    },
    dismiss(){onLastPage=null;clearTimeout(noticeTimer);notice.hidden=true;dialog.close();}
  };
}
