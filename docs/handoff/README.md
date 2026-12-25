# ชุดส่งต่องานสำหรับนักพัฒนา · แผนที่งานเจ้าหน้าที่ศิลา

> ฉบับ 1.2 · 2026-12-25 · ไซต์ revision 2.0.4 (ฐาน 2.0.3 commit `434b9f5`) · สร้างจาก `tools/handoff/` ห้ามแก้ไฟล์นี้ด้วยมือ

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
| [PRODUCT_BRIEF.md](PRODUCT_BRIEF.md) | brief ระดับไซต์ (ไทย) + JSON | `2086812291054d5cf66748e49b2aab25209b6a1bac10bcdc0099199ba98e97f8` |
| [product-brief.json](product-brief.json) | brief สำหรับเครื่อง | `0d5bc5ac1611a503b06023dc76f122b07388f749bba8f95889d11ca7ebcd0096` |
| [HANDOFF.md](HANDOFF.md) | สถานะ สถาปัตยกรรม สัญญาข้อมูล การตรวจ release | `bad1b35021021913a158a48f0de0e7420e7f8df67663726e6bac523b24fab5c8` |
| [handoff.json](handoff.json) | handoff สำหรับเครื่อง | `5621c45d519fb5f7c4eddd69ff6cf0ef7ce9b735eb1e7fab3c3c6c7472ed5854` |
| [IMPLEMENTATION_PLAN.md](IMPLEMENTATION_PLAN.md) | แผนลงมือ งาน เกณฑ์ผ่าน คำตัดสิน พรอมป์ | `3e6bb807e806edac1687a543c4fd074d085a729ec095122364680c8ab9c960f1` |
| [implementation-plan.json](implementation-plan.json) | แผนสำหรับเครื่อง | `bad557ea32430e61599ce11269669d5c5bff886d78ac8c5f4b681edbc343c2eb` |
| [SOURCES.md](SOURCES.md) | ลำดับอำนาจและ SHA-256 ของสัญญา | `8926893ca9ac9f84d393773e1ea2503f8633f92c8f26c47130d8977265a65d71` |
| [CHANGELOG.md](CHANGELOG.md) | บันทึกการเปลี่ยนแปลงของชุดนี้ | `26ea27f1824a67cacc5ed9bb4e38ca26151d300d45fa410e989adf261a11efc4` |

FACTS.md และ facts.json เป็นภาพ ณ เวลาที่ build (ขนาดไฟล์ จำนวนบรรทัด cache key) จึงไม่มี hash ในตารางนี้

## แก้และตรวจ

- แก้เนื้อหาที่ tools/handoff/handoff_data.py, plan_data.py และ brief_data.py แล้วรัน `python3 tools/handoff/build_handoff.py`
- ก่อนเปิด pull request รัน `python3 tools/handoff/build_handoff.py --check` (ล้มเมื่อไฟล์ไม่ตรงกับ builder แผนผิดกติกา path ไม่มีจริง หรือมี trailing space/BOM)
- เอกสารนี้อยู่ใน repository สาธารณะ: ห้ามใส่ข้อมูลส่วนบุคคล ราคา สัญญา pipeline การขาย หรือ credential
