"use client";

import * as React from "react";
import { useTransition } from "react";
import { useRouter } from "@/i18n/navigation";
import { LogOut } from "lucide-react";
import { signOut } from "@/lib/admin/actions";

export const SignOutButton = React.forwardRef<HTMLButtonElement, { label: string; className?: string; iconOnly?: boolean } & React.ButtonHTMLAttributes<HTMLButtonElement>>(function SignOutButton({ label, className, iconOnly, ...rest }, ref) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <button
      {...rest}
      ref={ref}
      type="button"
      aria-label={iconOnly ? label : undefined}
      // Even if the request fails (offline / server down) we still leave: the proxy sends signed-out users to login.
      onClick={() => start(async () => { try { await signOut(); } catch { /* leave anyway */ } router.push("/admin/login"); router.refresh(); })}
      disabled={pending}
      className={className}
    >
      <LogOut className="size-[18px]" />{!iconOnly && label}
    </button>
  );
});
