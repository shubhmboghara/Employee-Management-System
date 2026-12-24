import "dotenv/config"
import mongoose from "mongoose"
mongoose.set("transactionAsyncLocalStorage", true)
export const transaction = (fn) => mongoose.connection.transaction(fn)
export default async function connectDB() {
  await mongoose.connect(process.env.mongoDb)
  for (const model of Object.values(mongoose.models)) await model.init()
}
