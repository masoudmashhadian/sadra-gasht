import { useState } from 'react';
import {
  UserCog,
  Plus,
  KeyRound,
  Power,
  Trash2,
  Shield,
  SlidersHorizontal,
  Eye,
  EyeOff,
  CheckSquare,
  Square,
} from 'lucide-react';
import {
  ADMIN_PERMISSION_LABELS,
  ALL_ADMIN_PERMISSIONS,
  AdminPermission,
  CaravanManager,
  DEFAULT_GUIDE_PERMISSIONS,
} from '@/src/types/app';
import { toEnDigits, toFaDigits } from '@/src/utils/jalali';

interface ManagersAdminTabProps {
  managers: CaravanManager[];
  adminUsername: string;
  envManagedAdmin: boolean;
  onChangeSuperPassword: (payload: {
    username: string;
    currentPasscode: string;
    newPasscode: string;
  }) => Promise<boolean>;
  onCreateManager: (payload: {
    groupNumber: string;
    allowAllGroups: boolean;
    username: string;
    nationalCode?: string;
    fullName: string;
    mobile: string;
    caravanTitle: string;
    passcode: string;
    permissions: AdminPermission[];
  }) => Promise<boolean>;
  onUpdateManager: (
    id: string,
    patch: {
      active?: boolean;
      newPass?: string;
      permissions?: AdminPermission[];
      groupNumber?: string;
      allowAllGroups?: boolean;
    }
  ) => Promise<boolean>;
  onDeleteManager: (id: string) => Promise<void>;
  onToast: (msg: string, tone?: 'info' | 'ok' | 'warn') => void;
}

