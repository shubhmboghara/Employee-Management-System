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
const escapeHtml = (value) =>
  String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;")
const linkifyEscaped = (escaped) =>
  escaped.replace(/https?:\/\/[^\s<]+/g, (raw) => {
    const match = raw.match(/^(.*?)([.,;:!?)]*)$/)
    const url = match ? match[1] : raw
    const tail = match ? match[2] : ""
    return (
      '<a href="' +
      url +
      '" style="color:#4f46e5;text-decoration:underline;word-break:break-all">' +
      url +
      "</a>" +
      tail
    )
  })
const renderEmailHtml = (subject, text) => {
  const title = escapeHtml(subject.replace(/^EMS\s*•\s*/, ""))
  const otpMatch = text.match(/\bcode is (\d{6})\b/i)
  const blocks = text
    .split(/\n{2,}/)
    .map((chunk) => chunk.trim())
    .filter(Boolean)
    .map((chunk) => {
      const lines = chunk
        .split("\n")
        .map((line) => linkifyEscaped(escapeHtml(line)))
        .join("<br>")
      return '<p style="margin:0 0 12px;color:#1f2937;font-size:14px;line-height:1.6">' + lines + "</p>"
    })
    .join("")
  const otpBox = otpMatch
    ? '<div style="margin:18px 0;padding:14px;border-radius:10px;background:#eef2ff;border:1px solid #c7d2fe;text-align:center">' +
      '<div style="font-size:11px;font-weight:600;letter-spacing:0.08em;text-transform:uppercase;color:#4338ca;margin-bottom:4px">Verification code</div>' +
      '<div style="font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:28px;font-weight:700;letter-spacing:0.25em;color:#1e1b4b">' +
      otpMatch[1] +
      "</div></div>"
    : ""
  return (
    '<!doctype html><html><body style="margin:0;padding:28px 16px;background:#f1f5f9;font-family:-apple-system,BlinkMacSystemFont,Segoe UI,Roboto,sans-serif">' +
    '<div style="max-width:580px;margin:0 auto;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e2e8f0;box-shadow:0 10px 25px rgba(15,23,42,0.06)">' +
    '<div style="background:linear-gradient(135deg,#0f172a 0%,#1e1b4b 100%);padding:22px 28px;color:#ffffff">' +
    '<div style="font-size:18px;font-weight:700;letter-spacing:0.03em">EMS &middot; Employee Management System</div>' +
    '<div style="font-size:12px;color:#c7d2fe;margin-top:4px">Official Workspace Notification</div>' +
    "</div>" +
    '<div style="padding:28px">' +
    '<h1 style="margin:0 0 16px;font-size:20px;font-weight:700;color:#0f172a;line-height:1.3">' +
    title +
    "</h1>" +
    otpBox +
    blocks +
    "</div>" +
    '<div style="padding:16px 28px;background:#f8fafc;border-top:1px solid #e2e8f0;font-size:12px;color:#64748b;display:flex;justify-content:space-between">' +
    "<span>&copy; " + new Date().getFullYear() + " Employee Management System (EMS)</span>" +
    "</div></div></body></html>"
  )
}
export const sendEmail = async (
  { to, bcc, subject, text, html, attachments },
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
    html: html || renderEmailHtml(cleanSubject, cleanText),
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
