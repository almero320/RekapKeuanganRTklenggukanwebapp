// @ts-nocheck
import { useState, useEffect, useRef } from 'react'
import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { motion, AnimatePresence } from 'framer-motion'
import { format, parseISO } from 'date-fns'
import { id } from 'date-fns/locale/id'
import { PieChart, Pie, Cell, ResponsiveContainer } from 'recharts'

// ─── CONFIG ───────────────────────────────────────────────────────────────────
// GANTI URL DI BAWAH INI DENGAN URL DEPLOYMENT GOOGLE APPS SCRIPT KAMU
const API_URL = 'https://script.google.com/macros/s/AKfycbzni5E5qvqBUz7-fvmM7c82cA3eylkkWJP4LaVsksEed68pNNRsbwKboUm07FlMZtCf/exec'; 

const USERS = { 
  'admin': '123456', // Format -> 'username': 'password'
};

// ─── STORE (Zustand) ──────────────────────────────────────────────────────────
const useStore = create(
  persist(
    (set) => ({
      transactions: [],
      isLoggedIn: false,
      setTransactions: (tx) => set({ transactions: tx }),
      addTransaction: (tx) => set((s) => ({ transactions: [tx, ...s.transactions] })),
      deleteTransaction: (id) => set((s) => ({ transactions: s.transactions.filter(t => t.id !== id) })),
      login: () => set({ isLoggedIn: true }),
      logout: () => set({ isLoggedIn: false }),
    }),
    { name: 'bukukas-store' }
  )
)

// ─── HELPERS ──────────────────────────────────────────────────────────────────
const rupiah = (n) => `Rp\u00a0${Number(n).toLocaleString('id-ID')}`

function useToast() {
  const [toast, setToast] = useState(null)
  const t = useRef(null)
  const show = (msg, type = 'ok') => {
    clearTimeout(t.current)
    setToast({ msg, type })
    t.current = setTimeout(() => setToast(null), 3000)
  }
  return { toast, show }
}

// Fungsi khusus kirim data ke Google Apps Script (Mengatasi Masalah CORS)
async function syncToSheets(payload) {
  try {
    await fetch(API_URL, {
      method: 'POST',
      mode: 'no-cors', // Menghindari preflight request yang sering ditolak Google
      headers: { 'Content-Type': 'text/plain' }, 
      body: JSON.stringify(payload)
    });
    console.log('[Sync] Data dikirim ke Google Sheets');
  } catch (err) {
    console.error('[Sync] Gagal:', err.message);
  }
}

// ─── INLINE STYLES ────────────────────────────────────────────────────────────
const CSS = `
  @import url('https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,500;0,700;1,400&family=Lora:ital,wght@0,400;0,500;0,600;1,400&display=swap');
  *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
  :root {
    --paper: #f7f0e3;
    --paper2: #ede5d2;
    --paper3: #e2d8c2;
    --ink: #2b2116;
    --ink2: #5c4a30;
    --ink3: #9c8262;
    --rule: rgba(92,74,48,0.16);
    --green: #2d6a45;
    --greenBg: rgba(45,106,69,0.10);
    --red: #7c2424;
    --redBg: rgba(124,36,36,0.09);
    --gold: #a07828;
    --shadow: 0 2px 16px rgba(43,33,22,0.10);
    --shadowLg: 0 6px 40px rgba(43,33,22,0.16);
  }
  body, #root {
    background: var(--paper);
    color: var(--ink);
    font-family: 'Lora', Georgia, serif;
    min-height: 100dvh;
    -webkit-font-smoothing: antialiased;
  }
  body::after {
    content: '';
    position: fixed; inset: 0; pointer-events: none; z-index: 999;
    background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='200' height='200'%3E%3Cfilter id='g'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.75' numOctaves='4' stitchTiles='stitch'/%3E%3CfeColorMatrix type='saturate' values='0'/%3E%3C/filter%3E%3Crect width='200' height='200' filter='url(%23g)' opacity='0.06'/%3E%3C/svg%3E");
  }
  .font-display { font-family: 'Playfair Display', Georgia, serif; }
  .ledger {
    background-image: repeating-linear-gradient(
      transparent, transparent 43px,
      var(--rule) 43px, var(--rule) 44px
    );
  }
  input[type="date"], input[type="month"] { color-scheme: light; }
  @keyframes spin { to { transform: rotate(360deg); } }
  .spin { animation: spin 0.75s linear infinite; }
`

