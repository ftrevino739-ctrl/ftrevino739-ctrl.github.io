(() => {
'use strict';
const $ = (selector, root=document) => root.querySelector(selector);
const $$ = (selector, root=document) => [...root.querySelectorAll(selector)];
const state = { page:'overview', apps:[], loaded:false, loading:false, visible:60, signedFile:null, searchTimer:0, certificates:[], certificatesLoaded:false, certificatesLoading:false, certificateFilter:'all', selectedApp:null, sourceFilter:'all' };
const pages = ['overview','library','installs','checker','p12crack','certificates','dns','help','signer','settings'];
const titles = {overview:'Overview',library:'IPA Library',installs:'Direct Installs',checker:'Certificate Checker',p12crack:'P12 Cracker',certificates:'Certificates',dns:'DNS',help:'Guides & Help',signer:'IPA Signer',settings:'Settings'};
const sidebar = $('#sidebar');
const mobileMenu = $('#mobile-menu');
const sidebarBackdrop = $('#sidebar-backdrop');

function navigate(page) {
 if (!pages.includes(page)) page='overview';
 state.page=page;
 sidebar.classList.add('compact');
 $('.nav-link').forEach(link=>{const label=link.dataset.page?(titles[link.dataset.page]||link.textContent.trim()):link.textContent.trim();link.title=label;link.setAttribute('aria-label',label);const active=link.dataset.page===page;link.classList.toggle('active',active);if(active)link.setAttribute('aria-current','page');else link.removeAttribute('aria-current');});
 $$('[data-page-view]').forEach(section=>section.classList.toggle('active',section.dataset.pageView===page));
 $('#page-title').textContent=titles[page];
 sidebar.classList.remove('open');
 if(sidebarBackdrop)sidebarBackdrop.hidden=true;
 mobileMenu?.setAttribute('aria-expanded','false');
 if(page==='library' && !state.loaded && !state.loading) loadLibrary();
 if(page==='certificates' && !state.certificatesLoaded && !state.certificatesLoading) loadCertificates(state.certificateFilter);
 window.scrollTo({top:0,behavior:'smooth'});
}
function routeFromHash(){navigate((location.hash||'#overview').slice(1));}
document.addEventListener('click',event=>{
 const link=event.target.closest?.('a[href^="#"]');
 if(!link)return;
 const href=link.getAttribute('href')||'';
 const page=link.dataset.page||href.slice(1);
 if(!pages.includes(page))return;
 event.preventDefault();
 if(location.hash!=='#'+page)history.pushState({page},'','#'+page);
 navigate(page);
},true);
window.addEventListener('hashchange',routeFromHash);
window.addEventListener('popstate',routeFromHash);
mobileMenu?.addEventListener('click',()=>{
 const open=sidebar.classList.toggle('open');
 sidebar.classList.toggle('compact',!open);
 mobileMenu.setAttribute('aria-expanded',String(open));
 if(sidebarBackdrop)sidebarBackdrop.hidden=!open;
});
sidebarBackdrop?.addEventListener('click',()=>{
 sidebar.classList.remove('open');
 sidebar.classList.add('compact');
 sidebarBackdrop.hidden=true;
 mobileMenu?.setAttribute('aria-expanded','false');
});
document.addEventListener('keydown',event=>{
 if(event.key==='Escape'){sidebar.classList.remove('open');sidebar.classList.add('compact');if(sidebarBackdrop)sidebarBackdrop.hidden=true;mobileMenu?.setAttribute('aria-expanded','false');}
 if((event.metaKey||event.ctrlKey)&&event.key.toLowerCase()==='k'&&state.page==='library'){event.preventDefault();$('#ipa-search')?.focus();}
});


const signerEndpoint=String(window.ISIGN_SIGNER_ENDPOINT||'').trim();
const verifyEndpoint='https://sideloading.net/api/certchecker/checkCert';
$('#signer-endpoint-label').textContent=signerEndpoint||'Not configured';
$('#verify-endpoint-label').textContent=verifyEndpoint;
$('#signer-setting-state').textContent=signerEndpoint?'CONFIGURED':'MISSING';
$('#verify-setting-state').textContent='PUBLIC API';
$('#signer-connection').textContent=signerEndpoint?'CONNECTED':'OFFLINE';
$('#signer-status-title').textContent=signerEndpoint?'Signing service configured':'Server not configured';
$('#signer-status-detail').textContent=signerEndpoint?'Select your files to begin.':'Set the signer endpoint in signer-config.js.';
$('#overview-catalog-status').textContent='Ready to connect';
const escapeHTML=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const bytesLabel=value=>{const n=Number(value)||0;if(!n)return 'Size n/a';return n>=1073741824?(n/1073741824).toFixed(1)+' GB':Math.max(1,Math.round(n/1048576))+' MB';};
const catalogFeeds=[
 {name:'IPARR Community Index · 18,893 apps / 128 sources',url:'https://iparr.amirulandalib.eu.org/repo.lite.json'},
 {name:'IPARR full catalog',url:'https://iparr.amirulandalib.eu.org/repo.json'}
];
const fallbackFeeds=[
 {name:"Alan’s Gigantic Repo",url:'https://fastsign.dev/repo.json'},
 {name:'Alan’s Gigantic Repo mirror',url:'https://raw.githubusercontent.com/R0GUEEE/sidestore-sources/main/sources/fastsign.json'},
 {name:'AppTesters IPA Repo',url:'https://repository.apptesters.org'},
 {name:'IPAOMTK Apps',url:'https://raw.githubusercontent.com/drphe/KhoIPA/main/upload/ipaomtk.json'}
];
function safeSourceURL(value){
 try{const url=new URL(String(value||''));return url.protocol==='https:'?url.href:'';}catch{return '';}
}
function normalizeApp(app){
 const versions=Array.isArray(app.versions)?app.versions:[];
 const version=versions[0]||{};
 const download=safeSourceURL(version.downloadURL||version.downloadUrl||app.downloadURL||app.downloadUrl||app.ipaURL||app.ipaUrl||'');
 const sourceName=app.sourceName||app.source||app.repository||'Community repository';
 const description=app.localizedDescription||app.description||version.localizedDescription||app.subtitle||'';
 const name=app.name||app.bundleIdentifier||'Unnamed app';
 const developer=app.developerName||app.artistName||app.developer||'';
 const bundle=app.bundleIdentifier||app.bundleId||'';
 const category=app.category||app.categoryName||'';
 const date=version.date||app.versionDate||app.date||'';
 return {
  name,developer,bundle,subtitle:app.subtitle||'',description,
  icon:safeSourceURL(app.iconURL||app.iconUrl||app.icon||''),
  version:version.version||app.version||'',
  date,download,size:version.size||app.size||0,
  minOS:version.minOSVersion||app.minOSVersion||'',
  category,sourceName,
  searchText:[name,developer,bundle,app.subtitle,description,category,sourceName].join(' ').toLowerCase(),
  versions
 };}
async function readRepo(url){
 const response=await fetch(url,{mode:'cors',credentials:'omit',cache:'no-cache'});
 if(!response.ok)throw new Error('HTTP '+response.status);
 const data=await response.json();
 const apps=Array.isArray(data)?data:(Array.isArray(data.apps)?data.apps:[]);
 if(!apps.length)throw new Error('Repository returned no apps');
 return apps;
}
async function fetchCatalog(){
 let lastError=null;
 try{
  const apps=await readRepo(catalogFeeds[0].url);
  return {apps:apps.map(normalizeApp),label:catalogFeeds[0].name};
 }catch(error){lastError=error;}
 let merged=[],seen=new Set(),usedFallback=[];
 try{
  const lite=await readRepo(catalogFeeds[1].url);
  for(const raw of lite){
   const app=normalizeApp(raw);
   const key=[app.bundle||app.name,app.sourceName,app.version].join('|').toLowerCase();
   if(!seen.has(key)){seen.add(key);merged.push(app);}
  }
 }catch(error){lastError=error;}
 const results=await Promise.allSettled(fallbackFeeds.map(async feed=>({feed,apps:await readRepo(feed.url)})));
 for(const result of results){
  if(result.status!=='fulfilled')continue;
  const {feed,apps}=result.value;usedFallback.push(feed.name);
  for(const raw of apps){
   const app=normalizeApp({...raw,sourceName:raw.sourceName||feed.name});
   const key=[app.bundle||app.name,app.sourceName,app.version].join('|').toLowerCase();
   if(!seen.has(key)){seen.add(key);merged.push(app);}
  }
 }
 if(merged.length)return {apps:merged,label:usedFallback.length?'IPARR latest + '+usedFallback.length+' direct source feeds':'IPARR latest catalog'};
 throw lastError||new Error('No app repositories could be reached');
}
function populateSourceFilter(){
 const select=$('#ipa-source-filter');
 if(!select)return;
 const sources=[...new Set(state.apps.map(app=>app.sourceName).filter(Boolean))].sort((a,b)=>a.localeCompare(b));
 select.innerHTML='<option value="all">All sources ('+state.apps.length.toLocaleString()+')</option>'+sources.map(source=>'<option value="'+escapeHTML(source)+'">'+escapeHTML(source)+'</option>').join('');
 select.value=state.sourceFilter;
}
async function loadLibrary(){
 if(state.loading||state.loaded)return;
 state.loading=true;
 $('#catalog-status').textContent='Connecting to the merged app catalog…';
 $('#catalog-source-status').textContent='Loading repositories';
 $('#overview-catalog-status').textContent='Loading…';
 $('#catalog-results').innerHTML='<div class="empty-state loading-state"><span class="loader"></span><b>Loading app catalog</b><span>Fetching the full repository index. This may take a moment on mobile.</span></div>';
 try{
  const catalog=await fetchCatalog();
  state.apps=catalog.apps;
  state.loaded=true;
  state.visible=60;
  populateSourceFilter();
  $('#library-count').textContent=state.apps.length.toLocaleString();
  $('#catalog-source-status').textContent=state.apps.length.toLocaleString()+' listings · '+catalog.label;
  $('#overview-catalog-status').textContent=state.apps.length.toLocaleString()+' apps available';
  renderLibrary();
 }catch(error){
  $('#catalog-status').textContent='Could not connect to the app catalog.';
  $('#catalog-source-status').textContent='Source unavailable';
  $('#overview-catalog-status').textContent='Connection unavailable';
  $('#catalog-results').innerHTML='<div class="empty-state"><b>App catalog unavailable</b><span>'+escapeHTML(error.message||'The repositories may be temporarily unavailable or block browser access.')+'</span><a class="text-link" href="https://iparr.amirulandalib.eu.org/" target="_blank" rel="noopener noreferrer">Open IPARR directly</a></div>';
 }finally{state.loading=false;}
}
function renderLibrary(){
 const term=($('#ipa-search')?.value||'').trim().toLowerCase();
 const sort=$('#ipa-sort')?.value||'recent';
 state.sourceFilter=$('#ipa-source-filter')?.value||state.sourceFilter||'all';
 let found=state.apps.filter(app=>
  (state.sourceFilter==='all'||app.sourceName===state.sourceFilter) &&
  (!term||app.searchText.includes(term)||app.bundle.toLowerCase().includes(term))
 );
 if(sort==='name')found.sort((a,b)=>a.name.localeCompare(b.name));
 else found.sort((a,b)=>(Date.parse(b.date)||0)-(Date.parse(a.date)||0));
 const visible=found.slice(0,state.visible);
 $('#catalog-status').textContent=found.length.toLocaleString()+' matching apps';
 $('#catalog-results').innerHTML=visible.length?visible.map(app=>{
  const index=state.apps.indexOf(app);
  const icon=app.icon?'<img class="app-icon" src="'+escapeHTML(app.icon)+'" alt="" loading="lazy" referrerpolicy="no-referrer">':'<span class="app-icon app-icon-fallback">'+escapeHTML((app.name[0]||'A').toUpperCase())+'</span>';
  return '<article class="app-row app-card" role="button" tabindex="0" data-app-index="'+index+'" aria-label="Open app listing for '+escapeHTML(app.name)+'">'+icon+'<div class="app-main"><div class="app-title-line"><h3>'+escapeHTML(app.name)+'</h3><span class="app-version">'+(app.version?'v'+escapeHTML(app.version):'Version n/a')+'</span></div><p>'+escapeHTML(app.subtitle||app.developer||app.description||app.bundle||'iOS app')+'</p><div class="app-subline"><span class="app-source-label">'+escapeHTML(app.sourceName)+'</span><span>'+bytesLabel(app.size)+'</span></div></div></article>';
 }).join(''):'<div class="empty-state"><b>No apps found</b><span>Try a different app name or repository.</span></div>';
 $('#load-more').hidden=found.length<=state.visible;
 $('#load-more').textContent='Load more · '+Math.min(60,found.length-state.visible);
}
function openAppDetails(index){
 const app=state.apps[index];
 if(!app)return;
 state.selectedApp=app;
 const icon=$('#app-detail-icon');
 icon.src=app.icon||'';
 icon.alt=app.name+' app icon';
 icon.hidden=!app.icon;
 $('#app-detail-source').textContent=app.sourceName||'Community repository';
 $('#app-detail-title').textContent=app.name;
 $('#app-detail-developer').textContent=app.developer||app.bundle||'iOS app';
 $('#app-detail-version').textContent=app.version||'Not specified';
 $('#app-detail-size').textContent=bytesLabel(app.size);
 $('#app-detail-ios').textContent=app.minOS||'Not specified';
 $('#app-detail-description').textContent=app.description||app.subtitle||'No description was supplied by this repository.';
 $('#app-detail-bundle').textContent=app.bundle?'Bundle ID · '+app.bundle:'';
 $('#app-detail-status').textContent=app.download?'Choose Install to send the IPA to IPA Signer, or Download to save the file.':'This listing does not include a direct IPA download.';
 $('#app-detail-install').disabled=!app.download;
 $('#app-detail-download').disabled=!app.download;
 $('#app-detail-backdrop').hidden=false;
 document.body.classList.add('app-detail-open');
 $('#close-app-detail').focus();
}
function closeAppDetails(){
 const modal=$('#app-detail-backdrop');
 if(modal)modal.hidden=true;
 document.body.classList.remove('app-detail-open');
 state.selectedApp=null;
}
function safeFilename(app){
 const base=(app.name||'iSign-app').replace(/[^a-z0-9._-]+/gi,'-').replace(/^-+|-+$/g,'').slice(0,70)||'iSign-app';
 return base+(app.version?'-'+app.version.replace(/[^a-z0-9._-]+/gi,'-'):'')+'.ipa';
}
function directDownload(app){
 if(!app?.download)return;
 const link=document.createElement('a');
 link.href=app.download;
 link.target='_blank';
 link.rel='noopener noreferrer';
 link.download=safeFilename(app);
 document.body.appendChild(link);link.click();link.remove();
}
async function downloadSelectedApp(){
 const app=state.selectedApp;
 if(!app?.download)return;
 const button=$('#app-detail-download'),status=$('#app-detail-status');
 button.disabled=true;button.textContent='Preparing…';status.textContent='Preparing IPA download…';
 try{
  const response=await fetch(app.download,{mode:'cors',credentials:'omit'});
  if(!response.ok)throw new Error('Download returned HTTP '+response.status);
  const blob=await response.blob();
  if(!blob.size)throw new Error('The source returned an empty file.');
  const url=URL.createObjectURL(blob),link=document.createElement('a');
  link.href=url;link.download=safeFilename(app);document.body.appendChild(link);link.click();link.remove();
  setTimeout(()=>URL.revokeObjectURL(url),60000);
  status.textContent='Download started: '+safeFilename(app);
 }catch(error){
  directDownload(app);
  status.textContent='Opened the source download. If Safari previews the file, use Share → Save to Files.';
 }finally{button.disabled=false;button.textContent='Download';}
}
async function installSelectedApp(){
 const app=state.selectedApp;
 if(!app?.download)return;
 const button=$('#app-detail-install'),status=$('#app-detail-status');
 button.disabled=true;button.textContent='Loading IPA…';status.textContent='Fetching the IPA and preparing IPA Signer…';
 try{
  const response=await fetch(app.download,{mode:'cors',credentials:'omit'});
  if(!response.ok)throw new Error('The source returned HTTP '+response.status);
  const blob=await response.blob();
  if(!blob.size)throw new Error('The source returned an empty file.');
  const file=new File([blob],safeFilename(app),{type:'application/octet-stream'});
  if(typeof DataTransfer==='undefined')throw new Error('This browser cannot transfer the IPA directly to the file picker.');
  const transfer=new DataTransfer();transfer.items.add(file);
  const input=$('#ipa-file');input.files=transfer.files;
  input.dispatchEvent(new Event('change',{bubbles:true}));
  closeAppDetails();
  navigate('signer');
  $('#signer-status-title').textContent='IPA ready to sign';
  $('#signer-status-detail').textContent=file.name+' is loaded. Add your certificate and provisioning profile.';
  $('#signer-note').textContent='IPA imported from '+(app.sourceName||'the app catalog')+'. Complete the certificate and profile fields to sign.';
 }catch(error){
  status.textContent='This source blocks direct transfer to IPA Signer. Use Download first, then choose the saved IPA in the Signer section. ('+(error.message||'Transfer failed')+')';
  button.disabled=false;button.textContent='Install';
 }
}
$('#catalog-results')?.addEventListener('click',event=>{
 const card=event.target.closest?.('[data-app-index]');
 if(card)openAppDetails(Number(card.dataset.appIndex));
});
$('#catalog-results')?.addEventListener('keydown',event=>{
 if((event.key==='Enter'||event.key===' ')&&event.target.matches?.('[data-app-index]')){
  event.preventDefault();openAppDetails(Number(event.target.dataset.appIndex));
 }
});
$('#close-app-detail')?.addEventListener('click',closeAppDetails);
$('#app-detail-backdrop')?.addEventListener('click',event=>{if(event.target.id==='app-detail-backdrop')closeAppDetails();});
$('#app-detail-download')?.addEventListener('click',downloadSelectedApp);
$('#app-detail-install')?.addEventListener('click',installSelectedApp);
document.addEventListener('keydown',event=>{if(event.key==='Escape'&&!$('#app-detail-backdrop')?.hidden)closeAppDetails();});
$('#ipa-search')?.addEventListener('input',()=>{clearTimeout(state.searchTimer);state.searchTimer=setTimeout(()=>{state.visible=60;renderLibrary();},160);});
$('#ipa-sort')?.addEventListener('change',()=>{state.visible=60;renderLibrary();});
$('#ipa-source-filter')?.addEventListener('change',()=>{state.visible=60;renderLibrary();});
$('#load-more')?.addEventListener('click',()=>{state.visible+=60;renderLibrary();});


const CERT_API='https://sideloading.net/api/certificates/list/';
function certDate(value){const d=new Date(value);return Number.isNaN(d.getTime())?'Unknown':d.toLocaleDateString(undefined,{year:'numeric',month:'short',day:'numeric'});}
function renderCertificates(){
 const term=($('#certificate-search')?.value||'').toLowerCase().trim();
 const rows=state.certificates.filter(item=>!term||[item.name,item.nickname,item.folder_name,item.status].join(' ').toLowerCase().includes(term));
 $('#cert-total').textContent=state.certificates.length.toLocaleString();
 $('#cert-signed').textContent=state.certificates.filter(x=>String(x.status).toLowerCase().includes('signed')).length.toLocaleString();
 $('#cert-revoked').textContent=state.certificates.filter(x=>String(x.status).toLowerCase().includes('revoked')).length.toLocaleString();
 $('#certificate-list').innerHTML=rows.length?rows.map(item=>{
 const status=String(item.status||'Unknown'),revoked=status.toLowerCase().includes('revoked'),signed=status.toLowerCase().includes('signed');
 return '<article class="certificate-row"><div class="certificate-name"><b>'+escapeHTML(item.nickname||item.name||'Unnamed certificate')+'</b><span>'+escapeHTML(item.folder_name||item.name||'Public record')+'</span></div><span class="certificate-state '+(revoked?'revoked':signed?'signed':'unknown')+'">'+escapeHTML(status.replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}]/gu,'').trim())+'</span><time>'+escapeHTML(certDate(item.valid_to))+'</time></article>';
 }).join(''):'<div class="empty-state"><b>No matching records</b><span>Try another search or status filter.</span></div>';
}
async function loadCertificates(filter='all'){
 if(state.certificatesLoading)return;
 state.certificatesLoading=true;state.certificateFilter=filter;
 $('#certificate-list').innerHTML='<div class="empty-state"><span class="loader"></span><b>Loading certificate records</b></div>';
 $$('.filter-tab').forEach(btn=>btn.classList.toggle('active',btn.dataset.certFilter===filter));
 try{
 const response=await fetch(CERT_API+encodeURIComponent(filter),{mode:'cors',credentials:'omit'});
 if(!response.ok)throw new Error('Certificate API returned '+response.status);
 const data=await response.json();
 if(!Array.isArray(data))throw new Error('Unexpected certificate response');
 state.certificates=data;state.certificatesLoaded=true;renderCertificates();
 }catch(error){
 $('#certificate-list').innerHTML='<div class="empty-state"><b>Certificate records unavailable</b><span>'+escapeHTML(error.message||'Could not load public data.')+'</span><a class="text-link" href="https://sideloading.net/" target="_blank" rel="noopener noreferrer">Open source website</a></div>';
 }finally{state.certificatesLoading=false;}
}
$$('[data-cert-filter]').forEach(button=>button.addEventListener('click',()=>loadCertificates(button.dataset.certFilter)));
$('#certificate-search')?.addEventListener('input',renderCertificates);

