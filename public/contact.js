'use strict';
// ช่องทางติดต่อที่แสดงบนเว็บ (ข้อมูลสาธารณะ) เว้นว่างไว้ = ไม่แสดงปุ่มนั้น
window.ESTATE_CONTACT={
 lineUrl:'', // เช่น https://lin.ee/xxxxxxx
 phone:'',   // เช่น 081-234-5678
 hours:''    // เช่น ทุกวัน 9.00–18.00 น.
};
(()=>{
 const c=window.ESTATE_CONTACT,links=[];
 const link=(href,label,icon,cls)=>{const a=document.createElement('a'),i=document.createElement('i');a.href=href;a.className=cls;i.className='fi fi-rr-'+icon;i.setAttribute('aria-hidden','true');a.append(i,' '+label);if(href.startsWith('https:')){a.target='_blank';a.rel='noopener'}return a};
 if(/^https:\/\/(lin\.ee|line\.me|page\.line\.me)\//.test(c.lineUrl))links.push(()=>link(c.lineUrl,'LINE','comment','contact-line'));
 const digits=c.phone.replace(/[^\d+]/g,'');
 if(/^\+?\d{9,12}$/.test(digits))links.push(()=>link('tel:'+digits,'โทร','phone-call','contact-phone'));
 const slot=document.querySelector('#agentContact');
 if(slot){slot.append(...links.map(f=>f()));slot.hidden=!links.length}
 const hours=document.querySelector('#agentHours');
 if(hours&&c.hours){hours.textContent='เวลาติดต่อ '+c.hours;hours.hidden=false}
 if(!links.length)return;
 const bar=document.createElement('div');bar.className='contact-bar';bar.setAttribute('role','group');bar.setAttribute('aria-label','ติดต่อ ESTATEROIET');
 bar.append(...links.map(f=>f()));document.body.append(bar);document.body.classList.add('has-contact-bar');
})();
