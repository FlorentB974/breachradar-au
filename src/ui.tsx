import {
  ArrowUpRight,
  ChevronRight,
  Building2,
  HeartPulse,
  Landmark,
  ShoppingBag,
  Plane,
  GraduationCap,
  Monitor,
  RadioTower,
  Shield,
  Users,
} from 'lucide-react'
import { displayDate, number, eventFor, type Incident } from './register'

export function External({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a className="external" href={href} target="_blank" rel="noopener noreferrer">
      {children}
      <ArrowUpRight aria-hidden size={14} />
    </a>
  )
}
export function Heading({
  as: Title = 'h1',
  title,
  children,
  action,
}: {
  as?: 'h1' | 'h2'
  title: string
  children?: React.ReactNode
  action?: React.ReactNode
}) {
  return (
    <div className="heading">
      <div>
        <Title>{title}</Title>
        {children && <p>{children}</p>}
      </div>
      {action}
    </div>
  )
}
const sectorIcons: Record<string, typeof Building2> = {
  Government: Landmark,
  Healthcare: HeartPulse,
  Finance: Landmark,
  Aviation: Plane,
  Education: GraduationCap,
  Retail: ShoppingBag,
  Technology: Monitor,
  Insurance: Shield,
  Telecommunications: RadioTower,
  Nonprofit: Users,
}
export function Exposure({ row }: { row: Incident }) {
  const label = row.exposure
  return (
    <span
      className={
        'status ' +
        (label === 'Confirmed' ? 'confirmed' : ['Possible', 'Suspected'].includes(label) ? 'possible' : '')
      }
    >
      <i />
      {label}
    </span>
  )
}
export function IncidentList({ rows, full = false }: { rows: Incident[]; full?: boolean }) {
  return (
    <div className={'incident-list ' + (full ? 'expanded' : '')}>
      <div className="table-row header-row" aria-hidden>
        <span>Organisation</span>
        <span>Reported</span>
        <span>Incident type</span>
        {full && <span>People affected</span>}
        <span>Data exposure</span>
        <span />
      </div>
      {rows.map((row) => {
        const Icon = sectorIcons[row.industry] ?? Building2
        return (
          <a key={row.id} className="table-row" href={'#incident/' + row.id}>
            <span className="org">
              <span className="org-icon">
                <Icon aria-hidden size={18} />
              </span>
              <span>
                {row.organisation}
                <small>
                  {row.industry}
                  {eventFor(row) && ' · ' + eventFor(row)?.supplier}
                  {row.verification !== 'Confirmed' ? ' · ' + row.verification : ''}
                </small>
              </span>
            </span>
            <span className="reported">
              <span className="sr-only">Reported </span>
              {displayDate(row.disclosed)}
            </span>
            <span className="attack">{row.type}</span>
            {full && (
              <span className="population">
                {row.affected != null ? (
                  <>
                    <span className="sr-only">People affected </span>
                    {number(row.affected)}
                  </>
                ) : (
                  'Unknown'
                )}
              </span>
            )}
            <span className="exposed">
              <span className="sr-only">Personal data exposure </span>
              <Exposure row={row} />
            </span>
            <ChevronRight className="next" size={16} aria-hidden />
          </a>
        )
      })}
    </div>
  )
}
