(function(root){
  let o,busy=false,snapshot=null,loading=null,detailVersion=0,manualSelection=null,manualPreview=null,manualBusy=false;
  const get=id=>document.getElementById(id);
  async function api(path,method='GET',body){
    const token=await o.token();if(!token)throw new Error('Sua sessão expirou.');
    const response=await fetch(o.backend+'/api/admin/rentals/'+path,{method,headers:{authorization:'Bearer '+token,'content-type':'application/json'},...(body?{body:JSON.stringify(body)}:{})});
    const data=await response.json();if(!response.ok||!data.success)throw new Error(data.error||'Falha ao consultar diárias.');return data;
  }
  const status={pending:'Pendente',paid:'Pago · baixa automática',settled_manual:'Quitado por fora',needs_review:'Conferir recebimento'};
  const delivery={waiting:'Aguardando envio/modelo',sending:'Envio reservado · confira se persistir',accepted:'Aceito pela Meta',sent:'Enviado pela Meta',delivered:'Entregue',read:'Lido',failed:'Falhou',unknown:'Envio incerto · conferir',blocked:'Bloqueado'};
  const toCents=value=>Math.round((Number(value)||0)*100);
  const isoDay=n=>new Date(n).toISOString().slice(0,10);
  const shiftDay=(day,days)=>isoDay(Date.parse(day+'T00:00:00Z')+days*86400000);
  const br=day=>day?.split('-').reverse().join('/')||'—';
  const time=value=>value?new Date(value).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo',dateStyle:'short',timeStyle:'short'}):'—';
  function buildLedger(drivers,payments,invoices,today){
    const paid=new Map(), billed=new Map(), entries=new Map();
    for(const p of payments){
      const k=p.driver_id+'|'+p.payment_date;
      paid.set(k,(paid.get(k)||0)+toCents(p.amount));
    }
    for(const i of invoices)billed.set(i.driver_id+'|'+i.billing_date,i);
    for(const d of drivers){
      const rows=[];
      const start=Date.parse(d.start_date+'T00:00:00Z');
      const end=Date.parse((d.end_date&&d.end_date<today?d.end_date:today)+'T00:00:00Z');
      for(let t=end;Number.isFinite(start)&&Number.isFinite(t)&&t>=start;t-=86400000){
        const day=isoDay(t),key=d.id+'|'+day,i=billed.get(key);
        const due=toCents(i?.daily_value??d.daily_value),received=paid.get(key)||0,balance=Math.max(0,due-received);
        const review=i?.status==='needs_review'&&(balance>0||Boolean(i.transaction_nsu));
        rows.push({day,due,received,balance,review,late:day<today&&balance>0,invoice:i||null});
      }
      entries.set(d.id,rows);
    }
    return entries;
  }
  async function loadSnapshot(force=false){
    if(force)snapshot=null;
    if(snapshot)return snapshot;
    if(!loading)loading=Promise.resolve().then(()=>o.invoices()).then(rows=>snapshot=rows).finally(()=>{loading=null;});
    return loading;
  }
  function ledger(rows){return buildLedger(o.drivers(),o.payments(),rows,o.today());}
  function renderAlert(){
    const box=get('rentalArrears');if(!box)return;
    if(!snapshot){
      if(!loading)box.textContent='Conferindo diárias anteriores…';
      loadSnapshot().then(()=>{if(get('rentalArrears')===box)renderAlert();})
        .catch(()=>{box.textContent='Não foi possível conferir as diárias anteriores. Use Atualizar para tentar de novo.';});
      return;
    }
    let dates=0,total=0,people=0;
    for(const rows of ledger(snapshot).values()){
      const late=rows.filter(r=>r.late);
      if(late.length){people++;dates+=late.length;total+=late.reduce((sum,r)=>sum+r.balance,0);}
    }
    box.classList.toggle('rental-arrears-open',dates>0);
    box.innerHTML=dates?`<div><b>${dates} ${dates===1?'diária anterior em aberto':'diárias anteriores em aberto'}</b><br>
      <span>${people} ${people===1?'motorista':'motoristas'} · ${o.money(total/100)}</span></div>
      <button class="btn secondary small" onclick="AndreaoRentals.arrears()">Ver atrasos</button>`
      :'Nenhuma diária anterior em aberto.';
  }
  async function arrears(){
    try{
      const entries=ledger(await loadSnapshot()),esc=o.esc;
      const rows=o.drivers().map(d=>{
        const late=(entries.get(d.id)||[]).filter(r=>r.late);
        if(!late.length)return '';
        return `<tr><td><b>${esc(d.name)}</b><br>${esc(d.plate)}</td><td>${late.length}</td>
          <td>${br(late.at(-1).day)}</td><td>${o.money(late.reduce((s,r)=>s+r.balance,0)/100)}</td>
          <td><button class="btn secondary small" onclick="AndreaoRentals.details('${esc(d.id)}','${late.at(-1).day.slice(0,7)}','late')">Ver datas</button></td></tr>`;
      }).join('');
      o.modal('Diárias anteriores em aberto',rows?`<div class="table-wrap"><table><tr><th>Motorista</th><th>Dias</th><th>Mais antiga</th><th>Em aberto</th><th></th></tr>${rows}</table></div>`:'<p>Nenhuma diária anterior em aberto.</p>');
    }catch(e){alert(e.message);}
  }
  function messageHtml(attempt,esc,label){
    const r=attempt.receipt,flag=attempt.delivery_status||attempt.state||attempt.delivery_state;
    const err=flag==='failed'?(r?.error_message||attempt.error_message):attempt.error_message;
    const code=flag==='failed'?(r?.error_code||attempt.error_code):attempt.error_code;
    const moment=r?.read_at||r?.delivered_at||r?.failed_at||r?.sent_at||attempt.finished_at||attempt.started_at;
    return `<li><b>${label}</b> · ${esc(delivery[flag]||flag)}${moment?' · '+esc(time(moment)):''}
      ${code||err?`<br><small>${esc([code,err].filter(Boolean).join(' · '))}</small>`:''}</li>`;
  }
  function updateSettlementSelection(){
    if(!manualSelection)return;
    const {selected,eligible}=manualSelection,summary=get('rentalSelectionSummary');
    if(!summary)return;
    const count=selected.size,total=[...selected].reduce((sum,day)=>sum+(eligible.get(day)||0),0);
    summary.textContent=count+' '+(count===1?'diária selecionada':'diárias selecionadas')+' · '+o.money(total/100);
    get('rentalSettleSelected').disabled=!count||!manualSelection.available;
    get('rentalSettleAll').disabled=!manualSelection.pendingCount||!manualSelection.available;
    const cells=[...document.querySelectorAll('[data-rental-select-day]')],all=get('rentalSelectMonth');
    for(const cell of cells)cell.checked=selected.has(cell.dataset.rentalSelectDay);
    all.disabled=!cells.length;all.checked=!!cells.length&&cells.every(c=>c.checked);
    all.indeterminate=!all.checked&&cells.some(c=>c.checked);
  }
  function selectDate(day,checked){
    if(!manualSelection?.eligible.has(day))return;
    if(checked)manualSelection.selected.add(day);else manualSelection.selected.delete(day);
    updateSettlementSelection();
  }
  function selectMonth(checked){
    if(!manualSelection)return;
    for(const cell of document.querySelectorAll('[data-rental-select-day]')){
      if(checked)manualSelection.selected.add(cell.dataset.rentalSelectDay);
      else manualSelection.selected.delete(cell.dataset.rentalSelectDay);
    }
    updateSettlementSelection();
  }
  async function previewSettlement(mode){
    if(manualBusy||!manualSelection?.available)return;
    const selection=manualSelection,{id,month,filter}=selection;
    const payload=mode==='all'?{mode}:{mode,dates:[...selection.selected].sort()};
    if(mode==='selected'&&!payload.dates.length)return;
    manualBusy=true;
    const hint=get('rentalSelectionError');
    if(hint)hint.textContent='Conferindo o saldo atual…';
    try{
      const data=await api('drivers/'+encodeURIComponent(id)+'/settlement-preview','POST',payload);
      if(manualSelection!==selection||get('rentalSelectionError')!==hint)return;
      if(!data.count)throw new Error('Não há diárias em aberto nessa seleção.');
      if(data.blocked){
        const dates=data.days.filter(d=>d.blocked).map(d=>br(d.day)).join(', ');
        throw new Error('Pagamento em conferência em '+dates+'. Confira essas datas ou selecione outras.');
      }
      manualPreview={id,month,filter,payload,data};
      const esc=o.esc,d=o.drivers().find(d=>d.id===id);
      o.modal('Confirmar quitação de diárias',`<p><b>${esc(d?.name)}</b> · ${esc(d?.plate)}<br>
        ${data.count} ${data.count===1?'diária':'diárias'} · <b>${o.money(data.total_cents/100)}</b> em aberto</p>
        <div class="table-wrap"><table><tr><th>Data</th><th>Já recebido</th><th>Valor desta baixa</th></tr>
        ${data.days.map(r=>`<tr><td>${br(r.day)}</td><td>${o.money(r.received_cents/100)}</td><td>${o.money(r.balance_cents/100)}</td></tr>`).join('')}</table></div>
        ${data.days.some(r=>r.has_link)?'<p class="msg warning">Há links emitidos para essas diárias. Após registrar a baixa, oriente o motorista a não usar esses links para pagar novamente.</p>':''}
        <div class="form-grid"><div><label for="rentalSettleMethod">Como recebeu?</label><select id="rentalSettleMethod"><option value="pix">Pix</option><option value="cash">Dinheiro</option><option value="card">Cartão</option><option value="other">Outro</option></select></div>
        <div><label for="rentalSettleAmount">Valor recebido (R$)</label><input type="number" min="0.01" step="0.01" id="rentalSettleAmount" value="${(data.total_cents/100).toFixed(2)}"></div>
        <div class="full"><label for="rentalSettleNote">Observação (opcional)</label><input id="rentalSettleNote" maxlength="500"></div></div>
        <label class="bulk-confirm"><input id="rentalSettleReceived" type="checkbox"> Confirmo que recebi esse valor por fora do link.</label>
        <p id="rentalSettleError" role="alert"></p>
        <button class="btn secondary" onclick="AndreaoRentals.backSettlement()">Voltar</button>
        <button class="btn" id="rentalSettleConfirm" onclick="AndreaoRentals.approveSettlement()">Registrar quitação</button>`);
    }catch(error){if(get('rentalSelectionError')===hint&&hint)hint.textContent=error.message;}finally{manualBusy=false;}
  }
  function backSettlement(){
    const p=manualPreview;
    if(!p||manualBusy)return;
    manualPreview=null;void details(p.id,p.month,p.filter);
  }
  async function approveSettlement(){
    if(manualBusy||!manualPreview)return;
    const p=manualPreview,error=get('rentalSettleError'),button=get('rentalSettleConfirm');
    if(!get('rentalSettleReceived').checked){error.textContent='Confirme que já recebeu o valor.';return;}
    const cents=toCents(get('rentalSettleAmount').value);
    if(cents!==Number(p.data.total_cents)){error.textContent='O valor recebido precisa corresponder ao total da seleção.';return;}
    manualBusy=true;button.disabled=true;error.textContent='';
    try{
      const result=await api('drivers/'+encodeURIComponent(p.id)+'/settlement-approve','POST',{...p.payload,
        fingerprint:p.data.fingerprint,received_cents:cents,payment_method:get('rentalSettleMethod').value,
        note:get('rentalSettleNote').value.trim(),confirm_received:true});
      manualPreview=null;manualSelection=null;
      await o.refresh();await details(p.id,p.month,p.filter);
      const body=get('rentalDetailBody');
      if(body){const notice=document.createElement('p');notice.className='msg success';notice.setAttribute('role','status');
        notice.textContent=(result.already_recorded?'Quitação já registrada: ':'Quitação registrada: ')+result.count+' '+(result.count===1?'diária':'diárias')+' · '+o.money(result.total_cents/100);body.prepend(notice);}
    }catch(e){error.textContent=e.message;}finally{manualBusy=false;button.disabled=false;}
  }
  async function details(id,month=o.today().slice(0,7),filter='all'){
    const d=o.drivers().find(d=>d.id===id);if(!d||!/^\d{4}-(0[1-9]|1[0-2])$/.test(month))return;
    const version=++detailVersion,esc=o.esc,first=month+'-01';
    const next=new Date(first+'T00:00:00Z');next.setUTCMonth(next.getUTCMonth()+1);
    const last=shiftDay(isoDay(next.valueOf()),-1);
    o.modal('Diárias · '+esc(d.name),`<p>${esc(d.car||'')} · ${esc(d.plate)}</p>
      <div class="filters"><label>Mês <input id="rentalDetailMonth" type="month" value="${month}" max="${o.today().slice(0,7)}" onchange="AndreaoRentals.changeDetail('${esc(id)}')"></label>
      <label>Mostrar <select id="rentalDetailFilter" onchange="AndreaoRentals.changeDetail('${esc(id)}')"><option value="all">Todas</option><option value="late" ${filter==='late'?'selected':''}>Atrasadas</option></select></label></div>
      <div id="rentalDetailBody" aria-live="polite">Carregando detalhes…</div>`);
    const target=get('rentalDetailBody');
    try{
      const invoices=await loadSnapshot();
      if(version!==detailVersion||get('rentalDetailBody')!==target)return;
      const allRows=ledger(invoices).get(id)||[];
      const eligible=new Map(allRows.filter(r=>r.balance>0&&!r.invoice?.transaction_nsu).map(r=>[r.day,r.balance]));
      const selected=manualSelection?.id===id?new Set([...manualSelection.selected].filter(day=>eligible.has(day))):new Set();
      manualSelection={id,month,filter,eligible,selected,available:false,pendingCount:allRows.filter(r=>r.balance>0).length};
      const rows=allRows.filter(r=>r.day>=first&&r.day<=last&&(filter!=='late'||r.late));
      const total=(key)=>o.money(rows.reduce((sum,r)=>sum+r[key],0)/100);
      target.innerHTML=`<p><b>${total('due')}</b> devido · <b>${total('received')}</b> recebido · <b>${total('balance')}</b> em aberto</p>
        <div class="rental-settlement-actions">
          <label class="bulk-confirm"><input id="rentalSelectMonth" type="checkbox" onchange="AndreaoRentals.selectMonth(this.checked)"> Selecionar as pendências desta lista</label>
          <p id="rentalSelectionSummary" aria-live="polite"></p>
          <button class="btn secondary small" id="rentalSettleSelected" onclick="AndreaoRentals.previewSettlement('selected')">Quitar selecionadas</button>
          <button class="btn small" id="rentalSettleAll" onclick="AndreaoRentals.previewSettlement('all')">Quitar todas</button>
          <p class="tiny">Quitar todas inclui também os outros meses deste motorista.</p>
          <p id="rentalSelectionError" role="alert">Conferindo disponibilidade da quitação em lote…</p>
        </div>
        <p id="rentalMessageNote" class="tiny">Consultando histórico de envios…</p>
        ${rows.length?`<div class="table-wrap"><table><tr><th scope="col">Selecionar</th><th>Data da diária</th><th>Devido</th><th>Recebido</th><th>Falta</th><th>Situação</th><th>WhatsApp</th></tr>
        ${rows.map(r=>`<tr><td>${eligible.has(r.day)?`<input type="checkbox" data-rental-select-day="${r.day}" aria-label="Selecionar diária de ${br(r.day)}" onchange="AndreaoRentals.selectDate(this.dataset.rentalSelectDay,this.checked)">`:'—'}</td><td><b>${br(r.day)}</b></td><td>${o.money(r.due/100)}</td><td>${o.money(r.received/100)}</td>
          <td>${o.money(r.balance/100)}</td><td>${r.review?'Em conferência':!r.balance?'Quitada':r.late?(r.received?'Atrasada · parcial':'Atrasada'):(r.received?'Parcial':'Em aberto')}</td>
          <td data-rental-day="${r.day}"><span class="tiny">${r.invoice?esc(delivery[r.invoice.delivery_state]||r.invoice.delivery_state):'Sem cobrança automática'}</span></td></tr>`).join('')}</table></div>`:'<p>Nenhuma diária neste filtro.</p>'}
        <p class="tiny">Dias sem cobrança automática usam o valor atual do cadastro. Pagamentos são somados pela data da diária a que foram vinculados.</p>`;
      updateSettlementSelection();
      const note=get('rentalMessageNote');
      try{
        const logs=await api('drivers/'+encodeURIComponent(id)+'/messages?'+new URLSearchParams({from:first,to:last}));
        if(version!==detailVersion||get('rentalDetailBody')!==target)return;
        manualSelection.available=logs.settlement_available===true;
        get('rentalSelectionError').textContent=manualSelection.available?'':'A quitação em lote ainda precisa ser liberada no banco de dados.';
        updateSettlementSelection();
        const byDate=new Map(logs.invoices.map(i=>[i.billing_date,i])),byInvoice=new Map();
        for(const a of logs.attempts){if(!byInvoice.has(a.invoice_id))byInvoice.set(a.invoice_id,[]);byInvoice.get(a.invoice_id).push(a);}
        for(const cell of target.querySelectorAll('[data-rental-day]')){
          const invoice=byDate.get(cell.dataset.rentalDay);if(!invoice)continue;
          const a=byInvoice.get(invoice.id)||[];
          const initial=a.some(x=>x.kind==='charge'&&(invoice.message_id?x.message_id===invoice.message_id:x.state===invoice.delivery_state));
          cell.innerHTML='<ul class="rental-message-log">'+(initial?'':messageHtml(invoice,esc,'Cobrança principal'))+
            a.map(x=>messageHtml(x,esc,x.kind==='reminder'?'Lembrete das 22h':'Cobrança principal')).join('')+'</ul>';
        }
        note.textContent=(logs.history_complete===false?'Por enquanto, o histórico mostra o último envio de cada diária. ':'')+'Aceito pela Meta significa que a solicitação foi recebida. Entregue e Lido dependem do retorno do WhatsApp.';
      }catch{if(get('rentalDetailBody')===target){
        note.textContent='O histórico detalhado do WhatsApp ainda não está disponível. Veja o último estado da cobrança quando houver.';
        get('rentalSelectionError').textContent='Não foi possível conferir a disponibilidade da quitação em lote.';
      }}
    }catch(e){if(get('rentalDetailBody')===target)target.textContent=e.message;}
  }
  function changeDetail(id){void details(id,get('rentalDetailMonth').value,get('rentalDetailFilter').value);}
  async function saveReminder(){
    if(busy)return;busy=true;
    try{
      await api('reminder-settings','PUT',{reminder_template_name:get('rentalReminderTemplate').value.trim(),
        reminder_enabled:get('rentalReminderEnabled').checked});
      await open();
    }catch(e){const error=get('rentalBillingError');if(error)error.textContent=e.message;}finally{busy=false;}
  }
  async function open(){
    try{
      const data=await api('billing'),esc=o.esc;
      o.modal('Diárias automáticas dos carros',`<p>A cobrança é gerada uma vez por motorista e data, no horário de Brasília. O pagamento confirmado na InfinitePay registra a baixa em <b>Diárias</b> e atualiza os relatórios.</p>
        ${!data.whatsapp_enabled?'<p class="msg warning">O envio automático de WhatsApp está desativado na configuração do servidor.</p>':''}
        <h3>Modelo do WhatsApp</h3><p>Crie um modelo de utilidade na Meta, em português (Brasil), com o texto abaixo e cinco parâmetros, nesta ordem: nome, placa, data, valor e link.</p>
        <p><a href="https://business.facebook.com/wa/manage/message-templates/" target="_blank" rel="noopener noreferrer">Abrir modelos na Meta</a></p>
        <textarea readonly rows="4" aria-label="Texto do modelo da diária">${esc(data.template_body)}</textarea>
        <div class="form-grid"><div class="full"><label>Nome exato do modelo</label><input id="rentalTemplate" value="${esc(data.settings.template_name)}"></div></div>
        <label class="bulk-confirm"><input type="checkbox" id="rentalTemplateReady" ${data.settings.template_ready?'checked':''}> Este modelo está aprovado na Meta para minha conta.</label>
        <button class="btn secondary" type="button" onclick="AndreaoRentals.saveSettings()">Salvar configuração do modelo</button>
        ${data.reminder_template_body?`<h3>Lembrete das 22h · horário de Brasília</h3>
          <p>Uma mensagem extra no próprio dia, quando a cobrança principal foi aceita e a diária segue em aberto. Reutiliza o mesmo link. Diárias anteriores aparecem no alerta do painel.</p>
          <textarea readonly rows="4" aria-label="Texto do modelo de lembrete">${esc(data.reminder_template_body)}</textarea>
          <label for="rentalReminderTemplate">Nome do modelo de lembrete</label><input id="rentalReminderTemplate" value="${esc(data.settings.reminder_template_name||data.reminder_template_name)}">
          ${data.reminder_config_available===false?'<p class="msg warning">O lembrete ainda precisa ser liberado no banco de dados.</p>':`<label class="bulk-confirm"><input type="checkbox" id="rentalReminderEnabled" ${data.settings.reminder_enabled?'checked':''}> Programar lembrete das 22h. O envio começa quando a Meta liberar o modelo.</label>
          <button class="btn secondary" type="button" onclick="AndreaoRentals.saveReminder()">Salvar lembrete</button>`}`:''}
        <h3>Motoristas e horários</h3><p>Cadastre os carros em <b>Motoristas</b> e ative a cobrança de cada locação. Pausar o motorista interrompe os próximos envios.</p>
        <div class="table-wrap"><table><tr><th>Motorista</th><th>Placa</th><th>Diária</th><th>Automação</th><th></th></tr>${o.drivers().map(d=>`<tr><td>${esc(d.name)}</td><td>${esc(d.plate)}</td><td>${o.money(d.daily_value)}</td><td>${d.auto_billing_enabled?'Ativa · '+String(d.billing_hour).padStart(2,'0')+':00':'Desativada'}</td><td><button class="btn secondary small" onclick="AndreaoRentals.configure('${esc(d.id)}')">Configurar</button></td></tr>`).join('')||'<tr><td colspan="5">Cadastre seu primeiro motorista para começar.</td></tr>'}</table></div>
        <h3>Cobranças geradas</h3><p class="tiny">Últimas 1.000 cobranças. “Aceito pela Meta” não confirma a entrega. Respostas incertas exigem conferência para evitar duplicação.</p>
        <div class="table-wrap"><table><tr><th>Data da diária</th><th>Motorista / carro</th><th>Valor do link</th><th>Pagamento</th><th>WhatsApp</th><th>Ações</th></tr>${data.invoices.map(i=>`<tr><td>${esc(i.billing_date.split('-').reverse().join('/'))}</td><td>${esc(i.drivers?.name||'Motorista')}<br>${esc(i.drivers?.plate||'')}</td><td>${o.money(i.amount_cents/100)}</td><td>${status[i.status]||esc(i.status)}</td><td>${delivery[i.delivery_status||i.delivery_state]||esc(i.delivery_state)}${i.error_message?'<br><small>'+esc(i.error_message)+'</small>':''}</td><td>${i.checkout_url?`<a class="btn secondary small" href="${esc(i.checkout_url)}" target="_blank" rel="noopener noreferrer">Ver link</a>`:''} ${i.status==='pending'&&['failed','blocked'].includes(i.delivery_status||i.delivery_state)&&!['unknown','creating'].includes(i.checkout_state)?`<button class="btn secondary small" onclick="AndreaoRentals.retry('${esc(i.id)}')">Tentar novamente</button>`:''}</td></tr>`).join('')||'<tr><td colspan="6">As diárias aparecerão aqui no horário configurado.</td></tr>'}</table></div>
        <p id="rentalBillingError" role="alert"></p><button class="btn secondary" onclick="AndreaoRentals.open()">Atualizar cobranças</button>`);
    }catch(error){alert(error.message);}
  }
  function configure(id){
    const d=o.drivers().find(d=>d.id===id);if(!d)return;
    o.modal('Cobrança diária · '+o.esc(d.name),`<p>${o.esc(d.plate)} · diária de ${o.money(d.daily_value)}<br>WhatsApp: ${o.esc(d.phone||'Preencha o WhatsApp no cadastro do motorista.')}</p>
      <label class="bulk-confirm"><input id="rentalAutoEnabled" type="checkbox" ${d.auto_billing_enabled?'checked':''}> Enviar a cobrança diária automaticamente.</label>
      <div class="form-grid"><div><label>Hora do envio (Brasília)</label><select id="rentalAutoHour">${Array.from({length:24},(_,h)=>`<option value="${h}" ${h===(d.billing_hour??9)?'selected':''}>${String(h).padStart(2,'0')}:00</option>`).join('')}</select></div>
      <div><label>Início da automação</label><input id="rentalAutoFrom" type="date" value="${o.esc(d.billing_from||o.today())}" ${d.auto_billing_enabled?'':`min="${o.today()}"`}></div></div>
      <p>As diárias anteriores ao início da automação continuam no controle de débitos, sem envio retroativo. Se houver pagamento parcial registrado para a data, o link cobrará somente o restante.</p>
      <p id="rentalBillingError" role="alert"></p><button class="btn" onclick="AndreaoRentals.saveDriver('${o.esc(id)}')">Salvar cobrança diária</button>`);
  }
  async function saveSettings(){
    if(busy)return;busy=true;
    try{await api('settings','PUT',{template_name:get('rentalTemplate').value.trim(),template_ready:get('rentalTemplateReady').checked});await open();}
    catch(e){get('rentalBillingError').textContent=e.message;}finally{busy=false;}
  }
  async function saveDriver(id){
    if(busy)return;busy=true;
    try{await api('drivers/'+encodeURIComponent(id)+'/automation','PUT',{enabled:get('rentalAutoEnabled').checked,hour:Number(get('rentalAutoHour').value),from:get('rentalAutoFrom').value});await o.refresh();await open();}
    catch(e){get('rentalBillingError').textContent=e.message;}finally{busy=false;}
  }
  async function retry(id){try{await api('invoices/'+encodeURIComponent(id)+'/retry','POST',{});await open();}catch(e){alert(e.message);}}
  let customerLinkVersion=0;
  async function customerLink(id){
    const version=++customerLinkVersion;
    const d=o.drivers().find(d=>d.id===id);if(!d)return;
    o.modal('Conta do motorista', '<p>Motorista: <b>'+o.esc(d.name)+'</b> — '+o.esc(d.plate)+'</p><div id="rentalCustomerLink">Consultando vínculo...</div>');
    const target=get('rentalCustomerLink');if(!target)return;
    const current=()=>version===customerLinkVersion&&target.isConnected;
    const route='drivers/'+encodeURIComponent(id)+'/customer-link';
    try{
      const data=await api(route);if(!current())return;
      if(data.link){
        target.innerHTML='<p>Cliente vinculado: <b>'+o.esc(data.customer?.name||'Cadastro indisponível')+'</b><br>CPF: '+o.esc(data.customer?.cpf||'—')+'</p><p>O cliente pode consultar as diárias pelo próprio login.</p><button class="btn danger" id="unlinkRentalCustomer" type="button">Desvincular conta</button><p id="rentalLinkStatus" role="status"></p>';
        get('unlinkRentalCustomer').onclick=async()=>{
          if(!confirm('Remover o acesso deste cliente a todas as diárias deste contrato? Os pagamentos serão preservados.'))return;
          const b=get('unlinkRentalCustomer');b.disabled=true;
          try{await api(route,'DELETE',{link_id:data.link.id,confirm:true});if(current())await customerLink(id);}
          catch(e){if(current())get('rentalLinkStatus').textContent=e.message;}finally{b.disabled=false;}
        };
        return;
      }
      target.innerHTML='<p>Busque a conta existente pelo CPF. Confira a identidade antes de vincular; o cliente terá acesso ao histórico deste contrato.</p><label for="rentalCustomerCpf">CPF do cliente</label><input id="rentalCustomerCpf" inputmode="numeric" maxlength="14" placeholder="000.000.000-00"><button class="btn secondary" id="findRentalCustomer" type="button">Buscar cliente</button><div id="rentalLinkCandidate"></div><p id="rentalLinkStatus" role="status"></p>';
      get('findRentalCustomer').onclick=async()=>{
        const button=get('findRentalCustomer'),cpf=get('rentalCustomerCpf').value.replace(/\D/g,'');
        const status=get('rentalLinkStatus'),candidate=get('rentalLinkCandidate');
        candidate.replaceChildren();status.textContent='';
        if(cpf.length!==11){status.textContent='Informe o CPF completo.';return;}
        button.disabled=true;
        try{
          const found=await api(route+'?'+new URLSearchParams({cpf}));if(!current())return;
          if(found.link){await customerLink(id);return;}
          const person=found.candidate;
          if(!person){status.textContent='Cliente não encontrado. Cadastre-o primeiro pelo fluxo normal.';return;}
          const p=document.createElement('p');p.textContent=person.name+' • CPF '+person.cpf;candidate.append(p);
          if(person.blocked||person.approval_status!=='approved'){status.textContent='O cliente precisa estar aprovado e desbloqueado.';return;}
          const link=document.createElement('button');link.className='btn';link.type='button';link.textContent='Confirmar vínculo';candidate.append(link);
          link.onclick=async()=>{
            if(!confirm('Vincular '+person.name+' ao contrato de '+d.name+'? Confira se é a mesma pessoa.'))return;
            link.disabled=true;
            try{await api(route,'POST',{customer_id:person.id,confirm:true});if(current())await customerLink(id);}
            catch(e){if(current())status.textContent=e.message;}finally{link.disabled=false;}
          };
        }catch(e){if(current())status.textContent=e.message;}finally{button.disabled=false;}
      };
    }catch(e){if(current())target.textContent=e.message;}
  }
  root.AndreaoRentals={init(options){o=options;},open,configure,customerLink,saveSettings,saveDriver,retry,saveReminder,details,changeDetail,renderAlert,arrears,selectDate,selectMonth,previewSettlement,backSettlement,approveSettlement,invalidate(){snapshot=null;},buildLedger};
})(globalThis);
