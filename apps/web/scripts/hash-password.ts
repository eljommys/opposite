import bcrypt from "bcryptjs";

const pwd = process.argv[2];
if (!pwd) {
  console.error("Usage: tsx scripts/hash-password.ts <password>");
  process.exit(1);
}
const hash = await bcrypt.hash(pwd, 12);
// Escape $ for Next.js dotenv-expand which treats $VAR as variable reference.
const escaped = hash.replace(/\$/g, "\\$");
console.log(escaped);
console.error(
  "\nPaste in .env as: AUTH_PASSWORD_HASH=" + escaped + "\n(backslashes are required)",
);
