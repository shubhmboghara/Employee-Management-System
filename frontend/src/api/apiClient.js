import axios from "axios"
import NProgress from "nprogress"
import "nprogress/nprogress.css"
import { API_BASE_URL } from "../config/api"
NProgress.configure({ showSpinner: false })
const client = axios.create({
  baseURL: API_BASE_URL + "/api",
  withCredentials: true,
  headers: { "X-EMS": "1" },
})
let accessToken, refreshing, accountId
export const parseErrorMessage = (error) => error.response?.data?.message || error.message
export const refresh = () => {
  if (!refreshing)
    refreshing = client
      .post("/auth/employee/refresh-token")
      .then(({ data }) => {
        if (accountId && accountId !== data.data.user._id) {
          location.replace("/")
          throw Error("Account changed")
        }
        accountId = data.data.user._id
        accessToken = data.data.accessToken
        return data.data.user
      })
      .finally(() => (refreshing = null))
  return refreshing
}
export const apiRequest = async (url, method = "GET", data) => {
  NProgress.start()
  const send = () =>
    client({ url, method, data, headers: { Authorization: "Bearer " + accessToken } })
  try {
    let response
    try {
      response = await send()
    } catch (error) {
      if (error.response?.status !== 401 || url === "/auth/employee/login") throw error
      try {
        await refresh()
      } catch {
        location.replace("/login")
        throw error
      }
      response = await send()
    }
    const result = response.data.data
    if (result?.accessToken) accessToken = result.accessToken
    return result
  } catch (error) {
    throw Error(parseErrorMessage(error))
  } finally {
    NProgress.done()
  }
}
export const resource = (path) => ({
  list: () => apiRequest(path),
  create: (data) => apiRequest(path, "POST", data),
  update: (id, data) => apiRequest(path + "/" + id, "PATCH", data),
  remove: (id) => apiRequest(path + "/" + id, "DELETE"),
})
