{
const CFG=window.APP_CONFIG||{};
const CLOUD=!!(CFG.supabaseUrl&&CFG.supabaseAnonKey)&&!/[?&]demo\b/.test(location.search); // ?demo = try it without an account
const SUBJ={math:{name:'رياضيات',ic:'i-math'},arabic:{name:'لغتي العربية',ic:'i-arabic'},english:{name:'English',ic:'i-english'}};
const ORDER=['arabic','math','english'];
const GRADES=['','الأول','الثاني','الثالث','الرابع','الخامس','السادس','السابع','الثامن','التاسع','العاشر','الحادي عشر','الثاني عشر'];
const THEMES={blue:{k:'#2346d8',k2:'#ff8a1f',kd:'#1a32a3',scene:'rocket',name:'أزرق'},pink:{k:'#d93a6e',k2:'#13b5a6',kd:'#a8244f',scene:'balloon',name:'وردي'},green:{k:'#0f8a62',k2:'#ffb020',kd:'#0a6247',scene:'balloon',name:'أخضر'},purple:{k:'#6a3fd1',k2:'#ff6f91',kd:'#4b2a9e',scene:'rocket',name:'بنفسجي'}};
const BADGES=[
 {id:'first',name:'أول خطوة',desc:'أنهيت أول درس'},
 {id:'perfect',name:'العلامة الكاملة',desc:'كل الأجوبة صح من أول مرة'},
 {id:'day3',name:'بطل اليوم',desc:'أنهيت المواد الثلاث في يوم'},
 {id:'s3',name:'٣ أيام متتالية',desc:'حلّيت ٣ أيام دراسية ورا بعض'},
 {id:'s7',name:'أسبوع ونص',desc:'٧ أيام دراسية متتالية'},
 {id:'st100',name:'١٠٠ نجمة',desc:'جمعت ١٠٠ نجمة'},
 {id:'st500',name:'نجم المنصة',desc:'جمعت ٥٠٠ نجمة'}
];
const START_GIFTS=[{name:'آيس كريم',cost:40},{name:'نص ساعة ألعاب إضافية',cost:60},{name:'تختار عشاء العائلة',cost:90},{name:'لعبة صغيرة',cost:180},{name:'طلعة مميزة',cost:300}];

const $=s=>document.querySelector(s);
const app=$('#app');
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ic=(id,cls='')=>`<svg class="${cls}" aria-hidden="true"><use href="#${id}"/></svg>`;
const pad2=n=>String(n).padStart(2,'0');
const dstr=d=>`${d.getFullYear()}-${pad2(d.getMonth()+1)}-${pad2(d.getDate())}`;
const today=()=>dstr(new Date());
const parseD=s=>{const [y,m,d]=String(s).split('-').map(Number);return new Date(y,(m||1)-1,d||1)};
const fmtD=s=>{try{return parseD(s).toLocaleDateString('ar-OM',{weekday:'long',day:'numeric',month:'long'})}catch(e){return s}};
const isSchool=d=>d.getDay()!==5&&d.getDay()!==6;
const prevSchool=s=>{const d=parseD(s);do{d.setDate(d.getDate()-1)}while(!isSchool(d));return dstr(d)};
const toast=m=>{const t=$('#toast');t.textContent=m;t.classList.add('on');clearTimeout(toast.h);toast.h=setTimeout(()=>t.classList.remove('on'),2600)};
const shuffle=a=>{const b=a.slice();for(let i=b.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[b[i],b[j]]=[b[j],b[i]]}return b};
const norm=s=>String(s??'').trim().toLowerCase()
 .replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[۰-۹]/g,d=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(d))
 .replace(/[ً-ْـ]/g,'').replace(/[أإآ]/g,'ا').replace(/ى/g,'ي').replace(/ة$/,'ه')
 .replace(/[,٬،\s]+/g,' ').replace(/(\d) (?=\d)/g,'$1').replace(/[.!؟?]+$/,'').trim();
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);

/* ---------- state ---------- */
const S={user:null,family:{name:'',pin:'1234'},kids:[],sets:[],gifts:[],requests:[],progress:{}};
const blankP=()=>({earned:0,spent:0,streak:0,best:0,lastDay:'',badges:[],done:{},wrong:[]});
const prog=k=>Object.assign(blankP(),S.progress[k]||{});
const kidOf=k=>S.kids.find(x=>x.id===k)||{name:'',grade:1,theme:'blue'};
const kidName=k=>kidOf(k).name;
const gradeTxt=g=>'الصف '+(GRADES[g]||g);
const thc=k=>'th-'+(THEMES[kidOf(k).theme]?kidOf(k).theme:'blue')+(kidOf(k).grade<=2?' young':'');
const young=k=>kidOf(k).grade<=2;

/* ---------- backends ---------- */
// Demo: everything in this browser's localStorage, sample questions instead of AI.
const Demo={
 KEY:'fam-demo-v1',
 d:null,
 read(){try{this.d=JSON.parse(localStorage.getItem(this.KEY)||'null')}catch(e){this.d=null}return this.d},
 write(){try{localStorage.setItem(this.KEY,JSON.stringify(this.d))}catch(e){}},
 async init(){this.read();return this.d&&this.d.user||null},
 async signIn(email){this.read();if(!this.d)this.d={user:null,family:{name:'',pin:'1234'},kids:[],sets:[],gifts:START_GIFTS.map(g=>({id:uid(),...g})),requests:[],progress:{}};this.d.user={email};this.write();return {user:this.d.user}},
 async signUp(email){return this.signIn(email)},
 async signOut(){if(this.d){this.d.user=null;this.write()}},
 async resetPassword(){},
 async updatePassword(){return this.d.user},
 async load(){const d=this.d;Object.assign(S,{family:d.family,kids:d.kids,sets:d.sets,gifts:d.gifts,requests:d.requests,progress:d.progress})},
 sync(){Object.assign(this.d,{family:S.family,kids:S.kids,sets:S.sets,gifts:S.gifts,requests:S.requests,progress:S.progress});this.write()},
 async saveFamily(){this.sync()},
 async addKid(k){const r={id:uid(),...k};S.kids.push(r);this.sync();return r},
 async delKid(id){S.kids=S.kids.filter(k=>k.id!==id);S.sets=S.sets.filter(s=>s.kid!==id);delete S.progress[id];this.sync()},
 async saveProgress(){this.sync()},
 async addGift(g){const r={id:uid(),...g};S.gifts.push(r);this.sync();return r},
 async delGift(){this.sync()},
 async addRequest(r){const x={id:uid(),...r};S.requests.unshift(x);this.sync();return x},
 async setRequest(){this.sync()},
 async delSet(id){S.sets=S.sets.filter(s=>s.id!==id);this.sync()},
 async isAdmin(){return true},
 async adminStats(){const d=new Date().toISOString();return {totals:{families:3,kids:5,sets:14,sets_today:4,uploads:6,suggests:8,solved:11},families:[
  {email:'sister@example.test',joined:d,last_login:d,kids:2,grades:'2،5',uploads:4,suggests:3,solved:6,last_active:d},
  {email:'brother@example.test',joined:new Date(Date.now()-864e5).toISOString(),last_login:null,kids:1,grades:'3',uploads:0,suggests:0,solved:0,last_active:null},
  {email:'demo@example.test',joined:new Date(Date.now()-3*864e5).toISOString(),last_login:d,kids:2,grades:'1،4',uploads:2,suggests:5,solved:5,last_active:new Date(Date.now()-5*36e5).toISOString()}]}},
 async generate({kid,subject,date,note,files,mode},step){
  if(mode!=='suggest'){step('نجهز الصور…');for(const f of files)await prepFile(f)}
  step('نكتب الأسئلة…');await new Promise(r=>setTimeout(r,1400));
  const set={id:uid(),kid,subject,date,title:(note||(mode==='suggest'?'درس مقترح':'مراجعة الدرس')).slice(0,40)+' (تجريبي)',questions:demoQuestions(subject,young(kid))};
  S.sets.push(set);this.sync();return set;
 }
};
function demoQuestions(subject,yg){
 if(subject==='english')return [
  {t:'mc',q:'Which one is a fruit?',options:['Apple','Chair','Car'],a:0,why:'An apple is a fruit.',pic:'🍎'},
  {t:'tf',q:'A cat says "moo".',a:false,why:'A cat says "meow".'},
  {t:'fill',q:'Complete: b _ g (a big red one!)',a:['a','bag'],why:'b-a-g spells bag.'},
  {t:'order',q:'Put the words in order.',items:['I','like','my','school'],why:'I like my school.'}];
 if(subject==='math')return [
  {t:'mc',q:'كم تفاحة؟',pic:'🍎🍎🍎🍎',options:['3','4','5'],a:1,why:'نعدّ: ١، ٢، ٣، ٤.'},
  {t:'fill',q:yg?'3 + 2 = ?':'24 + 18 = ?',ltr:true,a:[yg?'5':'42'],why:yg?'٣ ونضيف ٢ يصير ٥.':'٢٤ + ١٨ = ٤٢.'},
  {t:'tf',q:yg?'5 أكبر من 3':'٧ × ٨ = ٥٦',a:true,why:yg?'٥ أكبر من ٣.':'٧ × ٨ = ٥٦ صح.'},
  {t:'order',q:'رتّب من الأصغر للأكبر',items:['2','5','8','9'],ltr:true,why:'٢ ثم ٥ ثم ٨ ثم ٩.'}];
 return [
  {t:'mc',q:'أي كلمة تبدأ بحرف الميم؟',options:['موز','بيت','قلم'],a:0,why:'موز تبدأ بالميم.',pic:'م'},
  {t:'tf',q:'كلمة "شمس" فيها حرف السين.',a:true,why:'ش - م - س.'},
  {t:'fill',q:'أكمل: ذهب الولد إلى ال...درسة',a:['م','مدرسة'],why:'المدرسة.'},
  {t:'order',q:'رتّب الكلمات لتكوّن جملة',items:['أحب','القراءة','كثيرا'],why:'أحب القراءة كثيرا.'}];
}

