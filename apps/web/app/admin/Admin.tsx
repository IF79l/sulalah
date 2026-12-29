'use client';

import { paidPlanIds, launchPlanPrices, validVatNumber, type PlanId } from '@sulalah/domain';
import { Button, Chip, Field, Icon, Logo, Medallion, buttonClass, cn, latinDigits } from '@sulalah/ui';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { Panel, Tabs, Toast } from '@/components/AppShell';
import {
  demoInvoices,
  demoPayments,
  demoSeller,
  demoSetPrices,
  demoSetSeller,
  demoView,
} from '@/lib/billing/demo';
import { cycleName, day, riyals, statusName } from '@/lib/billing/format';
import type { AdminAction, AdminBilling } from '@/lib/billing/types';
import { TREE_ID, myName, newId, num, planName, update, useDemo } from '@/lib/demo-store';

/**
 * The platform owner's desk: plan requests, subscriptions, payments, invoices, prices and the
 * seller printed on invoices, and what login codes cost. It holds only what the database
 * holds. A tree here is its id, owner and plan, never its names, which stay encrypted with
 * the family.
 */

type Tab = 'requests' | 'subscriptions' | 'payments' | 'invoices' | 'prices' | 'codes' | 'keys' | 'users';

// The sample platform's other families, so the desk has something to show without accounts.
const others: AdminBilling['subscriptions'] = [
  {
    treeId: 'al-abdulaziz',
    owner: 'سلطان بن عبدالعزيز',
    plan: 'tribe',
    cycle: 'annual',
    status: 'active',
    provider: 'sandbox',
    periodEnd: '2027-06-02T09:00:00Z',
    cancelAtPeriodEnd: false,
    scheduledPlan: null,
  },
  {
    treeId: 'al-otaibi-23',
    owner: 'نايف بن مطلق',
    plan: 'extended',
    cycle: 'monthly',
    status: 'past_due',
    provider: 'sandbox',
    periodEnd: '2026-10-22T09:00:00Z',
    cancelAtPeriodEnd: false,
    scheduledPlan: null,
  },
  {
    treeId: 'bani-khalid',
    owner: 'تركي بن خالد',
    plan: 'family',
    cycle: 'monthly',
    status: 'active',
    provider: 'manual',
    periodEnd: null,
    cancelAtPeriodEnd: false,
    scheduledPlan: null,
  },
];

const users = [
  { name: 'فيصل بن خالد', phone: '55 •••• 567', trees: 1, joined: 'أكتوبر 2026', role: 'مالك' },
  { name: 'سالم بن متروك', phone: '50 •••• 214', trees: 1, joined: 'أكتوبر 2026', role: 'مدقق' },
  { name: 'تركي بن خالد', phone: '53 •••• 880', trees: 2, joined: 'سبتمبر 2026', role: 'مالك' },
  {
    name: 'سلطان بن عبدالعزيز',
    phone: '56 •••• 031',
    trees: 1,
    joined: 'سبتمبر 2026',
    role: 'مالك',
  },
  { name: 'ماجد بن سالم', phone: '54 •••• 772', trees: 1, joined: 'أكتوبر 2026', role: 'مساهم' },
];

/** Extensions made on the sample desk, kept while the page is open. */
let demoChanges: AdminBilling['changes'] = [];

function demoExtend(subs: AdminBilling['subscriptions'], treeId: string, days: number, reason: string) {
  const x = subs.find((y) => y.treeId === treeId);
  if (!x?.periodEnd) return;
  const from = Math.max(new Date(x.periodEnd).getTime(), Date.now());
  demoChanges = [
    {
      id: newId('c'),
      treeId,
      owner: x.owner,
      kind: 'extend',
      plan: x.plan,
      days,
      oldEnd: x.periodEnd,
      newEnd: new Date(from + days * 86_400_000).toISOString(),
      reason,
      by: 'أنت',
      at: new Date().toISOString(),
    },
    ...demoChanges,
  ];
}

