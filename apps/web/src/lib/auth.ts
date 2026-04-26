import type { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";

const AUTH_USER = process.env.AUTH_USER ?? "";
const AUTH_PASSWORD_HASH = process.env.AUTH_PASSWORD_HASH ?? "";

export const authOptions: NextAuthOptions = {
  session: { strategy: "jwt", maxAge: 60 * 60 * 24 * 7 },
  pages: { signIn: "/login" },
  providers: [
    CredentialsProvider({
      name: "Credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(creds) {
        if (!creds?.email || !creds?.password) return null;
        if (!AUTH_USER || !AUTH_PASSWORD_HASH) {
          throw new Error("AUTH_USER / AUTH_PASSWORD_HASH not configured");
        }
        if (creds.email.toLowerCase() !== AUTH_USER.toLowerCase()) return null;
        const ok = await bcrypt.compare(creds.password, AUTH_PASSWORD_HASH);
        if (!ok) return null;
        return { id: "owner", email: AUTH_USER };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) token.email = user.email;
      return token;
    },
    async session({ session, token }) {
      if (token.email) session.user = { email: token.email as string };
      return session;
    },
  },
};
