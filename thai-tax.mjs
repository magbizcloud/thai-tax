// thai-tax — สูตรภาษีไทยที่ใช้บ่อยในงานเอกสารธุรกิจ (VAT · ภาษีหัก ณ ที่จ่าย · กำหนดยื่นแบบ · เงินเพิ่มยื่นช้า)
// https://github.com/magbizcloud/thai-tax · ใช้บนเว็บ https://magbizcloud.com/tools · MIT License
// ฟังก์ชันล้วน ไม่มี dependency · เงินคิดเป็นสตางค์ (จำนวนเต็ม) ตลอดทาง แล้วแปลงเป็นบาทตอนคืนค่า กันเศษทศนิยมเพี้ยน
// ผลคำนวณเป็นข้อมูลทั่วไปตามกฎหมาย ไม่ใช่คำปรึกษาด้านภาษี — อัตราและกำหนดยื่นเปลี่ยนตามประกาศของรัฐ ตรวจประกาศล่าสุดเสมอ

// VAT 7% = อัตรา 6.3% + ภาษีท้องถิ่น 0.7% ตามพระราชกฤษฎีกาที่ลดอัตราภาษีมูลค่าเพิ่มเป็นช่วง ๆ (ประมวลรัษฎากร มาตรา 80 อัตราเต็ม 10%)
export const VAT_RATE = 7

const satang = (baht) => Math.round(Number(baht) * 100)
const baht = (s) => s / 100

// ── VAT ──
// included = ราคาที่ใส่รวม VAT แล้ว (ถอด VAT ออก) · ไม่รวม = บวก VAT เพิ่ม · ปัดภาษีเป็นสตางค์ (ครึ่งขึ้น)
export function vat(amount, { rate = VAT_RATE, included = false } = {}) {
  const a = satang(amount)
  if (included) {
    const base = Math.round((a * 100) / (100 + rate))
    return { base: baht(base), vat: baht(a - base), total: baht(a) }
  }
  const v = Math.round((a * rate) / 100)
  return { base: baht(a), vat: baht(v), total: baht(a + v) }
}

// ── หัก ณ ที่จ่าย ──
// อัตราตามคำสั่งกรมสรรพากร ท.ป.4/2528 (https://www.rd.go.th/3479.html) และคู่มือ ภ.ง.ด.3/53 ของกรมสรรพากร ตาราง 4.1/4.2
// เกณฑ์ 1,000 บาท = ยอดตามสัญญารายหนึ่ง ๆ แม้แบ่งจ่ายครั้งละไม่ถึง (ท.ป.4/2528 ข้อ 12/7) · ค่านายหน้าจ่ายนิติบุคคล 3% = ข้อ 3/1(1)
// ผู้รับ: company = นิติบุคคล (ภ.ง.ด.53) · person = บุคคลธรรมดา (ภ.ง.ด.3) — ค่านายหน้าจ่ายบุคคลธรรมดาเป็นอัตราก้าวหน้า ไม่อยู่ในตารางนี้
export const WHT_TYPES = [
  { code: "service", name: "ค่าบริการ / ค่าจ้างทำของ", rate: 3, to: ["company", "person"] },
  { code: "professional", name: "ค่าวิชาชีพอิสระ (บัญชี กฎหมาย วิศวกร สถาปนิก ฯลฯ)", rate: 3, to: ["company", "person"] },
  { code: "rent", name: "ค่าเช่า (อาคาร ที่ดิน รถ เครื่องจักร)", rate: 5, to: ["company", "person"] },
  { code: "advertising", name: "ค่าโฆษณา", rate: 2, to: ["company", "person"] },
  { code: "transport", name: "ค่าขนส่ง (ไม่รวมค่าโดยสารสาธารณะ)", rate: 1, to: ["company", "person"] },
  { code: "commission", name: "ค่านายหน้า / ค่าแนะนำ", rate: 3, to: ["company"] },
]
export const WHT_FORM = { company: "ภ.ง.ด.53", person: "ภ.ง.ด.3" }
export const WHT_MIN = 1000   // ยอดตามสัญญารายหนึ่ง ๆ (ก่อน VAT) ตั้งแต่ 1,000 บาท — แบ่งจ่ายงวดละไม่ถึงก็ต้องหัก

