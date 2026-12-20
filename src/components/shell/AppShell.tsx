import PageLoading from "./PageLoading";
import { Suspense } from "react";
import { Logo } from "@/components/Logo";
import { getCurrentUser, requireRole } from "@/lib/auth";
import { AppNav, NavList } from "./AppNav";
import { HeaderUser } from "./HeaderUser";

type AppShellProps = {
  variant: "attendant" | "owner";
  children: React.ReactNode;
};

// Page frame shared by attendant and owner screens:
// header with logo + user, page content, and the main navigation.
export function AppShell({ variant, children }: AppShellProps) {
  return (
    <div className="flex min-h-dvh flex-col md:pl-24 lg:pl-56">
      <header className={variant === "owner" ? "sticky top-0 z-30 bg-[#073e34] text-white [&_.text-muted]:text-white [&_.text-muted:hover]:text-brand" : "sticky top-0 z-30 border-b border-line bg-card"}>
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 lg:justify-between lg:px-8">
          <Logo size={34} wordmarkClassName="hidden min-[440px]:flex" className={variant === "owner" ? "light-logo shrink-0 lg:hidden" : "shrink-0 lg:hidden"} />
          <span className="hidden items-center gap-3 text-sm font-semibold lg:flex"><span className="h-5 w-1 rounded-full bg-accent" />{variant === "owner" ? "Owner dashboard" : "Sales counter"}</span>
          <Suspense fallback={<div className="h-10 w-28" />}>
            <HeaderUser variant={variant} />
          </Suspense>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-4 pb-28 md:pb-8 lg:px-8 lg:pt-6">
        <Suspense fallback={<PageLoading />}>
          <RoleGate required={variant === "owner" ? "owner" : "staff"}>{children}</RoleGate>
        </Suspense>
      </main>

      <Suspense fallback={<NavList variant={variant} pathname={null} />}>
        <RoleNav variant={variant} />
      </Suspense>
    </div>
  );
}

// Only renders the page once the user's role is confirmed.
async function RoleGate({
  required,
  children,
}: {
  required: "staff" | "owner";
  children: React.ReactNode;
}) {
  await requireRole(required);
  return children;
}


async function RoleNav({ variant }: Pick<AppShellProps, "variant">) {
  const user = await getCurrentUser();
  return <AppNav variant={user?.role === "owner" ? "owner" : variant} />;
}
