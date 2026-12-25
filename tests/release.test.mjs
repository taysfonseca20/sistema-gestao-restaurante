import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('o HTML, módulos e cache estático compartilham a versão do release',()=>{
 const html=read('index.html'),sw=read('sw.js');
 const version=html.match(/name="app-version" content="([^"]+)"/)?.[1];
 assert.ok(version);
 assert.ok(sw.includes("const VERSION='"+version+"'"));
 for(const path of ['js/app.js','css/app.css','css/temas.css','manifest.webmanifest'])assert.ok(html.includes(path+'?v='+version),path);
 for(const js of ['app','auth','cloud','importar']){
  for(const match of read('js/'+js+'.js').matchAll(/from '\.\/([^']+)'/g)){
   assert.ok(match[1].endsWith('?v='+version),match[1]);
   assert.ok(sw.includes('./js/'+match[1].split('?')[0]),match[1]);
  }
 }
 assert.ok(sw.includes("cache:'reload'"));
 assert.ok(sw.includes("cache:'no-store'"));
});
