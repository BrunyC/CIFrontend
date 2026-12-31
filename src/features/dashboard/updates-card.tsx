import { Sparkles } from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { cn } from '@/lib/utils'
import { RELEASE_NOTES, UPCOMING, type UpcomingStage } from './updates'

const STAGE: Record<UpcomingStage, { label: string; className: string }> = {
  planned: { label: 'Planejado', className: 'bg-sky/15 text-sky' },
  studying: { label: 'Em estudo', className: 'bg-purple-soft/15 text-purple-soft' },
}

const SHORT_DATE = new Intl.DateTimeFormat('pt-BR', {
  day: '2-digit',
  month: 'short',
  timeZone: 'UTC',
})

/** "31 de dez." → "31 dez" (a data vem como AAAA-MM-DD). */
function shortDate(day: string): string {
  return SHORT_DATE.format(new Date(`${day}T00:00:00Z`))
    .replace(' de ', ' ')
    .replace('.', '')
}

/** O que chegou na plataforma e o que vem a seguir. */
export function UpdatesCard() {
  return (
    <Card>
      <CardHeader className="flex flex-row items-start gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-mark/15 text-mark">
          <Sparkles className="size-5" aria-hidden />
        </span>
        <div className="space-y-1">
          <CardTitle>Novidades e próximos passos</CardTitle>
          <CardDescription>O que chegou na plataforma e o que vem por aí.</CardDescription>
        </div>
      </CardHeader>
      <CardContent className="grid gap-8 lg:grid-cols-2">
        <section aria-labelledby="novidades" className="space-y-4">
          <h3 id="novidades" className="text-sm font-semibold">
            Novidades
          </h3>
          <ol className="relative space-y-4 border-l border-border pl-5">
            {RELEASE_NOTES.map((note, i) => (
              <li key={`${note.date}-${note.title}`} className="relative">
                <span
                  className={cn(
                    'absolute top-1.5 -left-[25px] size-2.5 rounded-full ring-4 ring-card',
                    i === 0 ? 'bg-mark' : 'bg-muted-foreground/50',
                  )}
                  aria-hidden
                />
                <p className="flex flex-wrap items-baseline gap-x-2 text-sm">
                  <time dateTime={note.date} className="text-xs text-muted-foreground tabular-nums">
                    {shortDate(note.date)}
                  </time>
                  <span className="font-medium">{note.title}</span>
                </p>
                <p className="text-xs text-muted-foreground">{note.description}</p>
              </li>
            ))}
          </ol>
        </section>
        <section aria-labelledby="em-breve" className="space-y-4">
          <h3 id="em-breve" className="text-sm font-semibold">
            Em breve
          </h3>
          <ul className="space-y-2">
            {UPCOMING.map((item) => {
              const stage = STAGE[item.stage]
              return (
                <li key={item.title} className="rounded-lg border p-3">
                  <div className="flex items-start justify-between gap-3">
                    <p className="text-sm font-medium">{item.title}</p>
                    <span
                      className={cn(
                        'shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium',
                        stage.className,
                      )}
                    >
                      {stage.label}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-muted-foreground">{item.description}</p>
                </li>
              )
            })}
          </ul>
        </section>
      </CardContent>
    </Card>
  )
}
