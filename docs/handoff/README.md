# ชุดส่งต่องานสำหรับนักพัฒนา · แผนที่งานเจ้าหน้าที่ศิลา

> ฉบับ 1.1 · 2026-12-24 · ไซต์ revision 2.0.3 (ฐาน 2.0.2 commit `74e41ec`) · สร้างจาก `tools/handoff/` ห้ามแก้ไฟล์นี้ด้วยมือ

ชุดนี้ให้นักพัฒนาและ AI coding agent ทำงานต่อบน `montri-th/sila` ได้ทันที เอกสารหลักทุกฉบับมีส่วนที่คนอ่านและ JSON ที่เครื่องอ่าน โดย JSON ที่ฝังใน .md ตรงกับไฟล์ .json คู่กันทุกตัวอักษร

## อ่านอะไรก่อน

| ผู้อ่าน | ลำดับ |
|---|---|
| นักพัฒนา | PRODUCT_BRIEF.md → HANDOFF.md → IMPLEMENTATION_PLAN.md → AGENTS.md |
| AI coding agent | AGENTS.md (โหลดเองจาก CLAUDE.md หรือ AGENTS.md) → implementation-plan.json งานที่ได้รับ → readFirst ของงาน |
| เจ้าของงาน | PRODUCT_BRIEF.md หัวข้อความขัดกับเอกสารต้นทาง → IMPLEMENTATION_PLAN.md ตารางคำตัดสิน |

## ไฟล์

| ไฟล์ | คืออะไร | SHA-256 |
|---|---|---|
| [PRODUCT_BRIEF.md](PRODUCT_BRIEF.md) | brief ระดับไซต์ (ไทย) + JSON | `79a6756c28f6085aa3a779abbd26981fe60b4f70d17d4b6ca473c9292fae0a07` |
| [product-brief.json](product-brief.json) | brief สำหรับเครื่อง | `cd8abf1d6cd5294b7e87ea62546229d9db72c98218cfab239650ecb5252085d4` |
| [HANDOFF.md](HANDOFF.md) | สถานะ สถาปัตยกรรม สัญญาข้อมูล การตรวจ release | `45eca7002204143562f115e7c84271575886d3bdcdec7b0228e6610b0b241f7e` |
| [handoff.json](handoff.json) | handoff สำหรับเครื่อง | `3ae3c485dfd589d05887ec78d42f4fcadd3ed261e7a2b7199d0451d2f176c20b` |
| [IMPLEMENTATION_PLAN.md](IMPLEMENTATION_PLAN.md) | แผนลงมือ งาน เกณฑ์ผ่าน คำตัดสิน พรอมป์ | `1fcb2aeea6cf5eca6911e44948f3c8024685fb21e419b5a9394056a7cd7a4fb6` |
| [implementation-plan.json](implementation-plan.json) | แผนสำหรับเครื่อง | `c1b1c85e26afca6da0a272cfc5818d1af98d5a53253fe7b403851d73c6e8cf7a` |
| [SOURCES.md](SOURCES.md) | ลำดับอำนาจและ SHA-256 ของสัญญา | `5a27353d8fbde7d8e7567b9ab41995fe3d08c59d08dbd771482ab7427cd4e91c` |
| [CHANGELOG.md](CHANGELOG.md) | บันทึกการเปลี่ยนแปลงของชุดนี้ | `bf59f7c38bc2bac4b4ea54001def4a6e1b9576158b1aa9990fa360186e617c11` |

FACTS.md และ facts.json เป็นภาพ ณ เวลาที่ build (ขนาดไฟล์ จำนวนบรรทัด cache key) จึงไม่มี hash ในตารางนี้

## แก้และตรวจ

- แก้เนื้อหาที่ tools/handoff/handoff_data.py, plan_data.py และ brief_data.py แล้วรัน `python3 tools/handoff/build_handoff.py`
- ก่อนเปิด pull request รัน `python3 tools/handoff/build_handoff.py --check` (ล้มเมื่อไฟล์ไม่ตรงกับ builder แผนผิดกติกา path ไม่มีจริง หรือมี trailing space/BOM)
- เอกสารนี้อยู่ใน repository สาธารณะ: ห้ามใส่ข้อมูลส่วนบุคคล ราคา สัญญา pipeline การขาย หรือ credential