function demoAdmin(s: ReturnType<typeof useDemo>): AdminBilling {
  const v = demoView();
  const seller = demoSeller();
  const extended = (x: AdminBilling['subscriptions'][number]) => {
    const last = demoChanges.find((c) => c.treeId === x.treeId && c.kind === 'extend');
    return last ? { ...x, periodEnd: last.newEnd, status: 'active' as const } : x;
  };
  return {
    offers: v.offers,
    seller: { ...seller, vatRateBp: 1500 },
    subscriptions: [
      ...(v.subscription ? [{ treeId: TREE_ID, owner: myName(s), ...v.subscription }] : []),
      ...others,
    ].map(extended),
    changes: demoChanges,
    invoices: demoInvoices().map((i) => ({ ...i, treeId: TREE_ID })),
    payments: [
      ...demoPayments(),
      {
        id: 'sbx-0003',
        treeId: 'al-otaibi-23',
        kind: 'renewal',
        plan: 'extended',
        amount: launchPlanPrices.extended.monthly!,
        status: 'failed',
        failureReason: 'رصيد البطاقة غير كاف',
        provider: 'sandbox',
        createdAt: '2026-10-22T03:00:00Z',
      },
      {
        id: 'sbx-0002',
        treeId: 'al-abdulaziz',
        kind: 'new',
        plan: 'tribe',
        amount: launchPlanPrices.tribe.annual!,
        status: 'paid',
        failureReason: null,
        provider: 'sandbox',
        createdAt: '2026-06-02T09:00:00Z',
      },
    ],
    requests: s.upgradeRequested
      ? [{ treeId: TREE_ID, owner: myName(s), from: s.plan, to: s.upgradeRequested }]
      : [],
    codes: [
      { channel: 'whatsapp', sent: 184, failed: 9 },
      { channel: 'sms', sent: 23, failed: 0 },
      { channel: 'mock', sent: 0, failed: 0 },
    ],
    whatsapp: {
      mode: 'mock',
      waiting: 2,
      sent: 412,
      read: 351,
      failed: 3,
      dropped: 6,
      failures: [
        {
          template: 'additions_submitted',
          error: 'meta 400 #131026: Message undeliverable',
          at: '2026-06-02T09:00:00Z',
        },
      ],
    },
  };
}

/** "يوم", "يومين", "7 أيام", "30 يومًا". */
const dayCount = (n: number) =>
  n === 1 ? 'يوم' : n === 2 ? 'يومين' : n <= 10 ? `${num(n)} أيام` : `${num(n)} يومًا`;

const statusTone = (s: string) =>
  s === 'active' || s === 'paid'
    ? 'success'
    : s === 'past_due' || s === 'open'
      ? 'pending'
      : s === 'failed'
        ? 'danger'
        : 'neutral';

