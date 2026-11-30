# thai-tax

สูตรภาษีไทยที่ใช้บ่อยในงานเอกสารธุรกิจ เขียนเป็น JavaScript ไฟล์เดียว ไม่มี dependency ใช้ได้ทั้งในเบราว์เซอร์และ Node.js

ชุดสูตรเดียวกับเครื่องมือฟรีบนเว็บ [magbizcloud.com/tools](https://magbizcloud.com/tools) และระบบ ERP [Magbiz](https://magbizcloud.com)

- **VAT** บวก VAT หรือถอด VAT ออกจากราคารวม
- **ภาษีหัก ณ ที่จ่าย** อัตราตามประเภทเงินได้ ยอดที่ต้องโอน แบบที่ต้องยื่น (ภ.ง.ด.3 / ภ.ง.ด.53) และกรณีผู้จ่ายออกภาษีให้
- **กำหนดยื่นแบบ** รายเดือน (ภ.ง.ด.1 3 53, ภ.พ.30, ภ.พ.36, ภ.ธ.40, ประกันสังคม) และรายปีตามรอบบัญชี (ภ.ง.ด.51, ภ.ง.ด.50) พร้อมวันขยายยื่นทางอินเทอร์เน็ต
- **ยื่นช้า** เงินเพิ่ม 1.5% ต่อเดือน (เศษของเดือนนับเป็นเดือน ไม่เกินจำนวนภาษี) และค่าปรับยื่นแบบหัก ณ ที่จ่ายช้า
- **ภาษีเงินได้นิติบุคคล** อัตรา SME ตามขั้น (ยกเว้น 300,000 แรก, 15%, 20%) และอัตราทั่วไป 20%, ภาษีครึ่งปี ภ.ง.ด.51
- **เงินเดือน** ประกันสังคม 5% ตามขั้นสูงที่มีผลตามวันที่, ภาษีเงินได้บุคคลธรรมดาอัตราก้าวหน้า ค่าลดหย่อนที่ใช้บ่อย และภาษีหักรายเดือน/โบนัสตามคำสั่ง ป.96/2543
- **อากรแสตมป์** สัญญาเช่า จ้างทำของ กู้ยืมเงิน (เพดาน 10,000) เช่าซื้อ โอนหุ้น จำนำ และคู่ฉบับ
- **ค่าเสื่อมราคาเส้นตรง** คิดตามจำนวนวันในแต่ละรอบบัญชี (พ.ร.ฎ. ฉบับที่ 145) ได้ตารางรายปี

เงินคิดเป็นสตางค์ (จำนวนเต็ม) ตลอดทาง จึงไม่มีเศษทศนิยมเพี้ยนแบบ `0.1 + 0.2`

## ใช้

```js
import { vat, withholding, monthlyDue, MONTHLY_FORMS, lateFiling, corporateTax, monthlyPayroll, stampDuty, depreciationAt } from "./thai-tax.mjs"

vat(1070, { included: true })
// { base: 1000, vat: 70, total: 1070 }

withholding(10000, { rate: 3 })
// { base: 10000, income: 10000, vat: 700, tax: 300, transfer: 10400, cost: 10700 }

withholding(10000, { rate: 3, payer: "company" })   // ผู้จ่ายออกภาษีให้ ผู้รับได้เต็ม
// { base: 10000, income: 10309.28, vat: 700, tax: 309.28, transfer: 10700, cost: 11009.28 }

monthlyDue(MONTHLY_FORMS.find((f) => f.code === "PND53"), "2026-11")
// { paper: "2026-12-07", online: "2026-12-15" }

lateFiling({ tax: 5000, due: "2026-12-15", paid: "2027-02-16", fine: true })
// { late: 63, months: 3, surcharge: 225, fine: 200, total: 5425 }

corporateTax(1000000, { sme: true }).tax   // กำไรสุทธิ 1 ล้านบาท บริษัท SME
// 105000

monthlyPayroll({ salary: 30000, bonus: 60000, date: "2026-12-01" })
// { sso: 875, ssoMax: 17500, pf: 0, wht: 164.58, net: 28960.42, yearTax: 1975, bonusWht: 3000, bonusNet: 57000 }

stampDuty("loan", 50000, { copies: 1 })   // สัญญากู้ยืมเงิน 50,000 บาท + คู่ฉบับ 1 ฉบับ
// { duty: 25, copyDuty: 5, copies: 1, total: 30, payer: "ผู้ให้กู้" }

depreciationAt({ cost: 100000, start: "2026-04-15", months: 60 }, "2026-12-31")
// 14301.37
```

วันที่ใช้รูปแบบ `YYYY-MM-DD`, เดือนภาษีใช้ `YYYY-MM`, ตัวเลขคืนเป็นบาท

## ทดสอบ

```bash
node --test
```

## ข้อควรรู้

- **อัตราและกำหนดยื่นเปลี่ยนตามประกาศของรัฐ** เช่น วันขยายยื่นทางอินเทอร์เน็ต 8 วัน ใช้กับแบบที่กำหนดยื่นกระดาษไม่เกิน 31 ม.ค. 2570 ตามประกาศกระทรวงการคลัง หลังจากนั้นฟังก์ชันจะคืนเฉพาะวันยื่นกระดาษจนกว่าจะเพิ่มประกาศใหม่ในตาราง `EFILE_EXTENSIONS`
- กำหนดยื่นเป็นวันตามปฏิทิน ไม่เลื่อนหนีวันหยุด
- ยังไม่คิดเบี้ยปรับของ ภ.พ.30 (ลดตามระเบียบกรมสรรพากรเป็นขั้น)
- ผลคำนวณเป็นข้อมูลทั่วไปตามกฎหมาย ไม่ใช่คำปรึกษาด้านภาษี

แหล่งอ้างอิงของแต่ละอัตราเขียนไว้ในคอมเมนต์ของโค้ด พบตัวเลขไม่ตรงกับประกาศล่าสุด เปิด issue ได้เลย

---

## English

Common Thai business tax formulas in one dependency-free JavaScript module (browser and Node.js): VAT (add / extract 7%), withholding tax by income type with the PND 3 / PND 53 form and gross-up, monthly and yearly filing due dates including the 8-day e-filing extension, late-filing surcharge (1.5% per month, capped at the tax) plus the withholding late-filing fine, corporate income tax (SME brackets and the 20% standard rate, half-year PND 51), payroll (5% social security with the dated wage ceiling, progressive personal income tax with common allowances, monthly and bonus withholding), stamp duty for common contracts, and straight-line depreciation by days in each accounting period. Money is computed in satang integers. Due dates follow the calendar (no holiday shift). Figures are general information, not tax advice. Same formulas as the free tools at [magbizcloud.com/tools](https://magbizcloud.com/tools).

## License

MIT License, Copyright (c) 2026 Mangly Co., Ltd. ([Magbiz](https://magbizcloud.com))
