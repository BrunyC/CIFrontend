import { Menu } from 'lucide-react'
import { useState } from 'react'
import { Link, Outlet, useLocation } from 'react-router'
import { BrandStripe } from '@/components/brand/brand-stripe'
import { APP_NAME, Logo } from '@/components/brand/logo'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet'
import { sectionFor } from './nav-items'
import { SidebarNav } from './sidebar-nav'
import { UserMenu } from './user-menu'

/** Layout da área logada: menu lateral (gaveta no celular) + barra superior. */
export function AppLayout() {
  const [mobileOpen, setMobileOpen] = useState(false)
  const section = sectionFor(useLocation().pathname)

  return (
    <div className="min-h-svh bg-background">
      <BrandStripe className="fixed inset-x-0 top-0 z-30" />
      <aside className="fixed inset-y-0 left-0 hidden w-64 flex-col border-r bg-sidebar pt-1 lg:flex">
        <div className="flex h-16 items-center border-b px-5">
          <Link to="/" aria-label="Visão geral">
            <Logo />
          </Link>
        </div>
        <div className="flex-1 overflow-y-auto px-3 py-4">
          <SidebarNav />
        </div>
        <SidebarFooter />
      </aside>

      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent side="left" className="w-72 p-0">
          <SheetTitle className="sr-only">Menu</SheetTitle>
          <SheetDescription className="sr-only">Navegação principal</SheetDescription>
          <div className="flex h-16 items-center border-b px-5">
            <Logo />
          </div>
          <div className="px-3 py-4">
            <SidebarNav onNavigate={() => setMobileOpen(false)} />
          </div>
        </SheetContent>
      </Sheet>

      <div className="lg:pl-64">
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
          {section && (
            <div className="hidden items-center gap-2 text-sm font-medium text-muted-foreground lg:flex">
              <section.icon className="size-4 text-primary" aria-hidden />
              {section.label}
            </div>
          )}
          <div className="ml-auto">
            <UserMenu />
          </div>
        </header>

        <main className="w-full p-4 sm:p-6 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  )
}

/** Rodapé do menu lateral. */
function SidebarFooter() {
  return (
    <div className="border-t p-4 text-xs text-muted-foreground">
      <p>
        © {new Date().getFullYear()} {APP_NAME}
      </p>
    </div>
  )
}
