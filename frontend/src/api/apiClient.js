import axios from "axios"
import NProgress from "nprogress"
import "nprogress/nprogress.css"
import { API_BASE_URL } from "../config/api"
NProgress.configure({
  showSpinner: false,
  barSelector: ".bar",
  template: '<div class="bar" role="progressbar" aria-label="Processing request"><div class="peg"></div></div>',
})
const client = axios.create({
  baseURL: API_BASE_URL + "/api",
  withCredentials: true,
  headers: { "X-EMS": "1" },
})
let accessToken, refreshing, accountId, activeRequests = 0
export const parseErrorMessage = (error) => error.response?.data?.message || error.message
export const refresh = () => {
  if (!refreshing)
    refreshing = client
      .post("/auth/employee/refresh-token")
      .then(({ data }) => {
        if (accountId && accountId !== data.data.user._id) {
          location.replace("/")
          const changed = Error("Account changed")
          changed.accountChanged = true
          throw changed
        }
        accountId = data.data.user._id
        accessToken = data.data.accessToken
        return data.data.user
      })
      .finally(() => (refreshing = null))
  return refreshing
}
export const apiRequest = async (url, method = "GET", data) => {
  const trackProgress = url !== "/dashboard"
  if (trackProgress && activeRequests++ === 0) NProgress.start()
  const send = () =>
    client({
      url,
      method,
      data,
      headers: accessToken ? { Authorization: "Bearer " + accessToken } : {},
    })
  try {
    let response
    try {
      response = await send()
    } catch (error) {
      const skipRefresh = url.startsWith("/auth/") && url !== "/auth/change-password"
      if (error.response?.status !== 401 || skipRefresh) throw error
      try {
        await refresh()
      } catch (refreshError) {
        const status = refreshError?.response?.status
        if (!refreshError?.accountChanged && (status === 401 || status === 403))
          location.replace("/login")
        throw refreshError?.accountChanged ? refreshError : error
      }
      response = await send()
    }
    const result = response.data.data
    if (result?.accessToken) accessToken = result.accessToken
    if (result?.user?._id) accountId = result.user._id
    if (url.endsWith("/logout")) {
      accessToken = undefined
      accountId = undefined
    }
    return result
  } catch (error) {
    const err = Error(parseErrorMessage(error))
    err.status = error.response?.status ?? error.status
    throw err
  } finally {
    if (trackProgress && --activeRequests <= 0) {
      activeRequests = 0
      NProgress.done()
    }
  }
}
export const resource = (path) => ({
  list: () => apiRequest(path),
  create: (data) => apiRequest(path, "POST", data),
  update: (id, data) => apiRequest(path + "/" + id, "PATCH", data),
  remove: (id) => apiRequest(path + "/" + id, "DELETE"),
})
