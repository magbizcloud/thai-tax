import { test } from "node:test"
import assert from "node:assert/strict"
import { vat, withholding, monthlyDue, yearlyDue, lateFiling, MONTHLY_FORMS, addMonths, corporateTax, halfYearTax, citIsSme, ssoContribution, ssoRateOn, personalIncomeTax, annualIncomeTax, monthlyPayroll, stampDuty, depreciationAt, depreciationSchedule } from "./thai-tax.mjs"

const form = (code) => MONTHLY_FORMS.find((f) => f.code === code)

test("VAT: บวกและถอด", () => {
  assert.deepEqual(vat(2500), { base: 2500, vat: 175, total: 2675 })
  assert.deepEqual(vat(1070, { included: true }), { base: 1000, vat: 70, total: 1070 })
  assert.deepEqual(vat(5350, { included: true }), { base: 5000, vat: 350, total: 5350 })
  assert.deepEqual(vat(0.1 + 0.2), { base: 0.3, vat: 0.02, total: 0.32 })
})

test("หัก ณ ที่จ่าย: แบบปกติ · ผู้จ่ายออกภาษีให้ · ผู้รับไม่จด VAT", () => {
  assert.deepEqual(withholding(10000, { rate: 3 }), { base: 10000, income: 10000, vat: 700, tax: 300, transfer: 10400, cost: 10700 })
  assert.deepEqual(withholding(10000, { rate: 3, payer: "company" }), { base: 10000, income: 10309.28, vat: 700, tax: 309.28, transfer: 10700, cost: 11009.28 })
  assert.deepEqual(withholding(10000, { rate: 5, vatRate: 0 }), { base: 10000, income: 10000, vat: 0, tax: 500, transfer: 9500, cost: 10000 })
})

test("กำหนดยื่นรายเดือน + ขอบวันขยายออนไลน์ (กระดาษไม่เกิน 31 ม.ค. 2570)", () => {
  assert.deepEqual(monthlyDue(form("PND53"), "2026-11"), { paper: "2026-12-07", online: "2026-12-15" })
  assert.deepEqual(monthlyDue(form("PP30"), "2026-11"), { paper: "2026-12-15", online: "2026-12-23" })
  assert.deepEqual(monthlyDue(form("PND53"), "2026-12"), { paper: "2027-01-07", online: "2027-01-15" })
  assert.deepEqual(monthlyDue(form("PND53"), "2027-01"), { paper: "2027-02-07", online: null })
  assert.deepEqual(monthlyDue(form("SSO"), "2026-11"), { paper: "2026-12-15", online: null })
})

test("แบบรายปีตามรอบบัญชี", () => {
  assert.deepEqual(yearlyDue("2026-12-31").map((r) => [r.code, r.paper]), [["PND51", "2026-08-31"], ["AGM", "2027-04-30"], ["PND50", "2027-05-30"]])
  assert.deepEqual(yearlyDue("2027-03-31").map((r) => [r.code, r.paper]), [["PND51", "2026-11-30"], ["AGM", "2027-07-31"], ["PND50", "2027-08-28"]])
})

test("ยื่นช้า: เงินเพิ่ม (เศษเดือน = เดือน · ไม่เกินภาษี) + ค่าปรับ", () => {
  assert.deepEqual(lateFiling({ tax: 5000, due: "2026-12-15", paid: "2027-02-16", fine: true }), { late: 63, months: 3, surcharge: 225, fine: 200, total: 5425 })
  assert.deepEqual(lateFiling({ tax: 10000, due: "2026-12-15", paid: "2026-12-16", fine: true }), { late: 1, months: 1, surcharge: 150, fine: 100, total: 10250 })
  assert.deepEqual(lateFiling({ tax: 10000, due: "2026-12-15", paid: "2026-12-15", fine: true }), { late: 0, months: 0, surcharge: 0, fine: 0, total: 10000 })
  assert.equal(lateFiling({ tax: 100, due: "2020-01-15", paid: "2026-01-16" }).surcharge, 100)
})

