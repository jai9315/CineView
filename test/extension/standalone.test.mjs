import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { createServer } from 'node:http';
import { resolve, join, extname } from 'node:path';
import { chromium } from '@playwright/test';
import { unzipSync, strFromU8 } from 'fflate';
const root=resolve('build/extension');
const manifest=JSON.parse(await readFile(join(root,'manifest.json'),'utf8'));
assert.equal(manifest.manifest_version,3);
assert.ok(manifest.web_accessible_resources.some(r=>r.resources.includes('viewer.html')));
assert.match(manifest.content_security_policy.extension_pages,/connect-src 'none'/);
assert.match(manifest.content_security_policy.extension_pages,/frame-src 'none'/);
assert.match(manifest.content_security_policy.extension_pages,/media-src blob:/);
const content=await readFile(join(root,'content.js'),'utf8');
const popup=await readFile(join(root,'popup.js'),'utf8');
const viewer=await readFile(join(root,'viewer.js'),'utf8');
assert.match(content,/chrome\.runtime\.getURL\("viewer\.html"\)/);
assert.match(popup,/chrome\.runtime\.getURL\('viewer\.html'\)/);
assert.doesNotMatch(viewer,/localhost:3000|\/api\/trailer/);
assert.doesNotMatch(content+popup,/localhost:3000/);
const html=await readFile(join(root,'viewer.html'),'utf8');
assert.match(html,/<script src="viewer\.js"><\/script>/);
assert.doesNotMatch(html,/<script[^>]+https?:/);
const zip=unzipSync(new Uint8Array(await readFile(resolve(`build/CineView-3D-${manifest.version}.zip`))));
assert.equal(strFromU8(zip['manifest.json']),await readFile(join(root,'manifest.json'),'utf8'));
assert.ok(!Object.keys(zip).some(p=>p.startsWith('.env') || p.includes('node_modules/') || p.includes('/test/')));
console.log('Package: MV3, local viewer, offline CSP, no trailer endpoint, ZIP contents passed.');
// This is a browser-level test of the packaged viewer, NOT an installed-extension
// or Chrome Web Store acceptance test. The temporary server serves static files only.
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.woff2':'font/woff2'};
const server=createServer(async(req,res)=>{try{const url=new URL(req.url,'http://localhost');if(url.pathname==='/host-test'){res.writeHead(200,{'content-type':'text/html'});res.end('<!doctype html><title>Synthetic host</title>');return;}const p=resolve(root,'.'+url.pathname);if(!p.startsWith(root+'/'))throw Error('bad path');const data=await readFile(p);res.writeHead(200,{'content-type':mime[extname(p)]||'application/octet-stream',...(url.pathname==='/viewer.html'?{'content-security-policy':manifest.content_security_policy.extension_pages}:{})});res.end(data);}catch{res.writeHead(404);res.end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base=`http://localhost:${server.address().port}`;
let browser;
try {
 browser=await chromium.launch({headless:true,...(process.env.CINEVIEW_BROWSER_EXECUTABLE?{executablePath:process.env.CINEVIEW_BROWSER_EXECUTABLE}:{}),args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const fixture=await readFile(resolve('test/fixtures/media/synthetic-vp8.webm'));
 // Independent browser decoding, without the viewer or a network URL.
 const baseline=await browser.newPage();
 const playable=await baseline.evaluate(async bytes=>{
  const video=document.createElement('video');video.muted=true;
  const url=URL.createObjectURL(new Blob([new Uint8Array(bytes)],{type:'video/webm'}));
  video.src=url;
  try { await video.play(); await new Promise((resolve,reject)=>{const end=Date.now()+10000;const timer=setInterval(()=>{if(video.currentTime>0.1){clearInterval(timer);resolve();}else if(video.error || Date.now()>end){clearInterval(timer);reject(Error(video.error?.message||'media timeout'));}},50);});return {time:video.currentTime,width:video.videoWidth,height:video.videoHeight}; }
  finally {video.pause();URL.revokeObjectURL(url);}
 },Array.from(fixture));
 assert.ok(playable.time>0 && playable.width===96 && playable.height===54);
 await baseline.close();
 const page=await browser.newPage({viewport:{width:1000,height:700}});page.setDefaultTimeout(120000);
 await page.addInitScript(()=>{const create=document.createElement.bind(document);document.createElement=function(name,...args){const element=create(name,...args);if(String(name).toLowerCase()==='video')window.__cvVideo=element;return element;};});
 const external=[], errors=[];
 page.on('pageerror',e=>errors.push(String(e)));
 await page.route('**/*',route=>{const u=route.request().url();if(!u.startsWith(base+'/')){external.push(u);return route.abort();}return route.continue();});
 await page.goto(base+'/viewer.html');
 await page.getByRole('button',{name:'2D Map'}).waitFor({timeout:120000});
 await page.locator('canvas').first().waitFor({timeout:120000});
 assert.equal(await page.locator('canvas').first().evaluate(c=>Boolean(c.getContext('webgl2') || c.getContext('webgl'))),true,'Three.js must create a WebGL context');
 await page.getByRole('button',{name:'2D Map'}).click();
 await page.getByRole('region',{name:'2D seat map'}).waitFor();
 const seat=page.locator('[aria-label^="Seat "][aria-pressed="false"]:not([disabled])').first();
 const seatHandle=await seat.elementHandle(); assert.ok(seatHandle); await seatHandle.click();
 await page.waitForFunction(el=>el.getAttribute('aria-pressed')==='true',seatHandle,{timeout:10000});
 await page.getByRole('button',{name:'Details & tools'}).click();
 await page.getByRole('tab',{name:'Finder'}).click();
 await page.getByRole('button',{name:'Best Overall'}).click();
 await page.locator('#viewer-tools').getByText(/quality/i).waitFor();
 await page.getByRole('button',{name:'3D Stage'}).click();
 await page.getByRole('tab',{name:'Trailer'}).click();
 assert.match(await page.getByText('No trailer selected').textContent(),/No trailer selected/);
 // Fixed, synthetic VP8/WebM fixture is verified independently above.
 await page.getByLabel('Choose local video').setInputFiles({name:'synthetic-test.webm',mimeType:'video/webm',buffer:fixture});
 await page.getByText('Local video loaded').waitFor({timeout:60000});
 await page.waitForFunction(()=>window.__cvVideo && window.__cvVideo.currentTime>0,null,{timeout:60000});
 await page.getByRole('button',{name:'Clear video'}).click();
 await page.getByText('No trailer selected').waitFor();
 // A file claiming to be WebM but containing invalid bytes must fall back
 // gracefully instead of displaying fabricated footage.
 await page.getByLabel('Choose local video').setInputFiles({name:'unsupported.webm',mimeType:'video/webm',buffer:Buffer.from('not a video')});
 await page.getByText('Video unavailable or unsupported; choose another local file').waitFor({timeout:60000});
 await page.getByRole('button',{name:'Clear video'}).click();
 await page.getByText('No trailer selected').waitFor();
 assert.equal(external.length,0,'Viewer attempted external request: '+external.join(', '));
 assert.equal(errors.length,0,'Viewer page errors: '+errors.join(', '));
 console.log('Packaged viewer browser smoke: synthetic seat engine, WebGL, selection, recommendation and local video playback passed without external requests.');
 // Exercise the real viewer bridge with synthetic host data. This is not an
 // installed content-script test and does not authenticate page-world data.
 await page.goto(base+'/host-test');
 await page.evaluate(origin=>{
   window.__cvMessages=[];
   window.addEventListener('message',e=>window.__cvMessages.push(e.data));
   const f=document.createElement('iframe');f.id='viewer';f.src='/viewer.html?parentOrigin='+encodeURIComponent(origin);document.body.appendChild(f);
 },base);
 await page.waitForFunction(()=>window.__cvMessages.some(m=>m.type==='CINEVIEW_EMBED_READY'),null,{timeout:120000});
 const payload={movieTitle:'Synthetic test',theatreInfo:'Fixture only',screenPosition:'bottom',tiers:[{name:'Test',price:0,rowLabels:['A','B']}],rows:['A','B'].map((row,i)=>({rowLabel:row,rowIndex:i,hasCrossAisleBefore:false,tierName:'Test',price:0,seats:[0,1,2].map(n=>({id:`${row}-${n+1}`,label:String(n+1),colIndex:n,status:n===2?'booked':'available',domKey:`fixture-${row}-${n+1}`}))}))};
 await page.evaluate(({payload,origin})=>document.querySelector('#viewer').contentWindow.postMessage({type:'CINEVIEW_LOAD_LAYOUT',payload},origin),{payload,origin:base});
 await page.waitForFunction(()=>window.__cvMessages.some(m=>m.type==='CINEVIEW_ACK'),null,{timeout:120000});
 await page.frameLocator('#viewer').getByRole('button',{name:'2D Map'}).waitFor({timeout:120000});
 assert.equal(external.length,0,'Host/viewer attempted external request: '+external.join(', '));
 assert.equal(errors.length,0,'Host/viewer page errors: '+errors.join(', '));
 console.log('Synthetic parent bridge: viewer readiness, seat-map delivery and acknowledgment passed.');
} finally { if(browser)await browser.close(); await new Promise(r=>server.close(r)); }