// Cloud: Supabase login + database + private photo storage; questions come from the "generate" function.
const Cloud={
 sb:null,
 async init(){
  const {createClient}=await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm');
  this.recovery=/type=recovery/.test(location.hash);
  this.sb=createClient(CFG.supabaseUrl,CFG.supabaseAnonKey,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
  this.sb.auth.onAuthStateChange(ev=>{if(ev==='PASSWORD_RECOVERY'){this.recovery=true;go({view:'newpw'})}});
  const {data}=await this.sb.auth.getSession();
  return data.session?data.session.user:null;
 },
 async signIn(email,password){const {data,error}=await this.sb.auth.signInWithPassword({email,password});if(error)throw error;return {user:data.user}},
 async signUp(email,password){const {data,error}=await this.sb.auth.signUp({email,password});if(error)throw error;return {user:data.session?data.user:null,confirm:!data.session}},
 async signOut(){await this.sb.auth.signOut()},
 async resetPassword(email){const {error}=await this.sb.auth.resetPasswordForEmail(email,{redirectTo:location.origin+location.pathname});if(error)throw error},
 async updatePassword(password){const {data,error}=await this.sb.auth.updateUser({password});if(error)throw error;this.recovery=false;history.replaceState(null,'',location.pathname);return data.user},
 chk(r){if(r.error)throw r.error;return r.data},
 async load(){
  const sb=this.sb;
  let fam=this.chk(await sb.from('families').select('*').maybeSingle());
  if(!fam){
   fam=this.chk(await sb.from('families').insert({}).select().single());
   this.chk(await sb.from('gifts').insert(START_GIFTS));
  }
  const since=dstr(new Date(Date.now()-90*864e5));
  const [kids,sets,gifts,reqs,progs]=await Promise.all([
   sb.from('kids').select('*').order('created_at'),
   sb.from('sets').select('id,kid_id,subject,date,title,questions').gte('date',since).order('date'),
   sb.from('gifts').select('*').order('cost'),
   sb.from('requests').select('*').order('created_at',{ascending:false}).limit(60),
   sb.from('progress').select('*')
  ].map(p=>p.then(r=>this.chk(r))));
  S.family={name:fam.name||'',pin:fam.pin||'1234'};
  S.kids=kids.map(k=>({id:k.id,name:k.name,grade:k.grade,theme:k.theme}));
  S.sets=sets.map(this.mapSet);
  S.gifts=gifts.map(g=>({id:g.id,name:g.name,cost:g.cost}));
  S.requests=reqs.map(r=>({id:r.id,kid:r.kid_id,gift:r.gift,cost:r.cost,status:r.status,at:r.created_at}));
  S.progress={};progs.forEach(p=>S.progress[p.kid_id]=p.data||{});
 },
 mapSet:s=>({id:s.id,kid:s.kid_id,subject:s.subject,date:s.date,title:s.title,questions:s.questions}),
 async saveFamily(){this.chk(await this.sb.from('families').update({name:S.family.name,pin:S.family.pin}).eq('id',S.user.id))},
 async addKid(k){const r=this.chk(await this.sb.from('kids').insert(k).select().single());const x={id:r.id,name:r.name,grade:r.grade,theme:r.theme};S.kids.push(x);return x},
 async delKid(id){this.chk(await this.sb.from('kids').delete().eq('id',id));S.kids=S.kids.filter(k=>k.id!==id);S.sets=S.sets.filter(s=>s.kid!==id);delete S.progress[id]},
 async saveProgress(k,p){this.chk(await this.sb.from('progress').upsert({kid_id:k,data:p,updated_at:new Date().toISOString()}))},
 async addGift(g){const r=this.chk(await this.sb.from('gifts').insert(g).select().single());const x={id:r.id,name:r.name,cost:r.cost};S.gifts.push(x);return x},
 async delGift(id){this.chk(await this.sb.from('gifts').delete().eq('id',id))},
 async addRequest(r){const x=this.chk(await this.sb.from('requests').insert({kid_id:r.kid,gift:r.gift,cost:r.cost}).select().single());const y={id:x.id,kid:x.kid_id,gift:x.gift,cost:x.cost,status:x.status,at:x.created_at};S.requests.unshift(y);return y},
 async setRequest(id,st){this.chk(await this.sb.from('requests').update({status:st}).eq('id',id))},
 async delSet(id){this.chk(await this.sb.from('sets').delete().eq('id',id));S.sets=S.sets.filter(s=>s.id!==id)},
 async isAdmin(){try{const {data,error}=await this.sb.rpc('is_admin');return !error&&data===true}catch(e){return false}},
 async adminStats(){return this.chk(await this.sb.rpc('admin_stats'))},
 async generate({kid,subject,date,note,files,mode},step){
  const paths=[];
  for(let i=0;mode!=='suggest'&&i<files.length;i++){
   step(`نرفع الصور (${i+1} من ${files.length})…`);
   const f=await prepFile(files[i]);
   const path=`${S.user.id}/${date}/${uid()}.${f.ext}`;
   this.chk(await this.sb.storage.from('lessons').upload(path,f.blob,{contentType:f.type,upsert:false}));
   paths.push(path);
  }
  step(mode==='suggest'?'نختار درس مناسب للصف ونكتب الأسئلة… (حوالي دقيقة)':'نقرأ الدرس ونكتب الأسئلة… (حوالي دقيقة)');
  const {data,error}=await this.sb.functions.invoke('generate',{body:{kid_id:kid,subject,date,note,paths,mode}});
  if(error){let b={};try{b=await error.context.json()}catch(e){}const e=new Error(b.error||'fn');e.code=b.error;e.status=error.context&&error.context.status;e.detail=[b.error,b.status||e.status].filter(Boolean).join(' ');throw e}
  const set=this.mapSet(data.set);if(!S.sets.some(x=>x.id===set.id))S.sets.push(set);return set;
 }
};
const API=CLOUD?Cloud:Demo;

async function prepFile(f){
 if(f.type==='application/pdf'){if(f.size>10*1024*1024)throw Object.assign(new Error('big'),{code:'big'});return {blob:f,ext:'pdf',type:'application/pdf'}}
 let bmp;try{bmp=await createImageBitmap(f,{imageOrientation:'from-image'})}catch(e){throw Object.assign(new Error('img'),{code:'img'})}
 const s=Math.min(1,1600/Math.max(bmp.width,bmp.height));
 const c=document.createElement('canvas');c.width=Math.round(bmp.width*s);c.height=Math.round(bmp.height*s);
 c.getContext('2d').drawImage(bmp,0,0,c.width,c.height);
 const blob=await new Promise(r=>c.toBlob(r,'image/jpeg',.85));
 return {blob,ext:'jpg',type:'image/jpeg'};
}
const ERRS={limit:'وصلت حد اليوم من الدروس، جرّب بكرة.','not lesson':'الصور ما يبين فيها درس. صوّر صفحة الكتاب أو ورقة النشاط بوضوح.',busy:'الخدمة مشغولة الحين، جرّب بعد دقيقة.',refused:'ما قدرنا نجهز أسئلة من هذي الصور.','few questions':'ما طلع عدد كافي من الأسئلة، جرّب صور أوضح.',img:'وحدة من الصور ما انفتحت، جرّب صورة ثانية.',big:'ملف الـPDF كبير، الحد ١٠ ميقا.',login:'انتهت الجلسة، سجّل دخول مرة ثانية.'};
const errMsg=e=>ERRS[e&&e.code]||(navigator.onLine===false?'ما في إنترنت.':'صار خطأ، جرّب مرة ثانية.'+(e&&e.detail?` (رمز: ${e.detail})`:''));
async function safe(fn,msg){try{return await fn()}catch(e){console.error(e);toast(msg||errMsg(e));return null}}

/* ---------- view state ---------- */
let V={view:'loading'};
let Q=null;
let pinBuf='';
const go=v=>{V=v;render();window.scrollTo(0,0)};

function kidSets(k){
 const t=today();
 return S.sets.filter(s=>s.kid===k&&Array.isArray(s.questions)&&s.questions.length&&(!s.date||s.date<=t))
  .sort((a,b)=>String(a.date).localeCompare(String(b.date))||ORDER.indexOf(a.subject)-ORDER.indexOf(b.subject));
}
function dayPlan(k){
 const t=today(),p=prog(k),all=kidSets(k);
 const todays=all.filter(s=>s.date===t);
 const late=all.filter(s=>s.date<t&&!p.done[s.id]);
 const past=all.filter(s=>s.date<t&&p.done[s.id]).reverse();
 return {todays,late,past,p};
}

/* ---------- scenes ---------- */
function scene(th){
 const t=THEMES[th]||THEMES.blue;
 if(t.scene==='rocket')return`<svg class="scene" viewBox="0 0 400 400" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
<rect width="400" height="400" fill="${t.kd}"/><circle cx="330" cy="70" r="120" fill="${t.k}"/><circle cx="330" cy="70" r="70" fill="#fff" opacity=".1"/>
${Array.from({length:26},(_,i)=>{let s=(i+3)*16807%2147483647;const x=s%400;s=s*16807%2147483647;const y=s%300;return`<circle cx="${x}" cy="${y}" r="${1+i%3}" fill="#fff" opacity="${.4+(i%4)/6}"/>`}).join('')}
<circle cx="70" cy="420" r="150" fill="${t.k2}"/><circle cx="40" cy="380" r="18" fill="#000" opacity=".14"/><circle cx="120" cy="330" r="10" fill="#000" opacity=".14"/>
<g transform="translate(250 120) rotate(28)">
<path d="M0 150c-24-30-26-110 0-150 26 40 24 120 0 150z" fill="#fff"/><path d="M0 150c-10-30-11-110 0-150 26 40 24 120 0 150z" fill="#e6eaf7"/>
<path d="M-12 40c3-18 7-30 12-40 5 10 9 22 12 40z" fill="#e2453c"/>
<circle cy="70" r="13" fill="${t.k}" stroke="${t.k2}" stroke-width="5"/><circle cx="-4" cy="66" r="4" fill="#fff" opacity=".6"/>
<path d="M-17 110l-20 38 22-8zM17 110l20 38-22-8z" fill="${t.k2}"/>
<path d="M-9 152c3 26 6 34 9 46 3-12 6-20 9-46z" fill="#ffc21a"/><path d="M-4 152c1 14 3 20 4 28 1-8 3-14 4-28z" fill="#fff"/>
</g></svg>`;
 return`<svg class="scene" viewBox="0 0 400 400" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
<rect width="400" height="400" fill="${t.k}"/><circle cx="330" cy="80" r="56" fill="#ffc21a"/><circle cx="330" cy="80" r="80" fill="#ffc21a" opacity=".22"/>
<g fill="#fff" opacity=".9"><ellipse cx="80" cy="110" rx="56" ry="20"/><ellipse cx="112" cy="96" rx="34" ry="22"/><ellipse cx="350" cy="240" rx="48" ry="16"/><ellipse cx="372" cy="228" rx="26" ry="16"/></g>
<path d="M0 360q100-60 200-10t200-20v70H0z" fill="${t.k2}"/><path d="M0 385q120-40 230 0t170-10v25H0z" fill="#000" opacity=".18"/>
<g transform="translate(230 70)">
<path d="M0 0c-62 0-90 46-90 88 0 46 46 80 70 108h40c24-28 70-62 70-108C90 46 62 0 0 0z" fill="${t.k2}"/>
<path d="M0 0c-26 0-40 46-40 88 0 46 22 80 30 108h20c8-28 30-62 30-108C40 46 26 0 0 0z" fill="#ffc21a"/>
<path d="M0 0c-8 0-12 46-12 88 0 46 8 80 8 108h8c0-28 8-62 8-108C12 46 8 0 0 0z" fill="#fff"/>
<path d="M-20 196l4 26M20 196l-4 26" stroke="#5a2a14" stroke-width="3"/>
<rect x="-20" y="222" width="40" height="28" rx="5" fill="#a0522d"/><rect x="-20" y="222" width="40" height="7" fill="#7a3b1c"/>
</g></svg>`;
}

/* ---------- auth + setup ---------- */
const demoBar=()=>CLOUD?'':'<div class="demo">نسخة تجريبية: البيانات في هذا الجهاز بس، والأسئلة أمثلة.</div>';
// first visit on this device → sign-up form; anyone who has logged in here before → login form
const SEEN='fam-seen-v1';
const authMode=()=>{try{return localStorage.getItem(SEEN)?'in':'up'}catch(e){return 'up'}};
const markSeen=()=>{try{localStorage.setItem(SEEN,'1')}catch(e){}};
function authView(){
 if(V.mode==='forgot')return`${demoBar()}<div class="box th-blue"><h1 style="text-align:center">نسيت كلمة السر</h1>
 <p class="mut" style="text-align:center">اكتب إيميلك، ونرسل لك رابط تختار منه كلمة سر جديدة.</p>
 <form id="forgotf"><div class="field"><label for="em">الإيميل</label><input id="em" type="email" autocomplete="email" required dir="ltr" value="${esc(V.email||'')}"></div>
 ${V.err?`<div class="err">${esc(V.err)}</div>`:''}${V.msg?`<div class="ok-msg">${esc(V.msg)}</div>`:''}
 <button class="go wide" style="margin-top:18px" ${V.busy?'disabled':''}>أرسل الرابط</button></form>
 <p style="text-align:center;margin-top:14px"><button class="link" data-auth="in">رجوع للدخول</button></p></div>`;
 const up=V.mode==='up';
 return`${demoBar()}<div class="box th-blue"><h1 style="text-align:center">منصة المراجعة اليومية</h1>
 <p class="mut" style="text-align:center">صوّر درس اليوم، وأولادك يلقون مراجعة جاهزة بشكل لعبة.</p>
 <form id="authf">
  <div class="field"><label for="em">الإيميل</label><input id="em" type="email" autocomplete="email" required dir="ltr" value="${esc(V.email||'')}"></div>
  <div class="field"><label for="pw">كلمة السر</label><input id="pw" type="password" autocomplete="${up?'new-password':'current-password'}" minlength="8" required dir="ltr">${up?'<div class="mut" style="font-size:14px;margin-top:4px">اختر كلمة سر جديدة، ٨ حروف أو أكثر</div>':''}</div>
  ${V.err?`<div class="err">${esc(V.err)}</div>`:''}${V.msg?`<div class="ok-msg">${esc(V.msg)}</div>`:''}
  <button class="go wide" style="margin-top:18px" ${V.busy?'disabled':''}>${up?'افتح حساب للعائلة':'دخول'}</button>
 </form>
 ${up?'':'<p style="text-align:center;margin-top:10px"><button class="link" data-auth="forgot">نسيت كلمة السر؟</button></p>'}
 <p style="text-align:center;margin-top:14px">${up?'عندك حساب؟':'أول مرة؟'} <button class="link" data-auth="${up?'in':'up'}">${up?'سجّل دخول':'افتح حساب جديد'}</button></p>
 <p class="note" style="text-align:center">الحساب لولي الأمر. الأولاد يدخلون من نفس الجهاز بدون كلمة سر.</p></div>`;
}
function newPwView(){
 return`<div class="box th-blue"><h1 style="text-align:center">كلمة سر جديدة</h1>
 <form id="newpwf"><div class="field"><label for="npw">كلمة السر الجديدة</label><input id="npw" type="password" autocomplete="new-password" minlength="8" required dir="ltr"></div>
 ${V.err?`<div class="err">${esc(V.err)}</div>`:''}
 <button class="go wide" style="margin-top:18px" ${V.busy?'disabled':''}>احفظ وادخل</button></form>
 <p class="note" style="text-align:center">٨ حروف أو أكثر.</p></div>`;
}
function kidForm(){
 const th=V.newTheme||Object.keys(THEMES)[S.kids.length%4];
 return`<form id="kidf" class="${'th-'+th}">
  <div class="field"><label for="kname">اسم الطفل</label><input id="kname" required maxlength="40"></div>
  <div class="field"><label for="kgrade">الصف</label><select id="kgrade">${GRADES.slice(1,7).map((g,i)=>`<option value="${i+1}">الصف ${g}</option>`).join('')}</select></div>
  <div class="field"><span class="lab">اللون</span><div class="choices">${Object.keys(THEMES).map(t=>`<button type="button" class="swatch th-${t} ${t===th?'on':''}" data-theme="${t}" aria-label="${THEMES[t].name}"></button>`).join('')}</div></div>
  <button class="go" style="margin-top:14px">أضف</button></form>`;
}
function setupView(){
 return`${demoBar()}<div class="box"><h1>أهلاً بك!</h1><p class="mut">أضف أولادك عشان نجهز لكل واحد صفحته.</p>
 ${S.kids.map(k=>`<div class="kidrow ${thc(k.id)}"><b>${esc(k.name)} · <span class="mut">${gradeTxt(k.grade)}</span></b></div>`).join('')}
 ${kidForm()}
 ${S.kids.length?`<button class="go wide" style="margin-top:24px;background:var(--ok)" data-go="home">خلصت، يلا نبدأ</button><p class="note">بعدها: لرفع درس أو طلب اقتراح، اضغط "ولي الأمر · رفع الدروس" فوق، والرمز المبدئي 1234.</p>`:''}</div>`;
}

/* ---------- kid views ---------- */
function home(){
 const card=k=>{const p=prog(k.id);const pl=dayPlan(k.id);const left=pl.todays.filter(s=>!p.done[s.id]).length+pl.late.length;
  return `<button class="half ${thc(k.id)}" data-kid="${esc(k.id)}">${scene(k.theme)}<div class="lbl"><div class="nm">${esc(k.name)}</div><div class="gr">${gradeTxt(k.grade)}</div>
  <div class="mini"><span>${ic('i-star')} ${p.earned-p.spent} نجمة</span><span>${left?left+' دروس تنتظرك':pl.todays.length?'خلصت اليوم':'ما في دروس اليوم'}</span></div></div></button>`};
 return `${demoBar()}<div class="top"><div class="brand">${esc(S.family.name||'منصتنا')}</div><button class="pbtn" data-go="pin">${ic('i-camera')} ولي الأمر · رفع الدروس</button></div>
 <div class="halves">${S.kids.map(card).join('')}</div>
 <p class="hint mut">${fmtD(today())} · اضغط على اسمك وابدأ</p>`;
}
function kidView(k){
 const {todays,late,past,p}=dayPlan(k);
 const bySub=s=>todays.find(x=>x.subject===s&&!p.done[x.id])||todays.find(x=>x.subject===s);
 const stop=s=>{const st=bySub(s);if(!st)return`<button class="stop none" data-suggest="${s}"><div class="disc">${ic(SUBJ[s].ic)}</div><b>${SUBJ[s].name}</b><span>ما في درس · اطلب مراجعة ✨</span></button>`;
  const d=p.done[st.id];return`<button class="stop ${d?'done':''}" data-set="${esc(st.id)}"><div class="disc">${ic(SUBJ[s].ic)}${d?`<span class="badge">${ic('i-check')}</span>`:''}</div><b>${SUBJ[s].name}</b><span>${d?`${d.s} من ${d.t}`:esc(st.title||'')}</span></button>`};
 const shown=new Set(ORDER.map(bySub).filter(Boolean).map(s=>s.id));
 const extra=todays.filter(s=>!shown.has(s.id));
 const setCard=(s,tag)=>{const d=p.done[s.id];return`<button class="card" data-set="${esc(s.id)}"><div class="row"><h3>${esc(SUBJ[s.subject]?.name||s.subject)}</h3>${tag}</div><div>${esc(s.title||'')}</div><div class="mut" style="font-size:14px">${s.date?fmtD(s.date):''} · ${s.questions.length} أسئلة${d?` · ${d.s}/${d.t}`:''}</div></button>`};
 const nothing=!todays.length&&!late.length;
 return `<div class="${thc(k)}"><div class="kband"><div class="wrap">
  <div class="khead"><button class="back" data-go="home">→ الرئيسية</button>
   <div class="stats"><div class="stat">${ic('i-star')}${p.earned-p.spent}<small>نجمة</small></div><div class="stat">${ic('i-fire')}${p.streak}<small>أيام ورا بعض</small></div></div></div>
  <h1 style="margin-top:16px">يا هلا ${esc(kidName(k))}!</h1>
  <div style="opacity:.92">${fmtD(today())}</div>
  <div class="route">${ORDER.map(stop).join('')}<button class="stop chest" data-go="store"><div class="disc">${ic('i-chest')}</div><b>الهدايا</b><span>${p.earned-p.spent} نجمة معك</span></button></div>
 </div></div>
 <div class="wrap">
  ${nothing?`<div class="sec"><div class="empty"><h3>ما في أسئلة جديدة اليوم</h3><p class="mut">بابا وماما بيجهزون دروس جديدة قريب. تقدر تعيد الدروس القديمة تحت.</p></div></div>`:''}
  ${extra.length?`<div class="sec"><h2>دروس إضافية اليوم</h2><div class="cards">${extra.map(s=>setCard(s,p.done[s.id]?'<span class="tag ok">تم</span>':'<span class="tag">جديد</span>')).join('')}</div></div>`:''}
  ${late.length?`<div class="sec"><h2>دروس فاتتك</h2><div class="cards">${late.map(s=>setCard(s,'<span class="tag late">تنتظرك</span>')).join('')}</div></div>`:''}
  <div class="sec"><h2>أوسمتي</h2><div class="badges">${BADGES.map(b=>`<div class="medal ${p.badges.includes(b.id)?'got':''}">${ic('i-medal')}<div><b>${b.name}</b><small>${b.desc}</small></div></div>`).join('')}</div></div>
  ${past.length?`<div class="sec"><h2>راجع دروس سابقة</h2><p class="mut">الإعادة للتمرين، النجوم تنحسب أول مرة بس.</p><div class="cards">${past.slice(0,9).map(s=>setCard(s,'<span class="tag ok">تم</span>')).join('')}</div></div>`:''}
 </div></div>`;
}

async function kidSuggest(k,subject){
 V={view:'kidbusy',kid:k,subject,step:'نجهز لك مراجعة…'};render();
 try{
  const set=await API.generate({kid:k,subject,date:today(),note:'',files:[],mode:'suggest'},s=>{if(V.view==='kidbusy'){V.step=s.replace(/ونكتب الأسئلة.*$/,'').trim()||s;render()}});
  startQuiz(k,set.id);
 }catch(e){console.error(e);toast(errMsg(e));go({view:'kid',kid:k})}
}
function kidBusyView(){
 return`<div class="${thc(V.kid)}"><div class="busy"><div class="spin"></div><h2>نجهز لك مراجعة ${esc(SUBJ[V.subject].name)}</h2><p class="mut">لحظات بس… تقريباً دقيقة.</p></div></div>`;
}

/* ---------- quiz ---------- */
function startQuiz(k,id){
 const set=S.sets.find(s=>s.id===id);if(!set)return;
 Q={kid:k,set,queue:set.questions.map((_,i)=>i),pos:0,first:{},retried:{},answered:false,order:null,fillVal:''};
 go({view:'quiz'});speakCur(true);
}
const curQ=()=>Q.set.questions[Q.queue[Q.pos]];
const isEn=()=>Q.set.subject==='english';
/* speech: the device's own voices. Pick the clearest one, read slowly, pause between question and options. */
const VKEY='fam-voice-v1';
const vPrefs=()=>{try{return Object.assign({ar:'',en:'',rate:'slow'},JSON.parse(localStorage.getItem(VKEY)||'{}'))}catch(e){return {ar:'',en:'',rate:'slow'}}};
const RATES={slower:.6,slow:.75,normal:.9};
let VOICES=[];
function loadVoices(){try{VOICES=speechSynthesis.getVoices()||[]}catch(e){VOICES=[]}return VOICES}
try{speechSynthesis.addEventListener('voiceschanged',()=>{loadVoices();if(V.view==='parent')render()})}catch(e){}
// skip novelty and robotic voices (Apple's sound-effect voices and the old Eloquence set)
const BADV=/^(albert|bad news|bahh|bells|boing|bubbles|cellos|good news|jester|organ|superstar|trinoids|whisper|wobble|zarvox|fred|junior|ralph|kathy|eddy|flo|grandma|grandpa|reed|rocko|sandy|shelley)\b/i;
const voicesFor=lang=>loadVoices().filter(v=>v.lang&&v.lang.toLowerCase().replace('_','-').startsWith(lang)&&!BADV.test(v.name||''));
function voiceScore(v,lang){
 const n=(v.name||'').toLowerCase();let s=0;
 if(/natural|neural|online/.test(n))s+=50;           // Edge / Windows neural voices
 if(/premium|enhanced|siri/.test(n))s+=45;            // Apple downloaded voices
 if(/google/.test(n))s+=30;                           // Chrome / Android
 if(lang==='ar'&&/maged|majed|hamed|zariyah|laila|hoda|naayf|salma|shakir|tarik|mona|amina|fatima/.test(n))s+=10;
 if(lang==='ar'&&/sa|ae|om|eg|kw|qa|bh/.test((v.lang||'').toLowerCase().slice(3)))s+=5;
 if(lang==='en'&&/en-us|en-gb/i.test(v.lang))s+=5;
 if(/compact|espeak/.test(n))s-=40;
 return s;
}
function bestVoice(lang){
 const list=voicesFor(lang);if(!list.length)return null;
 const want=vPrefs()[lang];const chosen=want&&list.find(v=>v.voiceURI===want||v.name===want);
 return chosen||list.slice().sort((a,b)=>voiceScore(b,lang)-voiceScore(a,lang))[0];
}
const cleanSay=(t,en)=>String(t??'').replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/gu,'').replace(/_{2,}|\.{3,}|…/g,en?' blank ':' فراغ ').replace(/\s+/g,' ').trim();
function speakParts(parts,en,opts={}){
 try{const ss=window.speechSynthesis;if(!ss)return;ss.cancel();
  const v=bestVoice(en?'en':'ar');const base=RATES[vPrefs().rate]||.75;
  const rate=opts.rate||(Q&&young(Q.kid)?base*.92:base);
  parts.map(t=>cleanSay(t,en)).filter(Boolean).forEach(t=>{const u=new SpeechSynthesisUtterance(t);u.lang=v?v.lang:(en?'en-US':'ar-SA');if(v)u.voice=v;u.rate=rate;u.pitch=1;ss.speak(u)});
 }catch(e){}
}
const speak=(text,en)=>speakParts([text],en);
function speakCur(auto){
 if(!Q)return;if(auto&&!young(Q.kid))return;
 const q=curQ();const en=isEn();
 const parts=[q.say||q.q];
 if(q.pic&&/[\p{L}\d]/u.test(q.pic)&&!/\p{Extended_Pictographic}/u.test(q.pic))parts.push(q.pic);
 if(q.t==='mc'&&!q.say&&(young(Q.kid)||!auto)){parts.push(en?'Choose:':'اختر:');q.options.forEach(o=>parts.push(o))}
 if(q.t==='tf'&&!q.say)parts.push(en?'True, or false?':'صح، أو خطأ؟');
 speakParts(parts,en);
}
function quizView(){
 const q=curQ(),n=Q.set.questions.length,doneN=Object.keys(Q.first).length;
 const dir=isEn()?'ltr':'';
 let body='';
 const fb=Q.answered?feedback(q):'';
 if(q.t==='mc'){
  body=`<div class="opts ${q.ltr?'ltr':dir}">${q.options.map((o,i)=>{let c='';if(Q.answered){if(i===q.a)c='right';else if(i===Q.pick)c='wrong'}return`<button class="opt ${c}" data-opt="${i}" ${Q.answered?'disabled':''}>${esc(o)}</button>`}).join('')}</div>`;
 }else if(q.t==='tf'){
  const L=isEn()?['True','False']:['صح','خطأ'];
  body=`<div class="opts">${[true,false].map((v,i)=>{let c='';if(Q.answered){if(v===q.a)c='right';else if(v===Q.pick)c='wrong'}return`<button class="opt ${c}" data-tf="${v}" ${Q.answered?'disabled':''}>${L[i]}</button>`}).join('')}</div>`;
 }else if(q.t==='fill'){
  body=`<form class="fill" id="fillf"><input id="fillin" autocomplete="off" inputmode="${/^[\d٠-٩,،\s]+$/.test(String((q.a||[])[0]))?'numeric':'text'}" class="${dir}" value="${esc(Q.fillVal)}" ${Q.answered?'disabled':''} aria-label="الجواب" placeholder="${isEn()?'Answer':'اكتب الجواب'}">${Q.answered?'':'<button class="go">تحقق</button>'}</form>`;
 }else if(q.t==='order'){
  if(!Q.order){let sh=shuffle(q.items.map((_,i)=>i));if(sh.every((v,i)=>v===i)&&sh.length>1)sh.reverse();Q.order={pool:sh,picked:[]}}
  const od=q.ltr?'ltr':dir;
  body=`<div class="slots ${od}">${Q.order.picked.map((i,j)=>`<button class="chip" data-unpick="${j}" ${Q.answered?'disabled':''}>${esc(q.items[i])}</button>`).join('')||`<span class="mut">${isEn()?'Tap the words in order':'اضغط على الكلمات بالترتيب'}</span>`}</div>
  <div class="chips ${od}">${Q.order.pool.map((i,j)=>`<button class="chip" data-pick="${j}">${esc(q.items[i])}</button>`).join('')}</div>
  ${Q.answered?'':`<div class="next"><button class="go" id="ordchk" ${Q.order.pool.length?'disabled':''}>تحقق</button></div>`}`;
 }
 return `<div class="${thc(Q.kid)}"><div class="qtop"><button class="back" data-quit="1">✕</button><div class="bar"><i style="width:${Math.round(doneN/n*100)}%"></i></div><div style="font-weight:800;white-space:nowrap">${doneN}/${n}</div></div>
 <div class="qwrap"><div class="qcard">
  <button class="say" data-say="1" aria-label="اسمع السؤال">${ic('i-speak')}</button>
  <div class="qsub">${esc(SUBJ[Q.set.subject]?.name||'')} · ${esc(Q.set.title||'')}${Q.pos>=Q.set.questions.length?' · محاولة ثانية':''}</div>
  <div class="qtext ${q.ltr?'ltr':dir}">${esc(q.q)}</div>
  ${q.pic?`<div class="pic ${/[\p{L}\d]/u.test(q.pic)&&!/\p{Extended_Pictographic}/u.test(q.pic)?'txt':''} ${q.ltr?'ltr':dir}">${esc(q.pic)}</div>`:''}
  ${body}
 </div>${fb}</div></div>`;
}
function rightText(q){
 if(q.t==='mc')return q.options[q.a];
 if(q.t==='tf')return q.a?(isEn()?'True':'صح'):(isEn()?'False':'خطأ');
 if(q.t==='fill')return (q.a||[])[0];
 if(q.t==='order')return q.items.join(isEn()||q.ltr?' ':' ، ');
 return '';
}
function feedback(q){
 const praise=['أحسنت!','ممتاز!','رائع!','برافو!','شاطر!'];
 const last=Q.pos>=Q.queue.length-1;
 if(Q.ok)return`<div class="fb ok pop">${ic('i-happy')}<div><b>${praise[Q.pos%praise.length]} ${Q.firstTry?'+1 نجمة':''}</b>${q.why?`<div>${esc(q.why)}</div>`:''}</div></div><div class="next"><button class="go" id="nextq">${last?'النتيجة':'التالي ←'}</button></div>`;
 return`<div class="fb no">${ic('i-sad')}<div><b>قريب! الجواب الصحيح: <span class="${isEn()||q.ltr?'ltr':''}" style="display:inline-block">${esc(rightText(q))}</span></b>${q.why?`<div>${esc(q.why)}</div>`:''}${Q.willRetry?'<div class="mut">بنرجع لهذا السؤال مرة ثانية في الآخر.</div>':''}</div></div><div class="next"><button class="go" id="nextq">${last&&!Q.willRetry?'النتيجة':'التالي ←'}</button></div>`;
}
function answer(ok,pick){
 const qi=Q.queue[Q.pos];
 Q.answered=true;Q.ok=ok;Q.pick=pick;
 const firstTime=!(qi in Q.first);
 Q.firstTry=ok&&firstTime;
 if(firstTime)Q.first[qi]=ok;
 Q.willRetry=!ok&&!Q.retried[qi];
 if(Q.willRetry){Q.retried[qi]=true;Q.queue.push(qi)}
 if(!ok&&firstTime){const p=prog(Q.kid);p.wrong=[{q:curQ().q,subject:Q.set.subject,set:Q.set.title||'',date:today()},...(p.wrong||[])].slice(0,40);S.progress[Q.kid]=p}
 render();
 if(ok)speak(['أحسنت','ممتاز','رائع'][Q.pos%3],false);
}
function nextQ(){Q.pos++;Q.answered=false;Q.order=null;Q.fillVal='';if(Q.pos>=Q.queue.length)finish();else{render();speakCur(true)}}
async function saveProgress(k,p){S.progress[k]=p;await safe(()=>API.saveProgress(k,p),'ما قدرنا نحفظ النجوم، تأكد من الإنترنت')}

