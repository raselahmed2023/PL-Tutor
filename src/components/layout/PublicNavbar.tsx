"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useByokConfig } from "@/hooks/useByokConfig";
import { authClient } from "@/lib/auth-client";
import { AcademyEmblem } from "./AcademyEmblem";

const destinations = [
  ["Home", "/"],
  ["Courses", "/courses"],
  ["Daily News", "/news"],
  ["Blog", "/blog"],
  ["Verify", "/verify"],
] as const;

interface ProfileSummary {
  student_code: string;
  gems_balance: number;
  role: string;
  name: string;
}

type ByokProvider = "gemini" | "openai" | "anthropic";

export function PublicNavbar() {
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

  useEffect(() => {
    setNavOpen(false);
    setMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!session) {
      setProfile(null);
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

  useEffect(() => {
    if (!byokOpen) return;
    setByokProvider((byok.config?.provider as ByokProvider | undefined) ?? "gemini");
    setByokKey(byok.config?.key ?? "");
  }, [byokOpen, byok.config]);

  async function logout() {
    await authClient.signOut();
    setMenuOpen(false);
    setNavOpen(false);
    router.push("/");
    router.refresh();
  }

  function saveByok() {
    byok.save(byokKey.trim() ? { provider: byokProvider, key: byokKey.trim() } : null);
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
          onClick={() => setNavOpen(!navOpen)}
        >
          {navOpen ? "Close" : "Menu"}
        </button>
        <nav id="public-nav" aria-label="Main" className="public-nav" data-open={navOpen}>
          {destinations.map(([label, href]) => (
            <Link
              href={href}
              key={href}
              aria-current={isCurrent(href) ? "page" : undefined}
              data-allow-copy={href === "/news" || href === "/blog" || href === "/courses" ? "true" : undefined}
              onClick={() => setNavOpen(false)}
            >
              {label}
            </Link>
          ))}
        </nav>

        <div className="nav-actions">
          {session ? (
            <>
              <Link href="/dashboard" className="nav-dashboard">Dashboard</Link>
              <span className="gems-pill" data-allow-copy="true" aria-label="Gems balance">
                <span className="gems-dot" aria-hidden="true">◆</span>
                {profile?.gems_balance ?? 0} Gems
              </span>
              <button
                type="button"
                className="profile-button"
                aria-label="Open profile menu"
                aria-expanded={menuOpen}
                onClick={() => setMenuOpen((open) => !open)}
              >
                <span className="profile-initials">{initials}</span>
              </button>
              <button type="button" className="nav-logout" onClick={() => void logout()}>Logout</button>

              {menuOpen && (
                <div className="profile-dropdown" role="menu" aria-label="Profile menu">
                  <div className="profile-dropdown-head">
                    <strong>{displayName}</strong>
                    <span>{profile?.student_code ?? session.user.email}</span>
                  </div>
                  <Link href="/dashboard" role="menuitem" onClick={() => setMenuOpen(false)}>Dedicated Dashboard / My Courses</Link>
                  <Link href="/analytics" role="menuitem" onClick={() => setMenuOpen(false)}>Actionable Analytics &amp; Gems</Link>
                  <Link href="/dashboard?tab=request" role="menuitem" onClick={() => setMenuOpen(false)}>Request Custom Course</Link>
                  <button
                    type="button"
                    role="menuitem"
                    data-allow-copy="true"
                    onClick={() => { setMenuOpen(false); setByokOpen(true); }}
                  >
                    Professor Tou BYOK Settings
                  </button>
                  {role === "admin" && (
                    <Link href="/admin" role="menuitem" onClick={() => setMenuOpen(false)}>Admin Control Room</Link>
                  )}
                  <button type="button" role="menuitem" className="dropdown-logout" onClick={() => void logout()}>
                    Logout
                  </button>
                </div>
              )}
            </>
          ) : (
            <Link href="/login" className="nav-account">Sign in <span aria-hidden="true">↗</span></Link>
          )}
        </div>
      </div>

      {byokOpen && (
        <div className="byok-overlay" role="dialog" aria-modal="true" aria-label="Professor Tou BYOK Settings">
          <div className="byok-modal" data-allow-copy="true">
            <header>
              <h2>Professor Tou BYOK Settings</h2>
              <p>Your key is stored only in this browser (localStorage) and sent as request headers when you chat with Professor Tou.</p>
            </header>
            <label>
              Provider
              <select value={byokProvider} onChange={(event) => setByokProvider(event.target.value as ByokProvider)}>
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
            <div className="byok-actions">
              <button type="button" className="byok-secondary" onClick={() => { byok.save(null); setByokOpen(false); }}>Clear key</button>
              <button type="button" className="byok-secondary" onClick={() => setByokOpen(false)}>Cancel</button>
              <button type="button" className="byok-primary" onClick={saveByok}>Save settings</button>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}

export default PublicNavbar;
