"use client";

import Link from "next/link";
import type { RefObject } from "react";

export interface ProfileDropdownProps {
  displayName: string;
  subtitle: string;
  initials: string;
  role: string;
  error: string;
  open: boolean;
  buttonRef: RefObject<HTMLButtonElement | null>;
  onToggle: () => void;
  onClose: () => void;
  onOpenByok: () => void;
  onLogout: () => void;
}

export function ProfileDropdown({
  displayName,
  subtitle,
  initials,
  role,
  error,
  open,
  buttonRef,
  onToggle,
  onClose,
  onOpenByok,
  onLogout,
}: ProfileDropdownProps) {
  return (
    <>
      <button
        type="button"
        className="profile-button"
        ref={buttonRef}
        aria-label="Open profile menu"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls="profile-menu-dropdown"
        onClick={onToggle}
      >
        <span className="profile-initials">{initials}</span>
      </button>

      {open && (
        <div
          id="profile-menu-dropdown"
          className="profile-dropdown"
          role="menu"
          aria-label="Profile menu"
        >
          <div className="profile-dropdown-head">
            <strong>{displayName}</strong>
            <span>{subtitle}</span>
          </div>
          <Link href="/dashboard" role="menuitem" onClick={onClose}>
            Dashboard
          </Link>
          <Link href="/analytics" role="menuitem" onClick={onClose}>
            Analytics &amp; Gems
          </Link>
          <Link href="/notifications" role="menuitem" onClick={onClose}>
            Notifications
          </Link>
          <Link href="/dashboard?tab=request" role="menuitem" onClick={onClose}>
            Request Custom Course
          </Link>
          <button
            type="button"
            role="menuitem"
            data-allow-copy="true"
            onClick={onOpenByok}
          >
            Professor Tou BYOK Settings
          </button>
          {role === "admin" && (
            <Link href="/admin" role="menuitem" onClick={onClose}>
              Admin Control Room
            </Link>
          )}
          <button
            type="button"
            role="menuitem"
            className="dropdown-logout"
            onClick={onLogout}
          >
            Logout
          </button>
          {error && <p role="alert" className="profile-dropdown-error">{error}</p>}
        </div>
      )}
    </>
  );
}

export default ProfileDropdown;
