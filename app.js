
// Helpers
const $ = (s,e=document)=>e.querySelector(s);
const $$ = (s,e=document)=>Array.from(e.querySelectorAll(s));
const money = n => new Intl.NumberFormat('ru-RU').format(n)+' ₸';

// Theme
const themeKey='op_d_theme'; function applyTheme(t){ document.documentElement.classList.toggle('light', t==='light'); $('#themeToggle').textContent=t==='light'?'🌞':'🌙'; localStorage.setItem(themeKey,t); }
applyTheme(localStorage.getItem(themeKey)||'dark'); $('#themeToggle').onclick=()=>applyTheme(document.documentElement.classList.contains('light')?'dark':'light');

// Firebase init
if (typeof firebase !== 'undefined' && typeof firebaseConfig !== 'undefined') {
  firebase.initializeApp(firebaseConfig);
}
const auth = firebase.auth();
const db = firebase.firestore();

// Auth UI
const roleBadge = $('#roleBadge');
let currentRole = 'guest';
let currentUser = null;
$('#btnLogin').onclick = async () => {
  const provider = new firebase.auth.GoogleAuthProvider();
  await auth.signInWithPopup(provider);
};
$('#btnLogout').onclick = async () => auth.signOut();

auth.onAuthStateChanged(async (user)=>{
  currentUser = user;
  if(!user){
    $('#btnLogin').style.display='inline-flex';
    $('#btnLogout').style.display='none';
    roleBadge.textContent='guest';
    setRoleUI('guest');
    renderLoginHint();
    return;
  }
  $('#btnLogin').style.display='none';
  $('#btnLogout').style.display='inline-flex';
  // Load role from users/{uid}
  const udoc = await db.collection('users').doc(user.uid).get();
  currentRole = udoc.exists ? (udoc.data().role || 'manager') : 'manager';
  roleBadge.textContent = currentRole;
  setRoleUI(currentRole);
  render('pipeline');
});

function setRoleUI(role){
  // Tabs visibility
  $$('nav.tabs [data-role="owner"]').forEach(el=> el.style.display = (role==='owner') ? 'inline-flex' : 'none');
  // Buttons
  $$('.btn-add-deal').forEach(btn => btn.style.display = (['owner','manager'].includes(role) ? 'inline-flex' : 'none'));
}

// Router
const SCREENS = {};
function render(screen='pipeline', data=null){ const root = $('#app'); root.innerHTML=''; root.appendChild(SCREENS[screen](data)); }
$$('.tabs button').forEach(btn=> btn.onclick = ()=> { $$('.tabs button').forEach(b=>b.classList.remove('active')); btn.classList.add('active'); render(btn.dataset.screen); });

// Data
let unsubDeals = null;
function listenDeals(){
  if(unsubDeals) unsubDeals();
  unsubDeals = db.collection('deals').orderBy('createdAt','desc').limit(200).onSnapshot(snap=>{
    const arr = []; snap.forEach(doc=> arr.push({id:doc.id, ...doc.data()}));
    drawPipeline(arr);
  });
}

function drawPipeline(deals){
  const wrap = document.createElement('div');
  if (currentUser==null){ wrap.appendChild(loginCard()); $('#app').innerHTML=''; $('#app').appendChild(wrap); return; }
  const hint = document.createElement('div'); hint.className='kb'; hint.textContent='Свайп: ← КП, → След. этап, долго — WhatsApp'; wrap.appendChild(hint);
  deals.forEach(d=>{
    const card = document.createElement('div'); card.className='card';
    const t = d.totals || { revenue:0, cost:0, margin:0, mperc:0 };
    card.innerHTML = `
      <div class="row" style="justify-content:space-between">
        <div><h3 style="margin:0 0 4px 0">${d.customer?.name||'Клиент'}</h3>
          <div class="kb">${d.customer?.phone||''} • ${d.customer?.address||''} • Источник: ${d.customer?.source||''}</div></div>
        <div class="badge">${d.stage||'Лид'}</div>
      </div>
      <div class="row" style="margin-top:8px">
        <div class="stage">Выручка: ${money(t.revenue)}</div>
        <div class="stage">Маржа: ${money(t.margin)} (${t.mperc||0}%)</div>
      </div>
      <div class="row" style="margin-top:8px"><button class="btn" data-open>Открыть</button></div>`;
    // Swipe actions
    attachSwipe(card, {
      left: ()=> openQuote(d),
      right: ()=> advanceStage(d),
      long: ()=> openWhatsApp(d)
    });
    card.querySelector('[data-open]').onclick = ()=> render('deal', d);
    wrap.appendChild(card);
  });
  $('#app').innerHTML=''; $('#app').appendChild(wrap);
}

