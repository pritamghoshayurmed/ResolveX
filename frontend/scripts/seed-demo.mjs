// Creates the local demo account (demo@resolvex.ai / demo1234) used by the dev login page.
// Usage: npm run seed:demo  [API_BASE=http://localhost:8000]
const base = (process.env.API_BASE ?? "http://localhost:8000").replace(/\/+$/, "")
const body = {
  full_name: "Demo Owner",
  email: "demo@resolvex.ai",
  password: "demo1234",
  organization_name: "ResolveX Demo",
  industry: "AI Customer Support",
}
const res = await fetch(`${base}/v1/auth/signup`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(body),
})
if (res.ok) {
  console.log(`Created ${body.email} in workspace "${body.organization_name}".`)
} else {
  const data = await res.json().catch(() => ({}))
  if (data?.error?.code === "email_taken") console.log(`${body.email} already exists - nothing to do.`)
  else {
    console.error(`Seeding failed (${res.status}):`, data?.error?.message ?? res.statusText)
    process.exit(1)
  }
}
