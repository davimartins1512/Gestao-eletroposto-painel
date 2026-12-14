/* One checkout UI for wallet, rental and charge; capabilities are decided by the authenticated API. */
(function(root){
  const prefix='/api/public/customers/checkout';
  const brl=cents=>new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(Number(cents)/100);
  const labels={wallet:'Adicionar saldo',rental:'Pagar diárias',charge:'Pagar recargas'};
  const validOrderId=id=>typeof id==='string'&&/^[a-f0-9-]{36}$/i.test(id);
  function init({api,token,onPaid}){
    const get=id=>document.getElementById(id);
    const dialog=get('sharedCheckoutDialog'),form=get('sharedCheckoutForm'),status=get('sharedCheckoutStatus'),qr=get('sharedCheckoutQr'),copy=get('sharedCheckoutCopy'),code=get('sharedCheckoutCode'),refresh=get('sharedCheckoutRefresh'),submit=get('sharedCheckoutSubmit'),email=get('sharedCheckoutEmail'),emailBox=get('sharedCheckoutEmailBox'),amount=get('sharedCheckoutAmount'),heading=get('sharedCheckoutHeading'),openList=get('sharedCheckoutOpenList'),card=get('sharedCheckoutCard');
    const cardContainer=get('sharedCheckoutCardContainer'),challenge=get('sharedCheckoutChallenge');
    const abandon=get('sharedCheckoutAbandon');
    const canCancelDebt=o=>capabilities?.debt_cancel_unissued===true&&['charge','rental'].includes(o?.kind)&&o.status==='reserved';
    const canAbandon=o=>canCancelDebt(o)||o?.kind==='wallet'&&!o.abandoned&&((capabilities?.pix_abandon_available===true&&o.method==='pix'&&o.checkout_provider==='sumup'&&['pending','uncertain','review'].includes(o.status))||(capabilities?.card_abandon_available===true&&o.method==='credit_card'&&o.checkout_provider==='infinitepay'&&['reserved','pending','uncertain','review'].includes(o.status)));
    function showAbandon(o){if(abandon){abandon.hidden=!canAbandon(o);abandon.disabled=false;abandon.textContent=canCancelDebt(o)?'Cancelar cobrança não emitida':o?.method==='credit_card'?'Cancelar tentativa de cartão':'Alterar valor ou forma de pagamento';}}
    let cardAdapter=null,cardSelected=false,sumupSdkPromise=null;
    const loadSumUpSdk=()=>{if(root.SumUpCard?.mount)return Promise.resolve();if(!sumupSdkPromise)sumupSdkPromise=new Promise((resolve,reject)=>{const el=document.createElement('script');el.src='https://gateway.sumup.com/gateway/ecom/card/v2/sdk.js';el.async=true;el.onload=()=>root.SumUpCard?.mount?resolve():reject(Error('SumUp indisponível.'));el.onerror=()=>reject(Error('Não foi possível carregar a SumUp.'));document.head.append(el);}).catch(e=>{sumupSdkPromise=null;throw e;});return sumupSdkPromise;};
    let capabilities=null,capToken='',generation=0,capRun=0,context=null,active=null,busy=false,timer=null,checks=0;
    const same=(g,t)=>generation===g&&token()===t&&dialog.open;
    const stop=()=>{if(timer!==null)clearTimeout(timer);timer=null;};
    const text=(el,s)=>{el.textContent=s;};
    function clearCard(){cardSelected=false;cardContainer.hidden=true;challenge.hidden=true;challenge.removeAttribute('src');if(cardAdapter){try{void Promise.resolve(cardAdapter.unmount()).catch(()=>{});}catch{}cardAdapter=null;}}
    function resetFields(){
      clearCard();card.hidden=false;if(abandon)abandon.hidden=true;
      stop();active=null;busy=false;checks=0;email.value='';code.value='';qr.removeAttribute('src');qr.hidden=true;copy.hidden=true;code.hidden=true;refresh.hidden=true;submit.disabled=false;submit.hidden=false;emailBox.hidden=true;email.required=false;status.textContent='';
    }
    function close(){generation++;context=null;resetFields();if(dialog.open)dialog.close();}
    dialog.addEventListener('close',()=>{generation++;context=null;resetFields();});
    get('sharedCheckoutClose').addEventListener('click',close);
    function renderOpenList(){
      openList.replaceChildren();const orders=capabilities?.orders||[];
      openList.hidden=!orders.length;
      if(!orders.length)return;
      const h=document.createElement('strong');h.textContent='Pagamentos em andamento';openList.append(h);
      for(const o of orders){
        if(!validOrderId(o.id)||!labels[o.kind])continue;
        const b=document.createElement('button');b.type='button';b.className='btn secondary';b.textContent=labels[o.kind]+' • '+brl(o.amount_cents)+(o.method==='credit_card'?' • Cartão':' • Pix')+(canAbandon(o)?' • Retomar ou cancelar':o.status==='review'?' • Em conferência':' • Retomar');
        b.addEventListener('click',()=>void resume(o));openList.append(b);
      }
    }
    async function load(){
      const t=token(),run=++capRun;
      if(!t){clear();return null;}
      if(capToken!==t){capabilities=null;capToken=t;renderOpenList();}
      try{
        const {response,body}=await api(prefix+'/capabilities',{headers:{authorization:'Bearer '+t},cache:'no-store'});
        if(run!==capRun||token()!==t)return null;
        if(!response.ok||!body.success)throw Error('Não foi possível consultar os pagamentos.');
        capabilities=body;renderOpenList();return body;
      }catch{if(run===capRun&&token()===t){capabilities=null;renderOpenList();}return null;}
    }
    function clear(){capRun++;capabilities=null;capToken='';close();renderOpenList();}
    function supported(kind,method='pix'){return capToken===token()&&capabilities?.enabled===true&&Array.isArray(capabilities.methods?.[kind])&&capabilities.methods[kind].includes(method);}
    const legacyCardSupported=kind=>capToken===token()&&capabilities?.enabled===true&&capabilities?.card_provider==='infinitepay'&&(kind==='wallet'?capabilities?.legacy_wallet_card===true:['charge','rental'].includes(kind)&&capabilities?.hybrid_debt_card===true&&supported(kind,'credit_card'));
    function show(kind,cents){
      generation++;resetFields();text(heading,labels[kind]||'Pagamento');text(amount,brl(cents));
      card.disabled=!legacyCardSupported(kind)&&(!(supported(kind,'credit_card')||supported(kind,'debit_card'))||(capabilities?.card_provider!=='sumup'&&(!capabilities?.card_public_key||!root.AndreaoCardPayment)));
      card.textContent=card.disabled?'Cartão — em preparação':legacyCardSupported(kind)?'Cartão de crédito — InfinitePay':'Pagar com cartão';
      if(!dialog.open)dialog.showModal();
    }
    async function open(kind,selection){
      const t=token();if(!t)throw Error('Entre novamente na sua conta.');
      const caps=await load();
      if(token()!==t)return false;
      if(!caps)throw Error('Não foi possível verificar a forma de pagamento. Tente novamente.');
      if(selection?.partial===true&&(kind!=='charge'||caps.partial_charge_payment!==true))return false;
      if(!supported(kind)&&!supported(kind,'credit_card')&&!supported(kind,'debit_card'))return false;
      const old=(caps.orders||[]).find(o=>o.kind===kind);
      if(old){await resume(old);return true;}
      if(!Number.isSafeInteger(selection?.amount_cents)||selection.amount_cents<1)throw Error('Confira o valor.');
      show(kind,selection.amount_cents);
      if(selection.partial===true)text(heading,'Pagamento parcial de recargas');
      context={kind,selection,request_id:root.crypto.randomUUID()};
      emailBox.hidden=!caps.email_required;email.required=!!caps.email_required;submit.textContent='Gerar Pix';submit.hidden=!supported(kind);
      return true;
    }
    async function resume(order){
      if(!validOrderId(order.id)||!labels[order.kind]||!token())return;
      show(order.kind,order.amount_cents);active=order;context={kind:order.kind,selection:{amount_cents:order.amount_cents}};
      submit.hidden=true;card.hidden=true;refresh.hidden=false;showAbandon(order);
      if(order.status==='review'){text(status,'Pagamento em conferência. Procure o atendimento antes de pagar novamente.');refresh.hidden=true;return;}
      await recover();
    }
    function schedule(g,t){stop();if(checks<18&&same(g,t)&&active?.status==='pending')timer=setTimeout(()=>{checks++;void recover();},10000);}
    function display(order,g,t){
      if(!same(g,t)||!order||!validOrderId(order.id)||!Number.isSafeInteger(order.amount_cents)||order.amount_cents<1)throw Error('Resposta de pagamento inválida.');
      clearCard();card.hidden=true;
      active=order;showAbandon(order);emailBox.hidden=true;email.required=false;email.value='';submit.hidden=true;refresh.hidden=false;text(amount,brl(order.amount_cents));
      qr.hidden=true;qr.removeAttribute('src');code.hidden=true;code.value='';copy.hidden=true;
      if(order.status==='paid'){stop();refresh.hidden=true;text(status,'Pagamento confirmado!');void Promise.resolve(onPaid?.(order)).catch(()=>{});void load();return;}
      if(order.abandoned){close();void load();return;}
      if(['review','cancelled'].includes(order.status)){stop();refresh.hidden=true;text(status,order.status==='review'?'Pagamento em conferência. Não pague novamente.':'Cobrança cancelada.');void load();return;}
      if(order.status==='pending'&&order.checkout_provider==='infinitepay'&&order.method==='credit_card'&&typeof order.checkout_url==='string'){
        const u=new URL(order.checkout_url);
        if(u.protocol!=='https:'||u.hostname!=='checkout.infinitepay.io'||u.port||u.username||u.password)throw Error('Link de pagamento inválido.');
        card.hidden=false;card.disabled=false;card.textContent='Abrir pagamento InfinitePay';text(status,'Aguardando pagamento. Abra o link para concluir ou consulte a confirmação.');schedule(g,t);return;
      }
      if(order.status==='pending'&&order.checkout_provider==='sumup'&&order.method==='credit_card'&&capabilities?.card_provider==='infinitepay'){text(status,'Pagamento anterior em conferência. Consulte a confirmação antes de gerar outra cobrança.');schedule(g,t);return;}
      if(order.status==='pending'&&order.checkout_provider==='sumup'&&validOrderId(order.sumup_checkout_id)&&order.method==='credit_card'){
        cardContainer.hidden=false;cardSelected=true;refresh.hidden=true;text(status,'Preencha os dados no formulário seguro da SumUp.');
        void loadSumUpSdk().then(()=>{if(!same(g,t)||active?.id!==order.id)return;
          cardAdapter=root.SumUpCard.mount({id:'sharedCheckoutCardContainer',checkoutId:order.sumup_checkout_id,currency:'BRL',locale:'pt-BR',country:'BR',amount:(order.amount_cents/100).toFixed(2),installments:1,maxInstallments:1,showInstallments:false,onPaymentMethodsLoad:()=>['card'],onResponse:type=>{if(!same(g,t))return;if(type==='sent'||type==='auth-screen'){text(status,'Aguardando confirmação do cartão...');return;}if(['success','fail','error'].includes(type)){clearCard();text(status,'Consulte a confirmação antes de pagar novamente.');refresh.hidden=false;void recover();}}});
        }).catch(()=>{if(same(g,t)){clearCard();refresh.hidden=false;text(status,'Formulário indisponível. Consulte o pagamento.');}});return;
      }
      if(order.status==='pending'&&typeof order.challenge_url==='string'){
        const u=new URL(order.challenge_url);
        if(u.protocol!=='https:'||u.username||u.password||u.port||!['www.mercadopago.com.br','www.mercadopago.com.ar','www.mercadopago.com'].includes(u.hostname))throw Error('Autenticação indisponível.');
        challenge.src=u.href;challenge.hidden=false;text(status,'Seu banco solicitou confirmação de segurança. Conclua a autenticação abaixo.');return;
      }
      if(order.status==='pending'&&typeof order.qr_code==='string'&&order.qr_code.length>0&&order.qr_code.length<=4096){
        code.value=order.qr_code;code.hidden=false;copy.hidden=false;
        if(typeof order.qr_code_base64==='string'&&order.qr_code_base64.length<=1000000&&/^(iVBORw0KGgo|\/9j\/)[A-Za-z0-9+/=]+$/.test(order.qr_code_base64)){qr.src='data:image/'+(order.qr_code_base64.startsWith('/9j/')?'jpeg':'png')+';base64,'+order.qr_code_base64;qr.hidden=false;}
        text(status,'Aguardando pagamento. Copie o Pix ou escaneie o QR Code.');schedule(g,t);
      }else {text(status,'Cobrança em verificação. Consulte o status antes de tentar pagar.');schedule(g,t);}
    }
    async function recover(){
      if(busy||!active?.id||!token()||!dialog.open)return;
      busy=true;stop();refresh.disabled=true;const g=generation,t=token(),id=active.id;
      try{
        const {response,body}=await api(prefix+'/orders/'+encodeURIComponent(id)+'/recover',{method:'POST',headers:{authorization:'Bearer '+t},cache:'no-store'});
        if(!same(g,t))return;
        if(!response.ok||!body.success)throw Error(body.message||'Não foi possível consultar o pagamento.');
        display(body.order,g,t);
      }catch(err){if(same(g,t))text(status,err.message+' Não gere outro pagamento.');}
      finally{if(same(g,t)){busy=false;refresh.disabled=false;}}
    }
    card.addEventListener('click',async()=>{
      if(active?.checkout_provider==='infinitepay'&&active.status==='pending'&&typeof active.checkout_url==='string'&&!busy&&dialog.open){
        const u=new URL(active.checkout_url);
        if(u.protocol==='https:'&&u.hostname==='checkout.infinitepay.io'&&!u.port&&!u.username&&!u.password)root.location.assign(u.href);
        return;
      }
      if(busy||active||!context?.request_id||cardSelected||!dialog.open||card.disabled)return;
      if(legacyCardSupported(context.kind)){
        const g=generation,t=token();busy=true;cardSelected=true;card.disabled=true;submit.hidden=true;emailBox.hidden=true;email.required=false;text(status,'Preparando cartão de crédito...');
        try{
          const result=await api(prefix+'/orders',{method:'POST',headers:{authorization:'Bearer '+t},body:JSON.stringify({...context.selection,kind:context.kind,method:'credit_card',request_id:context.request_id}),cache:'no-store'});
          if(!same(g,t))return;
          if(result.response.status===429&&result.body.error==='wallet_card_retry_limit'){cardSelected=false;card.disabled=true;submit.hidden=!supported(context.kind);text(status,result.body.message);return;}
          if(!result.response.ok||!result.body.success)throw Error(result.body.message||'Não foi possível confirmar a cobrança.');
          display(result.body.order,g,t);void load();
          if(active?.checkout_provider==='infinitepay'&&active.status==='pending'&&typeof active.checkout_url==='string'){
            const u=new URL(active.checkout_url);
            if(u.protocol==='https:'&&u.hostname==='checkout.infinitepay.io'&&!u.port&&!u.username&&!u.password)root.location.assign(u.href);
          }
        }catch(err){if(same(g,t)){card.hidden=true;text(status,err.message+' Consulte os pagamentos em andamento antes de tentar novamente.');void load();}}finally{if(same(g,t))busy=false;}
        return;
      }
      if(!form.reportValidity())return;
      if(capabilities?.card_provider==='sumup'){
        if(!supported(context.kind,'credit_card'))return;
        const g=generation,t=token();busy=true;card.disabled=true;submit.hidden=true;text(status,'Preparando pagamento seguro...');
        try{const body={...context.selection,kind:context.kind,request_id:context.request_id,method:'credit_card',...(emailBox.hidden?{}:{email:email.value.trim()})};const result=await api(prefix+'/orders',{method:'POST',headers:{authorization:'Bearer '+t},body:JSON.stringify(body),cache:'no-store'});if(!same(g,t))return;if(!result.response.ok||!result.body.success)throw Error(result.body.message||'Pagamento em conferência.');display(result.body.order,g,t);void load();}
        catch(err){if(same(g,t)){card.hidden=true;text(status,err.message+' Consulte pagamentos em andamento.');void load();}}finally{if(same(g,t))busy=false;}return;
      }
      const g=generation,t=token(),payer=capabilities.card_payer||{};
      const payerEmail=emailBox.hidden?payer.email:email.value.trim();
      cardSelected=true;submit.hidden=true;card.hidden=true;cardContainer.hidden=false;emailBox.hidden=true;email.required=false;
      try{
        cardAdapter=root.AndreaoCardPayment.create({containerId:'sharedCheckoutCardContainer',onStatus:s=>{if(same(g,t))text(status,s);},onSubmit:async payload=>{
          if(!same(g,t)||busy||active||!supported(context.kind,payload.method))throw Error('Pagamento indisponível.');
          busy=true;
          const body={...context.selection,kind:context.kind,request_id:context.request_id,...payload,...(payerEmail?{email:payerEmail}:{})};
          try{
            const result=await api(prefix+'/orders',{method:'POST',headers:{authorization:'Bearer '+t},body:JSON.stringify(body),cache:'no-store'});
            if(!same(g,t))return;
            if(!result.response.ok||!result.body.success)throw Error(result.body.message||'Pagamento em conferência.');
            display(result.body.order,g,t);void load();
          }catch(err){if(same(g,t)){clearCard();text(status,'Pagamento em conferência. Consulte pagamentos em andamento antes de tentar novamente.');void load();}throw Error('Pagamento em conferência.');}
          finally{if(same(g,t))busy=false;}
        }});
        await cardAdapter.mount({publicKey:capabilities.card_public_key,amountCents:context.selection.amount_cents,email:payerEmail,cpf:payer.cpf});
      }catch{if(same(g,t)){clearCard();text(status,'Cartão indisponível neste momento. Feche e consulte novamente.');}}
    });
    form.addEventListener('submit',async e=>{
      e.preventDefault();if(busy||cardSelected||!context?.request_id||active||!supported(context.kind)||!dialog.open)return;
      if(!form.reportValidity())return;
      busy=true;submit.disabled=true;const g=generation,t=token();
      const body={kind:context.kind,method:'pix',request_id:context.request_id,...context.selection,...(emailBox.hidden?{}:{email:email.value.trim()})};
      text(status,'Gerando cobrança...');
      try{
        const result=await api(prefix+'/orders',{method:'POST',headers:{authorization:'Bearer '+t},body:JSON.stringify(body),cache:'no-store'});
        if(!same(g,t))return;
        if(!result.response.ok||!result.body.success)throw Error(result.body.message||'Não foi possível confirmar a cobrança.');
        display(result.body.order,g,t);void load();
      }catch(err){
        if(same(g,t)){text(status,err.message+' Consulte os pagamentos em andamento antes de tentar novamente.');submit.hidden=true;card.hidden=true;void load();}
      }finally{if(same(g,t)){busy=false;submit.disabled=false;}}
    });
    abandon?.addEventListener('click',async()=>{
      if(busy||!dialog.open||!canAbandon(active))return;
      const debt=canCancelDebt(active);
      if(!root.confirm(debt?'Cancelar esta reserva de pagamento? A dívida continuará em aberto.':active.method==='credit_card'?'Desistir desta tentativa de cartão e escolher outra forma de pagamento? Não use o link anterior. Se já pagou, o saldo será confirmado normalmente. Isso não solicita estorno.':'Voltar para escolher outro valor ou cartão? Não pague o Pix anterior. Se você já pagou, o saldo será confirmado normalmente.'))return;
      const g=generation,t=token(),id=active.id;busy=true;stop();abandon.disabled=true;
      try{
        const {response,body}=await api(prefix+'/orders/'+encodeURIComponent(id)+(debt?'/cancel-unissued':'/abandon'),{method:'POST',headers:{authorization:'Bearer '+t},cache:'no-store'});
        if(!same(g,t))return;
        if(!response.ok||!body.success)throw Error(body.message||'Não foi possível voltar.');
        if(body.order?.status==='paid'){display(body.order,g,t);return;}
        if(debt?body.order?.status!=='cancelled':body.order?.abandoned!==true)throw Error('Não foi possível liberar a cobrança.');
        close();await load();
      }catch(err){if(same(g,t)){text(status,err.message);schedule(g,t);}}
      finally{if(same(g,t)){busy=false;abandon.disabled=false;}}
    });
    refresh.addEventListener('click',()=>{checks=0;void recover();});
    copy.addEventListener('click',async()=>{
      if(!code.value)return;
      try{await navigator.clipboard.writeText(code.value);text(status,'Código Pix copiado. Cole no aplicativo do seu banco.');}
      catch{code.focus();code.select();text(status,'Selecione e copie o código Pix.');}
    });
    return {load,clear,open,resume,supported,capabilities:()=>capToken===token()?capabilities:null};
  }
  root.AndreaoCheckout={init};
})(globalThis);
