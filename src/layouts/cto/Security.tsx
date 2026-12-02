import {
  ArchiveRestore,
  BugOff,
  Cloud,
  DatabaseBackup,
  FileLock2,
  Flame,
  KeyRound,
  LockKeyhole,
  ScrollText,
  ShieldCheck,
  type LucideIcon,
} from 'lucide-react'
import { security } from '../../data/cto'
import { Card, CardHeader, IconTile, cn } from '../../components/ui'
import { Chip, ViewAll } from './parts'

const checkIcons: Record<string, LucideIcon> = {
  firewall: Flame,
  ddos: Cloud,
  ssl: LockKeyhole,
  scan: BugOff,
  waf: ShieldCheck,
  backup: DatabaseBackup,
  gdpr: FileLock2,
  access: KeyRound,
  audit: ScrollText,
  dr: ArchiveRestore,
}

/** Security controls at a glance; anything needing attention is tinted amber. */
export default function Security({ className }: { className?: string }) {
  return (
    <Card className={cn('flex flex-col', className)}>
      <CardHeader title="Security & Compliance" right={<ViewAll label="View details" />} />
      <ul className="mt-3 flex flex-1 flex-col justify-between">
        {security.map((s) => {
          const Icon = checkIcons[s.icon]
          const color = s.state === 'ok' ? 'var(--up)' : 'var(--c3)'
          return (
            <li key={s.label} className="flex items-center gap-2.5 border-b border-line py-1.5 text-[12.5px] last:border-0">
              <IconTile color={color} size={26} className="rounded-[8px]">
                <Icon size={14} />
              </IconTile>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{s.label}</span>
                <span className="block truncate text-[11px] text-muted">{s.note}</span>
              </span>
              <Chip color={color} className="w-[88px] shrink-0 justify-center">
                {s.badge}
              </Chip>
            </li>
          )
        })}
      </ul>
    </Card>
  )
}
