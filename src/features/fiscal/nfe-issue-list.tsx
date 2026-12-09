import { ArrowRight, CircleAlert } from 'lucide-react'
import { Link } from 'react-router'
import { issueLink, type NfeIssue } from './nfe-api'

/** Pendências da nota, cada uma com o atalho para corrigir. */
export function NfeIssueList({
  issues,
  orderLink,
}: {
  issues: NfeIssue[]
  /** Onde corrigir as pendências do pedido (fora da tela do próprio pedido). */
  orderLink?: string
}) {
  return (
    <ul className="space-y-2 text-sm">
      {issues.map((issue, i) => {
        const link = issueLink(issue) ?? orderLink
        return (
          <li key={`${issue.scope}-${i}`} className="flex items-start gap-2">
            <CircleAlert className="mt-0.5 size-4 shrink-0 text-amber-600" aria-hidden />
            <p className="min-w-0 flex-1">
              {issue.message}
              {link && (
                <Link
                  to={link}
                  className="ml-2 inline-flex items-center gap-0.5 whitespace-nowrap text-primary hover:underline"
                >
                  Corrigir
                  <ArrowRight className="size-3" aria-hidden />
                </Link>
              )}
            </p>
          </li>
        )
      })}
    </ul>
  )
}
