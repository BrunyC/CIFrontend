import { Check, PackageOpen, PaintBucket } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { cn } from '@/lib/utils'
import { EMPTY_PACKAGE, packageSummary, parsePackage, type PackageDraft } from './attribute-grid'

const FIELDS: Array<{ key: keyof PackageDraft; label: string; unit: string }> = [
  { key: 'weightKg', label: 'Peso', unit: 'kg' },
  { key: 'lengthCm', label: 'Comprimento', unit: 'cm' },
  { key: 'widthCm', label: 'Largura', unit: 'cm' },
  { key: 'heightCm', label: 'Altura', unit: 'cm' },
]

/** Peso e medidas do pacote pronto para envio. */
function PackageEditor({
  value,
  onChange,
}: {
  value: PackageDraft
  onChange: (value: PackageDraft) => void
}) {
  return (
    <div className="grid grid-cols-2 gap-2">
      {FIELDS.map((f) => (
        <div key={f.key} className="space-y-1">
          <Label htmlFor={`pkg-${f.key}`} className="text-xs">
            {f.label} ({f.unit})
          </Label>
          <Input
            id={`pkg-${f.key}`}
            value={value[f.key]}
            inputMode={f.key === 'weightKg' ? 'decimal' : 'numeric'}
            placeholder={f.key === 'weightKg' ? '0,3' : '20'}
            onChange={(e) => onChange({ ...value, [f.key]: e.target.value })}
          />
        </div>
      ))}
    </div>
  )
}

/** Mensagem de validação, ou null se a embalagem está completa e válida. */
function problem(draft: PackageDraft): string | null {
  const parsed = parsePackage(draft)
  return typeof parsed === 'string' ? parsed : null
}

/**
 * Célula de embalagem: mostra o que foi digitado (ainda não salvo), "Preencher"
 * quando o produto não tem embalagem, ou "Cadastrada" quando já tem.
 */
export function PackageCell({
  draft,
  missing,
  label,
  onChange,
}: {
  /** Embalagem digitada e ainda não salva. */
  draft: PackageDraft | undefined
  /** O produto não tem embalagem. */
  missing: boolean
  label: string
  onChange: (draft: PackageDraft) => void
}) {
  const [open, setOpen] = useState(false)
  const [value, setValue] = useState<PackageDraft>(draft ?? EMPTY_PACKAGE)
  const error = problem(value)

  return (
    <Popover
      open={open}
      onOpenChange={(o) => {
        if (o) setValue(draft ?? EMPTY_PACKAGE)
        setOpen(o)
      }}
    >
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          aria-label={label}
          className={cn(
            'w-full min-w-40 justify-start font-normal',
            draft && 'border-info bg-info/5',
            !draft && missing && 'border-destructive/50 bg-destructive/5 text-muted-foreground',
            !draft && !missing && 'text-muted-foreground',
          )}
        >
          {draft ? (
            packageSummary(draft)
          ) : missing ? (
            <>
              <PackageOpen />
              Preencher
            </>
          ) : (
            <>
              <Check className="text-success" />
              Cadastrada
            </>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-72 space-y-3" align="start">
        <p className="text-sm font-medium">Embalagem do produto</p>
        <p className="text-xs text-muted-foreground">
          Pacote pronto para envio. Vale para todos os anúncios deste produto.
        </p>
        <PackageEditor value={value} onChange={setValue} />
        {error && value !== EMPTY_PACKAGE && <p className="text-xs text-destructive">{error}</p>}
        <div className="flex justify-end">
          <Button
            size="sm"
            disabled={!!error}
            onClick={() => {
              onChange(value)
              setOpen(false)
            }}
          >
            Aplicar
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  )
}

/** Balde da coluna Embalagem: mesma caixa nos produtos sem embalagem ou em todos. */
export function FillPackage({
  onApply,
}: {
  onApply: (draft: PackageDraft, mode: 'empty' | 'all') => void
}) {
  const [open, setOpen] = useState(false)
  const [value, setValue] = useState<PackageDraft>(EMPTY_PACKAGE)
  const error = problem(value)
  const apply = (mode: 'empty' | 'all') => {
    onApply(value, mode)
    setOpen(false)
    setValue(EMPTY_PACKAGE)
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label="Preencher a coluna Embalagem"
          title="Preencher a coluna"
        >
          <PaintBucket />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-72 space-y-3" align="start">
        <p className="text-sm font-medium">Mesma embalagem para os produtos desta página</p>
        <PackageEditor value={value} onChange={setValue} />
        <div className="flex justify-end gap-2">
          <Button variant="outline" size="sm" disabled={!!error} onClick={() => apply('all')}>
            Em todos
          </Button>
          <Button size="sm" disabled={!!error} onClick={() => apply('empty')}>
            Só nos sem embalagem
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  )
}
