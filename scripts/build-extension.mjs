import { build } from 'esbuild';
import postcss from 'postcss';
import tailwind from 'tailwindcss';
import autoprefixer from 'autoprefixer';
import { zipSync } from 'fflate';
import { readFile, writeFile, mkdir, copyFile, readdir } from 'node:fs/promises';
import { resolve, join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'build', 'extension');
const src = join(root, 'extension');
const manifest = JSON.parse(await readFile(join(src, 'manifest.json'), 'utf8'));
if (manifest.manifest_version !== 3 || !/^\d+(\.\d+){0,3}$/.test(manifest.version)) throw Error('Invalid MV3 manifest/version');
const files = ['manifest.json','background.js','routes.js','metadata.js','seatParser.js','bmsMapperEngine.js','bmsParser.js','bmsMapperHook.js','bmsCanvasHook.js','content.js','content.css','styles.css','popup.html','popup.css','popup.js','icons/icon16.png','icons/icon48.png','icons/icon128.png'];
const fonts = ['plex-sans-400.woff2','plex-sans-500.woff2','plex-sans-600.woff2','plex-sans-700.woff2','plex-mono-400.woff2','plex-mono-500.woff2','plex-mono-600.woff2'];
const generated = ['viewer.html','viewer.js','viewer.css','THIRD_PARTY_LICENSES.txt',...fonts.map(f=>'fonts/'+f)];
const all = [...files,...generated].sort();
// Never delete user data. Refuse to package an output directory with stale files.
async function existing(dir, prefix='') {
 try { const entries=await readdir(dir,{withFileTypes:true}); return (await Promise.all(entries.map(e=>e.isDirectory()?existing(join(dir,e.name),prefix+e.name+'/'):[prefix+e.name]))).flat(); }
 catch(e){if(e.code==='ENOENT') return []; throw e;}
}
const extras=(await existing(out)).filter(f=>!all.includes(f));
if(extras.length) throw Error('Unexpected files in build/extension; choose a clean build directory: '+extras.join(', '));
for (const f of files) { await mkdir(dirname(join(out,f)),{recursive:true}); await copyFile(join(src,f),join(out,f)); }
for (const f of fonts) { await mkdir(join(out,'fonts'),{recursive:true}); await copyFile(join(root,'public/fonts',f),join(out,'fonts',f)); }
await copyFile(join(root,'extension-viewer/viewer.html'),join(out,'viewer.html'));
const css=(await readFile(join(root,'src/app/globals.css'),'utf8')).replaceAll('url("/fonts/', 'url("fonts/');
const result=await postcss([tailwind({config:join(root,'tailwind.config.ts')}),autoprefixer]).process(css,{from:join(root,'src/app/globals.css')});
await writeFile(join(out,'viewer.css'),result.css);
const bundled = await build({metafile:true,entryPoints:[join(root,'extension-viewer/main.tsx')],outfile:join(out,'viewer.js'),bundle:true,platform:'browser',format:'iife',jsx:'automatic',target:['chrome110'],minify:true,legalComments:'inline',tsconfig:join(root,'tsconfig.json'),alias:{'next/dynamic':join(root,'extension-viewer/next-dynamic.js')},define:{'__CINEVIEW_STANDALONE__':'true','process.env.NODE_ENV':'"production"','process.env.NEXT_PUBLIC_CINEVIEW_TEST_TRACE':'""'}});
// Preserve the license notices for bundled libraries and the packaged font.
const packages=new Map();
for(const input of Object.keys(bundled.metafile.inputs)) {
 const absolute=resolve(root,input); if(!absolute.includes('/node_modules/') && !absolute.includes('\\node_modules\\')) continue;
 let dir=dirname(absolute);
 while(dir.startsWith(root) && dir!==root){
  try { const pkg=JSON.parse(await readFile(join(dir,'package.json'),'utf8')); if(pkg.name && pkg.version){packages.set(`${pkg.name}@${pkg.version}`,{dir,license:pkg.license||'not specified'}); break;} } catch(e){if(e.code!=='ENOENT')throw e;}
  dir=dirname(dir);
 }
}
let licenses='CineView standalone extension: third-party notices\n\nIBM Plex fonts:\n'+await readFile(join(root,'extension-viewer/IBM-PLEX-LICENSE.txt'),'utf8')+'\n';
for(const [name,pkg] of [...packages].sort(([a],[b])=>a.localeCompare(b))){
 const names=await readdir(pkg.dir); const filename=names.find(n=>/^(license|licence|copying)(\.md|\.txt)?$/i.test(n));
 licenses+=`\n--- ${name} (${pkg.license}) ---\n`;
 licenses+=filename ? await readFile(join(pkg.dir,filename),'utf8') : 'License text not found in installed package; review before store submission.';
 licenses+='\n';
}
await writeFile(join(out,'THIRD_PARTY_LICENSES.txt'),licenses);
const referenced=[manifest.background?.service_worker,manifest.action?.default_popup,...Object.values(manifest.icons||{}),...Object.values(manifest.action?.default_icon||{}),...manifest.content_scripts.flatMap(x=>[...(x.js||[]),...(x.css||[])]),...manifest.web_accessible_resources.flatMap(x=>x.resources)];
for(const f of referenced) if(!all.includes(f)) throw Error('Manifest references an unpackaged file: '+f);
if(!manifest.web_accessible_resources.some(x=>x.resources.includes('viewer.html'))) throw Error('Viewer must be web accessible to supported hosts');
const zip={};for(const f of all) zip[f]=[new Uint8Array(await readFile(join(out,f))),{mtime:new Date(1980,0,2)}];
const zipPath=join(root,'build',`CineView-3D-${manifest.version}.zip`);await writeFile(zipPath,zipSync(zip,{level:9}));
console.log('MV3 manifest and referenced files validated.');
console.log('Unpacked:',out); console.log('ZIP:',zipPath);
