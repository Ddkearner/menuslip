import { Lock, LogOut } from 'lucide-react';

interface PasscodeGateProps {
  loading: boolean;
  signingIn: boolean;
  signedInEmail: string | null;
  error: string | null;
  onGoogleSignIn: () => void;
  onSignOut: () => void;
}

export function PasscodeGate({
  loading,
  signingIn,
  signedInEmail,
  error,
  onGoogleSignIn,
  onSignOut,
}: PasscodeGateProps) {
  return (
    <div className="superadmin-theme min-h-screen bg-[#f5f5f7] text-[#1d1d1f] flex flex-col">
      <header className="h-[44px] bg-black text-white">
        <div className="mx-auto flex h-full max-w-[1200px] items-center px-4 text-[13px]">
          <span className="font-semibold text-white whitespace-nowrap">
            Menuslip
          </span>
        </div>
      </header>

      <main className="flex flex-1 items-center justify-center px-4 py-8">
        <div className="w-full max-w-[380px] rounded-[18px] border border-[#e0e0e0] bg-white px-6 py-8 text-center">
          <div className="mx-auto flex h-[44px] w-[44px] items-center justify-center rounded-full bg-[#f5f5f7] text-[#1d1d1f]">
            <Lock className="h-4 w-4" aria-hidden="true" />
          </div>

          <h1 className="sa-display mt-3.5 text-[24px] leading-[1.15] font-semibold tracking-[-0.015em] text-[#1d1d1f]">
            Admin Sign-In
          </h1>

          <p className="mt-2 text-[14px] text-[#6e6e73]">
            Sign in with your authorized Google account to manage catering slips.
          </p>

          {loading ? (
            <p className="mt-6 text-[14px] text-[#7a7a7a]">
              Checking session...
            </p>
          ) : (
            <div className="mt-6 space-y-3">
              <button
                type="button"
                disabled={signingIn}
                onClick={onGoogleSignIn}
                className="sa-press inline-flex h-[44px] w-full items-center justify-center gap-2 rounded-full bg-[#0071e3] px-5 text-[15px] font-medium text-white hover:bg-[#0077ed] cursor-pointer disabled:opacity-60"
              >
                {signingIn ? 'Signing in...' : 'Continue with Google'}
              </button>

              {signedInEmail && (
                <button
                  type="button"
                  onClick={onSignOut}
                  className="inline-flex h-[38px] items-center justify-center gap-1.5 text-[13px] text-[#6e6e73] hover:text-[#1d1d1f] cursor-pointer"
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Sign out ({signedInEmail})</span>
                </button>
              )}
            </div>
          )}

          {error && (
            <p
              role="alert"
              className="mt-4 rounded-[10px] border border-[#ffd2d2] bg-[#fff5f5] px-3 py-2 text-[13px] text-[#b42318]"
            >
              {error}
            </p>
          )}
        </div>
      </main>
    </div>
  );
}
