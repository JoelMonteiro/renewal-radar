import type { ReactNode } from "react";
import type { RiskLevel } from "@/lib/types";

export function cn(...classes: (string | false | null | undefined)[]) {
  return classes.filter(Boolean).join(" ");
}

const RISK_STYLES: Record<RiskLevel, string> = {
  Alto: "bg-red-100 text-red-800 ring-red-200",
  Médio: "bg-amber-100 text-amber-800 ring-amber-200",
  Baixo: "bg-emerald-100 text-emerald-800 ring-emerald-200",
};

export function RiskBadge({ level, score }: { level: RiskLevel; score?: number }) {
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold ring-1", RISK_STYLES[level])}>
      {level}
      {score !== undefined && <span className="font-normal opacity-70">{score}</span>}
    </span>
  );
}

export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("rounded-xl border border-slate-200 bg-white p-4 shadow-sm", className)}>{children}</div>;
}

export function Button({
  children,
  onClick,
  disabled,
  variant = "primary",
  type = "button",
  className,
}: {
  children: ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  variant?: "primary" | "secondary" | "ghost";
  type?: "button" | "submit";
  className?: string;
}) {
  const styles = {
    primary: "bg-teal-600 text-white hover:bg-teal-700 disabled:bg-teal-300",
    secondary: "bg-white text-slate-800 ring-1 ring-slate-300 hover:bg-slate-50 disabled:text-slate-400",
    ghost: "text-slate-600 hover:bg-slate-100 disabled:text-slate-300",
  }[variant];
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={cn("inline-flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition disabled:cursor-not-allowed", styles, className)}
    >
      {children}
    </button>
  );
}

export function LinkButton({ href, children, newTab, onClick }: { href: string; children: ReactNode; newTab?: boolean; onClick?: () => void }) {
  return (
    <a
      href={href}
      onClick={onClick}
      {...(newTab ? { target: "_blank", rel: "noreferrer" } : {})}
      className="inline-flex items-center justify-center gap-2 rounded-lg bg-teal-600 px-3 py-2 text-sm font-medium text-white transition hover:bg-teal-700"
    >
      {children}
    </a>
  );
}

export function Spinner() {
  return <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" aria-hidden />;
}

export function ErrorNote({ message }: { message: string | null }) {
  if (!message) return null;
  return <p className="rounded-lg bg-red-50 p-3 text-sm text-red-800 ring-1 ring-red-200">{message}</p>;
}
