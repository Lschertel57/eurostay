const DAY = 86400000;
const SCHENGEN_LIMIT = 90;
const WINDOW_DAYS = 180;

const countries = [
  ["DK","Denmark"],["BE","Belgium"],["FR","France"],["HU","Hungary"],["IT","Italy"],["LV","Latvia"],["NL","Netherlands"],["PT","Portugal"],["ES","Spain"],
  ["AT","Austria"],["DE","Germany"],["GR","Greece"],["NO","Norway"],["SE","Sweden"],["FI","Finland"],["CH","Switzerland"],["IS","Iceland"],["PL","Poland"],["CZ","Czechia"]
];

const bilateralRules = [
  {code:"DK",country:"Denmark",days:90,status:"Needs current official confirmation",method:"Denmark-specific bilateral provision; not a second generic 90/180 counter.",source:"https://www.nyidanmark.dk/en-GB/You-want-to-apply/Short-stay-visa/Visa-free-visits"},
  {code:"BE",country:"Belgium",days:90,status:"Needs current official confirmation",method:"Historic bilateral arrangement listed by the European Commission.",source:"https://op.europa.eu/en/publication-detail/-/publication/c067e92d-5a8b-11e9-9151-01aa75ed71a1"},
  {code:"FR",country:"France",days:90,status:"Needs current official confirmation",method:"Historic bilateral arrangement listed by the European Commission.",source:"https://op.europa.eu/en/publication-detail/-/publication/c067e92d-5a8b-11e9-9151-01aa75ed71a1"},
  {code:"HU",country:"Hungary",days:90,status:"Needs current official confirmation",method:"Historic bilateral arrangement listed by the European Commission.",source:"https://op.europa.eu/en/publication-detail/-/publication/c067e92d-5a8b-11e9-9151-01aa75ed71a1"},
  {code:"IT",country:"Italy",days:90,status:"Needs current official confirmation",method:"Historic bilateral arrangement listed by the European Commission.",source:"https://op.europa.eu/en/publication-detail/-/publication/c067e92d-5a8b-11e9-9151-01aa75ed71a1"},
  {code:"LV",country:"Latvia",days:90,status:"Needs current official confirmation",method:"Historic bilateral arrangement listed by the European Commission.",source:"https://op.europa.eu/en/publication-detail/-/publication/c067e92d-5a8b-11e9-9151-01aa75ed71a1"},
  {code:"NL",country:"Netherlands",days:90,status:"Needs current official confirmation",method:"Historic bilateral arrangement listed by the European Commission.",source:"https://op.europa.eu/en/publication-detail/-/publication/c067e92d-5a8b-11e9-9151-01aa75ed71a1"},
  {code:"PT",country:"Portugal",days:60,status:"Needs current official confirmation",method:"Historic bilateral arrangement listed by the European Commission.",source:"https://op.europa.eu/en/publication-detail/-/publication/c067e92d-5a8b-11e9-9151-01aa75ed71a1"},
  {code:"ES",country:"Spain",days:90,status:"Needs current official confirmation",method:"Historic bilateral arrangement listed by the European Commission.",source:"https://op.europa.eu/en/publication-detail/-/publication/c067e92d-5a8b-11e9-9151-01aa75ed71a1"}
];

function parseDate(s){ return new Date(`${s}T00:00:00`); }
function iso(d){ return d.toISOString().slice(0,10); }
function fmt(d){ return d.toLocaleDateString(undefined,{year:'numeric',month:'short',day:'numeric'}); }
function inclusiveDays(a,b){ return Math.floor((b-a)/DAY)+1; }
function today(){ const d=new Date(); d.setHours(0,0,0,0); return d; }

function loadTrips(){ return JSON.parse(localStorage.getItem('eurostay.trips') || '[]'); }
function saveTrips(t){ localStorage.setItem('eurostay.trips', JSON.stringify(t)); }

function occupiedDays(trips, onDate){
  const end = new Date(onDate); end.setHours(0,0,0,0);
  const start = new Date(end.getTime() - (WINDOW_DAYS-1)*DAY);
  const set = new Set();
  for(const trip of trips){
    if(trip.countsTowardSchengen === false) continue;
    let a = parseDate(trip.entry), b = parseDate(trip.exit);
    if(b < a) continue;
    let cur = a > start ? a : start;
    const last = b < end ? b : end;
    while(cur <= last){ set.add(iso(cur)); cur = new Date(cur.getTime()+DAY); }
  }
  return set;
}

function schengenResult(trips,onDate){
  const used = occupiedDays(trips,onDate).size;
  return {used,remaining:Math.max(0,SCHENGEN_LIMIT-used),compliant:used<=SCHENGEN_LIMIT};
}

function countryDays(trips, code){
  return trips.filter(t=>t.code===code).reduce((sum,t)=>sum+inclusiveDays(parseDate(t.entry),parseDate(t.exit)),0);
}

