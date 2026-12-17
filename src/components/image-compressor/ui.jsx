import {
  Loader2, CheckCircle2, ShieldCheck, AlertTriangle, AlertCircle, CircleDashed,
  Clock3, Info, X, Check, Upload, Settings2, Zap, Lock,
} from "lucide-react";
import { formatBytes, clamp } from "../../utils/imageCompressionUtils";

export const cx = (...classes) => classes.filter(Boolean).join(" ");

export const TONES = {
  stone: "bg-stone-100 text-stone-700 border-stone-200",
  lab: "bg-lab-50 text-lab-700 border-lab-200",
  dye: "bg-dye-50 text-dye-700 border-dye-200",
  emerald: "bg-emerald-50 text-emerald-700 border-emerald-200",
  amber: "bg-amber-50 text-amber-800 border-amber-200",
  rose: "bg-rose-50 text-rose-700 border-rose-200",
  sky: "bg-sky-50 text-sky-700 border-sky-200",
};

export function Card({ className = "", children, ...rest }) {
  return (
    <div className={cx("rounded-2xl border border-stone-200/90 bg-white shadow-card", className)} {...rest}>
      {children}
    </div>
  );
}

export function SectionHead({ icon: Icon, title, sub, right }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <div className="flex min-w-0 items-center gap-3">
        {Icon && (
          <span className="grid size-9 shrink-0 place-items-center rounded-xl border border-lab-100 bg-linear-to-br from-lab-50 to-dye-50 text-lab-700">
            <Icon size={17} strokeWidth={2.2} />
          </span>
        )}
        <div className="min-w-0">
          <h2 className="font-display font-semibold leading-tight text-stone-900">{title}</h2>
          {sub && <p className="truncate text-xs text-stone-500">{sub}</p>}
        </div>
      </div>
      {right}
    </div>
  );
}

export function Chip({ children, tone = "stone", className = "" }) {
  return (
    <span className={cx("inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2 py-0.5 text-[11px] font-medium", TONES[tone], className)}>
      {children}
    </span>
  );
}

const STATUS_MAP = {
  reading: { icon: Loader2, spin: true, label: "Reading", tone: "stone" },
  ready: { icon: CircleDashed, spin: false, label: "Ready", tone: "sky" },
  queued: { icon: Clock3, spin: false, label: "Queued", tone: "stone" },
  encoding: { icon: Loader2, spin: true, label: "Encoding", tone: "lab" },
  done: { icon: CheckCircle2, spin: false, label: "Done", tone: "emerald" },
  kept: { icon: ShieldCheck, spin: false, label: "Kept", tone: "amber" },
  fallback: { icon: AlertTriangle, spin: false, label: "Failed", tone: "rose" },
};

export function StatusChip({ status, full = false }) {
  const s = STATUS_MAP[status] || STATUS_MAP.ready;
  const Icon = s.icon;
  return (
    <Chip tone={s.tone}>
      <Icon size={12} className={s.spin ? "animate-spin" : ""} />
      <span className={full ? "" : "hidden sm:inline"}>{s.label}</span>
    </Chip>
  );
}

export function LockedChip() {
  return (
    <Chip tone="amber">
      <Lock size={11} /> protected
    </Chip>
  );
}

export function Stat({ icon: Icon, label, value, sub, tone = "stone" }) {
  const iconTone = {
    stone: "text-stone-400", lab: "text-lab-500", dye: "text-dye-500",
    emerald: "text-emerald-500", amber: "text-amber-500", sky: "text-sky-500", rose: "text-rose-500",
  }[tone];
  return (
    <div className="rounded-xl border border-stone-200/80 bg-stone-50/60 p-3 transition-colors hover:border-lab-200">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-stone-500">{label}</span>
        {Icon && <Icon size={14} className={iconTone} />}
      </div>
      <div className="mt-1 font-mono text-base font-semibold leading-tight text-stone-900 sm:text-lg">{value}</div>
      {sub && <div className="mt-0.5 text-[11px] text-stone-500">{sub}</div>}
    </div>
  );
}

export function Toggle({ checked, onChange, disabled, label, hint }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className="group flex w-full items-center justify-between gap-3 text-left disabled:cursor-not-allowed disabled:opacity-50"
    >
      <span className="min-w-0">
        <span className="block text-sm font-medium text-stone-800">{label}</span>
        {hint && <span className="block text-xs text-stone-500">{hint}</span>}
      </span>
      <span className={cx("relative h-6 w-11 shrink-0 rounded-full transition-colors duration-200", checked ? "bg-lab-600" : "bg-stone-300 group-hover:bg-stone-400")}>
        <span className={cx("absolute left-0.5 top-0.5 size-5 rounded-full bg-white shadow transition-transform duration-200", checked && "translate-x-5")} />
      </span>
    </button>
  );
}

