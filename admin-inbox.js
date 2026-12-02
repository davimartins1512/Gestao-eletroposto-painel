(function(root){
'use strict';let options,phone=null,contacts=[],thread=null,revision=0,busy=false,offset=0,listRevision=0,older=[],sendRequest=null,moreHistory=true;
const get=id=>document.getElementById(id),esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=v=>Number(v||0).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const date=v=>v?new Date(v).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'}):'';
const labels={received:'Recebida',sending:'Solicitando envio',accepted:'Aceita pela Meta',created:'Aceita pela Meta',sent:'Enviada',delivered:'Entregue',read:'Lida',failed:'Falhou',unknown:'Envio não confirmado',delivery_unknown:'Entrega não confirmada'};
async function api(path,body){const user=options.user();if(!user)throw new Error('Entre novamente no painel.');const token=await options.token();if(!token||options.user()!==user)throw new Error('Sessão encerrada.');
 const response=await fetch(options.backend+'/api/admin/whatsapp/inbox'+path,{method:body?'POST':'GET',headers:{authorization:'Bearer '+token,...(body?{'content-type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{}),cache:'no-store',signal:AbortSignal.timeout(20000)});
 const data=await response.json();if(options.user()!==user)throw new Error('Sessão encerrada.');if(!response.ok||!data.success)throw Object.assign(new Error(data.message||'Falha no atendimento.'),{uncertain:data.uncertain});return data;}
function status(text){get('inboxStatus').textContent=text||'';}
function active(){return !!options?.user()&&document.querySelector('.tab.active')?.id==='messages'&&!document.hidden;}
async function list(){const seq=++listRevision;try{const q=get('inboxSearch').value.trim(),debt=get('inboxDebt').checked;
 const data=await api('?q='+encodeURIComponent(q)+'&debt='+debt+'&offset='+offset);if(seq!==listRevision)return;
 contacts=data.contacts||[];get('inboxContacts').innerHTML=contacts.length?contacts.map(c=>`<button type="button" class="inbox-contact ${c.phone===phone?'selected':''}" data-inbox-phone="${esc(c.phone)}"><span class="inbox-avatar">${esc(c.name?.slice(0,1)||'?')}</span><span><b>${esc(c.name)}</b><small>${esc(c.phone)}${c.debt>0?' · '+money(c.debt)+' em aberto':''}</small><small>${esc(c.last_message?.slice(0,85)||'Abrir atendimento')}</small></span>${c.unread?`<em>${Number(c.unread)}</em>`:''}</button>`).join(''):'<p class="empty">Nenhum contato nesta busca.</p>';
 get('inboxPage').textContent='Página '+(offset/50+1);get('inboxPrev').disabled=offset===0;get('inboxNext').disabled=contacts.length<50;
 if(!data.configured)status('A configuração do WhatsApp precisa ser conferida antes do atendimento.');
 }catch(error){status(error.message);}}
function render(){if(!thread)return;const c=contacts.find(x=>x.phone===phone);get('inboxName').textContent=c?.name||phone;get('inboxPhone').textContent=phone;
 const previous=get('inboxMessages'),nearBottom=previous.scrollHeight-previous.scrollTop-previous.clientHeight<90;
 const all=new Map([...older,...thread.messages].map(m=>[m.id,m]));const messages=[...all.values()].sort((a,b)=>String(a.message_at).localeCompare(String(b.message_at))||a.id.localeCompare(b.id));
 const signature=JSON.stringify(messages);if(previous.dataset.signature!==signature){previous.dataset.signature=signature;previous.innerHTML=messages.length?messages.map(m=>`<div class="inbox-bubble ${m.direction==='out'?'out':'in'}"><small>${m.direction==='in'?'Cliente':m.kind==='automatic'?'Cobrança automática · resumo':'Equipe do posto'}</small><p>${esc(m.body)}</p><small>${esc(date(m.message_at))} · ${esc(labels[m.state]||m.state)}${m.error_code?' · Código '+esc(m.error_code):''}</small></div>`).join(''):'<p class="empty">As novas respostas aparecerão aqui. As mensagens recebidas antes da implantação não podem ser recuperadas pela API.</p>';if(nearBottom||!older.length)previous.scrollTop=previous.scrollHeight;}
 get('inboxOlder').hidden=!moreHistory||thread.messages.length<80;get('inboxWindow').textContent=thread.can_send_text?'Conversa aberta até '+date(thread.window_until):'Para iniciar o contato, envie uma cobrança aprovada abaixo. O texto próprio libera quando o cliente responder.';
 const disabled=!thread.can_send_text||busy;get('inboxText').disabled=disabled;get('inboxSend').disabled=disabled;
 const charges=thread.charges||[],rentals=thread.rentals||[];let total=charges.reduce((v,c)=>v+Number(c.remaining),0)+rentals.reduce((v,r)=>v+Number(r.ledger.total_cents)/100,0);
 get('inboxDebts').innerHTML=`<h3>Pendências</h3><div class="inbox-total">${money(total)}</div><p class="tiny">Conversar não dá baixa no pagamento.</p>`+
 charges.map(s=>`<div class="inbox-debt"><b>Recarga · ${esc(s.plate||'-')}</b><small>${esc(date(s.started_at))}</small><strong>${money(s.remaining)}</strong>${s.checkout_url&&!s.reconciliation_required&&!s.active_payment_batch_id&&!Number(s.amount_paid||0)?`<button type="button" class="btn secondary small" data-inbox-charge="${esc(s.id)}">Enviar cobrança aprovada</button>`:'<small>Pagamento parcial, agrupado, em conferência ou sem link. Confira na ficha do cliente.</small>'}</div>`).join('')+
 rentals.map(r=>`<h4>${esc(r.name)} · ${esc(r.plate||'')}</h4>`+r.ledger.days.map(d=>`<div class="inbox-debt"><b>Diária · ${esc(String(d.day).split('-').reverse().join('/'))}</b><strong>${money(d.balance_cents/100)}</strong>${d.invoice_id&&d.has_link&&!d.blocked?`<button type="button" class="btn secondary small" data-inbox-rental="${esc(d.invoice_id)}">Enviar cobrança aprovada</button>`:''}</div>`).join('')).join('');
}
async function refresh(){if(!phone)return;const selected=phone,seq=++revision;try{const data=await api('/'+encodeURIComponent(selected));if(seq!==revision||phone!==selected)return;thread=data;render();await api('/'+selected+'/read',{});}catch(error){if(seq===revision)status(error.message);}}
async function open(value){const p=String(value||'').replace(/\D/g,'');if(!/^\d{10,15}$/.test(p)){alert('Confira o telefone do cliente.');return;}
 options.tab('messages');phone=p.length<=11?'55'+p:p;revision++;older=[];moreHistory=true;sendRequest=null;thread=null;get('inboxText').value='';get('inboxConversation').hidden=false;get('inboxPlaceholder').hidden=true;status('');await refresh();await list();}
async function send(kind='text',source){if(busy||!phone||!thread)return;const text=get('inboxText').value.trim();if(kind==='text'&&!text)return;
 if(kind!=='text'&&!confirm('Enviar ao WhatsApp '+phone+' a cobrança desta pendência pelo modelo já utilizado pelo posto?'))return;
 const content={kind,text:kind==='text'?text:'',source_id:source||null};const key=JSON.stringify([phone,content]);
 if(!sendRequest||sendRequest.key!==key)sendRequest={key,id:crypto.randomUUID()};const selected=phone;busy=true;render();
 try{const data=await api('/'+selected+'/send',{...content,request_id:sendRequest.id});if(phone===selected){status(data.message);if(['accepted','sent','delivered','read'].includes(data.state)){get('inboxText').value='';sendRequest=null;}}}
 catch(error){status(error.message);}
 finally{busy=false;if(phone===selected){await refresh();await list();}else render();}}
async function previous(){if(!thread?.messages.length)return;const selected=phone,seq=++revision,before=[...older,...thread.messages].map(m=>m.message_at).sort()[0];try{const data=await api('/'+selected+'?before='+encodeURIComponent(before));if(seq!==revision||phone!==selected)return;older=[...older,...data.messages];moreHistory=data.messages.length===80;render();}catch(e){status(e.message);}}
function init(value){options=value;
 get('inboxContacts').addEventListener('click',e=>{const b=e.target.closest('[data-inbox-phone]');if(b)void open(b.dataset.inboxPhone);});
 get('inboxDebts').addEventListener('click',e=>{const b=e.target.closest('[data-inbox-charge],[data-inbox-rental]');if(b)void send(b.dataset.inboxCharge?'charge':'rental',b.dataset.inboxCharge||b.dataset.inboxRental);});
 get('inboxSend').addEventListener('click',()=>void send());get('inboxRefresh').addEventListener('click',()=>{void list();void refresh();});get('inboxOlder').addEventListener('click',()=>void previous());
 let timer;get('inboxSearch').addEventListener('input',()=>{clearTimeout(timer);timer=setTimeout(()=>{offset=0;void list();},300);});get('inboxDebt').addEventListener('change',()=>{offset=0;void list();});
 get('inboxPrev').addEventListener('click',()=>{offset=Math.max(0,offset-50);void list();});get('inboxNext').addEventListener('click',()=>{offset+=50;void list();});
 setInterval(()=>{if(active()&&!busy){void list();void refresh();}},15000);
}
root.AndreaoInbox={init,open,load:()=>{void list();if(phone)void refresh();},escape:esc};
})(typeof window!=='undefined'?window:globalThis);
