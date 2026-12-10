// One-time source migration. Target only CMS UI copy; input values and mutation payloads remain untouched.
const ts=require('typescript'),fs=require('fs');
const dir='src/features/admin';
const uiAttributes=new Set(['title','placeholder','aria-label','label','hint','l','maxLabel']);
const uiNames=new Set(['error','notice','message','label','hint','unit','errText','v','ph']);
const uiMaps=/^(T|t|STATUS|CHANNEL|ERR|ERRORS|FEATURE_VI|ACTION_VI|KIND_VI|RULE_VI|PLACE_LABELS|LOG_VI|WALLET_ERR)\b/;
for(const file of fs.readdirSync(dir).filter(f=>f.endsWith('.tsx'))){
 let source=fs.readFileSync(dir+'/'+file,'utf8');
 if(source.includes("import { useCmsLanguage }"))continue;
 const sf=ts.createSourceFile(file,source,ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX),edits=[];
 const wrap=n=>{edits.push([n.getStart(sf),n.getStart(sf),'tr('],[n.end,n.end,')']);};
 const human=s=>/[\u00c0-\u1eff]/.test(s);
 const hasJsx=n=>{if(ts.isJsxElement(n)||ts.isJsxSelfClosingElement(n)||ts.isJsxFragment(n))return true;return ts.forEachChild(n,hasJsx)||false;};
 function visit(n,inComponent=false,inFormat=false){
  if(ts.isFunctionDeclaration(n)&&n.name&&/^[A-Z]/.test(n.name.text)&&n.body){
   inComponent=true;
   edits.push([n.body.getStart(sf)+1,n.body.getStart(sf)+1,'\n  const { tr, locale } = useCmsLanguage();']);
  }
  if(inComponent&&ts.isVariableDeclaration(n)&&['planText','summary'].includes(n.name.getText(sf)))inFormat=true;
  if(inComponent&&ts.isStringLiteral(n)&&n.text==='vi-VN')edits.push([n.getStart(sf),n.end,'locale']);
  else if(inFormat&&(ts.isStringLiteral(n)||ts.isNoSubstitutionTemplateLiteral(n))&&human(n.text))wrap(n);
  else if(inFormat&&ts.isTemplateExpression(n)&&human(n.getText(sf)))wrap(n);
  if(inComponent&&ts.isJsxText(n)){
   const text=n.text.replace(/\s+/g,' ').trim();
   if(text&&/[A-Za-z\u00c0-\u1eff]/.test(text)){
    const lead=/^\s/.test(n.text)?' ':'';const tail=/\s$/.test(n.text)?' ':'';
    edits.push([n.getStart(sf),n.end,lead+'{tr('+JSON.stringify(text)+')}'+tail]);
   }
  }
  if(inComponent&&ts.isJsxAttribute(n)&&uiAttributes.has(n.name.getText(sf))&&n.initializer&&ts.isStringLiteral(n.initializer))edits.push([n.initializer.getStart(sf),n.initializer.end,'{tr('+JSON.stringify(n.initializer.text)+')}']);
  if(inComponent&&ts.isJsxExpression(n)&&n.expression&&!hasJsx(n.expression)){
   const e=n.expression,text=e.getText(sf);const p=n.parent;
   const attribute=ts.isJsxAttribute(p)&&uiAttributes.has(p.name.getText(sf));
   const child=!ts.isJsxAttribute(p)&&!ts.isJsxSpreadAttribute(p);
   const controlled=uiNames.has(text)||uiMaps.test(text)||/^(msg\.text|r\.label|r\.note|item\.label|fill\(|n\(|refLabel\(|ACTION_LABEL\(|summary\()/.test(text)||human(text);
   if(attribute||child&&controlled)wrap(e);
  }
  ts.forEachChild(n,c=>visit(c,inComponent,inFormat));
 }
 visit(sf);
 edits.sort((a,b)=>b[0]-a[0]||b[1]-a[1]);
 for(const [start,end,value] of edits)source=source.slice(0,start)+value+source.slice(end);
 source=source.replace("'use client';","'use client';\nimport { useCmsLanguage } from '@/shared/cms-language';");
 fs.writeFileSync(dir+'/'+file,source);
}
