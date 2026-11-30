import type { Metadata } from "next";
import { DocsShell } from "@/components/docs-shell";
import { CHANGELOG, changelogAnchor } from "@/lib/changelog";

export const metadata: Metadata = {
  title: "Változások - Jedlik Info",
  description: "Mi változott a Jedlik Infóban, és mikor.",
};

const DATE_FMT = new Intl.DateTimeFormat("hu-HU", {
  year: "numeric",
  month: "long",
  day: "numeric",
});

export default function ValtozasokPage() {
  return (
    <DocsShell current="/valtozasok">
      <h1 className="text-2xl font-bold tracking-tight text-foreground">
        Változások
      </h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Mi változott a lapon, és mikor.
      </p>

      <ol className="mt-8 flex flex-col gap-8">
        {CHANGELOG.map((entry) => (
          <li
            key={entry.date}
            id={changelogAnchor(entry)}
            className="flex scroll-mt-20 flex-col gap-2"
          >
            {/*//* A dátum a gépnek is olvasható (`dateTime`), a szemnek
                  //* magyarul — a `text-xs` és a halvány szín miatt a CÍM marad
                  //* a bejegyzés belépési pontja, nem a dátum. */}
            <time
              dateTime={entry.date}
              className="text-xs font-medium text-muted-foreground"
            >
              {DATE_FMT.format(new Date(`${entry.date}T00:00:00`))}
            </time>
            <h2 className="text-base font-semibold text-foreground">
              {entry.title}
            </h2>
            <ul className="flex flex-col gap-2 text-sm leading-relaxed text-muted-strong">
              {entry.items.map((item) => (
                <li key={item} className="flex gap-2.5">
                  <span
                    aria-hidden
                    className="mt-2 size-1 shrink-0 rounded-full bg-muted-foreground"
                  />
                  <span className="text-pretty">{item}</span>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ol>
    </DocsShell>
  );
}
