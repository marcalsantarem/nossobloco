import React from "react";

interface BrandLogoProps {
  compact?: boolean;
  subtitle?: string;
}

export function BrandLogo({ compact = false, subtitle }: BrandLogoProps) {
  return (
    <div className="flex items-center gap-2.5 select-none">
      <div
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-xs"
        aria-hidden="true"
      >
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <rect
            x="4"
            y="3"
            width="16"
            height="18"
            rx="3"
            stroke="currentColor"
            strokeWidth="1.8"
            className="text-[var(--text-primary)]"
          />
          <path
            d="M8.5 8.5H15.5"
            stroke="var(--accent)"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <path
            d="M8.5 12.5H15.5"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            className="text-[var(--text-secondary)]"
          />
          <path
            d="M8.5 16H12.5"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            className="text-[var(--text-muted)]"
          />
        </svg>
      </div>
      {!compact && (
        <div className="min-w-0 leading-tight">
          <p className="truncate text-[0.95rem] font-semibold tracking-tight text-[var(--text-primary)]">
            Nosso Bloco
          </p>
          {subtitle && (
            <p className="truncate text-xs text-[var(--text-muted)]">
              {subtitle}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
