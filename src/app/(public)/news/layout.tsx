import type { ReactNode } from "react";

export default function Layout({ children }: { children: ReactNode }) {
  return <div data-allow-copy="true">{children}</div>;
}
