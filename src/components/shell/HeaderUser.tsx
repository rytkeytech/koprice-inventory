import { ThemeToggle } from "@/components/ThemeToggle";
import Link from "@/components/shell/ActionLink";
import { House, LogOut, Settings, Plus } from "lucide-react";
import { signOut } from "@/app/auth/actions";
import { getCurrentUser } from "@/lib/auth";

const iconButton =
  "flex size-10 items-center justify-center rounded-control text-slate-100 hover:bg-white/10 hover:text-orange-300";

// Right side of the header: who is logged in, plus quick links.
export async function HeaderUser({ variant }: { variant: "attendant" | "owner" }) {
  const user = await getCurrentUser();
  if (!user) return null;

  const firstName = user.fullName.split(" ")[0] || "Me";
  const isOwner = user.role === "owner";

  return (
    <div className="flex items-center gap-1">
      <span className={`mr-1 max-w-20 sm:max-w-32 truncate rounded-control bg-success-bg px-3 py-1 text-sm font-semibold text-brand ${isOwner ? "hidden sm:inline" : ""}`}>
        {firstName}
      </span>

      <ThemeToggle />
      {/* The owner can also use the selling screens; give a way back and forth. */}
      {isOwner && variant === "owner" && (
        <Link href="/owner/stock/new" aria-label="New product" className="mr-1 flex h-10 items-center gap-1.5 rounded-control bg-accent px-2 text-sm font-semibold text-slate-950">
          <Plus aria-hidden="true" className="size-4" /> New<span className="hidden min-[360px]:inline">product</span>
        </Link>
      )}
      {isOwner && variant === "attendant" && (
        <Link href="/owner" aria-label="Back to owner home" title="Owner home" className={iconButton}>
          <House aria-hidden="true" className="size-5" />
        </Link>
      )}
      {isOwner && (
        <Link href="/owner/settings" aria-label="Settings" title="Settings" className={iconButton+" max-sm:hidden"}>
          <Settings aria-hidden="true" className="size-5" />
        </Link>
      )}

      <form action={signOut}>
        <button type="submit" aria-label="Log out" title="Log out" className={iconButton}>
          <LogOut aria-hidden="true" className="size-5" />
        </button>
      </form>
    </div>
  );
}
