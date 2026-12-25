import app from "./src/app.js"
import connectDB from "./src/config/db.js"
const { ACCESS_TOKEN_SECRET: a, REFRESH_TOKEN_SECRET: b, PORT } = process.env
if (!a || !b || a === b || Math.min(a.length, b.length) < 32)
  throw Error("Set two distinct secrets of 32+ characters")
await connectDB()
if (!process.env.VERCEL) app.listen(PORT || 7800, () => console.info("EMS API ready"))
export default app
