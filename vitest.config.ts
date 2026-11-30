import {defineConfig} from 'vitest/config';
import {fileURLToPath} from 'node:url';
export default defineConfig({resolve:{alias:{'@':fileURLToPath(new URL('./src',import.meta.url))}},// tests never reach a real LLM gateway (no paid calls); tests that need one start a local fake gateway themselves
test:{fileParallelism:false,testTimeout:20000,env:{LLM_BASE_URL:'',LLM_API_KEY:'',LLM_MODEL:''}}});
