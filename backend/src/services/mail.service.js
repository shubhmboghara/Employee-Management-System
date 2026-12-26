import nodemailer from "nodemailer"
import { check } from "../utils/check.js"
const env = process.env
let transporter
const mailClient = () => {
  if (!transporter)
    transporter = nodemailer.createTransport(env.SMTP_URL, {
      pool: true,
      connectionTimeout: 4000,
      greetingTimeout: 4000,
      socketTimeout: 8000,
    })
  return transporter
}
export const resetMailClient = () => {
  transporter?.close?.()
  transporter = null
}
export const appUrlForRole = (role) => {
  const list = (env.corsOrigin || "")
    .split(",")
    .map((u) => u.trim())
    .filter(Boolean)
  const adminUrl =
    list.find((u) => u.includes("3002") || u.includes("admin")) || list[1] || list[0] || ""
  const empUrl =
    list.find((u) => u.includes("3001") || (!u.includes("3002") && !u.includes("admin"))) ||
    list[0] ||
    ""
  return role === "Admin" ? adminUrl : empUrl
}
export const sendEmail = async (
  { to, bcc, subject, text, attachments },
  { strict = false } = {},
) => {
  const toList = (Array.isArray(to) ? to : to ? [to] : [])
    .map((e) => String(e || "").trim())
    .filter(Boolean)
  const bccList = (Array.isArray(bcc) ? bcc : bcc ? [bcc] : [])
    .map((e) => String(e || "").trim())
    .filter(Boolean)
  if (!toList.length && !bccList.length) return { sent: false, skipped: true }
  const cleanSubject = String(subject || "EMS Notification")
    .replace(/[\r\n]+/g, " ")
    .slice(0, 200)
  const cleanText = String(text || "")
  const recipientLog = [...toList, ...bccList].join(",")
  if (!env.SMTP_URL && env.NODE_ENV === "development") {
    console.info(recipientLog, cleanText)
    return { sent: true, logged: true }
  }
  if (!env.SMTP_URL || !env.MAIL_FROM) {
    if (strict) check(false, "Mail delivery unavailable", 503)
    return { sent: false }
  }
  const message = {
    from: env.MAIL_FROM,
    subject: cleanSubject,
    text: cleanText,
    ...(toList.length ? { to: toList } : {}),
    ...(bccList.length ? { bcc: bccList } : {}),
    ...(attachments?.length ? { attachments } : {}),
  }
  try {
    await mailClient().sendMail(message)
    return { sent: true }
  } catch (error) {
    resetMailClient()
    if (strict)
      check(false, "Mail delivery failed. Request a new code after checking SMTP.", 503)
    console.warn("Mail delivery failed:", cleanSubject, error?.message || error)
    return { sent: false }
  }
}
export const sendBulkEmail = async (recipients, { subject, text, attachments }, batchSize = 50) => {
  const unique = [...new Set(recipients.map((e) => String(e || "").trim().toLowerCase()).filter(Boolean))]
  if (!unique.length) return { sent: false, batches: 0 }
  let allSent = true
  let batches = 0
  for (let i = 0; i < unique.length; i += batchSize) {
    batches++
    const res = await sendEmail({
      ...(env.MAIL_FROM ? { to: env.MAIL_FROM } : {}),
      bcc: unique.slice(i, i + batchSize),
      subject,
      text,
      attachments,
    })
    if (!res.sent) allSent = false
  }
  return { sent: allSent, batches }
}
export const inrText = (amount) => "INR " + Number(amount || 0).toLocaleString("en-IN")
