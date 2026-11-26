import {expect,test} from 'vitest';
import {workoutDeviceVoice} from '../src/shared/voice-language';

test('Vietnamese-only or unloaded device voices cannot become a workout fallback',()=>{
  const vietnamese={lang:'vi-VN',default:true};
  expect(workoutDeviceVoice([vietnamese],'en')).toBeUndefined();
  expect(workoutDeviceVoice([vietnamese],'my')).toBeUndefined();
  expect(workoutDeviceVoice([],'en')).toBeUndefined();
  expect(workoutDeviceVoice([{lang:'enochian'}],'en')).toBeUndefined();
});

test('explicit matching voices override the device default and follow locale changes',()=>{
  const english={lang:'en-US'},burmese={lang:'my_MM'};
  const voices=[{lang:'vi-VN',default:true},english,burmese];
  expect(workoutDeviceVoice(voices,'en')).toBe(english);
  expect(workoutDeviceVoice(voices,'my')).toBe(burmese);
  expect(workoutDeviceVoice(voices.slice(0,2),'my')).toBe(english);
});
