import * as React from "react"
import { cn } from "cn"
import { useListExpanded } from "@/components/list-expanded"

/**
 * `list`: tabela principal de uma lista. Em telas largas ela ocupa o resto da
 * tela e rola por dentro, com o cabeçalho fixo no topo da tabela. Com a lista
 * expandida (botão no rodapé), a página rola e o cabeçalho fica logo abaixo da
 * barra superior; para isso nenhum ancestral pode cortar o conteúdo (o Card
 * precisa de `xl:overflow-visible`) e, se a tabela não couber na largura,
 * volta a rolagem horizontal sem cabeçalho fixo.
 */
function Table({
  className,
  list = false,
  ...props
}: React.ComponentProps<"table"> & { list?: boolean }) {
  const containerRef = React.useRef<HTMLDivElement>(null)
  const expanded = useListExpanded()
  const contained = list && !expanded
  const fits = useTableFits(containerRef, list && expanded)
  useFillViewport(containerRef, contained)
  const pageSticky = list && expanded && fits
  return (
    <div
      ref={containerRef}
      data-slot="table-container"
      className={cn(
        "relative w-full overflow-x-auto",
        contained && "lg:overflow-y-auto",
        pageSticky && "xl:overflow-visible"
      )}
    >
      <table
        data-slot="table"
        className={cn(
          "w-full caption-bottom text-sm",
          contained &&
            "lg:[&_thead_th]:sticky lg:[&_thead_th]:top-0 lg:[&_thead_th]:z-[5] lg:[&_thead_th]:bg-card lg:[&_thead_th]:shadow-[inset_0_-1px_0_var(--border)]",
          pageSticky &&
            "xl:[&_thead_th]:sticky xl:[&_thead_th]:top-[4.25rem] xl:[&_thead_th]:z-[5] xl:[&_thead_th]:bg-card xl:[&_thead_th]:shadow-[inset_0_-1px_0_var(--border)]",
          className
        )}
        {...props}
      />
    </div>
  )
}

/**
 * Limita a altura do contêiner para a página caber na tela: o que está acima
 * (cabeçalho, filtros) e abaixo (rodapé da lista) continua visível e a tabela
 * rola por dentro. Só em telas largas (≥ 1024px); abaixo disso a página rola.
 */
function useFillViewport(
  containerRef: React.RefObject<HTMLDivElement | null>,
  enabled: boolean
) {
  React.useEffect(() => {
    const el = containerRef.current
    if (!enabled || !el || typeof window.matchMedia !== "function") return
    const main = el.closest("main") ?? document.body
    const wide = window.matchMedia("(min-width: 1024px)")
    const update = () => {
      if (!wide.matches) {
        el.style.maxHeight = ""
        return
      }
      const rect = el.getBoundingClientRect()
      const top = rect.top + window.scrollY
      // Conteúdo abaixo da tabela até o fim da página (rodapé, margem do main).
      const below = main.getBoundingClientRect().bottom - rect.bottom
      el.style.maxHeight = `${Math.max(320, window.innerHeight - top - below)}px`
    }
    update()
    window.addEventListener("resize", update)
    wide.addEventListener("change", update)
    const observer =
      typeof ResizeObserver === "undefined" ? null : new ResizeObserver(update)
    observer?.observe(main)
    return () => {
      window.removeEventListener("resize", update)
      wide.removeEventListener("change", update)
      observer?.disconnect()
      el.style.maxHeight = ""
    }
  }, [containerRef, enabled])
}

/** Se a tabela cabe na largura do contêiner (reavaliado ao redimensionar). */
function useTableFits(
  containerRef: React.RefObject<HTMLDivElement | null>,
  enabled: boolean
) {
  const [fits, setFits] = React.useState(true)
  React.useEffect(() => {
    const container = containerRef.current
    const table = container?.firstElementChild
    if (!enabled || !container || !table) return
    const check = () =>
      setFits(table.getBoundingClientRect().width <= container.clientWidth + 1)
    check()
    if (typeof ResizeObserver === "undefined") return
    const observer = new ResizeObserver(check)
    observer.observe(container)
    observer.observe(table)
    return () => observer.disconnect()
  }, [containerRef, enabled])
  return fits
}

function TableHeader({ className, ...props }: React.ComponentProps<"thead">) {
  return (
    <thead
      data-slot="table-header"
      className={cn("[&_tr]:border-b", className)}
      {...props}
    />
  )
}

function TableBody({ className, ...props }: React.ComponentProps<"tbody">) {
  return (
    <tbody
      data-slot="table-body"
      className={cn("[&_tr:last-child]:border-0", className)}
      {...props}
    />
  )
}

function TableFooter({ className, ...props }: React.ComponentProps<"tfoot">) {
  return (
    <tfoot
      data-slot="table-footer"
      className={cn(
        "border-t bg-muted/50 font-medium [&>tr]:last:border-b-0",
        className
      )}
      {...props}
    />
  )
}

function TableRow({ className, ...props }: React.ComponentProps<"tr">) {
  return (
    <tr
      data-slot="table-row"
      className={cn(
        "border-b transition-colors hover:bg-accent has-aria-expanded:bg-muted/50 data-[state=selected]:bg-accent/60",
        className
      )}
      {...props}
    />
  )
}

function TableHead({ className, ...props }: React.ComponentProps<"th">) {
  return (
    <th
      data-slot="table-head"
      className={cn(
        "h-10 px-2 text-left align-middle font-medium whitespace-nowrap text-foreground [&:has([role=checkbox])]:pr-0",
        className
      )}
      {...props}
    />
  )
}

function TableCell({ className, ...props }: React.ComponentProps<"td">) {
  return (
    <td
      data-slot="table-cell"
      className={cn(
        "p-2 align-middle whitespace-nowrap [&:has([role=checkbox])]:pr-0",
        className
      )}
      {...props}
    />
  )
}

function TableCaption({
  className,
  ...props
}: React.ComponentProps<"caption">) {
  return (
    <caption
      data-slot="table-caption"
      className={cn("mt-4 text-sm text-muted-foreground", className)}
      {...props}
    />
  )
}

export {
  Table,
  TableHeader,
  TableBody,
  TableFooter,
  TableHead,
  TableRow,
  TableCell,
  TableCaption,
}
