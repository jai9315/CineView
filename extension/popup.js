/* Only the onboarding preference is stored, never layouts. */
const status=document.getElementById('status'),snapshot=document.getElementById('snapshot');
const openButton=document.getElementById('open'),pageTitle=document.getElementById('page-title'),pageDescription=document.getElementById('page-description'),indicator=document.getElementById('page-indicator'),guide=document.getElementById('guide');
chrome.storage.local.get({guideDismissed:false},v=>{guide.open=!v.guideDismissed;});
document.getElementById('dismiss-guide').addEventListener('click',()=>{chrome.storage.local.set({guideDismissed:true});guide.open=false;});
function describeTab(tab){
 let url;try{url=new URL(tab?.url || '');}catch{url=null;}
 if(url && window.CineViewRoutes.urlStringAllowed(url.href)){
  const site=window.CineViewRoutes.siteOf(url);pageTitle.textContent=site==='bookmyshow'?'BookMyShow seat map':site==='district'?'District seat map':'Test seat map';
  if(['localhost','127.0.0.1','[::1]'].includes(url.hostname))pageTitle.textContent='Local test seat map';
  pageDescription.textContent='Page type recognized. Open the viewer to scan the map; results still need verification.';indicator.className='indicator ready';openButton.disabled=false;return;
 }
 pageTitle.textContent='No supported seat map';indicator.className='indicator unsupported';openButton.disabled=true;
 const reason=window.CineViewRoutes.reasonFor(url);
 if(url && window.CineViewRoutes.isDistrictHost(url.hostname) && url.protocol!=='https:'){pageDescription.textContent='District integration requires an HTTPS seat-selection page.';return;}
 pageDescription.textContent=reason==='bookmyshow-listing'||reason==='district-listing'?'Open a seat-selection page on this site first.':'Open a BookMyShow or District seat-selection page. Other sites are not supported.';
}
chrome.tabs.query({active:true,currentWindow:true},tabs=>{if(chrome.runtime.lastError){pageTitle.textContent='Unable to inspect this tab';pageDescription.textContent='Return to a cinema seat map and reopen the extension.';return;}describeTab(tabs?.[0]);});
openButton.addEventListener('click',()=>{
 status.textContent='';
 chrome.tabs.query({active:true,currentWindow:true},tabs=>{
  if(chrome.runtime.lastError || !tabs[0] || !window.CineViewRoutes.urlStringAllowed(tabs[0].url)){status.textContent='Open a supported seat-layout page first.';return;}
  chrome.runtime.sendMessage({type:'CINEVIEW_OPEN_TAB_OVERLAY'},res=>{
   if(chrome.runtime.lastError || !res || !res.ok){status.textContent=(res && res.error) || 'Reload the booking tab, then try again.';return;}
   window.close();
  });
 });
});
document.getElementById('file').addEventListener('change',async e=>{try{const f=e.target.files[0];if(!f)return;if(f.size>150000)throw Error('Snapshot exceeds 150 KB.');snapshot.value=await f.text();status.textContent='';}catch(err){status.textContent=err.message;}});
document.getElementById('preview').addEventListener('click',()=>{try{
 const raw=snapshot.value.trim();if(raw.length>150000)throw Error('Snapshot exceeds 150 KB.');
 const data=JSON.parse(raw);if(!data || !Array.isArray(data.rows) || !Array.isArray(data.tiers))throw Error('Expected a CineView JSON layout with rows and tiers.');
 const u=new URL(chrome.runtime.getURL('viewer.html'));u.search='';u.hash='layout='+encodeURIComponent(JSON.stringify(data));
 if(u.href.length>300000)throw Error('Snapshot is too large.');
 chrome.tabs.create({url:u.href});status.textContent='Snapshot opened. It is not live inventory.';
}catch(e){status.textContent=e.message || 'Could not open snapshot.';}});