export function Bar({ percent, shimmer = false, className = "" }) {
  const p = clamp(percent || 0, 0, 100);
  return (
    <div className={cx("relative h-2 overflow-hidden rounded-full bg-stone-200/80", className)}>
      <div
        className="relative h-full rounded-full bg-linear-to-r from-lab-500 via-sky-500 to-dye-500 transition-[width] duration-500 ease-out"
        style={{ width: `${p}%` }}
      >
        {shimmer && <span className="anim-shimmer absolute inset-y-0 w-1/3 bg-linear-to-r from-transparent via-white/60 to-transparent" />}
      </div>
    </div>
  );
}

export function SizeRunway({ originalBytes, targetBytes, currentBytes, achieved, running }) {
  const max = Math.max(originalBytes, currentBytes, targetBytes, 1) * 1.04;
  const curPct = clamp((currentBytes / max) * 100, 0, 100);
  const tgtPct = clamp((targetBytes / max) * 100, 0.5, 96);
  const over = currentBytes > targetBytes;
  return (
    <div className="pt-6">
      <div className="relative h-4 rounded-full bg-stone-200/80">
        <div
          className={cx(
            "absolute inset-y-0 left-0 overflow-hidden rounded-full transition-[width] duration-700 ease-out",
            achieved ? "bg-linear-to-r from-emerald-500 to-emerald-400" : "bg-linear-to-r from-lab-500 via-sky-500 to-dye-500"
          )}
          style={{ width: `${curPct}%` }}
        >
          {running && <span className="anim-shimmer absolute inset-y-0 w-1/3 bg-linear-to-r from-transparent via-white/60 to-transparent" />}
        </div>
        <div className="absolute -top-1.5 h-7 w-[3px] rounded-full bg-stone-900" style={{ left: `${tgtPct}%` }}>
          <span
            className="absolute -top-5 whitespace-nowrap font-mono text-[10px] font-semibold tracking-wider text-stone-700"
            style={tgtPct > 80 ? { right: 0 } : { left: "50%", transform: "translateX(-50%)" }}
          >
            TARGET
          </span>
        </div>
      </div>
      <div className="mt-2 flex items-center justify-between font-mono text-[11px] text-stone-500">
        <span>0 B</span>
        <span className={cx("font-semibold", over ? "text-rose-600" : "text-emerald-600")}>
          {running ? "output so far" : "output"} {formatBytes(currentBytes)}
        </span>
        <span>original {formatBytes(originalBytes)}</span>
      </div>
    </div>
  );
}

export function IconBtn({ icon: Icon, label, onClick, disabled, tone = "stone", className = "" }) {
  const tones = {
    stone: "text-stone-500 hover:text-lab-700 hover:bg-lab-50",
    rose: "text-stone-500 hover:text-rose-600 hover:bg-rose-50",
    lab: "text-lab-600 hover:text-lab-800 hover:bg-lab-50",
    amber: "text-amber-600 hover:text-amber-800 hover:bg-amber-50",
  };
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className={cx(
        "grid size-8 shrink-0 place-items-center rounded-lg transition-all duration-150 active:scale-90 disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:bg-transparent",
        tones[tone],
        className
      )}
    >
      <Icon size={16} strokeWidth={2.1} />
    </button>
  );
}

export function ProgressRing({ percent, state = "running", doneCount, total }) {
  const stroke = 12;
  const r = (100 - stroke) / 2;
  const c = 2 * Math.PI * r;
  const p = clamp(percent, 0, 100);
  const done = state === "done";
  const cancelled = state === "cancelled";
  const stops = done ? ["#10b981", "#34d399", "#6ee7b7"] : cancelled ? ["#f59e0b", "#fbbf24", "#fde68a"] : ["#14a3c2", "#2563eb", "#d926a9"];
  return (
    <div className={cx("relative size-[176px] sm:size-[196px]", done && "anim-glow")}>
      <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90">
        <defs>
          <linearGradient id="pp-ring" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor={stops[0]} />
            <stop offset="0.55" stopColor={stops[1]} />
            <stop offset="1" stopColor={stops[2]} />
          </linearGradient>
        </defs>
        <circle cx="50" cy="50" r={r} fill="none" stroke="#e7e5e4" strokeWidth={stroke} />
        <circle
          cx="50" cy="50" r={r} fill="none" stroke="url(#pp-ring)" strokeWidth={stroke}
          strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - p / 100)}
          className="transition-[stroke-dashoffset] duration-500 ease-out"
        />
      </svg>
      {state === "running" && <div className="pp-ring-shine absolute inset-0 rounded-full" />}
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        {done && (
          <span className="anim-pop grid size-9 place-items-center rounded-full bg-emerald-500 text-white shadow-lift">
            <Check size={20} strokeWidth={3} />
          </span>
        )}
        <span className={cx("font-mono font-bold tracking-tight text-stone-900", done ? "text-3xl" : "text-4xl")}>
          {Math.round(p)}
          <span className="text-xl text-stone-400">%</span>
        </span>
        <span className="mt-0.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-stone-500">
          {done ? "complete" : cancelled ? "cancelled" : `${doneCount}/${total} files`}
        </span>
      </div>
    </div>
  );
}

