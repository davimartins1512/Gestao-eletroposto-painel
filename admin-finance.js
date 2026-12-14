(function(root){
'use strict';
const get=id=>document.getElementById(id);
const labels={wallet:'Carteira',charge:'Recargas',rental:'Diárias',pix:'Pix',credit_card:'Crédito',debit_card:'Débito',reserved:'Reservado',pending:'Aguardando',uncertain:'Em verificação',paid:'Confirmado',review:'Em conferência',cancelled:'Cancelado'};
const money=n=>new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format((Number(n)||0)/100);
const date=v=>v&&Number.isFinite(Date.parse(v))?new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Sao_Paulo',dateStyle:'short',timeStyle:'short'}).format(new Date(v)):'—';
const esc=v=>String(v??'—').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#039;'}[c]));
function summarize(rows){
 return rows.reduce((a,r)=>{const n=Number(r.amount_cents);if(!Number.isSafeInteger(n)||n<0)return a;if(r.status==='paid')a.paid+=n;else if(r.status==='cancelled')a.cancelled+=n;else if(['review','uncertain'].includes(r.status))a.review+=n;else if(['reserved','pending'].includes(r.status))a.pending+=n;return a;},{paid:0,pending:0,review:0,cancelled:0});
}
let page=1,generation=0,controller=null,options=null;
function clear(){clearReviews();generation++;controller?.abort();controller=null;get('mpFinanceRows').replaceChildren();get('mpFinanceCards').replaceChildren();get('mpFinancePage').textContent='';get('mpFinanceError').textContent='';get('mpFinancePrev').disabled=true;get('mpFinanceNext').disabled=true;}
async function load(next=1){
 if(next===1)void loadReviews(1);
 if(!options)return;
 const user=options.user();if(!user){clear();return;}
 const g=++generation;controller?.abort();controller=new AbortController();const signal=controller.signal;
 const active=()=>generation===g&&options.user()===user&&get('mpFinance').classList.contains('active');
 get('mpFinanceError').textContent='';get('mpFinanceRows').textContent='Consultando pagamentos…';get('mpFinanceCards').replaceChildren();get('mpFinancePage').textContent='';get('mpFinancePrev').disabled=true;get('mpFinanceNext').disabled=true;
 try{
  const query=new URLSearchParams({page:String(next),from:get('mpFinanceFrom').value,to:get('mpFinanceTo').value,kind:get('mpFinanceKind').value,method:get('mpFinanceMethod').value,status:get('mpFinanceStatus').value});
  const token=await options.token();if(!active())return;if(!token)throw Error('Sua sessão administrativa expirou.');
  const response=await fetch(options.backend+'/api/admin/finance/checkout-orders?'+query,{headers:{authorization:'Bearer '+token},cache:'no-store',signal});
  const data=await response.json();if(!active())return;
  if(!response.ok||!data.success||!Array.isArray(data.orders))throw Error(data.message||'Consulta indisponível.');
  page=data.page;const rows=data.orders,t=summarize(rows);
  get('mpFinanceCards').innerHTML=[['Confirmados',t.paid],['Aguardando',t.pending],['Em conferência',t.review],['Cancelados',t.cancelled]].map(([l,n])=>'<div class="card"><div class="label">'+esc(l)+'</div><div class="num">'+money(n)+'</div><div class="sub">Valor bruto nesta página</div></div>').join('');
  get('mpFinanceRows').innerHTML=rows.length?'<table><thead><tr><th>Data</th><th>Cliente</th><th>Finalidade</th><th>Método</th><th>Valor</th><th>Situação</th><th>Provedor</th><th>Carteira</th><th>Referência</th></tr></thead><tbody>'+rows.map(r=>'<tr><td>'+esc(date(r.created_at))+'</td><td>'+esc(r.customer_name)+'</td><td>'+esc(labels[r.kind]||r.kind)+'</td><td>'+esc(labels[r.method]||r.method)+'</td><td>'+money(r.amount_cents)+'</td><td><b>'+esc(labels[r.status]||r.status)+'</b></td><td>'+esc(r.provider_status)+'</td><td>'+esc(r.wallet_status?labels[r.wallet_status]||r.wallet_status:'—')+'</td><td><small>'+esc(r.provider_order_id||r.id)+'</small></td></tr>').join('')+'</tbody></table>':'<div class="empty">Nenhum pagamento no período selecionado.</div>';
  get('mpFinancePage').textContent='Página '+page+' · '+rows.length+' registros';
  get('mpFinancePrev').disabled=page<=1;get('mpFinanceNext').disabled=!data.has_next;
 }catch(e){if(active()){get('mpFinanceRows').replaceChildren();get('mpFinanceError').textContent=e.message||'Não foi possível consultar.';}}
}
let reviewPage=1,reviewGeneration=0,reviewController=null;
function clearReviews(){
 reviewGeneration++;reviewController?.abort();reviewController=null;
 for(const id of ['receiptReviewRows','receiptReviewError','receiptReviewPage'])get(id)?.replaceChildren();
 for(const id of ['receiptReviewPrev','receiptReviewNext'])if(get(id))get(id).disabled=true;
}
async function loadReviews(next=1){
 if(!options||!get('receiptReviewRows'))return;
 const user=options.user();if(!user){clearReviews();return;}
 const g=++reviewGeneration;reviewController?.abort();reviewController=new AbortController();
 const active=()=>g===reviewGeneration&&options.user()===user&&get('mpFinance').classList.contains('active');
 get('receiptReviewRows').textContent='Consultando recebimentos…';get('receiptReviewError').textContent='';get('receiptReviewPage').textContent='';
 get('receiptReviewPrev').disabled=true;get('receiptReviewNext').disabled=true;
 try{
  const token=await options.token();if(!active())return;if(!token)throw Error('Sua sessão expirou.');
  const response=await fetch(options.backend+'/api/admin/finance/receipt-reviews?page='+next,{headers:{authorization:'Bearer '+token},cache:'no-store',signal:reviewController.signal});
  const data=await response.json();if(!active())return;
  if(!response.ok||!data.success||!Array.isArray(data.receipts))throw Error(data.message||'Conferência indisponível.');
  const sources={hybrid:'Novo pagamento',legacy_individual:'Link individual antigo',legacy_group:'Link agrupado antigo'};
  const reasons={legacy_payment_after_transition:'Recebimento após migração',already_closed_or_requires_review:'Cobrança encerrada ou em conferência',debt_changed:'Dívida alterada',payment_after_manual_approval:'Recebimento após quitação',provider_receipt_amount_mismatch:'Valor divergente',multiple_provider_transactions:'Múltiplas transações'};
  get('receiptReviewRows').innerHTML=data.receipts.length?'<table><thead><tr><th>Recebido em</th><th>Cliente</th><th>Origem</th><th>Operadora</th><th>Principal</th><th>Recebido</th><th>Motivo</th><th>Referência / transação</th></tr></thead><tbody>'+data.receipts.map(r=>'<tr><td>'+esc(date(r.received_at))+'</td><td>'+esc(r.customer_name)+'</td><td>'+esc(sources[r.source]||r.source)+'</td><td>'+esc(r.provider)+'</td><td>'+money(r.principal_cents)+'</td><td>'+money(r.received_cents)+'</td><td>'+esc(reasons[r.reason]||r.reason)+'</td><td><small>'+esc(r.reference)+' / '+esc(r.transaction_id)+'</small></td></tr>').join('')+'</tbody></table>':'<div class="empty">Nenhum recebimento em conferência.</div>';
  reviewPage=data.page;get('receiptReviewPage').textContent='Página '+reviewPage;get('receiptReviewPrev').disabled=reviewPage<=1;get('receiptReviewNext').disabled=!data.has_next;
 }catch(e){if(active()){get('receiptReviewRows').replaceChildren();get('receiptReviewError').textContent=e.message||'Conferência indisponível.';}}
}
function init(config){options=config;const to=config.today();get('mpFinanceTo').value=to;get('mpFinanceFrom').value=new Date(Date.parse(to+'T12:00:00Z')-6*86400000).toISOString().slice(0,10);
 get('receiptReviewRefresh')?.addEventListener('click',()=>void loadReviews(1));
 get('receiptReviewPrev')?.addEventListener('click',()=>void loadReviews(Math.max(1,reviewPage-1)));
 get('receiptReviewNext')?.addEventListener('click',()=>void loadReviews(reviewPage+1));
 get('mpFinanceFilter').addEventListener('submit',e=>{e.preventDefault();void load(1);});
 get('mpFinancePrev').addEventListener('click',()=>void load(Math.max(1,page-1)));
 get('mpFinanceNext').addEventListener('click',()=>void load(page+1));
}
root.AndreaoFinance={init,load,clear,summarize};
})(globalThis);
