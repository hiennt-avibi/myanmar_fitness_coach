import {afterAll,expect,test,vi} from 'vitest';
import {mkdtemp,readdir,unlink,rmdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {countWords,WORKOUT_COUNT_REVISION} from '../src/locales/workout-voice';
vi.mock('../src/shared/lib/prisma',()=>({prisma:{exercise:{
  count:vi.fn(async({where}:{where:{id:{in:string[]}}})=>where.id.in.includes('missing')?0:where.id.in.length),
  findUnique:vi.fn(async({where}:{where:{id:string}})=>({id:where.id,name:'Squat',translations:[]}))
}}}));
import {prepareWorkoutVoices,cueSpeech} from '../src/server/tts';
let folder='';
afterAll(async()=>{vi.unstubAllGlobals();vi.unstubAllEnvs();if(folder){for(const file of await readdir(folder))await unlink(join(folder,file));await rmdir(folder);}});
test('fixed voice preparation generates once, reuses disk cache and keeps cached playback provider-free',async()=>{
  folder=await mkdtemp(join(tmpdir(),'fitness-voice-test-'));
  vi.stubEnv('TTS_CACHE_DIR',folder);vi.stubEnv('TTS_EN_BASE_URL','https://voice.invalid');
  vi.stubEnv('TTS_EN_API_KEY','test-only');vi.stubEnv('TTS_EN_MODEL','test-tts');vi.stubEnv('TTS_EN_VOICE','test-voice');
  const provider=vi.fn(async()=>new Response(new Uint8Array([73,68,51,1]),{headers:{'Content-Type':'audio/mpeg'}}));
  vi.stubGlobal('fetch',provider);
  await expect(prepareWorkoutVoices('voice-test',{lang:'en',exerciseIds:['missing']})).rejects.toMatchObject({code:'NOT_FOUND'});
  expect(provider).not.toHaveBeenCalled();
  const first=await prepareWorkoutVoices('voice-test',{lang:'en',exerciseIds:['curated-squat']});
  expect(first).toMatchObject({ready:12,total:12,generated:12,failed:0});
  expect(provider).toHaveBeenCalledTimes(12);
  const inputs=provider.mock.calls.map(call=>JSON.parse((call as unknown as [string,RequestInit])[1].body as string).input);
  for(const word of countWords.en.slice(1,6))expect(inputs).toContain(word);
  expect(inputs.some(input=>/^\d+$/.test(input))).toBe(false);
  const second=await prepareWorkoutVoices('voice-test',{lang:'en',exerciseIds:['curated-squat']});
  expect(second).toMatchObject({generated:0,failed:0});expect(provider).toHaveBeenCalledTimes(12);
  expect((await cueSpeech('voice-test',{kind:'go',lang:'en',cachedOnly:'1'})).cached).toBe(true);
  expect(provider).toHaveBeenCalledTimes(12);
  await expect(prepareWorkoutVoices('voice-test',{lang:'en',exerciseIds:['a','b','c']})).rejects.toThrow();
  expect(provider).toHaveBeenCalledTimes(12);
});

test('countdown invalidates old disk audio, speaks explicit words in each language and replays without provider calls',async()=>{
  vi.stubEnv('TTS_BASE_URL','https://voice.invalid');vi.stubEnv('TTS_API_KEY','test-only');
  vi.stubEnv('TTS_MODEL','test-tts');vi.stubEnv('TTS_VOICE','test-voice');
  const {writeFile}=await import('node:fs/promises');
  const provider=vi.fn(async(_url:unknown,options:RequestInit)=>{
    const input=JSON.parse(options.body as string).input;
    return new Response(new Uint8Array([73,68,51,input.length]),{headers:{'Content-Type':'audio/mpeg'}});
  });
  vi.stubGlobal('fetch',provider);
  for(const lang of ['en','my'] as const){
    const text=countWords[lang][8];
    const oldKey=createHash('sha256').update(`${lang==='my'?'v2':'en1'}\ntest-tts\ntest-voice\n${text}`).digest('hex');
    await writeFile(join(folder,oldKey+'.mp3'),new Uint8Array([0]));
    const first=await cueSpeech('count-test-'+lang,{kind:'count',lang,n:8,v:WORKOUT_COUNT_REVISION});
    expect(first.cached).toBe(false);expect(first.audio.length).toBe(4);
    const repeat=await cueSpeech('count-test-'+lang,{kind:'count',lang,n:8,v:WORKOUT_COUNT_REVISION,cachedOnly:'1'});
    expect(repeat.cached).toBe(true);expect(repeat.audio).toEqual(first.audio);
  }
  expect(provider).toHaveBeenCalledTimes(2);
  expect(provider.mock.calls.map(([,options])=>JSON.parse(options.body as string).input)).toEqual(['eight','ရှစ်']);
});