function GlobalStyles() {
  useEffect(() => {
    const el = document.createElement('style')
    el.textContent = CSS
    document.head.prepend(el)
    return () => el.remove()
  }, [])
  return null
}

// ─── SVG ICONS ────────────────────────────────────────────────────────────────
const Ico = {
  book: (s=20) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg>,
  login: (s=15) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"/><polyline points="10 17 15 12 10 7"/><line x1="15" y1="12" x2="3" y2="12"/></svg>,
  logout: (s=15) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>,
  plus: (s=18) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><line x1="12" y1="4" x2="12" y2="20"/><line x1="4" y1="12" x2="20" y2="12"/></svg>,
  trash: (s=14) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4h6v2"/></svg>,
  check: (s=14) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><polyline points="20 6 9 17 4 12"/></svg>,
  close: (s=16) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>,
  eye: (s=15) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>,
  eyeoff: (s=15) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9 9 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19M1 1l22 22"/></svg>,
  cal: (s=14) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>,
  info: (s=14) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>,
}

// ─── COMPONENTS ───────────────────────────────────────────────────────────────
function Field({ label, children }) {
  return (
    <div>
      {label && <label style={{ display:'block', fontSize:11, letterSpacing:'0.08em', color:'var(--ink2)', fontWeight:600, marginBottom:5, textTransform:'uppercase' }}>{label}</label>}
      {children}
    </div>
  )
}

const inputBase = {
  width:'100%', padding:'10px 13px',
  background:'var(--paper)', border:'1px solid var(--rule)',
  borderRadius:7, fontSize:15, color:'var(--ink)',
  fontFamily:"'Lora', serif", outline:'none'
}

// ─── LOGIN MODAL ──────────────────────────────────────────────────────────────
function LoginModal({ onLogin, onClose }) {
  const [user, setUser] = useState('')
  const [pass, setPass] = useState('')
  const [show, setShow] = useState(false)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    await new Promise(r => setTimeout(r, 500))
    if (USERS[user] === pass) {
      onLogin()
    } else {
      setErr('Username atau Password salah.')
      setBusy(false)
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      onClick={onClose}
      style={{ position:'fixed', inset:0, zIndex:200, display:'flex', alignItems:'flex-end', justifyContent:'center', background:'rgba(43,33,22,0.5)', backdropFilter:'blur(5px)' }}
    >
      <motion.div
        initial={{ y: 80, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 80, opacity: 0 }}
        onClick={e => e.stopPropagation()}
        style={{ background:'var(--paper2)', border:'1px solid var(--rule)', borderRadius:'18px 18px 0 0', padding:'24px 22px 40px', width:'100%', maxWidth:420, boxShadow:'var(--shadowLg)' }}
      >
        <div style={{ width:34, height:4, borderRadius:4, background:'var(--ink3)', margin:'0 auto 22px' }} />
        <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start', marginBottom:22 }}>
          <div>
            <h2 className="font-display" style={{ fontSize:24, fontWeight:700 }}>Masuk Admin</h2>
            <p style={{ fontSize:13, color:'var(--ink3)', marginTop:3 }}>Akses pengelolaan buku kas</p>
          </div>
          <button onClick={onClose} style={{ background:'none', border:'none', cursor:'pointer', color:'var(--ink3)', padding:4 }}>{Ico.close()}</button>
        </div>

        <form onSubmit={submit} style={{ display:'flex', flexDirection:'column', gap:13 }}>
          <Field label="Username">
            <input autoFocus style={inputBase} placeholder="admin" value={user} onChange={e => { setUser(e.target.value); setErr('') }} required />
          </Field>
          <Field label="Password">
            <div style={{ position:'relative' }}>
              <input style={{ ...inputBase, paddingRight:42 }} type={show ? 'text' : 'password'} placeholder="••••••••" value={pass} onChange={e => { setPass(e.target.value); setErr('') }} required />
              <button type="button" onClick={() => setShow(!show)} style={{ position:'absolute', right:12, top:'50%', transform:'translateY(-50%)', background:'none', border:'none', cursor:'pointer', color:'var(--ink3)' }}>
                {show ? Ico.eyeoff() : Ico.eye()}
              </button>
            </div>
          </Field>

          <AnimatePresence>
            {err && (
              <motion.div initial={{ opacity:0, height:0 }} animate={{ opacity:1, height:'auto' }} style={{ display:'flex', alignItems:'center', gap:6, fontSize:13, color:'var(--red)', paddingLeft:2 }}>
                {Ico.info()} {err}
              </motion.div>
            )}
          </AnimatePresence>

          <button type="submit" disabled={busy} style={{
            marginTop:4, padding:'11px 0', background:'var(--ink)', color:'var(--paper)',
            border:'none', borderRadius:9, fontSize:15, fontFamily:"'Lora', serif", fontWeight:600,
            cursor: busy ? 'not-allowed' : 'pointer', opacity: busy ? 0.65 : 1,
            display:'flex', alignItems:'center', justifyContent:'center', gap:8
          }}>
            {busy ? <span style={{ width:13, height:13, border:'2px solid rgba(247,240,227,0.3)', borderTopColor:'var(--paper)', borderRadius:'50%' }} className="spin" /> : <>{Ico.login()} Buka Buku Kas</>}
          </button>
        </form>
      </motion.div>
    </motion.div>
  )
}