async function finish(){
 const k=Q.kid,set=Q.set,n=set.questions.length;
 const score=Object.values(Q.first).filter(Boolean).length;
 const p=prog(k);const already=!!p.done[set.id];
 let gain=0,newB=[];
 if(!already){
  gain=score+3+(score===n?2:0);
  p.earned+=gain;
  p.done=Object.assign({},p.done,{[set.id]:{s:score,t:n,subj:set.subject,date:set.date||today(),at:Date.now()}});
  const t=today();
  if(p.lastDay!==t){p.streak=(p.lastDay&&p.lastDay>=prevSchool(t))?p.streak+1:1;p.lastDay=t}
  p.best=Math.max(p.best||0,p.streak);
  const doneToday=kidSets(k).filter(s=>s.date===t&&p.done[s.id]).map(s=>s.subject);
  const conds={first:true,perfect:score===n,day3:ORDER.every(s=>doneToday.includes(s)),s3:p.streak>=3,s7:p.streak>=7,st100:p.earned>=100,st500:p.earned>=500};
  newB=BADGES.filter(b=>conds[b.id]&&!p.badges.includes(b.id));
  p.badges=[...p.badges,...newB.map(b=>b.id)];
 }
 V={view:'result',kid:k,score,n,gain,already,newB};
 render();window.scrollTo(0,0);
 await saveProgress(k,p);
}
function resultView(){
 const {kid,score,n,gain,already,newB}=V;const r=score/n;const st=r>=.9?3:r>=.6?2:1;
 const msg=r===1?'علامة كاملة! أنت بطل':r>=.7?'شغل ممتاز، كمّل كذا':r>=.4?'زين! تمرّن شوي وبتصير أقوى':'ولا يهمك، كل مرة تتعلم أكثر';
 return`<div class="${thc(kid)}"><div class="res">
 <h1>${msg}</h1>
 <div class="bigstars">${[1,2,3].map(i=>`<svg class="${i<=st?'pop':'off'}" viewBox="0 0 24 24"><use href="#i-star"/></svg>`).join('')}</div>
 <div class="score">${score} من ${n}</div><div class="mut">صح من أول محاولة</div>
 ${already?'<div class="mut" style="margin-top:12px">هذي إعادة للتمرين، النجوم انحسبت أول مرة.</div>':`<div class="gain">${ic('i-star')} +${gain} نجمة</div>`}
 ${newB.length?`<h2 style="margin-top:26px">وسام جديد!</h2><div class="badges" style="justify-content:center">${newB.map(b=>`<div class="medal got pop">${ic('i-medal')}<div><b>${b.name}</b><small>${b.desc}</small></div></div>`).join('')}</div>`:''}
 <div class="btns"><button class="go" data-kidgo="${esc(kid)}">رجوع للدروس</button><button class="go alt" data-go="store">متجر الهدايا</button></div>
 </div></div>`;
}

