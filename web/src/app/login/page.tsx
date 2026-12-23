import Image from "next/image";
import { LoginForm } from "./login-form";

export default function LoginPage() {
  return (
    <main className="campus-hero-bg grid min-h-screen lg:grid-cols-[1.05fr_1fr]">
      {/* Editorial visual side panel */}
      <div className="relative hidden overflow-hidden lg:block">
        <Image
          src="/images/login-campus.jpg"
          alt="Sunlit modern university atrium"
          fill
          priority
          sizes="52vw"
          className="object-cover"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(180deg, rgba(7,11,20,0.22) 0%, rgba(7,11,20,0.42) 55%, rgba(7,11,20,0.84) 100%)",
          }}
        />
        <div className="absolute inset-x-10 bottom-10 space-y-4 text-white">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-3 py-1 text-xs font-semibold backdrop-blur-md">
            <span className="h-2 w-2 rounded-full bg-emerald-400" />
            Live ESP32 Desk Dispatch
          </span>
          <h2 className="max-w-md text-3xl font-extrabold leading-tight tracking-tight">
            Every classroom issue acknowledged before the next bell.
          </h2>
          <p className="max-w-md text-sm leading-relaxed text-slate-200/90">
            Class Representatives, Principal, and Admins stay synchronized in real time — from first report to verified
            resolution.
          </p>
        </div>
      </div>

      {/* Form column */}
      <div className="grid place-items-center px-5 py-10">
        <LoginForm />
      </div>
    </main>
  );
}