// ─── ADD DRAWER ───────────────────────────────────────────────────────────────
function AddDrawer({ onAdd, onClose }) {
  const [type, setType] = useState('pengeluaran')
  const [name, setName] = useState('')
  const [amt, setAmt] = useState('')
  const [date, setDate] = useState(format(new Date(), 'yyyy-MM-dd'))
  const [busy, setBusy] = useState(false)

  const submit = async (e) => {
    e.preventDefault()
    if (!name.trim() || !amt) return
    setBusy(true)

    const tx = {
      id: crypto.randomUUID(),
      date: date,
      name: name.trim(),
      type: type,
      amount: Number(amt)
    }

    // Kirim ke Google Sheets (Background sync)
    syncToSheets(tx);

    // Update UI Lokal langsung
    onAdd(tx)
    setBusy(false)
    onClose()
  }

  return (
    <motion.div
      initial={{ opacity:0 }} animate={{ opacity:1 }} exit={{ opacity:0 }}
      onClick={onClose}
      style={{ position:'fixed', inset:0, zIndex:200, display:'flex', alignItems:'flex-end', justifyContent:'center', background:'rgba(43,33,22,0.45)', backdropFilter:'blur(5px)' }}
    >
      <motion.div
        initial={{ y:'100%' }} animate={{ y:0 }} exit={{ y:'100%' }}
        transition={{ type:'spring', stiffness:300, damping:30 }}
        onClick={e => e.stopPropagation()}
        style={{ background:'var(--paper2)', borderTop:'1px solid var(--rule)', borderRadius:'18px 18px 0 0', padding:'20px 20px 40px', width:'100%', maxWidth:480, boxShadow:'var(--shadowLg)' }}
      >
        <div style={{ width:34, height:4, borderRadius:4, background:'var(--ink3)', margin:'0 auto 20px' }} />
        <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:18 }}>
          <h2 className="font-display" style={{ fontSize:22, fontWeight:700 }}>Entri Baru</h2>
          <button onClick={onClose} style={{ background:'none', border:'none', cursor:'pointer', color:'var(--ink3)', padding:4 }}>{Ico.close()}</button>
        </div>

        <div style={{ display:'flex', background:'var(--paper3)', border:'1px solid var(--rule)', borderRadius:10, padding:3, gap:3, marginBottom:18 }}>
          {[['pengeluaran', '↓ Pengeluaran'], ['pemasukan', '↑ Pemasukan']].map(([k, lbl]) => (
            <button key={k} type="button" onClick={() => setType(k)} style={{
              flex:1, padding:'9px 8px', borderRadius:8, border:'none', cursor:'pointer', fontSize:14, fontFamily:"'Lora', serif", fontWeight:600,
              background: type === k ? (k === 'pemasukan' ? 'var(--green)' : 'var(--red)') : 'transparent',
              color: type === k ? 'var(--paper)' : 'var(--ink2)'
            }}>
              {lbl}
            </button>
          ))}
        </div>

        <form onSubmit={submit} style={{ display:'flex', flexDirection:'column', gap:13 }}>
          <Field label="Keterangan">
            <input autoFocus style={inputBase} placeholder="Mis: Beli ATK, Dana Bos..." value={name} onChange={e => setName(e.target.value)} required />
          </Field>
          <Field label="Jumlah">
            <div style={{ position:'relative' }}>
              <span style={{ position:'absolute', left:13, top:'50%', transform:'translateY(-50%)', fontSize:14, color:'var(--ink2)', pointerEvents:'none' }}>Rp</span>
              <input style={{ ...inputBase, paddingLeft:36 }} type="number" min="1" placeholder="0" value={amt} onChange={e => setAmt(e.target.value)} required />
            </div>
          </Field>
          <Field label="Tanggal">
            <input style={{ ...inputBase, color:'var(--ink2)' }} type="date" value={date} onChange={e => setDate(e.target.value)} required />
          </Field>

          <button type="submit" disabled={busy} style={{
            marginTop:6, padding:'12px 0', background: type === 'pemasukan' ? 'var(--green)' : 'var(--red)',
            color:'var(--paper)', border:'none', borderRadius:9, fontSize:15, fontFamily:"'Lora', serif", fontWeight:700,
            cursor: busy ? 'not-allowed' : 'pointer', opacity: busy ? 0.7 : 1,
            display:'flex', alignItems:'center', justifyContent:'center', gap:8
          }}>
            {busy ? <span style={{ width:13, height:13, border:'2px solid rgba(247,240,227,0.3)', borderTopColor:'var(--paper)', borderRadius:'50%' }} className="spin" /> : <>{Ico.check()} Simpan Transaksi</>}
          </button>
        </form>
      </motion.div>
    </motion.div>
  )
}

