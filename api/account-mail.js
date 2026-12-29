import { neon } from '@neondatabase/serverless'
import { mailHandler } from '../server/mail.js'
const receive = mailHandler({
  base: process.env.NEON_AUTH_BASE_URL,
  key: process.env.RESEND_API_KEY,
  db: process.env.RACING_DATABASE_URL ? neon(process.env.RACING_DATABASE_URL) : null,
})
export function POST(request) {
  return receive(request)
}