// amount = ค่าสินค้า/บริการก่อน VAT · vatRate = 0 ถ้าผู้รับไม่ได้จด VAT
// payer = "payee" ผู้รับเงินรับภาระภาษีเอง (หักจากยอดโอน) · "company" ผู้จ่ายออกภาษีให้ตลอดไป (ผู้รับได้เต็ม · ภาษี = ฐาน × อัตรา / (100 − อัตรา))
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

// ── กำหนดยื่นแบบรายเดือน ──
// ภาษีหัก ณ ที่จ่าย ภ.พ.36 = วันที่ 7 · ภ.พ.30 ภ.ธ.40 = วันที่ 15 ของเดือนถัดไป (ประมวลรัษฎากร) · ประกันสังคม = วันที่ 15 (พ.ร.บ.ประกันสังคม มาตรา 47)
// day = กำหนดยื่นกระดาษ (วันที่ของเดือนถัดไป) · efile = ยื่นทางอินเทอร์เน็ตได้ขยายวัน · fine = แบบที่มีค่าปรับยื่นช้า 100/200 บาท
export const MONTHLY_FORMS = [
  { code: "PND1", name: "ภ.ง.ด.1", what: "ภาษีหัก ณ ที่จ่ายจากเงินเดือนพนักงาน", day: 7, efile: true, fine: true },
  { code: "PND3", name: "ภ.ง.ด.3", what: "ภาษีหัก ณ ที่จ่าย เมื่อจ่ายให้บุคคลธรรมดา", day: 7, efile: true, fine: true },
  { code: "PND53", name: "ภ.ง.ด.53", what: "ภาษีหัก ณ ที่จ่าย เมื่อจ่ายให้นิติบุคคล", day: 7, efile: true, fine: true },
  { code: "PP36", name: "ภ.พ.36", what: "VAT ที่ต้องนำส่งแทนผู้ให้บริการต่างประเทศ", day: 7, efile: true },
  { code: "PP30", name: "ภ.พ.30", what: "ภาษีมูลค่าเพิ่ม (เฉพาะบริษัทที่จด VAT)", day: 15, efile: true },
  { code: "SBT40", name: "ภ.ธ.40", what: "ภาษีธุรกิจเฉพาะ เช่น ดอกเบี้ยเงินให้กู้ยืม", day: 15, efile: true },
  { code: "SSO", name: "ประกันสังคม (สปส.1-10)", what: "เงินสมทบประกันสังคมของพนักงาน", day: 15, efile: false },
]
// วันขยายยื่นทางอินเทอร์เน็ต — ใช้กับแบบที่กำหนดยื่นกระดาษอยู่ในช่วง from–to (ประกาศกระทรวงการคลัง ฉบับที่ 7 แก้โดยฉบับที่ 8 · ถึง 31 ม.ค. 2570)
// รัฐต่ออายุ = เพิ่มแถวใหม่ ไม่แก้แถวเดิม
export const EFILE_EXTENSIONS = [{ days: 8, from: "2024-02-01", to: "2027-01-31" }]

