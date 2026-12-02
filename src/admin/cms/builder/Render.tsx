import type { CSSProperties, ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import type { Block, SiteTheme } from './blocks'

/** What the site around the page needs: the brand's look, header menu and footer details. */
export type SiteFrame = {
  theme: SiteTheme
  menu: { label: string; url: string }[]
  footer: Record<string, unknown>
  vehicles: { name: string; example: string; passengers: number; luggage: number; from: number }[]
  /** The brand's forms (WebCMS → Forms), for Form sections. */
  forms?: { id: string; name: string; status: string; fields: { name: string; type: string; label: string; placeholder: string; required: boolean; options: string[]; width: string }[]; settings: { submitLabel: string } }[]
}

type Item = Record<string, unknown>
const YEAR = new Date().getFullYear()
const s = (v: unknown) => (typeof v === 'string' ? v : v == null ? '' : String(v))
const list = (v: unknown) => (Array.isArray(v) ? (v as Item[]) : [])
/** Scripts and inline handlers never run in the preview. */
const safe = (html: string) => html.replace(/<script[\s\S]*?<\/script>/gi, '').replace(/\son\w+="[^"]*"/gi, '')

/** The stylesheet of the website preview. Colours and fonts come from the brand theme. */
export function siteCss(t: SiteTheme) {
  return `
:root{--p:${t.primary};--a:${t.accent};--d:${t.dark};--l:${t.light};--t:${t.text};--r:${t.radius}px;--hf:'${t.headingFont}',system-ui,sans-serif;--bf:'${t.bodyFont}',system-ui,sans-serif}
*{box-sizing:border-box}html,body{margin:0}body{font-family:var(--bf);color:var(--t);background:#fff;line-height:1.6;-webkit-font-smoothing:antialiased}
h1,h2,h3{font-family:var(--hf);line-height:1.15;margin:0 0 .5em;letter-spacing:-.01em}h1{font-size:clamp(32px,5vw,56px)}h2{font-size:clamp(24px,3.2vw,36px)}h3{font-size:20px}p{margin:0 0 1em}a{color:var(--p)}img{max-width:100%;display:block}
.wrap{margin:0 auto;padding:0 24px}.w-narrow{max-width:760px}.w-normal{max-width:1120px}.w-wide{max-width:1320px}.w-full{max-width:none}
.sec{position:relative}.pad-none{padding:0}.pad-small{padding:28px 0}.pad-medium{padding:64px 0}.pad-large{padding:110px 0}
.bg-light{background:var(--l)}.bg-dark{background:var(--d);color:#fff}.bg-brand{background:var(--p);color:#fff}.bg-image{background-size:cover;background-position:center;color:#fff}
.bg-dark a:not(.btn),.bg-brand a:not(.btn){color:#fff}.center{text-align:center}.center .row{justify-content:center}
.muted{opacity:.75}.eyebrow{display:inline-block;font-size:13px;font-weight:600;letter-spacing:.06em;text-transform:uppercase;color:var(--a);margin-bottom:12px}
.btn{display:inline-flex;align-items:center;gap:8px;padding:13px 22px;border-radius:var(--r);font-weight:600;text-decoration:none;border:2px solid transparent;font-size:15px}
.btn-primary{background:var(--a);color:#111}.btn-secondary{border-color:currentColor;color:inherit;background:transparent}.bg-none .btn-secondary,.bg-light .btn-secondary{color:var(--p)}
.row{display:flex;flex-wrap:wrap;gap:12px;margin-top:20px}
.grid{display:grid;gap:22px}.g2{grid-template-columns:repeat(2,1fr)}.g3{grid-template-columns:repeat(3,1fr)}.g4{grid-template-columns:repeat(4,1fr)}
.card{background:#fff;color:var(--t);border-radius:var(--r);padding:24px;box-shadow:0 1px 2px rgba(0,0,0,.06),0 8px 24px rgba(0,0,0,.06)}
.bg-light .card{box-shadow:0 1px 2px rgba(0,0,0,.05)}.icon{font-size:30px;margin-bottom:10px}
.hero{min-height:420px;display:flex;align-items:center}.hero .ov{position:absolute;inset:0;background:#000}.hero .in{position:relative;width:100%}
.hero-split{display:grid;grid-template-columns:1.1fr .9fr;gap:40px;align-items:center}.hero p.lead{font-size:19px;max-width:620px}
.ph{background:linear-gradient(135deg,rgba(0,0,0,.08),rgba(0,0,0,.18));border-radius:var(--r);display:flex;align-items:center;justify-content:center;color:rgba(0,0,0,.45);font-size:13px;min-height:220px}
.bg-dark .ph,.bg-brand .ph{color:rgba(255,255,255,.6);background:linear-gradient(135deg,rgba(255,255,255,.08),rgba(255,255,255,.18))}
.book{background:#fff;color:var(--t);border-radius:calc(var(--r) + 4px);padding:20px;box-shadow:0 20px 50px rgba(0,0,0,.18);margin-top:28px}
.book h3{margin-bottom:12px}.fields{display:grid;grid-template-columns:2fr 2fr 1.3fr 1fr auto;gap:10px}.fld{border:1px solid #d9dee7;border-radius:calc(var(--r) - 4px);padding:11px 12px;font-size:14px;color:#6b7280;background:#fff;min-height:44px}
.fld b{display:block;font-size:11px;color:#9aa3b2;font-weight:600;text-transform:uppercase;letter-spacing:.04em}
.split{display:grid;grid-template-columns:1fr 1fr;gap:48px;align-items:center}.split.rev>:first-child{order:2}.split img,.split .ph{border-radius:var(--r);width:100%;aspect-ratio:4/3;object-fit:cover}
.steps{counter-reset:s}.step{position:relative;padding-top:52px}.step:before{counter-increment:s;content:counter(s);position:absolute;top:0;left:0;width:38px;height:38px;border-radius:50%;background:var(--p);color:#fff;display:flex;align-items:center;justify-content:center;font-weight:700}
.car .ph{min-height:140px;margin-bottom:14px}.car .meta{display:flex;gap:14px;font-size:13px;opacity:.7;margin:6px 0 14px}.car .from{font-weight:700;font-size:18px}
table.routes{width:100%;border-collapse:collapse;background:#fff;color:var(--t);border-radius:var(--r);overflow:hidden}table.routes td,table.routes th{padding:14px 16px;text-align:left;border-bottom:1px solid #eef1f5}table.routes th{background:var(--l);font-size:13px;text-transform:uppercase;letter-spacing:.04em}table.routes td.pr{font-weight:700;color:var(--p)}
.stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:20px;text-align:center}.stat b{display:block;font-family:var(--hf);font-size:40px;line-height:1.1}
.quote{font-size:17px}.stars{color:#f5a400;letter-spacing:2px;margin-bottom:8px}
.logos{display:flex;flex-wrap:wrap;gap:28px;align-items:center;justify-content:center}.logos .lg{height:44px;min-width:120px;border-radius:8px;opacity:.7;display:flex;align-items:center;justify-content:center;font-weight:700;color:#8a93a3;background:rgba(0,0,0,.04);padding:0 14px}.logos img{height:44px;width:auto}
details{background:#fff;color:var(--t);border-radius:var(--r);padding:16px 20px;margin-bottom:10px;box-shadow:0 1px 2px rgba(0,0,0,.06)}summary{font-weight:600;cursor:pointer}details p{margin:10px 0 0}
.cap{font-size:13px;opacity:.7;margin-top:8px;text-align:center}.gal img,.gal .ph{aspect-ratio:4/3;object-fit:cover;width:100%;border-radius:var(--r);min-height:0}
.video{position:relative;padding-top:56.25%;border-radius:var(--r);overflow:hidden;background:#000}.video iframe,.video .ph{position:absolute;inset:0;width:100%;height:100%;border:0}
.form{display:grid;grid-template-columns:1fr 1fr;gap:12px}.form .full{grid-column:1/-1}.chk{font-size:13px;display:flex;gap:8px;align-items:center}
.line{border:0;border-top:1px solid rgba(0,0,0,.12)}
header.site{position:sticky;top:0;z-index:5;background:#fff;border-bottom:1px solid #eef1f5}header.site .wrap{display:flex;align-items:center;gap:24px;height:68px}
.logo{font-family:var(--hf);font-weight:700;font-size:20px;color:var(--d);text-decoration:none;display:flex;align-items:center;gap:8px}.logo img{height:36px;width:auto}
nav.menu{display:flex;gap:22px;margin-left:auto;font-size:14.5px}nav.menu a{color:var(--t);text-decoration:none;font-weight:500}.topbar{background:var(--d);color:#fff;font-size:12.5px;text-align:center;padding:7px 12px}
footer.site{background:var(--d);color:rgba(255,255,255,.8);padding:56px 0 28px;font-size:14px}footer.site .cols{display:grid;grid-template-columns:2fr 1fr 1fr;gap:32px}footer.site b{color:#fff;display:block;margin-bottom:10px}footer.site .copy{border-top:1px solid rgba(255,255,255,.12);margin-top:36px;padding-top:18px;font-size:12.5px}
.edit .blk{cursor:pointer;outline:2px solid transparent;outline-offset:-2px;transition:outline-color .12s}.edit .blk:hover{outline-color:rgba(11,95,255,.45)}.edit .blk.sel{outline-color:#0b5fff}
.edit .tag{position:absolute;top:0;left:0;z-index:4;background:#0b5fff;color:#fff;font:600 11px/1 system-ui;padding:5px 8px;border-bottom-right-radius:6px;display:none}.edit .blk:hover .tag,.edit .blk.sel .tag{display:block}
.edit .blk.hid{opacity:.35}
@media (max-width:820px){.g3,.g4{grid-template-columns:repeat(2,1fr)}.fields{grid-template-columns:1fr 1fr}.hero-split,.split{grid-template-columns:1fr}.split.rev>:first-child{order:0}footer.site .cols{grid-template-columns:1fr 1fr}nav.menu{display:none}}
@media (max-width:560px){.g2,.g3,.g4,.fields,.form{grid-template-columns:1fr}.pad-large{padding:72px 0}.pad-medium{padding:44px 0}footer.site .cols{grid-template-columns:1fr}.hide-m{display:none}}
@media (min-width:561px){.hide-d{display:none}}
`
}

export const fontsHref = (t: SiteTheme) =>
  `https://fonts.googleapis.com/css2?${[...new Set([t.headingFont, t.bodyFont])].map((f) => `family=${encodeURIComponent(f)}:wght@400;500;600;700`).join('&')}&display=swap`

function Img({ src, alt, className, label }: { src: unknown; alt?: unknown; className?: string; label?: string }) {
  return s(src) ? <img src={s(src)} alt={s(alt)} className={className} loading="lazy" /> : <div className={`ph ${className ?? ''}`}>{label ?? 'Add a photo'}</div>
}

function Buttons({ items }: { items: Item[] }) {
  if (!items.length) return null
  return (
    <div className="row">
      {items.map((b, i) => (
        <a key={i} className={`btn ${s(b.variant) === 'Secondary' ? 'btn-secondary' : 'btn-primary'}`} href={s(b.url) || '#'}>
          {s(b.label)}
        </a>
      ))}
    </div>
  )
}

function BookingBox({ d }: { d: Item }) {
  return (
    <div className="book">
      {s(d.heading) && <h3>{s(d.heading)}</h3>}
      <div className="fields">
        <div className="fld"><b>Pickup</b>{s(d.pickup) || 'Airport, hotel or address'}</div>
        <div className="fld"><b>Drop-off</b>{s(d.dropoff) || 'Where to?'}</div>
        <div className="fld"><b>Date & time</b>Choose</div>
        <div className="fld"><b>Passengers</b>2</div>
        <a className="btn btn-primary" href="/book">{s(d.buttonLabel) || 'See prices'}</a>
      </div>
      {d.showReturn ? <p className="muted" style={{ fontSize: 13, margin: '10px 0 0' }}>＋ Add a return journey</p> : null}
    </div>
  )
}

function videoEmbed(url: string) {
  const yt = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([\w-]{6,})/)
  if (yt) return `https://www.youtube-nocookie.com/embed/${yt[1]}`
  const vm = url.match(/vimeo\.com\/(\d+)/)
  if (vm) return `https://player.vimeo.com/video/${vm[1]}`
  return ''
}

