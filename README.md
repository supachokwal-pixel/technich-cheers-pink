# Card Stunt Studio

เครื่องมือ pre-production สำหรับทีมเทคนิคแปรอักษรสนามกีฬา ออกแบบผังที่นั่งและลำดับสี ซิงก์คิวเพลง ตรวจความเป็นไปได้ของการเปิดแผ่น และสร้างเอกสาร PDF สำหรับวันปฏิบัติงาน

**Live app:** https://card-stunt-studio.vercel.app

## ความสามารถหลัก

- Grid Editor ปรับ Rows × Columns, วาดแบบ Pencil/Bucket/Eraser, ปิดที่นั่งเป็น Void, zoom และใช้คีย์บอร์ดเลือกช่อง
- พาเลตสีแบบล็อก พร้อมหมายเลขหน้าแผ่นจริง และตัวแปลงรูปภาพเป็นพิกเซลตามพาเลตที่กำหนด
- Timeline เพิ่ม/ทำซ้ำ/ลบ/ลากเรียงเฟรม ใส่ cue, timecode, beat duration และ preview ตาม BPM
- Feasibility alert เตือนเมื่อระยะกระโดดหมายเลขหน้าระหว่างสองเฟรมเกินค่าที่ทีมกำหนด
- PDF ใบประจำที่นั่ง A5/A6 หนึ่งหน้าต่อคน พร้อม Zone / Row / Seat และสีทุก Code
- Master Playbook A4 พร้อม timeline, cues, warnings และภาพกริด; เมื่อเปิด Blind Mode จะไม่ใส่ภาพกริด
- Supabase Auth, Row Level Security และสิทธิ์ `owner`, `designer`, `staff` (`staff` ถูกบังคับใช้ Blind Mode)
- Dark mode, responsive layout, local draft fallback และ JSON archive

## เริ่มต้นในเครื่อง

ต้องใช้ Node.js 24

```bash
npm install
cp .env.example .env.local
npm run dev
```

ตั้งค่า `.env.local`:

```dotenv
VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
VITE_ENABLE_SIGNUP=false
```

ใช้เฉพาะ publishable key ในเว็บ ห้ามนำ `service_role` key มาใส่ใน Vite environment

## ฐานข้อมูล Supabase

Migration อยู่ใน `supabase/migrations/` และสร้าง:

- `projects` — ข้อมูลโปรเจกต์ พาเลต การตั้งค่า และขนาดสนามแบบ JSONB
- `stunt_frames` — กริดแต่ละเฟรม คิว และลำดับแบบ JSONB
- `project_access` — สิทธิ์ผู้ใช้ต่อโปรเจกต์
- `save_project_state(...)` — RPC บันทึก project + frames แบบ transaction เดียว

โปรเจกต์ Supabase ที่เชื่อมต่ออยู่ได้รับ migration ทั้งสองไฟล์แล้ว สำหรับโปรเจกต์ใหม่ให้รัน Supabase CLI ตาม workflow ของทีม เช่น `supabase db push` หลัง link project ที่ถูกต้อง

### ตั้งค่า Auth ก่อนใช้งานจริง

1. ที่ Supabase Dashboard ไปที่ Auth → Users → Add user แล้วสร้าง/ยืนยันบัญชี owner คนแรกจากหน้าแอดมิน
2. คง `VITE_ENABLE_SIGNUP=false` และปิด public sign-up ใน Supabase Auth เพื่อไม่ให้บุคคลทั่วไปสร้างบัญชี
3. หากทีมใช้ลิงก์ยืนยันอีเมลหรือกู้รหัสผ่าน ให้เพิ่ม `http://localhost:5173` และ `https://card-stunt-studio.vercel.app` ใน Auth → URL Configuration → Redirect URLs
4. เข้าสู่ระบบด้วยบัญชีข้อ 1 แล้วสร้างโปรเจกต์แรก ระบบจะกำหนด role `owner` ให้อัตโนมัติ
5. Owner เพิ่มสมาชิกด้วย User UUID ใน Project Settings และเลือก role ที่จำเป็นเท่านั้น

## คำสั่งตรวจสอบ

```bash
npm run lint
npm test
npm run build
```

## Deploy บน Vercel

ตั้ง environment variables ทั้งสามตัวใน Vercel Project Settings แล้ว deploy ด้วย Vite preset (`npm run build`, output `dist`). `vercel.json` มี SPA rewrite และ security headers ที่จำเป็นแล้ว

## โครงสร้างสำคัญ

```text
src/
  components/
    Navbar.jsx
    GridEditor.jsx
    Timeline.jsx
    BlindModeToggle.jsx
  context/ProjectContext.jsx
  lib/ExportPDF.js
  lib/gridUtils.js
  lib/projectService.js
  supabaseClient.js
supabase/migrations/
```

## หมายเหตุความปลอดภัย

Blind Mode ลดการเปิดเผยภาพเต็มใน UI และเอกสาร staff แต่ไม่ใช่ DRM ผู้ใช้ที่ได้รับข้อมูลรหัสสีรายที่นั่งยังสามารถอนุมานบางส่วนของแบบได้ จึงควรจำกัดสมาชิกโปรเจกต์ ใช้ role ต่ำสุดที่เพียงพอ และแจกเอกสารใกล้เวลาปฏิบัติงาน
