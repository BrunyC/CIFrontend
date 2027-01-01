import {
  Building2,
  Gauge,
  ChevronsUpDown,
  LifeBuoy,
  LogOut,
  ShieldCheck,
  UserPen,
  Users,
} from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { can } from '@/features/auth/permissions'
import { useAuth } from '@/features/auth/use-auth'
import { SupportDialog } from '@/features/support/support-dialog'
import { canManageTeam } from '@/features/team/team'

function initials(name: string): string {
  const parts = name.trim().split(/\s+/)
  return ((parts[0]?.[0] ?? '') + (parts.length > 1 ? (parts.at(-1)?.[0] ?? '') : '')).toUpperCase()
}

export function UserMenu() {
  const { me, logout } = useAuth()
  const navigate = useNavigate()
  const [support, setSupport] = useState(false)
  if (!me) return null

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger className="flex items-center gap-2 rounded-md p-1.5 text-left outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring">
          <Avatar className="size-8">
            <AvatarFallback className="bg-primary text-xs font-medium text-primary-foreground">
              {initials(me.user.name)}
            </AvatarFallback>
          </Avatar>
          <span className="hidden flex-col text-sm leading-tight sm:flex">
            <span className="font-medium">{me.user.name}</span>
            <span className="text-xs text-muted-foreground">{me.tenant.name}</span>
          </span>
          <ChevronsUpDown className="hidden size-4 text-muted-foreground sm:block" aria-hidden />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-60">
          <DropdownMenuLabel className="font-normal">
            <div className="flex flex-col gap-0.5">
              <span className="text-sm font-medium">{me.user.name}</span>
              <span className="truncate text-xs text-muted-foreground">{me.user.email}</span>
            </div>
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={() => navigate('/conta')}>
            <UserPen />
            Minha conta
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => navigate('/empresa')}>
            <Building2 />
            Dados da empresa
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => navigate('/plano')}>
            <Gauge />
            Plano e uso
          </DropdownMenuItem>
          {can(me, 'company.edit') && (
            <DropdownMenuItem onSelect={() => navigate('/privacidade-dos-compradores')}>
              <ShieldCheck />
              Privacidade dos compradores
            </DropdownMenuItem>
          )}
          {canManageTeam(me.user.role) && (
            <DropdownMenuItem onSelect={() => navigate('/usuarios')}>
              <Users />
              Usuários
            </DropdownMenuItem>
          )}
          <DropdownMenuItem onSelect={() => setSupport(true)}>
            <LifeBuoy />
            Falar com o suporte
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={() => void logout()}>
            <LogOut />
            Sair
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <SupportDialog open={support} onOpenChange={setSupport} />
    </>
  )
}
