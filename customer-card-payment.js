/* Isolated official Card Payment Brick adapter. No card data is read from DOM or stored.
   The caller must enable the method and supply an authenticated submit callback. */
(function(root){
 const sdk='https://sdk.mercadopago.com/js/v2';
 let loading=null;
 function loadSdk(){
   if(typeof root.MercadoPago==='function')return Promise.resolve(root.MercadoPago);
   if(loading)return loading;
   loading=new Promise((resolve,reject)=>{
     const script=document.createElement('script');script.src=sdk;script.async=true;
     script.onload=()=>typeof root.MercadoPago==='function'?resolve(root.MercadoPago):reject(Error('SDK indisponível.'));
     script.onerror=()=>reject(Error('Não foi possível carregar o formulário de cartão.'));
     document.head.append(script);
   }).catch(err=>{loading=null;throw err;});
   return loading;
 }
 function safeCardSubmission(form,additional){
   const method=additional?.paymentTypeId;
   if(!['credit_card','debit_card'].includes(method)||typeof form?.token!=='string'||!/^[A-Za-z0-9_-]{8,512}$/.test(form.token)||
      !/^[A-Za-z0-9_-]{1,50}$/.test(form.payment_method_id||'')||Number(form.installments)!==1)throw Error('Confira o cartão e o pagamento à vista.');
   // Never forward the full form, its payer fields, raw card data or a browser-supplied amount.
   return {method,card_token:form.token,payment_method_id:form.payment_method_id};
 }
 function create({containerId,onSubmit,onStatus,load=loadSdk}){
   let controller=null,generation=0,busy=false;
   async function unmount(){
     generation++;
     const current=controller;controller=null;
     if(current)await current.unmount();
   }
   async function mount({publicKey,amountCents,email,cpf}){
     await unmount();
     const g=generation;
     let submitted=false;
     if(typeof publicKey!=='string'||!publicKey.trim()||!Number.isSafeInteger(amountCents)||amountCents<1||!document.getElementById(containerId))throw Error('Pagamento com cartão indisponível.');
     const MercadoPago=await load();if(g!==generation)return;
     const mp=new MercadoPago(publicKey,{locale:'pt-BR'});
     const payer={};
     if(typeof email==='string'&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))payer.email=email;
     if(typeof cpf==='string'&&/^\d{11}$/.test(cpf))payer.identification={type:'CPF',number:cpf};
     onStatus?.('Carregando pagamento com cartão...');
     const created=await mp.bricks().create('cardPayment',containerId,{
       initialization:{amount:amountCents/100,payer},
       customization:{paymentMethods:{minInstallments:1,maxInstallments:1}},
       callbacks:{
         onReady:()=>{if(g===generation)onStatus?.('Informe os dados do cartão.');},
         onSubmit:async(form,additional)=>{
           if(g!==generation||busy||submitted)throw Error('Aguarde a confirmação da cobrança.');
           const payload=safeCardSubmission(form,additional);
           busy=true;submitted=true;
           try{await onSubmit(payload);}
           catch{if(g===generation)onStatus?.('Não foi possível confirmar o pagamento. Consulte a cobrança antes de tentar novamente.');throw Error('Pagamento em conferência.');}
           finally{busy=false;}
         },
         onError:()=>{if(g===generation)onStatus?.('Não foi possível abrir o cartão. Tente novamente.');}
       }
     });
     if(g!==generation){await created.unmount();return;}
     controller=created;
   }
   return {mount,unmount};
 }
 root.AndreaoCardPayment={create,safeCardSubmission};
})(globalThis);
