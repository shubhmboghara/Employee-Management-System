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
      '" style="color:#5c4cd9;text-decoration:underline;word-break:break-all">' +
      url +
      "</a>" +
      tail
    )
  })
const badgeStyles = {
  brand: { bg: "#eef2ff", color: "#4338ca", border: "#c7d2fe" },
  success: { bg: "#ecfdf5", color: "#047857", border: "#a7f3d0" },
  warning: { bg: "#fffbeb", color: "#b45309", border: "#fde68a" },
  danger: { bg: "#fff1f2", color: "#be123c", border: "#fecdd3" },
  neutral: { bg: "#f1f5f9", color: "#334155", border: "#e2e8f0" },
}
const detectCategory = (subject) => {
  const s = subject.toLowerCase()
  if (s.includes("salary") || s.includes("payroll")) return { label: "Payroll", tone: "success" }
  if (s.includes("verify") || s.includes("password") || s.includes("otp") || s.includes("reset"))
    return { label: "Security", tone: "brand" }
  if (s.includes("leave") || s.includes("balance")) return { label: "Leaves", tone: "warning" }
  if (s.includes("attendance") || s.includes("schedule") || s.includes("office") || s.includes("regularization"))
    return { label: "Attendance", tone: "brand" }
  if (s.includes("document")) return { label: "Documents", tone: "brand" }
  if (s.includes("task")) return { label: "Tasks", tone: "brand" }
  if (s.includes("holiday")) return { label: "Holiday", tone: "warning" }
  if (s.includes("promoted") || s.includes("admin") || s.includes("revoked"))
    return { label: "Access", tone: "warning" }
  if (s.includes("deactivated")) return { label: "Account", tone: "danger" }
  if (s.includes("activated") || s.includes("reactivated")) return { label: "Account", tone: "success" }
  return { label: "Workspace", tone: "neutral" }
}
const statusToneFor = (val) => {
  const v = String(val || "").trim().toLowerCase()
  if (["paid", "approved", "completed", "present", "active"].includes(v)) return badgeStyles.success
  if (["pending", "late", "half day", "in progress", "high", "medium"].includes(v))
    return badgeStyles.warning
  if (["rejected", "absent", "urgent", "overdue", "cancelled", "inactive"].includes(v))
    return badgeStyles.danger
  return null
}
const ctaLabelForUrl = (url, subject) => {
  const u = url.toLowerCase()
  const s = subject.toLowerCase()
  if (u.includes("/activate")) return "Activate account"
  if (s.includes("password reset") || s.includes("verify")) return "Open EMS"
  if (u.includes("3002") || u.includes("admin")) return "Open Admin Console"
  return "Open Employee Portal"
}
const renderDetailValue = (key, rawVal) => {
  const escaped = linkifyEscaped(escapeHtml(rawVal))
  const tone =
    ["status", "priority", "result"].includes(key.toLowerCase()) ? statusToneFor(rawVal) : null
  if (tone) {
    return (
      '<span style="display:inline-block;padding:3px 10px;border-radius:999px;font-size:12px;font-weight:700;background:' +
      tone.bg +
      ";color:" +
      tone.color +
      ";border:1px solid " +
      tone.border +
      '">' +
      escapeHtml(rawVal) +
      "</span>"
    )
  }
  return escaped
}
const parseKeyValueLines = (lines) => {
  const pairs = []
  for (const line of lines) {
    const m = line.match(/^([A-Za-z][A-Za-z0-9 /\-&()]{1,28}):\s+(.+)$/)
    if (!m || /^https?$/i.test(m[1])) return null
    pairs.push([m[1].trim(), m[2].trim()])
  }
  return pairs.length ? pairs : null
}
const renderRowsTable = (pairs, heading) => {
  const rowsHtml = pairs
    .map(([k, v], i) => {
      const border = i < pairs.length - 1 ? "border-bottom:1px solid #e2e8f0;" : ""
      return (
        "<tr>" +
        '<td style="padding:10px 14px;font-size:13px;color:#64748b;font-weight:500;vertical-align:top;' +
        border +
        '">' +
        escapeHtml(k) +
        "</td>" +
        '<td align="right" style="padding:10px 14px;font-size:13px;color:#0f172a;font-weight:600;vertical-align:top;text-align:right;font-variant-numeric:tabular-nums;' +
        border +
        '">' +
        renderDetailValue(k, v) +
        "</td>" +
        "</tr>"
      )
    })
    .join("")
  return (
    '<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:14px 0 18px;border-collapse:separate;border-spacing:0;background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden">' +
    (heading
      ? '<tr><td colspan="2" style="padding:9px 14px;background:#f1f5f9;border-bottom:1px solid #e2e8f0;font-size:11px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#475569">' +
        escapeHtml(heading) +
        "</td></tr>"
      : "") +
    rowsHtml +
    "</table>"
  )
}
export const renderEmailHtml = (subject, text, meta = {}) => {
  const rawTitle = String(subject || "EMS Notification").replace(/^EMS\s*•\s*/, "")
  const cleanTitle = rawTitle.replace(/\b(\d{4})-(0[1-9]|1[0-2])\b/g, (_m, y, m) =>
    new Date(Date.UTC(+y, +m - 1, 1)).toLocaleDateString("en-GB", {
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    }),
  )
  const title = escapeHtml(cleanTitle)
  const autoCat = detectCategory(cleanTitle)
  const pillLabel = meta.badge || autoCat.label
  const pillTone = badgeStyles[meta.tone || autoCat.tone] || badgeStyles.brand
  const otpMatch = meta.otp ? [null, String(meta.otp)] : text.match(/\bcode is (\d{6})\b/i)
  const urlMatch = !meta.cta ? text.match(/https?:\/\/[^\s<]+/) : null
  const ctaUrl = meta.cta?.url || (urlMatch ? urlMatch[0].replace(/[.,;:!?)]*$/, "") : "")
  const ctaLabel = meta.cta?.label || (ctaUrl ? ctaLabelForUrl(ctaUrl, cleanTitle) : "")
  const preheaderText = escapeHtml(
    String(meta.highlight?.label ? meta.highlight.label + ": " + meta.highlight.value : text)
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 120),
  )

  const blocksHtml = []
  const chunks = String(text || "")
    .split(/\n{2,}/)
    .map((chunk) => chunk.trim())
    .filter(Boolean)
  for (const chunk of chunks) {
    if (meta.skipBodyTables && /^([A-Za-z][A-Za-z0-9 /\-&()]{1,28}):\s+/.test(chunk)) continue
    const lines = chunk
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean)
      .map((l) =>
        ctaUrl
          ? l
              .replace(
                new RegExp(
                  "\\s*(?:Open|View details at|You can sign in(?: again)? at|Sign in(?: to the (?:Admin Console|Employee Portal))? at)\\s+" +
                    ctaUrl.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") +
                    "\\.?$",
                  "i",
                ),
                "",
              )
              .trim()
          : l,
      )
      .filter(Boolean)
    if (!lines.length) continue
    const allKv = parseKeyValueLines(lines)
    if (allKv && allKv.length >= 2) {
      blocksHtml.push(renderRowsTable(allKv))
      continue
    }
    const kvStart = lines.findIndex((line) => {
      const m = line.match(/^([A-Za-z][A-Za-z0-9 /\-&()]{1,28}):\s+(.+)$/)
      return m && !/^https?$/i.test(m[1])
    })
    if (kvStart > 0) {
      const lead = lines.slice(0, kvStart)
      const tail = parseKeyValueLines(lines.slice(kvStart))
      if (tail && tail.length >= 2) {
        blocksHtml.push(
          '<p style="margin:0 0 12px;color:#334155;font-size:14px;line-height:1.6">' +
            lead.map((l) => linkifyEscaped(escapeHtml(l))).join("<br>") +
            "</p>",
        )
        blocksHtml.push(renderRowsTable(tail))
        continue
      }
    }
    blocksHtml.push(
      '<p style="margin:0 0 14px;color:#334155;font-size:14px;line-height:1.65">' +
        lines.map((line) => linkifyEscaped(escapeHtml(line))).join("<br>") +
        "</p>",
    )
  }

  const otpBox = otpMatch
    ? '<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:18px 0 20px;border-collapse:separate;background:#f0efff;border:1px solid #c7d2fe;border-radius:12px">' +
      '<tr><td align="center" style="padding:20px 16px">' +
      '<div style="font-size:11px;font-weight:700;letter-spacing:0.12em;text-transform:uppercase;color:#4f46e5;margin-bottom:8px">Verification code</div>' +
      '<div style="font-family:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace;font-size:32px;font-weight:800;letter-spacing:0.28em;color:#1e1b4b;line-height:1.1">' +
      escapeHtml(otpMatch[1]) +
      "</div>" +
      '<div style="font-size:12px;color:#64748b;margin-top:10px">Valid for 10 minutes &middot; Do not share this code</div>' +
      "</td></tr></table>"
    : ""

  const highlightBox = meta.highlight
    ? '<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:16px 0 18px;border-collapse:separate;background:#f0efff;border:1px solid #d9d6fe;border-left:4px solid #6253da;border-radius:12px">' +
      '<tr><td style="padding:16px 18px">' +
      '<div style="font-size:11px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#5c4cd9">' +
      escapeHtml(meta.highlight.label) +
      "</div>" +
      '<div style="font-size:26px;font-weight:800;color:#191d31;margin-top:4px;font-variant-numeric:tabular-nums">' +
      escapeHtml(meta.highlight.value) +
      "</div>" +
      (meta.highlight.caption
        ? '<div style="font-size:12px;color:#64748b;margin-top:4px">' +
          escapeHtml(meta.highlight.caption) +
          "</div>"
        : "") +
      "</td></tr></table>"
    : ""

  const rowsBlock = meta.rows?.length ? renderRowsTable(meta.rows, meta.rowsTitle) : ""

  const attachmentBox = meta.attachmentLabel
    ? '<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:14px 0 6px;border-collapse:separate;background:#ecfdf5;border:1px solid #a7f3d0;border-radius:10px">' +
      '<tr><td style="padding:10px 14px;font-size:13px;color:#065f46;font-weight:600">' +
      "PDF attached: " +
      escapeHtml(meta.attachmentLabel) +
      "</td></tr></table>"
    : ""

  const ctaBox = ctaUrl
    ? '<table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin:20px 0 12px"><tr>' +
      '<td align="center" bgcolor="#6253da" style="border-radius:10px">' +
      '<a href="' +
      escapeHtml(ctaUrl) +
      '" style="display:inline-block;padding:12px 24px;font-size:14px;font-weight:700;color:#ffffff;text-decoration:none;border-radius:10px;background:#6253da">' +
      escapeHtml(ctaLabel) +
      " &rarr;</a></td></tr></table>" +
      '<p style="margin:0 0 6px;font-size:12px;color:#94a3b8;line-height:1.5;word-break:break-all">Button not working? Copy link: ' +
      '<a href="' +
      escapeHtml(ctaUrl) +
      '" style="color:#6253da;text-decoration:underline">' +
      escapeHtml(ctaUrl) +
      "</a></p>"
    : ""

  const footerNote =
    meta.footerNote || "This is an automated notification from Employee Management System (EMS)."

  return (
    '<!doctype html><html lang="en"><head><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width,initial-scale=1">' +
    "<title>" +
    title +
    "</title></head>" +
    '<body style="margin:0;padding:0;background:#f4f6fb;font-family:-apple-system,BlinkMacSystemFont,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#191d31">' +
    '<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent">' +
    preheaderText +
    "</div>" +
    '<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background:#f4f6fb;padding:32px 14px">' +
    '<tr><td align="center">' +
    '<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:580px;background:#ffffff;border:1px solid #e6e8ef;border-radius:16px;overflow:hidden;border-collapse:separate;box-shadow:0 10px 30px rgba(25,29,49,0.06)">' +
    '<tr><td style="background:#0f172a;padding:20px 28px;border-bottom:4px solid #6253da">' +
    '<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0"><tr>' +
    '<td width="42" valign="middle">' +
    '<div style="width:36px;height:36px;line-height:36px;text-align:center;background:#6253da;color:#ffffff;font-weight:800;font-size:13px;border-radius:9px;letter-spacing:0.02em">EMS</div>' +
    "</td>" +
    '<td valign="middle" style="padding-left:10px">' +
    '<div style="font-size:15px;font-weight:700;color:#ffffff;line-height:1.2">Employee Management System</div>' +
    '<div style="font-size:12px;color:#cbd5e1;margin-top:2px">Official Workspace Notification</div>' +
    "</td>" +
    '<td align="right" valign="middle">' +
    '<span style="display:inline-block;padding:4px 10px;border-radius:999px;font-size:11px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;background:' +
    pillTone.bg +
    ";color:" +
    pillTone.color +
    '">' +
    escapeHtml(pillLabel) +
    "</span>" +
    "</td></tr></table></td></tr>" +
    '<tr><td style="padding:28px 28px 22px">' +
    '<h1 style="margin:0 0 16px;font-size:21px;font-weight:800;color:#0f172a;line-height:1.3;letter-spacing:-0.02em">' +
    title +
    "</h1>" +
    otpBox +
    highlightBox +
    blocksHtml.join("") +
    rowsBlock +
    attachmentBox +
    ctaBox +
    "</td></tr>" +
    '<tr><td style="padding:16px 28px;background:#f8fafc;border-top:1px solid #e6e8ef">' +
    '<p style="margin:0 0 4px;font-size:12px;color:#64748b;line-height:1.5">' +
    escapeHtml(footerNote) +
    "</p>" +
    '<p style="margin:0;font-size:11px;color:#94a3b8">&copy; ' +
    new Date().getFullYear() +
    " Employee Management System (EMS) &middot; Time zone: Asia/Kolkata</p>" +
    "</td></tr></table></td></tr></table></body></html>"
  )
}
export const sendEmail = async (
  { to, bcc, subject, text, html, meta, attachments },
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
    html: html || renderEmailHtml(cleanSubject, cleanText, meta),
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
export const sendBulkEmail = async (
  recipients,
  { subject, text, meta, attachments },
  batchSize = 50,
) => {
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
      meta,
      attachments,
    })
    if (!res.sent) allSent = false
  }
  return { sent: allSent, batches }
}
export const inrText = (amount) => "INR " + Number(amount || 0).toLocaleString("en-IN")