export function ManagersAdminTab({
  managers,
  adminUsername,
  envManagedAdmin,
  onChangeSuperPassword,
  onCreateManager,
  onUpdateManager,
  onDeleteManager,
  onToast,
}: ManagersAdminTabProps) {
  // Super Admin Password Form
  const [superUser, setSuperUser] = useState(adminUsername || 'admin');
  const [currentPass, setCurrentPass] = useState('');
  const [newSuperPass, setNewSuperPass] = useState('');
  const [confirmSuperPass, setConfirmSuperPass] = useState('');

  // Create Guide / Manager Form
  const [allowAllGroups, setAllowAllGroups] = useState(false);
  const [groupNumber, setGroupNumber] = useState('');
  const [fullName, setFullName] = useState('');
  const [loginId, setLoginId] = useState('');
  const [mobile, setMobile] = useState('');
  const [caravanTitle, setCaravanTitle] = useState('');
  const [passcode, setPasscode] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [permissions, setPermissions] = useState<AdminPermission[]>([
    ...DEFAULT_GUIDE_PERMISSIONS,
  ]);

  // Inline Manager Actions
  const [resetId, setResetId] = useState<string>('');
  const [newPass, setNewPass] = useState('');
  const [editPermsId, setEditPermsId] = useState<string>('');
  const [draftPerms, setDraftPerms] = useState<AdminPermission[]>([]);
  const [draftGroup, setDraftGroup] = useState('');
  const [draftAllGroups, setDraftAllGroups] = useState(false);

  const toggleCreatePerm = (perm: AdminPermission) => {
    setPermissions((prev) =>
      prev.includes(perm) ? prev.filter((p) => p !== perm) : [...prev, perm]
    );
  };

  const toggleDraftPerm = (perm: AdminPermission) => {
    setDraftPerms((prev) =>
      prev.includes(perm) ? prev.filter((p) => p !== perm) : [...prev, perm]
    );
  };

  const handleSuperPassSubmit = async () => {
    if (!currentPass.trim()) {
      onToast('رمز عبور فعلی سوپر ادمین را وارد کنید.', 'warn');
      return;
    }
    if (newSuperPass.trim().length < 4) {
      onToast('رمز جدید سوپر ادمین باید حداقل ۴ کاراکتر باشد.', 'warn');
      return;
    }
    if (newSuperPass.trim() !== confirmSuperPass.trim()) {
      onToast('تکرار رمز جدید مطابقت ندارد.', 'warn');
      return;
    }
    const ok = await onChangeSuperPassword({
      username: superUser.trim() || 'admin',
      currentPasscode: currentPass.trim(),
      newPasscode: newSuperPass.trim(),
    });
    if (ok) {
      setCurrentPass('');
      setNewSuperPass('');
      setConfirmSuperPass('');
      onToast('نام کاربری و رمز سوپر ادمین پنل مدیریت با موفقیت بروزرسانی شد.', 'ok');
    }
  };

  const handleAdd = async () => {
    const cleanGroup = toEnDigits(groupNumber).trim();
    const cleanId = toEnDigits(loginId).trim().toLowerCase().replace(/\s+/g, '');
    if (!allowAllGroups && !cleanGroup) {
      onToast('شماره گروه تحت پوشش را وارد کنید یا دسترسی همه گروه‌ها را فعال نمایید.', 'warn');
      return;
    }
    if (!fullName.trim() || cleanId.length < 3) {
      onToast('نام مدیر راهنما و نام کاربری (یا کد ملی) حداقل ۳ کاراکتری را وارد کنید.', 'warn');
      return;
    }
    if (passcode.trim().length < 4) {
      onToast('رمز عبور مدیر باید حداقل ۴ کاراکتر باشد.', 'warn');
      return;
    }
    if (permissions.length === 0) {
      onToast('حداقل یک سطح دسترسی برای این مدیر انتخاب کنید.', 'warn');
      return;
    }
    const maybeDigits = cleanId.replace(/\D/g, '');
    const ok = await onCreateManager({
      groupNumber: allowAllGroups ? '*' : cleanGroup,
      allowAllGroups,
      username: cleanId,
      nationalCode: maybeDigits.length === 10 ? maybeDigits : undefined,
      fullName: fullName.trim(),
      mobile: mobile.trim(),
      caravanTitle:
        caravanTitle.trim() ||
        (allowAllGroups ? 'مدیر عملیات همه گروه‌ها' : `کاروان گروه ${cleanGroup}`),
      passcode: passcode.trim(),
      permissions,
    });
    if (ok) {
      setAllowAllGroups(false);
      setGroupNumber('');
      setFullName('');
      setLoginId('');
      setMobile('');
      setCaravanTitle('');
      setPasscode('');
      setPermissions([...DEFAULT_GUIDE_PERMISSIONS]);
      onToast('مدیر راهنما با سطوح دسترسی مشخص‌شده ثبت شد.', 'ok');
    }
  };

  const handleResetPass = async (id: string) => {
    if (newPass.trim().length < 4) {
      onToast('رمز جدید باید حداقل ۴ کاراکتر باشد.', 'warn');
      return;
    }
    const ok = await onUpdateManager(id, { newPass: newPass.trim() });
    if (ok) {
      setResetId('');
      setNewPass('');
      onToast('رمز عبور مدیر بروزرسانی شد.', 'ok');
    }
  };

  const openPermEditor = (m: CaravanManager) => {
    if (editPermsId === m.id) {
      setEditPermsId('');
      return;
    }
    setEditPermsId(m.id);
    setDraftPerms(
      Array.isArray(m.permissions) && m.permissions.length
        ? m.permissions
        : [...DEFAULT_GUIDE_PERMISSIONS]
    );
    setDraftAllGroups(m.groupNumber === '*');
    setDraftGroup(m.groupNumber === '*' ? '' : m.groupNumber);
  };

  const handleSavePerms = async (id: string) => {
    if (!draftAllGroups && !toEnDigits(draftGroup).trim()) {
      onToast('شماره گروه را وارد کنید یا تیک همه گروه‌ها را بزنید.', 'warn');
      return;
    }
    if (!draftPerms.length) {
      onToast('حداقل یک سطح دسترسی انتخاب کنید.', 'warn');
      return;
    }
    const ok = await onUpdateManager(id, {
      permissions: draftPerms,
      allowAllGroups: draftAllGroups,
      groupNumber: draftAllGroups ? '*' : toEnDigits(draftGroup).trim(),
    });
    if (ok) {
      setEditPermsId('');
      onToast('سطوح دسترسی و گروه تحت پوشش بروزرسانی شد.', 'ok');
    }
  };

  return (
    <div className="space-y-5">
      {/* Super Admin Password Management */}
      <section className="rounded-2xl border border-teal-200 dark:border-teal-900/70 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Shield className="w-4 h-4 text-teal-600" />
            <h3 className="text-sm font-black">تنظیمات رمز و حساب سوپر ادمین (پنل مدیریت)</h3>
          </div>
          <span className="text-[11px] font-bold text-slate-500">
            نام کاربری فعال: <strong dir="ltr" className="font-mono-num text-teal-700 dark:text-teal-300">{adminUsername}</strong>
          </span>
        </div>

        {envManagedAdmin ? (
          <div className="rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 p-3 text-xs text-amber-800 dark:text-amber-200">
            رمز سوپر ادمین در حال حاضر از طریق متغیر محیطی <code>ADMIN_PASSCODE</code> کنترل می‌شود. برای تغییر از بخش تنظیمات سرور اقدام کنید.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-5 gap-2.5 items-center">
            <input
              dir="ltr"
              value={superUser}
              onChange={(e) => setSuperUser(e.target.value)}
              placeholder="نام کاربری سوپر ادمین"
              className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono-num text-center"
            />
            <input
              dir="ltr"
              type="password"
              value={currentPass}
              onChange={(e) => setCurrentPass(e.target.value)}
              placeholder="رمز فعلی"
              className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-center"
            />
            <input
              dir="ltr"
              type="password"
              value={newSuperPass}
              onChange={(e) => setNewSuperPass(e.target.value)}
              placeholder="رمز جدید (حداقل ۴ کاراکتر)"
              className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-center"
            />
            <input
              dir="ltr"
              type="password"
              value={confirmSuperPass}
              onChange={(e) => setConfirmSuperPass(e.target.value)}
              placeholder="تکرار رمز جدید"
              className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-center"
            />
            <button
              type="button"
              onClick={handleSuperPassSubmit}
              className="py-2.5 px-4 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-black"
            >
              تغییر رمز سوپر ادمین
            </button>
          </div>
        )}
      </section>

      {/* Create & Manage Guides / Sub-Admins */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <section className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-3">
          <div className="flex items-center gap-2">
            <UserCog className="w-4 h-4 text-teal-600" />
            <h3 className="text-sm font-black">تعریف مدیر راهنما و تعیین سطح دسترسی</h3>
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            می‌توانید برای هر مدیر راهنما نام کاربری و رمز تعریف کنید و دقیقاً مشخص کنید به چه بخش‌هایی و کدام گروه دسترسی داشته باشد.
          </p>

          <div className="space-y-2">
            <label className="flex items-center gap-2 text-xs font-bold cursor-pointer select-none">
              <input
                type="checkbox"
                checked={allowAllGroups}
                onChange={(e) => setAllowAllGroups(e.target.checked)}
                className="rounded accent-teal-700 w-4 h-4"
              />
              <span>دسترسی به همه گروه‌های اعزام (بدون محدودیت شماره گروه)</span>
            </label>

            <div className="grid grid-cols-2 gap-2">
              <input
                dir="ltr"
                disabled={allowAllGroups}
                value={allowAllGroups ? 'ALL' : groupNumber}
                onChange={(e) => setGroupNumber(e.target.value)}
                placeholder="شماره گروه (مثلاً 401) *"
                className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono-num text-center disabled:opacity-50"
              />
              <input
                value={caravanTitle}
                onChange={(e) => setCaravanTitle(e.target.value)}
                placeholder="عنوان کاروان / سمت"
                className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
              />
            </div>
          </div>

          <input
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="نام و نام خانوادگی مدیر راهنما *"
            className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
          />

          <div className="grid grid-cols-2 gap-2">
            <input
              dir="ltr"
              value={loginId}
              onChange={(e) => setLoginId(e.target.value)}
              placeholder="نام کاربری یا کد ملی *"
              className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono-num text-center"
            />
            <input
              dir="ltr"
              value={mobile}
              onChange={(e) => setMobile(e.target.value)}
              placeholder="تلفن همراه"
              className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono-num text-center"
            />
          </div>

          <div className="relative">
            <input
              dir="ltr"
              type={showPass ? 'text' : 'password'}
              value={passcode}
              onChange={(e) => setPasscode(e.target.value)}
              placeholder="رمز عبور ورود *"
              className="w-full p-2.5 ps-9 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-center"
            />
            <button
              type="button"
              onClick={() => setShowPass((v) => !v)}
              aria-label="نمایش یا مخفی‌کردن رمز"
              className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
            >
              {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>

          {/* Granular Permissions Selection */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-black">سطوح دسترسی مجاز:</span>
              <div className="flex gap-1.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => setPermissions([...DEFAULT_GUIDE_PERMISSIONS])}
                  className="font-bold text-teal-700 dark:text-teal-300 hover:underline"
                >
                  پیش‌فرض راهنما
                </button>
                <span className="text-slate-300">|</span>
                <button
                  type="button"
                  onClick={() => setPermissions([...ALL_ADMIN_PERMISSIONS])}
                  className="font-bold text-teal-700 dark:text-teal-300 hover:underline"
                >
                  همه بخش‌ها
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-1.5">
              {ALL_ADMIN_PERMISSIONS.map((perm) => {
                const checked = permissions.includes(perm);
                return (
                  <button
                    key={perm}
                    type="button"
                    onClick={() => toggleCreatePerm(perm)}
                    className={`flex items-center gap-2 px-2.5 py-2 rounded-lg border text-right text-xs font-bold transition ${
                      checked
                        ? 'bg-teal-50 dark:bg-teal-950/40 border-teal-300 dark:border-teal-800 text-teal-900 dark:text-teal-200'
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-500'
                    }`}
                  >
                    {checked ? (
                      <CheckSquare className="w-4 h-4 text-teal-600 shrink-0" />
                    ) : (
                      <Square className="w-4 h-4 text-slate-400 shrink-0" />
                    )}
                    <span>{ADMIN_PERMISSION_LABELS[perm]}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="button"
            onClick={handleAdd}
            className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-black"
          >
            <Plus className="w-4 h-4" />
            ثبت مدیر راهنما و صدور دسترسی
          </button>
        </section>

        <section className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-3">
          <h3 className="text-sm font-black">
            فهرست مدیران راهنما و سطوح دسترسی ({toFaDigits(managers.length)})
          </h3>
          {managers.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 dark:border-slate-700 p-8 text-center text-xs text-slate-500">
              هنوز مدیر راهنمایی تعریف نشده است.
            </div>
          ) : (
            <div className="space-y-3">
              {managers.map((m) => {
                const perms =
                  Array.isArray(m.permissions) && m.permissions.length
                    ? m.permissions
                    : DEFAULT_GUIDE_PERMISSIONS;
                return (
                  <div
                    key={m.id}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3.5 space-y-2.5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="text-xs font-black flex flex-wrap items-center gap-2">
                          <span>{m.fullName}</span>
                          <span className="text-teal-700 dark:text-teal-300 font-mono-num">
                            · {m.groupNumber === '*' ? 'همه گروه‌ها' : `گروه ${toFaDigits(m.groupNumber)}`}
                          </span>
                          <span
                            className={`text-[11px] font-bold ${
                              m.active ? 'text-emerald-600' : 'text-rose-600'
                            }`}
                          >
                            · {m.active ? 'فعال' : 'تعلیق'}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                          نام کاربری: <strong dir="ltr" className="font-mono-num">{m.username || m.nationalCode}</strong> ·{' '}
                          {m.caravanTitle}
                          {m.mobile ? ` · ${toFaDigits(m.mobile)}` : ''}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openPermEditor(m)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-bold hover:border-teal-600"
                        >
                          <SlidersHorizontal className="w-3.5 h-3.5 text-teal-600" />
                          سطح دسترسی
                        </button>
                        <button
                          type="button"
                          onClick={() => setResetId(resetId === m.id ? '' : m.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-bold"
                        >
                          <KeyRound className="w-3.5 h-3.5" />
                          تغییر رمز
                        </button>
                        <button
                          type="button"
                          onClick={() => onUpdateManager(m.id, { active: !m.active })}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-bold"
                        >
                          <Power className="w-3.5 h-3.5" />
                          {m.active ? 'تعلیق' : 'فعال'}
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteManager(m.id)}
                          className="p-1.5 text-rose-600"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {/* Granted Permission Summary */}
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {perms.map((p) => (
                        <span
                          key={p}
                          className="px-2 py-0.5 rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[10px] font-bold text-slate-600 dark:text-slate-300"
                        >
                          {ADMIN_PERMISSION_LABELS[p] || p}
                        </span>
                      ))}
                    </div>

                    {/* Inline Permission Editor */}
                    {editPermsId === m.id && (
                      <div className="rounded-xl border border-teal-200 dark:border-teal-900 bg-white dark:bg-slate-900 p-3 space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <label className="flex items-center gap-2 text-xs font-bold cursor-pointer">
                            <input
                              type="checkbox"
                              checked={draftAllGroups}
                              onChange={(e) => setDraftAllGroups(e.target.checked)}
                              className="rounded accent-teal-700 w-4 h-4"
                            />
                            <span>دسترسی به همه گروه‌ها</span>
                          </label>
                          {!draftAllGroups && (
                            <input
                              dir="ltr"
                              value={draftGroup}
                              onChange={(e) => setDraftGroup(e.target.value)}
                              placeholder="شماره گروه"
                              className="w-28 p-1.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono-num text-center"
                            />
                          )}
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                          {ALL_ADMIN_PERMISSIONS.map((perm) => {
                            const on = draftPerms.includes(perm);
                            return (
                              <button
                                key={perm}
                                type="button"
                                onClick={() => toggleDraftPerm(perm)}
                                className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg border text-right text-[11px] font-bold ${
                                  on
                                    ? 'bg-teal-50 dark:bg-teal-950/40 border-teal-300 dark:border-teal-800 text-teal-900 dark:text-teal-200'
                                    : 'bg-slate-50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700 text-slate-500'
                                }`}
                              >
                                {on ? (
                                  <CheckSquare className="w-3.5 h-3.5 text-teal-600 shrink-0" />
                                ) : (
                                  <Square className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                )}
                                <span>{ADMIN_PERMISSION_LABELS[perm]}</span>
                              </button>
                            );
                          })}
                        </div>

                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setEditPermsId('')}
                            className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-bold"
                          >
                            انصراف
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSavePerms(m.id)}
                            className="px-4 py-1.5 rounded-lg bg-teal-700 text-white text-xs font-extrabold"
                          >
                            ذخیره تغییرات دسترسی
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Inline Password Reset */}
                    {resetId === m.id && (
                      <div className="flex gap-2 pt-1">
                        <input
                          dir="ltr"
                          type="password"
                          value={newPass}
                          onChange={(e) => setNewPass(e.target.value)}
                          placeholder="رمز عبور جدید (حداقل ۴ کاراکتر)"
                          className="flex-1 p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => handleResetPass(m.id)}
                          className="px-3 py-2 rounded-xl bg-teal-700 text-white text-xs font-extrabold"
                        >
                          ثبت رمز جدید
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
