"use client";

import Link, { useLinkStatus } from "next/link";
import type { ComponentProps } from "react";

function Pending() {
  const { pending } = useLinkStatus();
  return pending ? <span role="status" className="link-pending"><span className="sr-only">Loading</span></span> : null;
}

export default function ActionLink({ children, ...props }: ComponentProps<typeof Link>) {
  return <Link {...props}>{children}<Pending /></Link>;
}
