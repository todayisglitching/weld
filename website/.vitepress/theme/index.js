import DefaultTheme from "vitepress/theme"
import JobListDemo from "./JobListDemo.vue"
import "./style.css"

export default {
  extends: DefaultTheme,
  enhanceApp({ app }) {
    app.component("JobListDemo", JobListDemo)
  },
}
