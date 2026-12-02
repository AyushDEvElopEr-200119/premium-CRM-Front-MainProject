import { Handshake, Headset, IdCard, Megaphone, Users, type LucideIcon } from 'lucide-react'
import { brands, type BrandId } from '../../data/ceo'
import { applications } from '../../data/cto'
import { Card, CardHeader, IconTile, cn } from '../../components/ui'
import BrandLogo from '../shared/BrandLogo'
import { Chip, ViewAll } from './parts'
import { statusColor, thead, trow } from './tokens'

const groupIcons: Record<string, LucideIcon> = { crm: Users, hrms: IdCard, marketing: Megaphone, support: Headset, affiliate: Handshake }

/** Every app with environment, health, uptime and latency. A brand filter keeps that brand's site plus shared systems. */
export default function AppStatus({ brand, className }: { brand: BrandId; className?: string }) {
  const rows = applications.filter((a) => brand === 'all' || a.brand === brand || a.brand === 'all')

  return (
    <Card className={cn('flex flex-col', className)}>
      <CardHeader title="Application Status" right={<ViewAll />} />
      <div className="no-scrollbar mt-3 overflow-x-auto">
        <table className="w-full min-w-[480px] text-left text-[12.5px]">
          <thead>
            <tr className={thead}>
              <th>Application</th>
              <th>Environment</th>
              <th>Status</th>
              <th className="text-right">Uptime</th>
              <th className="text-right">Response</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((a) => {
              const Icon = groupIcons[a.icon]
              const slow = a.responseMs >= 1000
              return (
                <tr key={a.name} className={trow}>
                  <td>
                    <span className="flex items-center gap-2.5 font-medium">
                      {a.brand === 'all' ? (
                        <IconTile color="var(--c5)" size={28} className="rounded-[7px]">
                          <Icon size={13} />
                        </IconTile>
                      ) : (
                        <BrandLogo id={a.brand} size={28} className="rounded-[7px]" />
                      )}
                      <span className="min-w-0">
                        <span className="block whitespace-nowrap">{a.name}</span>
                        <span className="block text-[11px] font-normal text-muted">{a.brand === 'all' ? 'All brands' : brands.find((b) => b.id === a.brand)!.name}</span>
                      </span>
                    </span>
                  </td>
                  <td className={cn(a.env === 'Staging' ? 'text-accent-ink' : 'text-muted')}>{a.env}</td>
                  <td>
                    <Chip color={statusColor[a.status]} dot>
                      {a.status}
                    </Chip>
                  </td>
                  <td className="text-right tabular-nums">{a.uptime.toFixed(2)}%</td>
                  <td className={cn('whitespace-nowrap text-right tabular-nums', slow && 'font-semibold text-down')}>
                    {slow ? `${(a.responseMs / 1000).toFixed(1)} s` : `${a.responseMs} ms`}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </Card>
  )
}
