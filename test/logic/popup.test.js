const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {JSDOM} = require('jsdom');
const ext = path.join(__dirname,'../../extension');
const source = name => fs.readFileSync(path.join(ext,name),'utf8');
const tick = () => new Promise(resolve=>setTimeout(resolve,0));
async function setup(url) {
 const dom = new JSDOM(source('popup.html'),{url:'https://extension.example/popup.html',runScripts:'outside-only'});
 const win=dom.window, sent=[], created=[], saved=[];
 win.chrome={runtime:{getURL:(name)=>'chrome-extension://abcdefghijklmnopabcdefghijklmnop/'+name,sendMessage:(msg,cb)=>{sent.push(msg);cb({ok:true});}},tabs:{query:(q,cb)=>cb([{id:7,url}]),create:details=>created.push(details)},storage:{sync:{get:(defaults,cb)=>cb(defaults),set:(value,cb)=>{saved.push(value);cb?.();}},local:{get:(defaults,cb)=>cb(defaults),set:()=>{}}}};
 win.eval(source('routes.js')); win.eval(source('popup.js')); await tick();
 return {win,sent,created,saved,close:()=>win.close()};
}
(async()=>{
 let p=await setup('https://in.bookmyshow.com/seat-layout/test');
 assert.equal(p.win.document.querySelector('#page-title').textContent,'BookMyShow seat map');
 assert.equal(p.win.document.querySelector('#open').disabled,false);
 p.win.document.querySelector('#open').click();await tick();assert.equal(p.sent[0].type,'CINEVIEW_OPEN_TAB_OVERLAY');p.close();
 p=await setup('http://district.in/seat-layout/test');
 assert.equal(p.win.document.querySelector('#open').disabled,true);
 assert.match(p.win.document.querySelector('#page-description').textContent,/HTTPS/);p.close();
 p=await setup('https://example.com/');
 assert.equal(p.win.document.querySelector('#open').disabled,true);
 p.win.document.querySelector('#snapshot').value=JSON.stringify({rows:[],tiers:[]});p.win.document.querySelector('#preview').click();await tick();assert.match(p.created[0].url,/^chrome-extension:\/\/abcdefghijklmnopabcdefghijklmnop\/viewer\.html#layout=/);p.close();
 console.log('popup: supported, unsupported, message, local snapshot preview passed');
})().catch(e=>{console.error(e);process.exitCode=1});
