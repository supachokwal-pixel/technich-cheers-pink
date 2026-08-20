# Security model

## Access controls

- Supabase Row Level Security เปิดบน `projects`, `stunt_frames` และ `project_access`
- `owner` จัดการโปรเจกต์ ข้อมูล และสมาชิก
- `designer` แก้ไข project/frame ได้ แต่จัดการสมาชิกไม่ได้
- `staff` อ่านข้อมูลที่ได้รับสิทธิ์ และ UI บังคับ Blind Mode
- การบันทึกใช้ security-invoker RPC และตรวจ role ภายใต้ RLS

## Client secrets

Frontend ใช้ได้เฉพาะ Supabase publishable key ซึ่งถูกออกแบบมาให้ทำงานร่วมกับ RLS ห้าม commit `.env.local`, service-role key, database password หรือ access token

## Operational checklist

- ปิด public sign-up หลัง onboarding บัญชีที่อนุมัติ
- เปิด MFA ให้บัญชีทีมที่ Supabase Auth รองรับ
- ตรวจสมาชิกก่อนพิมพ์หรือเริ่มงานแต่ละครั้ง
- ใช้ Blind Mode สำหรับ staff/print และจำกัดการแจก Master Playbook ฉบับเต็ม
- ลบบัญชีหรือ project access ทันทีเมื่อสมาชิกออกจากทีม
- ตรวจ Supabase Security Advisor หลังแก้ schema ทุกครั้ง

## Reporting

หากพบช่องโหว่ ให้หยุดแชร์ข้อมูลที่เกี่ยวข้อง เก็บรายละเอียดที่จำเป็นโดยไม่ใส่ secret และแจ้ง owner ของ deployment ผ่านช่องทางภายในทีม
