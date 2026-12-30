(() => {
'use strict';
const $ = (selector, root=document) => root.querySelector(selector);
const $$ = (selector, root=document) => [...root.querySelectorAll(selector)];
const state = { page:'overview', apps:[], loaded:false, loading:false, visible:60, signedFile:null, searchTimer:0, certificates:[], certificatesLoaded:false, certificatesLoading:false, certificateFilter:'all' };
const pages = ['overview','library','installs','checker','certificates','dns','help','signer','settings'];
const titles = {overview:'Overview',library:'IPA Library',installs:'Direct Installs',checker:'Certificate Checker',certificates:'Certificates',dns:'DNS',help:'Guides & Help',signer:'IPA Signer',settings:'Settings'};
const sidebar = $('#sidebar');
const mobileMenu = $('#mobile-menu');
const sidebarBackdrop = $('#sidebar-backdrop');

function navigate(page) {
 if (!pages.includes(page)) page='overview';
 state.page=page;
 $$('.nav-link').forEach(link=>{const active=link.dataset.page===page;link.classList.toggle('active',active);if(active)link.setAttribute('aria-current','page');else link.removeAttribute('aria-current');});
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
 mobileMenu.setAttribute('aria-expanded',String(open));
 if(sidebarBackdrop)sidebarBackdrop.hidden=!open;
});
sidebarBackdrop?.addEventListener('click',()=>{
 sidebar.classList.remove('open');
 sidebarBackdrop.hidden=true;
 mobileMenu?.setAttribute('aria-expanded','false');
});
document.addEventListener('keydown',event=>{
 if(event.key==='Escape'){sidebar.classList.remove('open');if(sidebarBackdrop)sidebarBackdrop.hidden=true;mobileMenu?.setAttribute('aria-expanded','false');}
 if((event.metaKey||event.ctrlKey)&&event.key.toLowerCase()==='k'&&state.page==='library'){event.preventDefault();$('#ipa-search')?.focus();}
});
routeFromHash();

const signerEndpoint=String(window.ISIGN_SIGNER_ENDPOINT||'').trim();
const verifyEndpoint=String(window.ISIGN_VERIFY_ENDPOINT||(signerEndpoint?signerEndpoint.replace(/\/sign\.php(?:\?.*)?$/i,'/verify.php'):'')).trim();
$('#signer-endpoint-label').textContent=signerEndpoint||'Not configured';
$('#verify-endpoint-label').textContent=verifyEndpoint||'Not configured';
$('#signer-setting-state').textContent=signerEndpoint?'CONFIGURED':'MISSING';
$('#verify-setting-state').textContent=verifyEndpoint?'CONFIGURED':'MISSING';
$('#signer-connection').textContent=signerEndpoint?'CONNECTED':'OFFLINE';
$('#signer-status-title').textContent=signerEndpoint?'Signing service configured':'Server not configured';
$('#signer-status-detail').textContent=signerEndpoint?'Select your files to begin.':'Set the signer endpoint in signer-config.js.';
$('#overview-catalog-status').textContent='Ready to connect';
const escapeHTML=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const bytesLabel=value=>{const n=Number(value)||0;if(!n)return 'Size n/a';return n>=1073741824?(n/1073741824).toFixed(1)+' GB':Math.max(1,Math.round(n/1048576))+' MB';};
const fastSignSource={id:'fastsign',name:"Alan's Gigantic Repo",urls:['https://fastsign.dev/repo.lite.json','https://fastsign.dev/repo.json','https://raw.githubusercontent.com/R0GUEEE/sidestore-sources/main/sources/fastsign.json']};
function normalizeApp(app){
 const version=Array.isArray(app.versions)?app.versions[0]||{}:{};
 const download=version.downloadURL||version.downloadUrl||app.downloadURL||app.downloadUrl||app.ipaURL||app.ipaUrl||'';
 return {
 name:app.name||app.bundleIdentifier||'Unnamed app',
 developer:app.developerName||app.artistName||app.developer||'',
 bundle:app.bundleIdentifier||app.bundleId||'',
 subtitle:app.subtitle||app.localizedDescription||version.localizedDescription||app.description||'',
 icon:app.iconURL||app.iconUrl||app.icon||'',
 version:version.version||app.version||'',
 date:version.date||app.versionDate||app.date||'',
 download,size:version.size||app.size||0,
 versions:Array.isArray(app.versions)?app.versions:[],
 searchText:[app.name,app.developerName,app.artistName,app.bundleIdentifier,app.subtitle,app.localizedDescription].join(' ').toLowerCase()
 };
}
async function fetchCatalog(){
 let lastError=null;
 for(const url of fastSignSource.urls){
 try{
 const response=await fetch(url,{mode:'cors',credentials:'omit',cache:'default'});
 if(!response.ok)throw new Error('HTTP '+response.status);
 const data=await response.json();
 const apps=Array.isArray(data)?data:(Array.isArray(data.apps)?data.apps:[]);
 if(!apps.length)throw new Error('Repository returned no apps');
 return apps.map(normalizeApp);
 }catch(error){lastError=error;}
 }
 throw lastError||new Error('Could not load FastSign repository');
}
async function loadLibrary(){
 if(state.loading||state.loaded)return;
 state.loading=true;
 $('#catalog-status').textContent='Connecting to FastSign…';
 $('#catalog-source-status').textContent='Loading repository';
 $('#overview-catalog-status').textContent='Loading…';
 $('#catalog-results').innerHTML='<div class="empty-state loading-state"><span class="loader"></span><b>Loading app catalog</b><span>Fetching the FastSign repository.</span></div>';
 try{
 state.apps=await fetchCatalog();
 state.loaded=true;
 $('#library-count').textContent=state.apps.length.toLocaleString();
 $('#catalog-source-status').textContent=state.apps.length.toLocaleString()+' apps · FastSign';
 $('#overview-catalog-status').textContent=state.apps.length.toLocaleString()+' apps available';
 renderLibrary();
 }catch(error){
 $('#catalog-status').textContent='Could not connect to FastSign.';
 $('#catalog-source-status').textContent='Source unavailable';
 $('#overview-catalog-status').textContent='Connection unavailable';
 $('#catalog-results').innerHTML='<div class="empty-state"><b>FastSign could not be reached</b><span>'+escapeHTML(error.message||'The source may block browser requests.')+'</span><a class="text-link" href="https://fastsign.dev/" target="_blank" rel="noopener noreferrer">Open FastSign directly </a></div>';
 }finally{state.loading=false;}
}
function renderLibrary(){
 const term=($('#ipa-search')?.value||'').trim().toLowerCase();
 const sort=$('#ipa-sort')?.value||'recent';
 let found=state.apps.filter(app=>!term||app.searchText.includes(term)||app.bundle.toLowerCase().includes(term));
 if(sort==='name')found.sort((a,b)=>a.name.localeCompare(b.name));
 else found.sort((a,b)=>(Date.parse(b.date)||0)-(Date.parse(a.date)||0));
 const visible=found.slice(0,state.visible);
 $('#catalog-status').textContent=found.length.toLocaleString()+' matching apps';
 $('#catalog-results').innerHTML=visible.length?visible.map(app=>{
 const icon=app.icon?'<img class="app-icon" src="'+escapeHTML(app.icon)+'" alt="" loading="lazy" referrerpolicy="no-referrer">':'<span class="app-icon app-icon-fallback">'+escapeHTML((app.name[0]||'A').toUpperCase())+'</span>';
 const action=app.download?'<a class="get-link" href="'+escapeHTML(app.download)+'" target="_blank" rel="noopener noreferrer">Get IPA </a>':'<a class="get-link" href="https://fastsign.dev/" target="_blank" rel="noopener noreferrer">View source </a>';
 return '<article class="app-row">'+icon+'<div class="app-main"><div class="app-title-line"><h3>'+escapeHTML(app.name)+'</h3><span class="app-version">'+(app.version?'v'+escapeHTML(app.version):'Version n/a')+'</span></div><p>'+escapeHTML(app.developer||app.subtitle||app.bundle||'FastSign catalog')+'</p><div class="app-subline">'+(app.bundle?'<span>'+escapeHTML(app.bundle)+'</span>':'<span>FastSign</span>')+'<span>'+bytesLabel(app.size)+'</span></div></div>'+action+'</article>';
 }).join(''):'<div class="empty-state"><b>No apps found</b><span>Try a different name, developer or bundle ID.</span></div>';
 $('#load-more').hidden=found.length<=state.visible;
 $('#load-more').textContent='Load more · '+Math.min(60,found.length-state.visible);
}
$('#ipa-search')?.addEventListener('input',()=>{clearTimeout(state.searchTimer);state.searchTimer=setTimeout(()=>{state.visible=60;renderLibrary();},160);});
$('#ipa-sort')?.addEventListener('change',()=>{state.visible=60;renderLibrary();});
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
attachFile('ipa-file','ipa-meta');attachFile('sign-cert-file','sign-cert-meta');attachFile('sign-profile-file','sign-profile-meta');

const report=$('#certificate-report');
const safeRow=(label,value)=>'<div class="report-row"><span>'+escapeHTML(label)+'</span><b>'+escapeHTML(value??'Unavailable')+'</b></div>';
function dateDescription(value){
 if(!value?.date)return 'Unavailable';
 const days=Number(value.days_remaining);
 const suffix=value.status==='expired'?'expired '+Math.abs(days)+' days ago':Number.isFinite(days)?days+' days remaining':(value.status||'');
 return new Date(value.date).toLocaleString()+(suffix?' · '+suffix:'');
}
function renderReport(data){
 const cert=data.certificate||{},profile=data.provisioning_profile||{},status=data.overall_status||'unverified';
 const labels={valid:'VALID',revoked:'REVOKED',expired:'EXPIRED',unverified:'NOT VERIFIED'};
 $('#certificate-empty').hidden=true;
 report.hidden=false;report.dataset.status=status;
 report.innerHTML='<div class="report-status"><span class="status-dot"></span><strong>'+labels[status]+'</strong><small>Checked '+new Date(data.checked_at||Date.now()).toLocaleString()+'</small></div>'+
 safeRow('Certificate',cert.common_name||'Unnamed identity')+
 safeRow('Issuer',Array.isArray(cert.issuer?.CN)?cert.issuer.CN.join(', '):(cert.issuer?.CN||'Unavailable'))+
 safeRow('Valid from',dateDescription(cert.valid_from))+
 safeRow('Expires',dateDescription(cert.expires))+
 safeRow('Serial number',cert.serial_number||'Unavailable')+
 safeRow('Revocation',cert.revocation?.status||'unknown')+
 safeRow('Revocation detail',cert.revocation?.detail||'No trusted OCSP response')+
 safeRow('Profile expiry',dateDescription(profile.expiration))+
 safeRow('Profile signature',profile.signature_status||'unverified')+
 safeRow('App identifier',profile.application_identifier||'Unavailable')+
 '<p class="report-note">'+escapeHTML(data.notice||'Revocation status may be unavailable.')+'</p>';
}
$('#verify-certificate')?.addEventListener('click',async()=>{
 const cert=$('#cert-file').files?.[0],profile=$('#profile-file').files?.[0],password=$('#cert-password').value,token=$('#signer-token').value.trim(),button=$('#verify-certificate');
 if(!cert||!profile){$('#certificate-empty').hidden=false;$('#certificate-empty').innerHTML='<b>Choose both files</b><span>Select your P12/PFX certificate and MobileProvision profile.</span>';return;}
 if(!token){$('#certificate-empty').hidden=false;$('#certificate-empty').innerHTML='<b>Access token required</b><span>Enter the Render ISIGN_SIGNER_TOKEN in the field above.</span>';return;}
 if(!verifyEndpoint){$('#certificate-empty').hidden=false;$('#certificate-empty').innerHTML='<b>Verification endpoint missing</b><span>Configure ISIGN_VERIFY_ENDPOINT in signer-config.js.</span>';return;}
 const form=new FormData();form.append('certificate',cert);form.append('profile',profile);form.append('password',password);
 button.disabled=true;button.textContent='Checking…';$('#certificate-empty').hidden=false;$('#certificate-empty').innerHTML='<span class="loader"></span><b>Checking certificate</b><span>Reading certificate dates and available OCSP response.</span>';report.hidden=true;
 try{
 const response=await fetch(verifyEndpoint,{method:'POST',headers:{Authorization:'Bearer '+token},body:form});
 const data=await response.json();if(!response.ok)throw new Error(data.error||'Verification failed ('+response.status+').');
 renderReport(data);
 }catch(error){$('#certificate-empty').hidden=false;$('#certificate-empty').innerHTML='<b>Verification failed</b><span>'+escapeHTML(error.message||'Could not reach verification service.')+'</span>';}
 finally{button.disabled=false;button.textContent='Check certificate';}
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
})();