import type { Metadata } from "next";
import { Suspense } from "react";
import { LoginForm } from "./LoginForm";

export const metadata: Metadata = { title: "Log in" };

export default function LoginPage() {
  return (
    <>
      <h1 className="text-4xl font-bold tracking-tight">Welcome back</h1>
      <p className="mt-2 mb-8 text-muted">Log in to manage sales and inventory.</p>
      {/* LoginForm reads ?error= from the URL, which needs a Suspense boundary. */}
      <Suspense>
        <LoginForm />
      </Suspense>
    </>
  );
}
