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
  repaid?: boolean;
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
  onToggleExpenseRepaid: (expense: HubTripExpense) => Promise<void>;
  onRequestDeleteExpense: (expense: HubTripExpense) => void;
}

type CurrencyScope = 'ALL' | 'LOCAL' | 'TWD';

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

function buildTransfers(nets: { name: string; net: number }[]) {
  const debtors = nets
    .filter((n) => n.net < -1)
    .map((n) => ({ name: n.name, amt: -n.net }))
    .sort((a, b) => b.amt - a.amt);
  const creditors = nets
    .filter((n) => n.net > 1)
    .map((n) => ({ name: n.name, amt: n.net }))
    .sort((a, b) => b.amt - a.amt);

  const transfers: { from: string; to: string; amt: number }[] = [];
  let i = 0;
  let j = 0;
  while (i < debtors.length && j < creditors.length) {
    const d = debtors[i];
    const c = creditors[j];
    const t = Math.min(d.amt, c.amt);
    if (t >= 1) {
      transfers.push({ from: d.name, to: c.name, amt: t });
    }
    d.amt -= t;
    c.amt -= t;
    if (d.amt < 1) i++;
    if (c.amt < 1) j++;
  }
  return transfers;
}

export const SplitTab: React.FC<SplitTabProps> = ({
  trip,
  days,
  expenses,
  onUpdateTripSplitSettings,
  onRenameMember,
  onSaveExpense,
  onToggleExpenseRepaid,
  onRequestDeleteExpense,
}) => {
  const localCurrency = trip.currency || 'JPY';
  const localSymbol = trip.currency_symbol || '¥';
  const hasForeignCurrency = localCurrency !== 'TWD';
  const rate = trip.exchange_rate || 0.215;
  const members = Array.isArray(trip.members) ? trip.members : [];

  const [currencyTab, setCurrencyTab] = useState<CurrencyScope>('ALL');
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

  // Settings modal state
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsRate, setSettingsRate] = useState(String(rate));
  const [settingsRows, setSettingsRows] = useState<{ orig: string; current: string }[]>([]);
  const [settingsNewMember, setSettingsNewMember] = useState('');
  const [savingSettings, setSavingSettings] = useState(false);

  const fmtTwd = (n: number) => `NT$${Math.round(n || 0).toLocaleString('zh-TW')}`;
  const fmtLocal = (n: number) => `${localSymbol}${Math.round(n || 0).toLocaleString('zh-TW')}`;
  const fmtScope = (n: number, scope: CurrencyScope) =>
    scope === 'LOCAL' ? fmtLocal(n) : fmtTwd(n);
  const toTwd = (amount: number, currency: string) =>
    currency === 'TWD' ? amount : amount * rate;

  const localCurrencyName =
    localCurrency === 'JPY'
      ? '日幣'
      : localCurrency === 'KRW'
      ? '韓元'
      : localCurrency === 'USD'
      ? '美金'
      : localCurrency === 'EUR'
      ? '歐元'
      : localCurrency === 'THB'
      ? '泰銖'
      : localCurrency;

  const knownMembers = useMemo(() => {
    const set = new Set<string>(members);
    expenses.forEach((ex) => {
      if (ex.payer) set.add(ex.payer);
      Object.keys(ex.shares || {}).forEach((k) => set.add(k));
    });
    return Array.from(set);
  }, [members, expenses]);

  // Compute balances separately for LOCAL, TWD, and ALL (combined in TWD)
  const analytics = useMemo(() => {
    const computeSingle = (targetCurrency: string) => {
      const list = expenses.filter((e) => e.currency === targetCurrency);
      let spend = 0;
      const paid: Record<string, number> = {};
      const owed: Record<string, number> = {};
      knownMembers.forEach((m) => {
        paid[m] = 0;
        owed[m] = 0;
      });

      list.forEach((ex) => {
        const catKey = normalizeExpenseCat(ex.category);
        if (catKey !== 'settle') spend += ex.amount;
        if (ex.repaid) return; // Marked repaid on the spot -> excluded from pending balance
        paid[ex.payer] = (paid[ex.payer] || 0) + ex.amount;
        const entries = Object.entries(ex.shares || {}).filter(([, v]) => Number(v) > 0);
        if (entries.length > 0) {
          entries.forEach(([k, v]) => {
            owed[k] = (owed[k] || 0) + Number(v);
          });
        } else {
          owed[ex.payer] = (owed[ex.payer] || 0) + ex.amount;
        }
      });

      const nets = knownMembers.map((name) => ({
        name,
        paid: paid[name] || 0,
        owed: owed[name] || 0,
        net: (paid[name] || 0) - (owed[name] || 0),
      }));
      return { list, spend, nets, transfers: buildTransfers(nets) };
    };

    const localData = computeSingle(localCurrency);
    const twdData = computeSingle('TWD');

    // Combined ALL (converted to TWD)
    let allSpendTwd = 0;
    const paidTwd: Record<string, number> = {};
    const owedTwd: Record<string, number> = {};
    knownMembers.forEach((m) => {
      paidTwd[m] = 0;
      owedTwd[m] = 0;
    });

    expenses.forEach((ex) => {
      const catKey = normalizeExpenseCat(ex.category);
      const twdVal = toTwd(ex.amount, ex.currency);
      if (catKey !== 'settle') allSpendTwd += twdVal;
      if (ex.repaid) return;
      paidTwd[ex.payer] = (paidTwd[ex.payer] || 0) + twdVal;
      const entries = Object.entries(ex.shares || {}).filter(([, v]) => Number(v) > 0);
      if (entries.length > 0) {
        entries.forEach(([k, v]) => {
          owedTwd[k] = (owedTwd[k] || 0) + toTwd(Number(v), ex.currency);
        });
      } else {
        owedTwd[ex.payer] = (owedTwd[ex.payer] || 0) + twdVal;
      }
    });

    const allNets = knownMembers.map((name) => ({
      name,
      paid: paidTwd[name] || 0,
      owed: owedTwd[name] || 0,
      net: (paidTwd[name] || 0) - (owedTwd[name] || 0),
    }));

    const allData = {
      list: expenses,
      spend: allSpendTwd,
      nets: allNets,
      transfers: buildTransfers(allNets),
    };

    return { localData, twdData, allData };
  }, [expenses, knownMembers, localCurrency, rate]);

  const activeScope: CurrencyScope = hasForeignCurrency ? currencyTab : 'ALL';
  const activeSummary =
    activeScope === 'LOCAL'
      ? analytics.localData
      : activeScope === 'TWD'
      ? analytics.twdData
      : analytics.allData;

  const filteredExpenses = useMemo(() => {
    return activeSummary.list.filter((e) => {
      if (splitCat === 'all') return true;
      return normalizeExpenseCat(e.category) === splitCat;
    });
  }, [activeSummary.list, splitCat]);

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
    setExCurrency(activeScope === 'TWD' ? 'TWD' : localCurrency);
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

  const handleOneClickSettle = async (from: string, to: string, amt: number) => {
    if (activeScope === 'LOCAL') {
      const rounded = Math.round(amt);
      await onSaveExpense(null, {
        expense_date: '結算',
        category: 'settle',
        title: `${from} 還款給 ${to}（${localCurrencyName}）`,
        currency: localCurrency,
        amount: rounded,
        payer: from,
        split_mode: 'exact',
        shares: { [to]: rounded },
        note: `一鍵還款（${localCurrency}）`,
        repaid: false,
      });
      return;
    }

    if (activeScope === 'TWD') {
      const rounded = Math.round(amt);
      await onSaveExpense(null, {
        expense_date: '結算',
        category: 'settle',
        title: `${from} 還款給 ${to}（台幣）`,
        currency: 'TWD',
        amount: rounded,
        payer: from,
        split_mode: 'exact',
        shares: { [to]: rounded },
        note: '一鍵還款（TWD）',
        repaid: false,
      });
      return;
    }

    // In ALL (combined) mode: settle each non-zero currency cleanly if both exist, or single TWD settle
    const localTrs = analytics.localData.transfers;
    const twdTrs = analytics.twdData.transfers;
    if (hasForeignCurrency && localTrs.length > 0 && twdTrs.length > 0) {
      for (const tr of localTrs) {
        const rounded = Math.round(tr.amt);
        await onSaveExpense(null, {
          expense_date: '結算',
          category: 'settle',
          title: `${tr.from} 合併結清給 ${tr.to}（${localCurrencyName}部分）`,
          currency: localCurrency,
          amount: rounded,
          payer: tr.from,
          split_mode: 'exact',
          shares: { [tr.to]: rounded },
          note: '全部合併一鍵還款',
          repaid: false,
        });
      }
      for (const tr of twdTrs) {
        const rounded = Math.round(tr.amt);
        await onSaveExpense(null, {
          expense_date: '結算',
          category: 'settle',
          title: `${tr.from} 合併結清給 ${tr.to}（台幣部分）`,
          currency: 'TWD',
          amount: rounded,
          payer: tr.from,
          split_mode: 'exact',
          shares: { [tr.to]: rounded },
          note: '全部合併一鍵還款',
          repaid: false,
        });
      }
    } else if (hasForeignCurrency && localTrs.length > 0 && twdTrs.length === 0) {
      for (const tr of localTrs) {
        const rounded = Math.round(tr.amt);
        await onSaveExpense(null, {
          expense_date: '結算',
          category: 'settle',
          title: `${tr.from} 還款給 ${tr.to}（${localCurrencyName}）`,
          currency: localCurrency,
          amount: rounded,
          payer: tr.from,
          split_mode: 'exact',
          shares: { [tr.to]: rounded },
          note: '一鍵還款',
          repaid: false,
        });
      }
    } else {
      const rounded = Math.round(amt);
      await onSaveExpense(null, {
        expense_date: '結算',
        category: 'settle',
        title: `${from} 還款給 ${to}`,
        currency: 'TWD',
        amount: rounded,
        payer: from,
        split_mode: 'exact',
        shares: { [to]: rounded },
        note: '一鍵還款',
        repaid: false,
      });
    }
  };

  const handleExportCsv = () => {
    const rows = [
      [
        '日期',
        '分類',
        '消費項目',
        '幣別',
        '原幣金額',
        '約合台幣',
        '付款人',
        '分攤明細',
        '單筆已還款',
        '備註',
      ],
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
        ex.repaid ? '已還款' : '未還款',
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
        repaid: editing ? Boolean(editing.repaid) : false,
      });
      setModalOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const parsedExAmt = parseFloat(exAmount) || 0;
  const convertedHint =
    parsedExAmt > 0 && hasForeignCurrency
      ? exCurrency === 'TWD'
        ? `（約 ${fmtLocal(parsedExAmt / rate)}）`
        : `（約 ${fmtTwd(parsedExAmt * rate)}）`
      : '';

  const heroGradient =
    activeScope === 'TWD'
      ? 'from-rose-600 to-rose-700'
      : 'from-sky-600 to-blue-700';

  const settleBoxClasses =
    activeScope === 'TWD'
      ? 'bg-rose-50 border-rose-200'
      : 'bg-sky-50 border-sky-200';

  const settleHeadingText =
    activeScope === 'LOCAL'
      ? `💴 ${localCurrencyName}結算建議（僅計算${localCurrencyName}消費）`
      : activeScope === 'TWD'
      ? '💵 台幣結算建議（僅計算台幣消費）'
      : '💸 合併結算建議（誰該給誰多少錢）';

  const settleRightHint =
    activeScope === 'LOCAL'
      ? `${localCurrency} 直接還款`
      : activeScope === 'TWD'
      ? '台幣直接還款'
      : '雙幣換算加總';

  return (
    <div className="space-y-5">
      {/* Top Overview Card */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-2.5">
          <div>
            <h2 className="text-base sm:text-lg font-extrabold text-slate-900">
              旅遊分帳本（Lightsplit 風格）
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              可分開查看{localCurrencyName}／台幣各自結算，或在「全部」直接查看合併加總，單筆已還零錢也可直接勾選扣除。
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

        {/* 3-Way Currency Segmented Switcher: 全部 / 日幣 / 台幣 */}
        {hasForeignCurrency && (
          <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-slate-100 border border-slate-200">
            <button
              type="button"
              onClick={() => setCurrencyTab('ALL')}
              className={`py-2 px-2 rounded-lg text-xs font-extrabold transition flex items-center justify-center gap-1 whitespace-nowrap ${
                activeScope === 'ALL'
                  ? 'bg-slate-900 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <span>🌐 全部</span>
              <span
                className={`px-1.5 py-0.5 rounded-full text-[10px] ${
                  activeScope === 'ALL' ? 'bg-white/20 text-white' : 'bg-slate-200/80 text-slate-600'
                }`}
              >
                {expenses.length}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setCurrencyTab('LOCAL')}
              className={`py-2 px-2 rounded-lg text-xs font-extrabold transition flex items-center justify-center gap-1 whitespace-nowrap ${
                activeScope === 'LOCAL'
                  ? 'bg-white text-sky-700 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <span>💴 {localCurrencyName}</span>
              <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-slate-200/70 text-slate-600">
                {analytics.localData.list.length}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setCurrencyTab('TWD')}
              className={`py-2 px-2 rounded-lg text-xs font-extrabold transition flex items-center justify-center gap-1 whitespace-nowrap ${
                activeScope === 'TWD'
                  ? 'bg-white text-rose-600 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <span>💵 台幣</span>
              <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-slate-200/70 text-slate-600">
                {analytics.twdData.list.length}
              </span>
            </button>
          </div>
        )}

        {/* KPI Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
          <div
            className={`rounded-xl bg-gradient-to-br ${heroGradient} text-white p-3.5 shadow-xs col-span-2 sm:col-span-1`}
          >
            <span className="text-[11px] text-white/85 block">
              {activeScope === 'LOCAL'
                ? `${localCurrencyName}總花費（${localCurrency}）`
                : activeScope === 'TWD'
                ? '台幣總花費（TWD）'
                : '旅途總花費（雙幣換算台幣）'}
            </span>
            <p className="text-xl font-extrabold mt-0.5 tabular-nums">
              {fmtScope(activeSummary.spend, activeScope)}
            </p>
            {hasForeignCurrency && (
              <p className="text-[11px] text-white/90 mt-0.5 tabular-nums">
                {activeScope === 'LOCAL'
                  ? `約 ${fmtTwd(activeSummary.spend * rate)}`
                  : activeScope === 'TWD'
                  ? `約 ${fmtLocal(activeSummary.spend / rate)}`
                  : `台幣 ${fmtTwd(analytics.twdData.spend)} ＋ ${localCurrencyName} ${fmtLocal(
                      analytics.localData.spend
                    )}`}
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
            <span className="text-[11px] text-slate-500 block">
              {activeScope === 'LOCAL'
                ? `${localCurrencyName}筆數`
                : activeScope === 'TWD'
                ? '台幣筆數'
                : '已記錄筆數'}
            </span>
            <p className="text-sm sm:text-base font-extrabold text-slate-900 mt-0.5 tabular-nums">
              {activeSummary.list.length} 筆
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

        {/* Settlement Suggestions (Single clean row with right-aligned "一鍵還款" button!) */}
        <div className={`rounded-xl border p-3.5 space-y-2.5 ${settleBoxClasses}`}>
          <div className="flex items-center justify-between gap-2">
            <h3
              className={`text-xs font-extrabold ${
                activeScope === 'TWD' ? 'text-rose-900' : 'text-sky-950'
              }`}
            >
              {settleHeadingText}
            </h3>
            <span
              className={`text-[11px] font-medium shrink-0 ${
                activeScope === 'TWD' ? 'text-rose-700' : 'text-sky-700'
              }`}
            >
              {settleRightHint}
            </span>
          </div>

          <div className="space-y-2">
            {activeSummary.list.length === 0 ? (
              <div className="rounded-lg bg-white border border-slate-200/80 px-3 py-2.5 text-xs text-slate-600">
                尚無消費紀錄，點擊右上角「＋ 記一筆」即可開始分帳（付款人可自行輸入任意名字）。
              </div>
            ) : activeSummary.transfers.length === 0 ? (
              <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs font-bold text-emerald-700">
                ✓ 目前{activeScope === 'LOCAL' ? localCurrencyName : activeScope === 'TWD' ? '台幣' : '所有'}帳目已完全結清！
              </div>
            ) : (
              activeSummary.transfers.map((tr, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between gap-2.5 bg-white rounded-xl border border-slate-200/90 px-3 py-2.5"
                >
                  <div className="text-xs min-w-0 flex-1">
                    <div className="truncate">
                      <span className="font-extrabold text-slate-900">{tr.from}</span>
                      <span className="text-slate-400 mx-1">→ 應付給 →</span>
                      <span className="font-extrabold text-sky-700">{tr.to}</span>
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-baseline gap-x-1.5">
                      <span className="font-extrabold text-sm sm:text-base text-rose-600 tabular-nums">
                        {fmtScope(tr.amt, activeScope)}
                      </span>
                      {hasForeignCurrency && (
                        <span className="text-[11px] font-semibold text-slate-500 tabular-nums whitespace-nowrap">
                          （約{' '}
                          {activeScope === 'LOCAL'
                            ? fmtTwd(tr.amt * rate)
                            : fmtLocal(tr.amt / rate)}
                          ）
                        </span>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleOneClickSettle(tr.from, tr.to, tr.amt)}
                    className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 transition whitespace-nowrap shrink-0"
                  >
                    一鍵還款
                  </button>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Member Breakdown */}
        {activeSummary.nets.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {activeSummary.nets.map((n) => (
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
                      ? '+' + fmtScope(n.net, activeScope)
                      : n.net < -1
                      ? '-' + fmtScope(-n.net, activeScope)
                      : '已平'}
                  </span>
                </div>
                <div className="text-slate-500 tabular-nums">
                  未結先付 {fmtScope(n.paid, activeScope)} · 應分攤 {fmtScope(n.owed, activeScope)}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Expense List Card (Category Filter Bar + Per-Item 已還款 Toggle) */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-extrabold text-slate-900">
            {activeScope === 'LOCAL'
              ? `${localCurrencyName}消費明細`
              : activeScope === 'TWD'
              ? '台幣消費明細'
              : '消費明細'}
          </h3>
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
              目前還沒有符合條件的消費明細，點擊上方「＋ 記一筆」開始記錄！
            </div>
          ) : (
            filteredExpenses.map((ex) => {
              const catKey = normalizeExpenseCat(ex.category);
              const meta = EXPENSE_CAT_META[catKey] || EXPENSE_CAT_META.other;
              const twd = toTwd(ex.amount, ex.currency);
              const isSettle = catKey === 'settle';
              const isRepaid = Boolean(ex.repaid);
              const shareSummary = Object.entries(ex.shares || {})
                .filter(([, v]) => Number(v) > 0)
                .map(([k, v]) => `${k} ${ex.currency === 'TWD' ? fmtTwd(v) : fmtLocal(v)}`)
                .join(' · ');

              return (
                <div
                  key={ex.id}
                  className={`py-3 flex items-start justify-between gap-2.5 transition ${
                    isRepaid ? 'bg-emerald-50/40 -mx-2 px-2 rounded-xl' : ''
                  }`}
                >
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-sky-50 text-sky-700 border border-sky-200">
                        {ex.expense_date || ''}
                      </span>
                      {hasForeignCurrency && (
                        <span
                          className={`px-1.5 py-0.5 rounded-md text-[10px] font-bold ${
                            ex.currency === 'TWD'
                              ? 'bg-rose-50 text-rose-600'
                              : 'bg-blue-50 text-blue-700'
                          }`}
                        >
                          {ex.currency}
                        </span>
                      )}
                      <span className="text-xs font-semibold text-slate-600">
                        {meta.icon} {meta.label}
                      </span>
                      <span className="text-xs text-slate-500">· {ex.payer} 先付</span>
                    </div>
                    <p
                      className={`text-sm font-bold ${
                        isRepaid ? 'text-slate-500 line-through' : 'text-slate-900'
                      }`}
                    >
                      {ex.title}
                    </p>
                    <p className="text-xs text-slate-500 leading-relaxed">
                      {shareSummary}
                      {ex.note ? ` ｜ ${ex.note}` : ''}
                    </p>
                  </div>

                  <div className="text-right shrink-0 flex flex-col items-end gap-1.5">
                    <div className="flex items-center gap-2">
                      <div>
                        <p className="text-sm font-extrabold text-slate-900 tabular-nums">
                          {ex.currency === 'TWD' ? fmtTwd(ex.amount) : fmtLocal(ex.amount)}
                        </p>
                        {ex.currency !== 'TWD' && (
                          <p className="text-[11px] text-slate-500 tabular-nums">
                            ≈ {fmtTwd(twd)}
                          </p>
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

                    {!isSettle && (
                      <button
                        type="button"
                        onClick={() => onToggleExpenseRepaid(ex)}
                        className={`px-2 py-0.5 rounded-lg text-[11px] font-bold border transition whitespace-nowrap ${
                          isRepaid
                            ? 'bg-emerald-600 text-white border-emerald-600 hover:bg-emerald-700'
                            : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        {isRepaid ? '✓ 已還款' : '○ 標記已還款'}
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Add / Edit Expense Modal */}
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
                    {hasForeignCurrency && <option value="TWD">TWD NT$</option>}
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

      {/* Split Settings Modal */}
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