function setDefaults(){
  const t=today();
  const plus6=new Date(t.getTime()+6*DAY);
  for(const id of ['tripEntry','planEntry']) document.getElementById(id).value=iso(t);
  for(const id of ['tripExit','planExit']) document.getElementById(id).value=iso(plus6);
}

function populateSelect(id, codeInput){
  const sel=document.getElementById(id);
  for(const [code,name] of countries){ const o=document.createElement('option'); o.value=code; o.textContent=name; sel.appendChild(o); }
  sel.value='DK';
  sel.addEventListener('change',()=>{ document.getElementById(codeInput).value=sel.value; });
  document.getElementById(codeInput).addEventListener('input',()=>{
    const v=document.getElementById(codeInput).value.toUpperCase();
    if([...sel.options].some(o=>o.value===v)) sel.value=v;
  });
}

function render(){
  const trips=loadTrips();
  const res=schengenResult(trips,today());
  usedDays.textContent=res.used;
  remainingText.textContent=`${res.remaining} days remaining`;
  statusDot.textContent=res.compliant?'✓':'!';
  statusDot.className=`status ${res.compliant?'ok':'bad'}`;

  tripList.innerHTML='';
  if(!trips.length){ tripList.innerHTML='<div class="muted">No trips entered yet.</div>'; }
  trips.slice().sort((a,b)=>b.entry.localeCompare(a.entry)).forEach((t,idx)=>{
    const item=document.createElement('div'); item.className='item';
    item.innerHTML=`<div class="item-head"><div><div class="item-title">${t.country}</div><div class="item-sub">${fmt(parseDate(t.entry))} – ${fmt(parseDate(t.exit))} · ${inclusiveDays(parseDate(t.entry),parseDate(t.exit))} days</div></div><button class="delete" data-id="${t.id}">Delete</button></div>`;
    tripList.appendChild(item);
  });
  document.querySelectorAll('.delete').forEach(b=>b.onclick=()=>{ saveTrips(trips.filter(t=>t.id!==b.dataset.id)); render(); });

  rulesList.innerHTML='';
  bilateralRules.forEach(r=>{
    const used=countryDays(trips,r.code);
    const item=document.createElement('div'); item.className='item';
    item.innerHTML=`<div class="item-title">${r.country}</div><div class="item-sub">Listed allowance: ${r.days} days · Recorded days: ${used}</div><div class="rule-status">${r.status}</div><div class="item-sub">${r.method}</div><div class="item-sub"><a href="${r.source}" target="_blank" rel="noopener">Official/source reference</a></div>`;
    rulesList.appendChild(item);
  });
}

saveTrip.onclick=()=>{
  tripError.classList.add('hidden');
  const entry=parseDate(tripEntry.value), exit=parseDate(tripExit.value);
  if(!tripEntry.value || !tripExit.value || exit<entry){ tripError.textContent='Please enter valid dates with exit on or after entry.'; tripError.classList.remove('hidden'); return; }
  const code=tripCode.value.toUpperCase();
  const country=[...tripCountry.options].find(o=>o.value===tripCountry.value)?.textContent || code;
  const trips=loadTrips();
  trips.push({id:crypto.randomUUID(),code,country,entry:tripEntry.value,exit:tripExit.value,countsTowardSchengen:true});
  saveTrips(trips); render();
};

clearTrips.onclick=()=>{ if(confirm('Delete all saved trips from this iPhone?')){ saveTrips([]); render(); } };

checkTrip.onclick=()=>{
  const entry=parseDate(planEntry.value), exit=parseDate(planExit.value);
  if(!planEntry.value || !planExit.value || exit<entry){ planResult.className='result bad'; planResult.innerHTML='<h3>Check the dates</h3><p>Exit must be on or after entry.</p>'; return; }
  const code=planCode.value.toUpperCase();
  const country=[...planCountry.options].find(o=>o.value===planCountry.value)?.textContent || code;
  const proposed={id:'proposed',code,country,entry:planEntry.value,exit:planExit.value,countsTowardSchengen:true};
  const trips=loadTrips();
  const res=schengenResult([...trips,proposed],exit);
  const rule=bilateralRules.find(r=>r.code===code);
  const bilateral=rule ? `<p><strong>${country} bilateral:</strong> ${rule.days}-day arrangement is listed, but ${rule.status.toLowerCase()}. ${rule.method}</p>` : '<p><strong>Bilateral:</strong> No rule is loaded for this country.</p>';
  planResult.className=`result ${res.compliant?'ok':'bad'}`;
  planResult.innerHTML=`<h3>${res.compliant?'Within standard 90/180':'Exceeds standard 90/180'}</h3><p><strong>Projected Schengen:</strong> ${res.used} / 90 days in the rolling window ending ${fmt(exit)}.</p>${bilateral}<p class="footnote">EuroStay is a planning tool, not a guarantee of admission.</p>`;
};

populateSelect('tripCountry','tripCode');
populateSelect('planCountry','planCode');
setDefaults();
render();

if('serviceWorker' in navigator){ navigator.serviceWorker.register('./sw.js').catch(()=>{}); }
