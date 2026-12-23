import Image from "next/image";
import Link from "next/link";
import {
  ArrowRightIcon,
  BellIcon,
  BrandMark,
  CheckCircleIcon,
  CpuIcon,
  RadioIcon,
  SendIcon,
  ShieldIcon,
} from "@/components/icons";
import { ThemeSwitcher } from "@/components/theme-provider";

const STEPS = [
  {
    icon: <SendIcon className="h-5 w-5" />,
    title: "CR reports in seconds",
    text: "Pick the issue category, room or lab, and priority from any phone — with an optional photo.",
  },
  {
    icon: <CpuIcon className="h-5 w-5" />,
    title: "Desk device alerts",
    text: "The ESP32 on the Principal's desk lights up, beeps for urgent faults, and shows room details on its LCD.",
  },
  {
    icon: <BellIcon className="h-5 w-5" />,
    title: "Principal acknowledges",
    text: "A single press of ACK marks the issue Seen. The live dashboard tracks notes until resolution.",
  },
  {
    icon: <CheckCircleIcon className="h-5 w-5" />,
    title: "CR sees it live",
    text: "Real-time status updates stream automatically: Sent → Seen → In progress → Resolved.",
  },
];

const LED_STATES = [
  { color: "#10b981", label: "Green LED", detail: "All clear — no waiting issues" },
  { color: "#3b82f6", label: "Blue blink · 2 short beeps", detail: "New normal issue reported" },
  { color: "#ef4444", label: "Red fast blink · 3 long beeps", detail: "Urgent safety issue awaiting ACK" },
];

