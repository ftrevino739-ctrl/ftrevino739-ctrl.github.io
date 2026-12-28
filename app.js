(() => {
 const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
 const reduce=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
 const nav=$('#site-nav'),menu=$('.menu-toggle');
 menu?.addEventListener('click',()=>{const open=nav.classList.toggle('open');menu.setAttribute('aria-expanded',String(open));});
 document.addEventListener('keydown',event=>{if(event.key==='Escape'){nav?.classList.remove('open');menu?.setAttribute('aria-expanded','false');}});
 $$('#site-nav a').forEach(a=>a.addEventListener('click',()=>{nav.classList.remove('open');menu?.setAttribute('aria-expanded','false');}));
 const observer=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add('visible');observer.unobserve(e.target);}}),{threshold:.12,rootMargin:'0px 0px -30px 0px'});
 $$('.reveal').forEach(el=>observer.observe(el));
 const story=$('.story'),title=$('#story-title'),desc=$('#story-description'),count=$('#story-count'),wt=$('#window-title'),wc=$('#window-cta'),progress=$('.scroll-progress span');
 const chapters=[{title:'Your iOS tools,<br><em>in sync.</em>',desc:'A simple path from finding an app to preparing it for your device.',win:'Discover apps',cta:'Browse sources '},{title:'Your identity.<br><em>Your control.</em>',desc:'Prepare your app with a signing identity and provisioning profile you are authorized to use.',win:'Prepare signing',cta:'Select your files '},{title:'Ready for your<br><em>device.</em>',desc:'Install signed apps and configure encrypted DNS with clear, practical tools.',win:'Install & configure',cta:'Open device tools '}];
 function updateStory(){if(!story)return;const r=story.getBoundingClientRect(),travel=story.offsetHeight-innerHeight,p=Math.max(0,Math.min(1,-r.top/Math.max(1,travel))),n=Math.min(2,Math.floor(p*3)),c=chapters[n];title.innerHTML=c.title;desc.textContent=c.desc;count.textContent=String(n+1).padStart(2,'0');wt.textContent=c.win;wc.textContent=c.cta;$$('.story-steps span').forEach((el,i)=>el.classList.toggle('active',i===n));if(progress)progress.style.width=(p*100)+'%';}
 if(!reduce){window.addEventListener('scroll',updateStory,{passive:true});updateStory();}
 const meta=(id,label)=>{const input=$('#'+id),out=$('#'+label);input?.addEventListener('change',()=>{const f=input.files?.[0];if(out)out.textContent=f?f.name+' · '+(f.size/1024/1024).toFixed(1)+' MB':'No file selected';});};
 meta('ipa-file','ipa-meta');meta('cert-file','cert-meta');meta('profile-file','profile-meta');
 const signerForm=$('#signer-form'),signButton=$('#sign-button'),signerState=$('#signer-engine-state'),signerTitle=$('#signer-status-title'),signerDetail=$('#signer-status-detail'),signerNote=$('#signer-note'),shareSignedButton=$('#share-signed-ipa');let signedIPAFile=null;
 shareSignedButton?.addEventListener('click',async()=>{if(!signedIPAFile)return;try{if(navigator.canShare?.({files:[signedIPAFile]})&&navigator.share){await navigator.share({files:[signedIPAFile],title:'iSign signed IPA'});if(signerNote)signerNote.textContent='Choose Save to Files or AirDrop in the share sheet.';}else{const url=URL.createObjectURL(signedIPAFile),a=document.createElement('a');a.href=url;a.download=signedIPAFile.name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);if(signerNote)signerNote.textContent='File sharing is unavailable here; the signed IPA was downloaded again.';}}catch(error){if(error.name!=='AbortError'&&signerNote)signerNote.textContent=error.message||'Could not open the share sheet.';}});


 const verifyButton=$('#verify-certificate'),verifyReport=$('#certificate-report');
 const verifyEndpoint=String(window.ISIGN_VERIFY_ENDPOINT|| (signerEndpointFallback() )).trim();
 function signerEndpointFallback(){const configured=String(window.ISIGN_SIGNER_ENDPOINT||'').trim();return configured?configured.replace(/\/sign\.php(?:\?.*)?$/i,'/verify.php'):'';}
 function renderCertificateReport(data){
  if(!verifyReport)return;
  const status=data.overall_status||'unverified',labels={valid:'VALID',revoked:'REVOKED',expired:'EXPIRED',unverified:'NOT VERIFIED'};
  const cert=data.certificate||{},profile=data.provisioning_profile||{},fmt=x=>{if(!x?.date)return 'Unavailable';const days=Number(x.days_remaining);const state=x.status==='expired'?'expired '+Math.abs(days)+' days ago':(Number.isFinite(days)?days+' days remaining':x.status);return new Date(x.date).toLocaleString()+' · '+state;};
  const row=(label,value)=>'<div class="certificate-row"><span>'+label+'</span><b>'+String(value??'Unavailable').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]))+'</b></div>';
  verifyReport.hidden=false;verifyReport.dataset.status=status;
  verifyReport.innerHTML='<div class="certificate-report-heading"><strong>'+labels[status]+'</strong><span>Checked '+new Date(data.checked_at||Date.now()).toLocaleString()+'</span></div>'+
   row('Certificate',cert.common_name||'Unnamed identity')+row('Issuer',Array.isArray(cert.issuer?.CN)?cert.issuer.CN.join(', '):(cert.issuer?.CN||'Unavailable'))+
   row('Valid from',fmt(cert.valid_from))+row('Certificate expires',fmt(cert.expires))+row('Serial number',cert.serial_number||'Unavailable')+row('Revocation check',cert.revocation?.status||'unknown')+
   row('Revocation detail',cert.revocation?.detail||'No trusted OCSP response')+
   row('Profile expires',fmt(profile.expiration))+row('Profile signature',profile.signature_status||'unverified')+
   row('App identifier',profile.application_identifier||'Unavailable')+
   '<p class="certificate-report-note">'+String(data.notice||'Revocation status may be unavailable.').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]))+'</p>';
 }
 verifyButton?.addEventListener('click',async()=>{
  const cert=$('#cert-file')?.files?.[0],profile=$('#profile-file')?.files?.[0],password=$('#cert-password')?.value||'',token=$('#signer-token')?.value||'';
  if(!cert||!profile){if(verifyReport){verifyReport.hidden=false;verifyReport.textContent='Select your P12/PFX certificate and MobileProvision profile first.';}return;}
  if(!verifyEndpoint){if(verifyReport){verifyReport.hidden=false;verifyReport.textContent='Verification endpoint is not configured. Set ISIGN_VERIFY_ENDPOINT in signer-config.js.';}return;}
  const data=new FormData();data.append('certificate',cert);data.append('profile',profile);data.append('password',password);
  verifyButton.disabled=true;verifyButton.textContent='Checking…';if(verifyReport){verifyReport.hidden=false;verifyReport.textContent='Checking certificate dates, profile signature and OCSP revocation status…';}
  try{
   const headers={};if(token)headers.Authorization='Bearer '+token;
   const response=await fetch(verifyEndpoint,{method:'POST',body:data,headers});
   const result=await response.json();if(!response.ok)throw new Error(result.error||'Verification failed ('+response.status+').');
   renderCertificateReport(result);
  }catch(error){if(verifyReport){verifyReport.hidden=false;verifyReport.dataset.status='unverified';verifyReport.textContent=error.message||'Could not verify certificate status.';}}
  finally{verifyButton.disabled=false;verifyButton.textContent='Check certificate status';}
 });

 const signerEndpoint=String(window.ISIGN_SIGNER_ENDPOINT||'').trim();
 if(signerEndpoint){if(signButton){signButton.disabled=false;signButton.textContent='Sign IPA';}if(signerState)signerState.textContent='CONNECTED';if(signerTitle)signerTitle.textContent='Signing server configured';if(signerDetail)signerDetail.textContent='Files are sent to your configured PHP server only after you submit.';}
 signerForm?.addEventListener('submit',async event=>{
  event.preventDefault();
  if(!signerEndpoint){if(signerNote)signerNote.textContent='Set ISIGN_SIGNER_ENDPOINT in signer-config.js after deploying php/sign.php.';return;}
  const ipa=$('#ipa-file')?.files?.[0],cert=$('#cert-file')?.files?.[0],profile=$('#profile-file')?.files?.[0],password=$('#cert-password')?.value||'',token=$('#signer-token')?.value||'';
  if(!ipa||!cert||!profile){if(signerNote)signerNote.textContent='Select the IPA, certificate and provisioning profile.';return;}
  const data=new FormData();data.append('ipa',ipa);data.append('certificate',cert);data.append('profile',profile);data.append('password',password);const bundleId=$('#bundle-id')?.value?.trim()||'',bundleName=$('#bundle-name')?.value?.trim()||'';if(bundleId)data.append('bundle_id',bundleId);if(bundleName)data.append('bundle_name',bundleName);
  if(signButton){signButton.disabled=true;signButton.textContent='Signing…';}
  if(signerState)signerState.textContent='WORKING';
  if(signerNote)signerNote.textContent='Uploading files and signing on the PHP server. Keep this page open.';
  try{
   const headers={};if(token)headers.Authorization='Bearer '+token;
   const response=await fetch(signerEndpoint,{method:'POST',body:data,headers});
   if(!response.ok){let message='Signing failed ('+response.status+').';try{const body=await response.json();message=body.error||message;}catch{}throw new Error(message);}
   const blob=await response.blob();if(!blob.size)throw new Error('The server returned an empty file.');
   const disposition=response.headers.get('Content-Disposition')||'',match=disposition.match(/filename="?([^";]+)"?/i),filename=match?.[1]||'iSign-signed.ipa';
   signedIPAFile=new File([blob],filename,{type:'application/octet-stream'});if(shareSignedButton)shareSignedButton.hidden=false;
   const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=filename;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
   if(signerState)signerState.textContent='COMPLETE';if(signerTitle)signerTitle.textContent='IPA signed';if(signerDetail)signerDetail.textContent='The signed IPA was downloaded.';if(signerNote)signerNote.textContent='Signing completed. Keep your certificate private and revoke it if it is exposed.';
  }catch(error){if(signerState)signerState.textContent='ERROR';if(signerNote)signerNote.textContent=error.message||'Could not reach the signing server.';}
  finally{if(signButton){signButton.disabled=false;signButton.textContent='Sign IPA';}}
 });
 // PHP signing service. Configure window.ISIGN_SIGNER_ENDPOINT in signer-config.js.
 // The device model only rotates horizontally; no zoom, focus, or blur controls.
 const phone=$('#phone-3d'),stage=$('.phone-stage');
 if(phone&&stage){
  let dragging=false,lastX=0,rotation=18;
  const paint=()=>phone.style.transform='rotateY('+rotation+'deg) rotateX(-7deg)';
  paint();
  stage.addEventListener('pointerdown',e=>{dragging=true;lastX=e.clientX;stage.setPointerCapture?.(e.pointerId);stage.classList.add('is-dragging');});
  stage.addEventListener('pointermove',e=>{if(!dragging)return;rotation+= (e.clientX-lastX)*.65;lastX=e.clientX;paint();});
  const stop=()=>{dragging=false;stage.classList.remove('is-dragging');};
  stage.addEventListener('pointerup',stop);stage.addEventListener('pointercancel',stop);stage.addEventListener('lostpointercapture',stop);
 }
 // Theme switcher — preference stays on this device.
 const themeButton=$('#theme-toggle');
 const savedTheme=localStorage.getItem('isign-theme');
 if(savedTheme==='light') document.documentElement.dataset.theme='light';
 function syncThemeButton(){if(!themeButton)return;const light=document.documentElement.dataset.theme==='light';themeButton.setAttribute('aria-label',light?'Switch to dark mode':'Switch to light mode');themeButton.title=light?'Switch to dark mode':'Switch to light mode';}
 syncThemeButton();
 themeButton?.addEventListener('click',()=>{const light=document.documentElement.dataset.theme!=='light';if(light){document.documentElement.dataset.theme='light';localStorage.setItem('isign-theme','light');}else{delete document.documentElement.dataset.theme;localStorage.setItem('isign-theme','dark');}syncThemeButton();});
 // Multi-library IPA index. Data is read from public AltStore-compatible catalogs.
 const catalogSources=[
  {id:'alan',name:"Alan's Gigantic Repo",urls:['https://fastsign.dev/repo.json','https://raw.githubusercontent.com/R0GUEEE/sidestore-sources/main/sources/fastsign.json'],website:'https://fastsign.dev/'},
  {id:'apptesters',name:'AppTesters',urls:['https://repository.apptesters.org/','https://raw.githubusercontent.com/R0GUEEE/sidestore-sources/main/sources/apptesters.json'],website:'https://apps.apptesters.org/'},
  {id:'ipaomtk',name:'IPAOMTK',urls:['https://raw.githubusercontent.com/drphe/KhoIPA/main/upload/ipaomtk.json'],website:'https://ipaomtk.com/'}
 ];
 const searchInput=$('#ipa-search'),sourceFilter=$('#ipa-source-filter'),sortSelect=$('#ipa-sort'),results=$('#catalog-results'),catalogStatus=$('#catalog-status'),sourceStatus=$('#catalog-sources'),moreWrap=$('#catalog-more-wrap'),moreButton=$('#catalog-more'),clearButton=$('#ipa-clear');
 let catalogApps=[],visibleLimit=48,loadedSources=0;
 const safeText=value=>String(value??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
 const formatSize=bytes=>bytes?bytes>=1073741824?(bytes/1073741824).toFixed(1)+' GB':Math.max(1,Math.round(bytes/1048576))+' MB':'Size n/a';
 function normalizeApp(app,source){
  const versions=Array.isArray(app.versions)?app.versions:[];
  const latest=versions[0]||{};
  const download=latest.downloadURL||app.downloadURL||app.ipaURL||'';
  const version=latest.version||app.version||'';
  const date=latest.date||app.versionDate||app.date||'';
  return {sourceId:source.id,sourceName:source.name,name:app.name||app.bundleIdentifier||'Unnamed app',developer:app.developerName||app.artistName||'',bundle:app.bundleIdentifier||'',subtitle:app.subtitle||app.localizedDescription||latest.localizedDescription||'',icon:app.iconURL||app.icon||'',version,date,download,size:latest.size||app.size||0,website:source.website,searchText:[app.name,app.developerName,app.artistName,app.bundleIdentifier,app.subtitle,app.localizedDescription].join(' ').toLowerCase()};
 }
 function dedupeApps(apps){
  const seen=new Set();return apps.filter(app=>{const key=[app.sourceId,app.bundle,app.version,app.name].join('|').toLowerCase();if(seen.has(key))return false;seen.add(key);return true;});
 }
 function renderCatalog(){
  if(!results)return;
  const term=(searchInput?.value||'').trim().toLowerCase(),source=sourceFilter?.value||'all',sort=sortSelect?.value||'recent';
  let found=catalogApps.filter(app=>(source==='all'||app.sourceId===source)&&(!term||app.searchText.includes(term)));
  if(sort==='name')found.sort((a,b)=>a.name.localeCompare(b.name));else found.sort((a,b)=>(Date.parse(b.date)||0)-(Date.parse(a.date)||0));
  const shown=found.slice(0,visibleLimit);
  catalogStatus.textContent=found.length.toLocaleString()+' matching apps';
  sourceStatus.textContent=loadedSources+' of '+catalogSources.length+' catalogs ready';
  results.innerHTML=shown.map(app=>'<article class="library-app"><img class="library-app-icon" src="'+safeText(app.icon||'isign-mark.svg')+'" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.src=\'isign-mark.svg\'"><div class="library-app-info"><div class="library-app-heading"><h3>'+safeText(app.name)+'</h3><span class="library-version">'+safeText(app.version?'v'+app.version:'Version n/a')+'</span></div><p>'+safeText(app.developer||app.subtitle||'Community upload')+'</p><div class="library-app-details"><span>'+safeText(app.sourceName)+'</span><span>'+formatSize(app.size)+'</span></div></div>'+(app.download?'<a class="library-get" href="'+safeText(app.download)+'" target="_blank" rel="noopener noreferrer">Get IPA</a>':'<a class="library-get" href="'+safeText(app.website)+'" target="_blank" rel="noopener noreferrer">View</a>')+'</article>').join('');
  if(!found.length)results.innerHTML='<div class="library-empty">No apps found. Try another search or choose a different library.</div>';
  moreWrap.hidden=found.length<=visibleLimit;
  if(moreButton)moreButton.textContent='Load more ('+Math.min(48,found.length-visibleLimit)+' next)';
 }
 async function loadCatalogSource(source){
  for(const url of source.urls){
   try{const response=await fetch(url,{cache:'no-store'});if(!response.ok)throw new Error('HTTP '+response.status);const data=await response.json();const apps=Array.isArray(data.apps)?data.apps:[];if(!apps.length)throw new Error('Empty catalog');return apps.map(app=>normalizeApp(app,source));}
   catch(error){/* Try the maintained mirror if the publisher blocks browser CORS. */}
  }
  return {error:true,source:source.id};
 }
 async function loadCatalogs(){
  if(!results)return;
  const loaded=await Promise.all(catalogSources.map(loadCatalogSource));
  for(let i=0;i<loaded.length;i++){if(Array.isArray(loaded[i])){catalogApps.push(...loaded[i]);loadedSources++;}}
  catalogApps=dedupeApps(catalogApps);
  sourceStatus.textContent=loadedSources+' of '+catalogSources.length+' catalogs ready';
  if(loadedSources===0){catalogStatus.textContent='The catalogs could not be reached from this browser.';results.innerHTML='<div class="library-empty">Live catalog connection failed. Open one of the source libraries above to browse its own listings.</div>';return;}
  renderCatalog();
  if(loadedSources<catalogSources.length){const failed=catalogSources.filter((s,i)=>loaded[i]?.error).map(s=>s.name);catalogSources.title='Unavailable: '+failed.join(', ');}
 }
 searchInput?.addEventListener('input',()=>{visibleLimit=48;renderCatalog();});
 sourceFilter?.addEventListener('change',()=>{visibleLimit=48;renderCatalog();});
 sortSelect?.addEventListener('change',()=>{visibleLimit=48;renderCatalog();});
 moreButton?.addEventListener('click',()=>{visibleLimit+=48;renderCatalog();});
 clearButton?.addEventListener('click',()=>{if(searchInput)searchInput.value='';visibleLimit=48;renderCatalog();searchInput?.focus();});
 loadCatalogs();
 document.addEventListener('keydown',event=>{if((event.metaKey||event.ctrlKey)&&event.key.toLowerCase()==='k'){event.preventDefault();searchInput?.focus();}});
 $$('.copy-button').forEach(b=>b.addEventListener('click',async()=>{const old=b.textContent;try{await navigator.clipboard.writeText(b.dataset.copy);b.textContent='Copied';}catch{b.textContent=b.dataset.copy;}setTimeout(()=>b.textContent=old,1800);}));
 $('#year').textContent=new Date().getFullYear();
})();