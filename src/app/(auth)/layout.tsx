import { Logo } from "@/components/Logo";

// Centered card used by login, sign-up and password screens.
export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-lg flex-col justify-center gap-8 px-4 py-10 sm:px-6">
      <div className="flex justify-center">
        <Logo size={56} />
      </div>
      <div className="rounded-card border border-line bg-card p-6 sm:p-10">{children}</div>
    </main>
  );
}
