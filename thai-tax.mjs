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

// ── จัดรูปตัวเลข/วันที่สำหรับแสดง ──
export const money = (n) => Number(n).toLocaleString("th-TH", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const TH_MONTHS = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."]
export const thaiDate = (s) => { const [y, m, d] = s.split("-").map(Number); return `${d} ${TH_MONTHS[m - 1]} ${y + 543}` }
export const thaiMonth = (period) => { const [y, m] = period.split("-").map(Number); return `${TH_MONTHS[m - 1]} ${y + 543}` }
