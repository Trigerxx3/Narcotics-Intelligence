import { cn } from '@/lib/utils';

export function BrandMark({ className }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      fill="none"
      className={cn('h-8 w-8 shrink-0', className)}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="ni-accent" x1="8" y1="8" x2="56" y2="56" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#00FFDF" />
          <stop offset="100%" stopColor="#00B8A9" />
        </linearGradient>
        <linearGradient id="ni-fill" x1="32" y1="6" x2="32" y2="58" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#00FFDF" stopOpacity="0.16" />
          <stop offset="100%" stopColor="#00FFDF" stopOpacity="0.02" />
        </linearGradient>
      </defs>

      {/* Subtle hexagonal tactical body */}
      <polygon
        points="32,5 55,18 55,46 32,59 9,46 9,18"
        fill="url(#ni-fill)"
      />

      {/* Segmented tactical outer hex frame (signal notches) */}
      <path
        d="M22 10.6L32 5L42 10.6M55 24V40M42 53.4L32 59L22 53.4M9 40V24"
        stroke="url(#ni-accent)"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Corner telemetry brackets */}
      <path
        d="M49 14.5L55 18V20M55 44V46L49 49.5M15 49.5L9 46V44M9 20V18L15 14.5"
        stroke="#00FFDF"
        strokeOpacity="0.45"
        strokeWidth="2.2"
        strokeLinecap="round"
      />

      {/* Inner precision radar ring */}
      <circle
        cx="32"
        cy="32"
        r="14.5"
        stroke="#00FFDF"
        strokeOpacity="0.28"
        strokeWidth="1.8"
        strokeDasharray="4 4"
      />

      {/* Geometric signal-interception "N" node path */}
      <path
        d="M22.5 41.5V22.5L41.5 41.5V22.5"
        stroke="url(#ni-accent)"
        strokeWidth="3.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Active signal nodes */}
      <circle cx="22.5" cy="22.5" r="2.6" fill="#00FFDF" />
      <circle cx="41.5" cy="41.5" r="2.6" fill="#00FFDF" />
      <circle cx="32" cy="32" r="2.2" fill="#09090B" stroke="#00FFDF" strokeWidth="2" />
    </svg>
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <div className={cn('flex items-center gap-2.5 px-1 group/logo', className)}>
      <div className="relative flex items-center justify-center rounded-lg border border-primary/25 bg-background/90 p-1.5 shadow-[0_0_18px_rgba(0,255,223,0.12)] transition-colors group-hover/logo:border-primary/50">
        <BrandMark className="h-7 w-7" />
      </div>
      <div className="overflow-hidden leading-tight">
        <span className="block text-sm font-semibold tracking-tight text-foreground whitespace-nowrap group-data-[collapsible=icon]:-translate-x-12 transition-transform duration-300">
          Narcotics <span className="text-primary">Intel</span>
        </span>
        <span className="block text-[10px] font-mono uppercase tracking-[0.18em] text-muted-foreground whitespace-nowrap group-data-[collapsible=icon]:-translate-x-12 transition-transform duration-300">
          OSINT · Threat Ops
        </span>
      </div>
    </div>
  );
}
