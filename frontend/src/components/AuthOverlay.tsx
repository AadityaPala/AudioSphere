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
      className={"absolute inset-0 z-[60] flex items-center justify-center overflow-x-hidden overflow-y-auto bg-black/70 px-3 py-5 backdrop-blur-3xl transition-opacity duration-500 ease-in-out sm:px-6 sm:py-8 " + (token ? 'opacity-0' : 'opacity-100')}
    >
      {/* Interactive particle background — login page only */}
      <ParticleBackground />

      {/* Ambient gradient glow behind the login composition */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -top-40 left-1/4 h-[50vh] w-[50vh] rounded-full bg-blue-600/20 blur-[120px] animate-aurora" />
        <div className="absolute bottom-0 right-1/4 h-[45vh] w-[45vh] rounded-full bg-indigo-600/20 blur-[120px] animate-aurora-slow" />
      </div>

      <ArtistPhotoDeck>
        <div className="artist-photo-login-card__content">
          <div className="grid h-10 w-10 place-items-center rounded-2xl border border-white/15 bg-gradient-to-br from-blue-500 via-indigo-500 to-cyan-400 shadow-lg shadow-indigo-500/30 sm:h-11 sm:w-11">
            <Music2 className="h-5 w-5 text-white sm:h-5 sm:w-5" />
          </div>

          <div className="text-center">
            <h1 className="text-[clamp(18px,1.35vw,22px)] font-bold tracking-tight text-white">
              Audio<span className="text-indigo-300">Sphere</span>
            </h1>
            <p className="mt-1 max-w-[260px] text-[10px] leading-relaxed text-slate-400">
              Your music, your artists, your universe.
            </p>
          </div>

          <div className="artist-photo-login-card__divider" />

          <div className="flex w-full flex-col items-center">
            <p className="mb-2 text-[10px] font-medium tracking-wide text-slate-300">
              Sign in to continue listening
            </p>
            <div
              id="google-btn-container"
              className="relative z-10 flex min-h-10 w-full justify-center"
            />
            <p className="mt-2 text-[9px] text-slate-500">
              Secure sign-in with Google
            </p>
          </div>
        </div>
      </ArtistPhotoDeck>
    </div>
  );
}
