import { CircleCheck, CircleX, TriangleAlert } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import type { Readiness, ReadinessIssue } from './listings-api'

interface Props {
  readiness: Readiness
  /** Há alterações não salvas: o checklist pode estar desatualizado. */
  stale: boolean
  /** Ação "Corrigir" de cada pendência (rola até o campo), quando existir. */
  onFix?: (code: string) => (() => void) | undefined
  /** Para pendências corrigidas só no cadastro do produto (ex.: código de barras). */
  productLink?: string
  /** Ação própria de uma pendência (ex.: botão "Reativar produto"); substitui o "Corrigir". */
  action?: (code: string) => ReactNode
}

/** Checklist do que falta para o anúncio poder ser publicado. */
export function ReadinessPanel({ readiness, stale, onFix, productLink, action }: Props) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          {readiness.ready ? (
            <>
              <CircleCheck className="size-5 text-success" />
              Pronto para publicar
            </>
          ) : (
            <>
              <CircleX className="size-5 text-destructive" />
              {readiness.blockers.length === 1
                ? '1 pendência para publicar'
                : `${readiness.blockers.length} pendências para publicar`}
            </>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4 text-sm">
        {stale && (
          <p className="rounded-md bg-warning/20 px-3 py-2 text-warning-foreground">
            Há alterações não salvas. Salve para atualizar a verificação.
          </p>
        )}
        {readiness.blockers.length > 0 && (
          <ul className="space-y-2">
            {readiness.blockers.map((issue) => (
              <Issue
                key={issue.code}
                issue={issue}
                onFix={onFix}
                productLink={productLink}
                action={action?.(issue.code)}
              >
                <CircleX className="mt-0.5 size-4 shrink-0 text-destructive" aria-hidden />
              </Issue>
            ))}
          </ul>
        )}
        {readiness.warnings.length > 0 && (
          <ul className="space-y-2 text-muted-foreground">
            {readiness.warnings.map((issue) => (
              <Issue key={issue.code} issue={issue} onFix={onFix} productLink={productLink}>
                <TriangleAlert
                  className="mt-0.5 size-4 shrink-0 text-warning-foreground"
                  aria-hidden
                />
              </Issue>
            ))}
          </ul>
        )}
        {readiness.ready && readiness.warnings.length === 0 && (
          <p className="text-muted-foreground">Tudo certo com este anúncio.</p>
        )}
      </CardContent>
    </Card>
  )
}

function Issue({
  issue,
  onFix,
  productLink,
  action,
  children,
}: {
  issue: ReadinessIssue
  onFix: Props['onFix']
  productLink?: string
  action?: ReactNode
  children: ReactNode
}) {
  const fix = onFix?.(issue.code)
  return (
    <li className="flex gap-2">
      {children}
      <span>
        {issue.message}{' '}
        {action ? (
          <span className="mt-2 block">{action}</span>
        ) : fix ? (
          <button
            type="button"
            onClick={fix}
            className="font-medium text-primary underline-offset-4 hover:underline"
          >
            Corrigir
          </button>
        ) : (
          productLink &&
          issue.code === 'gtin' && (
            <Link
              to={productLink}
              className="font-medium text-primary underline-offset-4 hover:underline"
            >
              Editar variações
            </Link>
          )
        )}
      </span>
    </li>
  )
}
