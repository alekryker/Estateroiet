# ESTATEROIET

เว็บไซต์อสังหาริมทรัพย์จังหวัดร้อยเอ็ด เน้นบ้านและทรัพย์ให้เช่า

| ส่วน | รันที่ | มีอะไร |
|---|---|---|
| หน้าเว็บสาธารณะ | GitHub Pages | หน้าแรก ค้นหา `/browse/*` `/property/*` `/guide` sitemap และ structured data |
| Backend | Netlify Functions + Postgres | API, หลังบ้าน `/admin`, ลงนามเอกสาร `/sign`, ฐานข้อมูล, รูปและ PDF |

ทุกครั้งที่ push ขึ้น `main` หน้าเว็บจะ build, ตรวจ และ deploy อัตโนมัติผ่าน `.github/workflows/pages.yml`

## เปิดใช้ครั้งแรก

**Settings → Pages → Source → GitHub Actions** จากนั้นไปที่ **Actions → Deploy website to GitHub Pages → Run workflow**

## เปิดใช้หลังบ้านจริง

ก่อนเชื่อมต่อ เว็บจะแสดงเฉพาะประกาศตัวอย่าง และแบบฟอร์มจะแจ้งว่ายังส่งข้อมูลไม่ได้

1. เข้า Netlify ด้วยบัญชี GitHub แล้ว **Add new project → Import an existing project → GitHub** เลือก repository นี้
2. เพิ่ม Environment variable `ADMIN_PASSWORD` อย่างน้อย 16 ตัวอักษร แล้วกด Deploy ค่าอื่นอยู่ใน `netlify.toml` แล้ว
3. ใส่ที่อยู่ที่ได้ เช่น `https://ชื่อ.netlify.app` ใน `netlify/site.json` แล้ว push

Netlify สร้างฐานข้อมูลและตารางให้เอง เข้าหลังบ้านที่ `/admin` ถ้าเปลี่ยนรหัสผ่าน ต้อง deploy Netlify ใหม่หนึ่งครั้ง
หน้าเว็บจะ build ใหม่ทุก 6 ชั่วโมงเพื่ออัปเดตหน้าประกาศและ sitemap ส่วนประกาศใหม่ขึ้นหน้าแรกทันที
แก้โครงสร้างตารางต้องเพิ่มไฟล์ใหม่ใน `netlify/database/migrations/` และ `drizzle/`

## ช่องทางติดต่อบนเว็บ

แก้ลิงก์ LINE เบอร์โทร และเวลาติดต่อที่ `public/contact.js` ปุ่มจะแสดงเมื่อมีข้อมูล ลิงก์ LINE ที่ตั้งในหลังบ้านมีผลเฉพาะหน้าต่างฝากประกาศ

### ฟอนต์ Angsana New

ฟอนต์มีลิขสิทธิ์จึงไม่อยู่ใน repository นี้ PDF ที่สร้างใหม่ใช้ Noto Sans Thai จนกว่าจะเพิ่มไฟล์ที่มีสิทธิ์ใช้ชื่อ `fonts/angsana-regular.ttf` และ `fonts/angsana-bold.ttf` ในตาราง `estate_files`

## หลังบ้านโหมดทดลอง

`/demo/` ใช้หน้าจอหลังบ้านจริงกับข้อมูลสมมติในเบราว์เซอร์ ไม่ต้องล็อกอินและไม่เชื่อมกับข้อมูลจริง

## พัฒนาในเครื่อง

ต้องใช้ Node.js 22.13 ขึ้นไป

```sh
npm ci
npm run dev                                  # หน้าเว็บพร้อม API จำลองในเครื่อง
npm run build:pages && npm run check:pages   # หน้าเว็บสำหรับ GitHub Pages ใน dist-pages/
npm run build:netlify                        # Backend ใน dist-netlify/
npm run typecheck
```

หลังบ้านในเครื่องใช้ `.dev.vars` (ห้าม commit) กำหนด `ADMIN_PASSWORD` และ `SESSION_SECRET` ส่วนขั้นตอนฐานข้อมูลในเครื่องอยู่ใน `docs/original/STARTER-README.md`

## ห้าม commit

API key, secret, `.env`, `.dev.vars`, ข้อมูลลูกค้า, เอกสารสัญญาจริง และไฟล์ฟอนต์ที่มีลิขสิทธิ์
เอกสารใน `public/examples/` เป็นข้อมูลสมมติ

`docs/original/` คือคู่มือจากโปรเจกต์ต้นฉบับ เก็บไว้อ้างอิง ส่วนที่พูดถึงการล็อกอินด้วย ChatGPT ใช้ไม่ได้แล้ว
