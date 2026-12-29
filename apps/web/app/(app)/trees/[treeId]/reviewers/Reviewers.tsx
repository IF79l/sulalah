'use client';

import { Button, Chip, Icon, IconButton, Medallion, Sheet, buttonClass, cn } from '@sulalah/ui';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { permissionTable, viewerLabel, type Viewer } from '@sulalah/domain';
import { AppShell, Panel, Toast } from '@/components/AppShell';
import { ShareSheet } from '@/components/tree/ShareSheet';
import { listMembers, removeMember, setMemberRole, type Member } from '@/lib/collab-cloud';
import {
  currentTreeId,
  byId,
  childrenOf,
  joinedMembers,
  liveTree,
  logEntry,
  myName,
  newId,
  num,
  planLimits,
  update,
  useDemo,
  type Reviewer,
} from '@/lib/demo-store';

/** The store's members and reviewers from the server's list. */
function keepMembers(list: Member[]) {
  update((st) => ({
    ...st,
    members: list,
    reviewers: list
      .filter((x) => x.role === 'reviewer')
      .map((x) => ({
        id: x.userId,
        name: x.name,
        scope: x.scope.length ? x.scope : 'all',
        reviewed: st.submissions.filter((y) => y.reviewedBy === x.name).length,
      })),
  }));
}

const roleChip: Record<Member['role'], string> = {
  owner: 'المالك',
  reviewer: 'مدقق',
  contributor: 'مساهم',
};

