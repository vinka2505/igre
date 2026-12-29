import { Link, useLocation } from "wouter";
import { FlaskConical, Users, BarChart3, Ship, Sun, Moon } from "lucide-react";
import { cn } from "@/lib/utils";
import { useTheme } from "@/hooks/useTheme";
import { Button } from "@/components/ui/button";

export function Navigation() {
  const [location] = useLocation();
  const { isDark, toggle } = useTheme();

  const navItems = [
    { href: "/", label: "Periodni sustav elemenata", icon: FlaskConical },
    { href: "/scientists", label: "Znanstvenici", icon: Users },
    { href: "/statistics", label: "Statistike", icon: BarChart3 },
    { href: "/battleship", label: "Potapanje brodova", icon: Ship },
  ];

  return (
    <header className="sticky top-0 z-40 w-full border-b bg-background/80 backdrop-blur">
      <div className="container mx-auto flex h-16 items-center px-4">
        <div className="mr-8 flex items-center gap-2">
          <div className="rounded-lg bg-primary/20 p-1">
            <FlaskConical className="h-6 w-6 text-primary" />
          </div>
          <span className="font-bold text-lg hidden sm:inline-block">PSE</span>
        </div>
        <nav className="flex items-center gap-6 overflow-x-auto no-scrollbar flex-1">
          {navItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex items-center gap-2 text-sm font-medium transition-colors hover:text-primary whitespace-nowrap",
                location === item.href
                  ? "text-primary"
                  : "text-muted-foreground"
              )}
              data-testid={`nav-${item.href.replace("/", "") || "home"}`}
            >
              <item.icon className="h-4 w-4" />
              {item.label}
            </Link>
          ))}
        </nav>
        <Button
          variant="ghost"
          size="icon"
          onClick={toggle}
          aria-label={isDark ? "Uključi svjetli način" : "Uključi tamni način"}
          className="ml-4 shrink-0 text-muted-foreground hover:text-foreground"
          data-testid="btn-toggle-theme"
        >
          {isDark ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
        </Button>
      </div>
    </header>
  );
}
