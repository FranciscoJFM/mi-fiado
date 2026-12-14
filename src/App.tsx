import { ChangeEvent, FormEvent, useEffect, useMemo, useRef, useState } from 'react'
import { ArrowDownLeft, ArrowLeft, ArrowUpRight, BellRing, CalendarDays, Check, ChevronRight, CircleDollarSign, Download, FileJson, FileText, History, MessageCircle, Plus, Search, Settings, Share2, ShieldCheck, Trash2, UserRound, Users, WalletCards, X } from 'lucide-react'

type Movement = { id: string; kind: 'deuda' | 'abono'; amount: number; note: string; date: string; dueDate?: string }
type Customer = { id: string; name: string; phone: string; createdAt: string; movements: Movement[] }
type Profile = { businessName: string; ownerName: string; phone: string; address: string }
type Page = 'inicio' | 'historial' | 'perfil'
type Dialog = 'cliente' | 'deuda' | 'abono' | null
type Notice = { kind: 'ok' | 'error'; text: string } | null
const DATA_KEY = 'mi-fiado-clientes-v1'
const PROFILE_KEY = 'mi-fiado-profile-v1'
const money = (n: number) => new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' }).format(n / 100)
const today = () => { const d = new Date(); return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-') }
const formatDate = (value: string) => { if (!value) return '—'; const d = new Date(`${value}T12:00:00`); return Number.isNaN(d.getTime()) ? value : new Intl.DateTimeFormat('es-MX', { day: 'numeric', month: 'short', year: 'numeric' }).format(d) }
const makeId = () => globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`
const balance = (c: Customer) => c.movements.reduce((n, m) => n + (m.kind === 'deuda' ? m.amount : -m.amount), 0)
const readProfile = (): Profile | null => { try { const value = JSON.parse(localStorage.getItem(PROFILE_KEY) || 'null'); return value?.businessName && value?.ownerName ? value as Profile : null } catch { return null } }
const readCustomers = (): Customer[] => {
  try {
    const value = JSON.parse(localStorage.getItem(DATA_KEY) || '[]')
    if (!Array.isArray(value)) return []
    return value.filter(c => c && typeof c.name === 'string' && Array.isArray(c.movements)).map(c => ({
      id: String(c.id || makeId()), name: c.name, phone: String(c.phone || ''), createdAt: String(c.createdAt || c.movements[0]?.date || today()),
      movements: c.movements.filter((m: Movement) => m && (m.kind === 'deuda' || m.kind === 'abono') && Number(m.amount) > 0).map((m: Movement) => ({ ...m, id: String(m.id || makeId()), date: String(m.date || c.createdAt || today()), note: String(m.note || '') })),
    }))
  } catch { return [] }
}
const openWhatsApp = (phone: string, text: string) => {
  const digits = phone.replace(/\D/g, '')
  const normalized = digits.length === 10 ? `52${digits}` : digits
  window.open(`https://wa.me/${normalized}?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer')
}
const escapePdf = (line: string) => line.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\x20-\x7E]/g, '?').replace(/[\\()]/g, '\\$&')
const createPdf = (lines: string[]) => {
  const wrapped = lines.flatMap(line => { const chunks: string[] = []; for (let i = 0; i < line.length; i += 82) chunks.push(line.slice(i, i + 82)); return chunks.length ? chunks : [''] })
  const pages: string[][] = []; for (let i = 0; i < wrapped.length; i += 38) pages.push(wrapped.slice(i, i + 38)); if (!pages.length) pages.push([])
  const objects: string[] = ['<< /Type /Catalog /Pages 2 0 R >>', '', '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>']
  const pageRefs: string[] = []
  pages.forEach((page, index) => {
    const pageObject = 4 + index * 2; const contentObject = pageObject + 1; pageRefs.push(`${pageObject} 0 R`)
    const text = page.map((line, row) => `${row === 0 ? '50 790 Td' : '0 -18 Td'} (${escapePdf(line)}) Tj`).join('\n')
    const stream = `BT\n/F1 11 Tf\n${text}\nET`
    objects[pageObject - 1] = `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 842] /Resources << /Font << /F1 3 0 R >> >> /Contents ${contentObject} 0 R >>`
    objects[contentObject - 1] = `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`
  })
  objects[1] = `<< /Type /Pages /Kids [${pageRefs.join(' ')}] /Count ${pages.length} >>`
  let pdf = '%PDF-1.4\n%MiFiado\n'; const offsets = [0]
  objects.forEach((object, index) => { offsets.push(pdf.length); pdf += `${index + 1} 0 obj\n${object}\nendobj\n` })
  const xref = pdf.length; pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`; offsets.slice(1).forEach(offset => { pdf += `${String(offset).padStart(10, '0')} 00000 n \n` })
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`
  return new Blob([pdf], { type: 'application/pdf' })
}
const downloadBlob = (blob: Blob, name: string) => { const url = URL.createObjectURL(blob); const link = document.createElement('a'); link.href = url; link.download = name; link.click(); setTimeout(() => URL.revokeObjectURL(url), 1200) }

