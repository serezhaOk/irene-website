import { env } from "./env";

interface Mail {
  to: string;
  subject: string;
  text: string;
}

/**
 * Sends a plain-text email through Resend. Without RESEND_API_KEY (local
 * development) the mail is printed to the log instead.
 */
export async function sendMail(mail: Mail) {
  if (!env.RESEND_API_KEY) {
    console.log(`[mail] to=${mail.to} subject=${mail.subject}\n${mail.text}`);
    return;
  }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: env.MAIL_FROM, to: [mail.to], subject: mail.subject, text: mail.text }),
  });
  if (!res.ok) console.error(`[mail] Resend failed: ${res.status} ${await res.text()}`);
}
