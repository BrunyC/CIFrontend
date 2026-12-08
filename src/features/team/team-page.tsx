import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Check, Copy, KeyRound, LoaderCircle, Link2, TriangleAlert, UserPlus } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { PageHeader } from '@/components/page-header'
import { Alert, AlertDescription } from '@/components/ui/alert'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { ApiError } from '@/lib/api'
import { ROLE_LABELS } from '@/features/auth/auth-api'
import {
  OPERATOR_PERMISSIONS,
  PERMISSION_LABELS,
  type OperatorPermission,
} from '@/features/auth/permissions'
import { Checkbox } from '@/components/ui/checkbox'
import { useAuth } from '@/features/auth/use-auth'
import { teamApi, type AssignableRole, type Invitation, type Team, type TeamUser } from './team-api'
import { assignableRoles, canManageMember, canManageTeam, invitationLink } from './team'

const teamKey = ['team'] as const
const dateTime = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' })
const date = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short' })

const ROLE_HINTS: Record<AssignableRole, string> = {
  admin: 'Faz tudo, inclusive dados da empresa e convites de operadores.',
  operator: 'Trabalha com produtos, anúncios, estoque e pedidos.',
}

const errorMessage = (err: unknown, fallback: string) =>
  err instanceof ApiError ? err.message : fallback

/** Usuários da empresa: convites por link, papéis e acesso. */
export function TeamPage() {
  const { me } = useAuth()
  const allowed = canManageTeam(me?.user.role)
  const query = useQuery({
    queryKey: teamKey,
    queryFn: ({ signal }) => teamApi.list(signal),
    enabled: allowed,
  })
  const [inviting, setInviting] = useState(false)
  const [link, setLink] = useState<{ email: string; url: string } | null>(null)

  const showLink = (email: string, token: string) =>
    setLink({ email, url: invitationLink(window.location.origin, token) })

  return (
    <div className="max-w-5xl space-y-6">
      <PageHeader
        title="Usuários"
        description="Quem acessa a sua loja. Convide pessoas por um link e escolha o que cada uma pode fazer."
        actions={
          allowed && (
            <Button onClick={() => setInviting(true)}>
              <UserPlus />
              Convidar usuário
            </Button>
          )
        }
      />

      {!allowed ? (
        <Alert>
          <TriangleAlert />
          <AlertDescription>
            Só o proprietário ou um administrador pode gerenciar os usuários.
          </AlertDescription>
        </Alert>
      ) : query.isError ? (
        <Alert variant="destructive">
          <TriangleAlert />
          <AlertDescription>
            {errorMessage(query.error, 'Não foi possível carregar os usuários.')}
          </AlertDescription>
        </Alert>
      ) : !query.data ? (
        <div className="space-y-4">
          <Skeleton className="h-48 w-full" />
          <Skeleton className="h-32 w-full" />
        </div>
      ) : (
        <>
          <UsersCard users={query.data.users} />
          <InvitationsCard invitations={query.data.invitations} onLink={showLink} />
        </>
      )}

      {allowed && (
        <InviteDialog
          open={inviting}
          onOpenChange={setInviting}
          onCreated={(email, token) => {
            setInviting(false)
            showLink(email, token)
          }}
        />
      )}
      <LinkDialog link={link} onClose={() => setLink(null)} />
    </div>
  )
}

