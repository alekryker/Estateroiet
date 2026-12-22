// Read-only example, not an active property advertisement. Facts from the user-provided public post.
const RENTAL_EXAMPLE=Object.freeze({
 id:'EX-FB-THANAKHON-001',title:'บ้านเช่า 2 ห้องนอน บ้านท่านคร',type:'บ้าน',mode:'เช่า',district:'เมืองร้อยเอ็ด',
 location:'บ้านท่านคร ต.ในเมือง อ.เมืองร้อยเอ็ด',price:4000,beds:2,baths:2,area:'',photo:null,cover:'',
 deposit:4000,moveIn:8000,nearby:['กองพันทหารราบที่ 1 ประมาณ 800 เมตร','โลตัส ประมาณ 1.6 กม.','บขส. ร้อยเอ็ด ประมาณ 1.9 กม.'],
 desc:'บ้านเช่า 2 ห้องนอน 2 ห้องน้ำ ที่บ้านท่านคร ตำบลในเมือง ค่าเช่าเดือนละ 4,000 บาท มัดจำ 4,000 บาท ค่าใช้จ่ายวันเข้าอยู่รวม 8,000 บาท ตามข้อมูลในประกาศต้นฉบับ',
 source:'https://www.facebook.com/share/p/1diJepE72u/',map:'https://maps.app.goo.gl/MYt9w6Jo5Jhjsa3X8?g_st=il',
 sourceDate:'10 ธ.ค. 2569',statusDate:'19 ธ.ค. 2569',sample:true,reserved:true,
 statusLabel:'ติดจองตามโพสต์ต้นฉบับ',createdAt:Date.parse('2026-12-10T17:10:00+07:00')
});
function rentalExampleDraft(){
 return {title:RENTAL_EXAMPLE.title,type:'บ้าน',mode:'เช่า',district:RENTAL_EXAMPLE.district,price:4000,beds:2,baths:2,area:'',status:'draft',commission:0,
 description:RENTAL_EXAMPLE.desc+'\nสถานที่ใกล้เคียง (ตามโพสต์): '+RENTAL_EXAMPLE.nearby.join(' / ')+'\nสถานะ: '+RENTAL_EXAMPLE.statusLabel+' เมื่อ '+RENTAL_EXAMPLE.statusDate+'\nฉบับร่างจากข้อมูลสาธารณะ โปรดยืนยันสิทธิ์ฝากประกาศและสถานะล่าสุดกับเจ้าของก่อนเผยแพร่\nโพสต์ต้นทาง: '+RENTAL_EXAMPLE.source+'\nพิกัดจากโพสต์: '+RENTAL_EXAMPLE.map}
}
