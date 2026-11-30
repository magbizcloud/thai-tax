/**
 * thai-tax: สูตรภาษีไทยที่ใช้บ่อยในงานเอกสารธุรกิจ
 * https://github.com/magbizcloud/thai-tax
 *
 * Copyright (c) 2026 Mangly Co., Ltd. (Magbiz). MIT License.
 *
 * เงินคิดเป็นสตางค์ (จำนวนเต็ม) แล้วคืนค่าเป็นบาท วันที่ใช้รูปแบบ "YYYY-MM-DD" เดือนภาษีใช้ "YYYY-MM"
 * ผลคำนวณเป็นข้อมูลทั่วไปตามกฎหมาย ไม่ใช่คำปรึกษาด้านภาษี อัตราและกำหนดยื่นเปลี่ยนตามประกาศของรัฐ
 */

// อัตราที่ลดตามพระราชกฤษฎีกา (ประมวลรัษฎากร มาตรา 80 อัตราเต็ม 10%) รวมภาษีท้องถิ่นแล้ว
export const VAT_RATE = 7

const satang = (baht) => Math.round(Number(baht) * 100)
const baht = (s) => s / 100

// VAT

// included: true = ราคารวม VAT แล้ว ให้ถอด VAT ออก
export function vat(amount, { rate = VAT_RATE, included = false } = {}) {
  const a = satang(amount)
  if (included) {
    const base = Math.round((a * 100) / (100 + rate))
    return { base: baht(base), vat: baht(a - base), total: baht(a) }
  }
  const v = Math.round((a * rate) / 100)
  return { base: baht(a), vat: baht(v), total: baht(a + v) }
}

// ภาษีหัก ณ ที่จ่าย

// อัตราตามคำสั่งกรมสรรพากร ท.ป.4/2528 https://www.rd.go.th/3479.html
// ค่านายหน้าที่จ่ายให้บุคคลธรรมดาเสียภาษีอัตราก้าวหน้า จึงไม่อยู่ในตารางนี้
export const WHT_TYPES = [
  { code: "service", name: "ค่าบริการ / ค่าจ้างทำของ", rate: 3, to: ["company", "person"] },
  { code: "professional", name: "ค่าวิชาชีพอิสระ (บัญชี กฎหมาย วิศวกร สถาปนิก ฯลฯ)", rate: 3, to: ["company", "person"] },
  { code: "rent", name: "ค่าเช่า (อาคาร ที่ดิน รถ เครื่องจักร)", rate: 5, to: ["company", "person"] },
  { code: "advertising", name: "ค่าโฆษณา", rate: 2, to: ["company", "person"] },
  { code: "transport", name: "ค่าขนส่ง (ไม่รวมค่าโดยสารสาธารณะ)", rate: 1, to: ["company", "person"] },
  { code: "commission", name: "ค่านายหน้า / ค่าแนะนำ", rate: 3, to: ["company"] },
]
export const WHT_FORM = { company: "ภ.ง.ด.53", person: "ภ.ง.ด.3" }

// นับยอดตามสัญญา (ก่อน VAT) แม้แบ่งจ่ายงวดละไม่ถึง (ท.ป.4/2528 ข้อ 12/7)
export const WHT_MIN = 1000

// amount = ยอดก่อน VAT, vatRate = 0 เมื่อผู้รับไม่ได้จด VAT
// payer: "payee" หักจากยอดที่โอน, "company" ผู้จ่ายออกภาษีให้ ผู้รับได้เต็ม (ภาษี = ฐาน * อัตรา / (100 - อัตรา))
export function withholding(amount, { rate, vatRate = VAT_RATE, payer = "payee" } = {}) {
  const base = satang(amount)
  const v = Math.round((base * vatRate) / 100)
  if (payer === "company") {
    const tax = Math.round((base * rate) / (100 - rate))
    return { base: baht(base), income: baht(base + tax), vat: baht(v), tax: baht(tax), transfer: baht(base + v), cost: baht(base + v + tax) }
  }
  const tax = Math.round((base * rate) / 100)
  return { base: baht(base), income: baht(base), vat: baht(v), tax: baht(tax), transfer: baht(base + v - tax), cost: baht(base + v) }
}

