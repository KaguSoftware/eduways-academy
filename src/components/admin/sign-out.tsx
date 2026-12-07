"use client";

import { useTransition } from "react";
import { useRouter } from "@/i18n/navigation";
import { LogOut } from "lucide-react";
import { signOut } from "@/lib/admin/actions";

export function SignOutButton({ label, className }: { label: string; className?: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      // Even if the request fails (offline / server down) we still leave: the proxy sends signed-out users to login.
      onClick={() => start(async () => { try { await signOut(); } catch { /* leave anyway */ } router.push("/admin/login"); router.refresh(); })}
      disabled={pending}
      className={className}
    >
      <LogOut className="size-[18px]" />{label}
    </button>
  );
}
