// Emails the forms on nicolehernandez.co to INBOX, with reply-to set to the sender.
// Lives in the site's own Supabase project (urzzppzbcpusosxzmgsw). KEY is a Resend sending key for nicolehernandez.co.
// Deploy: supabase functions deploy site-forms --no-verify-jwt
const INBOX = "inquiries@nicolehernandez.co";
const FROM = "nicolehernandez.co <site@nicolehernandez.co>";
const KEY = Deno.env.get("UPATED_RESEND_API_KEY") ?? Deno.env.get("RESEND_API_KEY"); // first name is spelled as saved

// Each form: its email subject, the fields it may send (in order) and the ones it must.
type Form = { subject: (d: Record<string, string>) => string; fields: Record<string, string>; need: string[] };
const FORMS: Record<string, Form> = {
  contact: { subject: d => `${d.inquiry_type || "Inquiry"} from ${d.name}`, need: ["name", "email", "message"],
    fields: { inquiry_type: "Type", name: "Name", email: "Email", organization: "Organization", event_date: "Event date", message: "Message" } },
  shop: { subject: () => "Shop list: new sign-up", need: ["email"], fields: { email: "Email" } },
  letter: { subject: d => `Isla Reimagined: ${d.name} ${d.how || "wrote a letter"}`, need: ["name", "email"],
    fields: { name: "Name", email: "Email", phone: "Phone", consent_to_updates: "Wants updates", layer_chosen: "Layer chosen", how: "What they did" } },
  tea: { subject: () => "Isla Reimagined: tea sign-up", need: ["email"], fields: { email: "Email", city: "City" } },
};

const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return reply({ ok: false, error: "POST only" }, 405);
  // deno-lint-ignore no-explicit-any
  let raw: any;
  try { raw = await req.json(); } catch { return reply({ ok: false, error: "Bad request" }, 400); }
  if (!raw || typeof raw !== "object") return reply({ ok: false, error: "Bad request" }, 400);
  if (raw.company) return reply({ ok: true }); // a bot filled the hidden field
  const form = Object.hasOwn(FORMS, String(raw.form)) ? FORMS[String(raw.form)] : null;
  if (!form || !raw.fields || typeof raw.fields !== "object") return reply({ ok: false, error: "Unknown form" }, 400);

  const d: Record<string, string> = {};
  for (const k of Object.keys(form.fields)) {
    const v = String(raw.fields[k] ?? "").trim();
    d[k] = k === "message" ? v.slice(0, 4000) : v.replace(/[\r\n]+/g, " ").slice(0, 160);
  }
  if (form.need.some(k => !d[k]) || !/^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$/.test(d.email)) return reply({ ok: false, error: "Missing or invalid fields" }, 422);

  const text = Object.entries(form.fields).filter(([k]) => d[k]).map(([k, label]) => k === "message" ? `\n${d[k]}\n` : `${label}: ${d[k]}`).join("\n") + "\n\nSent from nicolehernandez.co. Reply to this email to write back to them.";
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: FROM, to: [INBOX], reply_to: d.email, subject: form.subject(d), text }),
  });
  if (!res.ok) { console.error("Resend", res.status, await res.text()); return reply({ ok: false, error: "Not sent" }, 502); }
  return reply({ ok: true });
});