/** S18: who reviews what, within the plan's seats, and everyone who joined the tree. */
export function Reviewers() {
  const s = useDemo();
  const [editing, setEditing] = useState<Reviewer | 'new' | null>(null);
  const [inviting, setInviting] = useState(false);
  const [removing, setRemoving] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const m = byId(s.people);
  const live = liveTree();
  const seats = planLimits(s).maxReviewers;
  const used = s.reviewers.length;
  const full = used >= seats;

  const refresh = async () => {
    const t = liveTree();
    if (t) keepMembers(await listMembers(t.treeId));
  };
  useEffect(() => {
    refresh().catch(() => setToast('تعذّر تحميل أهل الشجرة'));
  }, []);

  /** Runs a membership change on the server, then reads the list again. */
  const change = async (run: () => Promise<void>, done: string, log?: string) => {
    setBusy(true);
    try {
      await run();
      await refresh();
      if (log) update((st) => ({ ...st, log: [logEntry('edit', log), ...st.log] }));
      setToast(done);
      return true;
    } catch (e) {
      setToast(
        /reviewer limit/.test(e instanceof Error ? e.message : '')
          ? 'مقاعد المدققين في باقتك مكتملة'
          : 'ما قدرنا نحفظ التغيير، حاول مرة ثانية',
      );
      return false;
    } finally {
      setBusy(false);
    }
  };

  return (
    <AppShell
      need="reviewer.invite"
      title="المدققون"
      subtitle="المدقق يعتمد الإضافات في الأغصان اللي تحددها له فقط. وأنت المدقق الرئيسي على الشجرة كاملة."
      actions={
        full ? (
          <Link href={`/trees/${currentTreeId()}/plan`} className={buttonClass('quiet', 'sm')}>
            رقِّ الباقة لإضافة مدققين
          </Link>
        ) : (
          <>
            {live ? (
              <Button size="sm" variant="quiet" onClick={() => setInviting(true)}>
                <Icon name="add_link" />
                رابط مدقق
              </Button>
            ) : null}
            <Button size="sm" onClick={() => setEditing('new')}>
              <Icon name="person_add" />
              أضف مدققًا
            </Button>
          </>
        )
      }
    >
      <div className="mb-6 grid gap-2 rounded-2xl border border-line/40 bg-card p-5">
        <div className="flex items-baseline justify-between">
          <span className="text-body font-semibold text-forest">المقاعد المستخدمة</span>
          <span className="text-title font-bold tabular-nums text-forest">
            {num(used)} <span className="text-body font-normal text-muted">من {num(seats)}</span>
          </span>
        </div>
        <div className="h-2.5 overflow-hidden rounded-full bg-surface-high">
          <div
            className="h-full rounded-full bg-olive transition-all"
            style={{ width: `${Math.min(100, (used / seats) * 100)}%` }}
          />
        </div>
      </div>

      <ul className="grid gap-3">
        <li className="flex flex-wrap items-center gap-4 rounded-2xl border border-gold-light/60 bg-ivory-deep/60 p-4">
          <Medallion name={s.me.first} />
          <div className="grid flex-1">
            <span className="text-body font-semibold text-forest">أنت، {myName(s)}</span>
            <span className="text-caption text-muted">المدقق الرئيسي، ولا يمكن إزالته</span>
          </div>
          <Chip tone="forest">الشجرة كاملة</Chip>
        </li>
        {s.reviewers.map((r) => (
          <li
            key={r.id}
            className="flex flex-wrap items-center gap-4 rounded-2xl border border-line/40 bg-card p-4"
          >
            <Medallion name={r.name} />
            <div className="grid min-w-44 flex-1 gap-1">
              <span className="text-body font-semibold text-forest">{r.name}</span>
              <span className="flex flex-wrap gap-1.5">
                {r.scope === 'all' ? (
                  <Chip tone="olive">الشجرة كاملة</Chip>
                ) : (
                  r.scope.map((id) => (
                    <Chip key={id} tone="olive">
                      غصن {m.get(id)?.name}
                    </Chip>
                  ))
                )}
                <span className="text-caption text-muted">راجع {num(r.reviewed)} إضافة</span>
              </span>
            </div>
            <div className="flex gap-1">
              <Button size="sm" variant="quiet" onClick={() => setEditing(r)}>
                تعديل النطاق
              </Button>
              <Button
                size="sm"
                variant="ghost"
                className="text-danger"
                disabled={busy}
                onClick={() => {
                  if (live) {
                    void change(
                      () => setMemberRole(live.treeId, r.id, 'contributor'),
                      `ألغينا صلاحية ${r.name}، وصار مساهمًا`,
                      `ألغى صلاحية المدقق ${r.name}`,
                    );
                    return;
                  }
                  update((st) => ({ ...st, reviewers: st.reviewers.filter((x) => x.id !== r.id) }));
                  setToast(`ألغينا صلاحية ${r.name}`);
                }}
              >
                إلغاء الصلاحية
              </Button>
            </div>
          </li>
        ))}
      </ul>

      {live ? (
        <Panel title="أهل الشجرة" icon="groups" className="mt-6">
          <ul>
            {s.members.map((x) => (
              <li
                key={x.userId}
                className="flex flex-wrap items-center gap-3 border-b border-line/25 px-5 py-3 last:border-0"
              >
                <Medallion name={x.name} size="sm" />
                <span className="grid min-w-0 flex-1">
                  <span className="text-body font-semibold text-forest">
                    {x.userId === live.userId ? `أنت، ${x.name}` : x.name}
                  </span>
                  <span className="text-caption text-muted">
                    {roleChip[x.role]}
                    {x.role === 'contributor'
                      ? x.branch
                        ? `، غصن ${m.get(x.branch)?.name ?? 'غير موجود'}`
                        : '، ما اختار غصنه بعد'
                      : ''}
                  </span>
                </span>
                {x.role !== 'owner' ? (
                  removing === x.userId ? (
                    <span className="flex items-center gap-2 rounded-xl bg-danger-soft p-1.5 ps-3">
                      <span className="text-caption text-danger">يخرج من الشجرة</span>
                      <Button
                        size="sm"
                        variant="danger"
                        disabled={busy}
                        onClick={() =>
                          void change(
                            () => removeMember(live.treeId, x.userId),
                            `أخرجنا ${x.name} من الشجرة`,
                            `أخرج ${x.name} من الشجرة`,
                          ).then(() => setRemoving(null))
                        }
                      >
                        أخرجه
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => setRemoving(null)}>
                        لا
                      </Button>
                    </span>
                  ) : (
                    <Button
                      size="sm"
                      variant="ghost"
                      className="text-danger"
                      onClick={() => setRemoving(x.userId)}
                    >
                      إخراج
                    </Button>
                  )
                ) : null}
              </li>
            ))}
          </ul>
          {s.members.length <= 1 ? (
            <p className="border-t border-line/30 px-5 py-3 text-caption text-muted">
              ما انضم أحد بعد. أرسل رابط مساهمة في قروب العائلة من صفحة روابط الدعوة.
            </p>
          ) : null}
        </Panel>
      ) : null}

      <RoleTable />

      {inviting ? (
        <ShareSheet only={['review']} onClose={() => setInviting(false)} onCopied={setToast} />
      ) : null}
      {editing ? (
        <ReviewerSheet
          reviewer={editing === 'new' ? undefined : editing}
          candidates={
            live
              ? s.members
                  .filter((x) => x.role === 'contributor')
                  .map((x) => ({ id: x.userId, name: x.name }))
              : joinedMembers
                  .filter((x) => !s.reviewers.some((r) => r.name === x))
                  .map((x) => ({ id: newId('r'), name: x }))
          }
          busy={busy}
          onClose={() => setEditing(null)}
          onSave={async (r) => {
            if (live) {
              const ok = await change(
                () =>
                  setMemberRole(live.treeId, r.id, 'reviewer', r.scope === 'all' ? [] : r.scope),
                editing === 'new' ? `صار ${r.name} مدققًا` : 'حفظنا النطاق',
                editing === 'new' ? `جعل ${r.name} مدققًا` : `عدّل نطاق ${r.name}`,
              );
              if (ok) setEditing(null);
              return;
            }
            update((st) => ({
              ...st,
              reviewers: st.reviewers.some((x) => x.id === r.id)
                ? st.reviewers.map((x) => (x.id === r.id ? r : x))
                : [...st.reviewers, r],
            }));
            setEditing(null);
            setToast(editing === 'new' ? `صار ${r.name} مدققًا` : 'حفظنا النطاق');
          }}
          branchName={(id) => m.get(id)?.name ?? ''}
          branches={childrenOf(s.people, s.tree.rootId)
            .filter((p) => p.gender === 'male')
            .map((p) => ({
              id: p.id,
              name: p.name,
              sons: childrenOf(s.people, p.id)
                .filter((c) => c.gender === 'male')
                .map((c) => ({ id: c.id, name: c.name })),
            }))}
        />
      ) : null}
      {toast ? <Toast text={toast} onDone={() => setToast(null)} /> : null}
    </AppShell>
  );
}