/* ---------- store ---------- */
function storeView(){
 const k=V.kid;const p=prog(k);const have=p.earned-p.spent;
 const mine=S.requests.filter(r=>r.kid===k).slice(0,8);
 const stx={pending:'بانتظار الموافقة',ok:'تمت الموافقة',no:'ما انقبل، رجعت النجوم'};
 return`<div class="${thc(k)}"><div class="kband"><div class="wrap"><div class="khead"><button class="back" data-kidgo="${esc(k)}">→ رجوع</button><div class="stats"><div class="stat">${ic('i-star')}${have}<small>نجمة معك</small></div></div></div><h1 style="margin-top:14px">متجر الهدايا</h1><div style="opacity:.92">اجمع النجوم واطلب هديتك، وبابا أو ماما يوافقون.</div></div></div>
 <div class="wrap sec">
 ${S.gifts.length?`<div class="cards">${S.gifts.map(g=>{const c=Number(g.cost)||0;const pc=Math.min(100,Math.round(have/c*100));return`<div class="gift"><h3>${esc(g.name)}</h3><div class="cost">${ic('i-star')}${c}</div><div class="meter"><i style="width:${pc}%"></i></div><button class="go" style="font-size:18px;min-height:48px" data-req="${esc(g.id)}" ${have<c?'disabled':''}>${have<c?`باقي ${c-have} نجمة`:'اطلبها'}</button></div>`}).join('')}</div>`:'<div class="empty">ما في هدايا للحين.</div>'}
 ${mine.length?`<h2 style="margin-top:28px">طلباتي</h2><ul class="list">${mine.map(r=>`<li class="req"><span>${esc(r.gift)} · ${esc(r.cost)} نجمة</span><span class="tag ${r.status==='ok'?'ok':''}">${stx[r.status]||''}</span></li>`).join('')}</ul>`:''}
 </div></div>`;
}
async function requestGift(gid){
 const k=V.kid,g=S.gifts.find(x=>x.id===gid);if(!g)return;const p=prog(k);const c=Number(g.cost)||0;
 if(p.earned-p.spent<c)return;
 const r=await safe(()=>API.addRequest({kid:k,gift:g.name,cost:c,status:'pending',at:new Date().toISOString()}));if(!r)return;
 p.spent+=c;render();toast('أرسلنا الطلب');
 await saveProgress(k,p);render();
}

