/* One checkout UI for wallet, rental and charge; capabilities are decided by the authenticated API. */
(function(root){
  const prefix='/api/public/customers/checkout';
  const brl=cents=>new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(Number(cents)/100);
  const labels={wallet:'Adicionar saldo',rental:'Pagar diárias',charge:'Pagar recargas'};
  const validOrderId=id=>typeof id==='string'&&/^[a-f0-9-]{36}$/i.test(id);
  function init({api,token,onPaid}){
    const get=id=>document.getElementById(id);
    const dialog=get('sharedCheckoutDialog'),form=get('sharedCheckoutForm'),status=get('sharedCheckoutStatus'),qr=get('sharedCheckoutQr'),copy=get('sharedCheckoutCopy'),code=get('sharedCheckoutCode'),refresh=get('sharedCheckoutRefresh'),submit=get('sharedCheckoutSubmit'),email=get('sharedCheckoutEmail'),emailBox=get('sharedCheckoutEmailBox'),amount=get('sharedCheckoutAmount'),heading=get('sharedCheckoutHeading'),openList=get('sharedCheckoutOpenList'),card=get('sharedCheckoutCard');
    let capabilities=null,capToken='',generation=0,capRun=0,context=null,active=null,busy=false,timer=null,checks=0;
    const same=(g,t)=>generation===g&&token()===t&&dialog.open;
    const stop=()=>{if(timer!==null)clearTimeout(timer);timer=null;};
    const text=(el,s)=>{el.textContent=s;};
    function resetFields(){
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
        const b=document.createElement('button');b.type='button';b.className='btn secondary';b.textContent=labels[o.kind]+' • '+brl(o.amount_cents)+(o.status==='review'?' • Em conferência':' • Retomar');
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
    function show(kind,cents){
      generation++;resetFields();text(heading,labels[kind]||'Pagamento');text(amount,brl(cents));
      card.disabled=true;card.textContent='Cartão — em preparação';
      if(!dialog.open)dialog.showModal();
    }
    async function open(kind,selection){
      const t=token();if(!t)throw Error('Entre novamente na sua conta.');
      const caps=await load();
      if(token()!==t)return false;
      if(!caps)throw Error('Não foi possível verificar a forma de pagamento. Tente novamente.');
      if(!supported(kind))return false;
      const old=(caps.orders||[]).find(o=>o.kind===kind);
      if(old){await resume(old);return true;}
      if(!Number.isSafeInteger(selection?.amount_cents)||selection.amount_cents<1)throw Error('Confira o valor.');
      show(kind,selection.amount_cents);
      context={kind,selection,request_id:root.crypto.randomUUID()};
      emailBox.hidden=!caps.email_required;email.required=!!caps.email_required;submit.textContent='Gerar Pix';
      return true;
    }
    async function resume(order){
      if(!validOrderId(order.id)||!labels[order.kind]||!token())return;
      show(order.kind,order.amount_cents);active=order;context={kind:order.kind,selection:{amount_cents:order.amount_cents}};
      submit.hidden=true;refresh.hidden=false;
      if(order.status==='review'){text(status,'Pagamento em conferência. Procure o atendimento antes de pagar novamente.');refresh.hidden=true;return;}
      await recover();
    }
    function schedule(g,t){stop();if(checks<18&&same(g,t)&&active?.status==='pending')timer=setTimeout(()=>{checks++;void recover();},10000);}
    function display(order,g,t){
      if(!same(g,t)||!order||!validOrderId(order.id)||!Number.isSafeInteger(order.amount_cents)||order.amount_cents<1)throw Error('Resposta de pagamento inválida.');
      active=order;emailBox.hidden=true;email.required=false;email.value='';submit.hidden=true;refresh.hidden=false;text(amount,brl(order.amount_cents));
      qr.hidden=true;qr.removeAttribute('src');code.hidden=true;code.value='';copy.hidden=true;
      if(order.status==='paid'){stop();refresh.hidden=true;text(status,'Pagamento confirmado!');void Promise.resolve(onPaid?.(order)).catch(()=>{});void load();return;}
      if(['review','cancelled'].includes(order.status)){stop();refresh.hidden=true;text(status,order.status==='review'?'Pagamento em conferência. Não pague novamente.':'Cobrança cancelada.');void load();return;}
      if(order.status==='pending'&&typeof order.qr_code==='string'&&order.qr_code.length>0&&order.qr_code.length<=4096){
        code.value=order.qr_code;code.hidden=false;copy.hidden=false;
        if(typeof order.qr_code_base64==='string'&&order.qr_code_base64.length<=1000000&&/^iVBORw0KGgo[A-Za-z0-9+/=]+$/.test(order.qr_code_base64)){qr.src='data:image/png;base64,'+order.qr_code_base64;qr.hidden=false;}
        text(status,'Aguardando pagamento. Copie o Pix ou escaneie o QR Code.');schedule(g,t);
      }else text(status,'Cobrança em verificação. Consulte o status antes de tentar pagar.');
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
    form.addEventListener('submit',async e=>{
      e.preventDefault();if(busy||!context?.request_id||active||!supported(context.kind)||!dialog.open)return;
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
        if(same(g,t)){text(status,err.message+' Consulte os pagamentos em andamento antes de tentar novamente.');submit.hidden=true;void load();}
      }finally{if(same(g,t)){busy=false;submit.disabled=false;}}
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
