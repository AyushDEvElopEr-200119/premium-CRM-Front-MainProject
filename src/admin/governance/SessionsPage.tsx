import { useCallback, useEffect, useMemo, useState } from 'react'
import { MonitorSmartphone, Users } from 'lucide-react'
import { Reveal } from '../../components/motion'
import { listSessions, revokeSession, type Session } from '../governanceApi'
import ReauthSheet, { type ReauthRequest } from '../ReauthSheet'
import { Button, Empty, SearchBox, StatTiles, Table } from '../ui'
import { ErrorLine, Muted, ago, fmtDateTime } from './common'

/** Session monitoring (Part 38.15): every open back-office sign-in, with revoke. */
export default function SessionsPage() {
  const [rows, setRows] = useState<Session[] | null>(null)
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const [reauth, setReauth] = useState<ReauthRequest | null>(null)
  const load = useCallback(() => {
    listSessions()
      .then((data) => {
        setRows(data)
        setError('')
      })
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'Sessions couldn’t be loaded'))
  }, [])
  useEffect(() => load(), [load])
  const q = query.trim().toLowerCase()
  const shown = useMemo(() => (rows ?? []).filter((s) => !q || `${s.name} ${s.username} ${s.ip ?? ''} ${s.browser} ${s.os}`.toLowerCase().includes(q)), [rows, q])

  return (
    <div className="flex flex-col gap-5">
      <StatTiles
        items={[
          { label: 'Open sessions', value: rows?.length ?? 0, color: 'var(--sys-blue)', icon: <MonitorSmartphone size={16} /> },
          { label: 'People signed in', value: new Set((rows ?? []).map((s) => s.staffId)).size, color: 'var(--sys-green)', icon: <Users size={16} /> },
        ]}
      />
      <Reveal className="glass rounded-[22px] p-4 sm:p-5">
        <SearchBox value={query} onChange={setQuery} placeholder="Search person, IP or device" className="max-w-[360px]" />
        <ErrorLine text={error} />
        <div className="mt-3">
          <Table minWidth={860} head={['Person', 'Device', 'IP address', 'Signed in', 'Last active', 'Session age', '']} empty={rows && !shown.length && <Empty>No open sessions.</Empty>}>
            {shown.map((s) => (
              <tr key={s.id}>
                <td>
                  <span className="block font-medium">
                    {s.name} {s.current && <span className="text-[11px] text-[var(--sys-green)]">· you, this session</span>}
                  </span>
                  <span className="block text-[11.5px] text-muted">@{s.username}</span>
                </td>
                <td>
                  {s.browser} on {s.os}
                </td>
                <td className="text-muted">{s.ip ?? '—'}</td>
                <td className="whitespace-nowrap">{fmtDateTime(s.signedInAt)}</td>
                <td className="whitespace-nowrap text-muted">{ago(s.lastActiveAt)}</td>
                <td className="whitespace-nowrap text-muted">{ago(s.signedInAt).replace(' ago', '')}</td>
                <td className="text-right">
                  <Button
                    variant="danger"
                    className="h-7 px-2.5 text-[11.5px]"
                    onClick={() =>
                      setReauth({
                        title: `End ${s.name}’s session`,
                        impact: [`${s.browser} on ${s.os} (${s.ip ?? 'unknown IP'}) is signed out at once.`, s.current ? 'This is your own current session: you will be signed out.' : 'Their other sessions stay open.'],
                        context: [
                          { label: 'Account', value: `@${s.username}` },
                          { label: 'Signed in', value: fmtDateTime(s.signedInAt) },
                        ],
                        confirmLabel: 'End session',
                        danger: true,
                        run: async (reason, token) => {
                          await revokeSession(s.id, reason, token)
                          load()
                        },
                      })
                    }
                  >
                    End
                  </Button>
                </td>
              </tr>
            ))}
          </Table>
          {!rows && !error && <Muted>Loading…</Muted>}
        </div>
      </Reveal>
      <ReauthSheet request={reauth} onClose={() => setReauth(null)} />
    </div>
  )
}
