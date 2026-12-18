import { useState, useEffect } from 'react';
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES } from './utils';
import { getOwnerToken } from '../supabase';

interface Props {
  onAdd: (r: {
    type: 'expense' | 'income';
    amount: number;
    category: string;
    detail?: string;
    is_family_card?: boolean;
  }) => Promise<void>;
}

// 快捷记录：金额 + 分类 + 是否亲属卡，本机持久化（按 owner 隔离）
interface QuickRecord {
  id: string;
  amount: number;
  category: string;
  is_family_card: boolean;
}

function quickKey(): string {
  let owner = '';
  try { owner = getOwnerToken(); } catch { owner = 'anon'; }
  return `finance-quick-records-${owner}`;
}

function loadQuick(): QuickRecord[] {
  try {
    const raw = localStorage.getItem(quickKey());
    const list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list : [];
  } catch { return []; }
}

function saveQuick(list: QuickRecord[]) {
  try { localStorage.setItem(quickKey(), JSON.stringify(list)); } catch {}
}

function makeId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export default function AddPage({ onAdd }: Props) {
  const [type, setType] = useState<'expense' | 'income'>('expense');
  const [amount, setAmount] = useState('');
  const [cat, setCat] = useState('');
  const [detail, setDetail] = useState('');
  const [fc, setFc] = useState(false);
  const [ok, setOk] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // 快捷记录
  const [quickList, setQuickList] = useState<QuickRecord[]>(() => loadQuick());
  const [showQuickModal, setShowQuickModal] = useState(false);
  const [editingQuick, setEditingQuick] = useState<QuickRecord | null>(null);
  const [qAmount, setQAmount] = useState('');
  const [qCat, setQCat] = useState('');
  const [qFc, setQFc] = useState(false);

  useEffect(() => { setQuickList(loadQuick()); }, []);

  const cats = type === 'expense' ? EXPENSE_CATEGORIES : INCOME_CATEGORIES;

  async function submit(familyOverride?: boolean) {
    const n = parseFloat(amount);
    if (!n || n <= 0 || !cat) return;
    if (cat === '其他' && !detail.trim()) return;
    setSubmitting(true);
    await onAdd({
      type,
      amount: n,
      category: cat,
      detail: cat === '其他' ? detail.trim() : (detail.trim() || undefined),
      is_family_card: type === 'expense'
        ? (familyOverride !== undefined ? familyOverride : fc)
        : false,
    });
    setAmount('');
    setCat('');
    setDetail('');
    setFc(false);
    setSubmitting(false);
    setOk(true);
    setTimeout(() => setOk(false), 1200);
  }

  // 点击快捷项：切到支出并填充金额、分类、亲属卡标记
  function applyQuick(q: QuickRecord) {
    setType('expense');
    setAmount(String(q.amount));
    setCat(q.category);
    setFc(q.is_family_card);
    setDetail('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function openNewQuick() {
    setEditingQuick(null);
    setQAmount('');
    setQCat('');
    setQFc(false);
    setShowQuickModal(true);
  }

  function openEditQuick(q: QuickRecord) {
    setEditingQuick(q);
    setQAmount(String(q.amount));
    setQCat(q.category);
    setQFc(q.is_family_card);
    setShowQuickModal(true);
  }

  function saveQuickItem() {
    const n = parseFloat(qAmount);
    if (!n || n <= 0 || !qCat) return;
    const item: QuickRecord = {
      id: editingQuick ? editingQuick.id : makeId(),
      amount: n,
      category: qCat,
      is_family_card: qFc,
    };
    const next = editingQuick
      ? quickList.map(x => x.id === item.id ? item : x)
      : [...quickList, item];
    setQuickList(next);
    saveQuick(next);
    setShowQuickModal(false);
  }

  function deleteQuickItem() {
    if (!editingQuick) return;
    const next = quickList.filter(x => x.id !== editingQuick.id);
    setQuickList(next);
    saveQuick(next);
    setShowQuickModal(false);
  }

  const isValid = amount && cat && (cat !== '其他' || detail.trim());
  const qValid = parseFloat(qAmount) > 0 && !!qCat;

  const formContent = (
    <>
      <div className="segment" style={{ marginBottom: 24, maxWidth: 320 }}>
        <button
          onClick={() => { setType('expense'); setCat(''); }}
          className={type === 'expense' ? 'active' : ''}
          style={{ padding: '12px 16px' }}
        >支出</button>
        <button
          onClick={() => { setType('income'); setCat(''); }}
          className={type === 'income' ? 'active' : ''}
          style={{ padding: '12px 16px' }}
        >收入</button>
      </div>

      {/* 金额输入 + 提交按钮（同一行） */}
      <div className="card" style={{ padding: 24, marginBottom: 20 }}>
        <label className="text-xs font-medium text-gray-500" style={{ display: 'block', marginBottom: 8 }}>
          {type === 'expense' ? '支出金额' : '收入金额'}
        </label>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <span style={{ fontSize: 28, fontWeight: 600, color: '#9ca3af', flexShrink: 0 }}>¥</span>
          <input
            type="number"
            inputMode="decimal"
            placeholder="0.00"
            value={amount}
            onChange={e => setAmount(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter' && isValid && !submitting) submit(); }}
            style={{ flex: 1, fontSize: 36, fontWeight: 700, outline: 'none', background: 'transparent', border: 'none', color: '#1d1d1f', minWidth: 120 }}
            autoFocus
          />
          {type === 'expense' ? (
            <div style={{ display: 'flex', gap: 8, flexShrink: 0 }}>
              {/* 记录支出 */}
              <button
                onClick={() => submit(false)}
                disabled={submitting || !isValid}
                style={{
                  padding: '12px 14px', fontSize: 14, fontWeight: 700, color: '#fff',
                  border: 'none', borderRadius: 12,
                  cursor: !isValid ? 'not-allowed' : 'pointer',
                  background: !isValid ? '#d1d5db' : '#ef4444',
                  boxShadow: isValid ? '0 4px 14px rgba(239,68,68,0.25)' : 'none',
                  transition: 'all 0.15s', whiteSpace: 'nowrap',
                }}
              >{ok ? '✓' : '记录支出'}</button>
              {/* 亲属卡支出 */}
              <button
                onClick={() => submit(true)}
                disabled={submitting || !isValid}
                style={{
                  padding: '12px 14px', fontSize: 14, fontWeight: 700, color: '#fff',
                  border: 'none', borderRadius: 12,
                  cursor: !isValid ? 'not-allowed' : 'pointer',
                  background: !isValid ? '#d1d5db' : '#f59e0b',
                  boxShadow: isValid ? '0 4px 14px rgba(245,158,11,0.28)' : 'none',
                  transition: 'all 0.15s', whiteSpace: 'nowrap',
                }}
              >{ok ? '✓' : '亲属卡支出'}</button>
            </div>
          ) : (
            <button
              onClick={() => submit()}
              disabled={submitting || !isValid}
              style={{
                flexShrink: 0, padding: '14px 20px', fontSize: 16, fontWeight: 700,
                color: '#fff', border: 'none', borderRadius: 14,
                cursor: !isValid ? 'not-allowed' : 'pointer',
                background: !isValid ? '#d1d5db' : '#22c55e',
                boxShadow: isValid ? '0 4px 14px rgba(34,197,94,0.25)' : 'none',
                transition: 'all 0.15s', whiteSpace: 'nowrap',
              }}
            >{ok ? '✓' : '记录收入'}</button>
          )}
        </div>
      </div>

      {/* 快捷记录：位于金额与分类之间 */}
      <div className="card" style={{ padding: 24, marginBottom: 20 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: quickList.length ? 12 : 0 }}>
          <label className="text-xs font-medium text-gray-500">快捷记录</label>
          <button
            onClick={openNewQuick}
            title="新增快捷记录"
            style={{
              width: 30, height: 30, borderRadius: 10, border: '1px solid #e5e7eb',
              background: '#f9fafb', color: '#3b82f6', fontSize: 22, lineHeight: '26px',
              cursor: 'pointer', fontWeight: 500,
            }}
          >+</button>
        </div>
        {quickList.length > 0 ? (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
            {quickList.map(q => (
              <div key={q.id} style={{ position: 'relative' }}>
                <button
                  onClick={() => applyQuick(q)}
                  style={{
                    padding: '10px 30px 10px 14px', borderRadius: 12, textAlign: 'left',
                    border: q.is_family_card ? '1.5px solid #fcd34d' : '1.5px solid #fca5a5',
                    background: q.is_family_card ? '#fffbeb' : '#fef2f2',
                    cursor: 'pointer', transition: 'all 0.15s',
                  }}
                >
                  <div style={{ fontSize: 15, fontWeight: 700, color: q.is_family_card ? '#b45309' : '#dc2626' }}>
                    ¥{q.amount}
                  </div>
                  <div style={{ fontSize: 11, color: '#6b7280', marginTop: 2 }}>
                    {q.category}{q.is_family_card ? ' · 亲属卡' : ''}
                  </div>
                </button>
                {/* 编辑入口 */}
                <button
                  onClick={(e) => { e.stopPropagation(); openEditQuick(q); }}
                  title="编辑 / 删除"
                  style={{
                    position: 'absolute', top: 4, right: 4, width: 22, height: 22,
                    borderRadius: 6, border: 'none', background: 'transparent',
                    color: '#9ca3af', fontSize: 13, cursor: 'pointer', lineHeight: '22px',
                  }}
                >✎</button>
              </div>
            ))}
          </div>
        ) : (
          <div style={{ fontSize: 12, color: '#9ca3af', padding: '4px 0' }}>
            点击右上角 + 添加常用金额、分类，以后一键填充
          </div>
        )}
      </div>

      {/* 分类选择 */}
      <div className="card" style={{ padding: 32, marginBottom: 20 }}>
        <label className="text-xs font-medium text-gray-500" style={{ display: 'block', marginBottom: 12 }}>选择分类</label>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(100px, 1fr))', gap: 10 }}>
          {cats.map(c => {
            const selected = cat === c;
            const isExpense = type === 'expense';
            return (
              <button
                key={c}
                onClick={() => setCat(c)}
                style={{
                  padding: '14px 8px',
                  borderRadius: 14,
                  fontSize: 14,
                  fontWeight: 500,
                  border: selected
                    ? (isExpense ? '1.5px solid #fca5a5' : '1.5px solid #86efac')
                    : '1.5px solid transparent',
                  background: selected
                    ? (isExpense ? '#fef2f2' : '#f0fdf4')
                    : '#f9fafb',
                  color: selected
                    ? (isExpense ? '#dc2626' : '#16a34a')
                    : '#4b5563',
                  cursor: 'pointer',
                  transition: 'all 0.15s',
                  boxShadow: selected ? '0 1px 3px rgba(0,0,0,0.06)' : 'none',
                }}
              >
                {c}
              </button>
            );
          })}
        </div>
      </div>

      {/* 其他说明 */}
      {cat === '其他' && (
        <div className="card scale-in" style={{ padding: 32, marginBottom: 20 }}>
          <label className="text-xs font-medium text-gray-500" style={{ display: 'block', marginBottom: 8 }}>详细说明</label>
          <input
            type="text"
            placeholder="请说明具体内容..."
            value={detail}
            onChange={e => setDetail(e.target.value)}
            className="input-apple"
            style={{ width: '100%', padding: '14px 16px', fontSize: 15 }}
            autoFocus
          />
        </div>
      )}
    </>
  );

  return (
    <div className="page-enter p-4 md:p-8">
      {/* 手机端：单列 */}
      <div className="md:hidden pb-24">
        {formContent}
      </div>

      {/* 桌面端：左右分栏 */}
      <div className="hidden md:flex gap-8" style={{ maxWidth: 1100 }}>
        {/* 左侧：表单 */}
        <div style={{ flex: '0 0 480px' }}>
          {formContent}
        </div>
        {/* 右侧：提示信息 */}
        <div style={{ flex: 1, paddingTop: 0 }}>
          <div className="card" style={{ padding: 32 }}>
            <h3 style={{ fontSize: 16, fontWeight: 600, marginBottom: 16 }}>💡 记录说明</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <TipItem icon="⚡" title="快捷记录" desc="点 + 添加常用金额与分类，之后点一下即可自动填充；点卡片右上角 ✎ 可编辑或删除" />
              <TipItem icon="💳" title="亲属卡支出" desc="支出时点橙色「亲属卡支出」按钮，直接标记为亲属卡消费" />
              <TipItem icon="📊" title="分类统计" desc="在「统计」页面可按分类查看环比和同比变化" />
              <TipItem icon="📋" title="查看明细" desc="在「明细」页面可按日期筛选、导出 CSV/JSON" />
            </div>
          </div>
        </div>
      </div>

      {/* 快捷记录：新增 / 编辑弹窗 */}
      {showQuickModal && (
        <div
          onClick={() => setShowQuickModal(false)}
          style={{
            position: 'fixed', inset: 0, zIndex: 10000, background: 'rgba(0,0,0,0.4)',
            display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20,
          }}
        >
          <div
            onClick={e => e.stopPropagation()}
            className="card scale-in"
            style={{ width: '100%', maxWidth: 380, padding: 24 }}
          >
            <h3 style={{ fontSize: 17, fontWeight: 700, marginBottom: 20 }}>
              {editingQuick ? '编辑快捷记录' : '新增快捷记录'}
            </h3>

            <label className="text-xs font-medium text-gray-500" style={{ display: 'block', marginBottom: 8 }}>金额</label>
            <input
              type="number"
              inputMode="decimal"
              placeholder="0.00"
              value={qAmount}
              onChange={e => setQAmount(e.target.value)}
              autoFocus
              style={{ width: '100%', padding: '12px 14px', fontSize: 18, marginBottom: 18,
                border: '1px solid #e5e7eb', borderRadius: 12, outline: 'none', color: '#1d1d1f' }}
            />

            <label className="text-xs font-medium text-gray-500" style={{ display: 'block', marginBottom: 8 }}>分类</label>
            <select
              value={qCat}
              onChange={e => setQCat(e.target.value)}
              style={{ width: '100%', padding: '12px 14px', fontSize: 15, marginBottom: 18,
                border: '1px solid #e5e7eb', borderRadius: 12, outline: 'none', background: '#fff', color: '#1d1d1f' }}
            >
              <option value="">请选择分类</option>
              {EXPENSE_CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
            </select>

            <label style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer', marginBottom: 22 }}>
              <input type="checkbox" checked={qFc} onChange={e => setQFc(e.target.checked)}
                style={{ width: 18, height: 18, accentColor: '#f59e0b' }} />
              <span style={{ fontSize: 14, color: '#374151' }}>标记为亲属卡消费</span>
            </label>

            <div style={{ display: 'flex', gap: 10 }}>
              <button
                onClick={saveQuickItem}
                disabled={!qValid}
                style={{ flex: 1, padding: '12px', fontSize: 15, fontWeight: 700, color: '#fff',
                  border: 'none', borderRadius: 12, cursor: qValid ? 'pointer' : 'not-allowed',
                  background: qValid ? '#3b82f6' : '#d1d5db' }}
              >保存</button>
              {editingQuick && (
                <button
                  onClick={deleteQuickItem}
                  style={{ padding: '12px 18px', fontSize: 15, fontWeight: 700, color: '#dc2626',
                    border: '1px solid #fecaca', borderRadius: 12, cursor: 'pointer', background: '#fff' }}
                >删除</button>
              )}
              <button
                onClick={() => setShowQuickModal(false)}
                style={{ padding: '12px 18px', fontSize: 15, color: '#6b7280',
                  border: '1px solid #e5e7eb', borderRadius: 12, cursor: 'pointer', background: '#fff' }}
              >取消</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function TipItem({ icon, title, desc }: { icon: string; title: string; desc: string }) {
  return (
    <div style={{ display: 'flex', gap: 12 }}>
      <span style={{ fontSize: 20 }}>{icon}</span>
      <div>
        <div style={{ fontSize: 14, fontWeight: 600, color: '#1d1d1f', marginBottom: 2 }}>{title}</div>
        <div style={{ fontSize: 13, color: '#6b7280', lineHeight: 1.5 }}>{desc}</div>
      </div>
    </div>
  );
}
