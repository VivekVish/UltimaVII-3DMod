import * as T from 'three'

// Architecture and the landscape share the same texture objects, including
// the bark and foliage on the Tree of Life.
const images=new Map()
export function texture(name,isColor=false) {
  if(!images.has(name)){
    const t=new T.TextureLoader().load(new URL('./wilds/'+name+'.jpg',import.meta.url).href)
    if(isColor)t.colorSpace=T.SRGBColorSpace
    t.wrapS=t.wrapT=T.RepeatWrapping
    t.anisotropy=8
    images.set(name,t)
  }
  return images.get(name)
}
