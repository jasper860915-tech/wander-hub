import React, { useEffect, useMemo, useState } from 'react';
import { Check, Trash2 } from 'lucide-react';
import type { ChecklistMode, HubTripChecklistItem } from '../types';

interface ChecklistTabProps {
  members: string[];
  checklist: HubTripChecklistItem[];
  onAddChecklist: (text: string, mode: ChecklistMode) => Promise<void> | void;
  onToggleShared: (item: HubTripChecklistItem) => Promise<void> | void;
  onToggleMember: (item: HubTripChecklistItem, member: string) => Promise<void> | void;
  onSwitchMode: (item: HubTripChecklistItem) => Promise<void> | void;
  onDeleteChecklist: (id: string) => Promise<void> | void;
}

export function getChecklistItemMode(item: HubTripChecklistItem): ChecklistMode {
  return item.mode === 'per_person' ? 'per_person' : 'shared';
}

export function isChecklistItemDone(item: HubTripChecklistItem, members: string[]): boolean {
  const mode = getChecklistItemMode(item);
  if (mode === 'shared' || members.length === 0) {
    return Boolean(item.done);
  }
  const checked = Array.isArray(item.checked_by) ? item.checked_by : [];
  return members.every((m) => checked.includes(m));
}

export const ChecklistTab: React.FC<ChecklistTabProps> = ({
  members,
  checklist,
  onAddChecklist,
  onToggleShared,
  onToggleMember,
  onSwitchMode,
  onDeleteChecklist,
}) => {
  const cleanMembers = useMemo(
    () => (members || []).map((m) => m.trim()).filter(Boolean),
    [members]
  );

  const [addMode, setAddMode] = useState<ChecklistMode>(
    cleanMembers.length >= 2 ? 'per_person' : 'shared'
  );
  const [newCheckText, setNewCheckText] = useState('');
  const [activeFilter, setActiveFilter] = useState<string>('all');

  useEffect(() => {
    if (cleanMembers.length < 2 && addMode === 'per_person') {
      setAddMode('shared');
    }
  }, [cleanMembers.length, addMode]);

  useEffect(() => {
    if (activeFilter.startsWith('member:')) {
      const m = activeFilter.slice(7);
      if (!cleanMembers.includes(m)) {
        setActiveFilter('all');
      }
    }
  }, [activeFilter, cleanMembers]);

  const doneCount = useMemo(
    () => checklist.filter((item) => isChecklistItemDone(item, cleanMembers)).length,
    [checklist, cleanMembers]
  );

  const pct = useMemo(
    () => (checklist.length ? Math.round((doneCount / checklist.length) * 100) : 0),
    [checklist.length, doneCount]
  );

  const todoCount = useMemo(
    () => checklist.filter((item) => !isChecklistItemDone(item, cleanMembers)).length,
    [checklist, cleanMembers]
  );

  const filterChips = useMemo(() => {
    const base = [
      { key: 'all', label: '全部', count: checklist.length },
      { key: 'todo', label: '未完成', count: todoCount },
    ];
    if (cleanMembers.length >= 2) {
      cleanMembers.forEach((m) => {
        const count = checklist.filter((item) => {
          if (getChecklistItemMode(item) === 'per_person') {
            const checked = Array.isArray(item.checked_by) ? item.checked_by : [];
            return !checked.includes(m);
          }
          return !item.done;
        }).length;
        base.push({ key: `member:${m}`, label: `${m}未確認`, count });
      });
    }
    return base;
  }, [checklist, todoCount, cleanMembers]);

  const visibleItems = useMemo(() => {
    if (activeFilter === 'all') return checklist;
    if (activeFilter === 'todo') {
      return checklist.filter((item) => !isChecklistItemDone(item, cleanMembers));
    }
    if (activeFilter.startsWith('member:')) {
      const member = activeFilter.slice(7);
      return checklist.filter((item) => {
        if (getChecklistItemMode(item) === 'per_person') {
          const checked = Array.isArray(item.checked_by) ? item.checked_by : [];
          return !checked.includes(member);
        }
        return !item.done;
      });
    }
    return checklist;
  }, [checklist, activeFilter, cleanMembers]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = newCheckText.trim();
    if (!text) return;
    setNewCheckText('');
    await onAddChecklist(text, cleanMembers.length >= 2 ? addMode : 'shared');
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-sm space-y-4">
      {/* Header & Progress */}
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-lg font-bold text-slate-900">行前與現場必備清單</h3>
          <p className="text-xs text-slate-500 mt-0.5">
            {cleanMembers.length >= 2
              ? `旅伴名單連動分帳成員（${cleanMembers.join('、')}），支援各自打勾與即時同步`
              : '已接上雲端後將自動與旅伴即時同步'}
          </p>
        </div>
        <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0 whitespace-nowrap">
          {pct}% ({doneCount}/{checklist.length})
        </span>
      </div>

      <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
        <div
          className="h-full bg-emerald-500 transition-all duration-300"
          style={{ width: `${pct}%` }}
        />
      </div>

      {/* Add Item Box */}
      <div className="bg-slate-50 border border-slate-200 rounded-xl p-2.5 sm:p-3 space-y-2">
        {cleanMembers.length >= 2 && (
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-[11px] font-bold text-slate-500 mr-0.5">類型：</span>
            <button
              type="button"
              onClick={() => setAddMode('per_person')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold border transition ${
                addMode === 'per_person'
                  ? 'bg-sky-600 border-sky-600 text-white shadow-sm'
                  : 'bg-white border-slate-300 text-slate-600 hover:bg-slate-100'
              }`}
            >
              🧳 每人必備（各自打勾）
            </button>
            <button
              type="button"
              onClick={() => setAddMode('shared')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold border transition ${
                addMode === 'shared'
                  ? 'bg-slate-900 border-slate-900 text-white shadow-sm'
                  : 'bg-white border-slate-300 text-slate-600 hover:bg-slate-100'
              }`}
            >
              👥 共同待辦（一人確認）
            </button>
          </div>
        )}

        <form onSubmit={handleSubmit} className="flex items-center gap-2">
          <input
            type="text"
            value={newCheckText}
            onChange={(e) => setNewCheckText(e.target.value)}
            placeholder={
              cleanMembers.length >= 2 && addMode === 'per_person'
                ? '新增每人必備項目（例如：護照、日幣現金、暖暖包）'
                : '新增共同待辦項目（例如：預約餐廳、買車票）'
            }
            className="flex-1 min-w-0 w-full px-3 py-2 text-sm rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-rose-500"
          />
          <button
            type="submit"
            className="px-4 py-2 rounded-xl bg-rose-500 text-white text-sm font-semibold hover:bg-rose-600 transition shrink-0 whitespace-nowrap"
          >
            新增
          </button>
        </form>
      </div>

      {/* Filter Chips */}
      {checklist.length > 0 && (
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {filterChips.map((chip) => {
            const active = activeFilter === chip.key;
            return (
              <button
                key={chip.key}
                type="button"
                onClick={() => setActiveFilter(chip.key)}
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border whitespace-nowrap transition shrink-0 ${
                  active
                    ? 'bg-slate-900 border-slate-900 text-white'
                    : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                }`}
              >
                <span>{chip.label}</span>
                <span className="text-[11px] opacity-80">{chip.count}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Checklist Rows */}
      {visibleItems.length === 0 ? (
        <div className="text-center py-8 text-xs sm:text-sm text-slate-500">
          {checklist.length === 0
            ? '目前還沒有清單項目，從上方新增第一筆吧！'
            : '🎉 這個篩選條件下已經全部完成囉！'}
        </div>
      ) : (
        <ul className="divide-y divide-slate-100">
          {visibleItems.map((item) => {
            const mode = getChecklistItemMode(item);
            const completed = isChecklistItemDone(item, cleanMembers);
            const checkedList = Array.isArray(item.checked_by) ? item.checked_by : [];
            const isPerPersonActive = mode === 'per_person' && cleanMembers.length > 0;

            if (isPerPersonActive) {
              const checkedCount = cleanMembers.filter((m) => checkedList.includes(m)).length;
              const totalM = cleanMembers.length;
              const ratioClass =
                checkedCount === 0
                  ? 'bg-slate-100 text-slate-600 border-slate-200'
                  : checkedCount === totalM
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-amber-50 text-amber-700 border-amber-200';

              return (
                <li
                  key={item.id}
                  className={`py-3 px-1.5 rounded-xl transition flex flex-col gap-2 ${
                    completed ? 'bg-emerald-50/40' : ''
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    <span
                      className={`inline-flex items-center justify-center min-w-[38px] h-[22px] px-1.5 mt-0.5 rounded-full text-[11px] font-extrabold border shrink-0 ${ratioClass}`}
                    >
                      {checkedCount === totalM
                        ? `✓ ${checkedCount}/${totalM}`
                        : `${checkedCount}/${totalM}`}
                    </span>
                    <span
                      className={`flex-1 min-w-0 text-sm leading-relaxed break-words ${
                        completed ? 'line-through text-slate-400' : 'text-slate-800 font-medium'
                      }`}
                    >
                      {item.text}
                    </span>
                    <button
                      type="button"
                      onClick={() => onDeleteChecklist(item.id)}
                      title="刪除項目"
                      aria-label="刪除項目"
                      className="inline-flex items-center justify-center w-7 h-7 -mt-0.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="flex items-center justify-between gap-2 flex-wrap pl-0 sm:pl-[48px]">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {cleanMembers.map((member) => {
                        const isChecked = checkedList.includes(member);
                        return (
                          <button
                            key={member}
                            type="button"
                            onClick={() => onToggleMember(item, member)}
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold border transition select-none ${
                              isChecked
                                ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                                : 'bg-white border-slate-300 text-slate-600 hover:bg-slate-50'
                            }`}
                          >
                            <span
                              className={`w-3.5 h-3.5 rounded-full inline-flex items-center justify-center border ${
                                isChecked
                                  ? 'bg-emerald-500 border-emerald-500 text-white'
                                  : 'border-slate-300'
                              }`}
                            >
                              {isChecked && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                            </span>
                            <span>{member}</span>
                          </button>
                        );
                      })}
                    </div>

                    {cleanMembers.length >= 2 && (
                      <button
                        type="button"
                        onClick={() => onSwitchMode(item)}
                        title="點此切換為「共同待辦」"
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-bold border border-dashed bg-sky-50 border-sky-200 text-sky-700 hover:opacity-85 transition whitespace-nowrap"
                      >
                        🧳 每人 ⇄
                      </button>
                    )}
                  </div>
                </li>
              );
            }

            // Shared single-check mode
            return (
              <li
                key={item.id}
                className={`py-3 px-1.5 rounded-xl transition flex flex-col gap-1.5 ${
                  completed ? 'bg-emerald-50/40' : ''
                }`}
              >
                <div className="flex items-start gap-2.5">
                  <button
                    type="button"
                    onClick={() => onToggleShared(item)}
                    aria-label="確認完成"
                    className={`w-5 h-5 mt-0.5 rounded-md border-2 inline-flex items-center justify-center shrink-0 transition ${
                      completed
                        ? 'bg-blue-600 border-blue-600 text-white'
                        : 'bg-white border-slate-300 hover:border-emerald-500'
                    }`}
                  >
                    {completed && <Check className="w-3 h-3 stroke-[3.2]" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleShared(item)}
                    className={`flex-1 min-w-0 text-left text-sm leading-relaxed break-words ${
                      completed ? 'line-through text-slate-400' : 'text-slate-800 font-medium'
                    }`}
                  >
                    {item.text}
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteChecklist(item.id)}
                    title="刪除項目"
                    aria-label="刪除項目"
                    className="inline-flex items-center justify-center w-7 h-7 -mt-0.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition shrink-0"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                {cleanMembers.length >= 2 && (
                  <div className="flex items-center justify-between gap-2 flex-wrap pl-0 sm:pl-[30px]">
                    <span className="text-[11px] text-slate-400">
                      {completed ? '✓ 已完成共同確認' : '共同待辦・任一人確認即可'}
                    </span>
                    <button
                      type="button"
                      onClick={() => onSwitchMode(item)}
                      title="點此切換為「每人必備」"
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-bold border border-dashed bg-slate-50 border-slate-300 text-slate-500 hover:bg-sky-50 hover:border-sky-200 hover:text-sky-700 transition whitespace-nowrap"
                    >
                      👥 共同 ⇄
                    </button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};