export function Admin({ live }: { live: boolean }) {
  const s = useDemo();
  const [tab, setTab] = useState<Tab>('subscriptions');
  const [toast, setToast] = useState<string | null>(null);
  const [data, setData] = useState<AdminBilling | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [extending, setExtending] = useState<string | null>(null);

  const load = useCallback(() => {
    if (!live) return setData(demoAdmin(s));
    fetch('/api/admin/billing', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then(setData)
      .catch(() => setError('ما قدرنا نجيب بيانات الفوترة'));
  }, [live, s]);
  useEffect(load, [load]);

  const act = async (a: AdminAction, done: string) => {
    if (live) {
      const r = await fetch('/api/admin/billing', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(a),
      });
      if (!r.ok) {
        const b = (await r.json().catch(() => ({}))) as { error?: { message: string } };
        setToast(b.error?.message ?? 'ما انحفظ التغيير');
        return false;
      }
    } else if (a.action === 'prices')
      demoSetPrices(a.plan, { monthly: a.monthly, annual: a.annual });
    else if (a.action === 'extend') demoExtend(data?.subscriptions ?? [], a.treeId, a.days, a.reason);
    else if (a.action === 'seller')
      demoSetSeller({
        name: a.name,
        vatNumber: a.vatNumber,
        crNumber: a.crNumber,
        address: a.address,
      });
    else
      update((st) => ({
        ...st,
        plan: a.plan,
        upgradeRequested: undefined,
        notices: [
          {
            id: newId('n'),
            icon: 'workspace_premium',
            text: `تفعّلت باقة ${planName[a.plan]} لشجرتك`,
            at: 'الآن',
            unread: true,
            href: `/trees/${TREE_ID}/plan`,
          },
          ...st.notices,
        ],
      }));
    setToast(done);
    load();
    return true;
  };

  const subs = data?.subscriptions ?? [];
  const month = new Date().toISOString().slice(0, 7);
  const monthly = subs
    .filter((x) => x.status === 'active' && x.provider !== 'manual')
    .reduce((sum, x) => {
      const p = data!.offers.find((o) => o.id === x.plan)?.prices;
      const price = x.cycle === 'annual' ? (p?.annual ?? 0) / 12 : (p?.monthly ?? 0);
      return sum + price;
    }, 0);
  const stats = [
    {
      label: 'اشتراكات فعّالة',
      value: num(subs.filter((x) => x.status === 'active').length),
      icon: 'workspace_premium',
    },
    { label: 'الدخل الشهري المتكرر', value: riyals(Math.round(monthly)), icon: 'trending_up' },
    {
      label: 'فواتير هذا الشهر',
      value: riyals(
        (data?.invoices ?? [])
          .filter((i) => i.issuedAt.startsWith(month))
          .reduce((a, i) => a + i.total, 0),
      ),
      icon: 'receipt_long',
    },
    {
      label: 'تجديدات متعثرة',
      value: num(subs.filter((x) => x.status === 'past_due').length),
      icon: 'credit_card_off',
      warn: subs.some((x) => x.status === 'past_due'),
    },
  ];

  return (
    <div className="flex min-h-dvh flex-col bg-ivory">
      <header className="relative overflow-hidden bg-forest-deep text-ivory">
        <span
          aria-hidden="true"
          className="star-ground absolute inset-0 opacity-25 mix-blend-soft-light"
        />
        <div className="relative mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-[max(16px,env(safe-area-inset-right,0px))] md:px-8">
          <span className="flex items-center gap-3">
            <Logo onDark />
            <span className="rounded-full border border-gold-light/40 px-2.5 py-0.5 text-caption font-semibold text-gold-light">
              إدارة المنصة
            </span>
          </span>
          <Link href="/trees" className="text-caption font-semibold text-ivory/80 hover:text-ivory">
            رجوع للتطبيق
          </Link>
        </div>
        <div className="relative mx-auto grid max-w-6xl gap-6 px-[max(16px,env(safe-area-inset-right,0px))] pt-6 pb-8 md:px-8">
          <h1 className="page-in text-h1-m font-bold md:text-h1">
            أهلًا {s.me.first}، هذي المنصة اليوم
          </h1>
          <dl
            className="page-in grid grid-cols-2 gap-3 md:grid-cols-4"
            style={{ ['--d' as string]: 1 }}
          >
            {stats.map((x) => (
              <div key={x.label} className="rounded-2xl border border-gold-light/20 bg-ivory/5 p-4">
                <dt className="flex items-center gap-1.5 text-caption text-on-forest-soft">
                  <Icon name={x.icon} className="text-[1rem]" />
                  {x.label}
                </dt>
                <dd
                  className={cn(
                    'mt-1 text-[1.75rem]/none font-bold tabular-nums',
                    x.warn ? 'text-gold-light' : 'text-ivory',
                  )}
                >
                  {x.value}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </header>

      <main
        className="page-in mx-auto w-full max-w-6xl flex-1 px-[max(16px,env(safe-area-inset-right,0px))] py-8 md:px-8"
        style={{ ['--d' as string]: 2 }}
      >
        <p className="mb-5 flex items-start gap-2 rounded-xl border border-line/40 bg-card px-4 py-3 text-caption leading-relaxed text-ink-soft">
          <Icon name="encrypted" className="mt-0.5 text-[1.1rem] text-olive" />
          هذي اللوحة تعرض اللي في قاعدة البيانات فقط. أسماء الأشجار ومن فيها في ملفات مشفّرة، فما
          تظهر هنا، وما تنفتح إلا بطلب من مالك الشجرة لاسترجاعها. البطاقات يحفظها مزود الدفع، ونحن
          نرى آخر أربعة أرقام فقط.
        </p>
        {error ? <p className="mb-5 text-body text-danger">{error}</p> : null}
        <Tabs
          value={tab}
          onChange={setTab}
          tabs={[
            { value: 'subscriptions', label: 'الاشتراكات', count: subs.length },
            { value: 'payments', label: 'المدفوعات', count: data?.payments.length ?? 0 },
            { value: 'invoices', label: 'الفواتير', count: data?.invoices.length ?? 0 },
            { value: 'requests', label: 'طلبات التفعيل', count: data?.requests.length ?? 0 },
            { value: 'prices', label: 'الأسعار والبائع' },
            { value: 'codes', label: 'واتساب والرموز' },
            ...(live ? [{ value: 'keys' as const, label: 'المفاتيح' }] : []),
            ...(live ? [] : [{ value: 'users' as const, label: 'الحسابات', count: users.length }]),
          ]}
        />

        {!data ? null : tab === 'subscriptions' ? (
          <div className="grid gap-6">
            {extending ? (
              <Extend
                sub={subs.find((x) => x.treeId === extending)!}
                onCancel={() => setExtending(null)}
                onSave={async (days, reason) => {
                  const ok = await act(
                    { action: 'extend', treeId: extending, days, reason },
                    `مدّدنا الاشتراك ${dayCount(days)}، ووصل المالك إشعار`,
                  );
                  if (ok) setExtending(null);
                }}
              />
            ) : null}
            <Table
              head={['الشجرة', 'المالك', 'الباقة', 'الحالة', 'التجديد', 'الدفع', '']}
              rows={subs.map((x) => [
                <span key="id" dir="ltr" className="font-mono text-caption text-ink">
                  {x.treeId.slice(0, 13)}
                </span>,
                x.owner,
                <span key="p">
                  {planName[x.plan]}، {cycleName[x.cycle]}
                  {x.scheduledPlan ? (
                    <span className="block text-caption text-muted">
                      ينزل إلى {planName[x.scheduledPlan]}
                    </span>
                  ) : null}
                </span>,
                <Chip key="st" tone={statusTone(x.status)}>
                  {x.cancelAtPeriodEnd ? 'لن يتجدد' : statusName[x.status]}
                </Chip>,
                x.periodEnd ? day(x.periodEnd) : 'مفتوح',
                x.provider === 'manual' ? 'يدوي' : x.provider === 'moyasar' ? 'ميسّر' : 'تجريبي',
                x.periodEnd && (x.status === 'active' || x.status === 'past_due') ? (
                  <button
                    key="x"
                    type="button"
                    className="inline-flex items-center gap-1 text-caption font-semibold text-olive hover:underline"
                    onClick={() => setExtending(x.treeId)}
                  >
                    <Icon name="more_time" className="text-[1rem]" />
                    مدّد
                  </button>
                ) : null,
              ])}
            />
            <Changes changes={data.changes} />
          </div>
        ) : tab === 'payments' ? (
          <Table
            head={['العملية', 'الشجرة', 'النوع', 'المبلغ', 'الحالة', 'التاريخ']}
            rows={data.payments.map((p) => [
              <span key="id" dir="ltr" className="font-mono text-caption">
                {p.id.slice(0, 13)}
              </span>,
              <span key="t" dir="ltr" className="font-mono text-caption">
                {p.treeId.slice(0, 13)}
              </span>,
              `${p.kind === 'renewal' ? 'تجديد' : p.kind === 'upgrade' ? 'ترقية' : 'اشتراك'}: ${planName[p.plan]}`,
              <span key="a" className="tabular-nums">
                {riyals(p.amount)}
              </span>,
              <span key="st" className="grid justify-items-start gap-1">
                <Chip tone={statusTone(p.status)}>
                  {p.status === 'paid'
                    ? 'مدفوعة'
                    : p.status === 'failed'
                      ? 'مرفوضة'
                      : p.status === 'open'
                        ? 'بانتظار البنك'
                        : 'منتهية'}
                </Chip>
                {p.failureReason ? (
                  <span className="text-caption text-muted">{p.failureReason}</span>
                ) : null}
              </span>,
              day(p.createdAt),
            ])}
            empty="ما فيه مدفوعات بعد"
          />
        ) : tab === 'invoices' ? (
          <Table
            head={['الرقم', 'العميل', 'الباقة', 'الإجمالي', 'الضريبة', 'التاريخ']}
            rows={data.invoices.map((i) => [
              <span key="id" dir="ltr" className="font-mono text-caption">
                {i.number}
              </span>,
              i.buyerName,
              i.plan ? planName[i.plan] : '',
              <span key="t" className="tabular-nums">
                {riyals(i.total)}
              </span>,
              i.vat ? (
                <span key="v" className="tabular-nums">
                  {riyals(i.vat)}
                </span>
              ) : (
                <Chip key="v">غير مسجل</Chip>
              ),
              day(i.issuedAt),
            ])}
            empty="ما فيه فواتير بعد"
          />
        ) : tab === 'requests' ? (
          data.requests.length ? (
            <ul className="grid gap-3">
              {data.requests.map((r) => (
                <li
                  key={r.treeId}
                  className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-gold-light/60 bg-card p-5"
                >
                  <span className="flex items-center gap-3">
                    <Medallion name={r.owner} />
                    <span className="grid">
                      <span className="text-body font-semibold text-forest">
                        {r.owner} يطلب باقة {planName[r.to]}
                      </span>
                      <span className="text-caption text-muted">
                        الشجرة <span dir="ltr">{r.treeId.slice(0, 13)}</span> على {planName[r.from]}{' '}
                        الآن
                      </span>
                    </span>
                  </span>
                  <button
                    type="button"
                    className={cn(buttonClass('primary', 'sm'), 'rounded-xl')}
                    onClick={() =>
                      act(
                        { action: 'grant', treeId: r.treeId, plan: r.to, until: null },
                        `فعّلنا باقة ${planName[r.to]}، ووصل المالك إشعار`,
                      )
                    }
                  >
                    <Icon name="check" />
                    فعّلها يدويًا
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <div className="grid justify-items-center gap-2 rounded-2xl border border-dashed border-line/70 bg-card/60 px-6 py-12 text-center">
              <Icon name="task_alt" className="text-[2rem] text-olive" />
              <p className="text-title font-bold text-forest">ما فيه طلبات</p>
              <p className="max-w-sm text-body text-muted">
                قبل فتح الدفع، يطلب المالك الباقة من صفحة الباقة وتفعّلها هنا بضغطة. بعد الإطلاق
                تتفعّل الباقات بالدفع لحالها.
              </p>
            </div>
          )
        ) : tab === 'prices' ? (
          <div className="grid gap-6 lg:grid-cols-2">
            <Prices data={data} onSave={act} />
            <SellerForm data={data} onSave={act} />
          </div>
        ) : tab === 'codes' ? (
          <Codes data={data} />
        ) : tab === 'keys' ? (
          <Keys onToast={setToast} />
        ) : (
          <Table
            head={['الاسم', 'الجوال', 'الأشجار', 'الدور الأبرز', 'انضم']}
            rows={users.map((u) => [
              <span key="n" className="flex items-center gap-2 font-semibold text-forest">
                <Medallion name={u.name} size="sm" />
                {u.name}
              </span>,
              <span key="ph" dir="ltr" className="tabular-nums">
                +966 {u.phone}
              </span>,
              num(u.trees),
              u.role,
              u.joined,
            ])}
          />
        )}
      </main>
      {toast ? <Toast text={toast} onDone={() => setToast(null)} /> : null}
    </div>
  );
}

/**
 * Compensation: moves a running plan's end date on. A plan given by hand never goes over a paid
 * one, so this is how a paying family is made whole.
 */
function Extend({
  sub,
  onSave,
  onCancel,
}: {
  sub: AdminBilling['subscriptions'][number];
  onSave: (days: number, reason: string) => Promise<void>;
  onCancel: () => void;
}) {
  const [days, setDays] = useState('30');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const n = Number(latinDigits(days));
  const badDays = !Number.isInteger(n) || n < 1 || n > 366;
  const from = Math.max(new Date(sub.periodEnd!).getTime(), Date.now());
  return (
    <Panel title={`تمديد اشتراك ${sub.owner || 'الشجرة'}`} icon="more_time">
      <form
        className="grid gap-4 p-5 sm:grid-cols-2"
        onSubmit={async (e) => {
          e.preventDefault();
          if (badDays || reason.trim().length < 3) return;
          setBusy(true);
          await onSave(n, reason.trim());
          setBusy(false);
        }}
      >
        <p className="text-caption leading-relaxed text-muted sm:col-span-2">
          باقة {planName[sub.plan]}، تنتهي الآن {day(sub.periodEnd!)}. التمديد يغيّر تاريخ الانتهاء فقط
          بدون دفع، ويوصل المالك إشعار على واتساب.
          {sub.status === 'past_due' ? ' التجديد متعثر، فالأيام تُحسب من اليوم ويتوقف تكرار المحاولة.' : ''}
        </p>
        <div className="grid gap-2">
          <Field
            label="عدد الأيام"
            inputMode="numeric"
            dir="ltr"
            value={days}
            error={badDays ? 'من يوم إلى 366 يومًا' : undefined}
            hint={badDays ? undefined : `ينتهي بعده ${day(new Date(from + n * 86_400_000).toISOString())}`}
            onChange={(e) => setDays(latinDigits(e.target.value).replace(/\D/g, '').slice(0, 3))}
          />
          <span className="flex flex-wrap gap-2">
            {[7, 14, 30, 90].map((d) => (
              <button
                key={d}
                type="button"
                className={cn(
                  'rounded-full border px-3 py-1 text-caption font-semibold',
                  n === d ? 'border-forest bg-forest text-ivory' : 'border-line/70 text-ink-soft',
                )}
                onClick={() => setDays(String(d))}
              >
                {dayCount(d)}
              </button>
            ))}
          </span>
        </div>
        <Field
          label="السبب"
          value={reason}
          maxLength={300}
          placeholder="مثلًا: تعويض عن توقف الخدمة يومين"
          hint="يُحفظ في السجل مع اسمك"
          onChange={(e) => setReason(e.target.value)}
        />
        <span className="flex flex-wrap gap-2 sm:col-span-2">
          <Button
            type="submit"
            size="sm"
            className="rounded-xl"
            disabled={busy || badDays || reason.trim().length < 3}
          >
            {busy ? 'نمدّد…' : 'مدّد الاشتراك'}
          </Button>
          <Button type="button" size="sm" variant="ghost" className="rounded-xl" onClick={onCancel}>
            إلغاء
          </Button>
        </span>
      </form>
    </Panel>
  );
}

function Changes({ changes }: { changes: AdminBilling['changes'] }) {
  if (!changes.length) return null;
  return (
    <div className="grid gap-3">
      <h3 className="text-title font-bold text-forest">سجل التمديد والمنح</h3>
      <Table
        head={['الشجرة', 'المالك', 'التغيير', 'السبب', 'بواسطة', 'التاريخ']}
        rows={changes.map((c) => [
          <span key="id" dir="ltr" className="font-mono text-caption">
            {c.treeId ? c.treeId.slice(0, 13) : 'محذوفة'}
          </span>,
          c.owner,
          c.kind === 'extend'
            ? `تمديد ${dayCount(c.days ?? 0)}${c.newEnd ? ` حتى ${day(c.newEnd)}` : ''}`
            : `منح ${planName[c.plan]}${c.newEnd ? ` حتى ${day(c.newEnd)}` : ''}`,
          c.reason,
          c.by,
          day(c.at),
        ])}
      />
    </div>
  );
}

const toRiyals = (h: number | null) => (h === null ? '' : String(h / 100));
const toHalalas = (v: string) => (v.trim() === '' ? null : Math.round(Number(v) * 100));

function Prices({
  data,
  onSave,
}: {
  data: AdminBilling;
  onSave: (a: AdminAction, done: string) => void;
}) {
  const [draft, setDraft] = useState(
    () =>
      Object.fromEntries(
        data.offers.map((o) => [
          o.id,
          { m: toRiyals(o.prices.monthly), a: toRiyals(o.prices.annual) },
        ]),
      ) as Record<PlanId, { m: string; a: string }>,
  );
  const bad = (v: string) => v.trim() !== '' && !(Number(v) >= 1);
  return (
    <Panel title="الأسعار" icon="sell">
      <div className="grid gap-5 p-5">
        <p className="text-caption leading-relaxed text-muted">
          بالريال شاملة الضريبة. باقة &quot;العائلة&quot; مجانية دائمًا. اترك الخانة فاضية لتبقى &quot;يُعلن عند الإطلاق&quot;. السعر الجديد
          يسري على الاشتراكات الجديدة والتجديدات القادمة.
        </p>
        {paidPlanIds.map((id) => {
          const d = draft[id] ?? { m: "", a: "" };
          return (
            <div key={id} className="grid gap-3 rounded-xl border border-line/40 p-4">
              <span className="text-body font-semibold text-forest">{planName[id]}</span>
              <div className="grid grid-cols-2 gap-3">
                <Field
                  label="شهري"
                  inputMode="decimal"
                  dir="ltr"
                  value={d.m}
                  error={bad(d.m) ? 'رقم غير صحيح' : undefined}
                  onChange={(e) => setDraft({ ...draft, [id]: { ...d, m: latinDigits(e.target.value).replace('٫', '.') } })}
                />
                <Field
                  label="سنوي"
                  inputMode="decimal"
                  dir="ltr"
                  value={d.a}
                  error={bad(d.a) ? 'رقم غير صحيح' : undefined}
                  onChange={(e) => setDraft({ ...draft, [id]: { ...d, a: latinDigits(e.target.value).replace('٫', '.') } })}
                />
              </div>
              <Button
                size="sm"
                variant="secondary"
                className="justify-self-start rounded-xl"
                disabled={bad(d.m) || bad(d.a)}
                onClick={() =>
                  onSave(
                    { action: 'prices', plan: id, monthly: toHalalas(d.m), annual: toHalalas(d.a) },
                    `حفظنا أسعار ${planName[id]}`,
                  )
                }
              >
                احفظ
              </Button>
            </div>
          );
        })}
      </div>
    </Panel>
  );
}

function SellerForm({
  data,
  onSave,
}: {
  data: AdminBilling;
  onSave: (a: AdminAction, done: string) => void;
}) {
  const [f, setF] = useState({
    name: data.seller.name,
    vatNumber: data.seller.vatNumber,
    crNumber: data.seller.crNumber,
    address: data.seller.address,
  });
  const vatBad = f.vatNumber !== '' && !validVatNumber(f.vatNumber);
  return (
    <Panel title="البائع على الفواتير" icon="storefront">
      <form
        className="grid gap-4 p-5"
        onSubmit={(e) => {
          e.preventDefault();
          if (!vatBad) onSave({ action: 'seller', ...f }, 'حفظنا بيانات البائع');
        }}
      >
        <Field
          label="اسم المنشأة"
          value={f.name}
          onChange={(e) => setF({ ...f, name: e.target.value })}
        />
        <Field
          label="السجل التجاري"
          dir="ltr"
          inputMode="numeric"
          value={f.crNumber}
          onChange={(e) => setF({ ...f, crNumber: latinDigits(e.target.value).replace(/\D/g, '') })}
        />
        <Field
          label="الرقم الضريبي"
          dir="ltr"
          inputMode="numeric"
          value={f.vatNumber}
          hint="اتركه فاضيًا حتى التسجيل في الضريبة. بعده تصير الفواتير ضريبية مبسطة بضريبة 15% ورمز QR."
          error={vatBad ? '15 رقمًا، يبدأ وينتهي بـ 3' : undefined}
          onChange={(e) =>
            setF({ ...f, vatNumber: latinDigits(e.target.value).replace(/\D/g, '').slice(0, 15) })
          }
        />
        <Field
          label="العنوان"
          value={f.address}
          onChange={(e) => setF({ ...f, address: e.target.value })}
        />
        <Button type="submit" size="sm" className="justify-self-start rounded-xl" disabled={vatBad}>
          احفظ
        </Button>
        <p className="text-caption text-muted">
          التغيير يظهر على الفواتير الجديدة فقط؛ الفواتير الصادرة تبقى كما صدرت.
        </p>
      </form>
    </Panel>
  );
}

function Notices({ wa }: { wa: AdminBilling['whatsapp'] }) {
  const mode = {
    meta: 'متصل برقم سُلالة على واتساب',
    mock: 'تجريبي: الرسائل تُكتب في سجل الخادم',
    off: 'متوقف: مفاتيح واتساب ناقصة، والرسائل تنتظر في الطابور',
  }[wa.mode];
  const tiles: [string, string, number, string][] = [
    ['schedule_send', 'تنتظر الإرسال', wa.waiting, ''],
    ['done_all', 'أُرسلت', wa.sent, wa.sent ? `قُرئ منها ${num(wa.read)}` : 'لا شيء بعد'],
    ['error', 'تعذّرت', wa.failed, ''],
    ['block', 'لم تُرسل', wa.dropped, 'قديمة، أو أوقف صاحبها التنبيهات'],
  ];
  return (
    <div className="grid gap-4">
      <p className="flex items-center gap-2 rounded-xl border border-line/40 bg-card px-4 py-3 text-body text-ink-soft">
        <Icon name="chat" className="text-olive" />
        تنبيهات واتساب: {mode}
      </p>
      <div className="grid gap-3 sm:grid-cols-4">
        {tiles.map(([icon, label, n, hint]) => (
          <div key={label} className="grid gap-1 rounded-2xl border border-line/40 bg-card p-5">
            <span className="flex items-center gap-2 text-caption text-muted">
              <Icon name={icon} className="text-[1.1rem] text-olive" />
              {label}
            </span>
            <span className="text-h2 font-bold tabular-nums text-forest">{num(n)}</span>
            {hint ? <span className="text-caption text-muted">{hint}</span> : null}
          </div>
        ))}
      </div>
      {wa.failures.length ? (
        <Table
          head={['الرسالة', 'السبب', 'الوقت']}
          rows={wa.failures.map((f) => [
            <code key="t" className="text-caption">
              {f.template}
            </code>,
            <span key="e" dir="ltr" className="text-caption">
              {f.error}
            </span>,
            new Date(f.at).toLocaleString('ar-SA-u-nu-latn'),
          ])}
        />
      ) : null}
    </div>
  );
}

interface KeyStatus {
  provider: string;
  active: string;
  known: string[];
  trees: number;
  plain: number;
  stale: number;
  byKek: Record<string, number>;
}

const providerName: Record<string, string> = {
  local: 'مفتاح في إعدادات الخادم',
  gcp: 'Google Cloud KMS',
  aws: 'AWS KMS',
  vault: 'Vault',
};

/**
 * Tree keys: which wrapping key is in use and how many keys still wait for it. After a new
 * wrapping key is set (a rotation, or a move to a key service), "wrap again" moves them all.
 */
function Keys({ onToast }: { onToast: (t: string) => void }) {
  const [st, setSt] = useState<KeyStatus | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(() => {
    fetch('/api/admin/keys', { cache: 'no-store' })
      .then(async (r) => {
        const b = await r.json();
        if (!r.ok) throw new Error(b.error?.message ?? String(r.status));
        setSt(b);
        setError(null);
      })
      .catch((e: Error) => setError(e.message));
  }, []);
  useEffect(load, [load]);

  const run = async (action: 'rewrap' | 'rebuild-views') => {
    setBusy(action);
    try {
      const r = await fetch('/api/admin/keys', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ action }),
      });
      const b = await r.json();
      if (!r.ok) throw new Error(b.error?.message ?? String(r.status));
      if (action === 'rewrap') {
        const moved = b.wrapped + b.rewrapped + b.views;
        onToast(
          b.failed.length
            ? `تعذّر تغليف ${num(b.failed.length)}، والباقي تم`
            : moved
              ? `غلّفنا ${num(moved)} مفتاح بالمفتاح الحالي`
              : 'كل المفاتيح مغلّفة بالمفتاح الحالي',
        );
      } else onToast(`جهّزنا نسخة الزوار لـ ${num(b.built)} من ${num(b.open)} شجرة مفتوحة`);
      load();
    } catch (e) {
      onToast((e as Error).message || 'ما تم، حاول مرة ثانية');
    } finally {
      setBusy(null);
    }
  };

  if (error) return <p className="text-body text-danger">ما قدرنا نقرأ حالة المفاتيح: {error}</p>;
  if (!st) return null;
  const waiting = st.plain + st.stale;
  const tiles: [string, string, number, string][] = [
    ['account_tree', 'أشجار لها مفتاح', st.trees, ''],
    ['lock', 'مغلّفة بالمفتاح الحالي', st.byKek[st.active] ?? 0, ''],
    ['hourglass_top', 'تنتظر التغليف', waiting, waiting ? 'اضغط "غلّف من جديد"' : 'لا شيء'],
  ];
  return (
    <div className="grid gap-4">
      <p className="flex flex-wrap items-center gap-2 rounded-xl border border-line/40 bg-card px-4 py-3 text-body text-ink-soft">
        <Icon name="key" className="text-olive" />
        مفاتيح الأشجار مغلّفة بـ: {providerName[st.provider] ?? st.provider}
        <code dir="ltr" className="text-caption">
          {st.active}
        </code>
        {st.active === 'local:derived' ? (
          <Chip tone="neutral" icon="science">
            مؤقت للتجربة
          </Chip>
        ) : null}
      </p>
      <div className="grid gap-3 sm:grid-cols-3">
        {tiles.map(([icon, label, n, hint]) => (
          <div key={label} className="grid gap-1 rounded-2xl border border-line/40 bg-card p-5">
            <span className="flex items-center gap-2 text-caption text-muted">
              <Icon name={icon} className="text-[1.1rem] text-olive" />
              {label}
            </span>
            <span className="text-h2 font-bold tabular-nums text-forest">{num(n)}</span>
            {hint ? <span className="text-caption text-muted">{hint}</span> : null}
          </div>
        ))}
      </div>
      <div className="flex flex-wrap gap-3">
        <Button disabled={!!busy} onClick={() => run('rewrap')}>
          {busy === 'rewrap' ? 'نغلّف…' : 'غلّف من جديد'}
        </Button>
        <Button variant="quiet" disabled={!!busy} onClick={() => run('rebuild-views')}>
          {busy === 'rebuild-views' ? 'نجهّز…' : 'جهّز نسخ الزوار من جديد'}
        </Button>
      </div>
      <p className="rounded-xl border border-line/40 bg-card px-4 py-3 text-caption leading-relaxed text-ink-soft">
        قاعدة البيانات ما فيها إلا مفاتيح مغلّفة، والمفتاح اللي يفتحها خارجها. لما يتغير مفتاح
        التغليف (تدوير، أو انتقال إلى خدمة مفاتيح داخل المملكة) اضغط "غلّف من جديد"، والمفاتيح
        القديمة تبقى تنفتح إلى أن تتغلف. التفاصيل في docs/KEYS.md.
      </p>
    </div>
  );
}

function Codes({ data }: { data: AdminBilling }) {
  const label = { whatsapp: 'واتساب', sms: 'رسالة نصية', mock: 'تجريبي (في السجل)' } as const;
  const total = data.codes.reduce((a, c) => a + c.sent, 0);
  return (
    <div className="grid gap-4">
      <Notices wa={data.whatsapp} />
      <h3 className="mt-2 text-title font-bold text-forest">رموز الدخول</h3>
      <div className="grid gap-3 sm:grid-cols-3">
        {data.codes.map((c) => (
          <div key={c.channel} className="grid gap-1 rounded-2xl border border-line/40 bg-card p-5">
            <span className="flex items-center gap-2 text-caption text-muted">
              <Icon
                name={c.channel === 'whatsapp' ? 'chat' : c.channel === 'sms' ? 'sms' : 'terminal'}
                className="text-[1.1rem] text-olive"
              />
              {label[c.channel]}
            </span>
            <span className="text-h2 font-bold tabular-nums text-forest">{num(c.sent)}</span>
            <span className="text-caption text-muted">
              {total ? `${Math.round((c.sent / total) * 100)}% من الرموز` : 'لا شيء بعد'}
              {c.failed ? `، وتعذر ${num(c.failed)}` : ''}
            </span>
          </div>
        ))}
      </div>
      <p className="rounded-xl border border-line/40 bg-card px-4 py-3 text-caption leading-relaxed text-ink-soft">
        آخر 30 يومًا. الرمز يروح على واتساب أولًا، وإذا تعذر أو طلب الشخص الرمز مرة ثانية يروح
        برسالة نصية. حتى تجهز الحسابات، الرموز تُكتب في سجل الخادم على بيئة التجربة فقط.
      </p>
    </div>
  );
}

function Table({
  head,
  rows,
  empty,
}: {
  head: string[];
  rows: React.ReactNode[][];
  empty?: string;
}) {
  if (!rows.length && empty)
    return (
      <p className="rounded-2xl border border-dashed border-line/70 bg-card/60 px-6 py-10 text-center text-body text-muted">
        {empty}
      </p>
    );
  return (
    <div className="overflow-x-auto rounded-2xl border border-line/40 bg-card">
      <table className="w-full min-w-[40rem] text-body">
        <thead>
          <tr className="border-b border-line/30 bg-surface-low text-caption text-muted">
            {head.map((h) => (
              <th key={h} className="px-4 py-3 text-start font-medium">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className="border-b border-line/20 last:border-0 hover:bg-surface-low/60">
              {r.map((c, k) => (
                <td key={k} className="px-4 py-3 text-ink-soft">
                  {c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
