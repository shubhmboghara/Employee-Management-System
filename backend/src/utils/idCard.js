import PDFDocument from "pdfkit"
import { fileURLToPath } from "node:url"

const ink = "#171724"
const violet = "#5946d4"

export function renderIdCard(member, company, photo) {
  // ISO ID-1 wallet size in millimetres, drawn on a 380-unit grid.
  const mm = 72 / 25.4
  const pdf = new PDFDocument({ size: [85.6 * mm, 53.98 * mm], margin: 0 })
  const chunks = []
  const result = new Promise((resolve, reject) => {
    pdf.on("data", chunk => chunks.push(chunk))
    pdf.on("error", reject)
    pdf.on("end", () => resolve(Buffer.concat(chunks).toString("base64")))
  })
  for (const weight of [400, 700]) {
    pdf.registerFont(String(weight), fileURLToPath(new URL(`../fonts/DM-${weight}.ttf`, import.meta.url)))
  }
  pdf.scale(pdf.page.width / 380)
  function line(value, x, y, width, size, color = ink, weight = 700) {
    const label = String(value).trim().replace(/\s+/g, " ")
    pdf.font(String(weight)).fontSize(size).fillColor(color)
    while (size > 10 && pdf.widthOfString(label) > width) pdf.fontSize(--size)
    pdf.text(label, x, y, { width, height: pdf.currentLineHeight(true) + 1, ellipsis: true })
  }

  pdf.rect(0, 0, 380, 240).fill("#ffffff")
  pdf.rect(0, 0, 380, 49).fill(ink)
  pdf.save().translate(15, 12).scale(0.8).lineWidth(4.5)
  pdf.path("M4 28V15a12 12 0 0 1 24 0v13M11 28V15a5 5 0 0 1 10 0v13").stroke("#ada3ff")
  pdf.circle(16, 24, 3).fill("#ada3ff").restore()
  line(company.company, 47, 12, 204, 18, "#ffffff")
  line("EMPLOYEE CARD", 269, 17, 100, 11, "#ddd9ff")

  pdf.save().roundedRect(18, 66, 108, 108, 10).clip()
  pdf.image(photo, 18, 66, { cover: [108, 108], align: "center", valign: "center" })
  pdf.restore()
  line(member.name, 143, 63, 221, 22)
  line(member.designation?.name || "Employee", 143, 94, 221, 15, violet)
  line(member.department?.name || "Unassigned", 143, 116, 221, 14, "#475064", 400)
  pdf.roundedRect(143, 145, 221, 29, 6).fill("#f0eeff")
  line("STAFF ID", 153, 152, 60, 11, violet)
  line(member.employeeId, 219, 148, 137, 16)
  pdf.rect(18, 190, 346, 1).fill("#dedfe9")
  line("CONTACT", 18, 202, 75, 10, violet)
  line(company.contactEmail || member.email, 18, 216, 235, 12, ink, 400)
  line("JOINED", 267, 202, 90, 10, violet)
  line(new Date(member.joiningDate).toLocaleDateString("en-GB", {
    day: "2-digit", month: "short", year: "numeric", timeZone: "Asia/Kolkata"
  }), 267, 216, 100, 12)
  pdf.end()
  return result
}