/** A website home page section, outlined: its heading, intro and the titles of its cards. */
function HomeOutline({ b }: { b: Block }) {
  const d = b.data
  if (b.type === 'quoteRequest') return <><h1>{s(d.heading) || 'Request a quote'}</h1>{s(d.text) && <p className="lead">{s(d.text)}</p>}<div className="ph">{s(d.formId) ? 'Form and live estimate (shown on the website)' : 'Choose a form in the section settings'}</div></>
  if (b.type === 'serviceHero') return <><h1>{s(d.heading).replace(/\*\*/g, '') || 'Service hero'}</h1>{s(d.text) && <p className="lead">{s(d.text)}</p>}<div className="ph">Booking card (shown on the website)</div></>
  if (b.type === 'serviceIntro') return <><h1>{s(d.heading).replace(/\*\*/g, '') || 'Page header'}</h1>{s(d.text) && <p className="lead">{s(d.text).replace(/\*\*/g, '')}</p>}</>
  if (b.type === 'blogList') return <><h2>{s(d.heading) || 'Blog posts'}</h2><div className="ph">Posts from WebCMS → Blogs (shown on the website)</div></>
  if (b.type === 'serviceTours') return <><h2>{s(d.heading) || 'Tours'}</h2><div className="ph">Tours from Tour Packages (shown on the website)</div></>
  if (b.type === 'serviceMap') return <div className="ph">{s(d.address) ? `Map: ${s(d.address)}` : 'Map (shown on the website)'}</div>
  if (b.type === 'serviceQuote') return <blockquote>“{s(d.quote)}” {s(d.name)}</blockquote>
  if (b.type === 'serviceGroups') return <><h2>{s(d.heading)}</h2>{list(d.groups).map((g, i) => <div key={i}><h3>{s(g.title)}</h3><div className="grid g3">{list(g.cards).map((c, j) => <div key={j} className="card">{s(c.title)}</div>)}</div></div>)}</>
  if (b.type === 'serviceContact' || b.type === 'serviceEnquiry') return <><h2>{s(d.heading)}</h2>{s(d.text) && <p className="muted">{s(d.text)}</p>}<div className="ph">{s(d.formId) ? 'Contact form (shown on the website)' : 'Choose a form in the section settings'}</div></>
  if (b.type === 'serviceTicker') return <p className="muted">{list(d.items).map((x) => s(x.text)).filter(Boolean).join('  ◆  ') || 'News strip'}</p>
  if (b.type === 'homeHero') return <><h1>{s(d.headline).replace(/\*\*/g, '') || 'Booking hero'}</h1><div className="ph">Booking search (shown on the website)</div></>
  const cards = ['vehicles', 'items', 'steps', 'routes', 'perks', 'reviews', 'posts', 'amenities']
    .flatMap((k) => list(d[k]))
    .map((x) => s(x.title) || s(x.name) || s(x.q) || s(x.label) || (x.from ? `${s(x.from)} → ${s(x.to)}` : '') || s(x.quote).slice(0, 60))
    .filter(Boolean)
  return (
    <>
      {s(d.eyebrow) && <span className="eyebrow">{s(d.eyebrow)}</span>}
      {s(d.heading) && <h2>{s(d.heading)}</h2>}
      {s(d.text) && <p className="muted">{s(d.text)}</p>}
      {cards.length > 0 && (
        <div className="grid g3">
          {cards.slice(0, 9).map((t, i) => (
            <div key={i} className="card">{t}</div>
          ))}
        </div>
      )}
    </>
  )
}

