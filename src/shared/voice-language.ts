/** Never let an unrelated system-default voice read a workout countdown. */
export function workoutDeviceVoice<T extends {lang:string}>(voices:readonly T[],lang:'my'|'en'):T|undefined {
  const matches=(voice:T,language:string)=>voice.lang.toLowerCase().replaceAll('_','-').split('-')[0]===language;
  return voices.find(voice=>matches(voice,lang)) ?? (lang==='my'?voices.find(voice=>matches(voice,'en')):undefined);
}
