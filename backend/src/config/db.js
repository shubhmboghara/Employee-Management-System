import "dotenv/config"
import mongoose from "mongoose"
mongoose.set("transactionAsyncLocalStorage", true)
export const transaction = (fn) => mongoose.connection.transaction(fn)
let connecting
export default async function connectDB() {
  if (mongoose.connection.readyState === 1) return
  if (!connecting) {
    mongoose.connection.on("error", (err) => console.error("MongoDB error:", err.message))
    connecting = mongoose
      .connect(process.env.mongoDb)
      .then(async () => {
        for (const model of Object.values(mongoose.models)) await model.init()
      })
      .catch((err) => {
        connecting = null
        throw err
      })
  }
  await connecting
}
