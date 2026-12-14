import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const source=readFileSync(new URL('../customer-checkout-ui.js',import.meta.url),'utf8');
function fixture({old=false,checkoutUrl='https://checkout.infinitepay.io/test'}={}){
 const elements=new Map(),calls=[],redirects=[];
 const el=()=>({hidden:false,disabled:false,open:false,value:'',textContent:'',handlers:{},addEventListener(n,h){this.handlers[n]=h},replaceChildren(){},append(){},removeAttribute(){},showModal(){this.open=true},close(){this.open=false},reportValidity(){return true}});
 const document={getElementById(id){if(!elements.has(id))elements.set(id,el());return elements.get(id)},createElement:el};
 const root={crypto:{randomUUID:()=>'22222222-2222-2222-2222-222222222222'},location:{assign:u=>redirects.push(u)}};
 const order={id:'33333333-3333-3333-3333-333333333333',kind:'wallet',method:'pix',amount_cents:500,status:'review'};
 const api=async(path,options)=>{calls.push({path,body:options.body?JSON.parse(options.body):null});return {response:{ok:true},body:path.endsWith('capabilities')?{success:true,enabled:true,methods:{wallet:['pix','credit_card']},card_provider:'infinitepay',legacy_wallet_card:true,email_required:false,orders:old?[order]:[]}:options.body&&JSON.parse(options.body).method==='credit_card'?{success:true,order:{...order,method:'credit_card',checkout_provider:'infinitepay',status:'pending',checkout_url:checkoutUrl}}:{success:true,order:{...order,status:'paid'}}}};
 runInNewContext(source,{globalThis:root,document,URL,Intl,clearTimeout:()=>{},setTimeout:()=>1});
 const ui=root.AndreaoCheckout.init({api,token:()=>'test',onPaid:()=>{}});
 return {ui,calls,redirects,card:document.getElementById('sharedCheckoutCard'),form:document.getElementById('sharedCheckoutForm')};
}
test('card uses shared order and redirects to InfinitePay, preventing simultaneous Pix',async()=>{
 const h=fixture();await h.ui.open('wallet',{amount_cents:500});await h.card.handlers.click();await h.form.handlers.submit({preventDefault(){}});
 assert.ok(h.calls.some(c=>c.path.endsWith('/orders')&&c.body.method==='credit_card'&&c.body.amount_cents===500));
 assert.deepEqual(h.redirects,['https://checkout.infinitepay.io/test']);
 assert.equal(h.calls.filter(c=>c.path.endsWith('/orders')).length,1);
});
test('Pix uses SumUp order route',async()=>{
 const h=fixture();await h.ui.open('wallet',{amount_cents:500});await h.form.handlers.submit({preventDefault(){}});
 assert.ok(h.calls.some(c=>c.path.endsWith('/orders')&&c.body.method==='pix'&&c.body.amount_cents===500));assert.equal(h.redirects.length,0);
});
test('existing review order blocks new card',async()=>{
 const h=fixture({old:true});await h.ui.open('wallet',{amount_cents:500});await h.card.handlers.click();assert.equal(h.calls.length,1);assert.equal(h.redirects.length,0);
});
test('reject unexpected checkout host',async()=>{
 const h=fixture({checkoutUrl:'https://example.test/test'});await h.ui.open('wallet',{amount_cents:500});await h.card.handlers.click();assert.equal(h.redirects.length,0);assert.equal(h.card.hidden,true);
});
