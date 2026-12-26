import "dotenv/config"
import express from "express"
import cors from "cors"
import cookieParser from "cookie-parser"
import authRoutes from "./routes/auth.route.js"
import routes from "./routes/index.js"
import ApiError from "./utils/ApiError.js"
const app = express()
app.disable("x-powered-by")
if (process.env.TRUST_PROXY !== undefined && process.env.TRUST_PROXY !== "") {
  const raw = process.env.TRUST_PROXY.trim().toLowerCase()
  app.set(
    "trust proxy",
    raw === "true"
      ? true
      : raw === "false"
        ? false
        : /^\d+$/.test(raw)
          ? Number(raw)
          : process.env.TRUST_PROXY.trim(),
  )
}
const origins = (process.env.corsOrigin || "")
  .split(",")
  .map((url) => url.trim())
  .filter(Boolean)
if (
  process.env.NODE_ENV === "production" &&
  (!process.env.SMTP_URL ||
    !process.env.MAIL_FROM ||
    !origins.length ||
    !origins.every((url) => url.startsWith("https://")))
)
  throw Error("Production requires SMTP, MAIL_FROM and HTTPS origins")
app.use(
  cors({
    credentials: true,
    origin: (origin, done) =>
      origin && !origins.includes(origin)
        ? done(new ApiError(403, "Origin blocked"))
        : done(null, true),
  }),
)
app.use((req, res, next) => {
  res.set({
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "strict-origin-when-cross-origin",
  })
  if (!["GET", "HEAD"].includes(req.method) && req.get("X-EMS") !== "1")
    return next(new ApiError(403, "Missing request header"))
  next()
})
app.use(express.json({ limit: "64kb" }), cookieParser())
app.get("/", (req, res) =>
  res.json({
    success: true,
    name: "EMS API",
    status: "ok",
    version: "1.0.0",
    timestamp: new Date().toISOString(),
  }),
)
app.get(["/health", "/api/health"], (req, res) =>
  res.json({ status: "ok", version: "1.0.0", timestamp: new Date().toISOString() }),
)
app.use("/api/auth", authRoutes)
app.use("/api", routes)
app.use((req, res, next) => next(new ApiError(404, "Route unavailable")))
app.use((error, req, res, next) => {
  const duplicate = error.code === 11000
  const parseError = error.name === "SyntaxError" && error.type === "entity.parse.failed"
  const tooLarge = error.type === "entity.too.large" || error.status === 413
  const invalid =
    parseError || ["ValidationError", "CastError", "MulterError"].includes(error.name)
  const status = duplicate ? 409 : tooLarge ? 413 : invalid ? 400 : error.statusCode || 500
  const message = duplicate
    ? "Record already exists"
    : tooLarge
      ? "Request payload too large"
      : invalid
        ? "Invalid field or file size"
        : error instanceof ApiError
          ? error.message
          : "Unable to process request"
  if (status === 500) console.error(req.method, req.path, error.name, error.code, error.message)
  res.status(status).json({ success: false, statusCode: status, message })
})
export default app
