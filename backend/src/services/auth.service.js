import bcrypt from "bcrypt"
import jwt from "jsonwebtoken"
import nodemailer from "nodemailer"
import { randomInt, randomUUID, createHmac } from "node:crypto"
import { User, OTP } from "../models/index.js"
import { check } from "../utils/check.js"
import { transaction } from "../config/db.js"
const env = process.env
export const hashPassword = async (password) => {
  check(
    typeof password === "string" &&
      /^(?=.*[A-Za-z])(?=.*\d).{8,}$/.test(password) &&
      Buffer.byteLength(password) <= 72,
    "Use 8–72 bytes including letters and numbers",
  )
  return bcrypt.hash(password, 12)
}
const digest = (value) => createHmac("sha256", env.REFRESH_TOKEN_SECRET).update(value).digest("hex")
export const sendCode = async (user) => {
  const code = String(randomInt(100000, 1000000))
  await OTP.findOneAndUpdate(
    { employee: user._id },
    { digest: digest(code), attempts: 0, expiresAt: new Date(Date.now() + 600000) },
    { upsert: true },
  )
  const text =
    "Your Grove " +
    (user.verified ? "password reset" : "account activation") +
    " code is " +
    code +
    ". Valid for 10 minutes. Open " +
    env.corsOrigin.split(",")[0] +
    "/activate"
  if (!env.SMTP_URL && env.NODE_ENV === "development") {
    console.info(user.email, text)
    return
  }
  check(env.SMTP_URL && env.MAIL_FROM, "Mail delivery unavailable", 503)
  try {
    await nodemailer
      .createTransport(env.SMTP_URL)
      .sendMail({ from: env.MAIL_FROM, to: user.email, subject: "Grove • Verify your email", text })
  } catch {
    check(false, "Mail delivery failed. Request a new code after checking SMTP.", 503)
  }
}
export const forgotService = async ({ email }) => {
  const user = await User.findOne({ email, active: true })
  if (user) await sendCode(user)
}
export const resetService = async ({ email, password, otp }) => {
  const user = await User.findOne({ email, active: true })
  const invalid = "Invalid or expired code"
  check(user && /^\d{6}$/.test(otp), invalid)
  const entry = await OTP.findOneAndUpdate(
    { employee: user.id, expiresAt: { $gt: new Date() }, attempts: { $lt: 5 } },
    { $inc: { attempts: 1 } },
  )
  check(entry && entry.digest === digest(String(otp)), invalid)
  const hashed = await hashPassword(password)
  await transaction(async () => {
    check(
      await OTP.findOneAndDelete({
        _id: entry.id,
        digest: entry.digest,
        expiresAt: { $gt: new Date() },
      }),
      invalid,
    )
    await User.updateOne({ _id: user.id }, { password: hashed, verified: true, session: null })
  })
}
const tokens = async (user, previous) => {
  const session = randomUUID()
  const updated = await User.findOneAndUpdate(
    { _id: user.id, active: true, ...previous },
    { session },
    { returnDocument: "after" },
  )
  check(updated, "Session expired", 401)
  const claims = { _id: user.id, session }
  return {
    user: updated,
    accessToken: jwt.sign(claims, env.ACCESS_TOKEN_SECRET, { expiresIn: "15m" }),
    refreshToken: jwt.sign(claims, env.REFRESH_TOKEN_SECRET, { expiresIn: "7d" }),
  }
}
export const loginUserService = async ({ email, password }, role) => {
  const user = await User.findOne({ email, active: true, verified: true }).select("+password")
  check(
    user && typeof password === "string" && (await bcrypt.compare(password, user.password)),
    "Check credentials or activate your account",
    401,
  )
  check(
    !role || user.role === role,
    role === "Admin"
      ? "Admin access required"
      : "Use the Admin console to sign in",
    403,
  )
  return tokens(user, { password: user.password })
}
export const verifyService = async (token, refresh = false, role) => {
  let claims
  try {
    claims = jwt.verify(token, refresh ? env.REFRESH_TOKEN_SECRET : env.ACCESS_TOKEN_SECRET)
  } catch {
    check(false, "Sign in required", 401)
  }
  const user = await User.findOne({
    _id: claims._id,
    session: claims.session,
    active: true,
    verified: true,
  })
  check(user, "Session expired", 401)
  check(
    !role || user.role === role,
    role === "Admin"
      ? "Admin access required"
      : "Use the Admin console to sign in",
    403,
  )
  return refresh ? tokens(user, { session: claims.session }) : user
}
export const logoutService = async (body, user) => {
  await User.updateOne({ _id: user.id }, { session: null })
}
export const changeService = async ({ currentPassword, password }, user) => {
  const account = await User.findById(user.id).select("+password")
  check(
    typeof currentPassword === "string" &&
      (await bcrypt.compare(currentPassword, account.password)),
    "Incorrect password",
  )
  await User.updateOne({ _id: user.id }, { password: await hashPassword(password), session: null })
  await OTP.deleteMany({ employee: user.id })
}
