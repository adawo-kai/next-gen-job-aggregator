import type { Metadata } from "next";
import { Suspense } from "react";
import { VerifyEmail } from "@/components/auth/verify-email";

// the URL carries a one-time secret: never send it to third parties as a referrer
export const metadata: Metadata = { title: "Подтверждение почты", referrer: "no-referrer", robots: { index: false } };

export default function VerifyEmailPage() {
  return (
    <Suspense>
      <VerifyEmail />
    </Suspense>
  );
}