// ─── TOAST ────────────────────────────────────────────────────────────────────
function Toast({ toast }) {
  return (
    <AnimatePresence>
      {toast && (
        <motion.div initial={{ y:80, opacity:0, x:'-50%' }} animate={{ y:0, opacity:1, x:'-50%' }} exit={{ y:80, opacity:0, x:'-50%' }}
          style={{ position:'fixed', bottom:96, left:'50%', background: toast.type === 'ok' ? 'var(--green)' : 'var(--red)', color:'var(--paper)', padding:'10px 18px', borderRadius:10, fontSize:14, fontWeight:600, boxShadow:'var(--shadowLg)', zIndex:300, whiteSpace:'nowrap' }}>
          {toast.type === 'ok' ? Ico.check() : Ico.close()} {toast.msg}
        </motion.div>
      )}
    </AnimatePresence>
  )
}

// ─── MAIN APP ─────────────────────────────────────────────────────────────────
export default function App() {
  const { transactions, isLoggedIn, setTransactions, addTransaction, deleteTransaction, login, logout } = useStore()

  const [filterMonth, setFilterMonth] = useState(format(new Date(), 'yyyy-MM'))
  const [showLogin, setShowLogin] = useState(false)
  const [showAdd, setShowAdd] = useState(false)
  const [tab, setTab] = useState('semua')
  const { toast, show } = useToast()

  // Fetch data dari Google Sheets saat Load
  useEffect(() => {
    fetch(API_URL)
      .then(r => r.json())
      .then(d => { if (d.success) setTransactions(d.transactions || []) })
      .catch(err => console.error('Gagal Sinkron:', err))
  }, [])

  const byMonth = transactions.filter(t => t.date?.startsWith(filterMonth))
  const shown = tab === 'semua' ? byMonth : byMonth.filter(t => t.type === tab)

  const income = byMonth.filter(t => t.type === 'pemasukan').reduce((s, t) => s + +t.amount, 0)
  const expense = byMonth.filter(t => t.type === 'pengeluaran').reduce((s, t) => s + +t.amount, 0)
  const saldo = income - expense

  const handleDelete = (txId) => {
    if (!confirm('Hapus entri ini?')) return
    syncToSheets({ action: 'delete', id: txId }); // Hapus di Google Sheets
    deleteTransaction(txId) // Hapus lokal
    show('Entri telah dihapus')
  }

  const monthLabel = format(new Date(filterMonth + '-01'), 'MMMM yyyy', { locale: id })

  return (
    <>
      <GlobalStyles />

      {/* HEADER */}
      <header style={{ position:'sticky', top:0, zIndex:100, background:'rgba(247,240,227,0.9)', backdropFilter:'blur(14px)', borderBottom:'1px solid var(--rule)' }}>
        <div style={{ maxWidth:620, margin:'0 auto', padding:'12px 16px', display:'flex', alignItems:'center', justifyContent:'space-between' }}>
          <div style={{ display:'flex', alignItems:'center', gap:10 }}>
            <div style={{ width:38, height:38, background:'var(--ink)', borderRadius:10, display:'flex', alignItems:'center', justifyContent:'center', color:'var(--paper)' }}>{Ico.book()}</div>
            <div>
              <div className="font-display" style={{ fontSize:19, fontWeight:700, lineHeight:1 }}>RekapKeuanganRT</div>
              <div style={{ fontSize:10, color:'var(--ink3)', letterSpacing:'0.1em', textTransform:'uppercase' }}>RekapKeuangan</div>
            </div>
          </div>

          <div style={{ display:'flex', alignItems:'center', gap:8 }}>
            <label style={{ display:'flex', alignItems:'center', gap:5, background:'var(--paper2)', border:'1px solid var(--rule)', borderRadius:8, padding:'6px 10px', cursor:'pointer' }}>
              <span style={{ color:'var(--ink3)' }}>{Ico.cal()}</span>
              <input type="month" value={filterMonth} onChange={e => setFilterMonth(e.target.value)} style={{ background:'none', border:'none', fontSize:13, fontFamily:"'Lora', serif", outline:'none', cursor:'pointer', width:96 }} />
            </label>

            {isLoggedIn ? (
              <button onClick={() => { logout(); show('Keluar berhasil') }} style={{ display:'flex', alignItems:'center', gap:5, background:'none', border:'1px solid var(--rule)', borderRadius:8, padding:'7px 12px', fontSize:13, color:'var(--ink2)', cursor:'pointer' }}>{Ico.logout()} Keluar</button>
            ) : (
              <button onClick={() => setShowLogin(true)} style={{ display:'flex', alignItems:'center', gap:5, background:'var(--ink)', border:'none', borderRadius:8, padding:'7px 14px', fontSize:13, fontWeight:600, color:'var(--paper)', cursor:'pointer' }}>{Ico.login()} Login</button>
            )}
          </div>
        </div>
      </header>

      {/* CONTENT */}
      <main style={{ maxWidth:620, margin:'0 auto', padding:'24px 16px 120px' }}>
        <motion.div key={filterMonth} initial={{ opacity:0, y:-6 }} animate={{ opacity:1, y:0 }} style={{ marginBottom:22 }}>
          <div style={{ display:'flex', alignItems:'baseline', gap:10 }}>
            <h1 className="font-display" style={{ fontSize:30, fontWeight:700, textTransform:'capitalize' }}>{monthLabel}</h1>
            <span style={{ fontSize:11, border:`1.5px solid ${isLoggedIn ? 'var(--green)' : 'var(--gold)'}`, color: isLoggedIn ? 'var(--green)' : 'var(--gold)', borderRadius:4, padding:'1px 7px', fontWeight:700 }}>{isLoggedIn ? 'ADMIN' : 'VISITOR'}</span>
          </div>
          <p style={{ fontSize:13, color:'var(--ink3)' }}>{byMonth.length} entri tercatat di Cloud</p>
        </motion.div>

        {/* SUMMARY CARD */}
        <div style={{ background:'var(--paper2)', border:'1px solid var(--rule)', borderRadius:14, overflow:'hidden', marginBottom:20, boxShadow:'var(--shadow)' }}>
          <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr 1fr' }}>
            {[
              { label:'Masuk', val:income, clr:'var(--green)' },
              { label:'Keluar', val:expense, clr:'var(--red)' },
              { label:'Saldo', val:saldo, clr: saldo >= 0 ? 'var(--green)' : 'var(--red)' },
            ].map((s, i) => (
              <div key={s.label} style={{ padding:'16px 14px', borderRight: i < 2 ? '1px solid var(--rule)' : 'none', background: i === 2 ? 'var(--paper3)' : 'transparent' }}>
                <div style={{ fontSize:9, letterSpacing:'0.12em', color:'var(--ink3)', fontWeight:700, marginBottom:8, textTransform:'uppercase' }}>{s.label}</div>
                <div className="font-display" style={{ fontSize:13, fontWeight:700, color:s.clr }}>{rupiah(s.val)}</div>
              </div>
            ))}
          </div>
        </div>

        {/* LIST LEDGER */}
        <div style={{ background:'var(--paper2)', border:'1px solid var(--rule)', borderRadius:14, overflow:'hidden', boxShadow:'var(--shadow)' }} className="ledger">
          <div style={{ display:'grid', gridTemplateColumns:'28px 1fr auto', padding:'9px 14px', background:'var(--paper3)', borderBottom:'2px solid var(--rule)' }}>
            <div style={{ fontSize:9, fontWeight:700, color:'var(--ink3)' }}>#</div>
            <div style={{ fontSize:9, fontWeight:700, color:'var(--ink3)' }}>KETERANGAN</div>
            <div style={{ fontSize:9, fontWeight:700, color:'var(--ink3)', textAlign:'right' }}>JUMLAH</div>
          </div>

          <AnimatePresence initial={false}>
            {shown.length === 0 ? (
              <div style={{ padding:'60px 20px', textAlign:'center' }}>
                <p className="font-display italic" style={{ fontSize:18, color:'var(--ink3)' }}>Data kosong di periode ini</p>
              </div>
            ) : shown.map((tx, i) => (
              <motion.div key={tx.id} layout initial={{ opacity:0 }} animate={{ opacity:1 }} exit={{ opacity:0 }}
                style={{ display:'grid', gridTemplateColumns:'28px 1fr auto', padding:'12px 14px', borderBottom:'1px solid var(--rule)', alignItems:'center' }}>
                <div style={{ fontSize:11, color:'var(--ink3)' }}>{i + 1}</div>
                <div>
                  <div style={{ fontSize:15, color:'var(--ink)', fontWeight:500 }}>{tx.name}</div>
                  <div style={{ display:'flex', gap:6, marginTop:3 }}>
                    <span style={{ fontSize:10, color:'var(--ink3)' }}>{format(parseISO(tx.date), 'dd MMM yyyy', { locale: id })}</span>
                    <span style={{ fontSize:9, padding:'1px 5px', borderRadius:3, fontWeight:700, background: tx.type === 'pemasukan' ? 'var(--greenBg)' : 'var(--redBg)', color: tx.type === 'pemasukan' ? 'var(--green)' : 'var(--red)' }}>{tx.type.toUpperCase()}</span>
                  </div>
                </div>
                <div style={{ display:'flex', alignItems:'center', gap:8 }}>
                  <div className="font-display" style={{ fontSize:15, fontWeight:700, color: tx.type === 'pemasukan' ? 'var(--green)' : 'var(--red)' }}>{tx.type === 'pemasukan' ? '+' : '−'} {Number(tx.amount).toLocaleString('id-ID')}</div>
                  {isLoggedIn && <button onClick={() => handleDelete(tx.id)} style={{ background:'none', border:'none', cursor:'pointer', color:'var(--ink3)', opacity:0.4 }}>{Ico.trash()}</button>}
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      </main>

      {/* FAB */}
      {isLoggedIn && (
        <motion.button whileTap={{ scale:0.9 }} onClick={() => setShowAdd(true)}
          style={{ position:'fixed', bottom:24, right:20, background:'var(--ink)', color:'var(--paper)', border:'none', borderRadius:16, padding:'14px 22px', display:'flex', alignItems:'center', gap:9, fontSize:15, fontWeight:700, cursor:'pointer', boxShadow:'0 4px 20px rgba(0,0,0,0.2)' }}>
          {Ico.plus()} Entri Baru
        </motion.button>
      )}

      {/* MODALS */}
      <AnimatePresence>
        {showLogin && <LoginModal onLogin={() => { login(); setShowLogin(false); show('Halo Admin!') }} onClose={() => setShowLogin(false)} />}
        {showAdd && <AddDrawer onAdd={tx => { addTransaction(tx); show('Data disimpan!') }} onClose={() => setShowAdd(false)} />}
      </AnimatePresence>

      <Toast toast={toast} />
    </>
  )
}