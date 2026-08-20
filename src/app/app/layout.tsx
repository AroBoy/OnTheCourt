import { MobileAppShell } from "@/components/app-shell/mobile-app-shell";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return <MobileAppShell>{children}</MobileAppShell>;
}