/* ---------- parent ---------- */
function pinView(){
 return`<div class="top"><button class="pbtn" data-go="home">→ رجوع</button></div><div class="pin wrap"><h2>صفحة ولي الأمر</h2><p class="mut">اكتب الرمز السري</p>
 <div class="dots">${[0,1,2,3].map(i=>`<i class="${i<pinBuf.length?'on':''}"></i>`).join('')}</div>
 <div class="pad">${[1,2,3,4,5,6,7,8,9,'',0,'⌫'].map(d=>d===''?'<span></span>':`<button data-pin="${d}">${d}</button>`).join('')}</div>
 <p class="note">${S.family.pin==='1234'?'الرمز المبدئي 1234، غيّره من داخل الصفحة.':''}</p></div>`;
}
function pinPress(d){
 if(d==='⌫')pinBuf=pinBuf.slice(0,-1);else if(pinBuf.length<4)pinBuf+=d;
 if(pinBuf.length===4){if(pinBuf===S.family.pin){pinBuf='';go({view:'parent'});if(S.admin===undefined)API.isAdmin().then(x=>{S.admin=x;if(x&&V.view==='parent')render()});return}toast('الرمز غلط');pinBuf=''}
 render();
}
function parentPanel(k){
 const p=prog(k);const sets=kidSets(k);const done=sets.filter(s=>p.done[s.id]);
 const acc=ORDER.map(s=>{const ds=Object.values(p.done).filter(d=>d.subj===s);const a=ds.reduce((x,d)=>x+d.s,0),t=ds.reduce((x,d)=>x+d.t,0);return{s,pc:t?Math.round(a/t*100):null,t}});
 const pend=S.requests.filter(r=>r.kid===k&&r.status==='pending');
 const tdone=sets.filter(s=>s.date===today());
 const recent=S.sets.filter(s=>s.kid===k).slice().sort((a,b)=>String(b.date).localeCompare(String(a.date))).slice(0,5);
 return`<div class="panel ${thc(k)}"><h2>${esc(kidName(k))} <span class="mut" style="font-size:16px">${gradeTxt(kidOf(k).grade)}</span></h2>
 <div class="kv"><div><b>${p.earned-p.spent}</b><small>نجوم متاحة</small></div><div><b>${p.earned}</b><small>كل النجوم</small></div><div><b>${p.streak}</b><small>أيام متتالية (أفضل ${p.best||0})</small></div><div><b>${tdone.filter(s=>p.done[s.id]).length}/${tdone.length}</b><small>دروس اليوم</small></div></div>
 <button class="go wide" style="font-size:18px;min-height:50px" data-upkid="${esc(k)}">${ic('i-camera')} رفع درس لـ${esc(kidName(k))}</button>
 <h3 style="margin-top:14px">نسبة الصح من أول محاولة</h3>
 ${acc.map(a=>`<div class="acc"><span>${SUBJ[a.s].name}</span><div class="meter"><i style="width:${a.pc??0}%"></i></div><span>${a.pc==null?'—':a.pc+'%'}</span></div>`).join('')}
 <h3 style="margin-top:14px">طلبات هدايا</h3>
 ${pend.length?`<ul class="list">${pend.map(r=>`<li class="req"><span>${esc(r.gift)} · ${esc(r.cost)} نجمة</span><span><button class="sbtn ok" data-rq="${esc(r.id)}" data-st="ok">موافق</button> <button class="sbtn no" data-rq="${esc(r.id)}" data-st="no">لا</button></span></li>`).join('')}</ul>`:'<p class="mut" style="margin:4px 0">ما في طلبات جديدة.</p>'}
 <h3 style="margin-top:14px">آخر الدروس المرفوعة</h3>
 ${recent.length?`<ul class="list">${recent.map(s=>`<li class="req"><span>${esc(SUBJ[s.subject]?.name||'')} · ${esc(s.title||'')} <span class="mut">${s.date?fmtD(s.date):''}${p.done[s.id]?` · حلّه ${p.done[s.id].s}/${p.done[s.id].t}`:''}</span></span><span><button class="sbtn" data-view="${esc(s.id)}">عرض</button> <button class="sbtn" data-dels="${esc(s.id)}">${V.confirmDel===s.id?'متأكد؟':'حذف'}</button></span></li>`).join('')}</ul>`:'<p class="mut" style="margin:4px 0">ما في دروس للحين.</p>'}
 <h3 style="margin-top:14px">أسئلة غلط فيها (آخر ${Math.min(8,(p.wrong||[]).length)})</h3>
 ${(p.wrong||[]).length?`<ul class="list">${p.wrong.slice(0,8).map(w=>`<li><b>${esc(SUBJ[w.subject]?.name||'')}</b> · ${esc(w.q)} <span class="mut">(${esc(w.set)})</span></li>`).join('')}</ul>`:'<p class="mut" style="margin:4px 0">ولا غلطة للحين.</p>'}
 <div class="frm"><button class="sbtn" data-bonus="${esc(k)}">+5 نجوم مكافأة</button></div>
 </div>`;
}
function parentView(){
 return`${demoBar()}<div class="top"><button class="pbtn" data-go="home">→ الرئيسية</button><div class="brand">صفحة ولي الأمر</div></div>
 <div class="wrap" style="padding-bottom:40px">
 <div class="uphero th-blue"><div><h2>صوّر درس اليوم</h2><div style="opacity:.92">ارفع صورة الكتاب أو ورقة النشاط، والأسئلة تجهز خلال دقيقة.</div></div><div class="frm"><button class="go" data-go="upload">${ic('i-camera')} رفع درس</button><button class="go" data-addkidtop="1" style="background:transparent;color:#fff;border:3px solid #fff">+ أضف طفل</button></div></div>
 <div class="pgrid">${S.kids.map(k=>parentPanel(k.id)).join('')}</div>
 <div class="pgrid">
  <div class="panel" style="border-top-color:var(--gold)"><h2>الهدايا</h2>
   <ul class="list">${S.gifts.map(g=>`<li class="req"><span>${esc(g.name)} · <b>${esc(g.cost)}</b> نجمة</span><button class="sbtn" data-delg="${esc(g.id)}">حذف</button></li>`).join('')||'<li>ما في هدايا.</li>'}</ul>
   <form class="frm" id="giftf"><input id="gname" placeholder="اسم الهدية" required maxlength="60" style="flex:2 1 10em"><input id="gcost" type="number" min="1" placeholder="كم نجمة" required style="flex:1 1 6em"><button class="sbtn ok">إضافة</button></form>
   <p class="note">كل درس يعطي نجمة لكل جواب صح من أول مرة، +3 لإنهاء الدرس، +2 للعلامة الكاملة. يعني يوم كامل تقريباً ٢٥–٤٥ نجمة.</p>
  </div>
  <div class="panel" style="border-top-color:var(--ink)"><h2>العائلة والإعدادات</h2>
   ${S.kids.map(k=>`<div class="kidrow ${thc(k.id)}"><b>${esc(k.name)} · <span class="mut">${gradeTxt(k.grade)}</span></b><button class="sbtn" data-delk="${esc(k.id)}">${V.confirmKid===k.id?'متأكد؟ يمسح تقدمه':'حذف'}</button></div>`).join('')}
   ${V.addKid?kidForm():'<div class="frm"><button class="sbtn ok" data-addkid="1">+ أضف طفل</button></div>'}
   <form class="frm" id="famf"><input id="famname" placeholder="اسم المنصة (مثلاً: منصة عمر وريم)" maxlength="40" value="${esc(S.family.name)}" style="flex:2 1 12em"><button class="sbtn ok">حفظ الاسم</button></form>
   <form class="frm" id="pinf"><input id="newpin" inputmode="numeric" maxlength="4" pattern="\\d{4}" placeholder="رمز جديد (٤ أرقام)" required><button class="sbtn ok">تغيير الرمز</button></form>
   <p class="note">الرمز يمنع الأطفال من هذي الصفحة بس.</p>
   <h3 style="margin-top:16px">صوت القراءة</h3>
   ${voicePanel()}
   <p class="note">الحساب: <span dir="ltr">${esc(S.user&&S.user.email||'')}</span></p>
   ${S.admin?'<div class="frm"><button class="sbtn ok" data-admin="1">📊 لوحة المالك</button></div>':''}
   <div class="frm"><button class="sbtn" data-logout="1">${V.confirmOut?'متأكد؟ الأولاد بيحتاجون دخول مرة ثانية':'تسجيل خروج'}</button></div>
  </div>
 </div></div>`;
}
const ago=t=>{if(!t)return'—';const m=(Date.now()-new Date(t))/6e4;if(m<60)return'قبل '+Math.max(1,Math.round(m))+' دقيقة';const h=m/60;if(h<24)return'قبل '+Math.round(h)+' ساعة';const d=Math.round(h/24);return d===1?'أمس':'قبل '+d+' يوم'};
function adminView(){
 const A=V.adminData;
 const top=`${demoBar()}<div class="top"><button class="pbtn" data-go="parent">→ ولي الأمر</button><div class="brand">لوحة المالك</div><button class="pbtn" data-admin="1">تحديث</button></div>`;
 if(!A)return top+'<div class="hint">'+(V.adminErr?esc(V.adminErr):'جاري التحميل…')+'</div>';
 const t=A.totals,F=A.families||[];
 const tried=F.filter(f=>f.uploads+f.suggests>0).length,active=F.filter(f=>f.last_active&&Date.now()-new Date(f.last_active)<7*864e5).length;
 const tile=(n,l)=>`<div class="panel" style="text-align:center;padding:14px"><div style="font-size:30px;font-weight:800">${esc(n)}</div><div class="mut">${l}</div></div>`;
 const st=f=>f.solved>0?'<span class="tag ok">يستخدم</span>':f.uploads+f.suggests>0?'<span class="tag">جرّب</span>':f.kids>0?'<span class="tag">أضاف أولاد</span>':'<span class="tag no">سجّل بس</span>';
 return top+`<div class="wrap" style="padding-bottom:40px">
 <div class="pgrid" style="grid-template-columns:repeat(auto-fit,minmax(130px,1fr))">
  ${tile(t.families,'حسابات')}${tile(tried,'جرّبوا درس')}${tile(active,'نشطين هالأسبوع')}${tile(t.kids,'أطفال')}
  ${tile(t.sets,'دروس تجهّزت')}${tile(t.sets_today,'دروس اليوم')}${tile(t.uploads,'دروس من صور')}${tile(t.suggests,'دروس مقترحة')}${tile(t.solved,'دروس انحلّت')}
 </div>
 <div class="panel" style="margin-top:14px;overflow-x:auto"><h2>العائلات</h2>
 <table style="width:100%;border-collapse:collapse;font-size:15px"><thead><tr style="text-align:right;border-bottom:2px solid var(--line)"><th style="padding:8px">الإيميل</th><th>الحالة</th><th>سجّل</th><th>أطفال (الصفوف)</th><th>صور</th><th>اقتراح</th><th>انحلّ</th><th>آخر نشاط</th></tr></thead>
 <tbody>${F.map(f=>`<tr style="border-bottom:1px solid var(--line)"><td style="padding:8px" dir="ltr">${esc(f.email)}</td><td>${st(f)}</td><td>${ago(f.joined)}</td><td>${esc(f.kids)}${f.grades?' (الصف '+esc((String(f.grades).match(/\d+/g)||[]).join('، '))+')':''}</td><td>${esc(f.uploads)}</td><td>${esc(f.suggests)}</td><td>${esc(f.solved)}</td><td>${ago(f.last_active)}</td></tr>`).join('')||'<tr><td colspan="8">ما في حسابات.</td></tr>'}</tbody></table>
 <p class="note">"انحلّ" = دروس خلّصها الأولاد. ما تظهر أسماء الأطفال ولا الأسئلة. تكلفة Claude الفعلية تشوفها في Claude Console ← Usage.</p></div></div>`;
}
async function openAdmin(){V.adminData=null;V.adminErr='';go({view:'admin'});try{V.adminData=await API.adminStats()}catch(e){V.adminErr='ما قدرنا نجيب الأرقام: '+(e.message||e)}if(V.view==='admin')render()}

