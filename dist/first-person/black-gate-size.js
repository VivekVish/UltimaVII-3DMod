// The black opening in ENDGAME.DAT film 1 spans x=112..206, y=35..165.
// Preserve its proportions at both scales. The five-tile map footprint
// locates the centre of the portal but is wider than the visible face.
const pixelWidth=95,pixelHeight=131
const gateAspect=pixelWidth/pixelHeight
export const gateHeight=3.5,gateWidth=gateHeight*gateAspect
export const endingHeight=8.36,endingWidth=endingHeight*gateAspect
export const endingPixel=endingHeight/pixelHeight