function renderLoginHint(){
  const el = document.createElement('div'); el.className='card'; el.innerHTML = `<h3>Войдите, чтобы видеть общие сделки</h3><div class="kb">Нажмите “Войти” сверху (Google)</div>`;
  $('#app').innerHTML=''; $('#app').appendChild(el);
}

function loginCard(){
  const el = document.createElement('div'); el.className='card'; el.innerHTML = `<h3>Войдите</h3><div class="kb">Нажмите “Войти” в шапке (Google) — после входа увидите общие данные.</div>`;
  return el;
}

SCREENS.pipeline = () => { listenDeals(); return document.createElement('div'); };

SCREENS.deal = (d) => {
  const el = document.createElement('div');
  if(!d){ el.appendChild(document.createElement('div')).textContent='Откройте сделку из Воронки'; return el; }
  const t = d.totals || {revenue:0,cost:0,margin:0,mperc:0};
  el.innerHTML = `
    <div class="card">
      <div class="row" style="justify-content:space-between">
        <div><h3 style="margin:0 0 4px 0">${d.customer?.name||'Клиент'}</h3><div class="kb">${d.customer?.phone||''} • ${d.customer?.address||''}</div></div>
        <div class="badge">${d.stage||'Лид'}</div>
      </div>
      <div class="row" style="margin-top:8px">
        <div class="stage">Выручка: ${money(t.revenue)}</div>
        <div class="stage">Себестоимость: ${money(t.cost)}</div>
        <div class="stage">Маржа: ${money(t.margin)} (${t.mperc||0}%)</div>
      </div>
      <div class="row" style="margin-top:8px">
        <button class="btn" id="btnQuote">📄 КП</button>
        <button class="btn" id="btnNext">➡️ След. этап</button>
        <button class="btn" id="btnWA">💬 WhatsApp</button>
      </div>
    </div>`;
  setTimeout(()=>{
    $('#btnQuote').onclick = ()=> openQuote(d);
    $('#btnNext').onclick = ()=> advanceStage(d);
    $('#btnWA').onclick = ()=> openWhatsApp(d);
  },0);
  return el;
};

SCREENS.clients = () => {
  const el = document.createElement('div');
  el.appendChild(document.createElement('div')).className='kb';
  el.lastChild.textContent='Скоро: общий каталог клиентов. Пока клиенты сохраняются в каждой сделке.';
  return el;
};

SCREENS.reports = () => {
  const el = document.createElement('div');
  const b = document.createElement('button'); b.className='btn primary'; b.textContent='Экспорт в Excel'; b.onclick=exportExcel; el.appendChild(b);
  return el;
};

SCREENS.team = () => {
  const el = document.createElement('div');
  if(currentRole!=='owner'){ el.appendChild(document.createElement('div')).textContent='Раздел доступен только владельцу.'; return el; }
  const card = document.createElement('div'); card.className='card'; card.innerHTML = `<h3>Сотрудники</h3>
    <div class="kb">Введите UID и роль. Роли: owner, manager, warehouse, accountant, courier.</div>
    <div class="row"><input id="uid" class="input" placeholder="UID"><select id="urole" class="input"><option>manager</option><option>warehouse</option><option>accountant</option><option>courier</option><option>owner</option></select><button id="saveUser" class="btn primary">Сохранить</button></div>`;
  card.querySelector('#saveUser').onclick = async ()=>{
    const uid = $('#uid').value.trim(); const r = $('#urole').value;
    if(!uid){ alert('Введите UID'); return; }
    await db.collection('users').doc(uid).set({role:r},{merge:true});
    alert('Роль сохранена');
  };
  el.appendChild(card);
  return el;
};