function voicePanel(){
 const pr=vPrefs();
 const sel=(lang,label)=>{const list=voicesFor(lang);const cur=bestVoice(lang);
  if(!list.length)return`<p class="note">${label}: ما في صوت ${lang==='ar'?'عربي':'إنجليزي'} في هذا الجهاز.</p>`;
  return`<div class="frm" style="align-items:center"><label for="v-${lang}" style="min-width:5em">${label}</label><select id="v-${lang}" data-voice="${lang}" style="flex:1 1 12em;font-size:15px;padding:8px;border-radius:12px;border:2px solid var(--line);background:var(--bg);color:var(--ink);min-height:44px">${list.map(v=>`<option value="${esc(v.voiceURI||v.name)}" ${cur&&(v.voiceURI||v.name)===(cur.voiceURI||cur.name)?'selected':''}>${esc(v.name)} (${esc(v.lang)})</option>`).join('')}</select><button class="sbtn" data-testv="${lang}">جرّب</button></div>`};
 return`${sel('ar','العربي')}${sel('en','English')}
 <div class="frm"><span style="min-width:5em;align-self:center">السرعة</span>${[['slower','بطيء جداً'],['slow','بطيء'],['normal','عادي']].map(([k,t])=>`<button class="sbtn ${pr.rate===k?'ok':''}" data-rate="${k}">${t}</button>`).join('')}</div>
 <p class="note">الإعداد يخص هذا الجهاز. لو الصوت مو واضح في الآيفون أو الآيباد: الإعدادات ← تسهيلات الاستخدام ← المحتوى المنطوق ← الأصوات ← العربية، ونزّل صوت "ماجد (محسّن)"، وبعدها اختاره هنا.</p>`;
}
function saveVPrefs(x){try{localStorage.setItem(VKEY,JSON.stringify(Object.assign(vPrefs(),x)))}catch(e){}}

