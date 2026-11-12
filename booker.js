/* Agendador propio del Dr. Carlos Benavides — diseño propio.
   Lee disponibilidad del backend (/.netlify/functions/cita). Si el backend
   no está configurado aún, cae a modo WhatsApp con la disponibilidad fija.
   Se monta en el elemento #cita-app. Usa los tokens de color de la página. */
(function () {
  var mount = document.getElementById('cita-app');
  if (!mount) return;

  var API = '/.netlify/functions/cita';
  var WA = '523310233973';
  var CLINIC = 'Odontología Integral San Miguel, Calle Santa Martha 68, Col. San José del Bajío II, Zapopan, Jalisco';
  var DUR = 30;
  var RULES = {
    1: ['10:00','10:30','11:00','11:30'], 2: ['10:00','10:30','11:00','11:30'],
    3: ['10:00','10:30','11:00','11:30'], 4: ['10:00','10:30','11:00','11:30'],
    5: ['09:00','11:00','13:00','15:00','17:00']
  };
  var REASONS = ['Chequeo o limpieza','Dolor o molestia','Blanqueamiento / estética','Ortodoncia / alineadores','Implantes','Odontopediatría (niños)','Otro'];
  var DOW_SHORT = ['Dom','Lun','Mar','Mié','Jue','Vie','Sáb'];
  var DOW_LONG = ['domingo','lunes','martes','miércoles','jueves','viernes','sábado'];
  var MON_SHORT = ['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'];
  var MON_LONG = ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];

  // ---- estilos (usan var(--...) de la página) ----
  var css = '\
  #cita-app .cb-card{background:var(--surface);border:1px solid var(--line);border-radius:22px;padding:clamp(20px,3.5vw,30px);box-shadow:var(--shadow,0 20px 48px -30px rgba(0,0,0,.3))}\
  #cita-app .cb-step{padding-block:18px;border-top:1px solid var(--line)}\
  #cita-app .cb-step:first-child{border-top:none;padding-top:0}\
  #cita-app .cb-h{display:flex;align-items:center;gap:11px;margin-bottom:14px;font-weight:700;font-size:1.06rem}\
  #cita-app .cb-n{width:27px;height:27px;flex:none;border-radius:50%;background:var(--surface-2);border:1px solid var(--line);display:grid;place-items:center;font-family:var(--serif,serif);font-weight:600;font-size:.86rem}\
  #cita-app .cb-step.done .cb-n{background:var(--fg);color:var(--bg);border-color:var(--fg)}\
  #cita-app .cb-wknav{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:12px}\
  #cita-app .cb-wklabel{font-weight:600;font-size:.98rem}\
  #cita-app .cb-arrow{width:38px;height:38px;border-radius:50%;border:1px solid var(--line);background:var(--surface);color:inherit;cursor:pointer;font-size:1.3rem;line-height:1;display:grid;place-items:center}\
  #cita-app .cb-arrow:hover:not([disabled]){border-color:var(--fg)}\
  #cita-app .cb-arrow[disabled]{opacity:.35;cursor:not-allowed}\
  #cita-app .cb-days-sc{overflow-x:auto;padding-bottom:4px}\
  #cita-app .cb-days{display:flex;gap:8px;min-width:min-content}\
  #cita-app .cb-day{flex:1 0 56px;min-width:56px;border:1px solid var(--line);border-radius:13px;background:var(--surface);padding:9px 4px 8px;cursor:pointer;display:flex;flex-direction:column;align-items:center;gap:2px;font-family:inherit;color:inherit;transition:border-color .15s,transform .15s}\
  #cita-app .cb-day:hover:not([disabled]){border-color:var(--fg);transform:translateY(-2px)}\
  #cita-app .cb-day[disabled]{opacity:.4;cursor:not-allowed}\
  #cita-app .cb-day.sel{background:var(--fg);border-color:var(--fg)}\
  #cita-app .cb-day.sel .cb-dw,#cita-app .cb-day.sel .cb-dn{color:var(--bg)}\
  #cita-app .cb-dw{font-size:.68rem;font-weight:600;letter-spacing:.04em;text-transform:uppercase;color:var(--muted)}\
  #cita-app .cb-dn{font-family:var(--serif,serif);font-size:1.4rem;font-weight:600}\
  #cita-app .cb-slots,#cita-app .cb-reasons{display:flex;flex-wrap:wrap;gap:9px}\
  #cita-app .cb-slot,#cita-app .cb-reason{border:1px solid var(--line);border-radius:999px;padding:10px 17px;background:var(--surface);color:inherit;cursor:pointer;font-weight:600;font-size:.93rem;font-family:inherit;transition:border-color .15s,transform .15s}\
  #cita-app .cb-slot:hover,#cita-app .cb-reason:hover{border-color:var(--fg);transform:translateY(-1px)}\
  #cita-app .cb-slot.sel,#cita-app .cb-reason.sel{background:var(--fg);color:var(--bg);border-color:var(--fg)}\
  #cita-app .cb-hint{color:var(--muted);background:var(--surface-2);border:1px dashed var(--line);border-radius:13px;padding:13px 15px;font-size:.92rem}\
  #cita-app .cb-fields{display:grid;grid-template-columns:1fr 1fr;gap:12px}\
  #cita-app .cb-field.full{grid-column:1/-1}\
  #cita-app .cb-field label{display:block;font-size:.83rem;font-weight:600;margin-bottom:6px}\
  #cita-app .cb-field input{width:100%;padding:12px 14px;border:1px solid var(--line);border-radius:11px;background:var(--surface);color:inherit;font-family:inherit;font-size:1rem}\
  #cita-app .cb-field input:focus{outline:none;border-color:var(--fg)}\
  #cita-app .cb-cta{width:100%;margin-top:18px;padding:15px;border:none;border-radius:999px;background:var(--fg);color:var(--bg);font-weight:700;font-size:1rem;cursor:pointer;font-family:inherit;transition:opacity .2s,transform .2s}\
  #cita-app .cb-cta:hover:not([disabled]){transform:translateY(-2px);opacity:.92}\
  #cita-app .cb-cta[disabled]{opacity:.4;cursor:not-allowed}\
  #cita-app .cb-cta.wa{background:#25D366;color:#fff}\
  #cita-app .cb-ghost{width:100%;margin-top:10px;padding:13px;border:1px solid var(--line);border-radius:999px;background:transparent;color:inherit;font-weight:700;cursor:pointer;font-family:inherit;text-decoration:none;display:inline-flex;align-items:center;justify-content:center;box-sizing:border-box}\
  #cita-app .cb-note{text-align:center;color:var(--muted);font-size:.82rem;margin-top:12px;line-height:1.5}\
  #cita-app .cb-done{text-align:center;padding:6px 0}\
  #cita-app .cb-done .cb-ic{width:62px;height:62px;border-radius:50%;background:var(--surface-2);display:grid;place-items:center;margin:0 auto 14px}\
  #cita-app .cb-done .cb-ic svg{width:32px;height:32px}\
  #cita-app .cb-done h4{font-family:var(--serif,serif);font-weight:600;font-size:1.4rem;margin:0 0 8px}\
  #cita-app .cb-done p{color:var(--muted);margin:0 0 18px}\
  @media(max-width:560px){#cita-app .cb-fields{grid-template-columns:1fr}}';
  var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  // ---- helpers de fecha ----
  function pad(n){ return (n<10?'0':'')+n; }
  function midnight(d){ return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }
  function addDays(d,n){ return new Date(d.getFullYear(), d.getMonth(), d.getDate()+n); }
  function sameDay(a,b){ return a.getFullYear()===b.getFullYear() && a.getMonth()===b.getMonth() && a.getDate()===b.getDate(); }
  function mondayOf(d){ var x=midnight(d); var g=x.getDay(); return addDays(x,(g===0?-6:1-g)); }
  function iso(d){ return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate()); }
  function cap(s){ return s.charAt(0).toUpperCase()+s.slice(1); }
  function longDate(d){ return DOW_LONG[d.getDay()]+' '+d.getDate()+' de '+MON_LONG[d.getMonth()]; }

  var TODAY = midnight(new Date());
  var MIN_WEEK = mondayOf(TODAY);
  var MAX_WEEK = addDays(MIN_WEEK, 56);

  function staticSlots(d){
    if (midnight(d) < TODAY) return [];
    var s = (RULES[d.getDay()] || []).slice();
    if (sameDay(d, new Date())) {
      var now = new Date();
      s = s.filter(function(t){ var p=t.split(':'); return new Date(d.getFullYear(),d.getMonth(),d.getDate(),+p[0],+p[1]) > now; });
    }
    return s;
  }

  var state = { week: mondayOf(TODAY), date:null, slot:null, reason:null, mode:'wa', byDate:{} };

  // ---- shell ----
  mount.innerHTML =
    '<div class="cb-card">' +
      '<div class="cb-step" data-st="1"><div class="cb-h"><span class="cb-n">1</span>Elige el día</div>' +
        '<div class="cb-wknav"><button class="cb-arrow" data-prev aria-label="Semana anterior">‹</button><span class="cb-wklabel"></span><button class="cb-arrow" data-next aria-label="Semana siguiente">›</button></div>' +
        '<div class="cb-days-sc"><div class="cb-days"></div></div></div>' +
      '<div class="cb-step" data-st="2"><div class="cb-h"><span class="cb-n">2</span>Elige la hora</div><div class="cb-slots"></div></div>' +
      '<div class="cb-step" data-st="3"><div class="cb-h"><span class="cb-n">3</span>¿Qué te trae?</div><div class="cb-reasons"></div></div>' +
      '<div class="cb-step" data-st="4"><div class="cb-h"><span class="cb-n">4</span>Tus datos</div>' +
        '<div class="cb-fields">' +
          '<div class="cb-field"><label for="cb-name">Nombre</label><input id="cb-name" data-name type="text" placeholder="Tu nombre" autocomplete="name"></div>' +
          '<div class="cb-field"><label for="cb-phone">Teléfono / WhatsApp</label><input id="cb-phone" data-phone type="tel" placeholder="33 1234 5678" autocomplete="tel"></div>' +
          '<div class="cb-field full"><label for="cb-nota">Nota para el doctor (opcional)</label><input id="cb-nota" data-nota type="text" placeholder="Ej. me sangra una encía, vengo de parte de…"></div>' +
        '</div></div>' +
      '<button class="cb-cta" data-confirm disabled>Confirmar cita</button>' +
      '<div class="cb-note" data-note>Completa los 4 pasos para confirmar.</div>' +
    '</div>';

  var card = mount.querySelector('.cb-card');
  var elDays = mount.querySelector('.cb-days');
  var elSlots = mount.querySelector('.cb-slots');
  var elReasons = mount.querySelector('.cb-reasons');
  var elLabel = mount.querySelector('.cb-wklabel');
  var elPrev = mount.querySelector('[data-prev]');
  var elNext = mount.querySelector('[data-next]');
  var inName = mount.querySelector('[data-name]');
  var inPhone = mount.querySelector('[data-phone]');
  var inNota = mount.querySelector('[data-nota]');
  var btn = mount.querySelector('[data-confirm]');
  var note = mount.querySelector('[data-note]');

  function slotsFor(d){
    if (state.mode === 'real') return state.byDate[iso(d)] || [];
    return staticSlots(d);
  }

  async function loadWeek(){
    var start = state.week, end = addDays(state.week, 6);
    try {
      var r = await fetch(API + '?start=' + iso(start) + '&end=' + iso(end), { headers:{ 'Accept':'application/json' } });
      if (!r.ok) throw new Error('backend');
      var data = await r.json();
      if (data && !data.error) { state.mode = 'real'; state.byDate = data; }
      else throw new Error('cfg');
    } catch (e) { state.mode = 'wa'; }
    renderWeek(); renderSlots(); update();
  }

  function renderWeek(){
    var end = addDays(state.week,6);
    elLabel.textContent = (state.week.getMonth()===end.getMonth())
      ? state.week.getDate()+' – '+end.getDate()+' '+MON_SHORT[end.getMonth()]
      : state.week.getDate()+' '+MON_SHORT[state.week.getMonth()]+' – '+end.getDate()+' '+MON_SHORT[end.getMonth()];
    elPrev.disabled = state.week <= MIN_WEEK;
    elNext.disabled = state.week >= MAX_WEEK;
    elDays.innerHTML = '';
    for (var i=0;i<7;i++){
      (function(d){
        var av = slotsFor(d).length;
        var b = document.createElement('button');
        b.type='button'; b.className='cb-day'+(state.date && sameDay(d,state.date)?' sel':'');
        if (!av) b.disabled = true;
        b.setAttribute('aria-label', longDate(d)+(av?', '+av+' horarios':', sin disponibilidad'));
        b.innerHTML = '<span class="cb-dw">'+DOW_SHORT[d.getDay()]+'</span><span class="cb-dn">'+d.getDate()+'</span>';
        b.addEventListener('click', function(){ state.date=d; state.slot=null; renderWeek(); renderSlots(); update(); });
        elDays.appendChild(b);
      })(addDays(state.week,i));
    }
  }

  function renderSlots(){
    elSlots.innerHTML = '';
    if (!state.date){ elSlots.innerHTML = '<p class="cb-hint">Primero elige un día disponible.</p>'; return; }
    var slots = slotsFor(state.date);
    if (!slots.length){ elSlots.innerHTML = '<p class="cb-hint">Sin disponibilidad ese día. Prueba otro — los <b>viernes</b> hay más horarios.</p>'; return; }
    slots.forEach(function(t){
      var b = document.createElement('button');
      b.type='button'; b.className='cb-slot'+(state.slot===t?' sel':''); b.textContent=t;
      b.addEventListener('click', function(){ state.slot=t; renderSlots(); update(); });
      elSlots.appendChild(b);
    });
  }

  REASONS.forEach(function(r){
    var b = document.createElement('button');
    b.type='button'; b.className='cb-reason'; b.textContent=r;
    b.addEventListener('click', function(){
      state.reason=r;
      elReasons.querySelectorAll('.cb-reason').forEach(function(x){ x.classList.remove('sel'); });
      b.classList.add('sel'); update();
    });
    elReasons.appendChild(b);
  });

  function markDone(n, ok){ var s = mount.querySelector('[data-st="'+n+'"]'); if (s) s.classList.toggle('done', !!ok); }

  function update(){
    var nameOk = inName.value.trim().length>0, telOk = inPhone.value.trim().length>0;
    markDone(1, !!state.date); markDone(2, !!state.slot); markDone(3, !!state.reason); markDone(4, nameOk && telOk);
    var ready = state.date && state.slot && state.reason && nameOk && telOk;
    btn.disabled = !ready;
    btn.className = 'cb-cta' + (state.mode==='wa' ? ' wa' : '');
    btn.textContent = state.mode==='wa' ? 'Confirmar por WhatsApp' : 'Confirmar cita';
    note.textContent = ready
      ? (state.mode==='wa' ? 'Te mandamos a WhatsApp para confirmar tu cita.' : '¡Todo listo! Se agenda al instante.')
      : 'Completa los 4 pasos para confirmar.';
  }

  [inName,inPhone,inNota].forEach(function(el){ el.addEventListener('input', update); });
  elPrev.addEventListener('click', function(){ if(state.week>MIN_WEEK){ state.week=addDays(state.week,-7); loadWeek(); } });
  elNext.addEventListener('click', function(){ if(state.week<MAX_WEEK){ state.week=addDays(state.week,7); loadWeek(); } });

  function gcalLink(d, time, reason){
    var p = time.split(':'); var start = new Date(d.getFullYear(), d.getMonth(), d.getDate(), +p[0], +p[1]);
    var end = new Date(start.getTime() + DUR*60000);
    function f(x){ return x.getFullYear()+pad(x.getMonth()+1)+pad(x.getDate())+'T'+pad(x.getHours())+pad(x.getMinutes())+'00'; }
    return 'https://calendar.google.com/calendar/render?action=TEMPLATE&text='+encodeURIComponent('Cita dental — Dr. Carlos Benavides')
      +'&dates='+f(start)+'/'+f(end)+'&ctz=America/Mexico_City'
      +'&details='+encodeURIComponent('Motivo: '+reason)+'&location='+encodeURIComponent(CLINIC);
  }

  function showDone(title, msg, extraHTML){
    card.innerHTML =
      '<div class="cb-done">' +
        '<div class="cb-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6L9 17l-5-5"/></svg></div>' +
        '<h4>'+title+'</h4><p>'+msg+'</p>' + (extraHTML||'') +
        '<button class="cb-ghost" data-again>Agendar otra</button>' +
      '</div>';
    card.querySelector('[data-again]').addEventListener('click', function(){ location.reload(); });
  }

  btn.addEventListener('click', async function(){
    if (btn.disabled) return;
    var nombre=inName.value.trim(), tel=inPhone.value.trim(), nota=inNota.value.trim();
    var primer = nombre.split(' ')[0];
    var fechaTxt = cap(longDate(state.date))+' a las '+state.slot+' h';
    var cal = gcalLink(state.date, state.slot, state.reason);

    if (state.mode === 'real') {
      btn.disabled = true; note.textContent = 'Agendando…';
      try {
        var r = await fetch(API, { method:'POST', headers:{'Content-Type':'application/json'},
          body: JSON.stringify({ date:iso(state.date), time:state.slot, name:nombre, phone:tel, reason:state.reason, nota:nota }) });
        if (r.status === 409) { note.textContent = 'Esa hora se acaba de ocupar. Elige otra, por favor.'; btn.disabled=false; await loadWeek(); return; }
        if (!r.ok) throw new Error('post');
        showDone('¡Cita agendada!', 'Gracias, '+primer+'. Tu cita quedó registrada para el '+fechaTxt+'. ¡Te esperamos!',
          '<a class="cb-ghost" href="'+cal+'" target="_blank" rel="noopener" style="margin-bottom:10px">Agregar a mi calendario</a>');
        return;
      } catch(e){ /* cae a WhatsApp */ }
    }

    // modo WhatsApp (o fallback)
    var texto = 'Hola, me gustaría agendar una cita.\n\n'+fechaTxt+'\nMotivo: '+state.reason+'\nNombre: '+nombre+'\nTel: '+tel+(nota?'\nNota: '+nota:'');
    var wa = 'https://wa.me/'+WA+'?text='+encodeURIComponent(texto);
    showDone('¡Cita lista para confirmar!', 'Gracias, '+primer+'. Tu cita: '+fechaTxt+' ('+state.reason+'). Da clic para confirmarla por WhatsApp.',
      '<a class="cb-cta wa" href="'+wa+'" target="_blank" rel="noopener" style="display:inline-flex;align-items:center;justify-content:center;text-decoration:none">Confirmar por WhatsApp</a>' +
      '<a class="cb-ghost" href="'+cal+'" target="_blank" rel="noopener">Agregar a mi calendario</a>');
  });

  renderWeek(); renderSlots(); update();
  loadWeek();
})();
