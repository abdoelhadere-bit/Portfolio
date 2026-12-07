const strings={
en:{projects:'Projects',contact:'Contact me',role:'AI developer',city:'Safi, Morocco',intro:'I build AI models and the apps people use them in.',cv:'Download CV ↓',rotate:'Drag to rotate · ← →',try:'Try BrainScan ↗',vision:'Computer vision',scanIntro:'One MRI, two models. Explore a scan to see how classification and localisation work together.',choose:'Choose a scan',upload:'Or upload your MRI',edu:'PNG / JPEG · 8 MB max. Educational demo. Use a de-identified image.',details:'Show details',compare:'Compare with reference class',built:'How I built it',story:'My challenge was bringing InceptionV3 and YOLOv8 together in one application. Streamlit sends the same MRI to two FastAPI endpoints. One returns class probabilities, the other an annotated image. I checked the flow with a known test image: the predicted class matched its label, and I visually checked the box on the same scan.',first:'Explore the first CNN version ↗',regression:'Predictive modelling',etaIntro:'Change the trip distance or traffic. The original estimate stays in view so you can compare.',distance:'Distance',traffic:'Traffic',baseline:'Original · 8 km, medium traffic',current:'New estimate',etaNote:'Random forest estimates for a fixed rider, motorcycle and weather scenario.',name:'Your name',send:'Send message',sent:'Message sent.',mailfail:'The form is unavailable. You can reach me directly by email or phone below.',loading:'Processing image…',sample:'Sample',cached:'Recorded example',live:'Model output',offline:'Prediction service unavailable.',partial:'InceptionV3 is currently offline.',reference:'Reference class',match:'Match',different:'Different',big:'Choose a PNG or JPEG under 8 MB.',det:'detections',trafficNames:['Low','Medium','High','Jam'],delta:'Change',labels:{glioma:'Glioma',meningioma:'Meningioma',no_tumor:'No tumour',pituitary:'Pituitary tumour'}},
fr:{projects:'Projets',contact:'Me contacter',role:'Développeur IA',city:'Safi, Maroc',intro:'Je développe des modèles d’IA et les applications qui les rendent utilisables.',cv:'Télécharger le CV ↓',rotate:'Glisser pour pivoter · ← →',try:'Essayer BrainScan ↗',vision:'Vision par ordinateur',scanIntro:'Une IRM, deux modèles. Explorez une image pour voir la classification et la localisation en action.',choose:'Choisir une IRM',upload:'Ou importer votre IRM',edu:'PNG / JPEG · 8 Mo max. Démonstration pédagogique. Utilisez une image anonymisée.',details:'Voir les détails',compare:'Comparer avec la classe de référence',built:'Comment je l’ai construit',story:'Mon défi était de réunir InceptionV3 et YOLOv8 dans une application. Streamlit envoie la même IRM à deux routes FastAPI. L’une renvoie les probabilités, l’autre une image annotée. J’ai vérifié le parcours avec une image de test connue : la classe prédite correspondait à la référence et j’ai contrôlé visuellement la position du cadre.',first:'Découvrir la première version CNN ↗',regression:'Modélisation prédictive',etaIntro:'Modifiez la distance ou le trafic. L’estimation initiale reste visible pour comparer les deux trajets.',distance:'Distance',traffic:'Trafic',baseline:'Initial · 8 km, trafic moyen',current:'Nouvelle estimation',etaNote:'Estimations par forêt aléatoire avec un profil livreur, une moto et une météo fixes.',name:'Votre nom',send:'Envoyer le message',sent:'Message envoyé.',mailfail:'Le formulaire est indisponible. Mon email et mon téléphone sont indiqués ci-dessous.',loading:'Analyse en cours…',sample:'Exemple',cached:'Exemple enregistré',live:'Résultat du modèle',offline:'Service de prédiction indisponible.',partial:'InceptionV3 est actuellement hors ligne.',reference:'Classe de référence',match:'Correspondance',different:'Différence',big:'Choisissez un PNG ou JPEG de moins de 8 Mo.',det:'détections',trafficNames:['Faible','Moyen','Élevé','Embouteillage'],delta:'Variation',labels:{glioma:'Gliome',meningioma:'Méningiome',no_tumor:'Sans tumeur',pituitary:'Tumeur hypophysaire'}}};
const $=id=>document.getElementById(id);
let lang='en',samples=[],grid=[],selected=0,data={},source='',mode='cached',reference=false,ticket=0,objectURL='';
const t=key=>strings[lang][key];
function translate(){
 document.documentElement.lang=lang;
 document.querySelectorAll('[data-t]').forEach(el=>el.textContent=t(el.dataset.t));
 $('language').textContent=lang==='en'?'FR':'EN';
 $('cv').href='./cv/Abderrahmane-Elhadere-'+lang.toUpperCase()+'.pdf';
 const traffic=$('traffic').value||'1';
 $('traffic').replaceChildren(...t('trafficNames').map((n,i)=>new Option(n,i)));$('traffic').value=traffic;
 document.querySelectorAll('.thumb').forEach((b,i)=>b.setAttribute('aria-label',t('sample')+' '+(i+1)));
 $('cortex').setAttribute('aria-label',t('rotate'));$('close').setAttribute('aria-label',lang==='en'?'Close':'Fermer');
 render();estimate();
}
function estimate(){if(!grid.length)return;const km=+$('distance').value,base=Math.round(grid[1][7]),now=Math.round(grid[+$('traffic').value][km-1]);
 $('km').textContent=km+' km';$('base').textContent=base+' min';$('current').textContent=now+' min';$('delta').textContent=t('delta')+' '+(now>base?'+':'')+(now-base)+' min';}
