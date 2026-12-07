import Link from "next/link";
import { ThemeModeToggle } from "@/components/brand/ThemeModeToggle";
import { TsikaLogo } from "@/components/brand/TsikaLogo";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-dvh flex flex-col bg-background text-foreground">
      <header className="border-b border-border bg-card/80 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="focus:outline-none">
            <TsikaLogo size="md" />
          </Link>
          <ThemeModeToggle />
        </div>
      </header>

      <main className="flex flex-1 items-center justify-center px-4 py-10">
        {children}
      </main>
    </div>
  );
}