function attachFile(inputId,metaId){
 const input=$('#'+inputId),meta=$('#'+metaId);
 input?.addEventListener('change',()=>{const file=input.files?.[0];if(meta)meta.textContent=file?file.name+' · '+bytesLabel(file.size):'Choose file';});
}
attachFile('cert-file','cert-meta');attachFile('profile-file','profile-meta');
attachFile('crack-p12-file','crack-p12-meta');attachFile('crack-wordlist-file','crack-wordlist-meta');
attachFile('ipa-file','ipa-meta');attachFile('sign-cert-file','sign-cert-meta');attachFile('sign-profile-file','sign-profile-meta');

const report=$('#certificate-report');
const safeRow=(label,value)=>'<div class="report-row"><span>'+escapeHTML(label)+'</span><b>'+escapeHTML(value??'Unavailable')+'</b></div>';
function renderSideloadingReport(data){
 const certificates=Array.isArray(data.certificates)?data.certificates:[];
 const profile=data.provisioning_profile||null;
 const firstStatus=String(certificates[0]?.Status||'').toLowerCase();
 const status=firstStatus.includes('revok')?'revoked':firstStatus.includes('expir')?'expired':firstStatus.includes('sign')||firstStatus.includes('valid')?'valid':'unverified';
 const statusLabel={valid:'VALID',revoked:'REVOKED',expired:'EXPIRED',unverified:'NOT VERIFIED'}[status];
 const certMarkup=certificates.map((cert,index)=>
  '<section class="report-certificate"><strong>Certificate '+(index+1)+'</strong>'+
  safeRow('Common name',cert['Common Name']||'Unnamed identity')+
  safeRow('Certificate type',cert['Certificate Type'])+
  safeRow('Organization',cert.Organization)+
  safeRow('Team ID',cert['Team ID'])+
  safeRow('Serial number',cert['Serial Number'])+
  safeRow('Status',cert.Status||'Unverified')+
  safeRow('Valid from',cert['Valid From'])+
  safeRow('Valid to',cert['Valid To'])+
  safeRow('SHA-256',cert.SHA256)+'</section>'
 ).join('');
 const profileMarkup=profile?'<section class="report-certificate"><strong>Provisioning profile</strong>'+
  safeRow('Team',profile['Team Name'])+
  safeRow('Profile name',profile.Name)+
  safeRow('App ID',profile['App ID Name'])+
  safeRow('UUID',profile.UUID)+
  safeRow('Valid from',profile['Valid From'])+
  safeRow('Valid to',profile['Valid To'])+
  safeRow('Platforms',Array.isArray(profile.Platforms)?profile.Platforms.join(', '):profile.Platforms)+
  safeRow('All devices',String(profile['Provisions All Devices']??'Unavailable'))+'</section>':'';
 $('#certificate-empty').hidden=true;
 report.hidden=false;
 report.dataset.status=status;
 report.innerHTML='<div class="report-status"><span class="status-dot"></span><strong>'+statusLabel+'</strong><small>Checked '+new Date().toLocaleString()+'</small></div>'+
  (certMarkup||'<div class="empty-state"><b>No certificate details were returned</b></div>')+profileMarkup+
  '<p class="report-note">Results returned by Sideloading.net. Review the status and validity dates before using a certificate.</p>';
}
$('#verify-certificate')?.addEventListener('click',async()=>{
 const cert=$('#cert-file').files?.[0],profile=$('#profile-file').files?.[0],password=$('#cert-password').value,button=$('#verify-certificate');
 const empty=$('#certificate-empty');
 if(!cert&&!profile){empty.hidden=false;empty.innerHTML='<b>Choose a file</b><span>Select a P12/PFX certificate, a MobileProvision profile, or both.</span>';return;}
 const form=new FormData();
 if(cert){form.append('p12',cert);form.append('password',password);}
 if(profile)form.append('mobileprovision',profile);
 button.disabled=true;button.textContent='Checking…';
 empty.hidden=false;empty.innerHTML='<span class="loader"></span><b>Checking certificate</b><span>Sending the selected files to Sideloading.net for verification.</span>';
 report.hidden=true;
 try{
  const response=await fetch(verifyEndpoint,{method:'POST',body:form});
  let data={};try{data=await response.json();}catch{}
  if(!response.ok)throw new Error(data.error||data.message||'Certificate API returned HTTP '+response.status+'.');
  if(data.error||data.success===false)throw new Error(data.error||data.message||'Certificate check failed.');
  renderSideloadingReport(data);
 }catch(error){
  empty.hidden=false;
  empty.innerHTML='<b>Verification failed</b><span>'+escapeHTML(error.message||'Could not reach Sideloading.net. Check the connection and try again.')+'</span>';
 }finally{button.disabled=false;button.textContent='Check certificate';}
});