export default function App() {
  const [customers, setCustomers] = useState<Customer[]>(readCustomers)
  const [profile, setProfile] = useState<Profile | null>(readProfile)
  const [page, setPage] = useState<Page>('inicio')
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState<string | null>(null)
  const [dialog, setDialog] = useState<Dialog>(null)
  const [notice, setNotice] = useState<Notice>(null)
  const [receipt, setReceipt] = useState<{ title: string; text: string; phone: string } | null>(null)
  const [backupBusy, setBackupBusy] = useState(false)
  const backupInput = useRef<HTMLInputElement>(null)
  const customer = customers.find(c => c.id === selected)
  const total = customers.reduce((n, c) => n + Math.max(0, balance(c)), 0)
  const filtered = useMemo(() => customers.filter(c => `${c.name} ${c.phone}`.toLocaleLowerCase('es').includes(query.toLocaleLowerCase('es'))), [customers, query])
  useEffect(() => { if (!notice) return; const timer = setTimeout(() => setNotice(null), 5000); return () => clearTimeout(timer) }, [notice])
  const inform = (text: string, kind: 'ok' | 'error' = 'ok') => setNotice({ text, kind })
  const saveCustomers = (next: Customer[]) => { try { localStorage.setItem(DATA_KEY, JSON.stringify(next)); setCustomers(next); return true } catch { inform('No se pudo guardar. Exporta un respaldo y libera espacio.', 'error'); return false } }
  const saveProfile = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); const form = new FormData(event.currentTarget)
    const next: Profile = { businessName: String(form.get('businessName') || '').trim(), ownerName: String(form.get('ownerName') || '').trim(), phone: String(form.get('phone') || '').trim(), address: String(form.get('address') || '').trim() }
    if (!next.businessName || !next.ownerName) return
    try { localStorage.setItem(PROFILE_KEY, JSON.stringify(next)); setProfile(next); setPage('inicio'); inform('Perfil guardado') } catch { inform('No se pudo guardar el perfil en este dispositivo.', 'error') }
  }
  const addCustomer = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); const form = new FormData(event.currentTarget); const name = String(form.get('name') || '').trim(); if (!name) return
    const createdAt = String(form.get('createdAt') || today())
    const next = [{ id: makeId(), name, phone: String(form.get('phone') || '').trim(), createdAt, movements: [] }, ...customers]
    if (saveCustomers(next)) { setDialog(null); inform('Cliente agregado') }
  }
  const buildReceipt = (c: Customer, movement: Movement, currentBalance: number) => {
    const isPaid = movement.kind === 'abono' && currentBalance === 0
    const title = isPaid ? 'Comprobante de liquidación' : movement.kind === 'abono' ? 'Comprobante de abono' : 'Aviso de deuda registrada'
    const intro = movement.kind === 'deuda' ? `Se anotó una compra fiada por ${money(movement.amount)}.` : isPaid ? `Recibimos el pago final de ${money(movement.amount)}. La cuenta quedó liquidada.` : `Recibimos un abono de ${money(movement.amount)}.`
    const text = `${profile?.businessName || 'Mi Fiado'}${profile?.ownerName ? ` · ${profile.ownerName}` : ''}${profile?.phone ? `\nTel. ${profile.phone}` : ''}\n${title}\nCliente: ${c.name}\nFecha: ${formatDate(movement.date)}${movement.dueDate ? `\nFecha acordada de pago: ${formatDate(movement.dueDate)}` : ''}\n${intro}${movement.note ? `\nConcepto: ${movement.note}` : ''}\nSaldo pendiente: ${money(Math.max(0, currentBalance))}\n\nGracias.`
    return { title, text, phone: c.phone }
  }
  const addMovement = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); if (!customer || !dialog || dialog === 'cliente') return
    const form = new FormData(event.currentTarget); const amount = Math.round(Number(form.get('amount')) * 100)
    const kind = dialog; const date = String(form.get('date') || '')
    if (!(amount > 0) || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return
    const current = Math.max(0, balance(customer))
    if (kind === 'abono' && amount > current) { inform(`El abono supera el saldo de ${money(current)}.`, 'error'); return }
    const dueDate = kind === 'deuda' ? String(form.get('dueDate') || '') : ''
    const movement: Movement = { id: makeId(), kind, amount, date, note: String(form.get('note') || '').trim(), ...(dueDate ? { dueDate } : {}) }
    const updated: Customer = { ...customer, movements: [movement, ...customer.movements] }
    const next = customers.map(c => c.id === customer.id ? updated : c)
    if (saveCustomers(next)) { setDialog(null); setReceipt(buildReceipt(updated, movement, balance(updated))) }
  }
  const removeCustomer = () => { if (!customer || !confirm(`¿Eliminar a ${customer.name} y todo su historial?`)) return; if (saveCustomers(customers.filter(c => c.id !== customer.id))) setSelected(null) }
  const statementLines = (c: Customer, title = 'Estado de cuenta') => [profile?.businessName || 'Mi Fiado', profile?.ownerName ? `Atendio: ${profile.ownerName}` : '', profile?.phone ? `Telefono: ${profile.phone}` : '', profile?.address || '', '', title, `Cliente: ${c.name}`, `Telefono: ${c.phone || 'No registrado'}`, `Cliente desde: ${formatDate(c.createdAt)}`, `Fecha de emision: ${formatDate(today())}`, `Saldo pendiente: ${money(Math.max(0, balance(c)))}`, '', 'HISTORIAL DE MOVIMIENTOS', ...[...c.movements].sort((a, b) => a.date.localeCompare(b.date)).map(m => `${formatDate(m.date)} | ${m.kind === 'deuda' ? 'Deuda' : 'Abono'} | ${money(m.amount)}${m.note ? ` | ${m.note}` : ''}${m.dueDate ? ` | Vence ${formatDate(m.dueDate)}` : ''}`)]
  const downloadStatement = (c: Customer) => { downloadBlob(createPdf(statementLines(c)), `estado-${c.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${today()}.pdf`); inform('Estado de cuenta PDF descargado') }
  const downloadBackup = async () => {
    const backup = { app: 'Mi Fiado', version: 1, createdAt: new Date().toISOString(), profile, customers }
    const file = new File([JSON.stringify(backup, null, 2)], `mi-fiado-respaldo-${today()}.json`, { type: 'application/json' })
    const shareApi = navigator as Navigator & { canShare?: (data: { files: File[] }) => boolean; share?: (data: ShareData) => Promise<void> }
    try { if (shareApi.share && shareApi.canShare?.({ files: [file] })) await shareApi.share({ files: [file], title: 'Respaldo de Mi Fiado' }); else downloadBlob(file, file.name); inform('Respaldo JSON listo') } catch { inform('No se pudo compartir el respaldo.', 'error') }
  }
  const restoreBackup = async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget; const file = input.files?.[0]; if (!file) return; setBackupBusy(true)
    try {
      const data = JSON.parse(await file.text())
      if (data?.app !== 'Mi Fiado' || !Array.isArray(data.customers) || data.version !== 1) throw new Error('El archivo no es un respaldo compatible de Mi Fiado.')
      if (!confirm(`Se restaurarán ${data.customers.length} clientes y se reemplazarán los datos actuales de este teléfono. ¿Continuar?`)) return
      const restored = data.customers.map((c: Customer) => ({ ...c, id: String(c.id || makeId()), createdAt: String(c.createdAt || today()), phone: String(c.phone || ''), movements: Array.isArray(c.movements) ? c.movements.filter(m => (m.kind === 'deuda' || m.kind === 'abono') && Number(m.amount) > 0).map(m => ({ ...m, id: String(m.id || makeId()), date: String(m.date || c.createdAt || today()), note: String(m.note || '') })) : [] }))
      localStorage.setItem(DATA_KEY, JSON.stringify(restored)); setCustomers(restored)
      if (data.profile?.businessName && data.profile?.ownerName) { localStorage.setItem(PROFILE_KEY, JSON.stringify(data.profile)); setProfile(data.profile) }
      inform('Respaldo restaurado')
    } catch (error) { inform(error instanceof Error ? error.message : 'No se pudo leer el respaldo.', 'error') } finally { input.value = ''; setBackupBusy(false) }
  }
  const reminderText = (c: Customer) => {
    const outstandingDue = c.movements.filter(m => m.kind === 'deuda' && m.dueDate).sort((a, b) => (a.dueDate || '').localeCompare(b.dueDate || ''))[0]?.dueDate
    return `${profile?.businessName || 'Mi Fiado'}${profile?.ownerName ? ` · ${profile.ownerName}` : ''}\nHola, ${c.name}. Te comparto un recordatorio amable de tu saldo pendiente de ${money(Math.max(0, balance(c)))}.${outstandingDue ? ` La fecha acordada fue ${formatDate(outstandingDue)}.` : ''}\nCuando realices un abono, con gusto te comparto tu comprobante. Gracias.`
  }
  const shareStatement = (c: Customer) => openWhatsApp(c.phone, `${statementLines(c).join('\n')}`)
  const shareCurrentReceipt = () => { if (receipt) openWhatsApp(receipt.phone, receipt.text) }
  const dueSoon = customers.flatMap(c => c.movements.filter(m => m.kind === 'deuda' && m.dueDate && balance(c) > 0).map(m => ({ customer: c, movement: m }))).filter(({ movement }) => (movement.dueDate || '') <= today()).sort((a, b) => (a.movement.dueDate || '').localeCompare(b.movement.dueDate || ''))

  if (!profile) return <div className="app-shell setup-shell"><header><div className="brand-mark"><CircleDollarSign /></div><div className="brand"><h1>Mi Fiado</h1><p>Tu libreta digital, siempre a mano</p></div></header><main><section className="welcome"><span>ANTES DE EMPEZAR</span><h2>Primero, cuéntanos<br/>de tu tienda.</h2><p>Estos datos aparecerán en tus estados de cuenta y comprobantes.</p></section><form className="card-form" onSubmit={saveProfile}><label>Nombre de la tienda<input name="businessName" required maxLength={60} placeholder="Ej. Abarrotes Lupita" autoFocus/></label><label>Tu nombre<input name="ownerName" required maxLength={60} placeholder="Ej. Guadalupe Pérez"/></label><label>Teléfono de la tienda <small>opcional</small><input name="phone" type="tel" inputMode="tel" maxLength={20} placeholder="10 dígitos"/></label><label>Dirección <small>opcional</small><input name="address" maxLength={100} placeholder="Colonia o dirección breve"/></label><p className="form-hint">El perfil se guarda solo en este teléfono. No necesitas crear cuenta.</p><button className="button primary full" type="submit"><Check/> Guardar perfil y comenzar</button></form></main></div>

  return <div className="app-shell">
    <header><div className="brand-mark"><CircleDollarSign /></div><div className="brand"><h1>{profile.businessName}</h1><p>Mi Fiado · {profile.ownerName}</p></div><button className="header-icon" aria-label="Editar perfil" onClick={() => setPage('perfil')}><Settings/></button></header>
    {notice && <button className={`toast toast-${notice.kind}`} onClick={() => setNotice(null)} role={notice.kind === 'error' ? 'alert' : 'status'}><Check size={18}/>{notice.text}<X size={16}/></button>}
    <main>{customer ? <>
      <button className="back" onClick={() => setSelected(null)}><ArrowLeft size={18}/> Todos los clientes</button>
      <section className="customer-head"><div className="person-icon"><UserRound/></div><div className="person-title"><h2>{customer.name}</h2><p>{customer.phone || 'Sin teléfono'} · Cliente desde {formatDate(customer.createdAt)}</p></div><button className="share" onClick={() => shareStatement(customer)} aria-label="Compartir estado por WhatsApp"><MessageCircle/></button></section>
      <section className="balance-card"><span>SALDO PENDIENTE</span><strong>{money(Math.max(0, balance(customer)))}</strong><small>{balance(customer) > 0 ? 'Saldo por cobrar' : 'Cuenta liquidada'}</small></section>
      <div className="quick-actions"><button className="button primary" onClick={() => setDialog('deuda')}><Plus/> Anotar deuda</button><button className="button pale" onClick={() => setDialog('abono')}><ArrowDownLeft/> Registrar abono</button></div>
      {balance(customer) > 0 && <div className="reminder-box"><BellRing/><div><strong>¿Enviar recordatorio?</strong><p>Prepara un mensaje con el saldo actual para WhatsApp.</p></div><button onClick={() => openWhatsApp(customer.phone, reminderText(customer))}><MessageCircle size={17}/> WhatsApp</button></div>}
      <div className="section-heading"><div><h3>Movimientos</h3><p>{customer.movements.length} registros · fechas incluidas</p></div><div className="inline-actions"><button className="icon-action" aria-label="Descargar estado PDF" onClick={() => downloadStatement(customer)}><FileText/></button><button className="delete" onClick={removeCustomer} aria-label="Eliminar cliente"><Trash2/></button></div></div>
      {customer.movements.length ? <div className="movement-list">{[...customer.movements].sort((a, b) => b.date.localeCompare(a.date)).map(m => <article className="movement" key={m.id}><div className={`movement-icon ${m.kind}`}>{m.kind === 'deuda' ? <ArrowUpRight/> : <ArrowDownLeft/>}</div><div className="movement-copy"><strong>{m.kind === 'deuda' ? 'Deuda' : 'Abono'} · {money(m.amount)}</strong><span>{formatDate(m.date)}{m.note ? ` · ${m.note}` : ''}{m.dueDate ? ` · Vence ${formatDate(m.dueDate)}` : ''}</span></div><button className="movement-share" aria-label="Compartir comprobante por WhatsApp" onClick={() => setReceipt(buildReceipt(customer, m, balance(customer)))}><MessageCircle/></button></article>)}</div> : <div className="empty"><div className="empty-icon"><CircleDollarSign/></div><h3>Cuenta en ceros</h3><p>Cuando {customer.name} lleve algo fiado, anótalo aquí.</p><button className="text-action" onClick={() => setDialog('deuda')}>Anotar primera deuda <ChevronRight size={16}/></button></div>}
    </> : page === 'inicio' ? <>
      <section className="welcome"><span>CONTROL DE FIADOS</span><h2>Que no se te escape<br/>ni una cuenta.</h2><p>Registra deudas y abonos. El saldo se actualiza solo.</p><div className="welcome-badge"><span>Funciona sin internet</span><i/></div></section>
      <section className="summary"><div><span>TE DEBEN</span><strong>{money(total)}</strong></div><div className="summary-rule"/><div><span>CLIENTES</span><strong>{customers.length}</strong></div></section>
      {dueSoon.length > 0 && <section className="due-alert"><BellRing/><div><strong>{dueSoon.length} recordatorio{dueSoon.length === 1 ? '' : 's'} pendiente{dueSoon.length === 1 ? '' : 's'}</strong><p>Hay saldos con fecha acordada vencida o para hoy.</p></div><button onClick={() => setSelected(dueSoon[0].customer.id)}>Revisar</button></section>}
      <div className="section-heading client-heading"><div><h3>Mis clientes</h3><p>{customers.length ? `${customers.length} ${customers.length === 1 ? 'cliente' : 'clientes'} en tu libreta` : 'Tu libreta empieza aquí'}</p></div><button className="add-button" onClick={() => setDialog('cliente')}><Plus/> Agregar</button></div>
      {customers.length > 0 && <label className="search"><Search/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Buscar cliente por nombre o teléfono" /></label>}
      {filtered.length ? <div className="client-list">{filtered.map(c => <button className="client-row" key={c.id} onClick={() => setSelected(c.id)}><div className="avatar">{c.name.split(/\s+/).slice(0,2).map(x=>x[0]).join('').toUpperCase()}</div><div className="client-copy"><strong>{c.name}</strong><span>{c.movements.length ? `${c.movements.length} movimientos · desde ${formatDate(c.createdAt)}` : `Sin movimientos · desde ${formatDate(c.createdAt)}`}</span></div><div className="client-balance"><strong className={balance(c) ? 'debt' : 'zero'}>{money(Math.max(0, balance(c)))}</strong><span>{balance(c) ? 'pendiente' : 'al corriente'}</span></div><ChevronRight className="chevron"/></button>)}</div> : <div className="empty"><div className="empty-icon"><Users/></div><h3>{customers.length ? 'No encontramos clientes' : 'Tu libreta está lista'}</h3><p>{customers.length ? 'Prueba con otro nombre o teléfono.' : 'Agrega a tu primer cliente para comenzar a llevar sus cuentas.'}</p>{!customers.length && <button className="text-action" onClick={() => setDialog('cliente')}>Agregar primer cliente <ChevronRight size={16}/></button>}</div>}
      <p className="privacy"><ShieldCheck size={13}/> Tus datos se guardan en este teléfono. Sin cuenta y sin internet.</p>
    </> : page === 'historial' ? <>
      <div className="section-heading"><div><h3>Historial de movimientos</h3><p>Registro de todas las cuentas</p></div></div>
      {customers.flatMap(c=>c.movements.map(m=>({c,m}))).sort((a,b)=>b.m.date.localeCompare(a.m.date)).map(({c,m})=><article className="history-row" key={m.id}><div className={`movement-icon ${m.kind}`}>{m.kind==='deuda'?<ArrowUpRight/>:<ArrowDownLeft/>}</div><button className="history-copy" onClick={()=>setSelected(c.id)}><strong>{c.name}</strong><small>{m.kind==='deuda'?'Deuda':'Abono'} · {formatDate(m.date)}{m.note ? ` · ${m.note}` : ''}</small></button><b>{money(m.amount)}</b><button className="movement-share" aria-label="Compartir por WhatsApp" onClick={()=>setReceipt(buildReceipt(c,m,balance(c)))}><MessageCircle/></button></article>)}
      {customers.every(c=>!c.movements.length) && <div className="empty"><div className="empty-icon"><History/></div><h3>Aún no hay movimientos</h3><p>Las deudas y los abonos aparecerán aquí con su fecha.</p></div>}
    </> : <>
      <div className="section-heading"><div><h3>Perfil y respaldos</h3><p>Datos de la tienda y cuidado de tu información</p></div></div>
      <form className="card-form profile-form" onSubmit={saveProfile}><label>Nombre de la tienda<input name="businessName" key={`store-${profile.businessName}`} defaultValue={profile.businessName} required maxLength={60}/></label><label>Tu nombre<input name="ownerName" key={`owner-${profile.ownerName}`} defaultValue={profile.ownerName} required maxLength={60}/></label><label>Teléfono<input name="phone" key={`phone-${profile.phone}`} defaultValue={profile.phone} type="tel" maxLength={20}/></label><label>Dirección<input name="address" key={`address-${profile.address}`} defaultValue={profile.address} maxLength={100}/></label><button className="button primary full" type="submit"><Check/> Guardar perfil</button></form>
      <section className="backup-card"><div className="backup-icon"><ShieldCheck/></div><div className="backup-copy"><h3>Respaldo y restauración</h3><p>El JSON guarda clientes, movimientos con fechas y perfil. Guárdalo fuera del teléfono para poder restaurarlo.</p></div><div className="backup-actions"><button className="button pale" onClick={downloadBackup}><Download/> Descargar respaldo JSON</button><button className="button pale" onClick={() => backupInput.current?.click()} disabled={backupBusy}><FileJson/> Restaurar respaldo JSON</button><input ref={backupInput} className="visually-hidden" type="file" accept=".json,application/json" onChange={restoreBackup} aria-label="Seleccionar respaldo JSON"/></div></section>
      <button className="button outline full pdf-all" onClick={() => { const all = customers.map(c => statementLines(c, 'Estado de cuenta')).flatMap(lines => [...lines, '', '----------------------------------------', '']); downloadBlob(createPdf([profile.businessName, `Reporte general · ${formatDate(today())}`, `Clientes: ${customers.length} · Saldo total: ${money(total)}`, '', ...all]), `reporte-mi-fiado-${today()}.pdf`); inform('Reporte PDF descargado') }}><FileText/> Descargar reporte general en PDF</button>
      <p className="form-hint">El PDF sirve para consultar o imprimir. Usa el respaldo JSON para recuperar tus datos en otro teléfono.</p>
    </>}
    </main>
    {!customer && <nav className="bottom-nav"><button className={page==='inicio'?'active':''} onClick={()=>setPage('inicio')}><Users/><span>Clientes</span></button><button className={page==='historial'?'active':''} onClick={()=>setPage('historial')}><History/><span>Movimientos</span></button><button className={page==='perfil'?'active':''} onClick={()=>setPage('perfil')}><Settings/><span>Perfil</span></button></nav>}
    {dialog && <div className="overlay" onClick={()=>setDialog(null)}><form className="dialog" onSubmit={dialog==='cliente'?addCustomer:addMovement} onClick={e=>e.stopPropagation()}><div className="dialog-top"><div><span>{dialog==='cliente'?'NUEVO REGISTRO':dialog==='deuda'?'AGREGAR A LA CUENTA':'PAGO RECIBIDO'}</span><h2>{dialog==='cliente'?'Agregar cliente':dialog==='deuda'?'Anotar deuda':'Registrar abono'}</h2></div><button type="button" className="close" onClick={()=>setDialog(null)} aria-label="Cerrar"><X/></button></div>{dialog==='cliente'?<><label>Nombre del cliente<input autoFocus name="name" required maxLength={60} placeholder="Ej. Doña Lupita"/></label><label>Teléfono de WhatsApp <small>opcional</small><input name="phone" type="tel" inputMode="tel" maxLength={20} placeholder="10 dígitos"/></label><label>Fecha de alta<input name="createdAt" type="date" required defaultValue={today()}/></label></>:<><label>Monto<input autoFocus name="amount" type="number" min="0.01" step="0.01" max={dialog==='abono' && customer ? (Math.max(0,balance(customer))/100).toFixed(2) : undefined} required placeholder="0.00"/></label><label>Fecha del movimiento<input name="date" type="date" required defaultValue={today()}/></label>{dialog==='deuda' && <label>Fecha acordada de pago <small>opcional</small><input name="dueDate" type="date" min={today()}/></label>}<label>Concepto o nota <small>opcional</small><input name="note" maxLength={100} placeholder={dialog==='deuda'?'Ej. Despensa':'Ej. Abono en efectivo'}/></label></>}<div className="dialog-actions"><button type="button" className="button pale" onClick={()=>setDialog(null)}>Cancelar</button><button className="button primary" type="submit"><Check/> Guardar</button></div></form></div>}
    {receipt && <div className="overlay" onClick={() => setReceipt(null)}><section className="dialog receipt-dialog" onClick={e=>e.stopPropagation()}><div className="dialog-top"><div><span>LISTO PARA COMPARTIR</span><h2>{receipt.title}</h2></div><button className="close" onClick={() => setReceipt(null)} aria-label="Cerrar"><X/></button></div><pre className="receipt-text">{receipt.text}</pre><div className="dialog-actions"><button className="button pale" onClick={() => setReceipt(null)}>Cerrar</button><button className="button whatsapp" onClick={shareCurrentReceipt}><MessageCircle/> Enviar por WhatsApp</button></div></section></div>}
  </div>
}
