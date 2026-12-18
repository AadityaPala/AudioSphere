import { useEffect, useState } from 'react';
import { Music2 } from 'lucide-react';
import { ArtistPhotoDeck } from './ArtistPhotoDeck';
import { ParticleBackground } from './ParticleBackground';

interface AuthOverlayProps {
  token: string | null;
}

export function AuthOverlay({ token }: AuthOverlayProps) {
  const [isVisible, setIsVisible] = useState(!token);

  useEffect(() => {
    if (token) {
      const t = setTimeout(() => setIsVisible(false), 500);
      return () => clearTimeout(t);
    }
    setIsVisible(true);
  }, [token]);

  if (!isVisible) return null;

  return (
    <div
      className={`absolute inset-0 z-[60] flex items-center justify-center overflow-x-hidden overflow-y-auto bg-black/70 px-4 py-5 backdrop-blur-3xl transition-opacity duration-500 ease-in-out sm:px-6 sm:py-8 ${
        token ? 'opacity-0' : 'opacity-100'
      }`}
    >
      {/* Interactive particle background — login page only */}
      <ParticleBackground />

      {/* Ambient gradient glow behind the login card */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -top-40 left-1/4 h-[50vh] w-[50vh] rounded-full bg-blue-600/20 blur-[120px] animate-aurora" />
        <div className="absolute bottom-0 right-1/4 h-[45vh] w-[45vh] rounded-full bg-indigo-600/20 blur-[120px] animate-aurora-slow" />
      </div>

      <section
        aria-label="Sign in to AudioSphere"
        className="relative z-10 flex w-full max-w-[460px] flex-col items-center rounded-[28px] border border-white/15 bg-[#0d1020]/80 px-5 py-7 text-center shadow-[0_28px_100px_rgba(0,0,0,0.55)] backdrop-blur-2xl sm:px-9 sm:py-8"
      >
        <div className="mb-4 grid h-14 w-14 place-items-center rounded-2xl border border-white/15 bg-gradient-to-br from-blue-500 via-indigo-500 to-cyan-400 shadow-lg shadow-indigo-500/30 sm:mb-5 sm:h-16 sm:w-16">
          <Music2 className="h-7 w-7 text-white sm:h-8 sm:w-8" />
        </div>

        <h1 className="mb-1 text-[28px] font-bold tracking-tight text-white sm:text-3xl">
          Audio<span className="text-indigo-300">Sphere</span>
        </h1>
        <p className="mb-5 max-w-[290px] text-xs leading-relaxed text-slate-400 sm:mb-6">
          Your music, your artists, your universe.
        </p>

        <ArtistPhotoDeck />

        <div className="mt-5 flex w-full flex-col items-center border-t border-white/[0.08] pt-5 sm:mt-6 sm:pt-6">
          <p className="mb-3 text-[11px] font-medium tracking-wide text-slate-300">
            Sign in to continue listening
          </p>
          <div
            id="google-btn-container"
            className="relative z-10 flex min-h-11 w-full justify-center"
          />
          <p className="mt-3 text-[10px] text-slate-500">
            Secure sign-in with Google
          </p>
        </div>
      </section>
    </div>
  );
}
