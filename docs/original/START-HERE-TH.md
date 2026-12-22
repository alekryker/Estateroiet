# ESTATEROIET – คู่มือส่งต่อโปรเจกต์

ซอร์สโค้ดเวอร์ชันที่เผยแพร่ล่าสุด ณ 22 ธันวาคม 2569
Source commit: f9bce99fb9ba1673d444befa59134ca5a8c59d0a

## วิธีใช้กับ Claude Code บน Mac

1. แตก ZIP และเปิดโฟลเดอร์ ESTATEROIET ใน Terminal
2. เปิด Claude Code ในโฟลเดอร์นั้น (คำสั่ง `claude` เมื่อได้ติดตั้ง Claude Code แล้ว)
3. คัดลอกเนื้อหาใน CLAUDE-PROMPT.txt ส่งให้ Claude
4. ให้ Claude ตรวจและรันโปรเจกต์เดิมก่อนแก้ไข

โปรเจกต์นี้เป็น full-stack: Vinext/Next-compatible, TypeScript, HTML/CSS/JS, Cloudflare Workers + D1 + R2, Drizzle, pdf-lib/fontkit

## รันในเครื่อง (เริ่มจาก Node.js >=22.13)

```sh
npm run install:ci
npm run build
```

สำหรับฐานข้อมูลทดสอบใหม่เท่านั้น ให้รัน SQL migrations ตามลำดับหลัง build:

```sh
for f in drizzle/[0-9][0-9][0-9][0-9]_*.sql; do
  node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file "$f" || break
done
```

จากนั้นรัน `npm run dev` แล้วเปิด URL ที่ Terminal แจ้ง (ปกติ port 5173)
สำหรับทดสอบหลังบ้านเฉพาะในเครื่อง ให้ใช้ local mock sign-in ที่มีอยู่ใน portable development mode:
- สร้างไฟล์ .dev.vars ในเครื่อง (ห้าม commit) ตั้ง ESTATE_ADMIN_EMAIL=seedy@sites.test
- เปิด /signin-with-chatgpt?return_to=/admin ผ่าน localhost
- หากค่า env ไม่ถูกส่งเข้า local Worker ให้ตรวจ configuration และปรับเฉพาะ local dev ตามหลักความปลอดภัย
- ห้ามใช้ mock auth, email ทดสอบ หรือรับ header ยืนยันตัวตนที่ผู้ใช้ปลอมได้ใน production

## โครงสร้างไฟล์สำคัญ

- public/index.html, app.js, style.css — หน้าหลัก / ค้นหาทรัพย์ (เน้นเช่า)
- public/rental-example.js — ตัวอย่างบ้านท่านคร 4,000 บาท/เดือน ระบุสถานะติดจอง; ไม่มีการคัดลอกภาพจากโพสต์
- public/admin.html, admin.js, admin.css — หลังบ้านและจำลองรายได้แยกเช่า/ขาย
- app/api/estate/route.ts — API ประกาศ ผู้สนใจ รูป และการตั้งค่า
- app/api/documents/route.ts — API เอกสารและการลงนาม
- public/sign.html, sign.js — หน้าลงนาม
- public/estate-documents.js, lib/estate/pdf.ts, lib/estate/angsana-font.ts — สร้างเอกสารและฟอนต์เอกสาร
- public/examples/ — ตัวอย่าง PDF 3 ฉบับ (สัญญาแต่งตั้งนายหน้าฝากเช่า, สัญญาเช่าบ้าน, ใบรับเงินค่านายหน้า)
- app/browse/, app/guide/, app/property/, app/sitemap.xml/, lib/estate/seo.ts — SEO/AEO และหน้ารายละเอียด
- db/schema.ts, drizzle/ — โครงสร้าง D1 และ migrations
- worker/index.ts, vite.config.ts, .openai/hosting.json — Worker และ hosting config ต้นฉบับ
- README.md — คู่มือเทคนิคจากโปรเจกต์เดิม

## ข้อจำกัด / การนำไปขึ้นระบบใหม่

- ZIP นี้เป็นซอร์สโค้ดพร้อม dependencies manifest/lockfile ไม่รวม node_modules, .git, credential/token, .env, production database, รายการลูกค้า, สัญญาที่ลงนามจริง หรือรูปที่ผู้ใช้อัปโหลดใน R2
- โปรเจกต์เดิมรันใน ChatGPT Sites ซึ่งให้ DB (D1), BUCKET (R2) และ headers จากระบบยืนยันตัวตนของแพลตฟอร์ม ต้องสร้าง bindings ใหม่และระบบ auth ฝั่ง server ที่เชื่อถือได้หากย้าย hosting
- ไฟล์ .openai/hosting.json เป็น config ของโปรเจกต์ต้นฉบับ ไม่ใช่ credential และไม่ควรใช้ชี้ไปยัง Site เดิมโดยไม่ได้ตั้งใจ; ให้ปรับ config สำหรับระบบปลายทาง
- GitHub Pages รองรับ static frontend เท่านั้น ไม่รัน /api, D1, R2, e-sign หรือ admin auth ให้โดยตรง หากใช้ GitHub Pages ให้แยก backend ไปบริการที่รัน Worker/API ได้ และปรับ frontend/API/SEO ให้ตรงกัน
- ฟอนต์ในเอกสารเดิมมาจากทรัพยากรที่ผู้ใช้ให้ไว้ ตรวจสอบสิทธิ์การฝัง/แจกจ่ายฟอนต์ก่อนเปิดสาธารณะ
- เอกสาร PDF เป็นตัวอย่าง ไม่ใช่คำรับรองความถูกต้องทางกฎหมาย ควรให้ผู้เชี่ยวชาญตรวจเงื่อนไขก่อนนำไปใช้จริง
- เว็บไซต์ปัจจุบันเผยแพร่แบบส่วนตัว ไม่ได้เปลี่ยนสิทธิ์เข้าถึง
