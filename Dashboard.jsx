import { useState, useEffect } from 'react'
import { supabase } from '../supabase'

const EXPENSES = [
  { id: 0,  name: 'Food',               budgeted: 60000, cat: 'Lifestyle'     },
  { id: 1,  name: 'Transport',          budgeted: 50000, cat: 'Transport'     },
  { id: 2,  name: 'Date',               budgeted: 50000, cat: 'Lifestyle'     },
  { id: 3,  name: 'Hygiene & Clothing', budgeted: 50000, cat: 'Lifestyle'     },
  { id: 4,  name: 'Electricity',        budgeted: 40000, cat: 'Utilities'     },
  { id: 5,  name: 'Claude AI',          budgeted: 30000, cat: 'Subscriptions' },
  { id: 6,  name: 'Gas',                budgeted: 30000, cat: 'Utilities'     },
  { id: 7,  name: 'Gym',                budgeted: 30000, cat: 'Lifestyle'     },
  { id: 8,  name: 'Cleaning',           budgeted: 30000, cat: 'Other'         },
  { id: 9,  name: 'Trading View',       budgeted: 22000, cat: 'Subscriptions' },
  { id: 10, name: 'Internet',           budgeted: 20000, cat: 'Utilities'     },
  { id: 11, name: 'CapCut',             budgeted: 15000, cat: 'Subscriptions' },
  { id: 12, name: 'Eleven Lab',         budgeted: 10000, cat: 'Subscriptions' },
  { id: 13, name: 'Water',              budgeted: 10000, cat: 'Utilities'     },
  { id: 14, name: 'Giving',             budgeted: 10000, cat: 'Other'         },
]

const TOTAL_BUDGET = EXPENSES.reduce((s, e) => s + e.budgeted, 0)
const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December']
const CAT_COLORS = { Lifestyle: '#1D9E75', Utilities: '#378ADD', Subscriptions: '#7F77DD', Transport: '#D85A30', Other: '#888780' }

const fmt = n => Math.round(n).toLocaleString()
const getEntryTotal = entries => entries.reduce((s, e) => s + (parseFloat(e.amount) || 0), 0)
const getStatus = (entries, budgeted) => {
  const total = getEntryTotal(entries)
  if (total === 0) return 'pending'
  return total > budgeted ? 'short' : 'paid'
}