/** One section's content, inside its wrapper. */
function Content({ b, frame }: { b: Block; frame: SiteFrame }) {
  const d = b.data
  switch (b.type) {
    case 'hero': {
      const layout = s(d.layout)
      const text = (
        <>
          {s(d.eyebrow) && <span className="eyebrow">{s(d.eyebrow)}</span>}
          <h1>{s(d.heading)}</h1>
          {s(d.text) && <p className="lead">{s(d.text)}</p>}
          <Buttons items={list(d.buttons)} />
        </>
      )
      return layout === 'Photo right' ? (
        <div className="hero-split">
          <div>{text}</div>
          <Img src={d.image} alt={d.imageAlt} />
          {d.showBooking ? <div style={{ gridColumn: '1/-1' }}><BookingBox d={{ heading: '', buttonLabel: 'See prices', showReturn: false }} /></div> : null}
        </div>
      ) : (
        <>
          {text}
          {d.showBooking ? <BookingBox d={{ heading: '', buttonLabel: 'See prices', showReturn: false }} /> : null}
        </>
      )
    }
    case 'booking':
      return <BookingBox d={d} />
    case 'text':
      return (
        <>
          {s(d.heading) && <h2>{s(d.heading)}</h2>}
          <div dangerouslySetInnerHTML={{ __html: safe(s(d.body)) }} />
        </>
      )
    case 'imageText':
      return (
        <div className={`split ${s(d.imageSide) === 'Left' ? '' : 'rev'}`}>
          <Img src={d.image} alt={d.imageAlt} />
          <div>
            {s(d.heading) && <h2>{s(d.heading)}</h2>}
            <div dangerouslySetInnerHTML={{ __html: safe(s(d.body)) }} />
            {s(d.buttonLabel) && <Buttons items={[{ label: d.buttonLabel, url: d.buttonUrl, variant: 'Primary' }]} />}
          </div>
        </div>
      )
    case 'features':
      return (
        <>
          {s(d.heading) && <h2>{s(d.heading)}</h2>}
          {s(d.intro) && <p className="muted">{s(d.intro)}</p>}
          <div className={`grid g${s(d.columns) || '3'}`} style={{ marginTop: 24 }}>
            {list(d.items).map((it, i) => (
              <div key={i} className="card">
                <div className="icon">{s(it.icon)}</div>
                <h3>{s(it.title)}</h3>
                <p className="muted" style={{ margin: 0 }}>{s(it.text)}</p>
              </div>
            ))}
          </div>
        </>
      )
    case 'steps':
      return (
        <>
          {s(d.heading) && <h2>{s(d.heading)}</h2>}
          <div className={`grid g${Math.min(4, Math.max(2, list(d.items).length))} steps`} style={{ marginTop: 24 }}>
            {list(d.items).map((it, i) => (
              <div key={i} className="step">
                <h3>{s(it.title)}</h3>
                <p className="muted">{s(it.text)}</p>
              </div>
            ))}
          </div>
        </>
      )
    case 'fleet':
      return (
        <>
          {s(d.heading) && <h2>{s(d.heading)}</h2>}
          {s(d.intro) && <p className="muted">{s(d.intro)}</p>}
          <div className="grid g3" style={{ marginTop: 24 }}>
            {(frame.vehicles.length ? frame.vehicles : [{ name: 'Business Saloon', example: 'Mercedes E-Class', passengers: 3, luggage: 2, from: 65 }]).slice(0, 6).map((v, i) => (
              <div key={i} className="card car">
                <div className="ph">{v.example}</div>
                <h3 style={{ marginBottom: 2 }}>{v.name}</h3>
                <div className="meta">
                  <span>👤 {v.passengers}</span>
                  <span>🧳 {v.luggage}</span>
                </div>
                {d.showPrices ? <p className="from">from £{Math.round(v.from)}</p> : null}
                {s(d.buttonLabel) && <a className="btn btn-primary" href="/book">{s(d.buttonLabel)}</a>}
              </div>
            ))}
          </div>
        </>
      )
    case 'pricing':
      return (
        <>
          {s(d.heading) && <h2>{s(d.heading)}</h2>}
          <table className="routes" style={{ marginTop: 18 }}>
            <thead>
              <tr>
                <th>From</th>
                <th>To</th>
                <th>Vehicle</th>
                <th>Price</th>
              </tr>
            </thead>
            <tbody>
              {list(d.items).map((it, i) => (
                <tr key={i}>
                  <td>{s(it.from)}</td>
                  <td>{s(it.to)}</td>
                  <td>{s(it.vehicle)}</td>
                  <td className="pr">£{s(it.price)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {s(d.note) && <p className="muted" style={{ fontSize: 13, marginTop: 10 }}>{s(d.note)}</p>}
        </>
      )
    case 'stats':
      return (
        <div className="stats">
          {list(d.items).map((it, i) => (
            <div key={i} className="stat">
              <b>{s(it.value)}</b>
              <span className="muted">{s(it.label)}</span>
            </div>
          ))}
        </div>
      )
    case 'testimonials':
      return (
        <>
          {s(d.heading) && <h2>{s(d.heading)}</h2>}
          <div className="grid g2" style={{ marginTop: 24 }}>
            {list(d.items).map((it, i) => (
              <figure key={i} className="card" style={{ margin: 0 }}>
                <div className="stars">{'★'.repeat(Number(it.stars) || 5)}</div>
                <blockquote className="quote" style={{ margin: '0 0 12px' }}>“{s(it.quote)}”</blockquote>
                <figcaption>
                  <b>{s(it.name)}</b> <span className="muted">{s(it.detail)}</span>
                </figcaption>
              </figure>
            ))}
          </div>
        </>
      )
    case 'logos':
      return (
        <>
          {s(d.heading) && <p className="muted center" style={{ fontWeight: 600, marginBottom: 18 }}>{s(d.heading)}</p>}
          <div className="logos">{list(d.items).map((it, i) => (s(it.image) ? <img key={i} src={s(it.image)} alt={s(it.name)} /> : <div key={i} className="lg">{s(it.name) || 'Logo'}</div>))}</div>
        </>
      )
    case 'faq':
      return (
        <>
          {s(d.heading) && <h2>{s(d.heading)}</h2>}
          <div style={{ marginTop: 20 }}>
            {list(d.items).map((it, i) => (
              <details key={i} open={i === 0}>
                <summary>{s(it.q)}</summary>
                <p>{s(it.a)}</p>
              </details>
            ))}
          </div>
        </>
      )
    case 'cta':
      return (
        <>
          <h2>{s(d.heading)}</h2>
          {s(d.text) && <p className="muted">{s(d.text)}</p>}
          <Buttons items={list(d.buttons)} />
        </>
      )
    case 'image':
      return (
        <figure style={{ margin: 0 }}>
          <Img src={d.image} alt={d.alt} className="" />
          {s(d.caption) && <figcaption className="cap">{s(d.caption)}</figcaption>}
        </figure>
      )
    case 'gallery':
      return (
        <>
          {s(d.heading) && <h2>{s(d.heading)}</h2>}
          <div className={`grid g${s(d.columns) || '3'} gal`}>{list(d.items).map((it, i) => <Img key={i} src={it.image} alt={it.alt} />)}</div>
        </>
      )
    case 'video': {
      const src = videoEmbed(s(d.url))
      return (
        <>
          {s(d.title) && <h2>{s(d.title)}</h2>}
          <div className="video">{src ? <iframe src={src} title={s(d.title) || 'Video'} allowFullScreen /> : <div className="ph">Paste a YouTube or Vimeo link</div>}</div>
        </>
      )
    }
    case 'map':
      return (
        <>
          {s(d.heading) && <h2>{s(d.heading)}</h2>}
          <iframe title={s(d.place) || 'Map'} style={{ width: '100%', height: Number(d.height) || 360, border: 0, borderRadius: 'var(--r)' }} loading="lazy" src={`https://maps.google.com/maps?q=${encodeURIComponent(s(d.place))}&output=embed`} />
        </>
      )
    case 'contact':
      return (
        <>
          {s(d.heading) && <h2>{s(d.heading)}</h2>}
          {s(d.text) && <p className="muted">{s(d.text)}</p>}
          <div className="form" style={{ marginTop: 18 }}>
            <div className="fld">Name</div>
            <div className="fld">Email</div>
            <div className="fld">Phone</div>
            {d.showJourney ? (
              <>
                <div className="fld">Date & time</div>
                <div className="fld">Pickup</div>
                <div className="fld">Drop-off</div>
              </>
            ) : null}
            <div className="fld full" style={{ minHeight: 90 }}>Message</div>
            {d.consent ? <label className="chk full">☐ Send me offers by email</label> : null}
            <div className="full">
              <span className="btn btn-primary">{s(d.buttonLabel) || 'Send'}</span>
            </div>
          </div>
        </>
      )
    case 'columns':
      return (
        <div className={`grid g${Math.min(4, Math.max(2, list(d.items).length))}`}>
          {list(d.items).map((it, i) => (
            <div key={i}>
              {s(it.heading) && <h3>{s(it.heading)}</h3>}
              <div dangerouslySetInnerHTML={{ __html: safe(s(it.body)) }} />
            </div>
          ))}
        </div>
      )
    case 'divider':
      return <div style={{ height: s(d.size) === 'Small' ? 24 : s(d.size) === 'Large' ? 96 : 56, display: 'flex', alignItems: 'center' }}>{d.line ? <hr className="line" style={{ width: '100%' }} /> : null}</div>
    case 'html':
      return <div dangerouslySetInnerHTML={{ __html: safe(s(d.code)) }} />
    case 'pageHeader':
      return (
        <>
          {d.showBreadcrumb !== false && <p className="muted">Home › {s(d.title).replace(/\*\*/g, '') || 'This page'}</p>}
          {s(d.eyebrow) && <span className="eyebrow">{s(d.eyebrow)}</span>}
          <h1>{s(d.title).replace(/\*\*/g, '') || 'Page title'}</h1>
          {s(d.subtitle) && <p className="lead">{s(d.subtitle)}</p>}
        </>
      )
    case 'form': {
      const form = frame.forms?.find((f) => f.id === s(d.formId))
      return (
        <>
          {s(d.heading) && <h2>{s(d.heading)}</h2>}
          {s(d.text) && <p className="muted">{s(d.text)}</p>}
          {!form ? (
            <div className="ph" style={{ marginTop: 18, minHeight: 120 }}>{s(d.formId) ? 'This form was deleted' : 'Choose a form in the section settings'}</div>
          ) : (
            <div className="form" style={{ marginTop: 18 }}>
              {form.status !== 'Published' && <p className="muted full" style={{ fontSize: 13 }}>Draft form: publish it in WebCMS → Forms to show it on the website.</p>}
              {form.fields.filter((f) => f.type !== 'hidden').map((f) => {
                const req = f.required ? ' *' : ''
                const full = f.width === 'half' ? '' : ' full'
                if (f.type === 'heading') return <h3 key={f.name} className="full">{f.label}</h3>
                if (f.type === 'consent') return <label key={f.name} className="chk full">☐ {f.label}{req}</label>
                if (f.type === 'radio' || f.type === 'checkboxes')
                  return (
                    <div key={f.name} className={full.trim()}>
                      <b style={{ fontSize: 13 }}>{f.label}{req}</b>
                      <div className="chk" style={{ flexWrap: 'wrap', marginTop: 6 }}>{f.options.map((o) => <span key={o}>{f.type === 'radio' ? '○' : '☐'} {o}</span>)}</div>
                    </div>
                  )
                return (
                  <div key={f.name} className={'fld' + full} style={f.type === 'textarea' ? { minHeight: 90 } : undefined}>
                    <b>{f.label}{req}</b>
                    {f.placeholder || (f.type === 'select' ? 'Choose…' : '')}
                  </div>
                )
              })}
              <div className="full">
                <span className="btn btn-primary">{form.settings.submitLabel || 'Send'}</span>
              </div>
            </div>
          )}
        </>
      )
    }
    case 'searchHero':
      return (
        <div className="hero-split">
          <div>
            {s(d.eyebrow) && <span className="eyebrow">{s(d.eyebrow)}</span>}
            <h1>{s(d.heading).replace(/\*\*/g, '')}</h1>
            {s(d.text) && <p className="lead">{s(d.text)}</p>}
          </div>
          <div className="ph">Booking search (shown on the website)</div>
        </div>
      )
    default:
      // Home page sections are drawn by the website itself (live preview); here, a simple outline of them
      return b.type.startsWith('home') || b.type.startsWith('service') || b.type.startsWith('blog') || b.type === 'quoteRequest' ? <HomeOutline b={b} /> : null
  }
}

/** One block with its section styling. In edit mode it can be selected. */
function Section({ b, frame, edit, selected, onSelect }: { b: Block; frame: SiteFrame; edit?: boolean; selected?: boolean; onSelect?: (id: string) => void }) {
  if (b.hidden && !edit) return null
  const st = b.style
  const style: CSSProperties = st.background === 'image' && st.backgroundImage ? { backgroundImage: `url("${st.backgroundImage}")` } : {}
  const isHero = b.type === 'hero'
  const heroImage = isHero && s(b.data.layout) === 'Photo behind' && s(b.data.image) ? s(b.data.image) : ''
  const cls = [
    'sec',
    `bg-${heroImage ? 'image' : st.background}`,
    `pad-${st.padding}`,
    st.align === 'center' ? 'center' : '',
    st.hideOnMobile ? 'hide-m' : '',
    st.hideOnDesktop ? 'hide-d' : '',
    isHero ? 'hero' : '',
    edit ? 'blk' : '',
    edit && selected ? 'sel' : '',
    edit && b.hidden ? 'hid' : '',
  ]
    .filter(Boolean)
    .join(' ')
  return (
    <section id={st.anchor || undefined} className={cls} style={heroImage ? { backgroundImage: `url("${heroImage}")` } : style} onClick={edit && onSelect ? (e) => { e.preventDefault(); onSelect(b.id) } : undefined}>
      {edit && <span className="tag">{b.type}{b.hidden ? ' · hidden' : ''}</span>}
      {heroImage ? <div className="ov" style={{ opacity: (Number(b.data.overlay) || 0) / 100 }} /> : null}
      <div className={`wrap w-${st.width} ${isHero ? 'in' : ''}`}>
        <Content b={b} frame={frame} />
      </div>
    </section>
  )
}

/** The page as the website shows it: header, sections, footer. */
export function SitePage({ blocks, frame, edit, selected, onSelect, chrome = true }: { blocks: Block[]; frame: SiteFrame; edit?: boolean; selected?: string | null; onSelect?: (id: string) => void; chrome?: boolean }) {
  const f = frame.footer
  const body: ReactNode = blocks.length ? (
    blocks.map((b) => <Section key={b.id} b={b} frame={frame} edit={edit} selected={selected === b.id} onSelect={onSelect} />)
  ) : (
    <div className="wrap w-normal pad-large center muted">Add a section from the left to start building the page.</div>
  )
  if (!chrome) return <main>{body}</main>
  return (
    <div className={edit ? 'edit' : ''}>
      {s(f.topBar) && <div className="topbar">{s(f.topBar)}</div>}
      <header className="site">
        <div className="wrap w-wide">
          <a className="logo" href="/">
            {frame.theme.logo ? <img src={frame.theme.logo} alt={frame.theme.siteName} /> : frame.theme.siteName}
          </a>
          <nav className="menu">
            {frame.menu.map((m, i) => (
              <a key={i} href={m.url}>
                {m.label}
              </a>
            ))}
          </nav>
          <a className="btn btn-primary" style={{ padding: '9px 16px', fontSize: 14 }} href="/book">
            {s(f.headerCta) || 'Book now'}
          </a>
        </div>
      </header>
      <main>{body}</main>
      <footer className="site">
        <div className="wrap w-wide">
          <div className="cols">
            <div>
              <b>{frame.theme.siteName}</b>
              <p>{s(f.footerAbout)}</p>
            </div>
            <div>
              <b>Contact</b>
              <p>
                {s(f.phone)}
                <br />
                {s(f.email)}
              </p>
            </div>
            <div>
              <b>Visit</b>
              <p>{s(f.address)}</p>
            </div>
          </div>
          <div className="copy">{s(f.copyright) || `© ${YEAR} ${frame.theme.siteName}`}</div>
        </div>
      </footer>
    </div>
  )
}

/** The page's sections as HTML, kept in `content` for search engines, the SEO check and simple websites. */
export function blocksToHtml(blocks: Block[], frame: SiteFrame) {
  return renderToStaticMarkup(<SitePage blocks={blocks.filter((b) => !b.hidden)} frame={frame} chrome={false} />)
}

/** A complete page for "Open preview": the site look, header, sections and footer. */
export function fullPreviewHtml(title: string, description: string, blocks: Block[], frame: SiteFrame) {
  const esc = (v: string) => v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;')
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title><meta name="description" content="${esc(description)}"><link rel="stylesheet" href="${fontsHref(frame.theme)}"><style>${siteCss(frame.theme)}</style></head><body>${renderToStaticMarkup(<SitePage blocks={blocks.filter((b) => !b.hidden)} frame={frame} />)}</body></html>`
}

/** FAQ rich results (schema.org) from the FAQ sections. */
export function faqSchema(blocks: Block[]) {
  const qs = blocks.filter((b) => (b.type === 'faq' || b.type === 'homeFaq') && !b.hidden).flatMap((b) => list(b.data.items))
  if (!qs.length) return null
  return { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: qs.map((q) => ({ '@type': 'Question', name: s(q.q), acceptedAnswer: { '@type': 'Answer', text: s(q.a) } })) }
}
