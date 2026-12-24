import { createRoot } from "react-dom/client"
import { Provider } from "react-redux"
import { BrowserRouter } from "react-router-dom"
import { MotionConfig } from "framer-motion"
import { store } from "./store/store"
import App from "./App"
import "./index.css"
createRoot(document.getElementById("root")).render(
  <Provider store={store}>
    <BrowserRouter>
      <MotionConfig reducedMotion="user">
        <App />
      </MotionConfig>
    </BrowserRouter>
  </Provider>,
)
