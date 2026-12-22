# ESTATEROIET

เว็บไซต์อสังหาริมทรัพย์จังหวัดร้อยเอ็ด เน้นบ้านและทรัพย์ให้เช่า

| ส่วน | รันที่ | มีอะไร |
|---|---|---|
| หน้าเว็บสาธารณะ | GitHub Pages | หน้าแรก ค้นหา `/browse/*` `/property/*` `/guide` sitemap และ structured data |
| Backend | Cloudflare Workers + D1 + R2 | API, หลังบ้าน `/admin`, ลงนามเอกสาร `/sign`, ฐานข้อมูล, รูปและ PDF |

ทุกครั้งที่ push ขึ้น `main` หน้าเว็บจะ build, ตรวจ และ deploy อัตโนมัติผ่าน `.github/workflows/pages.yml`

## เปิดใช้ครั้งแรก

**Settings → Pages → Source → GitHub Actions** จากนั้นไปที่ **Actions → Deploy website to GitHub Pages → Run workflow**

## เชื่อมต่อ Backend

ก่อนเชื่อมต่อ เว็บจะแสดงเฉพาะประกาศตัวอย่าง และแบบฟอร์มจะแจ้งว่ายังส่งข้อมูลไม่ได้

1. ใน Cloudflare สร้าง D1 ชื่อ `estateroiet` และ R2 bucket ชื่อ `estateroiet-files` (ห้ามเปิด public access)
2. ใน GitHub **Settings → Secrets and variables → Actions**
   - Secrets: `CLOUDFLARE_API_TOKEN` (สิทธิ์ Workers Scripts, D1 และ R2 แบบ Edit), `CLOUDFLARE_ACCOUNT_ID`
   - Variables: `CLOUDFLARE_D1_DATABASE_ID`
3. รัน workflow **Deploy backend to Cloudflare** จะได้ที่อยู่ Worker เช่น `https://estateroiet-api.<ชื่อ>.workers.dev`
4. ใน Cloudflare **Workers → estateroiet-api → Settings → Variables and Secrets** เพิ่มแบบ Secret
   - `ADMIN_PASSWORD` อย่างน้อย 16 ตัวอักษร ใช้เข้าหลังบ้าน
   - `SESSION_SECRET` ข้อความสุ่มอย่างน้อย 32 ตัวอักษร
5. เพิ่ม Variable `ESTATE_API_BASE` ใน GitHub เป็นที่อยู่ Worker แล้วรันทั้งสอง workflow อีกครั้ง

เมื่อเชื่อมต่อแล้ว หน้าเว็บจะ build ใหม่ทุก 6 ชั่วโมงเพื่ออัปเดตหน้าประกาศและ sitemap ส่วนประกาศใหม่จะขึ้นในหน้าแรกทันที

## ช่องทางติดต่อบนเว็บ

แก้ลิงก์ LINE เบอร์โทร และเวลาติดต่อที่ `public/contact.js` ปุ่มจะแสดงเมื่อมีข้อมูล ลิงก์ LINE ที่ตั้งในหลังบ้านมีผลเฉพาะหน้าต่างฝากประกาศ

### ฟอนต์ Angsana New

ฟอนต์มีลิขสิทธิ์จึงไม่อยู่ใน repository นี้ PDF ที่สร้างใหม่ใช้ Noto Sans Thai จนกว่าจะอัปโหลดไฟล์ที่มีสิทธิ์ใช้ไปยัง R2 ที่ `fonts/angsana-regular.ttf` และ `fonts/angsana-bold.ttf`

## หลังบ้านโหมดทดลอง

`/demo/` ใช้หน้าจอหลังบ้านจริงกับข้อมูลสมมติในเบราว์เซอร์ ไม่ต้องล็อกอินและไม่เชื่อมกับข้อมูลจริง

## พัฒนาในเครื่อง

ต้องใช้ Node.js 22.13 ขึ้นไป

```sh
npm ci
npm run dev                                  # Worker พร้อม API
npm run build:pages && npm run check:pages   # หน้าเว็บสำหรับ GitHub Pages ใน dist-pages/
npm run typecheck
```

หลังบ้านในเครื่องใช้ `.dev.vars` (ห้าม commit) กำหนด `ADMIN_PASSWORD` และ `SESSION_SECRET` ส่วนขั้นตอนฐานข้อมูลในเครื่องอยู่ใน `docs/original/STARTER-README.md`

## ห้าม commit

API key, secret, `.env`, `.dev.vars`, ข้อมูลลูกค้า, เอกสารสัญญาจริง และไฟล์ฟอนต์ที่มีลิขสิทธิ์
เอกสารใน `public/examples/` เป็นข้อมูลสมมติ

`docs/original/` คือคู่มือจากโปรเจกต์ต้นฉบับ เก็บไว้อ้างอิง ส่วนที่พูดถึงการล็อกอินด้วย ChatGPT ใช้ไม่ได้แล้ว
