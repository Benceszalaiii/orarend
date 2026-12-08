import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { loadClassList } from "@/lib/known-class";

export async function ClassGlances() {
  const classes = await loadClassList();

  return (
    <section className="border-b border-border bg-background text-foreground">
      <div className="mx-auto max-w-6xl px-5 pt-[calc(env(safe-area-inset-top)+5rem)] pb-12 sm:px-8 sm:pt-24 sm:pb-16">
        <h1 className="text-4xl font-semibold tracking-tight sm:text-6xl">
          Terminal
        </h1>
        <p id="terminal-classes" className="mt-3 text-muted-foreground">
          Válassz osztályt a mai órarendhez.
        </p>
        {classes ? (
          <nav aria-labelledby="terminal-classes" className="mt-6">
            <ul className="grid grid-cols-[repeat(auto-fill,minmax(5.5rem,1fr))] gap-2">
              {classes.map((name) => (
                <li key={name}>
                  <a
                    href={`/glance?osztaly=${encodeURIComponent(name)}`}
                    className="flex min-h-11 items-center justify-between gap-1 rounded-lg border border-border bg-card px-3 text-sm font-medium hover:border-primary hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                  >
                    {name}
                    <ArrowUpRight
                      aria-hidden="true"
                      className="size-3.5 shrink-0"
                    />
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        ) : (
          <p className="mt-6 text-sm text-muted-foreground">
            Az osztálylista most nem érhető el.{" "}
            <Link
              href="/orarend"
              className="font-medium text-primary underline"
            >
              Heti órarend megnyitása
            </Link>
          </p>
        )}
      </div>
    </section>
  );
}
