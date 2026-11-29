import { test } from "node:test"
import assert from "node:assert/strict"
import { vat, withholding, monthlyDue, yearlyDue, lateFiling, MONTHLY_FORMS, addMonths } from "./thai-tax.mjs"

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