// P12 password recovery uses the published Sideloading.net API.
const crackMode=$('#crack-wordlist-mode');
const crackFileWrap=$('#crack-wordlist-file-wrap');
const crackTextWrap=$('#crack-wordlist-text-wrap');
function updateCrackMode(){
 const mode=crackMode?.value||'default';
 if(crackFileWrap)crackFileWrap.hidden=mode!=='custom_file';
 if(crackTextWrap)crackTextWrap.hidden=mode!=='custom_text';
}
crackMode?.addEventListener('change',updateCrackMode);
updateCrackMode();
attachFile('crack-p12-file','crack-p12-meta');
attachFile('crack-wordlist-file','crack-wordlist-meta');
$('#crack-p12-button')?.addEventListener('click',async()=>{
 const p12=$('#crack-p12-file')?.files?.[0],mode=crackMode?.value||'default';
 const listFile=$('#crack-wordlist-file')?.files?.[0],listText=$('#crack-wordlist-text')?.value||'';
 const button=$('#crack-p12-button'),result=$('#crack-p12-result');
 if(!p12){result.textContent='Choose a P12/PFX file first.';return;}
 if(mode==='custom_file'&&!listFile){result.textContent='Choose a custom wordlist file.';return;}
 if(mode==='custom_text'&&!listText.trim()){result.textContent='Enter at least one password candidate.';return;}
 const form=new FormData();
 form.append('p12file',p12);form.append('wordlist_mode',mode);
 if(mode==='custom_file')form.append('wordlist_file',listFile);
 if(mode==='custom_text')form.append('wordlist_text',listText);
 button.disabled=true;button.textContent='Processing…';result.textContent='Uploading P12 for processing…';
 try{
  const response=await fetch('https://sideloading.net/api/crackp12/crack',{method:'POST',body:form});
  let data={};try{data=await response.json();}catch{}
  if(!response.ok||data.success!==true)throw new Error(data.error||data.message||'The API did not find a matching password.');
  result.textContent='Password found: '+String(data.password??'');
 }catch(error){result.textContent=error.message||'Could not complete the password recovery request.';}
 finally{button.disabled=false;button.textContent='Crack P12 password';}
});

