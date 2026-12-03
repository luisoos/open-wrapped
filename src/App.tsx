import { ShieldCheck } from 'lucide-react';

export default function App() {
  return (
    <main className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-[#09090B] px-6 text-center">
      <div className="pointer-events-none absolute -left-40 -top-40 h-[32rem] w-[32rem] rounded-full bg-fuchsia-600/20 blur-[120px]" />
      <div className="pointer-events-none absolute -bottom-40 -right-40 h-[32rem] w-[32rem] rounded-full bg-cyan-500/20 blur-[120px]" />
      <div className="glass-panel relative z-10 max-w-2xl rounded-3xl px-8 py-10 shadow-2xl">
        <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-emerald-400/25 bg-emerald-400/10 px-4 py-2 text-xs font-semibold uppercase tracking-[0.18em] text-emerald-300">
          <ShieldCheck size={14} /> 0 bytes uploaded
        </div>
        <h1 className="font-display text-6xl font-black leading-none text-white sm:text-7xl">
          Your year,
          <br />
          <span className="bg-gradient-to-r from-fuchsia-400 via-violet-300 to-cyan-300 bg-clip-text text-transparent">
            unwrapped.
          </span>
        </h1>
        <p className="mt-6 text-balance text-lg leading-relaxed text-zinc-300">
          A private, animated year in review built from your own data exports — parsed entirely inside your browser.
        </p>
      </div>
    </main>
  );
}
