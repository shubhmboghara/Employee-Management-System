import { Navigate } from "react-router-dom"
export default function ProtectedRoute({ allowed, children }) {
  return allowed ? children : <Navigate to="/" replace />
}
