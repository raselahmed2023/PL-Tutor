"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { useByokConfig } from "@/hooks/useByokConfig";
import { authClient } from "@/lib/auth-client";
import { AcademyEmblem } from "./AcademyEmblem";
import { loginLink } from "@/lib/return-to";

const destinations = [
  ["Home", "/"],
  ["Courses", "/courses"],
  ["Roadmap", "/roadmap"],
  ["Daily News", "/news"],
  ["Admin Blog", "/blog/admin"],
  ["Student Blog", "/blog/student"],
  ["Verify", "/verify"],
] as const;

interface ProfileSummary {
  student_code: string;
  gems_balance: number;
  role: string;
  name: string;
}

type ByokProvider = "gemini" | "openai" | "anthropic";

function SignInLink({ path }: { path: string }) {
  return (
    <Link href={path === "/" ? "/login" : loginLink(path)} className="nav-account">
      Sign in <span aria-hidden="true">↗</span>
    </Link>
  );
}

function SignInDestination({ pathname }: { pathname: string }) {
  const params = useSearchParams().toString();
  return <SignInLink path={pathname !== "/" && params ? pathname + "?" + params : pathname} />;
}

export function PublicNavbar() {
  const pathname = usePathname();
  return <Navigation key={pathname} />;
}

function Navigation() {
  const pathname = usePathname();
  const router = useRouter();
  const { data: session } = authClient.useSession();
  const byok = useByokConfig();
  const [navOpen, setNavOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [byokOpen, setByokOpen] = useState(false);
  const [profile, setProfile] = useState<ProfileSummary | null>(null);
  const [byokProvider, setByokProvider] = useState<ByokProvider>("gemini");
  const [byokKey, setByokKey] = useState("");
  const [settingsError, setSettingsError] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const profileButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (byokOpen) dialog.current?.showModal();
    else dialog.current?.close();
  }, [byokOpen]);

  useEffect(() => {
    function outside(event: PointerEvent) {
      if (event.target instanceof Node && !menu.current?.contains(event.target)) setMenuOpen(false);
    }
    function escape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        if (menuOpen) profileButton.current?.focus();
        setMenuOpen(false);
        setNavOpen(false);
      }
    }
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [menuOpen]);

  useEffect(() => {
    if (!session) {

      return;
    }
    let cancelled = false;
    fetch("/api/me/profile", { cache: "no-store" })
      .then((response) => (response.ok ? response.json() : null))
      .then((data: ProfileSummary | null) => {
        if (!cancelled && data) setProfile(data);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [session]);

  async function logout() {
    byok.save(null);
    await authClient.signOut();
    setMenuOpen(false);
    setNavOpen(false);
    router.push("/");
    router.refresh();
  }

  function saveByok() {
    if (!byok.save(byokKey.trim() ? { provider: byokProvider, key: byokKey.trim() } : null)) {
      setSettingsError("Check the key and allow temporary browser storage.");
      return;
    }
    setByokOpen(false);
  }

  function isCurrent(href: string) {
    if (href === "/") return pathname === "/";
    return pathname === href || pathname.startsWith(`${href}/`);
  }

  const role = profile?.role ?? "learner";
  const displayName = profile?.name ?? session?.user.name ?? "Learner";
  const initials = displayName.trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase() ?? "").join("") || "PL";

  return (
    <header className="public-header">
      <div className="public-bar">
        <Link className="academy-brand" href="/" aria-label="PL Academy home" onClick={() => setNavOpen(false)}>
          <AcademyEmblem animated size={30} /><span>PL Academy</span>
        </Link>
        <button
          className="nav-toggle"
          type="button"
          aria-controls="public-nav"
          aria-expanded={navOpen}
          onClick={() => { setMenuOpen(false); setNavOpen(!navOpen); }}
        >
          {navOpen ? "Close" : "Menu"}
        </button>
        <nav id="public-nav" aria-label="Main" className="public-nav" data-open={navOpen}>
          {destinations.map(([label, href]) => (
            <Link
              href={href}
              key={href}
              aria-current={isCurrent(href) ? "page" : undefined}
              data-allow-copy={href === "/news" || href.startsWith("/blog") ? "true" : undefined}
              onClick={() => setNavOpen(false)}
            >
              {label}
            </Link>
          ))}
        </nav>

        <div className="nav-actions" ref={menu}>
          {session ? (
            <>
              <span className="gems-pill" data-allow-copy="true" aria-label="Gems balance">
                <span className="gems-dot" aria-hidden="true">◆</span>
                {profile?.gems_balance ?? "…"} Gems
              </span>
              <button
                type="button"
                className="profile-button"
                ref={profileButton}
                aria-label="Open profile menu"
                aria-expanded={menuOpen}
                onClick={() => { setNavOpen(false); setMenuOpen((open) => !open); }}
              >
                <span className="profile-initials">{initials}</span>
              </button>

              {menuOpen && (
                <div className="profile-dropdown" role="group" aria-label="Profile menu">
                  <div className="profile-dropdown-head">
                    <strong>{displayName}</strong>
                    <span>{profile?.student_code ?? session.user.email}</span>
                  </div>
                  <Link href="/dashboard" onClick={() => setMenuOpen(false)}>Dashboard</Link>
                  <Link href="/analytics" onClick={() => setMenuOpen(false)}>Analytics &amp; Gems</Link>
                  <Link href="/notifications" onClick={() => setMenuOpen(false)}>Notifications</Link>
                  <Link href="/dashboard?tab=request" onClick={() => setMenuOpen(false)}>Request Custom Course</Link>
                  <button
                    type="button"
                    data-allow-copy="true"
                    onClick={() => { setSettingsError(""); setMenuOpen(false); setByokProvider(byok.config?.provider ?? "gemini"); setByokKey(byok.config?.key ?? ""); setByokOpen(true); }}
                  >
                    Professor Tou BYOK Settings
                  </button>
                  {role === "admin" && (
                    <Link href="/admin" onClick={() => setMenuOpen(false)}>Admin Control Room</Link>
                  )}
                  <button type="button" className="dropdown-logout" onClick={() => void logout()}>
                    Logout
                  </button>
                </div>
              )}
            </>
          ) : (
            <Suspense fallback={<SignInLink path={pathname} />}>
              <SignInDestination pathname={pathname} />
            </Suspense>
          )}
        </div>
      </div>

        <dialog ref={dialog} className="byok-overlay" aria-label="Professor Tou BYOK Settings"
          onClose={() => { setByokOpen(false); setByokKey(""); profileButton.current?.focus(); }}>
          <div className="byok-modal" data-allow-copy="true">
            <header>
              <h2>Professor Tou BYOK Settings</h2>
              <p>Your key stays in this tab until logout or tab close. Professor Tou sends it to the academy in a request header only when you use that provider.</p>
            </header>
            <label>
              Provider
              <select value={byokProvider} onChange={(event) => { setByokProvider(event.target.value as ByokProvider); setByokKey(""); }}>
                <option value="gemini">Gemini</option>
                <option value="openai">OpenAI</option>
                <option value="anthropic">Anthropic</option>
              </select>
            </label>
            <label>
              API Key
              <input
                type="password"
                value={byokKey}
                onChange={(event) => setByokKey(event.target.value)}
                placeholder="Paste your provider API key"
                autoComplete="off"
                data-allow-copy="true"
              />
            </label>
            {settingsError && <p role="alert">{settingsError}</p>}
            <div className="byok-actions">
              <button type="button" className="byok-secondary" onClick={() => { byok.save(null); setByokOpen(false); }}>Clear key</button>
              <button type="button" className="byok-secondary" onClick={() => setByokOpen(false)}>Cancel</button>
              <button type="button" className="byok-primary" onClick={saveByok}>Save settings</button>
            </div>
          </div>
        </dialog>
    </header>
  );
}

export default PublicNavbar;
