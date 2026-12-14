import { TriangleAlert } from 'lucide-react'
import { useEffect, type ReactNode } from 'react'
import { Link } from 'react-router'
import { APP_NAME, Logo } from '@/components/brand/logo'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { isLegalDraft, LEGAL_INFO, LEGAL_LABELS, type LegalField } from './legal-info'

/** Página pública de documento (política, termos): legível sem login. */
export function LegalLayout({ title, children }: { title: string; children: ReactNode }) {
  useEffect(() => {
    const previous = document.title
    document.title = `${title} | ${APP_NAME}`
    return () => {
      document.title = previous
    }
  }, [title])

  return (
    <div className="min-h-svh bg-background">
      <header className="border-b">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <Link to="/" aria-label={`${APP_NAME}: página inicial`}>
            <Logo />
          </Link>
          <nav className="flex gap-4 text-sm text-muted-foreground">
            <Link to="/termos" className="hover:text-foreground">
              Termos de uso
            </Link>
            <Link to="/privacidade" className="hover:text-foreground">
              Privacidade
            </Link>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
        <h1 className="text-3xl font-semibold tracking-tight">{title}</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Última atualização: {LEGAL_INFO.updatedAt}
        </p>

        {isLegalDraft() && (
          <Alert className="mt-6">
            <TriangleAlert />
            <AlertDescription>
              Versão provisória: alguns dados da empresa ainda serão preenchidos (marcados como “a
              definir”).
            </AlertDescription>
          </Alert>
        )}

        <article className="mt-8 space-y-8 leading-relaxed text-foreground/90 [&_a]:text-primary [&_a]:underline [&_a]:underline-offset-4 [&_li]:mt-1.5 [&_p+p]:mt-3 [&_ul]:mt-3 [&_ul]:list-disc [&_ul]:pl-6">
          {children}
        </article>
      </main>
    </div>
  )
}

export function LegalSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-3">
      <h2 className="text-xl font-semibold tracking-tight text-foreground">{title}</h2>
      {children}
    </section>
  )
}

/** Dado da empresa; sem valor, aparece destacado como pendente. */
export function LegalValue({ field }: { field: LegalField }) {
  const value = LEGAL_INFO[field]
  if (value) return <>{value}</>
  return (
    <mark className="rounded bg-warning/20 px-1 text-foreground">
      [a definir: {LEGAL_LABELS[field]}]
    </mark>
  )
}
