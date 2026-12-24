import "dotenv/config"
import express from "express"
import cors from "cors"
import cookieParser from "cookie-parser"
import authRoutes from "./routes/auth.route.js"
import routes from "./routes/index.js"
import ApiError from "./utils/ApiError.js"
const app = express()
app.disable("x-powered-by")
if (
  process.env.NODE_ENV === "production" &&
  (!process.env.SMTP_URL ||
    !process.env.MAIL_FROM ||
    !process.env.corsOrigin?.split(",").every((url) => url.startsWith("https://")))
)
  throw Error("Production requires SMTP, MAIL_FROM and HTTPS origins")
const origins = process.env.corsOrigin.split(",")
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
  res.set("Cache-Control", "no-store")
  if (req.method !== "GET" && req.get("X-EMS") !== "1")
    return next(new ApiError(403, "Missing request header"))
  next()
})
app.use(express.json({ limit: "64kb" }), cookieParser())
app.use("/api/auth", authRoutes)
app.use("/api", routes)
app.use((req, res, next) => next(new ApiError(404, "Route unavailable")))
app.use((error, req, res, next) => {
  const duplicate = error.code === 11000
  const invalid = ["ValidationError", "CastError", "MulterError", "SyntaxError"].includes(
    error.name,
  )
  const status = duplicate ? 409 : invalid ? 400 : error.statusCode || 500
  const message = duplicate
    ? "Record already exists"
    : invalid
      ? "Invalid field or file size"
      : error instanceof ApiError
        ? error.message
        : "Unable to process request"
  if (status === 500) console.error(error.name, error.code)
  res.status(status).json({ success: false, statusCode: status, message })
})
export default app
