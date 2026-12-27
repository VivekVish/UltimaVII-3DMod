import {oilLamp} from './arch-alagner-home.js'
import {candelabrum} from './arch-fellowship.js'
import {lantern} from './portable-lantern.js'

const half=Math.PI/2, iron=0x42404a, bronze=0xab703a, coal=0x2c1b1a

function flame(b,x,y,blue){
  const color=blue?0x3676fc:0xff9224,core=blue?0xc3ecff:0xffefaa
  b.fire('flame',color,x,y,0,1,.91,1)
  b.ball('flame',core,x,y+.048,0,.078,.094,.078)
  if(b.near)for(let i=0;i<4;i++)b.panel('aura',core,x,y+.065,0,.88,.88,1,0,0,i*half)
}

// The loose tapers, red vigils and standing candles all burn down to
// a short blackened wick. Each stand stays behind with its own drip tray.
function taper(b,f,lit,spent){
  const red=f===7||f===9||f===10
  const standard=f===6||f===14
  const stand=standard?.541:f===9?.36:f>=10?.559:0
  const brass=standard||f===13,metal=brass?bronze:iron
  const radius=f===1||standard?.049:.094
  const h=spent?.059:f===1?.223:stand>.5?.23:.348
  const wax=red?0x971521:spent?0xb49b78:0xf5d5a5
  b.shade(0,0,0,stand?.694:.439,stand?.694:.439)
  if(stand){
    const scale=stand>.5&&!standard?1.29:1
    if(b.near){
      b.candlestick('brass',metal,0,0,0,scale,stand/.541,scale)
      for(const y of [.053,.338,.77])b.cylinder('brass',brass?0xf3bd60:0xa69b90,0,stand*y,0,
        scale*(y<.1?.367:.147),.017,scale*(y<.1?.367:.147))
    }else{
      b.cylinder('brass',metal,0,.023,0,.351,.046,.351)
      b.cylinder('brass',metal,0,stand/2,0,.113,stand,.113)
    }
    b.cylinder('brass',metal,0,stand,0,.333*scale,.038,.333*scale)
  }
  b.cylinder('iron',wax,0,stand+h/2,0,2*radius,h,2*radius)
  b.cylinder('iron',red?0x64171f:0xc18749,0,stand+h-.002,0,1.42*radius,.008,1.42*radius)
  b.cylinder('iron',coal,0,stand+h+.012,0,.016,spent?.025:.049,.016,.18)
  if(b.near){
    b.puddle('polished',wax,0,stand+(stand?.022:.004),0,radius*3,radius*2.45,1,0,-half)
    for(let i=0;i<7;i++){
      const a=2.4*i,l=h*(.18+.59*Math.cos(7*i)**4)
      b.ball('polished',red?0xb23029:0xf8e0c1,radius*Math.cos(a),stand+h-l*.5,
        radius*Math.sin(a),.024,l,.026)
    }
  }
  if(lit)flame(b,0,stand+h+.017,red)
}

function branches(b,lit,spent,pewter){
  if(!pewter&&!spent)return candelabrum(b,lit)
  const stem=pewter?0x655e62:bronze,trim=pewter?0xc2bdba:0xffce72
  const spacing=pewter?.166:.206
  b.shade(0,0,0,.975,.721)
  b.candlestick('brass',stem,0,0,0,.885,.884,.885)
  for(const s of [-1,1]){
    b.block('brass',stem,s*spacing,.357,0,2.32*spacing,.038,.036,s*.48)
    b.tower('brass',trim,s*spacing,.408,0,.049,.138,.049)
  }
  for(let i=-2;i<=2;i++){
    const x=i*spacing,y=.492+.016*(Math.abs(i)-1),h=spent?.052:.256
    b.tower('brass',stem,x,y,0,.146,.041,.146)
    b.tower('brass',trim,x,y+.037,0,.092,.042,.092)
    b.cylinder('iron',spent?0xb39677:0xffedc9,x,y+.057+h/2,0,.073,h,.073)
    b.cylinder('iron',coal,x,y+.065+h,0,.014,.026,.014)
    if(lit)flame(b,x,y+.071+h,false)
  }
}

function kindling(b,lit){
  b.shade(0,0,0,.99,.887)
  for(let i=0;i<3;i++){
    const a=i*Math.PI/3
    b.cylinder('wood',i===1?0x8b4427:0x543424,0,.061+i*.104,0,.122,.71,.122,half,0,a)
    for(const side of [-1,1])b.cylinder('wood',0xbe834b,.355*side*Math.cos(a),.061+i*.104,
      -.355*side*Math.sin(a),.086,.009,.086,half,0,a)
    if(lit)b.fire('flame',i===1?0xffcf50:0xf9601c,.122*Math.cos(a*2),.18,.122*Math.sin(a*2),
      2.92,2.44+i*.457,2.85,0,0,a)
  }
  if(lit&&b.near)for(let i=0;i<4;i++)b.panel('aura',0xffcc77,0,.46,0,1.47,1.51,1,0,0,i*half)
}

export function moveableLight(b,o){
  if(o.actor||!(o.shape===336||o.shape===338||o.shape===997))return false
  const lit=o.shape===338,spent=o.shape===997,f=o.frame&31
  // Keep the hand lantern, existing brass candelabrum and ordinary
  // candlesticks on their original paths. A spent one needs a stub.
  if(f===2||!spent&&(o.frame===4||f===6||f===14))return false
  if(f===3||f===4||f===5){
    if(f===5&&Number.isFinite(o.x))b.origin(...b.point(0,0,0),half)
    branches(b,lit,spent,f===3)
  }else if(f===8){
    oilLamp(b)
    if(lit)flame(b,-.412,.278,false)
    else if(!spent)b.cylinder('linen',0xe7c280,-.417,.289,0,.018,.031,.018,.36)
  }else if(f===12||f===15){
    // The two raised lanterns have identical glass but different metals.
    const color=f===12?bronze:iron
    b.shade(0,0,0,.818,.818)
    b.tower('brass',color,0,.034,0,.477,.068,.477)
    b.cone('brass',color,0,.119,0,.409,.156,.409)
    b.tower('brass',f===12?0xf2be55:0x8d8993,0,.157,0,.333,.043,.333)
    b.origin(...b.point(0,.177,0))
    lantern(b,o,true)
  }else if(f===16)kindling(b,lit)
  else taper(b,f,lit,spent)
  return true
}