async function decide(id,st){
 const r=S.requests.find(x=>x.id===id);if(!r||r.status!=='pending')return;
 if(!await safe(()=>API.setRequest(id,st).then(()=>true)))return;
 r.status=st;
 if(st==='no'){const p=prog(r.kid);p.spent=Math.max(0,p.spent-(Number(r.cost)||0));await saveProgress(r.kid,p)}
 render();
}

/* ---------- upload ---------- */
function uploadView(){
 const u=V.up;
 if(u.busy)return`<div class="busy th-blue"><div class="spin"></div><h2>${esc(u.step||'لحظة…')}</h2><p class="mut">خلّ الصفحة مفتوحة.</p></div>`;
 if(u.result){const s=u.result;
  return`<div class="top"><button class="pbtn" data-go="parent">→ صفحة ولي الأمر</button></div><div class="wrap ${thc(s.kid)}" style="padding-bottom:40px">
  <div class="sethead"><div><h1>جاهز!</h1><p class="mut">${esc(kidName(s.kid))} · ${esc(SUBJ[s.subject].name)} · ${fmtD(s.date)} · ${s.questions.length} أسئلة</p></div>
  <div class="frm"><button class="go" data-go="parent">تمام</button><button class="go alt" data-dels="${esc(s.id)}">${V.confirmDel===s.id?'متأكد؟':'احذفه'}</button></div></div>
  <h2 style="margin-top:10px">${esc(s.title||'')}</h2>
  ${s.questions.map(previewQ).join('')}</div>`}
 const kid=u.kid||(S.kids[0]&&S.kids[0].id);
 return`<div class="top"><button class="pbtn" data-go="parent">→ رجوع</button><div class="brand">رفع درس</div></div>
 <form id="upf" class="box ${thc(kid)}" style="max-width:640px">
  <div class="field"><span class="lab">لمين الدرس؟</span><div class="choices">${S.kids.map(k=>`<button type="button" class="choice ${k.id===kid?'on':''}" data-upk="${esc(k.id)}">${esc(k.name)}</button>`).join('')}</div></div>
  <div class="field"><span class="lab">المادة</span><div class="choices">${ORDER.map(s=>`<button type="button" class="choice ${s===u.subject?'on':''}" data-ups="${s}">${ic(SUBJ[s].ic)} ${SUBJ[s].name}</button>`).join('')}</div></div>
  <div class="field"><span class="lab">من وين الدرس؟</span><div class="choices"><button type="button" class="choice ${u.mode!=='suggest'?'on':''}" data-upm="photo">${ic('i-camera')} من صور الدرس</button><button type="button" class="choice ${u.mode==='suggest'?'on':''}" data-upm="suggest">✨ اقترح أنت حسب الصف</button></div></div>
  ${u.mode==='suggest'?`<p class="note">المنصة تختار درس يناسب صف ${esc(kidName(kid))} في المنهج العماني لهذا الوقت من السنة، وما تكرر الدروس اللي قبل.</p>`:`<div class="field"><span class="lab">صور الدرس (لحد ٦)</span>
   <label class="drop">${ic('i-camera')}<b>صوّر أو اختر صور</b><span class="mut" style="font-size:14px">صفحة الكتاب أو ورقة النشاط، واضحة ومن قريب. PDF يمشي بعد.</span><input id="upfile" type="file" accept="image/*,application/pdf" multiple style="position:absolute;opacity:0;width:1px;height:1px"></label>
   <div class="thumbs">${u.files.map((f,i)=>`<div class="thumb">${f.type==='application/pdf'?'PDF':`<img src="${u.urls[i]}" alt="">`}<button type="button" data-rmf="${i}" aria-label="شيل">×</button></div>`).join('')}</div></div>`}
  <div class="field"><label for="update">يوم المراجعة</label><input id="update" type="date" value="${esc(u.date)}"></div>
  <div class="field"><label for="upnote">${u.mode==='suggest'?'موضوع معيّن؟ (اختياري)':'ملاحظة (اختياري)'}</label><textarea id="upnote" maxlength="500" placeholder="${u.mode==='suggest'?'مثلاً: جدول الضرب، أو: حرف الباء، أو: Animals':'مثلاً: ركّز على الجمع مع الحمل، أو: الدرس صفحة ٤٥ بس'}">${esc(u.note)}</textarea></div>
  ${u.err?`<div class="err">${esc(u.err)}</div>`:''}
  <button class="go wide" style="margin-top:18px" ${u.subject&&(u.mode==='suggest'||u.files.length)?'':'disabled'}>${u.mode==='suggest'?'اقترح درس':'جهّز الأسئلة'}</button>
  ${u.subject?'':'<p class="note" style="text-align:center">اختر المادة أول.</p>'}
 </form>`;
}
function previewQ(q,i){
 let a='';
 if(q.t==='mc')a=q.options.map((o,j)=>j===q.a?`<span class="ans">✓ ${esc(o)}</span>`:esc(o)).join(' · ');
 else if(q.t==='tf')a=`<span class="ans">${q.a?'صح':'خطأ'}</span>`;
 else if(q.t==='fill')a=`<span class="ans">${q.a.map(esc).join(' / ')}</span>`;
 else if(q.t==='order')a=`<span class="ans">${q.items.map(esc).join(' ← ')}</span>`;
 return`<div class="qprev"><b>${i+1}. <span class="${q.ltr?'ltr':''}" style="display:inline-block">${esc(q.q)}</span></b> ${q.pic?`<span>${esc(q.pic)}</span>`:''}<div>${a}</div>${q.why?`<small>${esc(q.why)}</small>`:''}</div>`;
}
async function runUpload(){
 const u=V.up;const kid=u.kid||S.kids[0].id;
 u.note=$('#upnote').value.trim();u.date=$('#update').value||today();
 u.busy=true;u.err='';render();
 try{
  const set=await API.generate({kid,subject:u.subject,date:u.date,note:u.note,files:u.files,mode:u.mode},s=>{u.step=s;render()});
  u.urls.forEach(x=>URL.revokeObjectURL(x));
  V.up={...u,busy:false,result:set,files:[],urls:[]};
 }catch(e){console.error(e);u.busy=false;u.err=errMsg(e);if(e.code==='login'){S.user=null;go({view:'auth'});return}}
 render();window.scrollTo(0,0);
}

/* ---------- render + events ---------- */
function render(){
 let h='';
 const v=V.view;
 if(v==='loading')h='<div class="hint">جاري التحميل…</div>';
 else if(v==='auth')h=authView();
 else if(v==='newpw')h=newPwView();
 else if(v==='kidbusy')h=kidBusyView();
 else if(v==='setup')h=setupView();
 else if(v==='kid')h=kidView(V.kid);
 else if(v==='quiz'&&Q)h=quizView();
 else if(v==='result')h=resultView();
 else if(v==='store')h=storeView();
 else if(v==='pin')h=pinView();
 else if(v==='parent')h=parentView();
 else if(v==='admin')h=adminView();
 else if(v==='upload')h=uploadView();
 else if(v==='view')h=viewSet();
 else h=S.kids.length?home():setupView();
 const fi=document.activeElement&&document.activeElement.id;
 app.innerHTML=h;
 if(fi){const el=document.getElementById(fi);if(el&&!el.disabled)el.focus()}
 if(v==='quiz'&&Q&&curQ().t==='fill'&&!Q.answered){const i=$('#fillin');if(i)i.focus()}
 if(v==='quiz'&&Q&&Q.answered){const n=$('#nextq');if(n)n.focus({preventScroll:true})}
}
function viewSet(){
 const s=S.sets.find(x=>x.id===V.set);if(!s)return parentView();
 return`<div class="top"><button class="pbtn" data-go="parent">→ رجوع</button></div><div class="wrap ${thc(s.kid)}" style="padding-bottom:40px">
 <h1>${esc(s.title||'')}</h1><p class="mut">${esc(kidName(s.kid))} · ${esc(SUBJ[s.subject]?.name||'')} · ${fmtD(s.date)}</p>${s.questions.map(previewQ).join('')}</div>`;
}
const newUpload=kid=>({mode:'photo',kid:kid||(S.kids[0]&&S.kids[0].id),subject:'',date:today(),note:'',files:[],urls:[],busy:false,step:'',err:'',result:null});

