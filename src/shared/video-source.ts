import variants from './video-variants.json';
export function prefersLightVideo() {
  if(typeof navigator==='undefined')return false;
  try{if(localStorage.getItem('mingalar-lowdata')==='on')return true;}catch{/* optional */}
  // Preserve the original quality even on slow networks. Only an explicit app
  // low-data preference selects the compressed variant.
  return false;
}
export function playbackSource(url:string|null|undefined,light:boolean) {
  return url&&light?(variants as Record<string,string>)[url]??url:url;
}
