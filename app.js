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
 const chapters=[{title:'Your iOS tools,<br><em>in sync.</em>',desc:'A simple path from finding an app to preparing it for your device.',win:'Discover apps',cta:'Browse sources ↗'},{title:'Your identity.<br><em>Your control.</em>',desc:'Prepare your app with a signing identity and provisioning profile you are authorized to use.',win:'Prepare signing',cta:'Select your files ↗'},{title:'Ready for your<br><em>device.</em>',desc:'Install signed apps and configure encrypted DNS with clear, practical tools.',win:'Install & configure',cta:'Open device tools ↗'}];
 function updateStory(){if(!story)return;const r=story.getBoundingClientRect(),travel=story.offsetHeight-innerHeight,p=Math.max(0,Math.min(1,-r.top/Math.max(1,travel))),n=Math.min(2,Math.floor(p*3)),c=chapters[n];title.innerHTML=c.title;desc.textContent=c.desc;count.textContent=String(n+1).padStart(2,'0');wt.textContent=c.win;wc.textContent=c.cta;$$('.story-steps span').forEach((el,i)=>el.classList.toggle('active',i===n));if(progress)progress.style.width=(p*100)+'%';}
 if(!reduce){window.addEventListener('scroll',updateStory,{passive:true});updateStory();}
 const meta=(id,label)=>{const input=$('#'+id),out=$('#'+label);input?.addEventListener('change',()=>{const f=input.files?.[0];out.textContent=f?f.name+' · '+(f.size/1024/1024).toFixed(1)+' MB':'No file selected';});};
 meta('ipa-file','ipa-meta');meta('cert-file','cert-meta');meta('profile-file','profile-meta');
 const manifest=$('#manifest-url'),install=$('#install-button'),installNote=$('#install-note');
 install?.addEventListener('click',()=>{const raw=(manifest.value||'').trim();try{const u=new URL(raw);if(u.protocol!=='https:'||!/\.plist(?:$|[?#])/i.test(u.pathname+u.search))throw 0;window.location.href='itms-services://?action=download-manifest&url='+encodeURIComponent(u.href);installNote.textContent='Opening the iOS installation request. If nothing happens, open this page in Safari on your iPhone or iPad.';}catch{installNote.textContent='Enter a valid HTTPS URL ending in manifest.plist. The manifest must reference a signed IPA hosted over HTTPS.';}});
 // Theme switcher — preference stays on this device.
 const themeButton=$('#theme-toggle');
 const savedTheme=localStorage.getItem('isign-theme');
 if(savedTheme==='light') document.documentElement.dataset.theme='light';
 function syncThemeButton(){if(!themeButton)return;const light=document.documentElement.dataset.theme==='light';themeButton.setAttribute('aria-label',light?'Switch to dark mode':'Switch to light mode');themeButton.title=light?'Switch to dark mode':'Switch to light mode';}
 syncThemeButton();
 themeButton?.addEventListener('click',()=>{const light=document.documentElement.dataset.theme!=='light';if(light){document.documentElement.dataset.theme='light';localStorage.setItem('isign-theme','light');}else{delete document.documentElement.dataset.theme;localStorage.setItem('isign-theme','dark');}syncThemeButton();});
 // Searchable IPA catalog loaded directly from its public AltStore-compatible source.
 const catalogUrl='https://raw.githubusercontent.com/KB01111/Sideload-Sources/main/source.json';
 const searchInput=$('#ipa-search'),categorySelect=$('#ipa-category'),results=$('#catalog-results'),catalogStatus=$('#catalog-status');
 let catalogApps=[];
 const categoryNames={games:'Games',utilities:'Utilities',developer:'Developer tools',entertainment:'Entertainment',music:'Music',social:'Social',books:'Books & reading'};
 const safeText=value=>String(value??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
 const formatSize=bytes=>bytes?bytes>=1073741824?(bytes/1073741824).toFixed(1)+' GB':Math.round(bytes/1048576)+' MB':'Size unavailable';
 function renderCatalog(){
  if(!results)return;
  const term=(searchInput?.value||'').trim().toLowerCase(),category=categorySelect?.value||'';
  const found=catalogApps.filter(app=>(!category||app.category===category)&&(!term||[app.name,app.developerName,app.bundleIdentifier,app.subtitle,app.localizedDescription].join(' ').toLowerCase().includes(term)));
  catalogStatus.textContent=catalogApps.length?found.length+' of '+catalogApps.length+' apps':'No catalog data loaded';
  results.innerHTML=found.slice(0,60).map(app=>'<article class="ipa-result"><img class="ipa-icon" src="'+safeText(app.iconURL||'isign-mark.svg')+'" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.src=\'isign-mark.svg\'"><div class="ipa-result-main"><div class="ipa-result-top"><h3>'+safeText(app.name)+'</h3><span>'+safeText(app.version||'Version n/a')+'</span></div><p>'+safeText(app.subtitle||app.developerName||'iOS app')+'</p><small>'+safeText(app.developerName||'Community')+' · iOS '+safeText(app.minOSVersion||'n/a')+'+ · '+formatSize(app.size)+'</small></div><a class="ipa-download" href="'+safeText(app.downloadURL||'#')+'" target="_blank" rel="noopener noreferrer">IPA ↗</a></article>').join('');
  if(!found.length)results.innerHTML='<div class="catalog-empty">No apps match that search. Try another name or category.</div>';
  if(found.length>60)catalogStatus.textContent='Showing 60 of '+found.length+' matches';
 }
 async function loadCatalog(){
  if(!results)return;
  try{const response=await fetch(catalogUrl,{cache:'no-store'});if(!response.ok)throw new Error('HTTP '+response.status);const data=await response.json();catalogApps=Array.isArray(data.apps)?data.apps:[];renderCatalog();if(!catalogApps.length)throw new Error('Empty app list');}
  catch(error){catalogStatus.textContent='Could not load the live catalog. Open the source catalog directly.';results.innerHTML='<a class="catalog-fallback" href="https://kb01111.github.io/Sideload-Sources/" target="_blank" rel="noopener noreferrer">Open searchable IPA catalog ↗</a>';}
 }
 searchInput?.addEventListener('input',renderCatalog);
 categorySelect?.addEventListener('change',renderCatalog);
 loadCatalog();
 document.addEventListener('keydown',event=>{if((event.metaKey||event.ctrlKey)&&event.key.toLowerCase()==='k'){event.preventDefault();searchInput?.focus();}});
 $$('.copy-button').forEach(b=>b.addEventListener('click',async()=>{const old=b.textContent;try{await navigator.clipboard.writeText(b.dataset.copy);b.textContent='Copied';}catch{b.textContent=b.dataset.copy;}setTimeout(()=>b.textContent=old,1800);}));
 $('#year').textContent=new Date().getFullYear();
})();