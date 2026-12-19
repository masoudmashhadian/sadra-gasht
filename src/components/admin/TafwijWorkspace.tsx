import { useState, useRef } from 'react';
import * as XLSX from 'xlsx';
import {
  Building2,
  Grid3X3,
  Users,
  Zap,
  Plus,
  Trash2,
  Printer,
  Download,
  Upload,
  Wand2,
  X,
  Move,
  Sparkles,
} from 'lucide-react';
import {
  TafwijGuest,
  TafwijHotel,
  TafwijRoom,
  TafwijState,
} from '@/src/types/app';
import { normalizeText, toFaDigits } from '@/src/utils/jalali';
import {
  downloadTextFile,
  sanitizeSpreadsheetCell,
} from '@/src/utils/cryptoAndStorage';

interface TafwijWorkspaceProps {
  state: TafwijState;
  lockedGroupNumber?: string;
  onChangeState: (next: TafwijState) => void;
  onToast: (msg: string, tone?: 'info' | 'ok' | 'warn') => void;
}

const uid = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;

export function TafwijWorkspace({
  state,
  lockedGroupNumber,
  onChangeState,
  onToast,
}: TafwijWorkspaceProps) {
  const [groupTag, setGroupTag] = useState(lockedGroupNumber || '');
  const activeGroup = (lockedGroupNumber || groupTag).trim();
  const [subTab, setSubTab] = useState<'map' | 'hotels' | 'guests' | 'quick' | 'backup'>('map');
  const [selectedHotelId, setSelectedHotelId] = useState<string>(
    () => state.hotels[0]?.id || ''
  );
  const [selectedFloor, setSelectedFloor] = useState<string>('۱');
  const [movingRoomId, setMovingRoomId] = useState<string>('');
  const [activeRoomId, setActiveRoomId] = useState<string>('');
  const [guestSearch, setGuestSearch] = useState('');

  // Add hotel inline modal state
  const [hotelFormOpen, setHotelFormOpen] = useState(false);
  const [hotelDraft, setHotelDraft] = useState({
    name: '',
    city: 'کربلا',
    manager: '',
    phone: '',
    address: '',
  });

  // Add room modal state
  const [roomModalCell, setRoomModalCell] = useState<{ col: number; row: number } | null>(null);
  const [roomDraft, setRoomDraft] = useState<{
    number: string;
    floor: string;
    beds: number;
    type: TafwijRoom['type'];
  }>({
    number: '',
    floor: '۱',
    beds: 4,
    type: 'خانوادگی',
  });

  // Room detail add guest form
  const [rdGuest, setRdGuest] = useState<{
    name: string;
    gender: 'مرد' | 'زن';
    relation: TafwijGuest['relation'];
  }>({
    name: '',
    gender: 'مرد',
    relation: 'سرپرست خانوار',
  });

  // Quick Setup Wizard state
  const [qsHotelId, setQsHotelId] = useState<string>(state.hotels[0]?.id || '');
  const [qsNewHotelName, setQsNewHotelName] = useState('');
  const [qsNewHotelCity, setQsNewHotelCity] = useState('کربلا');
  const [qsFloor, setQsFloor] = useState('۱');
  const [qsRoomsCount, setQsRoomsCount] = useState<Record<number, number>>({
    2: 0,
    3: 0,
    4: 0,
    5: 0,
    6: 0,
  });
  const [qsGroupsText, setQsGroupsText] = useState('');

  const backupFileRef = useRef<HTMLInputElement>(null);
  const qsFileRef = useRef<HTMLInputElement>(null);

  const activeHotel =
    state.hotels.find((h) => h.id === selectedHotelId) || state.hotels[0] || null;
  const hotelRooms = activeHotel
    ? state.rooms.filter((r) => r.hotelId === activeHotel.id)
    : [];
  const floors = Array.from(new Set(hotelRooms.map((r) => String(r.floor || '۱')))).sort(
    (a, b) => a.localeCompare(b, 'fa', { numeric: true })
  );
  const effectiveFloor = floors.includes(selectedFloor) ? selectedFloor : floors[0] || '۱';
  const floorRooms = hotelRooms.filter((r) => String(r.floor) === String(effectiveFloor));

  const roomGuests = (roomId: string) => state.guests.filter((g) => g.roomId === roomId);
  const roomFree = (r: TafwijRoom) => Math.max(0, r.beds - roomGuests(r.id).length);

  const totalBeds = state.rooms.reduce((s, r) => s + r.beds, 0);
  const usedBeds = state.guests.filter((g) => Boolean(g.roomId)).length;

  const genderConflict = (
    r: TafwijRoom,
    gender: 'مرد' | 'زن',
    relation: TafwijGuest['relation']
  ): string => {
    if (gender === 'زن' && r.type === 'ویژه آقایان') {
      return 'این اتاق «ویژه آقایان» است — تخصیص زن مجاز نیست.';
    }
    if (gender === 'مرد' && r.type === 'ویژه بانوان') {
      return 'این اتاق «ویژه بانوان» است — تخصیص مرد مجاز نیست.';
    }
    const existing = roomGuests(r.id);
    if (!existing.length) return '';
    const mixed = existing.some((x) => x.gender !== gender);
    if (!mixed) return '';
    const familyRels: TafwijGuest['relation'][] = [
      'سرپرست خانوار',
      'همسر',
      'فرزند',
      'پدر',
      'مادر',
      'خواهر',
      'برادر',
    ];
    if (
      r.type === 'خانوادگی' ||
      familyRels.includes(relation) ||
      existing.some((x) => familyRels.includes(x.relation))
    ) {
      return '';
    }
    return 'اختلاط جنسیتی فقط برای گروه‌های خانوادگی مجاز است.';
  };

  const nextAvailableBed = (r: TafwijRoom, currentGuests: TafwijGuest[]) => {
    const used = new Set(currentGuests.map((g) => g.bed));
    for (let b = 1; b <= r.beds; b++) {
      if (!used.has(b)) return b;
    }
    return currentGuests.length + 1;
  };

  const handleAddHotel = () => {
    if (!hotelDraft.name.trim()) {
      onToast('نام هتل را وارد کنید.', 'warn');
      return;
    }
    const newH: TafwijHotel = {
      id: uid(),
      groupNumber: activeGroup || undefined,
      name: hotelDraft.name.trim(),
      city: hotelDraft.city,
      manager: hotelDraft.manager.trim(),
      phone: hotelDraft.phone.trim(),
      address: hotelDraft.address.trim(),
      notes: '',
    };
    onChangeState({ ...state, hotels: [...state.hotels, newH] });
    setSelectedHotelId(newH.id);
    setHotelDraft({ name: '', city: 'کربلا', manager: '', phone: '', address: '' });
    setHotelFormOpen(false);
    onToast('هتل جدید اضافه شد.', 'ok');
  };

  const handleDeleteHotel = (id: string) => {
    if (state.rooms.some((r) => r.hotelId === id)) {
      onToast('ابتدا اتاق‌های این هتل را حذف کنید.', 'warn');
      return;
    }
    onChangeState({
      ...state,
      hotels: state.hotels.filter((h) => h.id !== id),
    });
    onToast('هتل حذف شد.');
  };

  const openAddRoomAt = (col: number, row: number) => {
    if (!activeHotel) {
      onToast('ابتدا یک هتل بسازید.', 'warn');
      return;
    }
    const suggested = String((hotelRooms.length + 1) + 100);
    setRoomDraft({ number: suggested, floor: effectiveFloor, beds: 4, type: 'خانوادگی' });
    setRoomModalCell({ col, row });
  };

  const handleCreateRoom = () => {
    if (!activeHotel || !roomModalCell) return;
    const num = roomDraft.number.trim();
    if (!num || roomDraft.beds < 1) {
      onToast('شماره اتاق و تعداد تخت معتبر وارد کنید.', 'warn');
      return;
    }
    const dup = state.rooms.some(
      (r) =>
        r.hotelId === activeHotel.id &&
        String(r.floor) === String(roomDraft.floor) &&
        r.number === num
    );
    if (dup) {
      onToast('این شماره اتاق در این طبقه قبلاً ثبت شده است.', 'warn');
      return;
    }
    const newRoom: TafwijRoom = {
      id: uid(),
      groupNumber: activeGroup || activeHotel.groupNumber || undefined,
      hotelId: activeHotel.id,
      number: num,
      floor: roomDraft.floor.trim() || '۱',
      beds: roomDraft.beds,
      type: roomDraft.type,
      col: roomModalCell.col,
      row: roomModalCell.row,
    };
    onChangeState({ ...state, rooms: [...state.rooms, newRoom] });
    setSelectedFloor(newRoom.floor);
    setRoomModalCell(null);
    onToast(`اتاق ${num} ثبت شد.`, 'ok');
  };

  const handleMoveRoom = (roomId: string, col: number, row: number) => {
    const r = state.rooms.find((x) => x.id === roomId);
    if (!r) return;
    const collision = state.rooms.find(
      (x) =>
        x.id !== r.id &&
        x.hotelId === r.hotelId &&
        String(x.floor) === String(r.floor) &&
        x.col === col &&
        x.row === row
    );
    if (collision) {
      onToast('این خانه توسط اتاق دیگری اشغال شده است.', 'warn');
      return;
    }
    onChangeState({
      ...state,
      rooms: state.rooms.map((x) => (x.id === roomId ? { ...x, col, row } : x)),
    });
    setMovingRoomId('');
    onToast('موقعیت اتاق در نقشه جابه‌جا شد.', 'ok');
  };

  const handleDeleteRoom = (roomId: string) => {
    if (roomGuests(roomId).length > 0) {
      onToast('ابتدا زائران این اتاق را خارج کنید.', 'warn');
      return;
    }
    onChangeState({ ...state, rooms: state.rooms.filter((r) => r.id !== roomId) });
    setActiveRoomId('');
    onToast('اتاق حذف شد.');
  };

  const handleAddGuestToActiveRoom = () => {
    const r = state.rooms.find((x) => x.id === activeRoomId);
    if (!r) return;
    if (roomFree(r) < 1) {
      onToast('ظرفیت این اتاق تکمیل است.', 'warn');
      return;
    }
    if (!rdGuest.name.trim()) {
      onToast('نام زائر را وارد کنید.', 'warn');
      return;
    }
    const err = genderConflict(r, rdGuest.gender, rdGuest.relation);
    if (err) {
      onToast(err, 'warn');
      return;
    }
    const current = roomGuests(r.id);
    const g: TafwijGuest = {
      id: uid(),
      groupNumber: activeGroup || r.groupNumber || undefined,
      name: rdGuest.name.trim(),
      nationalCode: '',
      gender: rdGuest.gender,
      relation: rdGuest.relation,
      ageGroup: 'بزرگسال',
      category: 'خانوادگی',
      planId: '',
      notes: '',
      roomId: r.id,
      bed: nextAvailableBed(r, current),
    };
    onChangeState({ ...state, guests: [...state.guests, g] });
    setRdGuest({ ...rdGuest, name: '' });
    onToast('زائر به اتاق اضافه شد.', 'ok');
  };

  const handleUnassignGuest = (guestId: string) => {
    onChangeState({
      ...state,
      guests: state.guests.map((g) => (g.id === guestId ? { ...g, roomId: '', bed: 0 } : g)),
    });
    onToast('زائر از اتاق خارج شد.');
  };

  const handleAssignGuest = (guestId: string, roomId: string) => {
    const g = state.guests.find((x) => x.id === guestId);
    const r = state.rooms.find((x) => x.id === roomId);
    if (!g || !r) return;
    if (roomFree(r) < 1) {
      onToast('ظرفیت اتاق تکمیل است.', 'warn');
      return;
    }
    const err = genderConflict(r, g.gender, g.relation);
    if (err) {
      onToast(err, 'warn');
      return;
    }
    const bed = nextAvailableBed(r, roomGuests(r.id));
    onChangeState({
      ...state,
      guests: state.guests.map((x) => (x.id === guestId ? { ...x, roomId: r.id, bed } : x)),
    });
    onToast('زائر به اتاق تخصیص یافت.', 'ok');
  };

  const handleAutoAllocate = () => {
    let nextGuests = [...state.guests];
    let assigned = 0;
    const pending = nextGuests.filter((g) => !g.roomId);
    if (!pending.length) {
      onToast('زائر بدون اتاق وجود ندارد.');
      return;
    }
    for (const g of pending) {
      const candidate = state.rooms.find((r) => {
        const occ = nextGuests.filter((x) => x.roomId === r.id);
        if (occ.length >= r.beds) return false;
        if (g.gender === 'زن' && r.type === 'ویژه آقایان') return false;
        if (g.gender === 'مرد' && r.type === 'ویژه بانوان') return false;
        return !occ.some((x) => x.gender !== g.gender);
      });
      if (candidate) {
        const occ = nextGuests.filter((x) => x.roomId === candidate.id);
        const bed = nextAvailableBed(candidate, occ);
        nextGuests = nextGuests.map((x) =>
          x.id === g.id ? { ...x, roomId: candidate.id, bed } : x
        );
        assigned++;
      }
    }
    onChangeState({ ...state, guests: nextGuests });
    onToast(`${toFaDigits(assigned)} زائر به‌صورت خودکار اسکان یافتند.`, 'ok');
  };

  // Parse Quick Setup groups
  const parsedGroups = qsGroupsText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) =>
      l
        .split(/[\t,،]|\s{2,}/)
        .map((s) => s.trim())
        .filter(Boolean)
    )
    .filter((g) => g.length > 0);

  const multiGroups = parsedGroups.filter((g) => g.length > 1);

  const handleQuickSetupApply = () => {
    let targetHotelId = qsHotelId;
    let nextHotels = [...state.hotels];
    if (!targetHotelId) {
      if (!qsNewHotelName.trim()) {
        onToast('نام هتل جدید را وارد کنید یا یک هتل انتخاب کنید.', 'warn');
        return;
      }
      const nh: TafwijHotel = {
        id: uid(),
        groupNumber: activeGroup || undefined,
        name: qsNewHotelName.trim(),
        city: qsNewHotelCity,
        manager: '',
        phone: '',
        address: '',
        notes: '',
      };
      nextHotels = [...nextHotels, nh];
      targetHotelId = nh.id;
    }

    const singles = parsedGroups.filter((g) => g.length === 1);
    if (singles.length) {
      onToast(
        `${toFaDigits(singles.length)} سطر تک‌نفره نادیده گرفته wurden (هر گروه حداقل ۲ نفر باشد).`,
        'warn'
      );
    }
    if (!multiGroups.length) {
      onToast('حداقل یک گروه با ۲ نفر یا بیشتر برای تخصیص لازم است.', 'warn');
      return;
    }

    let nextRooms = [...state.rooms];
    let roomCounter = nextRooms.filter((r) => r.hotelId === targetHotelId).length + 1;
    const occupiedCoords = new Set(
      nextRooms
        .filter((r) => r.hotelId === targetHotelId && String(r.floor) === qsFloor)
        .map((r) => `${r.col}-${r.row}`)
    );

    const findFreeSlot = () => {
      for (let row = 1; row <= 8; row++) {
        for (let col = 1; col <= 6; col++) {
          const k = `${col}-${row}`;
          if (!occupiedCoords.has(k)) {
            occupiedCoords.add(k);
            return { col, row };
          }
        }
      }
      return { col: 1, row: 1 };
    };

    for (const bedsNum of [2, 3, 4, 5, 6]) {
      const count = qsRoomsCount[bedsNum] || 0;
      for (let i = 0; i < count; i++) {
        const pos = findFreeSlot();
        nextRooms.push({
          id: uid(),
          groupNumber: activeGroup || undefined,
          hotelId: targetHotelId,
          number: String(100 + roomCounter++),
          floor: qsFloor.trim() || '۱',
          beds: bedsNum,
          type: 'خانوادگی',
          col: pos.col,
          row: pos.row,
        });
      }
    }

    let nextGuests = [...state.guests];
    const sorted = [...multiGroups].sort((a, b) => b.length - a.length);
    const relations: TafwijGuest['relation'][] = [
      'سرپرست خانوار',
      'همسر',
      'فرزند',
      'فرزند',
      'فرزند',
      'فرزند',
    ];
    let assignedGroups = 0;
    let unplacedGroups = 0;

    for (const grp of sorted) {
      const candidates = nextRooms
        .filter((r) => {
          if (r.hotelId !== targetHotelId) return false;
          const occ = nextGuests.filter((g) => g.roomId === r.id).length;
          return r.beds - occ >= grp.length;
        })
        .sort((a, b) => a.beds - b.beds);

      const targetRoom = candidates[0];
      if (!targetRoom) {
        unplacedGroups++;
        continue;
      }
      const gid = uid();
      grp.forEach((name, idx) => {
        const occ = nextGuests.filter((g) => g.roomId === targetRoom.id);
        nextGuests.push({
          id: uid(),
          groupNumber: activeGroup || targetRoom.groupNumber || undefined,
          name,
          nationalCode: '',
          gender: idx === 1 ? 'زن' : 'مرد',
          relation: relations[idx] || 'سایر',
          ageGroup: 'بزرگسال',
          category: 'خانوادگی',
          planId: '',
          notes: '',
          roomId: targetRoom.id,
          bed: nextAvailableBed(targetRoom, occ),
          groupId: gid,
        });
      });
      assignedGroups++;
    }

    onChangeState({
      ...state,
      hotels: nextHotels,
      rooms: nextRooms,
      guests: nextGuests,
    });
    setSelectedHotelId(targetHotelId);
    setSelectedFloor(qsFloor.trim() || '۱');
    setSubTab('map');
    onToast(
      `${toFaDigits(assignedGroups)} گروه اسکان داده شد${
        unplacedGroups ? ` (${toFaDigits(unplacedGroups)} گروه بدون اتاق کافی)` : ''
      }.`,
      'ok'
    );
  };

  const handleQsFile = async (file: File) => {
    try {
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf, { type: 'array' });
      const ws = wb.Sheets[wb.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json<string[]>(ws, { header: 1 });
      const text = rows
        .map((r) => r.map((c) => String(c ?? '').trim()).filter(Boolean).join('، '))
        .filter(Boolean)
        .join('\n');
      setQsGroupsText(text);
      onToast('گروه‌ها از فایل اکسل/CSV خوانده شد.', 'ok');
    } catch {
      onToast('خطا در خواندن فایل اکسل.', 'warn');
    }
  };

  const exportCsv = () => {
    const headers = ['نام', 'کد ملی', 'جنسیت', 'نسبت', 'هتل', 'طبقه', 'اتاق', 'تخت'];
    const lines = [headers.join(',')];
    state.guests.forEach((g) => {
      const r = state.rooms.find((x) => x.id === g.roomId);
      const h = r ? state.hotels.find((x) => x.id === r.hotelId) : undefined;
      const row = [
        g.name,
        g.nationalCode,
        g.gender,
        g.relation,
        h?.name || '',
        r?.floor || '',
        r?.number || '',
        g.bed || '',
      ].map((c) => `"${sanitizeSpreadsheetCell(c).replace(/"/g, '""')}"`);
      lines.push(row.join(','));
    });
    downloadTextFile('tafwij-guests.csv', `\uFEFF${lines.join('\r\n')}`, 'text/csv;charset=utf-8');
    onToast('خروجی CSV تفویج دانلود شد.', 'ok');
  };

  const exportJson = () => {
    downloadTextFile(
      'backup-tafwij.json',
      JSON.stringify(state, null, 2),
      'application/json;charset=utf-8'
    );
    onToast('فایل پشتیبان تفویج ذخیره شد.', 'ok');
  };

  const importJson = async (file: File) => {
    try {
      const txt = await file.text();
      const parsed = JSON.parse(txt);
      if (!Array.isArray(parsed?.hotels) || !Array.isArray(parsed?.rooms)) {
        onToast('ساختار فایل پشتیبان نامعتبر است.', 'warn');
        return;
      }
      onChangeState({
        hotels: parsed.hotels || [],
        rooms: parsed.rooms || [],
        plans: parsed.plans || [],
        guests: parsed.guests || [],
      });
      onToast('پشتیبان تفویج بازیابی شد.', 'ok');
    } catch {
      onToast('خطا در خواندن فایل پشتیبان.', 'warn');
    }
  };

  const loadSampleTafwij = () => {
    const hId = uid();
    const r1 = uid();
    const r2 = uid();
    const r3 = uid();
    const sampleHotels: TafwijHotel[] = [
      {
        id: hId,
        groupNumber: activeGroup || undefined,
        name: 'هتل انوارالهدی',
        city: 'کربلا',
        manager: 'حاج مهدی کریمی',
        phone: '07801234567',
        address: 'باب‌القبله امام حسین (ع)',
        notes: '',
      },
    ];
    const sampleRooms: TafwijRoom[] = [
      { id: r1, groupNumber: activeGroup || undefined, hotelId: hId, number: '۲۰۱', floor: '۲', beds: 3, type: 'خانوادگی', col: 1, row: 1 },
      { id: r2, groupNumber: activeGroup || undefined, hotelId: hId, number: '۲۰۲', floor: '۲', beds: 4, type: 'ویژه آقایان', col: 2, row: 1 },
      { id: r3, groupNumber: activeGroup || undefined, hotelId: hId, number: '۲۰۳', floor: '۲', beds: 4, type: 'ویژه بانوان', col: 3, row: 1 },
    ];
    const sampleGuests: TafwijGuest[] = [
      {
        id: uid(),
        groupNumber: activeGroup || undefined,
        name: 'محمدعلی رضایی',
        nationalCode: '0012345678',
        gender: 'مرد',
        relation: 'سرپرست خانوار',
        ageGroup: 'بزرگسال',
        category: 'خانوادگی',
        planId: '',
        notes: '',
        roomId: r1,
        bed: 1,
      },
      {
        id: uid(),
        groupNumber: activeGroup || undefined,
        name: 'زهرا رضایی',
        nationalCode: '0023456789',
        gender: 'زن',
        relation: 'همسر',
        ageGroup: 'بزرگسال',
        category: 'خانوادگی',
        planId: '',
        notes: '',
        roomId: r1,
        bed: 2,
      },
      {
        id: uid(),
        groupNumber: activeGroup || undefined,
        name: 'حسین احمدی',
        nationalCode: '0034567890',
        gender: 'مرد',
        relation: 'سایر',
        ageGroup: 'بزرگسال',
        category: 'انفرادی',
        planId: '',
        notes: '',
        roomId: r2,
        bed: 1,
      },
    ];
    onChangeState({
      hotels: [...state.hotels, ...sampleHotels],
      rooms: [...state.rooms, ...sampleRooms],
      plans: state.plans,
      guests: [...state.guests, ...sampleGuests],
    });
    setSelectedHotelId(hId);
    setSelectedFloor('۲');
    onToast('چیدمان نمونه هتل و اتاق‌ها بارگذاری شد.', 'ok');
  };

  const activeRoom = state.rooms.find((r) => r.id === activeRoomId) || null;

  return (
    <div className="space-y-5">
      {/* Group Context & KPI Bar */}
      <div className="no-print flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-3">
        <div className="text-xs font-bold text-slate-600 dark:text-slate-300">
          {lockedGroupNumber
            ? `تفویج اختصاصی گروه ${toFaDigits(lockedGroupNumber)}`
            : 'تفویج هتل‌ها و اتاق‌ها'}
        </div>
        {!lockedGroupNumber && (
          <div className="flex items-center gap-2">
            <label className="text-[11px] font-bold text-slate-500">برچسب گروه جدید:</label>
            <input
              dir="ltr"
              value={groupTag}
              onChange={(e) => setGroupTag(e.target.value)}
              placeholder="اختیاری (مثلاً 401)"
              className="w-32 p-1.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono-num text-center"
            />
          </div>
        )}
      </div>

      {/* Top KPI Bar + Sub-Navigation */}
      <div className="no-print grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs font-bold text-slate-500">هتل‌ها</div>
          <div className="text-2xl font-black mt-1 tabular-nums">{toFaDigits(state.hotels.length)}</div>
        </div>
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs font-bold text-slate-500">اتاق‌ها</div>
          <div className="text-2xl font-black mt-1 tabular-nums">{toFaDigits(state.rooms.length)}</div>
        </div>
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs font-bold text-slate-500">کل زائران تفویج</div>
          <div className="text-2xl font-black mt-1 tabular-nums">{toFaDigits(state.guests.length)}</div>
        </div>
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs font-bold text-teal-600">تخت خالی</div>
          <div className="text-2xl font-black mt-1 tabular-nums text-teal-700 dark:text-teal-300">
            {toFaDigits(Math.max(0, totalBeds - usedBeds))} / {toFaDigits(totalBeds)}
          </div>
        </div>
      </div>

      {/* Sub-navigation tabs */}
      <div className="no-print flex flex-wrap gap-1.5 p-1.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
        {(
          [
            ['map', 'پلان گرافیکی اتاق‌ها', Grid3X3],
            ['quick', 'چیدمان هوشمند خانوادگی', Zap],
            ['guests', 'فهرست زائران و اسکان', Users],
            ['hotels', 'مدیریت هتل‌ها', Building2],
            ['backup', 'پشتیبان و اکسل', Download],
          ] as const
        ).map(([id, label, Icon]) => (
          <button
            key={id}
            type="button"
            onClick={() => setSubTab(id)}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-extrabold transition ${
              subTab === id
                ? 'bg-teal-700 text-white'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Icon className="w-3.5 h-3.5" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {/* Interactive 6x8 Floor Plan Map */}
      {subTab === 'map' && (
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4">
          {!state.hotels.length ? (
            <div className="p-8 text-center space-y-3">
              <p className="text-sm font-bold text-slate-500">هنوز هتلی در تفویج ثبت نشده است.</p>
              <div className="flex flex-wrap justify-center gap-2">
                <button
                  type="button"
                  onClick={() => setSubTab('hotels')}
                  className="px-4 py-2 rounded-xl bg-teal-700 text-white text-xs font-extrabold"
                >
                  ثبت هتل جدید
                </button>
                <button
                  type="button"
                  onClick={() => setSubTab('quick')}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-extrabold"
                >
                  چیدمان سریع گروهی
                </button>
                <button
                  type="button"
                  onClick={loadSampleTafwij}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 text-amber-800 dark:text-amber-200 text-xs font-extrabold"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  بارگذاری نقشه نمونه
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="no-print flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={activeHotel?.id || ''}
                    onChange={(e) => setSelectedHotelId(e.target.value)}
                    className="p-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-extrabold"
                  >
                    {state.hotels.map((h) => (
                      <option key={h.id} value={h.id}>
                        {h.name} ({h.city})
                      </option>
                    ))}
                  </select>
                  <select
                    value={effectiveFloor}
                    onChange={(e) => setSelectedFloor(e.target.value)}
                    className="p-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-extrabold"
                  >
                    {(floors.length ? floors : ['۱', '۲', '۳']).map((f) => (
                      <option key={f} value={f}>
                        طبقه {f}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center gap-2">
                  {movingRoomId && (
                    <button
                      type="button"
                      onClick={() => setMovingRoomId('')}
                      className="px-3 py-1.5 rounded-xl bg-rose-600 text-white text-xs font-extrabold"
                    >
                      لغو جابه‌جایی
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-extrabold"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    چاپ نقشه طبقه
                  </button>
                </div>
              </div>

              {movingRoomId && (
                <div className="no-print p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-xs font-bold text-amber-800 dark:text-amber-200">
                  روی یکی از خانه‌های خالی زیر کلیک کنید تا اتاق انتخاب‌شده به آنجا منتقل شود.
                </div>
              )}

              {/* Print-only floor heading */}
              <div className="hidden print-only pb-3 border-b border-slate-300 mb-3 text-right">
                <h2 className="text-base font-black">
                  نقشه چیدمان اتاق‌ها · {activeHotel?.name} ({activeHotel?.city}) — طبقه {effectiveFloor}
                </h2>
              </div>

              {/* 6 columns x 8 rows Floor Grid */}
              <div className="overflow-x-auto pb-2">
                <div className="min-w-[680px] grid grid-cols-6 gap-2">
                  {Array.from({ length: 8 }, (_, rIdx) =>
                    Array.from({ length: 6 }, (_, cIdx) => {
                      const row = rIdx + 1;
                      const col = cIdx + 1;
                      const r = floorRooms.find(
                        (x) => Number(x.col) === col && Number(x.row) === row
                      );

                      if (!r) {
                        return (
                          <button
                            key={`${col}-${row}`}
                            type="button"
                            onClick={() =>
                              movingRoomId
                                ? handleMoveRoom(movingRoomId, col, row)
                                : openAddRoomAt(col, row)
                            }
                            className={`h-24 rounded-xl border border-dashed flex flex-col items-center justify-center gap-1 text-[11px] transition ${
                              movingRoomId
                                ? 'border-amber-500 bg-amber-50/60 dark:bg-amber-950/20 text-amber-700 font-extrabold'
                                : 'border-slate-200 dark:border-slate-800 text-slate-400 hover:border-teal-500 hover:text-teal-600'
                            }`}
                          >
                            <span>{movingRoomId ? 'انتقال به اینجا' : '+ افزودن اتاق'}</span>
                          </button>
                        );
                      }

                      const gs = roomGuests(r.id);
                      const occ = gs.length;
                      const full = occ >= r.beds;
                      const statusBg = full
                        ? 'border-rose-300 dark:border-rose-800 bg-rose-50/70 dark:bg-rose-950/25'
                        : occ > 0
                          ? 'border-amber-300 dark:border-amber-800 bg-amber-50/60 dark:bg-amber-950/20'
                          : 'border-emerald-300 dark:border-emerald-800 bg-emerald-50/60 dark:bg-emerald-950/20';

                      return (
                        <button
                          key={r.id}
                          type="button"
                          onClick={() => setActiveRoomId(r.id)}
                          className={`h-24 rounded-xl border p-2 text-right flex flex-col justify-between transition hover:shadow-sm ${statusBg} ${
                            movingRoomId === r.id ? 'ring-2 ring-teal-600' : ''
                          }`}
                        >
                          <div className="flex items-center justify-between w-full text-xs font-black">
                            <span>اتاق {r.number}</span>
                            <span className="tabular-nums">
                              {toFaDigits(occ)}/{toFaDigits(r.beds)}
                            </span>
                          </div>
                          <div className="text-[10px] text-slate-600 dark:text-slate-300 truncate w-full">
                            {gs.length ? gs.map((g) => g.name).join('، ') : 'خالی'}
                          </div>
                          <div className="text-[10px] font-bold text-slate-500">
                            {r.type}
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            </>
          )}
        </section>
      )}

      {/* Hotels Management */}
      {subTab === 'hotels' && (
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm sm:text-base font-black">هتل‌های طرف قرارداد</h3>
            <button
              type="button"
              onClick={() => setHotelFormOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-teal-700 text-white text-xs font-extrabold"
            >
              <Plus className="w-4 h-4" />
              افزودن هتل
            </button>
          </div>

          {hotelFormOpen && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 p-4 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <input
                  value={hotelDraft.name}
                  onChange={(e) => setHotelDraft({ ...hotelDraft, name: e.target.value })}
                  placeholder="نام هتل *"
                  className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs"
                />
                <select
                  value={hotelDraft.city}
                  onChange={(e) => setHotelDraft({ ...hotelDraft, city: e.target.value })}
                  className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-bold"
                >
                  <option value="کربلا">کربلا</option>
                  <option value="نجف">نجف</option>
                  <option value="کاظمین">کاظمین</option>
                  <option value="سامرا">سامرا</option>
                </select>
                <input
                  value={hotelDraft.manager}
                  onChange={(e) => setHotelDraft({ ...hotelDraft, manager: e.target.value })}
                  placeholder="مدیر هتل"
                  className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  dir="ltr"
                  value={hotelDraft.phone}
                  onChange={(e) => setHotelDraft({ ...hotelDraft, phone: e.target.value })}
                  placeholder="تلفن هتل"
                  className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-mono-num"
                />
                <input
                  value={hotelDraft.address}
                  onChange={(e) => setHotelDraft({ ...hotelDraft, address: e.target.value })}
                  placeholder="آدرس"
                  className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs"
                />
              </div>
              <button
                type="button"
                onClick={handleAddHotel}
                className="px-4 py-2 rounded-xl bg-teal-700 text-white text-xs font-extrabold"
              >
                ثبت هتل
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {state.hotels.map((h) => {
              const rCount = state.rooms.filter((r) => r.hotelId === h.id).length;
              return (
                <div
                  key={h.id}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-2.5"
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <h4 className="text-sm font-black">{h.name}</h4>
                      <p className="text-xs text-slate-500">{h.city} · {toFaDigits(rCount)} اتاق</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteHotel(h.id)}
                      className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedHotelId(h.id);
                      setSubTab('map');
                    }}
                    className="w-full py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-teal-700 hover:text-white text-xs font-extrabold transition"
                  >
                    مشاهده پلان طبقات
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Smart Quick Setup Wizard */}
      {subTab === 'quick' && (
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm sm:text-base font-black">چیدمان هوشمند و سریع خانواده‌ها</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                هر سطر یک خانواده/گروه وارد کنید (جداشده با کاما یا تب) تا اتاق‌های متناسب ساخته و تخصیص یابد.
              </p>
            </div>
            <button
              type="button"
              onClick={() => qsFileRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-extrabold"
            >
              <Upload className="w-3.5 h-3.5" />
              ورود از اکسل / CSV
            </button>
            <input
              ref={qsFileRef}
              type="file"
              accept=".xlsx,.xls,.csv"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleQsFile(f);
                e.target.value = '';
              }}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <select
              value={qsHotelId}
              onChange={(e) => setQsHotelId(e.target.value)}
              className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold"
            >
              <option value="">+ ساخت هتل جدید</option>
              {state.hotels.map((h) => (
                <option key={h.id} value={h.id}>
                  {h.name} ({h.city})
                </option>
              ))}
            </select>
            {!qsHotelId && (
              <>
                <input
                  value={qsNewHotelName}
                  onChange={(e) => setQsNewHotelName(e.target.value)}
                  placeholder="نام هتل جدید"
                  className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
                />
                <select
                  value={qsNewHotelCity}
                  onChange={(e) => setQsNewHotelCity(e.target.value)}
                  className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold"
                >
                  <option value="کربلا">کربلا</option>
                  <option value="نجف">نجف</option>
                  <option value="کاظمین">کاظمین</option>
                  <option value="سامرا">سامرا</option>
                </select>
              </>
            )}
            <input
              value={qsFloor}
              onChange={(e) => setQsFloor(e.target.value)}
              placeholder="طبقه (مثلاً ۱)"
              className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
            />
          </div>

          <div className="grid grid-cols-5 gap-2">
            {[2, 3, 4, 5, 6].map((beds) => (
              <div key={beds} className="space-y-1">
                <label className="text-[11px] font-bold text-slate-500 block">
                  تعداد اتاق {toFaDigits(beds)} تخته
                </label>
                <input
                  type="number"
                  min={0}
                  value={qsRoomsCount[beds] || 0}
                  onChange={(e) =>
                    setQsRoomsCount({ ...qsRoomsCount, [beds]: Number(e.target.value) || 0 })
                  }
                  className="w-full p-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono-num text-center"
                />
              </div>
            ))}
          </div>

          <textarea
            rows={5}
            value={qsGroupsText}
            onChange={(e) => setQsGroupsText(e.target.value)}
            placeholder={'محمد رضایی، فاطمه رضایی\nعلی احمدی، سمیه احمدی، حسن احمدی'}
            className="w-full p-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs leading-6"
          />

          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold text-slate-500">
              گروه‌های شناسایی‌شده: {toFaDigits(multiGroups.length)} گروه (
              {toFaDigits(parsedGroups.reduce((s, g) => s + g.length, 0))} نفر)
            </span>
            <button
              type="button"
              onClick={handleQuickSetupApply}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-black"
            >
              <Wand2 className="w-4 h-4" />
              ساخت اتاق‌ها و تخصیص هوشمند
            </button>
          </div>
        </section>
      )}

      {/* Guests List & Allocation */}
      {subTab === 'guests' && (
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <input
              type="search"
              value={guestSearch}
              onChange={(e) => setGuestSearch(e.target.value)}
              placeholder="جستجوی نام زائر در تفویج..."
              className="w-full sm:w-64 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
            />
            <button
              type="button"
              onClick={handleAutoAllocate}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-teal-700 text-white text-xs font-extrabold"
            >
              <Wand2 className="w-3.5 h-3.5" />
              تخصیص خودکار زائران بدون اتاق
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-right">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                  <th className="py-2 px-2 font-bold">نام</th>
                  <th className="py-2 px-2 font-bold">جنسیت / نسبت</th>
                  <th className="py-2 px-2 font-bold">اتاق فعلی</th>
                  <th className="py-2 px-2 font-bold">تغییر / خروج</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {state.guests
                  .filter((g) => !guestSearch || normalizeText(g.name).includes(normalizeText(guestSearch)))
                  .map((g) => {
                    const r = state.rooms.find((x) => x.id === g.roomId);
                    const h = r ? state.hotels.find((x) => x.id === r.hotelId) : undefined;
                    return (
                      <tr key={g.id} className="h-11">
                        <td className="px-2 font-bold">{g.name}</td>
                        <td className="px-2 text-slate-500">
                          {g.gender} · {g.relation}
                        </td>
                        <td className="px-2">
                          {r ? (
                            <span className="font-bold text-teal-700 dark:text-teal-300">
                              {h?.name} · اتاق {r.number} (تخت {toFaDigits(g.bed)})
                            </span>
                          ) : (
                            <span className="text-amber-600 font-bold">بدون اتاق</span>
                          )}
                        </td>
                        <td className="px-2">
                          <div className="flex items-center gap-1.5">
                            <select
                              value={g.roomId}
                              onChange={(e) => {
                                if (e.target.value) handleAssignGuest(g.id, e.target.value);
                                else handleUnassignGuest(g.id);
                              }}
                              className="p-1.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px]"
                            >
                              <option value="">بدون اتاق</option>
                              {state.rooms.map((rm) => (
                                <option key={rm.id} value={rm.id}>
                                  اتاق {rm.number} (خالی: {toFaDigits(roomFree(rm))})
                                </option>
                              ))}
                            </select>
                            <button
                              type="button"
                              onClick={() =>
                                onChangeState({
                                  ...state,
                                  guests: state.guests.filter((x) => x.id !== g.id),
                                })
                              }
                              className="p-1 text-rose-600"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Backup / CSV Export */}
      {subTab === 'backup' && (
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 grid grid-cols-1 sm:grid-cols-3 gap-3">
          <button
            type="button"
            onClick={exportJson}
            className="flex items-center justify-center gap-2 py-3 rounded-xl bg-teal-700 text-white text-xs font-extrabold"
          >
            <Download className="w-4 h-4" />
            دانلود پشتیبان JSON
          </button>
          <button
            type="button"
            onClick={exportCsv}
            className="flex items-center justify-center gap-2 py-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-extrabold"
          >
            <Download className="w-4 h-4" />
            دانلود خروجی CSV زائران
          </button>
          <button
            type="button"
            onClick={() => backupFileRef.current?.click()}
            className="flex items-center justify-center gap-2 py-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-extrabold"
          >
            <Upload className="w-4 h-4" />
            بازیابی فایل JSON
          </button>
          <input
            ref={backupFileRef}
            type="file"
            accept=".json,application/json"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) importJson(f);
              e.target.value = '';
            }}
          />
        </section>
      )}

      {/* Add Room Modal */}
      {roomModalCell && (
        <div className="fixed inset-0 z-[105] bg-slate-950/60 flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-black">افزودن اتاق جدید</h4>
              <button type="button" onClick={() => setRoomModalCell(null)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <input
                value={roomDraft.number}
                onChange={(e) => setRoomDraft({ ...roomDraft, number: e.target.value })}
                placeholder="شماره اتاق"
                className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
              />
              <input
                value={roomDraft.floor}
                onChange={(e) => setRoomDraft({ ...roomDraft, floor: e.target.value })}
                placeholder="طبقه"
                className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
              />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <input
                type="number"
                min={1}
                max={12}
                value={roomDraft.beds}
                onChange={(e) => setRoomDraft({ ...roomDraft, beds: Number(e.target.value) || 2 })}
                placeholder="تعداد تخت"
                className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
              />
              <select
                value={roomDraft.type}
                onChange={(e) =>
                  setRoomDraft({ ...roomDraft, type: e.target.value as TafwijRoom['type'] })
                }
                className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold"
              >
                <option value="خانوادگی">خانوادگی</option>
                <option value="معمولی">معمولی</option>
                <option value="ویژه آقایان">ویژه آقایان</option>
                <option value="ویژه بانوان">ویژه بانوان</option>
              </select>
            </div>
            <button
              type="button"
              onClick={handleCreateRoom}
              className="w-full py-2.5 rounded-xl bg-teal-700 text-white text-xs font-black"
            >
              ثبت اتاق در نقشه
            </button>
          </div>
        </div>
      )}

      {/* Room Detail Modal */}
      {activeRoom && (
        <div className="fixed inset-0 z-[105] bg-slate-950/60 flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4 max-h-[88vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <div>
                <h4 className="text-base font-black">
                  اتاق {activeRoom.number} (طبقه {activeRoom.floor} · {activeRoom.type})
                </h4>
                <p className="text-xs text-slate-500">
                  {toFaDigits(roomFree(activeRoom))} تخت خالی از {toFaDigits(activeRoom.beds)} تخت
                </p>
              </div>
              <button type="button" onClick={() => setActiveRoomId('')}>
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2">
              {roomGuests(activeRoom.id).map((g) => (
                <div
                  key={g.id}
                  className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 text-xs"
                >
                  <div>
                    <strong>{g.name}</strong>{' '}
                    <span className="text-slate-500">
                      (تخت {toFaDigits(g.bed)} · {g.relation} · {g.gender})
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleUnassignGuest(g.id)}
                    className="text-rose-600 font-bold"
                  >
                    خروج
                  </button>
                </div>
              ))}
            </div>

            {roomFree(activeRoom) > 0 && (
              <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
                <div className="text-xs font-black">افزودن زائر به این اتاق</div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input
                    value={rdGuest.name}
                    onChange={(e) => setRdGuest({ ...rdGuest, name: e.target.value })}
                    placeholder="نام و نام خانوادگی"
                    className="p-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
                  />
                  <select
                    value={rdGuest.gender}
                    onChange={(e) =>
                      setRdGuest({ ...rdGuest, gender: e.target.value as 'مرد' | 'زن' })
                    }
                    className="p-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold"
                  >
                    <option value="مرد">مرد</option>
                    <option value="زن">زن</option>
                  </select>
                  <select
                    value={rdGuest.relation}
                    onChange={(e) =>
                      setRdGuest({
                        ...rdGuest,
                        relation: e.target.value as TafwijGuest['relation'],
                      })
                    }
                    className="p-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold"
                  >
                    {['سرپرست خانوار', 'همسر', 'فرزند', 'پدر', 'مادر', 'خواهر', 'برادر', 'سایر'].map(
                      (r) => (
                        <option key={r} value={r}>
                          {r}
                        </option>
                      )
                    )}
                  </select>
                </div>
                <button
                  type="button"
                  onClick={handleAddGuestToActiveRoom}
                  className="px-4 py-2 rounded-xl bg-teal-700 text-white text-xs font-extrabold"
                >
                  ثبت در اتاق
                </button>
              </div>
            )}

            <div className="flex items-center justify-between pt-2 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => {
                  setMovingRoomId(activeRoom.id);
                  setActiveRoomId('');
                  onToast('خانه خالی مقصد را در نقشه انتخاب کنید.');
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-extrabold"
              >
                <Move className="w-3.5 h-3.5" />
                جابه‌جایی در نقشه
              </button>
              <button
                type="button"
                onClick={() => handleDeleteRoom(activeRoom.id)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 text-xs font-extrabold"
              >
                <Trash2 className="w-3.5 h-3.5" />
                حذف اتاق
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
