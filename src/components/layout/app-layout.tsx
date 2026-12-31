import { Menu, PanelLeftClose, PanelLeftOpen } from 'lucide-react'
import { useState } from 'react'
import { Link, Outlet } from 'react-router'
import { BrandStripe } from '@/components/brand/brand-stripe'
import { APP_NAME, Logo } from '@/components/brand/logo'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet'
import { EmailConfirmationBanner } from '@/features/auth/email-confirmation-banner'
import { TrialEndedNav, TrialGate, TrialReminderDialog } from '@/features/plan/trial-gate'
import { useTrialStatus } from '@/features/plan/use-trial-status'
import { cn } from '@/lib/utils'
import { BreadcrumbProvider, Breadcrumbs } from './breadcrumbs'
import { CommandMenu } from './command-menu'
import { NavigationProgress } from './navigation-progress'
import { SidebarNav } from './sidebar-nav'
import { useSidebarCollapsed } from './use-sidebar-collapsed'
import { UserMenu } from './user-menu'

/** Layout da área logada: menu lateral (gaveta no celular) + barra superior. */
export function AppLayout() {
  const [mobileOpen, setMobileOpen] = useState(false)
  const { collapsed, toggle } = useSidebarCollapsed()
  // Teste encerrado sem assinatura: sem menu e sem busca, só o menu do usuário.
  const { expired } = useTrialStatus()

  return (
    <BreadcrumbProvider>
      <div className="min-h-svh bg-background">
        <BrandStripe className="fixed inset-x-0 top-0 z-30" />
        <NavigationProgress />
        <aside
          className={cn(
            'fixed inset-y-0 left-0 z-20 hidden flex-col border-r bg-sidebar pt-1 transition-[width] duration-200 lg:flex',
            collapsed ? 'w-16' : 'w-64',
          )}
        >
          <div
            className={cn(
              'flex h-16 shrink-0 items-center overflow-hidden border-b',
              collapsed ? 'justify-center px-2' : 'px-5',
            )}
          >
            <Link to="/" aria-label="Visão geral">
              <Logo compact={collapsed} />
            </Link>
          </div>
          <div
            className={cn(
              'flex-1 overflow-x-hidden overflow-y-auto py-4',
              collapsed ? 'px-2' : 'px-3',
            )}
          >
            {expired ? (
              <TrialEndedNav collapsed={collapsed} />
            ) : (
              <SidebarNav collapsed={collapsed} />
            )}
          </div>
          <SidebarFooter collapsed={collapsed} onToggle={toggle} />
        </aside>

        <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
          <SheetContent side="left" className="w-72 p-0">
            <SheetTitle className="sr-only">Menu</SheetTitle>
            <SheetDescription className="sr-only">Navegação principal</SheetDescription>
            <div className="flex h-16 items-center border-b px-5">
              <Logo />
            </div>
            <div className="px-3 py-4">
              {expired ? (
                <TrialEndedNav onNavigate={() => setMobileOpen(false)} />
              ) : (
                <SidebarNav onNavigate={() => setMobileOpen(false)} />
              )}
            </div>
          </SheetContent>
        </Sheet>

        <div
          className={cn('transition-[padding] duration-200', collapsed ? 'lg:pl-16' : 'lg:pl-64')}
        >
          <header className="sticky top-1 z-10 flex h-16 items-center gap-3 border-b bg-background/95 px-4 backdrop-blur sm:px-6">
            <Button
              variant="ghost"
              size="icon"
              className="lg:hidden"
              onClick={() => setMobileOpen(true)}
              aria-label="Abrir menu"
            >
              <Menu />
            </Button>
            <Logo className="lg:hidden" />
            <Breadcrumbs className="hidden lg:block" />
            <div className="ml-auto flex items-center gap-2">
              {!expired && <CommandMenu className="lg:w-80" />}
              <UserMenu />
            </div>
          </header>

          <main className="w-full p-4 sm:p-6 lg:p-8">
            <EmailConfirmationBanner />
            <TrialGate>
              <Outlet />
            </TrialGate>
            <TrialReminderDialog />
          </main>
        </div>
      </div>
    </BreadcrumbProvider>
  )
}

/** Rodapé do menu lateral: botão de recolher e, aberto, o nome da empresa. */
function SidebarFooter({ collapsed, onToggle }: { collapsed: boolean; onToggle: () => void }) {
  const label = collapsed ? 'Expandir menu' : 'Recolher menu'
  return (
    <div
      className={cn(
        'flex items-center gap-2 border-t text-xs text-muted-foreground',
        collapsed ? 'justify-center p-2' : 'py-2 pr-2 pl-4',
      )}
    >
      {!collapsed && (
        <p className="truncate">
          © {new Date().getFullYear()} {APP_NAME}
        </p>
      )}
      <Button
        variant="ghost"
        size="icon"
        className={cn('shrink-0 text-muted-foreground', !collapsed && 'ml-auto')}
        onClick={onToggle}
        aria-label={label}
        title={`${label} (Ctrl B)`}
      >
        {collapsed ? <PanelLeftOpen /> : <PanelLeftClose />}
      </Button>
    </div>
  )
}