// กำหนดยื่นแบบรายเดือน

// day = วันที่ของเดือนถัดไปที่ต้องยื่นแบบกระดาษ, efile = ยื่นทางอินเทอร์เน็ตได้วันขยาย, fine = มีค่าปรับยื่นช้า
// ประกันสังคมยื่นภายในวันที่ 15 ตาม พ.ร.บ.ประกันสังคม มาตรา 47
export const MONTHLY_FORMS = [
  { code: "PND1", name: "ภ.ง.ด.1", what: "ภาษีหัก ณ ที่จ่ายจากเงินเดือนพนักงาน", day: 7, efile: true, fine: true },
  { code: "PND3", name: "ภ.ง.ด.3", what: "ภาษีหัก ณ ที่จ่าย เมื่อจ่ายให้บุคคลธรรมดา", day: 7, efile: true, fine: true },
  { code: "PND53", name: "ภ.ง.ด.53", what: "ภาษีหัก ณ ที่จ่าย เมื่อจ่ายให้นิติบุคคล", day: 7, efile: true, fine: true },
  { code: "PP36", name: "ภ.พ.36", what: "VAT ที่ต้องนำส่งแทนผู้ให้บริการต่างประเทศ", day: 7, efile: true },
  { code: "PP30", name: "ภ.พ.30", what: "ภาษีมูลค่าเพิ่ม (เฉพาะบริษัทที่จด VAT)", day: 15, efile: true },
  { code: "SBT40", name: "ภ.ธ.40", what: "ภาษีธุรกิจเฉพาะ เช่น ดอกเบี้ยเงินให้กู้ยืม", day: 15, efile: true },
  { code: "SSO", name: "ประกันสังคม (สปส.1-10)", what: "เงินสมทบประกันสังคมของพนักงาน", day: 15, efile: false },
]

// วันขยายยื่นทางอินเทอร์เน็ต ใช้กับแบบที่กำหนดยื่นกระดาษอยู่ในช่วง from ถึง to
// ตามประกาศกระทรวงการคลัง (ฉบับที่ 7) แก้ไขโดย (ฉบับที่ 8) ปี 2567 เมื่อมีประกาศต่ออายุให้เพิ่มแถวใหม่
export const EFILE_EXTENSIONS = [{ days: 8, from: "2024-02-01", to: "2027-01-31" }]