app.addEventListener('click',async e=>{
 const b=e.target.closest('button,[data-kid]');if(!b)return;
 const d=b.dataset;
 if(d.auth){V={view:'auth',mode:d.auth,email:($('#em')||{}).value||''};render();return}
 if(d.kid){go({view:'kid',kid:d.kid});return}
 if(d.go==='home'){if(V.view==='upload')V.up&&V.up.urls.forEach(x=>URL.revokeObjectURL(x));go({view:'home'});return}
 if(d.go==='pin'){pinBuf='';go({view:'pin'});return}
 if(d.go==='parent'){go({view:'parent'});return}
 if(d.go==='upload'){go({view:'upload',up:newUpload()});return}
 if(d.upkid){go({view:'upload',up:newUpload(d.upkid)});return}
 if(d.go==='store'){go({view:'store',kid:V.kid||Q&&Q.kid});return}
 if(d.kidgo){go({view:'kid',kid:d.kidgo});return}
 if(d.set){startQuiz(V.kid,d.set);return}
 if(d.quit){const k=Q.kid;try{speechSynthesis.cancel()}catch(x){}Q=null;go({view:'kid',kid:k});return}
 if(d.say){speakCur(false);return}
 if(d.opt!==undefined&&!Q.answered){const i=+d.opt;answer(i===curQ().a,i);return}
 if(d.tf!==undefined&&!Q.answered){const v=d.tf==='true';answer(v===curQ().a,v);return}
 if(d.pick!==undefined&&!Q.answered){const j=+d.pick;Q.order.picked.push(Q.order.pool.splice(j,1)[0]);render();return}
 if(d.unpick!==undefined&&!Q.answered){const j=+d.unpick;Q.order.pool.push(Q.order.picked.splice(j,1)[0]);render();return}
 if(b.id==='ordchk'){const ok=Q.order.picked.every((v,i)=>v===i);answer(ok,null);return}
 if(b.id==='nextq'){nextQ();return}
 if(d.req){requestGift(d.req);return}
 if(d.pin!==undefined){pinPress(d.pin);return}
 if(d.rq){decide(d.rq,d.st);return}
 if(d.delg){if(await safe(()=>API.delGift(d.delg).then(()=>true))){S.gifts=S.gifts.filter(g=>g.id!==d.delg);if(!CLOUD)Demo.sync();render()}return}
 if(d.bonus){const p=prog(d.bonus);p.earned+=5;await saveProgress(d.bonus,p);render();toast('أضفنا ٥ نجوم لـ'+kidName(d.bonus));return}
 if(d.theme){V.newTheme=d.theme;const nm=($('#kname')||{}).value||'',gr=($('#kgrade')||{}).value;render();if($('#kname')){$('#kname').value=nm;if(gr)$('#kgrade').value=gr}return}
 if(d.addkid){V.addKid=true;render();return}
 if(d.addkidtop){V.addKid=true;render();const f=$('#kidf');if(f){f.scrollIntoView({behavior:'smooth',block:'center'});setTimeout(()=>$('#kname')&&$('#kname').focus(),300)}return}
 if(d.delk){if(V.confirmKid!==d.delk){V.confirmKid=d.delk;render();return}V.confirmKid=null;await safe(()=>API.delKid(d.delk));render();return}
 if(d.dels){if(V.confirmDel!==d.dels){V.confirmDel=d.dels;render();return}V.confirmDel=null;if(await safe(()=>API.delSet(d.dels).then(()=>true))){toast('انحذف الدرس');if(V.view==='upload')go({view:'parent'});else render()}return}
 if(d.view){go({view:'view',set:d.view});return}
 if(d.admin){openAdmin();return}
 if(d.rate){saveVPrefs({rate:d.rate});render();speakParts([ 'هذا مثال على سرعة القراءة. كم تفاحة في الصورة؟' ],false);return}
 if(d.testv){speakParts(d.testv==='ar'?['أهلاً! كم يساوي ثلاثة زائد اثنين؟','اختر:','أربعة','خمسة','ستة']:['Hello! Which one is a fruit?','Choose:','Apple','Chair','Car'],d.testv==='en');return}
 if(d.logout){if(!V.confirmOut){V.confirmOut=true;render();return}await API.signOut();S.user=null;S.admin=undefined;go({view:'auth',mode:'in'});return}
 if(d.upk){V.up.kid=d.upk;keepNote();render();return}
 if(d.upm){V.up.mode=d.upm;keepNote();render();return}
 if(d.suggest){kidSuggest(V.kid,d.suggest);return}
 if(d.ups){V.up.subject=d.ups;keepNote();render();return}
 if(d.rmf!==undefined){const i=+d.rmf;URL.revokeObjectURL(V.up.urls[i]);V.up.files.splice(i,1);V.up.urls.splice(i,1);keepNote();render();return}
});
function keepNote(){const n=$('#upnote'),dt=$('#update');if(n)V.up.note=n.value;if(dt)V.up.date=dt.value||V.up.date}
app.addEventListener('change',e=>{
 if(e.target.dataset&&e.target.dataset.voice){saveVPrefs({[e.target.dataset.voice]:e.target.value});return}
 if(e.target.id==='upfile'){
  keepNote();
  const add=[...e.target.files].filter(f=>/^image\//.test(f.type)||f.type==='application/pdf');
  for(const f of add){if(V.up.files.length>=6){toast('الحد ٦ صور');break}V.up.files.push(f);V.up.urls.push(f.type==='application/pdf'?'':URL.createObjectURL(f))}
  V.up.err='';render();
 }
});
app.addEventListener('submit',async e=>{
 e.preventDefault();const f=e.target;
 if(f.id==='fillf'&&Q&&!Q.answered){const v=$('#fillin').value;if(!v.trim())return;Q.fillVal=v;const q=curQ();const ok=(q.a||[]).some(a=>norm(a)===norm(v));answer(ok,v);return}
 if(f.id==='authf'){
  const email=$('#em').value.trim(),pw=$('#pw').value;V.email=email;V.err='';V.msg='';V.busy=true;render();
  try{
   const r=V.mode==='up'?await API.signUp(email,pw):await API.signIn(email,pw);
   if(r.confirm){V.busy=false;V.mode='in';V.msg='أرسلنا لك رابط تأكيد على الإيميل. افتحه وبعدها سجّل دخول.';render();return}
   markSeen();S.user=r.user;await enter();
  }catch(err){console.error(err);V.busy=false;const m=String(err&&err.message||'');
   V.err=/invalid login/i.test(m)?'الإيميل أو كلمة السر غلط.':/already registered/i.test(m)?(V.mode='in','هذا الإيميل عنده حساب، اكتب كلمة السر واضغط دخول.'):/confirm/i.test(m)?'لازم تأكد الإيميل أول، شوف بريدك.':/password/i.test(m)?'كلمة السر لازم ٨ حروف أو أكثر.':errMsg(err);render()}
  return;
 }
 if(f.id==='forgotf'){
  const email=$('#em').value.trim();V.email=email;V.err='';V.msg='';V.busy=true;render();
  try{await API.resetPassword(email);V.msg='أرسلنا رابط على إيميلك. افتحه من نفس الجهاز، واختر كلمة سر جديدة.'}catch(err){console.error(err);V.err=/rate|seconds/i.test(String(err&&err.message))?'انتظر دقيقة وجرّب مرة ثانية.':errMsg(err)}
  V.busy=false;render();return;
 }
 if(f.id==='newpwf'){
  const pw=$('#npw').value;V.err='';V.busy=true;render();
  try{S.user=await API.updatePassword(pw);toast('تغيّرت كلمة السر');await enter()}catch(err){console.error(err);V.busy=false;V.err=/least|short|weak/i.test(String(err&&err.message))?'كلمة السر لازم ٨ حروف أو أكثر.':/different/i.test(String(err&&err.message))?'اختر كلمة سر مختلفة عن القديمة.':errMsg(err);render()}
  return;
 }
 if(f.id==='kidf'){
  const name=$('#kname').value.trim(),grade=parseInt($('#kgrade').value,10),theme=V.newTheme||Object.keys(THEMES)[S.kids.length%4];
  if(!name)return;
  if(await safe(()=>API.addKid({name,grade,theme}))){V.newTheme=null;V.addKid=false;toast('أضفنا '+name);render()}
  return;
 }
 if(f.id==='upf'){if(!V.up.subject||(V.up.mode!=='suggest'&&!V.up.files.length))return;runUpload();return}
 if(f.id==='giftf'){const name=$('#gname').value.trim(),cost=parseInt($('#gcost').value,10);if(!name||!(cost>0))return;if(await safe(()=>API.addGift({name,cost}))){S.gifts.sort((a,b)=>a.cost-b.cost);render();toast('أضفنا الهدية')}return}
 if(f.id==='famf'){S.family.name=$('#famname').value.trim();if(await safe(()=>API.saveFamily().then(()=>true))){toast('انحفظ');render()}return}
 if(f.id==='pinf'){const v=$('#newpin').value.trim();if(!/^\d{4}$/.test(v))return;const old=S.family.pin;S.family.pin=v;if(await safe(()=>API.saveFamily().then(()=>true)))toast('تغيّر الرمز');else S.family.pin=old;render();return}
});
app.addEventListener('input',e=>{if(e.target.id==='fillin'&&Q)Q.fillVal=e.target.value});
document.addEventListener('keydown',e=>{
 if(V.view==='pin'){if(/^\d$/.test(e.key))pinPress(e.key);else if(e.key==='Backspace')pinPress('⌫');return}
 if(V.view==='quiz'&&Q&&!Q.answered&&curQ().t==='mc'&&/^[1-4]$/.test(e.key)){const i=+e.key-1;if(i<curQ().options.length)answer(i===curQ().a,i)}
});
// a kid opens the app in the morning: pick up the sets a parent uploaded since the page was last loaded
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&S.user&&CLOUD&&['home','kid'].includes(V.view))API.load().then(render).catch(()=>{})});
loadVoices();

async function enter(){markSeen();
 V={view:'loading'};render();
 try{await API.load()}catch(e){console.error(e);app.innerHTML=`<div class="box"><h2>ما قدرنا نفتح المنصة</h2><p class="mut">${esc(errMsg(e))}</p><button class="go" onclick="location.reload()">جرّب مرة ثانية</button></div>`;return}
 go({view:S.kids.length?'home':'setup'});
}
(async()=>{
 try{S.user=await API.init()}catch(e){console.error(e);app.innerHTML='<div class="box"><h2>ما قدرنا نتصل</h2><p class="mut">تأكد من الإنترنت وجرّب مرة ثانية.</p><button class="go" onclick="location.reload()">جرّب مرة ثانية</button></div>';return}
 if(CLOUD&&Cloud.recovery&&S.user)go({view:'newpw'});
 else if(S.user)await enter();else go({view:'auth',mode:authMode()});
 try{navigator.storage&&navigator.storage.persist&&navigator.storage.persist()}catch(e){}
})();
}