export default function Dashboard({ session }) {
  const now = new Date()
  const [viewYear, setViewYear]   = useState(now.getFullYear())
  const [viewMonth, setViewMonth] = useState(now.getMonth())
  const [entries, setEntries]     = useState([])
  const [loading, setLoading]     = useState(true)
  const [removingId, setRemovingId] = useState(null)

  const isCurrentMonth = viewYear === now.getFullYear() && viewMonth === now.getMonth()

  useEffect(() => { loadEntries() }, [viewYear, viewMonth])

  const loadEntries = async () => {
    setLoading(true)
    const { data, error } = await supabase
      .from('entries')
      .select('*')
      .eq('user_id', session.user.id)
      .eq('year', viewYear)
      .eq('month', viewMonth)
      .order('created_at', { ascending: true })
    if (!error) setEntries(data || [])
    setLoading(false)
  }

  const addEntry = async (expenseId) => {
    const { data, error } = await supabase
      .from('entries')
      .insert({ user_id: session.user.id, year: viewYear, month: viewMonth, expense_id: expenseId, label: '', amount: 0, confirmed: false })
      .select().single()
    if (!error) setEntries(prev => [...prev, data])
  }

  const updateEntryLocal = (entryId, updates) => {
    setEntries(prev => prev.map(e => e.id === entryId ? { ...e, ...updates } : e))
  }

  const saveEntryToDB = async (entryId, updates) => {
    await supabase.from('entries').update(updates).eq('id', entryId)
  }

  const confirmEntry = async (entryId, label, amount) => {
    const updates = { label, amount: parseFloat(amount) || 0, confirmed: true }
    updateEntryLocal(entryId, updates)
    await saveEntryToDB(entryId, updates)
  }

  const deleteEntry = async (entryId) => {
    setEntries(prev => prev.filter(e => e.id !== entryId))
    await supabase.from('entries').delete().eq('id', entryId)
    setRemovingId(null)
  }

  const prevMonth = () => {
    const d = new Date(viewYear, viewMonth - 1, 1)
    setViewYear(d.getFullYear()); setViewMonth(d.getMonth())
  }
  const nextMonth = () => {
    const d = new Date(viewYear, viewMonth + 1, 1)
    setViewYear(d.getFullYear()); setViewMonth(d.getMonth())
  }

  // Summary calculations
  const summary = EXPENSES.reduce((acc, exp) => {
    const expEntries = entries.filter(e => e.expense_id === exp.id)
    const status = getStatus(expEntries, exp.budgeted)
    const actual = getEntryTotal(expEntries)
    if (status === 'paid')       { acc.paid += actual; acc.saved += Math.max(0, exp.budgeted - actual) }
    else if (status === 'short')   acc.short += actual
    else                           acc.pending += exp.budgeted
    return acc
  }, { paid: 0, pending: 0, short: 0, saved: 0 })

  // Month pills
  const pills = []
  for (let delta = -5; delta <= 1; delta++) {
    const d = new Date(now.getFullYear(), now.getMonth() + delta, 1)
    pills.push({ year: d.getFullYear(), month: d.getMonth() })
  }

  return (
    <div className="app">
      {/* Header */}
      <header className="header">
        <div className="header-inner">
          <div className="brand">
            <div className="brand-icon">
              <svg width="22" height="22" viewBox="0 0 100 100" fill="none">
                <rect x="19" y="57" width="16" height="23" rx="8" fill="white"/>
                <rect x="41" y="40" width="16" height="40" rx="8" fill="white"/>
                <rect x="63" y="24" width="16" height="56" rx="8" fill="white"/>
              </svg>
            </div>
            <span className="brand-name">Shora</span>
          </div>
          <div className="header-right">
            <span className="user-email">{session.user.email}</span>
            <button onClick={() => supabase.auth.signOut()} className="sign-out-btn">Sign out</button>
          </div>
        </div>
      </header>

      <main className="main">
        {/* Month nav */}
        <div className="month-nav">
          <button onClick={prevMonth} className="nav-btn">← Prev</button>
          <h2 className="month-title">
            {MONTHS[viewMonth]} {viewYear}
            {!isCurrentMonth && <span className="past-badge">Past month</span>}
          </h2>
          <button onClick={nextMonth} className="nav-btn">Next →</button>
        </div>

        {/* Pills */}
        <div className="pills">
          {pills.map(p => (
            <button
              key={`${p.year}-${p.month}`}
              onClick={() => { setViewYear(p.year); setViewMonth(p.month) }}
              className={`pill${p.year === viewYear && p.month === viewMonth ? ' active' : ''}`}
            >
              {MONTHS[p.month].slice(0, 3)} {p.year}
            </button>
          ))}
        </div>

        {/* Summary cards */}
        <div className="cards">
          <div className="card"><div className="card-label">Total Budget</div><div className="card-value">{fmt(TOTAL_BUDGET)} <span className="card-unit">Rwf</span></div></div>
          <div className="card c-green"><div className="card-label">✅ Paid</div><div className="card-value">{fmt(summary.paid)} <span className="card-unit">Rwf</span></div></div>
          <div className="card c-orange"><div className="card-label">⏳ Pending</div><div className="card-value">{fmt(summary.pending)} <span className="card-unit">Rwf</span></div></div>
          <div className="card c-red"><div className="card-label">⚠️ Short</div><div className="card-value">{fmt(summary.short)} <span className="card-unit">Rwf</span></div></div>
          <div className="card c-blue"><div className="card-label">💰 Saved</div><div className="card-value">{fmt(summary.saved)} <span className="card-unit">Rwf</span></div></div>
        </div>

        {/* Progress bar */}
        <div className="progress-wrap">
          <div className="progress-paid"  style={{ width: `${(summary.paid  / TOTAL_BUDGET * 100).toFixed(1)}%` }} />
          <div className="progress-short" style={{ width: `${(summary.short / TOTAL_BUDGET * 100).toFixed(1)}%` }} />
          <div className="progress-saved" style={{ width: `${(summary.saved / TOTAL_BUDGET * 100).toFixed(1)}%` }} />
        </div>

        {/* Legend */}
        <div className="legend">
          {Object.entries(CAT_COLORS).map(([cat, color]) => (
            <div key={cat} className="legend-item">
              <div className="legend-dot" style={{ background: color }} />
              {cat}
            </div>
          ))}
        </div>

        {/* Subtitle */}
        <p className="tracker-sub">Status updates automatically · Click total to expand entries · Past months are read-only</p>

        {/* Table */}
        {loading ? (
          <div className="loading-msg">
            <div className="loading-spinner" />
            Loading your budget...
          </div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Item</th>
                  <th className="r">Budgeted (Rwf)</th>
                  <th className="r">Total Spent (Rwf)</th>
                  <th className="r">Difference</th>
                  <th className="c">Status</th>
                </tr>
              </thead>
              <tbody>
                {EXPENSES.map(exp => {
                  const expEntries = entries.filter(e => e.expense_id === exp.id)
                  const total  = getEntryTotal(expEntries)
                  const status = getStatus(expEntries, exp.budgeted)
                  const diff   = exp.budgeted - total

                  return (
                    <ExpenseRows
                      key={exp.id}
                      exp={exp}
                      expEntries={expEntries}
                      total={total}
                      status={status}
                      diff={diff}
                      isCurrentMonth={isCurrentMonth}
                      removingId={removingId}
                      setRemovingId={setRemovingId}
                      onAdd={() => addEntry(exp.id)}
                      onUpdateLocal={updateEntryLocal}
                      onSaveToDB={saveEntryToDB}
                      onConfirm={confirmEntry}
                      onDelete={deleteEntry}
                    />
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </main>
    </div>
  )
}

function ExpenseRows({ exp, expEntries, total, status, diff, isCurrentMonth, removingId, setRemovingId, onAdd, onUpdateLocal, onSaveToDB, onConfirm, onDelete }) {
  const [showEntries, setShowEntries] = useState(true)

  return (
    <>
      <tr className="main-row">
        <td>
          <div className="item-name">
            <span className="cat-dot" style={{ background: CAT_COLORS[exp.cat] }} />
            {exp.name}
          </div>
          <div className="item-cat">{exp.cat}</div>
        </td>
        <td className="r">{fmt(exp.budgeted)}</td>
        <td className="r">
          <div className="total-cell">
            {total > 0
              ? <span className="total-amount" onClick={() => setShowEntries(s => !s)} title="Click to toggle entries">{fmt(total)}</span>
              : <span className="total-zero">0</span>
            }
            {isCurrentMonth && <button className="add-btn" onClick={onAdd}>+ Add</button>}
          </div>
        </td>
        <td className="r">
          {total === 0
            ? <span className="diff-none">—</span>
            : diff > 0 ? <span className="diff-saved">Saved {fmt(diff)}</span>
            : diff < 0 ? <span className="diff-over">Over {fmt(Math.abs(diff))}</span>
            : <span className="diff-exact">Exact</span>
          }
        </td>
        <td className="c">
          <span className={`status-badge status-${status}`}>
            {status === 'pending' ? '⏳ Pending' : status === 'paid' ? '✅ Paid' : '⚠️ Short'}
          </span>
        </td>
      </tr>

      {showEntries && expEntries.map(entry => (
        <EntryRow
          key={entry.id}
          entry={entry}
          readOnly={!isCurrentMonth}
          removingId={removingId}
          setRemovingId={setRemovingId}
          onUpdateLocal={onUpdateLocal}
          onSaveToDB={onSaveToDB}
          onConfirm={onConfirm}
          onDelete={onDelete}
        />
      ))}
    </>
  )
}

function EntryRow({ entry, readOnly, removingId, setRemovingId, onUpdateLocal, onSaveToDB, onConfirm, onDelete }) {
  const [label,  setLabel]  = useState(entry.label  || '')
  const [amount, setAmount] = useState(entry.amount != null ? entry.amount : '')
  const [saved,  setSaved]  = useState(!!entry.confirmed)

  const handleLabelChange = (v) => {
    setLabel(v); setSaved(false)
    onUpdateLocal(entry.id, { label: v, confirmed: false })
  }

  const handleAmountChange = (v) => {
    setAmount(v); setSaved(false)
    onUpdateLocal(entry.id, { amount: parseFloat(v) || 0, confirmed: false })
  }

  const handleSave = async () => {
    await onConfirm(entry.id, label, amount)
    setSaved(true)
  }

  return (
    <>
      <tr className="entry-row">
        <td colSpan={5}>
          <div className="entry-inner">
            <input
              className="entry-label"
              type="text"
              placeholder="Note (e.g. Monday)"
              value={label}
              onChange={e => handleLabelChange(e.target.value)}
              disabled={readOnly}
            />
            <input
              className="entry-amount"
              type="number"
              placeholder="Amount"
              value={amount}
              onChange={e => handleAmountChange(e.target.value)}
              disabled={readOnly}
            />
            <span className="entry-rwf">Rwf</span>
            {!readOnly && <>
              <button className={`save-btn${saved ? ' done' : ''}`} onClick={handleSave}>
                {saved ? '✓ Saved' : '✓ Save'}
              </button>
              <button
                className="remove-btn"
                onClick={() => saved ? setRemovingId(entry.id) : onDelete(entry.id)}
              >✕</button>
            </>}
          </div>

          {removingId === entry.id && (
            <div className="confirm-bar">
              <span>Remove this entry?</span>
              <button className="confirm-yes" onClick={() => onDelete(entry.id)}>Yes, remove</button>
              <button className="confirm-no"  onClick={() => setRemovingId(null)}>Cancel</button>
            </div>
          )}
        </td>
      </tr>
    </>
  )
}