let signedBlob=null;
$('#sign-button')?.addEventListener('click',async()=>{
 const ipa=$('#ipa-file').files?.[0],cert=$('#sign-cert-file').files?.[0],profile=$('#sign-profile-file').files?.[0],password=$('#sign-cert-password').value,token=$('#signer-token-sign').value.trim();
 const button=$('#sign-button'),note=$('#signer-note');
 if(!ipa||!cert||!profile){note.textContent='Choose the IPA, P12/PFX and MobileProvision files.';return;}
 if(!token){note.textContent='Enter the Render ISIGN_SIGNER_TOKEN.';return;}
 if(!signerEndpoint){note.textContent='Signing endpoint is not configured.';return;}
 const form=new FormData();form.append('ipa',ipa);form.append('certificate',cert);form.append('profile',profile);form.append('password',password);
 const bundleId=$('#bundle-id').value.trim(),bundleName=$('#bundle-name').value.trim();if(bundleId)form.append('bundle_id',bundleId);if(bundleName)form.append('bundle_name',bundleName);
 button.disabled=true;button.textContent='Signing…';note.textContent='Uploading files and signing. Keep this page open.';
 $('#signer-status-title').textContent='Signing in progress';$('#signer-status-detail').textContent='Waiting for the signing server.';
 try{
 const response=await fetch(signerEndpoint,{method:'POST',headers:{Authorization:'Bearer '+token},body:form});
 if(!response.ok){let message='Signing failed ('+response.status+').';try{message=(await response.json()).error||message;}catch{}throw new Error(message);}
 signedBlob=await response.blob();if(!signedBlob.size)throw new Error('The server returned an empty file.');
 const disposition=response.headers.get('Content-Disposition')||'',match=disposition.match(/filename="?([^";]+)"?/i),filename=match?.[1]||'iSign-signed.ipa';
 const file=new File([signedBlob],filename,{type:'application/octet-stream'});
 const url=URL.createObjectURL(file),a=document.createElement('a');a.href=url;a.download=filename;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
 $('#share-signed-ipa').hidden=false;$('#signer-status-title').textContent='IPA signed';$('#signer-status-detail').textContent='Signed IPA downloaded successfully.';note.textContent='Signing completed.';
 }catch(error){$('#signer-status-title').textContent='Signing failed';$('#signer-status-detail').textContent=error.message||'Could not sign IPA.';note.textContent=error.message||'Signing failed.';}
 finally{button.disabled=false;button.textContent='Sign IPA';}
});
$('#share-signed-ipa')?.addEventListener('click',async()=>{
 if(!signedBlob)return;
 const file=new File([signedBlob],'iSign-signed.ipa',{type:'application/octet-stream'});
 try{if(navigator.canShare?.({files:[file]})&&navigator.share)await navigator.share({files:[file],title:'Signed IPA'});else{const url=URL.createObjectURL(file),a=document.createElement('a');a.href=url;a.download=file.name;a.click();setTimeout(()=>URL.revokeObjectURL(url),60000);}}
 catch(error){if(error.name!=='AbortError')$('#signer-note').textContent=error.message||'Could not share file.';}
});

function setTheme(theme){
 document.documentElement.dataset.theme=theme==='light'?'light':'dark';
 try{localStorage.setItem('isign-theme',theme);}catch{}
}
let saved='dark';try{saved=localStorage.getItem('isign-theme')||'dark';}catch{}
setTheme(saved);
function toggleTheme(){setTheme(document.documentElement.dataset.theme==='light'?'dark':'light');}
$('#theme-toggle')?.addEventListener('click',toggleTheme);
$('#settings-theme-toggle')?.addEventListener('click',toggleTheme);
routeFromHash();
})();