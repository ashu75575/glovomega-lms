import type { Metadata } from "next";
import { LoginClient } from "./login-client";

export const metadata: Metadata = {
  title: "Sign in · Glovomega LMS",
};

export default function LoginPage() {
  return <LoginClient />;
}
