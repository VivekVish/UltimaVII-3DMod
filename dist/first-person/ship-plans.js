import {CanvasTexture,MeshStandardMaterial,SRGBColorSpace} from './lib/three.module.min.js'

// Scroll 031d, quality 11. The name, length and signature are on the
// original document. Its reading and Julia's assessment stay in usecode.
function illustration(){
  const canvas=document.createElement('canvas')
  canvas.width=1024
  canvas.height=768
  const g=canvas.getContext('2d')
  const ink='#172f42',sienna='#883920',wash='#ad6e3870'
  const paper=g.createRadialGradient(490,336,125,510,384,580)
  paper.addColorStop(0,'#fff0c2')
  paper.addColorStop(.7,'#f2cd8d')
  paper.addColorStop(1,'#a3642e')
  g.fillStyle=paper
  g.fillRect(0,0,1024,768)
  let seed=11
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  for(let i=0;i<32000;i++){
    g.fillStyle=i%3?'#95532717':'#fff6d342'
    g.fillRect(rand()*1024,rand()*768,rand()*3+1,rand()*2+1)
  }
  g.lineJoin=g.lineCap='round'
  function draw(d,width=2,color=ink,fill){
    const path=new Path2D(d)
    if(fill){g.fillStyle=fill;g.fill(path)}
    g.strokeStyle=color
    g.lineWidth=width
    g.stroke(path)
  }
  function caption(text,x,y,font,color=ink){
    g.fillStyle=color
    g.font=font
    g.textAlign='center'
    g.fillText(text,x,y)
  }
  for(let x=130;x<920;x+=30)draw('M'+x+' 38v692',1,'#8a672737')
  for(let y=52;y<731;y+=30)draw('M100 '+y+'h824',1,'#8a672737')
  draw('M96 30H928V738H96Z',5,ink)
  draw('M108 42H916V726H108Z',2,sienna)
  caption('The Narwhal',493,107,'italic bold 68px Georgia')
  draw('M130 83H235l-20 -8M130 90H235M894 83H750l20 -8M894 90H750',3,sienna)

  // Elevation. Separate the blue ink of the rigging and timberwork from
  // the red rule, so the silhouette survives the small inventory icon.
  draw('M136 392H879M205 414H841M171 435H272M735 435H879',2,'#35556299')
  draw('M200 360L365 189 547 135 710 219 823 365M306 357L547 135 795 366M432 369L710 219 760 359',2)
  for(const [x,y,w] of [[365,182,64],[547,126,90],[710,214,50]]){
    draw('M'+x+' '+y+'V381',7)
    g.save()
    g.translate(x,y)
    draw('M0 3Q-22 -8 -55 9Q-25 7 0 21Z',3,sienna,sienna)
    for(const [top,half,h] of [[39,w*.72,w*.79],[52+w*.79,w,w*.95]]){
      g.save()
      g.translate(0,top)
      g.scale(half/100,h/100)
      draw('M-118 0H118',7)
      draw('M-102 1Q-78 55 -103 100Q0 72 102 100Q72 51 102 1Z',5,ink,'#ffe9b2')
      draw('M-66 14Q-42 46 -62 77M-32 14Q-9 43 -27 73M11 14Q33 43 13 73M52 14Q73 43 56 75',2,'#8a5b3a')
      g.restore()
    }
    g.restore()
  }
  draw('M215 332L878 298M219 319L863 362',2,wash)
  draw('M187 300L834 339L902 293M186 303L173 338H211',6)
  draw('M188 283L314 298 331 341Q548 374 746 336L751 310 862 310Q803 421 740 430H318Q249 420 231 354H193Z',8,ink,'#48616a')
  draw('M192 307L300 317 316 357Q608 404 848 331M231 354Q552 454 830 359',4,'#f9ce87')
  for(let x=211;x<300;x+=22)draw('M'+x+' 322v13',10,'#ffdfa3')
  for(let i=0;i<15;i++)draw('M'+(306+33*i)+' '+(381+16*Math.sin(i*.224))+'h8',8,ink)
  draw('M195 447V488M195 473H432M205 467L195 473 205 479M858 447V488M858 473H624M848 467L858 473 848 479',3,sienna)
  caption('100 cubits',526,485,'italic 38px Georgia',sienna)

  // Plan view with ribs, hatches and two separate cabins aft.
  draw('M170 557C381 500 596 502 743 589C596 676 381 678 170 621Z',6,ink,wash)
  draw('M188 565C384 517 600 519 715 589C600 659 384 661 188 613Z',3)
  for(let i=-6;i<=7;i++){
    const x=443+i*30,h=58-.45*i*i
    draw('M'+x+' '+(589-h)+'V'+(589+h),2)
  }
  draw('M204 589H720M313 546V633M353 571H411V607H353ZM527 574H568V604H527Z',4,ink,'#e5b376')
  caption('Owen of Minoc',536,707,'italic 50px Georgia',sienna)
  const map=new CanvasTexture(canvas)
  map.colorSpace=SRGBColorSpace
  map.anisotropy=4
  return map
}

let paper
export function planMaterial(){
  return paper??=new MeshStandardMaterial({vertexColors:true,roughness:.88,
    map:typeof document==='undefined'?null:illustration()})
}

export function drawPlans(b){
  const half=Math.PI/2,navy=0x1d405a,brass=0xdba958
  b.shade(0,0,0,.98,.77)
  b.block('linen',0xd9ae72,0,.032,0,.72,.012,.54)
  b.panel('shipPlan',0xffffff,0,.039,0,.72,.54,1,0,-half)
  // Rolled edges on hardwood spindles with stepped brass end caps.
  for(const s of [-1,1]){
    const x=s*.362,r=s<0?.059:.047
    b.cylinder('linen',0xffdfa9,x,r+.005,0,r*2,.558,r*2,0,half)
    b.cylinder('wood',0x63331f,x,r+.005,0,.061,.62,.061,0,half)
    for(const t of [-1,1]){
      b.cylinder('brass',brass,x,r+.005,t*.312,.081,.024,.081,0,half)
      if(b.near){
        b.cylinder('linen',navy,x,r+.005,t*.248,r*2+.002,.006,r*2+.002,0,half)
        b.cylinder('linen',0x9c4d2e,x,r+.005,t*.235,r*2+.002,.003,r*2+.002,0,half)
        b.cylinder('polished',navy,x,r+.005,t*.29,.07,.022,.07,0,half)
        b.ball('brass',brass,x,r+.005,t*.326,.058,.058,.036)
      }
    }
  }
  // A small anchor pressed into blue wax.
  const x=.22,z=.159
  b.cylinder('polished',navy,x,.051,z,.12,.024,.12)
  b.ring('brass',brass,x,.065,z,.112,.112,.038,0,half)
  if(!b.near)return
  b.ring('brass',brass,x,.066,z-.026,.025,.025,.025,0,half)
  b.block('brass',brass,x,.067,z+.007,.008,.005,.054)
  b.block('brass',brass,x,.067,z-.009,.046,.005,.007)
  for(const s of [-1,1])b.block('brass',brass,x+s*.013,.067,z+.023,.038,.005,.008,0,0,s*.59)
}