test("บวกเดือนชนสิ้นเดือน", () => {
  assert.equal(addMonths("2027-01-31", 1), "2027-02-28")
  assert.equal(addMonths("2028-01-31", 1), "2028-02-29")
})

test("ภาษีเงินได้นิติบุคคล: SME ตามขั้น · ทั่วไป 20% · ภ.ง.ด.51 ครึ่งหนึ่ง", () => {
  assert.equal(corporateTax(300000, { sme: true }).tax, 0)
  assert.equal(corporateTax(1000000, { sme: true }).tax, 105000)
  assert.equal(corporateTax(5000000, { sme: true }).tax, 805000)
  assert.equal(corporateTax(1000000).tax, 200000)
  assert.equal(corporateTax(-50000, { sme: true }).tax, 0)
  assert.equal(corporateTax(300000.33, { sme: true }).tax, 0.05)
  assert.equal(citIsSme({ capital: 5000000, sales: 30000000 }), true)
  assert.equal(citIsSme({ capital: 5000001, sales: 1 }), false)
  assert.deepEqual(halfYearTax(1000000, { sme: true, withheld: 10000 }), { yearTax: 105000, half: 52500, payable: 42500 })
})

test("ประกันสังคม 5% ขั้นต่ำ/ขั้นสูงตามวันที่มีผล", () => {
  const r = ssoRateOn("2026-10-31")
  assert.deepEqual([0, 1000, 12345, 12350, 17500, 30000].map((w) => ssoContribution(w, r)), [0, 83, 617, 618, 875, 875])
  assert.equal(ssoRateOn("2025-12-31").max, 15000)
  assert.equal(ssoRateOn("2029-01-01").max, 20000)
  assert.equal(ssoRateOn("2032-05-01").max, 23000)
})

test("ภาษีเงินได้บุคคลธรรมดา: อัตราก้าวหน้า · ลดหย่อน · เงินเดือนรายเดือนและโบนัส", () => {
  assert.deepEqual([0, 150000, 300000, 500000, 1000000, 6000000].map(personalIncomeTax), [0, 0, 7500, 27500, 115000, 1615000])
  assert.equal(annualIncomeTax({ income: 360000, sso: 10500 }), 1975)
  assert.equal(annualIncomeTax({ income: 360000, sso: 10500, spouse: 3 }), 0)
  assert.equal(annualIncomeTax({ income: 1200000, sso: 10500, parent: 5, life: 80000, health: 30000 }), personalIncomeTax(1029500 - 120000 - 100000))
  const m = monthlyPayroll({ salary: 30000, bonus: 60000, date: "2026-12-01" })
  assert.deepEqual([m.sso, m.wht, m.net, m.bonusWht], [875, 164.58, 28960.42, 3000])
})

test("อากรแสตมป์: ทุกจำนวนเงินหรือเศษ · เพดานเงินกู้ · คู่ฉบับ", () => {
  assert.deepEqual(stampDuty("loan", 50000, { copies: 1 }).total, 30)
  assert.equal(stampDuty("loan", 50000000).duty, 10000)
  assert.equal(stampDuty("work", 1500).duty, 2)
  assert.equal(stampDuty("lease", 540000).duty, 540)
})

test("ค่าเสื่อมเส้นตรง: คิดตามวันในรอบบัญชี · ปีอธิกสุรทิน · รวมเท่าราคาทุน", () => {
  assert.equal(depreciationAt({ cost: 100000, start: "2026-04-15", months: 60 }, "2026-12-31"), 14301.37)
  assert.equal(depreciationAt({ cost: 100000, start: "2026-04-15", months: 60 }, "2028-12-31"), 54301.37)
  assert.equal(depreciationAt({ cost: 33333.33, salvage: 1, start: "2027-07-01", months: 36 }, "2028-12-31"), 16711.83)
  assert.equal(depreciationAt({ cost: 5000000, start: "2026-10-20", months: 240, fyStart: 4 }, "2027-03-31"), 111643.84)
  const rows = depreciationSchedule({ cost: 100000, start: "2026-04-15", months: 60 })
  assert.equal(rows.length, 6)
  assert.equal(Math.round(rows.reduce((t, r) => t + r.dep, 0) * 100), 10000000)
})
