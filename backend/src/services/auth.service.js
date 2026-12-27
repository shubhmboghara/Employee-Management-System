import { audit } from "./audit.service.js"
import bcrypt from "bcrypt"
import jwt from "jsonwebtoken"
import { randomInt, randomUUID, createHmac, timingSafeEqual } from "node:crypto"
import { User, OTP } from "../models/index.js"
import { canAccessEmployeePortal } from "../middleware/auth.middleware.js"
import { check } from "../utils/check.js"
import { transaction } from "../config/db.js"
import { appUrlForRole, sendEmail } from "./mail.service.js"
const env = process.env
const validPassword = (password) =>
  typeof password === "string" &&
  /^(?=.*[A-Za-z])(?=.*\d).{8,}$/.test(password) &&
  Buffer.byteLength(password) <= 72
export const hashPassword = async (password) => {
  check(validPassword(password), "Use 8–72 bytes including letters and numbers")
  return bcrypt.hash(password, 12)
}
const digest = (value) => createHmac("sha256", env.REFRESH_TOKEN_SECRET).update(value).digest("hex")
const sameDigest = (a, b) => {
  const bufA = Buffer.from(String(a || ""), "utf8")
  const bufB = Buffer.from(String(b || ""), "utf8")
  return bufA.length === bufB.length && timingSafeEqual(bufA, bufB)
}
let dummyHash
export const sendCode = async (user) => {
  const code = String(randomInt(100000, 1000000))
  await OTP.findOneAndUpdate(
    { employee: user._id },
    { digest: digest(code), attempts: 0, expiresAt: new Date(Date.now() + 600000) },
    { upsert: true },
  )
  const baseUrl = appUrlForRole(user.role)
  const path = user.role === "Admin" || user.verified ? "/login" : "/activate"
  const text =
    "Your EMS " +
    (user.verified ? "password reset" : "account activation") +
    " code is " +
    code +
    ". Valid for 10 minutes. Open " +
    baseUrl +
    path
  await sendEmail(
    {
      to: user.email,
      subject: "EMS • Verify your email",
      text,
      meta: {
        badge: user.verified ? "Password Reset" : "Activation",
        tone: "brand",
        otp: code,
        cta: {
          label: user.verified ? "Reset password" : "Activate account",
          url: baseUrl + path,
        },
        footerNote: "If you did not request this code, you can safely ignore this email.",
      },
    },
    { strict: true },
  )
}
export const forgotService = async ({ email }) => {
  const user = await User.findOne({ email, active: true })
  if (user) await sendCode(user)
}
export const resetService = async ({ email, password, otp }) => {
  check(validPassword(password), "Use 8–72 bytes including letters and numbers")
  const invalid = "Invalid or expired code"
  check(/^\d{6}$/.test(otp), invalid)
  const user = await User.findOne({ email, active: true })
  check(user, invalid)
  const entry = await OTP.findOneAndUpdate(
    { employee: user.id, expiresAt: { $gt: new Date() }, attempts: { $lt: 5 } },
    { $inc: { attempts: 1 } },
  )
  check(entry && sameDigest(entry.digest, digest(String(otp))), invalid)
  const hashed = await hashPassword(password)
  const wasVerified = user.verified
  await transaction(async () => {
    check(
      await OTP.findOneAndDelete({
        _id: entry.id,
        digest: entry.digest,
        expiresAt: { $gt: new Date() },
      }),
      invalid,
    )
    await User.updateOne(
      { _id: user.id },
      { password: hashed, verified: true, session: null, employeeSession: null },
    )
    if (!wasVerified) await audit(user, user.id, "career", "Account activated")
  })
  await sendEmail({
    to: user.email,
    subject: wasVerified ? "EMS • Password reset successful" : "EMS • Account activated",
    text:
      "Hi " +
      user.name +
      ",\n\n" +
      (wasVerified
        ? "Your EMS password was just reset. All previous sessions have been signed out. If you did not do this, contact your administrator immediately."
        : "Your EMS account is now activated. You can sign in at " + appUrlForRole(user.role) + "/login."),
  })
}
const tokens = async (user, previous, portal = user.role === "Admin" ? "admin" : "employee") => {
  const session = randomUUID()
  const field = portal === "employee" ? "employeeSession" : "session"
  const updated = await User.findOneAndUpdate(
    { _id: user.id, active: true, verified: true, role: user.role, ...previous },
    { [field]: session },
    { returnDocument: "after" },
  )
  check(updated, "Session expired", 401)
  const claims = { _id: user.id, session, portal }
  return {
    user: updated,
    portal,
    accessToken: jwt.sign(claims, env.ACCESS_TOKEN_SECRET, { expiresIn: "15m", algorithm: "HS256" }),
    refreshToken: jwt.sign(claims, env.REFRESH_TOKEN_SECRET, { expiresIn: "7d", algorithm: "HS256" }),
  }
}
export const loginUserService = async ({ email, password }, role) => {
  const user = await User.findOne({ email, active: true, verified: true }).select("+password")
  if (!user) {
    if (!dummyHash) dummyHash = await bcrypt.hash("dummy-timing-guard-1", 12)
    await bcrypt.compare(String(password || ""), dummyHash)
    check(false, "Check credentials or activate your account", 401)
  }
  check(
    typeof password === "string" && (await bcrypt.compare(password, user.password)),
    "Check credentials or activate your account",
    401,
  )
  const allowed =
    !role || (role === "Admin" ? user.role === "Admin" : canAccessEmployeePortal(user))
  check(
    allowed,
    role === "Admin" ? "Admin access required" : "Use the Admin console to sign in",
    403,
  )
  const portal = role ? role.toLowerCase() : user.role === "Admin" ? "admin" : "employee"
  return tokens(user, { password: user.password }, portal)
}
export const verifyService = async (token, refresh = false, role) => {
  let claims
  try {
    claims = jwt.verify(token, refresh ? env.REFRESH_TOKEN_SECRET : env.ACCESS_TOKEN_SECRET, {
      algorithms: ["HS256"],
    })
  } catch {
    check(false, "Sign in required", 401)
  }
  const portal = claims.portal === "employee" ? "employee" : claims.portal === "admin" ? "admin" : null
  if (role && portal && portal !== role.toLowerCase()) check(false, "Sign in required", 401)
  const field = portal === "employee" ? "employeeSession" : "session"
  const user = await User.findOne({
    _id: claims._id,
    [field]: claims.session,
    active: true,
    verified: true,
  })
  check(user, "Session expired", 401)
  const resolvedPortal = portal || (user.role === "Admin" ? "admin" : "employee")
  const allowed =
    !role ||
    (role === "Admin"
      ? user.role === "Admin" && resolvedPortal === "admin"
      : canAccessEmployeePortal(user) && resolvedPortal === "employee")
  check(
    allowed,
    role === "Admin" ? "Admin access required" : "Use the Admin console to sign in",
    403,
  )
  if (refresh) return tokens(user, { [field]: claims.session }, resolvedPortal)
  user.portal = resolvedPortal
  return user
}
export const logoutService = async (body, user) => {
  const field = user.portal === "employee" ? "employeeSession" : "session"
  await User.updateOne({ _id: user.id }, { [field]: null })
}
export const changeService = async ({ currentPassword, password }, user) => {
  const account = await User.findById(user.id).select("+password +session +employeeSession")
  check(account?.password, "Account unavailable", 401)
  check(
    typeof currentPassword === "string" &&
      (await bcrypt.compare(currentPassword, account.password)),
    "Incorrect password",
  )
  const hashed = await hashPassword(password)
  const field = user.portal === "employee" ? "employeeSession" : "session"
  await transaction(async () => {
    const updated = await User.updateOne(
      { _id: user.id, active: true, verified: true, [field]: account[field] },
      { password: hashed, session: null, employeeSession: null },
    )
    check(updated.matchedCount, "Session expired", 401)
    await OTP.deleteMany({ employee: user.id })
  })
  await sendEmail({
    to: account.email,
    subject: "EMS • Password changed",
    text:
      "Hi " +
      account.name +
      ",\n\nYour EMS password was just changed and all active sessions have been signed out. If you did not do this, reset your password and contact your administrator immediately.",
  })
}
