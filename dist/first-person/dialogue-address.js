// The default character name is also a title. Keep the engine's original
// question intact for voice matching, dialogue choices and the notebook.
export function displayAddress(text,face) {
  if(face===10&&/^["“]?Well met, (?:the )?Avatar["”]?$/i.test(text))
    return text.replace(/, (?:the )?Avatar/i,'!')
  return text
    .replace(/\bAnd this is (?:the )?Avatar, the Avatar!/gi,'And this is my old friend, the Avatar!')
    .replace(/\b(?:the )?Avatar, the Avatar\b/gi,'the Avatar')
    .replace(/\bthe Avatar, (?:the )?Avatar!/gi,'the Avatar!')
    .replace(/Avatar! I cannot believe thou art here, (?:the )?Avatar!/gi,'Avatar! I cannot believe thou art here!')
}

// The original page break in Finnigan's introduction falls *between*
// the two titles. Rewrite the complete statement, then keep the words on
// the final page aligned with the end of the recording.
export function addressPage(page,face,statement) {
  if(!page||!statement||page===statement)return displayAddress(page||'',face)
  // The mayor hears "the Avatar!" twice, once before the introductions
  // and again as the entire last page.
  const start=statement.endsWith(page)?statement.length-page.length:statement.indexOf(page)
  if(start<0)return displayAddress(page,face)
  const fixed=displayAddress(statement,face)
  if(fixed===statement)return page
  const words=fixed.split(' ')
  function boundary(index) {
    if(index===0)return 0
    const remaining=statement.slice(index).trim()
    if(!remaining)return words.length
    return Math.max(1,words.length-remaining.split(' ').length)
  }
  return words.slice(boundary(start),boundary(start+page.length)).join(' ')
}
