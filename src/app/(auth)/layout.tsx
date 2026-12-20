import { ThemeToggle } from "@/components/ThemeToggle";
import { Logo } from "@/components/Logo";
import { Storefront } from "./Storefront";

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <main className="grid min-h-dvh grid-rows-[auto_1fr] lg:grid-rows-1 bg-card lg:grid-cols-2">
      <aside className="shop-panel flex flex-col justify-between overflow-hidden px-6 py-7 text-white lg:p-14 xl:p-20">
        <div className="flex items-center justify-between"><Logo size={44} className="light-logo" /><ThemeToggle /></div>
        <div className="mx-auto hidden w-full max-w-lg py-10 lg:block">
          <h2 className="text-5xl leading-[1.08] font-semibold tracking-tight xl:text-6xl">
            Your shop,<br /><span className="text-amber-300">at a glance.</span>
          </h2>
          <Storefront />
        </div>
        <p className="hidden text-sm font-medium text-slate-200 lg:block">Koprice Enterprise · Esreso Ophilia, Ghana</p>
      </aside>
      <div className="mx-auto w-full max-w-[29rem] self-center px-6 py-10 sm:px-8">
        {children}
      </div>
    </main>
  );
}
