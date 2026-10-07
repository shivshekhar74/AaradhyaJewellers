import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { EnquiryRequest, EnquiryResponse } from '../api/enquiry';
import { createEnquiryHandler, renderEmail, validatePayload } from '../api/enquiry';
import { sendEnquiry } from '../src/services/enquiryService';
const valid = { name: ' Priya Sharma ', email: 'priya@example.com', phone: '+91 98765 43210', message: 'Please share availability.' };
function response() {
  const result = { status: 0, body: {} as {success?:boolean;message?:string}, headers: {} as Record<string,string> };
  const res = {setHeader(k:string,v:string){result.headers[k]=v;},status(n:number){result.status=n;return this;},json(body: typeof result.body){result.body=body;return this;}} as unknown as EnquiryResponse;
  return {result,res};
}
function request(body:unknown=valid,method='POST') {return {method,body,headers:{'content-type':'application/json'}} as EnquiryRequest;}

test('server validates types, lengths, phone, email, URLs and trims fields',()=>{
  assert.equal(validatePayload(valid)?.name,'Priya Sharma');
  for(const invalid of [null,[],{}, {...valid,name:' '},{...valid,email:'wrong'}, {...valid,email:'a@b.com\r\nInjected'}, {...valid,phone:'-------'}, {...valid,phone:'123456'}, {...valid,city:1},{...valid,message:'a'.repeat(3001)},{...valid,productUrl:'javascript:alert(1)'},{...valid,productUrl:'https://user:pass@example.com'},{...valid,unexpected:'field'}]) assert.equal(validatePayload(invalid),null);
});
test('branded HTML escapes customer content and hides absent product information',()=>{
  const data={...valid,name:'<img src=x>',city:'A&B',message:'<script>alert("hi")</script>',productName:'<b>Ring</b>',productCode:'AJ-001',productUrl:'https://example.com/product?x=1&y=2'};
  const email=renderEmail(data);
  assert.ok(email.html.includes('&lt;script&gt;'));
  assert.ok(email.html.includes('&lt;b&gt;Ring&lt;/b&gt;'));
  assert.ok(email.html.includes('A&amp;B'));
  assert.ok(email.html.includes('?x=1&amp;y=2'));
  assert.ok(!email.html.includes('<script>'));
  assert.ok(!renderEmail(valid).html.includes('PRODUCT DETAILS'));
  assert.ok(!renderEmail(valid).text.includes('PRODUCT DETAILS'));
});
test('API routes return consistent method and validation failures without sending',async()=>{
  let sends=0;const handler=createEnquiryHandler(async()=>{sends++;return true;});
  for(const [req,status] of [[request(valid,'GET'),405],[request('not json'),400],[request([]),400],[request({...valid,phone:'bad'}),400]] as const){const {result,res}=response();await handler(req,res);assert.equal(result.status,status);assert.equal(result.body.success,false);}
  const malformed=request();Object.defineProperty(malformed,'body',{get(){throw new SyntaxError('invalid JSON');}});const {result,res}=response();await handler(malformed,res);assert.equal(result.status,400);assert.equal(sends,0);
});
test('honeypot silently discards bots without needing provider configuration',async()=>{
  let sends=0;const {result,res}=response();await createEnquiryHandler(async()=>{sends++;return true;})(request({website:'https://spam.example'}),res);assert.equal(result.status,200);assert.equal(sends,0);
});
test('successful product/general emails include reply-to and configured recipient',async()=>{
  const old={key:process.env.RESEND_API_KEY,to:process.env.ENQUIRY_TO_EMAIL,from:process.env.ENQUIRY_FROM_EMAIL};
  process.env.RESEND_API_KEY='test-only-placeholder';process.env.ENQUIRY_TO_EMAIL='store@example.com';delete process.env.ENQUIRY_FROM_EMAIL;
  try {
    for(const product of [false,true]){
      const {result,res}=response();let called=false;
      await createEnquiryHandler(async email=>{called=true;assert.equal(email.to,'store@example.com');assert.equal(email.replyTo,valid.email);assert.equal(email.from,'Aaradhya Jewellers <onboarding@resend.dev>');assert.equal(email.subject,`New Jewellery Enquiry - ${product?'AJ-NK-001':'Aaradhya Jewellers'}`);assert.equal(email.html.includes('PRODUCT DETAILS'),product);return true;})(request(product?{...valid,productName:'Royal Kundan Necklace',productCode:'AJ-NK-001',productUrl:'https://example.com/product/royal-kundan-necklace'}:valid),res);
      assert.equal(called,true);assert.equal(result.status,200);assert.equal(result.body.success,true);
    }
    for(const send of [async()=>false,async()=>{throw new Error('private provider error');}]) {const {result,res}=response();await createEnquiryHandler(send)(request(),res);assert.equal(result.status,500);assert.equal(result.body.success,false);assert.ok(!result.body.message?.includes('private'));}
    delete process.env.RESEND_API_KEY;const {result,res}=response();await createEnquiryHandler(async()=>{assert.fail('must not send');})(request(),res);assert.equal(result.status,500);
  } finally { for(const [env,value] of [['RESEND_API_KEY',old.key],['ENQUIRY_TO_EMAIL',old.to],['ENQUIRY_FROM_EMAIL',old.from]]){if(value===undefined)delete process.env[env!];else process.env[env!]=value;} }
});
test('frontend posts camelCase product metadata and requires explicit API success',async()=>{
  const old=globalThis.fetch;
  try {
    globalThis.fetch=async(url,init)=>{assert.equal(url,'/api/enquiry');assert.equal(init?.method,'POST');assert.equal(JSON.parse(String(init?.body)).productCode,'AJ-NK-001');return new Response(JSON.stringify({success:true}),{status:200});};
    await sendEnquiry({...valid,productCode:'AJ-NK-001'});
    for(const fetcher of [async()=>new Response('<html>SPA fallback</html>'),async()=>new Response(JSON.stringify({success:false}),{status:500}),async()=>new Response('{}'),async()=>{throw new Error('network details');}]){globalThis.fetch=fetcher;await assert.rejects(()=>sendEnquiry(valid),/We couldn't send your enquiry right now/);}
  } finally {globalThis.fetch=old;}
});
