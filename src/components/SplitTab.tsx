import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Download,
  Pencil,
  Plus,
  Trash2,
  UserPlus,
  Wallet,
  X,
} from 'lucide-react';
import { EXPENSE_CATEGORIES } from '../lib/presets';
import type { HubTrip, HubTripExpense } from '../types';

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
  expenses: HubTripExpense[];
  onUpdateTripSplitSettings: (rate: number, members: string[]) => Promise<void>;
  onRenameMember: (oldName: string, newName: string) => Promise<void>;
  onSaveExpense: (
    editing: HubTripExpense | null,
    values: ExpenseFormValues
  ) => Promise<void>;
  onRequestDeleteExpense: (expense: HubTripExpense) => void;
}

export const SplitTab: React.FC<SplitTabProps> = ({
  trip,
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

  const [rateInput, setRateInput] = useState(String(rate));
  const [newMemberName, setNewMemberName] = useState('');
  const [renamingMember, setRenamingMember] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<HubTripExpense | null>(null);
  const [saving, setSaving] = useState(false);

  const [exDate, setExDate] = useState(new Date().toISOString().slice(0, 10));
  const [exCategory, setExCategory] = useState('美食');
  const [exTitle, setExTitle] = useState('');
  const [exCurrency, setExCurrency] = useState(localCurrency);
  const [exAmount, setExAmount] = useState('');
  const [exPayer, setExPayer] = useState(''); // NO preset default!
  const [exSplitMode, setExSplitMode] = useState<'equal' | 'exact'>('equal');
  const [selectedSplitters, setSelectedSplitters] = useState<string[]>([]);
  const [exactMap, setExactMap] = useState<Record<string, string>>({});
  const [exNote, setExNote] = useState('');

  const toTwd = (amount: number, currency: string) =>
    currency === 'TWD' ? amount : amount * rate;

  // All known participants (configured members + any payer/splitter appearing in expenses)
  const allParticipants = useMemo(() => {
    const set = new Set<string>(members);
    expenses.forEach((ex) => {
      if (ex.payer) set.add(ex.payer);
      Object.keys(ex.shares || {}).forEach((k) => set.add(k));
    });
    return Array.from(set);
  }, [members, expenses]);

  // Compute totals, net balances (in TWD), and minimal transfer settlements
  const summary = useMemo(() => {
    let totalTwd = 0;
    let totalLocal = 0;
    const paidTwd: Record<string, number> = {};
    const owedTwd: Record<string, number> = {};

    allParticipants.forEach((p) => {
      paidTwd[p] = 0;
      owedTwd[p] = 0;
    });

    expenses.forEach((ex) => {
      const amtTwd = toTwd(ex.amount, ex.currency);
      if (ex.category !== '還款') {
        totalTwd += amtTwd;
        if (ex.currency === localCurrency) totalLocal += ex.amount;
      }
      paidTwd[ex.payer] = (paidTwd[ex.payer] || 0) + amtTwd;

      const entries = Object.entries(ex.shares || {});
      if (entries.length > 0) {
        entries.forEach(([person, shareAmt]) => {
          owedTwd[person] = (owedTwd[person] || 0) + toTwd(Number(shareAmt) || 0, ex.currency);
        });
      } else {
        owedTwd[ex.payer] = (owedTwd[ex.payer] || 0) + amtTwd;
      }
    });

    const balances = allParticipants.map((name) => {
      const paid = paidTwd[name] || 0;
      const owed = owedTwd[name] || 0;
      return { name, paid, owed, net: paid - owed };
    });

    // Greedy minimal-transfer algorithm
    const debtors = balances
      .filter((b) => b.net < -0.5)
      .map((b) => ({ name: b.name, amt: -b.net }))
      .sort((a, b) => b.amt - a.amt);
    const creditors = balances
      .filter((b) => b.net > 0.5)
      .map((b) => ({ name: b.name, amt: b.net }))
      .sort((a, b) => b.amt - a.amt);

    const settlements: { from: string; to: string; twd: number }[] = [];
    let i = 0;
    let j = 0;
    while (i < debtors.length && j < creditors.length) {
      const d = debtors[i];
      const c = creditors[j];
      const transfer = Math.min(d.amt, c.amt);
      if (transfer >= 1) {
        settlements.push({ from: d.name, to: c.name, twd: transfer });
      }
      d.amt -= transfer;
      c.amt -= transfer;
      if (d.amt < 0.5) i++;
      if (c.amt < 0.5) j++;
    }

    return { totalTwd, totalLocal, balances, settlements };
  }, [expenses, allParticipants, rate, localCurrency]);

  const handleSaveRate = async () => {
    const parsed = parseFloat(rateInput);
    if (!parsed || parsed <= 0) return;
    await onUpdateTripSplitSettings(parsed, members);
  };

  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newMemberName.trim();
    if (!trimmed || members.includes(trimmed)) return;
    await onUpdateTripSplitSettings(rate, [...members, trimmed]);
    setNewMemberName('');
  };

  const handleRemoveMember = async (name: string) => {
    await onUpdateTripSplitSettings(
      rate,
      members.filter((m) => m !== name)
    );
  };

  const openAddExpense = () => {
    setEditing(null);
    setExDate(new Date().toISOString().slice(0, 10));
    setExCategory('美食');
    setExTitle('');
    setExCurrency(localCurrency);
    setExAmount('');
    setExPayer(''); // Deliberately empty — user chooses or types freely!
    setExSplitMode('equal');
    setSelectedSplitters([...allParticipants]);
    setExactMap({});
    setExNote('');
    setModalOpen(true);
  };

  const openEditExpense = (ex: HubTripExpense) => {
    setEditing(ex);
    setExDate(ex.expense_date || new Date().toISOString().slice(0, 10));
    setExCategory(ex.category || '美食');
    setExTitle(ex.title || '');
    setExCurrency(ex.currency || localCurrency);
    setExAmount(String(ex.amount));
    setExPayer(ex.payer || '');
    setExSplitMode(ex.split_mode || 'equal');
    const keys = Object.keys(ex.shares || {});
    setSelectedSplitters(keys.length > 0 ? keys : [...allParticipants]);
    const map: Record<string, string> = {};
    keys.forEach((k) => {
      map[k] = String(ex.shares[k]);
    });
    setExactMap(map);
    setExNote(ex.note || '');
    setModalOpen(true);
  };

  const handleRecordRepayment = async (from: string, to: string, twd: number) => {
    const rounded = Math.round(twd);
    await onSaveExpense(null, {
      expense_date: new Date().toISOString().slice(0, 10),
      category: '還款',
      title: `${from} 結清給 ${to}`,
      currency: 'TWD',
      amount: rounded,
      payer: from,
      split_mode: 'exact',
      shares: { [to]: rounded },
      note: '一鍵結算還款紀錄',
    });
  };

  const handleExportCsv = () => {
    const header = ['日期', '分類', '項目', '幣別', '原幣金額', '約合台幣', '付款人', '分攤方式', '備註'];
    const rows = expenses.map((ex) => [
      ex.expense_date,
      ex.category,
      ex.title,
      ex.currency,
      String(ex.amount),
      String(Math.round(toTwd(ex.amount, ex.currency))),
      ex.payer,
      ex.split_mode === 'equal' ? '平均分攤' : '自訂金額',
      ex.note || '',
    ]);
    const csv =
      '\uFEFF' +
      [header, ...rows]
        .map((r) => r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
        .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${trip.title}-分帳明細.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSubmitExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    const amount = parseFloat(exAmount);
    const payer = exPayer.trim();
    if (!exTitle.trim() || !payer || isNaN(amount) || amount <= 0) return;

    // Ensure payer is also persisted into trip members if new
    if (!members.includes(payer)) {
      await onUpdateTripSplitSettings(rate, [...members, payer]);
    }

    const shares: Record<string, number> = {};
    if (exSplitMode === 'equal') {
      const targets = selectedSplitters.length > 0 ? selectedSplitters : [payer];
      const perPerson = Number((amount / targets.length).toFixed(2));
      targets.forEach((p) => {
        shares[p] = perPerson;
      });
    } else {
      Object.entries(exactMap).forEach(([person, val]) => {
        const num = parseFloat(val);
        if (!isNaN(num) && num > 0) shares[person] = num;
      });
      if (Object.keys(shares).length === 0) shares[payer] = amount;
    }

    setSaving(true);
    try {
      await onSaveExpense(editing, {
        expense_date: exDate,
        category: exCategory,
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

  const modalSplitCandidates = useMemo(() => {
    const set = new Set<string>(allParticipants);
    if (exPayer.trim()) set.add(exPayer.trim());
    return Array.from(set);
  }, [allParticipants, exPayer]);

  return (
    <div className="space-y-5">
      {/* Top Overview + Rate + Members */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base sm:text-lg font-extrabold text-slate-900 flex items-center gap-2">
              <Wallet className="w-5 h-5 text-rose-500" />
              旅伴即時分帳
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              自動換算台幣並計算最簡結算轉帳方式，付款人可隨時自由輸入或修改名字。
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-100 text-slate-700 text-xs font-bold hover:bg-slate-200 transition"
            >
              <Download className="w-3.5 h-3.5" />
              匯出 CSV
            </button>
            <button
              type="button"
              onClick={openAddExpense}
              className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-lg bg-rose-500 text-white text-xs font-bold hover:bg-rose-600 shadow-sm transition"
            >
              <Plus className="w-3.5 h-3.5" />
              記一筆
            </button>
          </div>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
            <div className="text-[11px] font-bold text-slate-500">總花費（約合台幣）</div>
            <div className="text-lg sm:text-xl font-black text-slate-900 mt-0.5">
              NT$ {Math.round(summary.totalTwd).toLocaleString()}
            </div>
          </div>
          {localCurrency !== 'TWD' && (
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
              <div className="text-[11px] font-bold text-slate-500">{localCurrency} 累計支出</div>
              <div className="text-lg sm:text-xl font-black text-sky-700 mt-0.5">
                {localSymbol} {Math.round(summary.totalLocal).toLocaleString()}
              </div>
            </div>
          )}
          <div className="col-span-2 sm:col-span-1 rounded-xl bg-slate-50 border border-slate-200 p-3">
            <div className="text-[11px] font-bold text-slate-500">
              參考匯率（1 {localCurrency} → NT$）
            </div>
            <div className="flex items-center gap-1.5 mt-1">
              <input
                type="number"
                step="0.0001"
                value={rateInput}
                onChange={(e) => setRateInput(e.target.value)}
                className="w-24 px-2 py-1 text-xs font-bold rounded-lg border border-slate-200 bg-white"
              />
              <button
                type="button"
                onClick={handleSaveRate}
                className="px-2.5 py-1 rounded-lg bg-slate-900 text-white text-[11px] font-bold hover:bg-slate-700"
              >
                套用
              </button>
            </div>
          </div>
        </div>

        {/* Members Management */}
        <div className="pt-2 border-t border-slate-100 space-y-2">
          <div className="text-xs font-bold text-slate-700">
            旅伴成員名單（點擊鉛筆可改名並同步更新歷史帳目）
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {members.map((m) =>
              renamingMember === m ? (
                <form
                  key={m}
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const trimmed = renameDraft.trim();
                    if (trimmed && trimmed !== m) {
                      await onRenameMember(m, trimmed);
                    }
                    setRenamingMember(null);
                  }}
                  className="inline-flex items-center gap-1 bg-rose-50 border border-rose-200 rounded-full px-2 py-1"
                >
                  <input
                    type="text"
                    autoFocus
                    value={renameDraft}
                    onChange={(e) => setRenameDraft(e.target.value)}
                    className="w-24 px-1.5 py-0.5 text-xs rounded border border-rose-300 bg-white"
                  />
                  <button
                    type="submit"
                    className="text-[11px] font-bold text-rose-600 px-1.5"
                  >
                    儲存
                  </button>
                  <button
                    type="button"
                    onClick={() => setRenamingMember(null)}
                    className="text-[11px] text-slate-400"
                  >
                    ✕
                  </button>
                </form>
              ) : (
                <span
                  key={m}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100 text-slate-800 text-xs font-bold"
                >
                  <span>{m}</span>
                  <button
                    type="button"
                    onClick={() => {
                      setRenamingMember(m);
                      setRenameDraft(m);
                    }}
                    className="text-slate-400 hover:text-slate-700"
                    title="修改名字"
                  >
                    <Pencil className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRemoveMember(m)}
                    className="text-slate-400 hover:text-rose-600"
                    title="移出常用名單"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              )
            )}

            <form onSubmit={handleAddMember} className="inline-flex items-center gap-1">
              <input
                type="text"
                value={newMemberName}
                onChange={(e) => setNewMemberName(e.target.value)}
                placeholder="新增旅伴名字…"
                className="w-32 px-2.5 py-1 text-xs rounded-full border border-slate-200 focus:outline-none focus:ring-2 focus:ring-rose-500"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-900 text-white text-xs font-bold hover:bg-slate-700"
              >
                <UserPlus className="w-3 h-3" />
                加入
              </button>
            </form>
          </div>
        </div>
      </div>

      {/* Settlement Suggestions */}
      {summary.balances.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-sm space-y-3">
          <h3 className="text-sm font-extrabold text-slate-900">結算建議</h3>
          {summary.settlements.length === 0 ? (
            <div className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-xl px-3.5 py-2.5 font-semibold">
              🎉 目前所有旅伴已結清，沒有未平帳金額！
            </div>
          ) : (
            <div className="space-y-2">
              {summary.settlements.map((s, idx) => (
                <div
                  key={idx}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-rose-50/70 border border-rose-200/80 px-3.5 py-2.5"
                >
                  <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-slate-900">
                    <span className="px-2 py-0.5 rounded-md bg-white text-rose-600">{s.from}</span>
                    <ArrowRight className="w-4 h-4 text-rose-400" />
                    <span className="px-2 py-0.5 rounded-md bg-white text-emerald-700">{s.to}</span>
                    <span className="font-black text-rose-600">
                      NT$ {Math.round(s.twd).toLocaleString()}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRecordRepayment(s.from, s.to, s.twd)}
                    className="px-3 py-1 rounded-lg bg-slate-900 text-white text-xs font-bold hover:bg-slate-700 transition"
                  >
                    標記已還款
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-1">
            {summary.balances.map((b) => (
              <div
                key={b.name}
                className="rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 text-xs"
              >
                <div className="font-extrabold text-slate-800 truncate">{b.name}</div>
                <div
                  className={`font-black mt-0.5 ${
                    b.net >= 0.5
                      ? 'text-emerald-600'
                      : b.net <= -0.5
                      ? 'text-rose-600'
                      : 'text-slate-500'
                  }`}
                >
                  {b.net >= 0.5
                    ? `應收 NT$ ${Math.round(b.net).toLocaleString()}`
                    : b.net <= -0.5
                    ? `應付 NT$ ${Math.round(-b.net).toLocaleString()}`
                    : '已結清'}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Expense List */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-sm space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-extrabold text-slate-900">
            消費明細（{expenses.length} 筆）
          </h3>
        </div>

        {expenses.length === 0 ? (
          <div className="text-center py-8 text-xs text-slate-500 bg-slate-50 rounded-xl border border-dashed border-slate-200">
            還沒有任何分帳紀錄，點擊上方「＋ 記一筆」開始記錄花費！
          </div>
        ) : (
          <div className="space-y-2.5">
            {expenses.map((ex) => {
              const catInfo =
                EXPENSE_CATEGORIES.find((c) => c.id === ex.category) || EXPENSE_CATEGORIES[0];
              const twdVal = Math.round(toTwd(ex.amount, ex.currency));
              const splitters = Object.keys(ex.shares || {});
              return (
                <div
                  key={ex.id}
                  className="rounded-xl border border-slate-200 p-3.5 bg-slate-50/50 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-base">{catInfo.emoji}</span>
                      <span className="text-sm font-extrabold text-slate-900 truncate">
                        {ex.title}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-white border border-slate-200 text-[10px] font-bold text-slate-600 shrink-0">
                        {ex.category}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500 mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <span>{ex.expense_date}</span>
                      <span>
                        · <strong className="text-slate-700">{ex.payer}</strong> 先付
                      </span>
                      {splitters.length > 0 && (
                        <span>· 分攤：{splitters.join('、')}</span>
                      )}
                    </div>
                    {ex.note && <div className="text-[11px] text-slate-500 mt-0.5">{ex.note}</div>}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <div className="text-right">
                      <div className="text-sm font-black text-slate-900">
                        {ex.currency === 'TWD' ? 'NT$' : localSymbol}{' '}
                        {Number(ex.amount).toLocaleString()}
                      </div>
                      {ex.currency !== 'TWD' && (
                        <div className="text-[11px] text-slate-500">
                          ≈ NT$ {twdVal.toLocaleString()}
                        </div>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => openEditExpense(ex)}
                      className="p-1.5 rounded-lg text-slate-400 hover:bg-white hover:text-slate-700 transition"
                      title="編輯帳目"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Add/Edit Expense Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 backdrop-blur-sm p-3 sm:p-4 overflow-y-auto"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-3xl bg-white border border-slate-200 shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
              <h3 className="text-base font-extrabold text-slate-900">
                {editing ? '編輯消費紀錄' : '新增消費紀錄'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-full text-slate-400 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitExpense} className="p-5 space-y-3.5 overflow-y-auto">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">日期</label>
                  <input
                    type="date"
                    value={exDate}
                    onChange={(e) => setExDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">分類</label>
                  <select
                    value={exCategory}
                    onChange={(e) => setExCategory(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200"
                  >
                    {EXPENSE_CATEGORIES.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.emoji} {c.id}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  消費項目 <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={exTitle}
                  onChange={(e) => setExTitle(e.target.value)}
                  placeholder="例如：根室花丸迴轉壽司、AEON 超市採買"
                  className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200"
                />
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">幣別</label>
                  <select
                    value={exCurrency}
                    onChange={(e) => setExCurrency(e.target.value)}
                    className="w-full px-2.5 py-2 text-sm rounded-xl border border-slate-200"
                  >
                    <option value={localCurrency}>
                      {localCurrency} ({localSymbol})
                    </option>
                    {localCurrency !== 'TWD' && <option value="TWD">TWD (NT$)</option>}
                  </select>
                </div>
                <div className="col-span-2">
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    金額 <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="number"
                    required
                    step="0.01"
                    min="0.01"
                    value={exAmount}
                    onChange={(e) => setExAmount(e.target.value)}
                    placeholder="輸入金額"
                    className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200"
                  />
                </div>
              </div>

              {/* Payer — NO default value, user types freely or taps a chip */}
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-700">
                  誰先付的（付款人） <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={exPayer}
                  onChange={(e) => setExPayer(e.target.value)}
                  placeholder="自行輸入付款人名字，或點下方快選"
                  className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-rose-500"
                />
                {allParticipants.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {allParticipants.map((p) => (
                      <button
                        key={p}
                        type="button"
                        onClick={() => {
                          setExPayer(p);
                          if (!selectedSplitters.includes(p)) {
                            setSelectedSplitters((prev) => [...prev, p]);
                          }
                        }}
                        className={`px-2.5 py-1 rounded-full text-xs font-bold transition ${
                          exPayer === p
                            ? 'bg-rose-500 text-white'
                            : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                        }`}
                      >
                        {p}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Split Mode */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-700">分攤方式</label>
                  <div className="inline-flex rounded-lg bg-slate-100 p-0.5 text-xs">
                    <button
                      type="button"
                      onClick={() => setExSplitMode('equal')}
                      className={`px-2.5 py-1 rounded-md font-bold ${
                        exSplitMode === 'equal' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'
                      }`}
                    >
                      平均分攤
                    </button>
                    <button
                      type="button"
                      onClick={() => setExSplitMode('exact')}
                      className={`px-2.5 py-1 rounded-md font-bold ${
                        exSplitMode === 'exact' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'
                      }`}
                    >
                      自訂金額
                    </button>
                  </div>
                </div>

                {modalSplitCandidates.length === 0 ? (
                  <p className="text-[11px] text-slate-500">
                    輸入付款人或先在上方加入旅伴名單後，即可勾選分攤對象。
                  </p>
                ) : exSplitMode === 'equal' ? (
                  <div className="flex flex-wrap gap-1.5">
                    {modalSplitCandidates.map((p) => {
                      const active = selectedSplitters.includes(p);
                      return (
                        <button
                          key={p}
                          type="button"
                          onClick={() =>
                            setSelectedSplitters((prev) =>
                              prev.includes(p) ? prev.filter((x) => x !== p) : [...prev, p]
                            )
                          }
                          className={`px-3 py-1 rounded-full text-xs font-bold border transition ${
                            active
                              ? 'bg-slate-900 text-white border-slate-900'
                              : 'bg-white text-slate-600 border-slate-200'
                          }`}
                        >
                          {active ? '✓ ' : ''}
                          {p}
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <div className="space-y-2">
                    {modalSplitCandidates.map((p) => (
                      <div key={p} className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-700">{p}</span>
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          value={exactMap[p] || ''}
                          onChange={(e) =>
                            setExactMap((prev) => ({ ...prev, [p]: e.target.value }))
                          }
                          placeholder={`0 (${exCurrency})`}
                          className="w-32 px-2.5 py-1 text-xs rounded-lg border border-slate-200"
                        />
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">備註（選填）</label>
                <input
                  type="text"
                  value={exNote}
                  onChange={(e) => setExNote(e.target.value)}
                  placeholder="例如：刷卡免手續費"
                  className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200"
                />
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-slate-200">
                {editing ? (
                  <button
                    type="button"
                    onClick={() => {
                      setModalOpen(false);
                      onRequestDeleteExpense(editing);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold text-rose-600 bg-rose-50 hover:bg-rose-100"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    刪除帳目
                  </button>
                ) : (
                  <div />
                )}
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600"
                  >
                    取消
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-5 py-2 rounded-xl bg-rose-500 text-white text-xs font-bold hover:bg-rose-600 disabled:opacity-60"
                  >
                    {saving ? '儲存中…' : '儲存並同步'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