function ReviewerSheet({
  reviewer,
  candidates,
  busy,
  branches,
  branchName,
  onSave,
  onClose,
}: {
  reviewer?: Reviewer;
  /** Members who may become reviewers: everyone who joined and does not review yet. */
  candidates: { id: string; name: string }[];
  busy?: boolean;
  branches: { id: string; name: string; sons: { id: string; name: string }[] }[];
  branchName: (id: string) => string;
  onSave: (r: Reviewer) => void;
  onClose: () => void;
}) {
  const [pick, setPick] = useState('');
  const [all, setAll] = useState(reviewer?.scope === 'all');
  const [picked, setPicked] = useState<Set<string>>(
    new Set(reviewer && reviewer.scope !== 'all' ? reviewer.scope : []),
  );
  const toggle = (id: string) => {
    const n = new Set(picked);
    if (n.has(id)) n.delete(id);
    else n.add(id);
    setPicked(n);
  };
  const chosen = candidates.find((c) => c.id === pick);
  return (
    <Sheet label={reviewer ? 'تعديل النطاق' : 'أضف مدققًا'}>
      <div className="flex items-center justify-between border-b border-line/25 bg-surface-low/60 px-4 py-2.5">
        <span className="text-body font-semibold text-forest">
          {reviewer ? `نطاق ${reviewer.name}` : 'أضف مدققًا'}
        </span>
        <IconButton label="إغلاق" className="size-8" onClick={onClose}>
          <Icon name="close" />
        </IconButton>
      </div>
      <div className="grid gap-4 overflow-y-auto p-5">
        {!reviewer ? (
          <label className="grid gap-1.5">
            <span className="text-body font-medium text-ink">من أهل الشجرة</span>
            <select
              value={pick}
              onChange={(e) => setPick(e.target.value)}
              className="h-12 rounded-xl border border-line/70 bg-card px-3 text-body"
            >
              <option value="">اختر شخصًا انضم للشجرة</option>
              {candidates.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.name}
                </option>
              ))}
            </select>
            <span className="text-caption text-muted">
              {candidates.length
                ? 'يظهر هنا فقط من انضم عبر رابط دعوة.'
                : 'ما فيه أحد انضم بعد. أرسل له رابط مدقق بدلًا من ذلك.'}
            </span>
          </label>
        ) : null}

        <label className="flex items-center justify-between gap-3 rounded-xl border border-line/40 p-3">
          <span className="grid">
            <span className="text-body font-semibold text-forest">الشجرة كاملة</span>
            <span className="text-caption text-muted">يراجع أي إضافة في أي غصن</span>
          </span>
          <input
            type="checkbox"
            checked={all}
            onChange={(e) => setAll(e.target.checked)}
            className="size-5 accent-[var(--color-forest)]"
          />
        </label>

        {!all ? (
          <div className="grid gap-2">
            <span className="text-body font-medium text-ink">أو اختر أغصانًا</span>
            <div className="grid gap-3 rounded-2xl bg-ivory-deep/60 p-4">
              {branches.map((b) => (
                <div key={b.id} className="grid gap-2">
                  <button
                    type="button"
                    aria-pressed={picked.has(b.id)}
                    onClick={() => toggle(b.id)}
                    className={cn(
                      'flex items-center gap-2 justify-self-start rounded-full border-2 px-3 py-1.5 text-body font-semibold transition',
                      picked.has(b.id)
                        ? 'border-forest bg-forest text-gold-light'
                        : 'border-gold-light bg-card text-forest',
                    )}
                  >
                    <Icon
                      name={picked.has(b.id) ? 'check_circle' : 'radio_button_unchecked'}
                      className="text-[1.1rem]"
                    />
                    غصن {b.name}
                  </button>
                  <div className="flex flex-wrap gap-1.5 border-s-2 border-[#7a5a3a]/40 ps-3">
                    {b.sons.map((c) => {
                      const on = picked.has(c.id) || picked.has(b.id);
                      return (
                        <button
                          key={c.id}
                          type="button"
                          disabled={picked.has(b.id)}
                          aria-pressed={on}
                          onClick={() => toggle(c.id)}
                          className={cn(
                            'rounded-[0_0.9rem_0_0.9rem] px-3 py-1 text-caption font-semibold transition',
                            on
                              ? 'bg-[#6fa65e] text-white'
                              : 'bg-card text-ink-soft hover:bg-olive-soft/50',
                          )}
                        >
                          {c.name}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
            {picked.size ? (
              <p className="text-caption text-muted">
                يراجع: {[...picked].map((id) => `غصن ${branchName(id)}`).join('، ')}
              </p>
            ) : null}
          </div>
        ) : null}

        <Button
          className="rounded-xl"
          disabled={busy || (!reviewer && !chosen) || (!all && picked.size === 0)}
          onClick={() =>
            onSave({
              id: reviewer?.id ?? chosen!.id,
              name: reviewer?.name ?? chosen!.name,
              scope: all ? 'all' : [...picked],
              reviewed: reviewer?.reviewed ?? 0,
            })
          }
        >
          {reviewer ? 'حفظ النطاق' : 'أضفه مدققًا'}
        </Button>
      </div>
    </Sheet>
  );
}

/** The roles side by side, so the owner knows what each one hands over. */
function RoleTable() {
  const cols: Viewer[] = ['owner', 'reviewer', 'contributor', 'visitor'];
  return (
    <Panel title="من يقدر يسوي وش" icon="shield_person" className="mt-6">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[34rem] text-body">
          <thead>
            <tr className="border-b border-line/30 text-caption text-muted">
              <th className="px-5 py-3 text-start font-medium">الصلاحية</th>
              {cols.map((c) => (
                <th key={c} className="px-3 py-3 text-center font-semibold text-forest">
                  {viewerLabel[c]}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {permissionTable.map((row) => (
              <tr key={row.label} className="border-b border-line/20 last:border-0">
                <td className="px-5 py-3 text-ink">{row.label}</td>
                {cols.map((c) => (
                  <td key={c} className="px-3 py-3 text-center">
                    {row.who[c] === 'yes' ? (
                      <Icon name="check_circle" fill className="text-leaf" />
                    ) : row.who[c] === 'branch' ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-olive-soft/60 px-2 py-0.5 text-caption font-semibold text-on-olive-soft">
                        <Icon name="call_split" className="text-[0.95rem]" />
                        غصنه
                      </span>
                    ) : (
                      <span aria-label="لا" className="text-line">
                        —
                      </span>
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="border-t border-line/30 px-5 py-3 text-caption leading-relaxed text-muted">
        الاعتماد يبقى مطلوبًا دائمًا: ما يثبت اسم بدون اعتماد منك أو من مدقق غصنه.
      </p>
    </Panel>
  );
}