function paintBoxes(){
 const c=$('boxes'),img=$('scan');if(!img.naturalWidth)return;
 const ratio=Math.min(img.clientWidth/img.naturalWidth,img.clientHeight/img.naturalHeight);
 const w=img.naturalWidth*ratio,h=img.naturalHeight*ratio;
 c.style.left=(img.offsetLeft+(img.clientWidth-w)/2)+'px';c.style.top=(img.offsetTop+(img.clientHeight-h)/2)+'px';
 c.width=Math.round(w);c.height=Math.round(h);const ctx=c.getContext('2d');if(!$('toggle').checked)return;
 ctx.strokeStyle='#ffad64';ctx.lineWidth=2;
 for(const box of data.boxes||[]){const [x,y,X,Y]=box.xy;ctx.strokeRect(x*w,y*h,(X-x)*w,(Y-y)*h)}
}
function render(){
 const probs=Object.entries(data.probabilities||{}).sort((a,b)=>b[1]-a[1]);const label=k=>t('labels')[k]||k;
 if(source){const url=$('toggle').checked&&data.annotated?'data:image/jpeg;base64,'+data.annotated:source;if($('scan').getAttribute('src')!==url)$('scan').src=url;}
 $('scanState').textContent=t(mode)+(mode==='cached'||mode==='live'?' · '+(data.count??data.boxes?.length??0)+' '+t('det'):'');
 $('prediction').textContent=probs.length?label(probs[0][0])+' · '+(100*probs[0][1]).toFixed(1)+'%':(mode==='cached'||mode==='live'?t('partial'):'');
 $('details').hidden=!probs.length;$('prob').replaceChildren();
 for(const [name,p] of probs){const row=document.createElement('div');row.textContent=label(name)+'　'+(100*p).toFixed(2)+'%';$('prob').append(row)}
 $('compare').hidden=selected<0||!samples[selected];$('ref').textContent=reference&&selected>=0?t('reference')+' · '+label(samples[selected].reference)+(probs.length?' — '+t(probs[0][0]===samples[selected].reference?'match':'different'):''):'';
 document.querySelectorAll('.thumb').forEach((b,i)=>b.setAttribute('aria-pressed',String(i===selected)));paintBoxes();
}
function reset(){ticket++;reference=false;$('toggle').checked=true;$('details').open=false;if(objectURL){URL.revokeObjectURL(objectURL);objectURL=''}}
let browserDetector=false;
async function run(file,seq,fallback){try{if(browserDetector){
 const {detect}=await import('./detect.js');const output=await detect(file);if(seq!==ticket)return;data=output;mode='live';render();return
}const r=await fetch('./api/scan',{method:'POST',headers:{'Content-Type':file.type},body:file});if(!r.ok)throw Error();const output=await r.json();if(seq!==ticket)return;data=output;mode='live'}catch{if(seq!==ticket)return;data=fallback||{};mode=fallback?'cached':'offline'}render()}
function choose(i){reset();selected=i;source='./assets/'+samples[i].file;data=samples[i];mode='cached';$('upload').value='';render();
 if(liveClassification){const seq=ticket;fetch(source).then(r=>r.blob()).then(blob=>{if(seq===ticket)run(blob,seq,samples[i])}).catch(()=>{});}}
let liveClassification=false;
$('upload').onchange=()=>{const file=$('upload').files[0];if(!file)return;if(!['image/png','image/jpeg'].includes(file.type)||file.size>8*1024*1024){$('scanState').textContent=t('big');return}reset();selected=-1;objectURL=URL.createObjectURL(file);source=objectURL;data={};mode='loading';render();run(file,ticket,null)};
$('scan').onload=paintBoxes;new ResizeObserver(paintBoxes).observe($('scan'));
$('toggle').onchange=render;$('compare').onclick=()=>{reference=!reference;render()};
$('distance').oninput=$('traffic').onchange=estimate;$('language').onclick=()=>{lang=lang==='en'?'fr':'en';$('sent').textContent='';translate()};
document.querySelectorAll('.contact').forEach(b=>b.onclick=()=>$('dialog').showModal());$('close').onclick=()=>$('dialog').close();
$('form').onsubmit=async e=>{e.preventDefault();const btn=e.submitter;btn.disabled=true;
 try{const res=await fetch('./api/contact',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(Object.fromEntries(new FormData(e.target)))});if(!res.ok||!(await res.json()).sent)throw Error();e.target.reset();$('sent').textContent=t('sent')}catch{$('sent').textContent=t('mailfail')}finally{btn.disabled=false}};
$('try').onclick=()=>{const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;document.body.classList.add('zoom');setTimeout(()=>{$('projects').scrollIntoView({behavior:reduced?'instant':'smooth'});document.body.classList.remove('zoom');document.querySelector('.thumb')?.focus({preventScroll:true})},reduced?0:420)};
translate();
async function init(){[samples,grid]=await Promise.all(['samples','eta'].map(n=>fetch('./assets/'+n+'.json').then(r=>r.json())));samples.forEach((s,i)=>{const b=document.createElement('button');b.className='thumb';const img=new Image();img.src='./assets/'+s.file;img.alt='';b.append(img);b.onclick=()=>choose(i);$('samples').append(b)});choose(0);translate();
 try{const r=await fetch('./api/status');const status=await r.json();browserDetector=status.browserDetector===true;liveClassification=status.classifier===true;if(liveClassification&&selected===0)choose(0)}catch{}}
init().catch(()=>{$('scanState').textContent=t('offline')});
