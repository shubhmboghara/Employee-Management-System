import ApiError from "./ApiError.js"
export const check = (condition, message = "Invalid input", status = 400) => {
  if (!condition) throw new ApiError(status, message)
}
export const found = (value) => {
  check(value, "Record unavailable", 404)
  return value
}
export const pick = (body, keys) =>
  Object.fromEntries(
    keys
      .split(" ")
      .filter((k) => Object.hasOwn(body, k))
      .map((k) => [k, body[k]]),
  )