SCREENS.settings = () => {
  const el = document.createElement('div');
  const c = document.createElement('div'); c.className='card'; c.innerHTML='<h3>Настройки</h3><div class="kb">Тема, вход и роли сотрудников. Ярлык на iPhone поддерживается.</div>';
  el.appendChild(c); return el;
};

// FAB: create new deal (allowed only for owner/manager)
$('#fab').onclick = ()=>{
  if(!currentUser) { alert('Сначала войдите.'); return; }
  if(!['owner','manager'].includes(currentRole)) { alert('Недостаточно прав'); return; }
  openNewDealForm();
};

function openNewDealForm(){
  const w = window.open('', '_blank');
  w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>Новая сделка</title>
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <style>body{font-family:-apple-system,Inter,Segoe UI,Roboto;padding:16px}label{display:block;margin-top:8px;color:#6b7280}input,select,textarea{width:100%;padding:10px;border:1px solid #e5e7eb;border-radius:10px}button{padding:10px 12px;border-radius:10px;margin-top:10px}</style>
  </head><body>
    <h2>Новая сделка</h2>
    <label>Имя</label><input id="name"><label>Телефон</label><input id="phone"><label>Адрес</label><input id="address">
    <label>Источник</label><select id="source"><option>Instagram</option><option>2ГИС</option><option>Реклама</option><option>Рекомендация</option><option>Магазин</option><option>WhatsApp</option></select>
    <label>Дата доставки</label><input id="date" type="date"><label>Время</label><input id="time" type="time">
    <h3>Позиции</h3>
    <div id="items"></div><button id="addItem">+ Позиция</button>
    <div id="totals" style="margin-top:8px"></div>
    <button id="save">Сохранить</button>
    <script>
      const money=n=>new Intl.NumberFormat('ru-RU').format(n)+' ₸';
      const items=[]; function row(){ const el=document.createElement('div'); el.innerHTML='<input placeholder="Название"> <input type="number" placeholder="Кол-во" value="1"> <input type="number" placeholder="Цена"> <input type="number" placeholder="Себестоимость">'; return el; }
      function calc(){ let rev=0,cst=0; document.querySelectorAll('#items>div').forEach(div=>{ const [t,q,p,c]=div.querySelectorAll('input'); const qty=+q.value||1, price=+p.value||0, cost=+c.value||0; rev+=qty*price; cst+=qty*cost; }); const m=rev-cst; const mp=rev?Math.round((m/rev)*1000)/10:0; document.getElementById('totals').textContent='Итого: '+money(rev)+' • Себест: '+money(cst)+' • Маржа: '+money(m)+' ('+mp+'%)'; return {revenue:rev,cost:cst,margin:m,mperc:mp};}
      document.getElementById('addItem').onclick=()=>{ const el=row(); document.getElementById('items').appendChild(el); el.oninput=calc; };
      document.getElementById('addItem').click();
      document.getElementById('save').onclick=()=>{
        const to = calc();
        const data = { stage:'Лид', createdAt: new Date(), totals: to,
          customer:{ name: document.getElementById('name').value, phone: document.getElementById('phone').value, address: document.getElementById('address').value, source: document.getElementById('source').value },
          delivery:{ date: document.getElementById('date').value, time: document.getElementById('time').value },
          items: Array.from(document.querySelectorAll('#items>div')).map(div=>{ const [t,q,p,c]=div.querySelectorAll('input'); return {title:t.value, qty:+q.value||1, price:+p.value||0, cost:+c.value||0}; })
        };
        window.opener.postMessage({type:'SAVE_DEAL', payload:data}, '*');
        window.close();
      };
    </script>
  </body></html>`);
  w.document.close();
}

window.addEventListener('message', async (e)=>{
  if(e.data?.type==='SAVE_DEAL'){
    try{
      await db.collection('deals').add({
        ...e.data.payload,
        createdBy: currentUser.uid,
        managerUid: currentUser.uid,
        createdAt: firebase.firestore.FieldValue.serverTimestamp()
      });
      alert('Сделка сохранена'); render('pipeline');
    }catch(err){ alert('Ошибка сохранения: '+err.message); }
  }
});

// Stage advance
async function advanceStage(d){
  if(!currentUser) return;
  const stages=['Лид','Контакт','Консультация','КП/Накладная','Оплата','Доставка','Установка'];
  const next = stages[Math.min(stages.indexOf(d.stage||'Лид')+1, stages.length-1)];
  // Role guards: warehouse can only move around delivery; accountant not allowed
  if(currentRole==='accountant'){ return alert('У вас нет прав менять этап'); }
  if(currentRole==='warehouse' && !['Оплата','Доставка','Установка'].includes(next)){ return alert('Склад может менять этапы только на Доставку/Установку'); }
  await db.collection('deals').doc(d.id).set({stage:next},{merge:true});
}

// WhatsApp
function openWhatsApp(d){
  const name = d.customer?.name||''; const addr=d.customer?.address||''; const dt = `${d.delivery?.date||''} ${d.delivery?.time||''}`;
  const text = encodeURIComponent(`Здравствуйте, ${name}!\nНапоминаем, что доставка по адресу ${addr} запланирована на ${dt}.\nСпасибо, что выбрали Opendoor!`);
  const phone = (d.customer?.phone||'').replace(/[^0-9]/g,'');
  const url = phone ? `https://wa.me/${phone}?text=${text}` : `https://wa.me/?text=${text}`;
  window.open(url,'_blank');
}

// Quote
function openQuote(d){
  const rows = (d.items||[]).map(i=>`<tr><td>${i.title}</td><td>${i.qty}</td><td>${money(i.price)}</td><td>${money(i.qty*i.price)}</td></tr>`).join('');
  const t = d.totals || {revenue:0};
  const w = window.open('','_blank');
  w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>КП — ${d.customer?.name||''}</title>
    <style>body{{font-family:-apple-system,Inter,Segoe UI,Roboto;padding:20px}} table{{width:100%;border-collapse:collapse}} th,td{{border-bottom:1px solid #e5e7eb;padding:8px;text-align:left}} th{{color:#6b7280;font-size:12px}}</style></head><body>
    <h2>Коммерческое предложение — Opendoor</h2>
    <div>${d.customer?.name||''} • ${d.customer?.phone||''}</div>
    <table><thead><tr><th>Позиция</th><th>Кол-во</th><th>Цена</th><th>Сумма</th></tr></thead><tbody>${rows}</tbody></table>
    <h3>Итого: ${money(t.revenue)}</h3><p>Адрес: ${d.customer?.address||''}</p><p>Дата/время: ${d.delivery?.date||''} ${d.delivery?.time||''}</p>
    <script>window.print()</script>
  </body></html>`);
  w.document.close();
}

// Swipe helper
function attachSwipe(el, {left,right,long}){
  let sx=0, sy=0, pressed=false, longTO=null;
  el.addEventListener('touchstart', (e)=>{
    const t = e.touches[0]; sx=t.clientX; sy=t.clientY; pressed=true;
    longTO = setTimeout(()=>{ if(pressed && long) long(); pressed=false; }, 600);
  }, {passive:true});
  el.addEventListener('touchmove', (e)=>{
    const t=e.touches[0]; const dx=t.clientX-sx; const dy=t.clientY-sy;
    if(Math.abs(dy) > Math.abs(dx)) return; // prevent vertical scroll conflict
    el.style.transform = `translateX(${dx}px)`; el.style.opacity = (1-Math.min(Math.abs(dx)/200, .3));
  }, {passive:true});
  el.addEventListener('touchend', (e)=>{
    clearTimeout(longTO); pressed=false;
    const dx = e.changedTouches[0].clientX - sx;
    el.style.transition='.2s'; el.style.transform='translateX(0)'; el.style.opacity=1; setTimeout(()=> el.style.transition='', 200);
    if(Math.abs(dx)>80){ if(dx<0 && left) left(); else if(dx>0 && right) right(); }
  });
}

// Reports export
function exportExcel(){
  db.collection('deals').get().then(snap=>{
    const deals = []; snap.forEach(doc=> deals.push({id:doc.id, ...doc.data()}));
    const xmlHeader='<?xml version="1.0"?><?mso-application progid="Excel.Sheet"?>';
    const ns='xmlns=\"urn:schemas-microsoft-com:office:spreadsheet\" xmlns:o=\"urn:schemas-microsoft-com:office:office\" xmlns:x=\"urn:schemas-microsoft-com:office:excel\"';
    const row=arr=>'<Row>'+arr.map(v=>`<Cell><Data ss:Type="String">${(v??'').toString().replace(/&/g,'&amp;')}</Data></Cell>`).join('')+'</Row>';
    const sheetDeals = (()=>{
      const head = row(['ID','Клиент','Телефон','Источник','Этап','Сумма','Себестоимость','Маржа','% Маржи','Менеджер','Адрес','Дата']);
      const rows = deals.map(d=>{
        const t = d.totals||{revenue:0,cost:0,margin:0,mperc:0};
        return row([d.id, d.customer?.name||'', d.customer?.phone||'', d.customer?.source||'', d.stage||'',
          t.revenue, t.cost, t.margin, t.mperc, d.managerUid||'', d.customer?.address||'', `${d.delivery?.date||''} ${d.delivery?.time||''}`]);
      }).join('');
      return `<Worksheet ss:Name="Сделки"><Table>${head}${rows}</Table></Worksheet>`;
    })();
    const sheetClients = (()=>{
      const agg={};
      deals.forEach(d=>{
        const t=d.totals||{revenue:0};
        const k=d.customer?.phone||d.customer?.name||'unknown';
        agg[k]=agg[k]||{name:d.customer?.name||'', phone:d.customer?.phone||'', source:d.customer?.source||'', sum:0, cnt:0};
        agg[k].sum+=t.revenue; agg[k].cnt+=1;
      });
      const head=row(['ФИО','Телефон','Источник','Кол-во сделок','Общая сумма']);
      const rows = Object.values(agg).map(c=> row([c.name,c.phone,c.source,c.cnt,c.sum])).join('');
      return `<Worksheet ss:Name="Клиенты"><Table>${head}${rows}</Table></Worksheet>`;
    })();
    const sheetTop = (()=>{
      const map={};
      deals.forEach(d=> (d.items||[]).forEach(i=>{
        const key=i.title||'Товар'; const sum=(i.qty||0)*(i.price||0); const mar=((i.price||0)-(i.cost||0))*(i.qty||0);
        if(!map[key]) map[key] = {qty:0, sum:0, margin:0};
        map[key].qty += (i.qty||0); map[key].sum += sum; map[key].margin += mar;
      }));
      const head=row(['Товар','Кол-во','Сумма продаж','Маржа']);
      const rows = Object.entries(map).map(([k,v])=> row([k,v.qty,v.sum,v.margin])).join('');
      return `<Worksheet ss:Name="Топ товары"><Table>${head}${rows}</Table></Worksheet>`;
    })();
    const xml = `${xmlHeader}<Workbook xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet" ${ns}>${sheetDeals}${sheetClients}${sheetTop}</Workbook>`;
    const blob = new Blob([xml], {type:'application/vnd.ms-excel'});
    const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download='Opendoor_Export.xlsx'; a.click();
  });
}

// Start
render('pipeline');
