import {afterEach,expect,test,vi} from 'vitest';
vi.mock('../src/shared/lib/prisma',()=>({prisma:{}}));
import {requireSameOrigin} from '../src/server/admin-auth';
afterEach(()=>vi.unstubAllEnvs());
const req=(origin?:string,host='10.1.5.13:8100',forwarded?:string)=>new Request('http://internal/api/admin/login',{method:'POST',headers:{host,...(origin?{origin}:{}),...(forwarded?{'x-forwarded-host':forwarded}:{})}});
test('CMS accepts its configured HTTPS origin through an internal reverse-proxy host',()=>{
  vi.stubEnv('BETTER_AUTH_URL','https://fitness.aibinhdan.vn');
  expect(()=>requireSameOrigin(req('https://fitness.aibinhdan.vn'))).not.toThrow();
  for(const origin of [undefined,'https://foreign.example','http://fitness.aibinhdan.vn','null','invalid']){
    expect(()=>requireSameOrigin(req(origin,'10.1.5.13:8100','fitness.aibinhdan.vn'))).toThrow(expect.objectContaining({code:'FORBIDDEN'}));
  }
});
test('CMS only trusts the exact app Modal origins or an exact local host when unconfigured',()=>{
  vi.stubEnv('BETTER_AUTH_URL','https://avibigateway--myanmar-fitness-coach.modal.run');
  expect(()=>requireSameOrigin(req('https://avibigateway--myanmar-fitness-coach.us-east.modal.run'))).not.toThrow();
  expect(()=>requireSameOrigin(req('https://other.modal.run'))).toThrow();
  vi.stubEnv('BETTER_AUTH_URL','');
  expect(()=>requireSameOrigin(req('http://localhost:3000','localhost:3000'))).not.toThrow();
  expect(()=>requireSameOrigin(req('http://foreign.example','localhost:3000'))).toThrow();
  vi.stubEnv('BETTER_AUTH_URL','invalid');
  expect(()=>requireSameOrigin(req('http://localhost:3000','localhost:3000'))).toThrow();
});