const pad = (n) => String(n).padStart(2, "0")
const iso = (d) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`
const parse = (s) => { const [y, m, d] = s.split("-").map(Number); return new Date(Date.UTC(y, m - 1, d)) }
export const addDays = (s, n) => { const d = parse(s); d.setUTCDate(d.getUTCDate() + n); return iso(d) }
// บวกเดือน — วันที่ที่ไม่มีในเดือนปลายทาง = วันสุดท้ายของเดือนนั้น (31 ม.ค. + 1 เดือน = 28/29 ก.พ.)
export const addMonths = (s, n) => {
  const d = parse(s), first = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + n, 1))
  const last = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate()
  return iso(new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth(), Math.min(d.getUTCDate(), last))))
}
export const daysBetween = (from, to) => Math.round((parse(to) - parse(from)) / 86400000)

export function efileDays(paperDue) {
  const rule = EFILE_EXTENSIONS.find((r) => (!r.from || paperDue >= r.from) && (!r.to || paperDue <= r.to))
  return rule ? rule.days : 0
}

// กำหนดยื่นของเดือนภาษี period = "YYYY-MM" → { paper, online } (online = null ถ้าแบบนั้นไม่มีวันขยาย)
// แสดงวันตามปฏิทิน ไม่เลื่อนหนีวันหยุด — ยื่นก่อนวันนั้นปลอดภัยเสมอ
export function monthlyDue(form, period) {
  const paper = `${addMonths(period + "-01", 1).slice(0, 8)}${pad(form.day)}`
  const ext = form.efile ? efileDays(paper) : 0
  return { paper, online: ext ? addDays(paper, ext) : null }
}

// ── แบบรายปีตามรอบบัญชี ── ภ.ง.ด.51 ภายใน 2 เดือนหลังครบ 6 เดือนแรก (ประมวลรัษฎากร มาตรา 67 ทวิ) · ภ.ง.ด.50 ภายใน 150 วันหลังปิดบัญชี (มาตรา 68)
// ประชุมผู้ถือหุ้นอนุมัติงบภายใน 4 เดือนหลังปิดบัญชี (ประมวลกฎหมายแพ่งและพาณิชย์ มาตรา 1197)
// fyEnd = วันสิ้นรอบบัญชี "YYYY-MM-DD"
const monthEnd = (s) => iso(new Date(Date.UTC(+s.slice(0, 4), +s.slice(5, 7), 0)))
export function yearlyDue(fyEnd) {
  const halfEnd = monthEnd(addMonths(fyEnd.slice(0, 8) + "01", -6))          // สิ้นเดือนที่ 6 ของรอบ
  const pnd51 = monthEnd(addMonths(halfEnd.slice(0, 8) + "01", 2))           // ภายใน 2 เดือนหลังครึ่งรอบ
  const pnd50 = addDays(fyEnd, 150)                                           // ภายใน 150 วันหลังปิดบัญชี
  const agm = monthEnd(addMonths(fyEnd.slice(0, 8) + "01", 4))               // ประชุมผู้ถือหุ้นภายใน 4 เดือน
  const withExt = (paper) => { const e = efileDays(paper); return { paper, online: e ? addDays(paper, e) : null } }
  return [
    { code: "PND51", name: "ภ.ง.ด.51", what: "ภาษีเงินได้นิติบุคคลครึ่งปี (ไม่ต้องยื่นถ้ารอบบัญชีแรกไม่ถึง 12 เดือน)", ...withExt(pnd51) },
    { code: "AGM", name: "ประชุมผู้ถือหุ้นอนุมัติงบการเงิน", what: "ภายใน 4 เดือนหลังปิดบัญชี", paper: agm, online: null },
    { code: "PND50", name: "ภ.ง.ด.50 + งบการเงิน", what: "ภาษีเงินได้นิติบุคคลประจำปี", ...withExt(pnd50) },
  ]
}

// ── ยื่นช้า: เงินเพิ่ม + ค่าปรับ ──
// เงินเพิ่ม 1.5% ต่อเดือนของภาษีที่ต้องชำระ เศษของเดือนนับเป็นหนึ่งเดือน (นับจากวันพ้นกำหนด) ไม่เกินจำนวนภาษี
//   ประมวลรัษฎากร มาตรา 27 (ภาษีเงินได้/หัก ณ ที่จ่าย) · มาตรา 89/1 (ภาษีมูลค่าเพิ่ม) · หลักเดียวกันในหมวดภาษีธุรกิจเฉพาะ
// ค่าปรับยื่นช้าของ ภ.ง.ด.1/2/3/53: ช้าไม่เกิน 7 วัน 100 บาท · เกิน 7 วัน 200 บาท — อัตราเปรียบเทียบปรับที่ใช้ทั่วไป (ยังไม่ได้ยกตัวระเบียบมาอ้าง)
// ภ.พ.30 ยื่นช้ามีเบี้ยปรับตามจำนวนวันที่ช้าอีกส่วน — เครื่องมือนี้ไม่คิดให้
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

// ── ภาษีเงินได้นิติบุคคล (ภ.ง.ด.50 · ภ.ง.ด.51) ──
// อัตราทั่วไป 20% ของกำไรสุทธิ — พ.ร.บ.แก้ไขเพิ่มเติมประมวลรัษฎากร (ฉบับที่ 42) พ.ศ. 2559 รอบบัญชีที่เริ่มตั้งแต่ 1 ม.ค. 2559
// อัตรา SME — ทุนชำระแล้ว ณ วันสุดท้ายของรอบไม่เกิน 5 ล้านบาท และรายได้จากการขายสินค้า/ให้บริการในรอบไม่เกิน 30 ล้านบาท:
//   กำไรสุทธิไม่เกิน 300,000 บาท ยกเว้น · ส่วนเกิน 300,000 ถึง 3,000,000 บาท 15% · ส่วนเกิน 3,000,000 บาท 20%
//   (พ.ร.ฎ. ออกตามความในประมวลรัษฎากร ว่าด้วยการลดอัตรารัษฎากร (ฉบับที่ 530) พ.ศ. 2554 มาตรา 4 มาตรา 6 ฉบับแก้ไข · รอบบัญชีที่เริ่มตั้งแต่ 1 ม.ค. 2560)
// แหล่ง: บัญชีอัตราภาษีเงินได้ กรมสรรพากร https://www.rd.go.th/5938.html (ตรวจ 30 พ.ย. 2569)
export const CIT_SME = { capital: 5000000, sales: 30000000 }
const CIT_BRACKETS = { sme: [[300000, 0], [3000000, 15], [Infinity, 20]], general: [[Infinity, 20]] }
export const citIsSme = ({ capital, sales }) => Number(capital) <= CIT_SME.capital && Number(sales) <= CIT_SME.sales
// กำไรสุทธิ → ภาษีตามขั้น (ปัดภาษีแต่ละขั้นเป็นสตางค์ ครึ่งขึ้น) · ขาดทุน = 0 · steps = รายขั้นสำหรับแสดงวิธีคิด
export function corporateTax(profit, { sme = false } = {}) {
  const p = satang(profit)
  let from = 0, total = 0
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
// ภ.ง.ด.51 (ครึ่งปี): ประมาณกำไรสุทธิทั้งรอบ → ชำระครึ่งหนึ่งของภาษีทั้งรอบ (ประมวลรัษฎากร มาตรา 67 ทวิ) · หักภาษีที่ถูกหัก ณ ที่จ่ายในหกเดือนแรกได้
export function halfYearTax(estimatedProfit, { sme = false, withheld = 0 } = {}) {
  const full = corporateTax(estimatedProfit, { sme }), half = Math.floor((satang(full.tax) + 1) / 2)
  return { yearTax: full.tax, half: baht(half), payable: baht(Math.max(0, half - satang(withheld))) }
}

// ── เงินเดือน: ประกันสังคม + ภาษีเงินได้หัก ณ ที่จ่าย (ภ.ง.ด.1) ──
// ปัดครึ่งขึ้นแบบเลื่อนจุดผ่านเลขฐานสิบ (1.005 → 1.01) · places = จำนวนตำแหน่งทศนิยม
const roundTo = (n, places) => { if (!n || !Number.isFinite(n)) return 0; const [m, e] = Math.abs(n).toExponential().split("e"); const v = Math.round(Number(`${m}e${+e + places}`)) / 10 ** places; return n < 0 ? -v : v }
// ประกันสังคม มาตรา 33: ลูกจ้างสมทบร้อยละ 5 ของค่าจ้าง · ค่าจ้างต่ำกว่าขั้นต่ำคิดที่ขั้นต่ำ เกินขั้นสูงคิดที่ขั้นสูง · ปัดเป็นบาท
//   ขั้นสูง: กฎกระทรวงกำหนดค่าจ้างขั้นต่ำและค่าจ้างขั้นสูงที่ใช้ในการคำนวณเงินสมทบ (ราชกิจจานุเบกษา 12 ธ.ค. 2568 · มีผล 1 ม.ค. 2569)
//   15,000 → 17,500 บาท (2569–2571) → 20,000 บาท (2572–2574) → 23,000 บาท (ตั้งแต่ 2575) · เลือกแถวด้วยวันที่จ่าย
export const SSO_RATES = [
  { from: "", min: 1650, max: 15000, pct: 5 },
  { from: "2026-01-01", min: 1650, max: 17500, pct: 5 },
  { from: "2029-01-01", min: 1650, max: 20000, pct: 5 },
  { from: "2032-01-01", min: 1650, max: 23000, pct: 5 },
]
export const ssoRateOn = (date) => SSO_RATES.reduce((r, x) => (x.from <= date ? x : r), SSO_RATES[0])
export const ssoContribution = (wage, rate = ssoRateOn(new Date().toISOString().slice(0, 10))) => (wage > 0 ? roundTo((Math.min(Math.max(wage, rate.min), rate.max) * rate.pct) / 100, 0) : 0)

// ภาษีเงินได้บุคคลธรรมดา: อัตราก้าวหน้าตามบัญชีอัตราภาษีเงินได้ (ประมวลรัษฎากร มาตรา 48 (1) · https://www.rd.go.th/5938.html)
//   ค่าใช้จ่ายเงินเดือน/ค่าจ้าง 50% ไม่เกิน 100,000 บาท · ลดหย่อนส่วนตัว 60,000 บาท · ลดหย่อนอื่นตามแบบ ล.ย.01 ของกรมสรรพากร
export const PIT = {
  expensePct: 50, expenseCap: 100000, personal: 60000,
  brackets: [[150000, 0], [300000, 5], [500000, 10], [750000, 15], [1000000, 20], [2000000, 25], [5000000, 30], [Infinity, 35]],
  // ลดหย่อนที่ใช้บ่อย — per = ต่อคน (max = นับได้ไม่เกิน) · cap = เพดาน · group = เพดานรวมของกลุ่ม (ประกันชีวิต+สุขภาพ 100,000 · กลุ่มเกษียณ 500,000)
  allowances: { spouse: { per: 60000, max: 1 }, child: { per: 30000 }, child2: { per: 60000 }, parent: { per: 30000, max: 4 },
    life: { cap: 100000, group: "life" }, health: { cap: 25000, group: "life" }, homeLoan: { cap: 100000 } },
  groupCaps: { life: 100000, retire: 500000 }, pfIncomePct: 15,
}
export function personalIncomeTax(net) {
  let tax = 0, low = 0
  for (const [upto, pct] of PIT.brackets) { if (net <= low) break; tax += ((Math.min(net, upto) - low) * pct) / 100; low = upto }
  return roundTo(tax, 2)
}
// ภาษีทั้งปี: income = เงินได้ทั้งปี · sso = เงินสมทบประกันสังคมทั้งปี · pf = เงินสะสมกองทุนสำรองเลี้ยงชีพทั้งปี (ไม่เกิน 15% ของเงินได้ · กลุ่มเกษียณ)
//   a = { spouse, child, child2, parent (จำนวนคน) · life, health, homeLoan (บาท) }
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
// เงินเดือนรายเดือนตามคำสั่งกรมสรรพากร ป.96/2543: ภาษีหักแต่ละเดือน = ภาษีทั้งปีของเงินได้ประจำ (เงินเดือน × 12) ÷ 12
//   โบนัส (เงินได้ครั้งคราว) = ภาษีทั้งปีรวมโบนัส − ภาษีทั้งปีของเงินได้ประจำ หักในเดือนที่จ่าย
export function monthlyPayroll({ salary, bonus = 0, date, sso = true, pfPct = 0, ...a }) {
  const s = Number(salary) || 0, rate = ssoRateOn(date || new Date().toISOString().slice(0, 10))
  const ssoMonth = sso ? ssoContribution(s, rate) : 0, pfMonth = roundTo((s * (Number(pfPct) || 0)) / 100, 2)
  const base = { sso: ssoMonth * 12, pf: pfMonth * 12, ...a }
  const yearTax = annualIncomeTax({ income: s * 12, ...base }), withBonus = annualIncomeTax({ income: s * 12 + (Number(bonus) || 0), ...base })
  const wht = roundTo(yearTax / 12, 2), bonusWht = roundTo(withBonus - yearTax, 2)
  return { sso: ssoMonth, ssoMax: rate.max, pf: pfMonth, wht, net: roundTo(s - ssoMonth - pfMonth - wht, 2), yearTax, bonusWht, bonusNet: roundTo((Number(bonus) || 0) - bonusWht, 2) }
}

// ── อากรแสตมป์ของสัญญา ──
// อัตราตามบัญชีอัตราอากรแสตมป์ท้ายหมวด 6 ประมวลรัษฎากร — ตารางตราสารสำหรับการยื่นแบบขอเสียอากรแสตมป์เป็นตัวเงิน กรมสรรพากร
//   https://www.rd.go.th/fileadmin/tax_pdf/SD/document1_100861.pdf (ตรวจ 30 พ.ย. 2569) · "เศษของ" = ปัดขึ้นเป็นหนึ่งหน่วย
// kind: code ลักษณะ → per (ทุกจำนวนเงิน) · rate (บาทต่อหน่วย) · cap (สูงสุด) · payer (ผู้ต้องเสียอากร)
export const STAMP_DUTY = {
  lease: { no: "1", name: "เช่าที่ดิน โรงเรือน สิ่งปลูกสร้าง", base: "ค่าเช่าและเงินกินเปล่าตลอดอายุสัญญา (ไม่กำหนดอายุ = 3 ปี)", per: 1000, rate: 1, payer: "ผู้ให้เช่า" },
  shares: { no: "2", name: "โอนใบหุ้น ใบหุ้นกู้", base: "ราคาหุ้นที่ชำระแล้วหรือราคาในตราสาร แล้วแต่อย่างใดมากกว่า", per: 1000, rate: 1, payer: "ผู้โอน" },
  hirePurchase: { no: "3", name: "เช่าซื้อทรัพย์สิน", base: "ราคาทั้งหมด", per: 1000, rate: 1, payer: "ผู้ให้เช่าซื้อ" },
  work: { no: "4", name: "จ้างทำของ", base: "สินจ้างที่กำหนดไว้", per: 1000, rate: 1, payer: "ผู้รับจ้าง" },
  loan: { no: "5", name: "กู้ยืมเงิน / ตกลงให้เบิกเงินเกินบัญชีจากธนาคาร", base: "ยอดเงินให้กู้ยืมหรือวงเงินเบิกเกินบัญชี", per: 2000, rate: 1, cap: 10000, payer: "ผู้ให้กู้" },
  pledge: { no: "18", name: "จำนำ", base: "จำนวนหนี้ (ไม่จำกัดจำนวนหนี้ = 1 บาท)", per: 2000, rate: 1, payer: "ผู้รับจำนำ" },
}
// อากรอัตราคงที่ (บาทต่อฉบับ) — แสดงเป็นตาราง
export const STAMP_FIXED = [
  ["7 (ก)", "ใบมอบอำนาจให้กระทำการครั้งเดียว", 10], ["7 (ข)", "ใบมอบอำนาจให้กระทำการมากกว่าครั้งเดียว", 30], ["7 (ค)", "ใบมอบอำนาจให้หลายคนต่างคนต่างกระทำการ (ต่อคนที่รับมอบ)", 30],
  ["17 (ก)", "ค้ำประกันที่ไม่จำกัดจำนวนเงิน", 10], ["17 (ข)", "ค้ำประกันจำนวนเงินไม่เกิน 1,000 บาท", 1], ["17 (ค)", "ค้ำประกันจำนวนเงินเกิน 1,000 บาท แต่ไม่เกิน 10,000 บาท", 5],
  ["17 (ง)", "ค้ำประกันจำนวนเงินเกิน 10,000 บาทขึ้นไป", 10], ["21 (ก)", "ตั้งตัวแทนเฉพาะการ", 10], ["21 (ข)", "ตั้งตัวแทนทั่วไป", 30],
  ["23 (ก)", "คู่ฉบับหรือคู่ฉีก เมื่อต้นฉบับเสียอากรไม่เกิน 5 บาท", 1], ["23 (ข)", "คู่ฉบับหรือคู่ฉีก เมื่อต้นฉบับเสียอากรเกิน 5 บาท", 5],
]
// อากรของตราสารที่คิดตามจำนวนเงิน · amount = ฐานตามตาราง · copies = จำนวนคู่ฉบับ
export function stampDuty(kind, amount, { copies = 0 } = {}) {
  const k = STAMP_DUTY[kind], a = Math.max(0, Number(amount) || 0)
  if (!k) return null
  let duty = a > 0 ? Math.ceil(a / k.per) * k.rate : 0
  if (k.cap) duty = Math.min(duty, k.cap)
  const copy = duty === 0 ? 0 : duty <= 5 ? 1 : 5
  return { duty, copyDuty: copy, copies: Math.max(0, Math.floor(copies)), total: duty + copy * Math.max(0, Math.floor(copies)), payer: k.payer }
}

// ── ค่าเสื่อมราคาแบบเส้นตรง ──
// คิดตามระยะเวลาที่มีทรัพย์สินในแต่ละรอบระยะเวลาบัญชี (พ.ร.ฎ. ฉบับที่ 145 พ.ศ. 2527 มาตรา 4): วันในรอบ ÷ จำนวนวันของรอบ (365/366) — รอบเต็มได้ 1 หน่วยพอดี
// ค่าเสื่อมสะสม ณ วันใด = (ราคาทุน − ราคาซาก) × หน่วยจากวันเริ่มถึงวันนั้น ÷ หน่วยตลอดอายุ · ปัดสตางค์ครั้งเดียวจากยอดสะสม (เศษไม่สะสม) · ค่าเสื่อมของรอบ = ผลต่างของยอดสะสม
// อัตราสูงสุดทางภาษี (มาตรา 4): อาคารถาวร 5% · ทรัพย์สินอย่างอื่น (เครื่องจักร อุปกรณ์ ยานพาหนะ เครื่องตกแต่ง) 20% · สิทธิที่ไม่จำกัดอายุ 10% · สิทธิจำกัดอายุ ตามอายุ
//   รถยนต์นั่งหรือรถโดยสารไม่เกิน 10 ที่นั่ง คิดค่าเสื่อมทางภาษีจากราคาทุนไม่เกิน 1,000,000 บาท (มาตรา 5)
export const DEPRECIATION_TAX = [
  { name: "อาคารถาวร", pct: 5, years: 20 },
  { name: "ทรัพย์สินอย่างอื่น เช่น เครื่องจักร อุปกรณ์ ยานพาหนะ เครื่องตกแต่ง", pct: 20, years: 5 },
  { name: "ค่าแห่งกู๊ดวิลล์ ลิขสิทธิ์ หรือสิทธิอื่นที่ไม่จำกัดอายุ", pct: 10, years: 10 },
]
export const CAR_TAX_COST_CAP = 1000000
const FY_DEN = 365 * 366
const isoUTC = (s) => { const [y, m, d] = s.split("-").map(Number); return Date.UTC(y, m - 1, d) }
const dayCount = (a, b) => Math.round((isoUTC(b) - isoUTC(a)) / 86400000) + 1
const fiscalYearOf = (d, fyStart) => { let y = +d.slice(0, 4); if (+d.slice(5, 7) < fyStart) y--; const from = `${y}-${pad(fyStart)}-01`; return [from, addDays(addMonths(from, 12), -1)] }
// หน่วยรอบบัญชีจาก a ถึง b (รวมสองวัน) × 365 × 366 — จำนวนเต็ม
function fyUnits(a, b, fyStart) {
  let u = 0
  for (let d = a; d <= b;) { const [f, t] = fiscalYearOf(d, fyStart), seg = b < t ? b : t; u += dayCount(d, seg) * (FY_DEN / dayCount(f, t)); d = addDays(seg, 1) }
  return u
}
// วันสิ้นอายุ = วันเริ่ม + อายุ (เดือน) − 1 วัน
export const endOfLife = (start, months) => addDays(addMonths(start, months), -1)
// ค่าเสื่อมสะสม (บาท) ณ วัน t · cost/salvage เป็นบาท
export function depreciationAt({ cost, salvage = 0, start, months, fyStart = 1 }, t) {
  const dep = BigInt(satang(cost) - satang(salvage)), end = endOfLife(start, months)
  if (dep <= 0n || t < start) return 0
  if (t >= end) return baht(Number(dep))
  const a = BigInt(fyUnits(start, t, fyStart)), b = BigInt(fyUnits(start, end, fyStart))
  return baht(Number((dep * a * 2n + b) / (b * 2n)))   // ปัดครึ่งขึ้น
}
// ตารางรายรอบบัญชี: [{ from, to, dep, accum, book }]
export function depreciationSchedule(a) {
  const fyStart = a.fyStart || 1, end = endOfLife(a.start, a.months), rows = []
  let prev = 0
  for (let [f, t] = fiscalYearOf(a.start, fyStart); f <= end; [f, t] = fiscalYearOf(addDays(t, 1), fyStart)) {
    const upto = t < end ? t : end, accum = depreciationAt(a, upto)
    rows.push({ from: f < a.start ? a.start : f, to: upto, dep: baht(satang(accum) - satang(prev)), accum, book: baht(satang(a.cost) - satang(accum)) })
    prev = accum
  }
  return rows
}

// ── จัดรูปตัวเลข/วันที่สำหรับแสดง ──
export const money = (n) => Number(n).toLocaleString("th-TH", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const TH_MONTHS = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."]
export const thaiDate = (s) => { const [y, m, d] = s.split("-").map(Number); return `${d} ${TH_MONTHS[m - 1]} ${y + 543}` }
export const thaiMonth = (period) => { const [y, m] = period.split("-").map(Number); return `${TH_MONTHS[m - 1]} ${y + 543}` }