function UsersCard({ users }: { users: TeamUser[] }) {
  const { me } = useAuth()
  const queryClient = useQueryClient()
  const current = me ? { id: me.user.id, role: me.user.role } : undefined
  const roles = assignableRoles(me?.user.role)
  const [disabling, setDisabling] = useState<TeamUser | null>(null)
  const [editingPermissions, setEditingPermissions] = useState<TeamUser | null>(null)

  const update = useMutation({
    mutationFn: (v: {
      user: TeamUser
      role?: AssignableRole
      status?: TeamUser['status']
      permissions?: OperatorPermission[]
    }) =>
      teamApi.updateUser(v.user.id, {
        role: v.role,
        status: v.status,
        permissions: v.permissions,
      }),
    onSuccess: (saved, v) => {
      queryClient.setQueryData<Team>(
        teamKey,
        (team) =>
          team && { ...team, users: team.users.map((u) => (u.id === saved.id ? saved : u)) },
      )
      setDisabling(null)
      setEditingPermissions(null)
      toast.success(
        v.permissions
          ? `Permissões de ${saved.name} salvas`
          : v.status === 'disabled'
            ? `Acesso de ${saved.name} desativado`
            : v.status === 'active'
              ? `Acesso de ${saved.name} reativado`
              : `${saved.name} agora é ${ROLE_LABELS[saved.role].toLowerCase()}`,
      )
    },
    onError: (err) => toast.error(errorMessage(err, 'Não foi possível alterar o usuário.')),
  })

  return (
    <Card>
      <CardHeader>
        <CardTitle>Usuários da empresa</CardTitle>
        <CardDescription>
          Ao desativar alguém, a pessoa sai do sistema em poucos segundos. A troca de papel também
          vale em segundos.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Nome</TableHead>
              <TableHead>Papel</TableHead>
              <TableHead className="hidden md:table-cell">Último acesso</TableHead>
              <TableHead>Situação</TableHead>
              <TableHead className="w-0" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {users.map((user) => {
              const manageable = canManageMember(current, user)
              const busy = update.isPending && update.variables?.user.id === user.id
              return (
                <TableRow key={user.id}>
                  <TableCell>
                    <div className="font-medium">
                      {user.name}
                      {user.id === me?.user.id && (
                        <span className="ml-2 text-xs font-normal text-muted-foreground">
                          (você)
                        </span>
                      )}
                    </div>
                    <div className="text-sm text-muted-foreground">{user.email}</div>
                  </TableCell>
                  <TableCell>
                    {manageable && roles.length > 1 ? (
                      <Select
                        value={user.role}
                        disabled={busy}
                        onValueChange={(role) =>
                          update.mutate({ user, role: role as AssignableRole })
                        }
                      >
                        <SelectTrigger
                          size="sm"
                          className="w-40"
                          aria-label={`Papel de ${user.name}`}
                        >
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {roles.map((r) => (
                            <SelectItem key={r} value={r}>
                              {ROLE_LABELS[r]}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    ) : (
                      ROLE_LABELS[user.role]
                    )}
                  </TableCell>
                  <TableCell className="hidden text-muted-foreground md:table-cell">
                    {user.lastLoginAt ? dateTime.format(new Date(user.lastLoginAt)) : 'Nunca'}
                  </TableCell>
                  <TableCell>
                    {user.status === 'active' ? (
                      <Badge variant="secondary">Ativo</Badge>
                    ) : (
                      <Badge variant="destructive">Desativado</Badge>
                    )}
                  </TableCell>
                  <TableCell className="text-right whitespace-nowrap">
                    {manageable && user.role === 'operator' && (
                      <Button
                        variant="outline"
                        size="sm"
                        className="mr-1"
                        disabled={busy}
                        onClick={() => setEditingPermissions(user)}
                      >
                        <KeyRound />
                        Permissões ({user.permissions.length})
                      </Button>
                    )}
                    {manageable &&
                      (user.status === 'active' ? (
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={busy}
                          onClick={() => setDisabling(user)}
                        >
                          Desativar
                        </Button>
                      ) : (
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={busy}
                          onClick={() => update.mutate({ user, status: 'active' })}
                        >
                          {busy && <LoaderCircle className="animate-spin" />}
                          Reativar
                        </Button>
                      ))}
                  </TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      </CardContent>

      <PermissionsDialog
        user={editingPermissions}
        saving={update.isPending}
        onClose={() => !update.isPending && setEditingPermissions(null)}
        onSave={(user, permissions) => update.mutate({ user, permissions })}
      />

      <AlertDialog
        open={!!disabling}
        onOpenChange={(open) => !open && !update.isPending && setDisabling(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Desativar {disabling?.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              A pessoa sai do sistema em todos os aparelhos e não consegue mais entrar. Você pode
              reativar quando quiser.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={update.isPending}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={update.isPending}
              onClick={(e) => {
                e.preventDefault()
                if (disabling) update.mutate({ user: disabling, status: 'disabled' })
              }}
            >
              {update.isPending && <LoaderCircle className="animate-spin" />}
              Desativar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  )
}

function InvitationsCard({
  invitations,
  onLink,
}: {
  invitations: Invitation[]
  onLink: (email: string, token: string) => void
}) {
  const { me } = useAuth()
  const queryClient = useQueryClient()
  const roles = assignableRoles(me?.user.role)

  const renew = useMutation({
    mutationFn: (inv: Invitation) =>
      teamApi.invite({ email: inv.email, role: inv.role as AssignableRole }),
    onSuccess: (created) => {
      void queryClient.invalidateQueries({ queryKey: teamKey })
      onLink(created.invitation.email, created.token)
    },
    onError: (err) => toast.error(errorMessage(err, 'Não foi possível gerar o link.')),
  })
  const revoke = useMutation({
    mutationFn: (inv: Invitation) => teamApi.revokeInvitation(inv.id),
    onSuccess: (_, inv) => {
      queryClient.setQueryData<Team>(
        teamKey,
        (team) => team && { ...team, invitations: team.invitations.filter((i) => i.id !== inv.id) },
      )
      toast.success(`Convite de ${inv.email} cancelado`)
    },
    onError: (err) => toast.error(errorMessage(err, 'Não foi possível cancelar o convite.')),
  })

  if (invitations.length === 0) return null

  return (
    <Card>
      <CardHeader>
        <CardTitle>Convites pendentes</CardTitle>
        <CardDescription>
          O link só aparece quando o convite é criado. Perdeu o link? Gere um novo: o anterior deixa
          de valer.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>E-mail</TableHead>
              <TableHead>Papel</TableHead>
              <TableHead className="hidden md:table-cell">Convidado por</TableHead>
              <TableHead>Validade</TableHead>
              <TableHead className="w-0" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {invitations.map((inv) => {
              const manageable = roles.includes(inv.role as AssignableRole)
              const busy =
                (renew.isPending && renew.variables?.id === inv.id) ||
                (revoke.isPending && revoke.variables?.id === inv.id)
              return (
                <TableRow key={inv.id}>
                  <TableCell className="font-medium">{inv.email}</TableCell>
                  <TableCell>{ROLE_LABELS[inv.role]}</TableCell>
                  <TableCell className="hidden text-muted-foreground md:table-cell">
                    {inv.invitedBy ?? '—'}
                  </TableCell>
                  <TableCell>
                    {inv.expired ? (
                      <Badge variant="destructive">Expirado</Badge>
                    ) : (
                      <span className="text-muted-foreground">
                        até {date.format(new Date(inv.expiresAt))}
                      </span>
                    )}
                  </TableCell>
                  <TableCell>
                    {manageable && (
                      <div className="flex justify-end gap-1">
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={busy}
                          onClick={() => renew.mutate(inv)}
                        >
                          <Link2 />
                          Novo link
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={busy}
                          onClick={() => revoke.mutate(inv)}
                        >
                          Cancelar
                        </Button>
                      </div>
                    )}
                  </TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  )
}

function InviteDialog({
  open,
  onOpenChange,
  onCreated,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onCreated: (email: string, token: string) => void
}) {
  const { me } = useAuth()
  const queryClient = useQueryClient()
  const roles = assignableRoles(me?.user.role)
  const [email, setEmail] = useState('')
  const [role, setRole] = useState<AssignableRole>('operator')
  const [error, setError] = useState<string | null>(null)

  const invite = useMutation({
    mutationFn: () => teamApi.invite({ email: email.trim().toLowerCase(), role }),
    onSuccess: (created) => {
      void queryClient.invalidateQueries({ queryKey: teamKey })
      setEmail('')
      setRole('operator')
      onCreated(created.invitation.email, created.token)
    },
    onError: (err) => setError(errorMessage(err, 'Não foi possível criar o convite.')),
  })

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (invite.isPending) return
        setError(null)
        onOpenChange(next)
      }}
    >
      <DialogContent>
        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault()
            if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
              setError('Informe um e-mail válido')
              return
            }
            setError(null)
            invite.mutate()
          }}
          className="space-y-6"
        >
          <DialogHeader>
            <DialogTitle>Convidar usuário</DialogTitle>
            <DialogDescription>
              Vamos gerar um link para você enviar à pessoa (por WhatsApp, por exemplo). Ela cria a
              própria senha ao abrir o link.
            </DialogDescription>
          </DialogHeader>
          <FieldGroup>
            <Field data-invalid={!!error}>
              <FieldLabel htmlFor="invite-email">E-mail da pessoa</FieldLabel>
              <Input
                id="invite-email"
                type="email"
                autoComplete="off"
                maxLength={254}
                placeholder="pessoa@email.com"
                value={email}
                aria-invalid={!!error}
                onChange={(e) => setEmail(e.target.value)}
              />
              <FieldDescription>Será o e-mail de acesso dela.</FieldDescription>
              <FieldError>{error}</FieldError>
            </Field>
            <Field>
              <FieldLabel htmlFor="invite-role">Papel</FieldLabel>
              <Select value={role} onValueChange={(v) => setRole(v as AssignableRole)}>
                <SelectTrigger id="invite-role" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {roles.map((r) => (
                    <SelectItem key={r} value={r}>
                      {ROLE_LABELS[r]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FieldDescription>{ROLE_HINTS[role]}</FieldDescription>
            </Field>
          </FieldGroup>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={invite.isPending}
              onClick={() => onOpenChange(false)}
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={invite.isPending}>
              {invite.isPending && <LoaderCircle className="animate-spin" />}
              Gerar link do convite
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function LinkDialog({
  link,
  onClose,
}: {
  link: { email: string; url: string } | null
  onClose: () => void
}) {
  const [copied, setCopied] = useState(false)

  async function copy() {
    if (!link) return
    try {
      await navigator.clipboard.writeText(link.url)
      setCopied(true)
      toast.success('Link copiado')
    } catch {
      toast.error('Não foi possível copiar. Selecione o link e copie manualmente.')
    }
  }

  return (
    <Dialog
      open={!!link}
      onOpenChange={(open) => {
        if (!open) {
          setCopied(false)
          onClose()
        }
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Convite criado</DialogTitle>
          <DialogDescription>
            Envie este link para {link?.email}. Ele vale por 7 dias e pode ser usado uma vez. Por
            segurança, ele não aparece de novo depois que você fechar esta janela.
          </DialogDescription>
        </DialogHeader>
        <div className="flex gap-2">
          <Input
            readOnly
            value={link?.url ?? ''}
            aria-label="Link do convite"
            onFocus={(e) => e.target.select()}
          />
          <Button type="button" onClick={() => void copy()}>
            {copied ? <Check /> : <Copy />}
            {copied ? 'Copiado' : 'Copiar'}
          </Button>
        </div>
        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => {
              setCopied(false)
              onClose()
            }}
          >
            Concluir
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/** Liga e desliga as permissões extras de um operador. */
function PermissionsDialog({
  user,
  saving,
  onClose,
  onSave,
}: {
  user: TeamUser | null
  saving: boolean
  onClose: () => void
  onSave: (user: TeamUser, permissions: OperatorPermission[]) => void
}) {
  return (
    <Dialog open={!!user} onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        {/* key: recomeça as marcações a cada usuário aberto. */}
        {user && (
          <PermissionsForm
            key={user.id}
            user={user}
            saving={saving}
            onClose={onClose}
            onSave={onSave}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}

function PermissionsForm({
  user,
  saving,
  onClose,
  onSave,
}: {
  user: TeamUser
  saving: boolean
  onClose: () => void
  onSave: (user: TeamUser, permissions: OperatorPermission[]) => void
}) {
  const [checked, setChecked] = useState(() => new Set(user.permissions))
  const toggle = (p: OperatorPermission, on: boolean) =>
    setChecked((prev) => {
      const next = new Set(prev)
      if (on) next.add(p)
      else next.delete(p)
      return next
    })

  return (
    <>
      <DialogHeader>
        <DialogTitle>Permissões de {user.name}</DialogTitle>
        <DialogDescription>
          O operador já cadastra produtos, cria e edita rascunhos de anúncio, lança estoque e trata
          pedidos. Marque o que mais essa pessoa pode fazer. Vale em poucos segundos.
        </DialogDescription>
      </DialogHeader>
      <div className="space-y-1">
        {OPERATOR_PERMISSIONS.map((p) => (
          <label
            key={p}
            htmlFor={`perm-${p}`}
            className="flex cursor-pointer items-start gap-3 rounded-md p-2 hover:bg-accent/50"
          >
            <Checkbox
              id={`perm-${p}`}
              className="mt-0.5"
              checked={checked.has(p)}
              disabled={saving}
              onCheckedChange={(v) => toggle(p, v === true)}
            />
            <span className="space-y-0.5">
              <span className="block text-sm font-medium">{PERMISSION_LABELS[p].label}</span>
              <span className="block text-sm text-muted-foreground">
                {PERMISSION_LABELS[p].description}
              </span>
            </span>
          </label>
        ))}
      </div>
      <DialogFooter>
        <Button variant="outline" disabled={saving} onClick={onClose}>
          Cancelar
        </Button>
        <Button
          disabled={saving}
          onClick={() =>
            onSave(
              user,
              OPERATOR_PERMISSIONS.filter((p) => checked.has(p)),
            )
          }
        >
          {saving && <LoaderCircle className="animate-spin" />}
          Salvar permissões
        </Button>
      </DialogFooter>
    </>
  )
}
