import React, { useMemo, useState } from 'react';
import { Pencil } from 'lucide-react';
import { EXPENSE_CAT_META, normalizeExpenseCat } from '../lib/presets';
import type { HubTrip, HubTripDay, HubTripExpense } from '../types';

export interface ExpenseFormValues {
  expense_date: string;
  category: string;
  title: string;
  currency: string;
  amount: number;
  payer: string;
  split_mode: 'equal' | 'exact';
  shares: Record<string, number>;
  note: string;
}

interface SplitTabProps {
  trip: HubTrip;
  days: HubTripDay[];
  expenses: HubTripExpense[];
  onUpdateTripSplitSettings: (rate: number, members: string[]) => Promise<void>;
  onRenameMember: (oldName: string, newName: string) => Promise<void>;
  onSaveExpense: (
    editing: HubTripExpense | null,
    values: ExpenseFormValues
  ) => Promise<void>;
  onRequestDeleteExpense: (expense: HubTripExpense) => void;
}

const FILTER_KEYS = [
  'all',
  'food',
  'transit',
  'hotel',
  'shopping',
  'supermarket',
  'activity',
  'settle',
  'other',
];

export const SplitTab: React.FC<SplitTabProps> = ({
  trip,
  days,
  expenses,
  onUpdateTripSplitSettings,
  onRenameMember,
  onSaveExpense,
  onRequestDeleteExpense,
}) => {
  const localCurrency = trip.currency || 'JPY';
  const localSymbol = trip.currency_symbol || '¥';
  const rate = trip.exchange_rate || 0.215;
  const members = Array.isArray(trip.members) ? trip.members : [];

  const [splitCat, setSplitCat] = useState('all');

  // Expense modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<HubTripExpense | null>(null);
  const [saving, setSaving] = useState(false);

  const [exDate, setExDate] = useState('行前');
  const [exCat, setExCat] = useState('food');
  const [exTitle, setExTitle] = useState('');
  const [exCurrency, setExCurrency] = useState(localCurrency);
  const [exAmount, setExAmount] = useState('');
  const [exPayer, setExPayer] = useState(''); // NO preset default
  const [exSplitMode, setExSplitMode] = useState<'equal' | 'exact'>('equal');
  const [modalDraftMembers, setModalDraftMembers] = useState<string[]>([]);
  const [quickMemberInput, setQuickMemberInput] = useState('');
  const [selectedSplitters, setSelectedSplitters] = useState<string[]>([]);
  const [exactMap, setExactMap] = useState<Record<string, string>>({});
  const [exNote, setExNote] = useState('');

  // Settings modal state (matching original #splitSettingsModal)
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsRate, setSettingsRate] = useState(String(rate));
  const [settingsRows, setSettingsRows] = useState<{ orig: string; current: string }[]>([]);
  const [settingsNewMember, setSettingsNewMember] = useState('');
  const [savingSettings, setSavingSettings] = useState(false);

  const fmtTwd = (n: number) => `NT$${Math.round(n || 0).toLocaleString('zh-TW')}`;
  const fmtLocal = (n: number) => `${localSymbol}${Math.round(n || 0).toLocaleString('zh-TW')}`;
  const toTwd = (amount: number, currency: string) =>
    currency === 'TWD' ? amount : amount * rate;

  const knownMembers = useMemo(() => {
    const set = new Set<string>(members);
    expenses.forEach((ex) => {
      if (ex.payer) set.add(ex.payer);
      Object.keys(ex.shares || {}).forEach((k) => set.add(k));
    });
    return Array.from(set);
  }, [members, expenses]);

  const summary = useMemo(() => {
    let totalSpendTwd = 0;
    const paidTwd: Record<string, number> = {};
    const owedTwd: Record<string, number> = {};
    knownMembers.forEach((m) => {
      paidTwd[m] = 0;
      owedTwd[m] = 0;
    });

    expenses.forEach((ex) => {
      const catKey = normalizeExpenseCat(ex.category);
      const twd = toTwd(ex.amount, ex.currency);
      if (catKey !== 'settle') totalSpendTwd += twd;
      paidTwd[ex.payer] = (paidTwd[ex.payer] || 0) + twd;
      const entries = Object.entries(ex.shares || {}).filter(([, v]) => Number(v) > 0);
      if (entries.length > 0) {
        entries.forEach(([k, v]) => {
          owedTwd[k] = (owedTwd[k] || 0) + toTwd(Number(v), ex.currency);
        });
      } else {
        owedTwd[ex.payer] = (owedTwd[ex.payer] || 0) + twd;
      }
    });

    const nets = knownMembers.map((name) => {
      const paid = paidTwd[name] || 0;
      const owed = owedTwd[name] || 0;
      return { name, paid, owed, net: paid - owed };
    });

    const debtors = nets
      .filter((n) => n.net < -1)
      .map((n) => ({ name: n.name, amt: -n.net }))
      .sort((a, b) => b.amt - a.amt);
    const creditors = nets
      .filter((n) => n.net > 1)
      .map((n) => ({ name: n.name, amt: n.net }))
      .sort((a, b) => b.amt - a.amt);

    const transfers: { from: string; to: string; twd: number; local: number }[] = [];
    let i = 0;
    let j = 0;
    while (i < debtors.length && j < creditors.length) {
      const d = debtors[i];
      const c = creditors[j];
      const t = Math.min(d.amt, c.amt);
      if (t >= 1) {
        transfers.push({ from: d.name, to: c.name, twd: t, local: t / rate });
      }
      d.amt -= t;
      c.amt -= t;
      if (d.amt < 1) i++;
      if (c.amt < 1) j++;
    }

    return { totalSpendTwd, nets, transfers };
  }, [expenses, knownMembers, rate]);

  const filteredExpenses = useMemo(() => {
    if (splitCat === 'all') return expenses;
    return expenses.filter((e) => normalizeExpenseCat(e.category) === splitCat);
  }, [expenses, splitCat]);

  const dateOptions = useMemo(() => {
    const opts = [{ value: '行前', label: '行前預付' }];
    days.forEach((d) => {
      opts.push({ value: d.date_label.split(' ')[0], label: d.date_label });
    });
    opts.push({ value: '結算', label: '結算還款' });
    return opts;
  }, [days]);

  const openSettingsModal = () => {
    setSettingsRate(String(rate));
    setSettingsRows(knownMembers.map((m) => ({ orig: m, current: m })));
    setSettingsNewMember('');
    setSettingsOpen(true);
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsedRate = parseFloat(settingsRate);
    const safeRate = parsedRate > 0 ? parsedRate : rate;
    setSavingSettings(true);
    try {
      // Handle renames first
      for (const row of settingsRows) {
        const nextName = row.current.trim();
        if (row.orig && nextName && nextName !== row.orig) {
          await onRenameMember(row.orig, nextName);
        }
      }
      const nextMembers = Array.from(
        new Set(settingsRows.map((r) => r.current.trim()).filter(Boolean))
      );
      await onUpdateTripSplitSettings(safeRate, nextMembers);
      setSettingsOpen(false);
    } finally {
      setSavingSettings(false);
    }
  };

  const openAddExpense = () => {
    setEditing(null);
    setExDate(days[0] ? days[0].date_label.split(' ')[0] : '行前');
    setExCat('food');
    setExTitle('');
    setExCurrency(localCurrency);
    setExAmount('');
    setExPayer(''); // NO preset default
    setExSplitMode('equal');
    setModalDraftMembers([]);
    setQuickMemberInput('');
    setSelectedSplitters([...knownMembers]);
    setExactMap({});
    setExNote('');
    setModalOpen(true);
  };

  const openEditExpense = (ex: HubTripExpense) => {
    setEditing(ex);
    setExDate(ex.expense_date || '行前');
    setExCat(normalizeExpenseCat(ex.category));
    setExTitle(ex.title || '');
    setExCurrency(ex.currency || localCurrency);
    setExAmount(String(ex.amount));
    setExPayer(ex.payer || '');
    setExSplitMode(ex.split_mode || 'equal');
    setModalDraftMembers([]);
    setQuickMemberInput('');
    const keys = Object.keys(ex.shares || {}).filter((k) => Number(ex.shares[k]) > 0);
    setSelectedSplitters(keys.length > 0 ? keys : [...knownMembers]);
    const map: Record<string, string> = {};
    keys.forEach((k) => {
      map[k] = String(ex.shares[k]);
    });
    setExactMap(map);
    setExNote(ex.note || '');
    setModalOpen(true);
  };

  const modalPool = useMemo(() => {
    const set = new Set<string>([...knownMembers, ...modalDraftMembers]);
    if (exPayer.trim()) set.add(exPayer.trim());
    return Array.from(set);
  }, [knownMembers, modalDraftMembers, exPayer]);

  const handleQuickAddMember = () => {
    const trimmed = quickMemberInput.trim();
    if (!trimmed) return;
    if (!modalPool.includes(trimmed)) {
      setModalDraftMembers((prev) => [...prev, trimmed]);
    }
    if (!selectedSplitters.includes(trimmed)) {
      setSelectedSplitters((prev) => [...prev, trimmed]);
    }
    setQuickMemberInput('');
  };

  const handleRecordQuickSettlement = async (from: string, to: string, twdAmt: number) => {
    const rounded = Math.round(twdAmt);
    await onSaveExpense(null, {
      expense_date: '結算',
      category: 'settle',
      title: `${from} 還款給 ${to}`,
      currency: 'TWD',
      amount: rounded,
      payer: from,
      split_mode: 'exact',
      shares: { [to]: rounded },
      note: '一鍵結算還款',
    });
  };

  const handleExportCsv = () => {
    const rows = [
      ['日期', '分類', '消費項目', '幣別', '原幣金額', '約合台幣', '付款人', '分攤明細', '備註'],
    ];
    expenses.forEach((ex) => {
      const catMeta = EXPENSE_CAT_META[normalizeExpenseCat(ex.category)] || EXPENSE_CAT_META.other;
      const shareStr = Object.entries(ex.shares || {})
        .filter(([, v]) => Number(v) > 0)
        .map(([k, v]) => `${k}:${v}`)
        .join(' / ');
      rows.push([
        ex.expense_date || '',
        catMeta.label,
        ex.title || '',
        ex.currency || '',
        String(ex.amount),
        String(Math.round(toTwd(ex.amount, ex.currency))),
        ex.payer || '',
        shareStr,
        ex.note || '',
      ]);
    });
    const csv =
      '\uFEFF' +
      rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${trip.title}_split_expenses.csv`;
    a.click();
  };

  const handleSubmitExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    const amount = parseFloat(exAmount);
    const payer = exPayer.trim();
    if (!exTitle.trim() || !payer || isNaN(amount) || amount <= 0) return;

    // Persist newly added members + payer into trip members
    const mergedMembers = Array.from(new Set([...members, ...modalDraftMembers, payer]));
    if (mergedMembers.length !== members.length) {
      await onUpdateTripSplitSettings(rate, mergedMembers);
    }

    const shares: Record<string, number> = {};
    if (exSplitMode === 'equal') {
      const targets = selectedSplitters.length > 0 ? selectedSplitters : [payer];
      const per = Number((amount / targets.length).toFixed(2));
      targets.forEach((p) => {
        shares[p] = per;
      });
    } else {
      Object.entries(exactMap).forEach(([k, v]) => {
        const num = parseFloat(v);
        if (!isNaN(num) && num > 0) shares[k] = num;
      });
      if (Object.keys(shares).length === 0) shares[payer] = amount;
    }

    setSaving(true);
    try {
      await onSaveExpense(editing, {
        expense_date: exDate,
        category: exCat,
        title: exTitle.trim(),
        currency: exCurrency,
        amount,
        payer,
        split_mode: exSplitMode,
        shares,
        note: exNote.trim(),
      });
      setModalOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const parsedExAmt = parseFloat(exAmount) || 0;
  const convertedHint =
    parsedExAmt > 0 && localCurrency !== 'TWD'
      ? exCurrency === 'TWD'
        ? `（約 ${fmtLocal(parsedExAmt / rate)}）`
        : `（約 ${fmtTwd(parsedExAmt * rate)}）`
      : '';

  return (
    <div className="space-y-5">
      {/* Top Overview Card (Exact Original Lightsplit Style) */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-2.5">
          <div>
            <h2 className="text-base sm:text-lg font-extrabold text-slate-900">
              旅遊分帳本（Lightsplit 風格）
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              支援 {localCurrency}／TWD 台幣自動換算、彈性分攤與即時結算，所有旅伴同步更新。
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={openSettingsModal}
              className="px-2.5 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-700 text-xs font-semibold hover:bg-slate-100 transition whitespace-nowrap"
            >
              ⚙ 成員與匯率
            </button>
            <button
              type="button"
              onClick={openAddExpense}
              className="px-3 py-1.5 rounded-xl bg-rose-500 text-white text-xs font-semibold hover:bg-rose-600 shadow-xs transition whitespace-nowrap"
            >
              ＋ 記一筆
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
          <div className="rounded-xl bg-gradient-to-br from-sky-600 to-blue-700 text-white p-3.5 shadow-xs col-span-2 sm:col-span-1">
            <span className="text-[11px] text-sky-100 block">旅途總花費（換算台幣）</span>
            <p className="text-xl font-extrabold mt-0.5 tabular-nums">
              {fmtTwd(summary.totalSpendTwd)}
            </p>
            {localCurrency !== 'TWD' && (
              <p className="text-[11px] text-sky-100/90 mt-0.5 tabular-nums">
                約 {fmtLocal(summary.totalSpendTwd / rate)}
              </p>
            )}
          </div>
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5">
            <span className="text-[11px] text-slate-500 block">目前換算匯率</span>
            <p className="text-sm sm:text-base font-extrabold text-slate-900 mt-0.5 tabular-nums">
              1 {localCurrency} = {rate} TWD
            </p>
            <button
              type="button"
              onClick={openSettingsModal}
              className="text-[11px] font-semibold text-blue-700 hover:underline mt-0.5"
            >
              點擊修改匯率／成員
            </button>
          </div>
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5">
            <span className="text-[11px] text-slate-500 block">已記錄筆數</span>
            <p className="text-sm sm:text-base font-extrabold text-slate-900 mt-0.5 tabular-nums">
              {expenses.length} 筆
            </p>
            <button
              type="button"
              onClick={handleExportCsv}
              className="text-[11px] font-semibold text-slate-600 hover:underline mt-0.5"
            >
              匯出對帳 CSV
            </button>
          </div>
        </div>

        {/* Settlement Suggestions */}
        <div className="rounded-xl bg-sky-50 border border-sky-200 p-3.5 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-extrabold text-sky-950">
              💸 結算建議（誰該給誰多少錢）
            </h3>
            <span className="text-[11px] text-sky-700 font-medium">自動抵銷互欠</span>
          </div>
          <div className="space-y-2">
            {expenses.length === 0 ? (
              <div className="rounded-lg bg-white border border-sky-200 px-3 py-2.5 text-xs text-slate-600">
                尚未有消費紀錄，點擊右上角「＋ 記一筆」即可開始分帳（付款人可自行輸入任意名字）。
              </div>
            ) : summary.transfers.length === 0 ? (
              <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs font-bold text-emerald-700">
                ✓ 目前所有成員帳目已完全結清！
              </div>
            ) : (
              summary.transfers.map((tr, idx) => (
                <div
                  key={idx}
                  className="flex flex-wrap items-center justify-between gap-2 bg-white rounded-xl border border-sky-200 px-3 py-2.5"
                >
                  <div className="text-xs">
                    <span className="font-extrabold text-slate-900">{tr.from}</span>
                    <span className="text-slate-400 mx-1">→ 應付給 →</span>
                    <span className="font-extrabold text-sky-700">{tr.to}</span>
                    <div className="mt-0.5 font-extrabold text-sm text-rose-600 tabular-nums">
                      {fmtTwd(tr.twd)}{' '}
                      {localCurrency !== 'TWD' && (
                        <span className="text-xs font-semibold text-slate-500">
                          （約 {fmtLocal(tr.local)}）
                        </span>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRecordQuickSettlement(tr.from, tr.to, tr.twd)}
                    className="px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 transition whitespace-nowrap"
                  >
                    一鍵記為已還款
                  </button>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Member Breakdown */}
        {summary.nets.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {summary.nets.map((n) => (
              <div
                key={n.name}
                className="rounded-xl bg-slate-50 border border-slate-200 p-2.5 text-xs space-y-0.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-slate-900 truncate">{n.name}</span>
                  <span
                    className={`font-bold tabular-nums shrink-0 ${
                      n.net > 1
                        ? 'text-emerald-700'
                        : n.net < -1
                        ? 'text-rose-600'
                        : 'text-slate-500'
                    }`}
                  >
                    {n.net > 1
                      ? '+' + fmtTwd(n.net)
                      : n.net < -1
                      ? '-' + fmtTwd(-n.net)
                      : '已平'}
                  </span>
                </div>
                <div className="text-slate-500 tabular-nums">
                  先付 {fmtTwd(n.paid)} · 應分攤 {fmtTwd(n.owed)}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Expense List Card (Exact Original) */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-extrabold text-slate-900">消費明細</h3>
          <div className="flex items-center gap-1 overflow-x-auto no-scrollbar pb-0.5">
            {FILTER_KEYS.map((k) => {
              const meta = EXPENSE_CAT_META[k];
              const active = splitCat === k;
              return (
                <button
                  key={k}
                  type="button"
                  onClick={() => setSplitCat(k)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold whitespace-nowrap transition ${
                    active
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {meta.icon ? `${meta.icon} ` : ''}
                  {meta.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="divide-y divide-slate-100">
          {filteredExpenses.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-500">
              目前還沒有消費明細，點擊上方「＋ 記一筆」開始記錄！
            </div>
          ) : (
            filteredExpenses.map((ex) => {
              const meta =
                EXPENSE_CAT_META[normalizeExpenseCat(ex.category)] || EXPENSE_CAT_META.other;
              const twd = toTwd(ex.amount, ex.currency);
              const shareSummary = Object.entries(ex.shares || {})
                .filter(([, v]) => Number(v) > 0)
                .map(([k, v]) => `${k} ${ex.currency === 'TWD' ? fmtTwd(v) : fmtLocal(v)}`)
                .join(' · ');

              return (
                <div key={ex.id} className="py-3 flex items-start justify-between gap-2.5">
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-sky-50 text-sky-700 border border-sky-200">
                        {ex.expense_date || ''}
                      </span>
                      <span className="text-xs font-semibold text-slate-600">
                        {meta.icon} {meta.label}
                      </span>
                      <span className="text-xs text-slate-500">· {ex.payer} 先付</span>
                    </div>
                    <p className="text-sm font-bold text-slate-900">{ex.title}</p>
                    <p className="text-xs text-slate-500 leading-relaxed">
                      {shareSummary}
                      {ex.note ? ` ｜ ${ex.note}` : ''}
                    </p>
                  </div>
                  <div className="text-right shrink-0 flex items-center gap-2">
                    <div>
                      <p className="text-sm font-extrabold text-slate-900 tabular-nums">
                        {ex.currency === 'TWD' ? fmtTwd(ex.amount) : fmtLocal(ex.amount)}
                      </p>
                      {ex.currency !== 'TWD' && (
                        <p className="text-[11px] text-slate-500 tabular-nums">≈ {fmtTwd(twd)}</p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => openEditExpense(ex)}
                      title="編輯或刪除紀錄"
                      aria-label="編輯消費紀錄"
                      className="inline-flex items-center justify-center w-7 h-7 rounded-lg text-slate-500 hover:text-slate-800 bg-slate-50 hover:bg-slate-200 border border-slate-200 transition shrink-0"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Add / Edit Expense Modal (Exact Original) */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="bg-white rounded-2xl border border-slate-200 shadow-xl w-full max-w-md max-h-[90vh] overflow-y-auto p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                {editing ? '編輯消費紀錄' : '記一筆消費'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 text-sm font-bold px-2 py-1"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSubmitExpense} className="space-y-3 text-sm">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">日期</label>
                  <select
                    value={exDate}
                    onChange={(e) => setExDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                  >
                    {dateOptions.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">分類</label>
                  <select
                    value={exCat}
                    onChange={(e) => setExCat(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                  >
                    <option value="food">🍣 餐飲美食</option>
                    <option value="transit">🚄 交通包車</option>
                    <option value="hotel">🏠 住宿</option>
                    <option value="shopping">🛍️ 購物／藥妝</option>
                    <option value="supermarket">🥩 超市採買</option>
                    <option value="activity">⛷️ 滑雪／門票</option>
                    <option value="settle">🤝 還款結清</option>
                    <option value="other">📌 其他</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">消費項目</label>
                <input
                  type="text"
                  required
                  value={exTitle}
                  onChange={(e) => setExTitle(e.target.value)}
                  placeholder="例如：根室花丸迴轉壽司、AEON 和牛便當"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">幣別</label>
                  <select
                    value={exCurrency}
                    onChange={(e) => setExCurrency(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-xl border border-slate-200 text-sm bg-white font-semibold"
                  >
                    <option value={localCurrency}>
                      {localCurrency} {localSymbol}
                    </option>
                    {localCurrency !== 'TWD' && <option value="TWD">TWD NT$</option>}
                  </select>
                </div>
                <div className="col-span-2">
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    金額 <span className="text-sky-700 font-normal">{convertedHint}</span>
                  </label>
                  <input
                    type="number"
                    inputMode="decimal"
                    required
                    min="0"
                    step="any"
                    value={exAmount}
                    onChange={(e) => setExAmount(e.target.value)}
                    placeholder="例如 6800"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-semibold"
                  />
                </div>
              </div>

              {/* Free-text Payer (No preset default) */}
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-600">
                  誰先付的（付款人，可自行輸入名字）
                </label>
                <input
                  type="text"
                  required
                  value={exPayer}
                  onChange={(e) => setExPayer(e.target.value)}
                  placeholder="輸入付款人名字，或點擊下方已有成員帶入"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
                {modalPool.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    {modalPool.map((p) => (
                      <button
                        key={p}
                        type="button"
                        onClick={() => {
                          setExPayer(p);
                          if (!selectedSplitters.includes(p)) {
                            setSelectedSplitters((prev) => [...prev, p]);
                          }
                        }}
                        className={`px-2.5 py-1 rounded-full text-xs font-semibold border transition ${
                          exPayer.trim() === p
                            ? 'bg-rose-500 text-white border-rose-500'
                            : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        {p}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">分攤方式</label>
                <select
                  value={exSplitMode}
                  onChange={(e) => setExSplitMode(e.target.value as 'equal' | 'exact')}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                >
                  <option value="equal">勾選成員平分</option>
                  <option value="exact">自訂每人金額</option>
                </select>
              </div>

              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-2">
                <div className="space-y-1.5">
                  {modalPool.length === 0 ? (
                    <p className="text-xs text-slate-500">
                      輸入付款人名字或在下方加入成員，即可勾選平分對象。
                    </p>
                  ) : exSplitMode === 'equal' ? (
                    modalPool.map((m) => {
                      const checked = selectedSplitters.includes(m);
                      const count = Math.max(1, selectedSplitters.length);
                      const per = checked && parsedExAmt > 0 ? parsedExAmt / count : 0;
                      return (
                        <label
                          key={m}
                          className="flex items-center justify-between gap-2 text-xs cursor-pointer"
                        >
                          <span className="flex items-center gap-2 font-semibold text-slate-700">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() =>
                                setSelectedSplitters((prev) =>
                                  prev.includes(m) ? prev.filter((x) => x !== m) : [...prev, m]
                                )
                              }
                              className="w-4 h-4 rounded text-rose-500 focus:ring-rose-500"
                            />
                            {m}
                          </span>
                          {checked && per > 0 && (
                            <span className="text-slate-500 tabular-nums">
                              {exCurrency === 'TWD' ? fmtTwd(per) : fmtLocal(per)}
                            </span>
                          )}
                        </label>
                      );
                    })
                  ) : (
                    modalPool.map((m) => (
                      <div key={m} className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-slate-700">{m}</span>
                        <input
                          type="number"
                          inputMode="decimal"
                          step="any"
                          min="0"
                          value={exactMap[m] || ''}
                          onChange={(e) =>
                            setExactMap((prev) => ({ ...prev, [m]: e.target.value }))
                          }
                          placeholder={`0 (${exCurrency})`}
                          className="w-28 px-2.5 py-1 rounded-lg border border-slate-200 bg-white text-xs text-right"
                        />
                      </div>
                    ))
                  )}
                </div>

                <div className="flex items-center gap-1.5 pt-2 border-t border-slate-200">
                  <input
                    type="text"
                    value={quickMemberInput}
                    onChange={(e) => setQuickMemberInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleQuickAddMember();
                      }
                    }}
                    placeholder="新增分攤成員名字（例如：小明）"
                    className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs"
                  />
                  <button
                    type="button"
                    onClick={handleQuickAddMember}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-800 text-white text-xs font-semibold hover:bg-slate-700 shrink-0"
                  >
                    ＋ 加入
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  備註（選填）
                </label>
                <input
                  type="text"
                  value={exNote}
                  onChange={(e) => setExNote(e.target.value)}
                  placeholder="刷哪張卡、誰多買了什麼…"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>

              <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-100">
                {editing ? (
                  <button
                    type="button"
                    onClick={() => {
                      setModalOpen(false);
                      onRequestDeleteExpense(editing);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-rose-200 bg-rose-50 text-rose-600 text-xs font-semibold hover:bg-rose-100 transition"
                  >
                    刪除紀錄
                  </button>
                ) : (
                  <div />
                )}
                <div className="flex items-center gap-2 ml-auto">
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                  >
                    取消
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-4 py-2 rounded-xl bg-rose-500 text-white text-xs font-semibold hover:bg-rose-600 disabled:opacity-60"
                  >
                    {saving ? '儲存中…' : '儲存並同步'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Split Settings Modal (Exact Original #splitSettingsModal) */}
      {settingsOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setSettingsOpen(false)}
        >
          <div
            className="bg-white rounded-2xl border border-slate-200 shadow-xl w-full max-w-sm max-h-[90vh] overflow-y-auto p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">分帳成員與匯率設定</h3>
              <button
                type="button"
                onClick={() => setSettingsOpen(false)}
                className="text-slate-400 hover:text-slate-600 text-sm font-bold px-2 py-1"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveSettings} className="space-y-3 text-sm">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  {localCurrency} 匯率（1 {localCurrency} = ? TWD）
                </label>
                <input
                  type="number"
                  inputMode="decimal"
                  step="any"
                  min="0"
                  value={settingsRate}
                  onChange={(e) => setSettingsRate(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-semibold"
                />
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-semibold text-slate-600">
                  成員名單（可直接改名，將同步更新舊帳）
                </label>
                <div className="space-y-2">
                  {settingsRows.map((row, idx) => (
                    <div key={idx} className="flex items-center gap-1.5">
                      <input
                        type="text"
                        value={row.current}
                        onChange={(e) =>
                          setSettingsRows((prev) =>
                            prev.map((r, i) => (i === idx ? { ...r, current: e.target.value } : r))
                          )
                        }
                        className="flex-1 min-w-0 px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setSettingsRows((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="px-2 py-1.5 rounded-xl text-xs text-slate-400 hover:text-rose-600"
                      >
                        ✕
                      </button>
                    </div>
                  ))}
                </div>

                <div className="flex items-center gap-1.5 pt-1">
                  <input
                    type="text"
                    value={settingsNewMember}
                    onChange={(e) => setSettingsNewMember(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        const t = settingsNewMember.trim();
                        if (t) {
                          setSettingsRows((prev) => [...prev, { orig: '', current: t }]);
                          setSettingsNewMember('');
                        }
                      }
                    }}
                    placeholder="輸入新成員名字"
                    className="flex-1 min-w-0 px-3 py-1.5 rounded-xl border border-slate-200 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const t = settingsNewMember.trim();
                      if (t) {
                        setSettingsRows((prev) => [...prev, { orig: '', current: t }]);
                        setSettingsNewMember('');
                      }
                    }}
                    className="px-3 py-1.5 rounded-xl bg-slate-800 text-white text-xs font-semibold hover:bg-slate-700 shrink-0"
                  >
                    ＋ 新增
                  </button>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setSettingsOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  取消
                </button>
                <button
                  type="submit"
                  disabled={savingSettings}
                  className="px-4 py-2 rounded-xl bg-rose-500 text-white text-xs font-semibold hover:bg-rose-600 disabled:opacity-60"
                >
                  {savingSettings ? '儲存中…' : '儲存並同步'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
