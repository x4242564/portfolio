import { Hono } from "hono"
import auth from './routes/auth.ts'

const app = new Hono<{ Bindings : Env }>()

app.get("/api/health", async (c) => {
  await c.env.DB.prepare("SELECT 1").first()
  return c.json({"ok" : true})
})

app.route('/api/auth', auth)

export default app