export default function Home() {
  return (
    <div className="campus-hero-bg relative min-h-screen overflow-x-clip text-ink">
      <div className="campus-grid-bg pointer-events-none fixed inset-0 -z-0 opacity-45" aria-hidden />

      <header
        className="sticky top-0 z-20 border-b border-line/80 backdrop-blur-xl"
        style={{ background: "var(--header-bg)" }}
      >
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-5 py-3.5">
          <Link href="/" className="flex items-center gap-2.5">
            <BrandMark />
            <div className="leading-tight">
              <span className="block text-base font-bold tracking-tight text-ink">Campus 360</span>
              <span className="hidden text-[11px] font-medium text-ink-subtle sm:block">Smart digital campus</span>
            </div>
          </Link>

          <div className="flex items-center gap-2.5">
            <ThemeSwitcher />
            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 rounded-xl bg-accent px-4 py-2 text-sm font-semibold text-accent-fg shadow-xs transition hover:bg-accent-hover"
            >
              Sign in
              <ArrowRightIcon className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </header>

      <main className="relative z-10 mx-auto max-w-6xl px-5 pb-16 pt-12 sm:pt-16">
        {/* Hero */}
        <section className="grid items-center gap-10 lg:grid-cols-[1.08fr_1fr] lg:gap-12">
          <div className="animate-fade-up space-y-6">
            <span className="inline-flex items-center gap-2 rounded-full border border-line bg-surface/90 px-3.5 py-1.5 text-xs font-semibold text-accent-ink shadow-xs">
              <span className="h-2 w-2 animate-pulse rounded-full" style={{ background: "var(--tone-emerald-solid)" }} />
              Real-time IoT Campus Escalation
            </span>

            <h1 className="text-4xl font-extrabold leading-[1.08] tracking-tight text-ink sm:text-5xl lg:text-[3.35rem]">
              Classroom problems reach the Principal&apos;s desk{" "}
              <span className="text-accent">in seconds.</span>
            </h1>

            <p className="max-w-xl text-base leading-relaxed text-ink-muted sm:text-lg">
              Electrical faults, broken projectors, absent teachers — Class Representatives report them from any phone,
              and an ESP32 desk device alerts the Principal instantly with LCD, LED, and buzzer feedback.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                href="/login"
                className="shadow-accent-pop inline-flex items-center gap-2 rounded-xl bg-accent px-6 py-3 text-sm font-semibold text-accent-fg transition hover:bg-accent-hover active:scale-[0.99]"
              >
                Open Campus 360
                <ArrowRightIcon className="h-4 w-4" />
              </Link>
              <a
                href="#hardware"
                className="inline-flex items-center gap-2 rounded-xl border border-line-strong bg-surface px-5 py-3 text-sm font-semibold text-ink-muted shadow-xs transition hover:bg-surface-hover hover:text-ink"
              >
                <CpuIcon className="h-4 w-4" />
                See desk device
              </a>
            </div>

            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-2 text-xs font-medium text-ink-subtle">
              <span className="inline-flex items-center gap-1.5">
                <RadioIcon className="h-3.5 w-3.5 text-accent" />
                Sub-second MQTT alerts
              </span>
              <span className="inline-flex items-center gap-1.5">
                <ShieldIcon className="h-3.5 w-3.5 text-accent" />
                Role-based Supabase RLS
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircleIcon className="h-3.5 w-3.5 text-accent" />
                Live status timeline
              </span>
            </div>
          </div>

          {/* Framed generated hero visual with live telemetry chips */}
          <div className="animate-fade-up relative" style={{ animationDelay: "90ms" }}>
            <div className="campus-surface relative overflow-hidden rounded-3xl p-2">
              <div className="relative aspect-[16/10] w-full overflow-hidden rounded-2xl">
                <Image
                  src="/images/campus-hero.jpg"
                  alt="Modern sunlit smart university campus courtyard"
                  fill
                  priority
                  sizes="(max-width: 1024px) 100vw, 540px"
                  className="object-cover"
                />
                <div
                  className="absolute inset-0"
                  style={{
                    background:
                      "linear-gradient(180deg, rgba(7,11,20,0.06) 0%, rgba(7,11,20,0.18) 60%, rgba(7,11,20,0.68) 100%)",
                  }}
                />

                {/* Top floating chip */}
                <div className="absolute left-3.5 top-3.5 flex items-center gap-2 rounded-full border border-white/25 bg-slate-950/65 px-3 py-1.5 text-xs font-medium text-white backdrop-blur-md">
                  <span className="h-2 w-2 rounded-full bg-emerald-400" />
                  Principal desk device · Online
                </div>

                {/* Bottom floating status card */}
                <div className="absolute inset-x-3.5 bottom-3.5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/20 bg-slate-950/70 px-4 py-3 text-white backdrop-blur-md">
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-indigo-300">
                      Live dispatch · TY-CSE-A
                    </p>
                    <p className="truncate text-sm font-semibold">Projector flickering in Lab 2</p>
                  </div>
                  <span className="shrink-0 rounded-full bg-emerald-400/20 px-2.5 py-1 text-xs font-semibold text-emerald-200 ring-1 ring-inset ring-emerald-300/35">
                    Seen · 0.8s
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* How it works */}
        <section className="mt-20">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-accent-ink">Workflow</p>
              <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
                From report to resolution in four steps
              </h2>
            </div>
            <p className="max-w-sm text-sm text-ink-subtle">
              Designed so nothing gets buried in chat groups or missed during busy lecture hours.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((s, i) => (
              <div
                key={s.title}
                className="campus-surface group relative flex flex-col rounded-2xl p-5 transition duration-200 hover:-translate-y-0.5 hover:border-line-strong"
              >
                <div className="flex items-center justify-between">
                  <span className="grid h-10 w-10 place-items-center rounded-xl bg-accent-soft text-accent-ink transition group-hover:bg-accent group-hover:text-accent-fg">
                    {s.icon}
                  </span>
                  <span className="font-mono text-xs font-bold text-ink-subtle">0{i + 1}</span>
                </div>
                <h3 className="mt-4 text-base font-bold text-ink">{s.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-ink-subtle">{s.text}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Hardware spotlight */}
        <section id="hardware" className="mt-20 scroll-mt-24">
          <div className="campus-surface grid items-center gap-8 overflow-hidden rounded-3xl p-4 sm:p-6 lg:grid-cols-[1fr_1.05fr] lg:gap-10">
            <div className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl border border-line">
              <Image
                src="/images/desk-device.jpg"
                alt="Campus 360 ESP32 IoT desk alert device on the Principal's desk"
                fill
                sizes="(max-width: 1024px) 100vw, 520px"
                className="object-cover"
              />
            </div>

            <div className="space-y-5 p-1 sm:p-2">
              <div>
                <p className="text-xs font-bold uppercase tracking-widest text-accent-ink">Hardware companion</p>
                <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
                  A dedicated ESP32 alert box on the Principal&apos;s desk
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-ink-muted sm:text-base">
                  No need to stare at a browser tab all day. A compact 20×4 LCD, RGB LED, buzzer, and tactile{" "}
                  <strong className="font-semibold text-ink">ACK / NEXT</strong> buttons keep urgent classroom issues
                  impossible to miss.
                </p>
              </div>

              {/* Stylized LCD readout */}
              <div
                className="rounded-2xl border border-sky-400/35 p-4 font-mono text-xs leading-relaxed text-sky-100 shadow-inner sm:text-[13px]"
                style={{
                  background: "linear-gradient(145deg, #0b2447, #083344)",
                }}
                aria-label="Example LCD display readout"
              >
                <div className="flex justify-between">
                  <span>[1/3] TY-CSE-A</span>
                  <span className="font-bold text-amber-300">!!</span>
                </div>
                <div className="flex justify-between">
                  <span>ELECTRICAL</span>
                  <span className="text-sky-300">2m</span>
                </div>
                <div className="text-cyan-200">@Lab 2</div>
                <div className="truncate text-sky-100/90">Fan switch is sparking...</div>
              </div>

              <ul className="space-y-2.5">
                {LED_STATES.map((item) => (
                  <li key={item.label} className="flex items-center gap-3 text-sm">
                    <span
                      className="h-3 w-3 shrink-0 rounded-full ring-4 ring-line/40"
                      style={{ background: item.color }}
                      aria-hidden
                    />
                    <span className="font-semibold text-ink">{item.label}</span>
                    <span className="hidden text-ink-subtle sm:inline">— {item.detail}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>
      </main>

      <footer className="relative z-10 border-t border-line bg-surface/50 py-6">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 text-xs text-ink-subtle">
          <div className="flex items-center gap-2">
            <BrandMark size="sm" />
            <span className="font-semibold text-ink-muted">Campus 360</span>
          </div>
          <span>Next.js · Supabase · MQTT · ESP32</span>
        </div>
      </footer>
    </div>
  );
}