const pad = (n) => String(n).padStart(2, "0")
const iso = (d) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`
const parse = (s) => {
  const [y, m, d] = s.split("-").map(Number)
  return new Date(Date.UTC(y, m - 1, d))
}

export const addDays = (s, n) => {
  const d = parse(s)
  d.setUTCDate(d.getUTCDate() + n)
  return iso(d)
}

// วันที่ไม่มีในเดือนปลายทางจะได้วันสุดท้ายของเดือน เช่น 31 ม.ค. + 1 เดือน = 28 หรือ 29 ก.พ.
export const addMonths = (s, n) => {
  const d = parse(s)
  const first = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + n, 1))
  const last = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate()
  return iso(new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth(), Math.min(d.getUTCDate(), last))))
}

export const daysBetween = (from, to) => Math.round((parse(to) - parse(from)) / 86400000)

export function efileDays(paperDue) {
  const rule = EFILE_EXTENSIONS.find((r) => (!r.from || paperDue >= r.from) && (!r.to || paperDue <= r.to))
  return rule ? rule.days : 0
}

// คืน { paper, online } ของเดือนภาษี period (online = null ถ้าแบบนั้นไม่มีวันขยาย)
// เป็นวันตามปฏิทิน ไม่เลื่อนหนีวันหยุด
export function monthlyDue(form, period) {
  const paper = `${addMonths(period + "-01", 1).slice(0, 8)}${pad(form.day)}`
  const ext = form.efile ? efileDays(paper) : 0
  return { paper, online: ext ? addDays(paper, ext) : null }
}

// กำหนดยื่นแบบรายปี

const monthEnd = (s) => iso(new Date(Date.UTC(+s.slice(0, 4), +s.slice(5, 7), 0)))

// fyEnd = วันสิ้นรอบบัญชี
// ภ.ง.ด.51 ภายใน 2 เดือนหลังครบ 6 เดือนแรก (มาตรา 67 ทวิ), ภ.ง.ด.50 ภายใน 150 วันหลังปิดบัญชี (มาตรา 68),
// ประชุมผู้ถือหุ้นอนุมัติงบภายใน 4 เดือน (ประมวลกฎหมายแพ่งและพาณิชย์ มาตรา 1197)
export function yearlyDue(fyEnd) {
  const halfEnd = monthEnd(addMonths(fyEnd.slice(0, 8) + "01", -6))
  const pnd51 = monthEnd(addMonths(halfEnd.slice(0, 8) + "01", 2))
  const pnd50 = addDays(fyEnd, 150)
  const agm = monthEnd(addMonths(fyEnd.slice(0, 8) + "01", 4))
  const withExt = (paper) => {
    const e = efileDays(paper)
    return { paper, online: e ? addDays(paper, e) : null }
  }
  return [
    { code: "PND51", name: "ภ.ง.ด.51", what: "ภาษีเงินได้นิติบุคคลครึ่งปี (ไม่ต้องยื่นถ้ารอบบัญชีแรกไม่ถึง 12 เดือน)", ...withExt(pnd51) },
    { code: "AGM", name: "ประชุมผู้ถือหุ้นอนุมัติงบการเงิน", what: "ภายใน 4 เดือนหลังปิดบัญชี", paper: agm, online: null },
    { code: "PND50", name: "ภ.ง.ด.50 + งบการเงิน", what: "ภาษีเงินได้นิติบุคคลประจำปี", ...withExt(pnd50) },
  ]
}

// ยื่นช้า

// เงินเพิ่มร้อยละ 1.5 ต่อเดือน เศษของเดือนนับเป็นหนึ่งเดือน รวมแล้วไม่เกินจำนวนภาษี (มาตรา 27, มาตรา 89/1)
// fine: true = แบบหัก ณ ที่จ่าย ช้าไม่เกิน 7 วันปรับ 100 บาท เกินนั้น 200 บาท
// เบี้ยปรับของ ภ.พ.30 ไม่ได้คิดในฟังก์ชันนี้
export const SURCHARGE_RATE = 1.5

export function lateFiling({ tax, due, paid, fine = false }) {
  const t = satang(tax)
  let months = 0
  for (let d = due; d < paid; d = addMonths(d, 1)) months++
  const surcharge = Math.min(t, Math.round((t * SURCHARGE_RATE * months) / 100))
  const late = Math.max(0, daysBetween(due, paid))
  const f = !fine || late === 0 ? 0 : late <= 7 ? 100 : 200
  return { late, months, surcharge: baht(surcharge), fine: f, total: baht(t + surcharge) + f }
}

// ภาษีเงินได้นิติบุคคล

// อัตราทั่วไป 20% ของกำไรสุทธิ
// SME (ทุนชำระแล้วไม่เกิน 5 ล้านบาท และรายได้ไม่เกิน 30 ล้านบาท): 300,000 แรกยกเว้น, ถึง 3 ล้าน 15%, ส่วนที่เกิน 20%
// ตามพระราชกฤษฎีกา (ฉบับที่ 530) พ.ศ. 2554 https://www.rd.go.th/5938.html
export const CIT_SME = { capital: 5000000, sales: 30000000 }
const CIT_BRACKETS = { sme: [[300000, 0], [3000000, 15], [Infinity, 20]], general: [[Infinity, 20]] }

export const citIsSme = ({ capital, sales }) => Number(capital) <= CIT_SME.capital && Number(sales) <= CIT_SME.sales

// steps = ภาษีแต่ละขั้น ไว้แสดงวิธีคิด
export function corporateTax(profit, { sme = false } = {}) {
  const p = satang(profit)
  let from = 0
  let total = 0
  const steps = []
  for (const [upto, rate] of CIT_BRACKETS[sme ? "sme" : "general"]) {
    const top = upto === Infinity ? Infinity : upto * 100
    const base = p > from ? Math.min(p, top) - from : 0
    const tax = Math.floor((base * rate + 50) / 100)
    steps.push({ from: baht(from), upto: top === Infinity ? null : baht(top), rate, base: baht(base), tax: baht(tax) })
    total += tax
    from = top
  }
  return { tax: baht(total), steps }
}

// ภ.ง.ด.51 ชำระครึ่งหนึ่งของภาษีที่ประมาณจากกำไรทั้งรอบ หักภาษีที่ถูกหัก ณ ที่จ่ายในหกเดือนแรกได้
export function halfYearTax(estimatedProfit, { sme = false, withheld = 0 } = {}) {
  const full = corporateTax(estimatedProfit, { sme })
  const half = Math.floor((satang(full.tax) + 1) / 2)
  return { yearTax: full.tax, half: baht(half), payable: baht(Math.max(0, half - satang(withheld))) }
}

// เงินเดือน: ประกันสังคมและภาษีหัก ณ ที่จ่าย

// ปัดครึ่งขึ้นโดยเลื่อนจุดทศนิยม เช่น 1.005 ปัดได้ 1.01
function roundTo(n, places) {
  if (!n || !Number.isFinite(n)) return 0
  const [m, e] = Math.abs(n).toExponential().split("e")
  const v = Math.round(Number(`${m}e${+e + places}`)) / 10 ** places
  return n < 0 ? -v : v
}

// ลูกจ้างสมทบ 5% ของค่าจ้าง โดยค่าจ้างที่ใช้คิดอยู่ระหว่างขั้นต่ำกับขั้นสูง (พ.ร.บ.ประกันสังคม มาตรา 33)
// ขั้นสูงตามกฎกระทรวงที่ประกาศ 12 ธ.ค. 2568 ขยับทุก 3 ปีจนถึง 23,000 บาท
export const SSO_RATES = [
  { from: "", min: 1650, max: 15000, pct: 5 },
  { from: "2026-01-01", min: 1650, max: 17500, pct: 5 },
  { from: "2029-01-01", min: 1650, max: 20000, pct: 5 },
  { from: "2032-01-01", min: 1650, max: 23000, pct: 5 },
]

const today = () => new Date().toISOString().slice(0, 10)

export const ssoRateOn = (date) => SSO_RATES.reduce((r, x) => (x.from <= date ? x : r), SSO_RATES[0])

export const ssoContribution = (wage, rate = ssoRateOn(today())) => {
  if (!(wage > 0)) return 0
  const w = Math.min(Math.max(wage, rate.min), rate.max)
  return roundTo((w * rate.pct) / 100, 0)
}

// ภาษีเงินได้บุคคลธรรมดาอัตราก้าวหน้า (มาตรา 48 (1)) https://www.rd.go.th/5938.html
// ค่าใช้จ่ายเงินเดือน 50% ไม่เกิน 100,000 บาท ลดหย่อนส่วนตัว 60,000 บาท
// allowances: per = ต่อคน (max = จำนวนคนสูงสุด), cap = เพดาน, group = รวมกับเพดานของกลุ่มใน groupCaps
export const PIT = {
  expensePct: 50,
  expenseCap: 100000,
  personal: 60000,
  brackets: [[150000, 0], [300000, 5], [500000, 10], [750000, 15], [1000000, 20], [2000000, 25], [5000000, 30], [Infinity, 35]],
  allowances: {
    spouse: { per: 60000, max: 1 },
    child: { per: 30000 },
    child2: { per: 60000 },
    parent: { per: 30000, max: 4 },
    life: { cap: 100000, group: "life" },
    health: { cap: 25000, group: "life" },
    homeLoan: { cap: 100000 },
  },
  groupCaps: { life: 100000, retire: 500000 },
  pfIncomePct: 15,
}

export function personalIncomeTax(net) {
  let tax = 0
  let low = 0
  for (const [upto, pct] of PIT.brackets) {
    if (net <= low) break
    tax += ((Math.min(net, upto) - low) * pct) / 100
    low = upto
  }
  return roundTo(tax, 2)
}

// income = เงินได้ทั้งปี, sso = เงินสมทบประกันสังคมทั้งปี, pf = เงินสะสมกองทุนสำรองเลี้ยงชีพทั้งปี
// ลดหย่อนอื่นส่งเป็นจำนวนคน (spouse, child, child2, parent) หรือจำนวนเงิน (life, health, homeLoan)
export function annualIncomeTax({ income, sso = 0, pf = 0, ...a }) {
  if (!(income > 0)) return 0
  const expense = Math.min((income * PIT.expensePct) / 100, PIT.expenseCap)
  let allow = PIT.personal + sso
  const groups = { retire: Math.min(pf, (income * PIT.pfIncomePct) / 100) }
  for (const [k, rule] of Object.entries(PIT.allowances)) {
    let v = Number(a[k]) || 0
    if (v <= 0) continue
    if (rule.per) v = Math.min(v, rule.max ?? Infinity) * rule.per
    if (rule.cap) v = Math.min(v, rule.cap)
    if (rule.group) groups[rule.group] = (groups[rule.group] || 0) + v
    else allow += v
  }
  for (const [g, v] of Object.entries(groups)) allow += Math.min(v, PIT.groupCaps[g] ?? Infinity)
  return personalIncomeTax(Math.max(income - expense - allow, 0))
}

// ภาษีหักรายเดือนตามคำสั่งกรมสรรพากร ป.96/2543: ภาษีทั้งปีของเงินเดือน 12 เดือน หารด้วย 12
// โบนัสหักในเดือนที่จ่าย = ภาษีทั้งปีรวมโบนัส ลบภาษีทั้งปีของเงินเดือน
export function monthlyPayroll({ salary, bonus = 0, date, sso = true, pfPct = 0, ...a }) {
  const s = Number(salary) || 0
  const b = Number(bonus) || 0
  const rate = ssoRateOn(date || today())
  const ssoMonth = sso ? ssoContribution(s, rate) : 0
  const pfMonth = roundTo((s * (Number(pfPct) || 0)) / 100, 2)
  const base = { sso: ssoMonth * 12, pf: pfMonth * 12, ...a }
  const yearTax = annualIncomeTax({ income: s * 12, ...base })
  const withBonus = annualIncomeTax({ income: s * 12 + b, ...base })
  const wht = roundTo(yearTax / 12, 2)
  const bonusWht = roundTo(withBonus - yearTax, 2)
  return {
    sso: ssoMonth,
    ssoMax: rate.max,
    pf: pfMonth,
    wht,
    net: roundTo(s - ssoMonth - pfMonth - wht, 2),
    yearTax,
    bonusWht,
    bonusNet: roundTo(b - bonusWht, 2),
  }
}

// อากรแสตมป์

// ตามบัญชีอัตราอากรแสตมป์ท้ายหมวด 6 ประมวลรัษฎากร
// https://www.rd.go.th/fileadmin/tax_pdf/SD/document1_100861.pdf
// อากร rate บาท ต่อทุก per บาทหรือเศษของ per, cap = อากรสูงสุด
export const STAMP_DUTY = {
  lease: { no: "1", name: "เช่าที่ดิน โรงเรือน สิ่งปลูกสร้าง", base: "ค่าเช่าและเงินกินเปล่าตลอดอายุสัญญา (ไม่กำหนดอายุ = 3 ปี)", per: 1000, rate: 1, payer: "ผู้ให้เช่า" },
  shares: { no: "2", name: "โอนใบหุ้น ใบหุ้นกู้", base: "ราคาหุ้นที่ชำระแล้วหรือราคาในตราสาร แล้วแต่อย่างใดมากกว่า", per: 1000, rate: 1, payer: "ผู้โอน" },
  hirePurchase: { no: "3", name: "เช่าซื้อทรัพย์สิน", base: "ราคาทั้งหมด", per: 1000, rate: 1, payer: "ผู้ให้เช่าซื้อ" },
  work: { no: "4", name: "จ้างทำของ", base: "สินจ้างที่กำหนดไว้", per: 1000, rate: 1, payer: "ผู้รับจ้าง" },
  loan: { no: "5", name: "กู้ยืมเงิน / ตกลงให้เบิกเงินเกินบัญชีจากธนาคาร", base: "ยอดเงินให้กู้ยืมหรือวงเงินเบิกเกินบัญชี", per: 2000, rate: 1, cap: 10000, payer: "ผู้ให้กู้" },
  pledge: { no: "18", name: "จำนำ", base: "จำนวนหนี้ (ไม่จำกัดจำนวนหนี้ = 1 บาท)", per: 2000, rate: 1, payer: "ผู้รับจำนำ" },
}

// อากรอัตราคงที่ต่อฉบับ: [ลักษณะ, ตราสาร, บาท]
export const STAMP_FIXED = [
  ["7 (ก)", "ใบมอบอำนาจให้กระทำการครั้งเดียว", 10],
  ["7 (ข)", "ใบมอบอำนาจให้กระทำการมากกว่าครั้งเดียว", 30],
  ["7 (ค)", "ใบมอบอำนาจให้หลายคนต่างคนต่างกระทำการ (ต่อคนที่รับมอบ)", 30],
  ["17 (ก)", "ค้ำประกันที่ไม่จำกัดจำนวนเงิน", 10],
  ["17 (ข)", "ค้ำประกันจำนวนเงินไม่เกิน 1,000 บาท", 1],
  ["17 (ค)", "ค้ำประกันจำนวนเงินเกิน 1,000 บาท แต่ไม่เกิน 10,000 บาท", 5],
  ["17 (ง)", "ค้ำประกันจำนวนเงินเกิน 10,000 บาทขึ้นไป", 10],
  ["21 (ก)", "ตั้งตัวแทนเฉพาะการ", 10],
  ["21 (ข)", "ตั้งตัวแทนทั่วไป", 30],
  ["23 (ก)", "คู่ฉบับหรือคู่ฉีก เมื่อต้นฉบับเสียอากรไม่เกิน 5 บาท", 1],
  ["23 (ข)", "คู่ฉบับหรือคู่ฉีก เมื่อต้นฉบับเสียอากรเกิน 5 บาท", 5],
]

// kind = คีย์ใน STAMP_DUTY, copies = จำนวนคู่ฉบับ
export function stampDuty(kind, amount, { copies = 0 } = {}) {
  const k = STAMP_DUTY[kind]
  if (!k) return null
  const a = Math.max(0, Number(amount) || 0)
  let duty = a > 0 ? Math.ceil(a / k.per) * k.rate : 0
  if (k.cap) duty = Math.min(duty, k.cap)
  const copyDuty = duty === 0 ? 0 : duty <= 5 ? 1 : 5
  const n = Math.max(0, Math.floor(copies))
  return { duty, copyDuty, copies: n, total: duty + copyDuty * n, payer: k.payer }
}

// ค่าเสื่อมราคาแบบเส้นตรง

// คิดตามจำนวนวันที่มีทรัพย์สินในแต่ละรอบบัญชี (พ.ร.ฎ. ฉบับที่ 145 พ.ศ. 2527 มาตรา 4)
// รถยนต์นั่งไม่เกิน 10 ที่นั่ง คิดค่าเสื่อมทางภาษีจากราคาทุนไม่เกิน 1,000,000 บาท (มาตรา 5)
export const DEPRECIATION_TAX = [
  { name: "อาคารถาวร", pct: 5, years: 20 },
  { name: "ทรัพย์สินอย่างอื่น เช่น เครื่องจักร อุปกรณ์ ยานพาหนะ เครื่องตกแต่ง", pct: 20, years: 5 },
  { name: "ค่าแห่งกู๊ดวิลล์ ลิขสิทธิ์ หรือสิทธิอื่นที่ไม่จำกัดอายุ", pct: 10, years: 10 },
]
export const CAR_TAX_COST_CAP = 1000000

// หน่วยของวันในรอบบัญชีคูณ 365 * 366 ไว้ ให้ทั้งปีปกติและปีอธิกสุรทินได้จำนวนเต็ม
const FY_DEN = 365 * 366
const dayCount = (a, b) => daysBetween(a, b) + 1

function fiscalYearOf(d, fyStart) {
  let y = +d.slice(0, 4)
  if (+d.slice(5, 7) < fyStart) y--
  const from = `${y}-${pad(fyStart)}-01`
  return [from, addDays(addMonths(from, 12), -1)]
}

function fyUnits(a, b, fyStart) {
  let units = 0
  for (let d = a; d <= b; ) {
    const [from, to] = fiscalYearOf(d, fyStart)
    const end = b < to ? b : to
    units += dayCount(d, end) * (FY_DEN / dayCount(from, to))
    d = addDays(end, 1)
  }
  return units
}

export const endOfLife = (start, months) => addDays(addMonths(start, months), -1)

// ค่าเสื่อมสะสม ณ วันที่ t ปัดสตางค์จากยอดสะสมครั้งเดียว เศษจึงไม่สะสมข้ามปี
export function depreciationAt({ cost, salvage = 0, start, months, fyStart = 1 }, t) {
  const dep = BigInt(satang(cost) - satang(salvage))
  const end = endOfLife(start, months)
  if (dep <= 0n || t < start) return 0
  if (t >= end) return baht(Number(dep))
  const a = BigInt(fyUnits(start, t, fyStart))
  const b = BigInt(fyUnits(start, end, fyStart))
  return baht(Number((dep * a * 2n + b) / (b * 2n)))
}

// ตารางรายรอบบัญชี [{ from, to, dep, accum, book }]
export function depreciationSchedule(a) {
  const fyStart = a.fyStart || 1
  const end = endOfLife(a.start, a.months)
  const rows = []
  let prev = 0
  for (let [f, t] = fiscalYearOf(a.start, fyStart); f <= end; [f, t] = fiscalYearOf(addDays(t, 1), fyStart)) {
    const upto = t < end ? t : end
    const accum = depreciationAt(a, upto)
    rows.push({ from: f < a.start ? a.start : f, to: upto, dep: baht(satang(accum) - satang(prev)), accum, book: baht(satang(a.cost) - satang(accum)) })
    prev = accum
  }
  return rows
}

// จัดรูปแสดงผล

export const money = (n) => Number(n).toLocaleString("th-TH", { minimumFractionDigits: 2, maximumFractionDigits: 2 })

const TH_MONTHS = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."]

export const thaiDate = (s) => {
  const [y, m, d] = s.split("-").map(Number)
  return `${d} ${TH_MONTHS[m - 1]} ${y + 543}`
}

export const thaiMonth = (period) => {
  const [y, m] = period.split("-").map(Number)
  return `${TH_MONTHS[m - 1]} ${y + 543}`
}