const STEPS = [
  { key: "upload", label: "Upload", icon: Upload },
  { key: "configure", label: "Configure", icon: Settings2 },
  { key: "process", label: "Compress", icon: Zap },
];

export function Stepper({ step, itemsCount, running, onNavigate }) {
  const idx = STEPS.findIndex((s) => s.key === step);
  const canNav = (key, i) => {
    if (running) return false;
    if (key === "process") return false;
    if (key === "configure") return itemsCount > 0;
    return i !== idx;
  };
  return (
    <nav aria-label="Workflow steps" className="mx-auto flex w-full max-w-xl items-center gap-2 sm:gap-3">
      {STEPS.map((s, i) => {
        const Icon = s.icon;
        const passed = i < idx;
        const active = i === idx;
        const clickable = canNav(s.key, i);
        return (
          <div key={s.key} className={cx("flex items-center gap-2 sm:gap-3", i > 0 && "flex-1")}>
            {i > 0 && (
              <div className="relative h-0.5 flex-1 overflow-hidden rounded-full bg-stone-200">
                <div
                  className="absolute inset-y-0 left-0 rounded-full bg-linear-to-r from-lab-500 to-dye-500 transition-[width] duration-500"
                  style={{ width: passed || active ? "100%" : "0%" }}
                />
              </div>
            )}
            <button
              type="button"
              disabled={!clickable}
              onClick={() => clickable && onNavigate(s.key)}
              aria-current={active ? "step" : undefined}
              className={cx(
                "group flex items-center gap-2 rounded-full py-1 pl-1 pr-2.5 transition-all duration-200",
                clickable && "hover:bg-lab-50 active:scale-95",
                !clickable && !active && "cursor-default"
              )}
            >
              <span
                className={cx(
                  "relative grid size-8 shrink-0 place-items-center rounded-full text-white transition-all duration-300",
                  passed && "bg-emerald-500",
                  active && "anim-pulse-ring bg-linear-to-br from-lab-900 to-blue-600 shadow-lift",
                  !passed && !active && "border border-stone-300 bg-white text-stone-400"
                )}
              >
                {passed ? <Check size={15} strokeWidth={3} /> : <Icon size={15} strokeWidth={2.4} />}
              </span>
              <span className={cx("hidden text-xs font-semibold sm:block", active ? "text-stone-900" : passed ? "text-emerald-700" : "text-stone-400")}>
                {s.label}
              </span>
            </button>
          </div>
        );
      })}
    </nav>
  );
}

const TOAST_STYLE = {
  success: { icon: CheckCircle2, border: "border-l-emerald-500", text: "text-emerald-600" },
  error: { icon: AlertCircle, border: "border-l-rose-500", text: "text-rose-600" },
  warning: { icon: AlertTriangle, border: "border-l-amber-500", text: "text-amber-600" },
  info: { icon: Info, border: "border-l-sky-500", text: "text-sky-600" },
};

export function ToastStack({ toasts, onDismiss }) {
  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-24 z-[70] flex flex-col items-center gap-2 px-4 sm:bottom-6 sm:left-auto sm:right-4 sm:items-end"
    >
      {toasts.map((t) => {
        const s = TOAST_STYLE[t.type] || TOAST_STYLE.info;
        const Icon = s.icon;
        return (
          <div
            key={t.id}
            role="status"
            className={cx(
              "anim-rise pointer-events-auto flex w-full max-w-sm items-start gap-2.5 rounded-xl border border-stone-200 border-l-4 bg-white/95 px-3.5 py-3 shadow-card backdrop-blur",
              s.border
            )}
          >
            <Icon size={17} className={cx("mt-0.5 shrink-0", s.text)} />
            <p className="flex-1 text-sm leading-snug text-stone-700">{t.message}</p>
            {t.action && (
              <button
                type="button"
                onClick={() => {
                  t.action.onClick();
                  onDismiss(t.id, { skipExpire: true });
                }}
                className="shrink-0 rounded-lg border border-lab-300 bg-lab-50 px-2.5 py-1 text-xs font-bold text-lab-700 transition-all hover:bg-lab-100 active:scale-95"
              >
                {t.action.label}
              </button>
            )}
            <button
              type="button"
              aria-label="Dismiss notification"
              onClick={() => onDismiss(t.id)}
              className="grid size-6 shrink-0 place-items-center rounded-md text-stone-400 transition-colors hover:bg-stone-100 hover:text-stone-700"
            >
              <X size={13} />
            </button>
          </div>
        );
      })}
    </div>
  );
}