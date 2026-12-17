import {
  Activity,
  FileCheck2,
  FileText,
  Layers,
  Ship,
  Sprout,
  Wallet,
} from 'lucide-react';
import type { ReactNode } from 'react';
import type { DashboardSummaryKpi } from '../../types/dashboard';

export interface DashboardMetricCardsProps {
  scopeLimited?: boolean;
  data: DashboardSummaryKpi | null;
  isLoading: boolean;
}

/** Angka bulat dengan pemisah ribuan gaya Indonesia. */
function formatCount(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  return new Intl.NumberFormat('id-ID').format(safe);
}

/**
 * Volume ekspor ditampilkan dalam ton dengan pembulatan 2 desimal.
 *
 * `totalVolumeTon` dari backend = kg / 1000, jadi untuk nilai kecil (mis. 0,4
 * ton) pembulatan ini masih informatif; kilogram mentah dicetak sebagai
 * catatan kecil agar angkanya tidak hilang begitu saja.
 */
function formatTon(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  return new Intl.NumberFormat('id-ID', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(safe);
}

/** Rupiah penuh; ringkas ke ribuan/jutaan agar tidak memenuhi kartu. */
function formatRupiah(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(safe);
}

/** Ringkas rupiah ke satuan besar: rb / jt / M / M. */
function formatRupiahRingkas(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  const absolute = Math.abs(safe);
  if (absolute >= 1e12) return `Rp ${(safe / 1e12).toFixed(1).replace('.', ',')} T`;
  if (absolute >= 1e9) return `Rp ${(safe / 1e9).toFixed(1).replace('.', ',')} M`;
  if (absolute >= 1e6) return `Rp ${(safe / 1e6).toFixed(1).replace('.', ',')} jt`;
  if (absolute >= 1e3) return `Rp ${(safe / 1e3).toFixed(0)} rb`;
  return formatRupiah(safe);
}

function CardSkeleton() {
  return (
    <div
      className="flex animate-pulse flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm"
      aria-hidden="true"
    >
      <div className="h-1.5 w-full bg-slate-200" />
      <div className="p-5">
        <div className="flex items-center justify-between">
          <div className="h-3 w-32 rounded bg-slate-200" />
          <div className="h-11 w-11 rounded-xl bg-slate-200" />
        </div>
        <div className="mt-4 h-8 w-36 rounded bg-slate-200" />
        <div className="mt-3 h-3 w-24 rounded bg-slate-100" />
        <div className="mt-4 h-3 w-full rounded bg-slate-100" />
      </div>
    </div>
  );
}

/** Baris rincian dengan ikon/bullet di sisi label. */
function DetailRow({
  icon,
  label,
  value,
  valueClassName = 'text-slate-700',
}: {
  icon: ReactNode;
  label: string;
  value: string;
  valueClassName?: string;
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="flex items-center gap-1.5 text-xs text-slate-500">
        {icon}
        {label}
      </span>
      <span className={`text-xs font-semibold tabular-nums ${valueClassName}`}>{value}</span>
    </div>
  );
}

/** Header kartu: judul, keterangan kecil, dan badge ikon. */
function CardHeader({
  title,
  eyebrow,
  icon,
  iconClassName,
}: {
  title: string;
  eyebrow: string;
  icon: ReactNode;
  iconClassName: string;
}) {
  return (
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <p className="text-sm font-semibold text-slate-700">{title}</p>
        <p className="mt-0.5 text-[11px] font-medium uppercase tracking-wider text-slate-400">
          {eyebrow}
        </p>
      </div>
      <span
        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${iconClassName}`}
      >
        {icon}
      </span>
    </div>
  );
}

/**
 * Empat kartu metrik lintas pilar: Ekspor, Pasca Panen, Primer, dan total
 * nasional.
 *
 * Kolom: 1 di mobile, 2 di tablet, 4 di desktop.
 */
export default function DashboardMetricCards({ data, isLoading, scopeLimited = false }: DashboardMetricCardsProps) {
  if (isLoading) {
    return (
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <CardSkeleton key={index} />
        ))}
      </div>
    );
  }

  const kpi = data;
  const ekspor = kpi?.ekspor;
  const pascaPanen = kpi?.pascaPanen;
  const primer = kpi?.primer;

  /*
   * Aturan bisnis: 9 sertifikasi mutu BPPMHKP = 3 Pasca Panen
   * (SKP + HACCP + SPDI) + 6 layanan Primer.
   *
   * Total ini dihitung ulang di frontend, bukan diambil dari
   * `pascaPanen.totalSertifikatTerbit`, karena angka backend itu = SKP + SMKHP
   * + HACCP sehingga masih memasukkan SMKHP. SPDI belum ada di backend, jadi
   * selalu 0 sampai repository mengirimkannya.
   */
  const totalSkp = pascaPanen?.skp.total ?? 0;
  const totalHaccp = pascaPanen?.haccp.total ?? 0;
  const totalSpdi = pascaPanen?.spdi ?? 0;
  const totalPascaPanen = totalSkp + totalHaccp + totalSpdi;
  const totalPrimer = primer?.totalSertifikat ?? 0;
  const totalNasional = totalPascaPanen + totalPrimer;

  /* Rasio kontribusi untuk mini stacked bar (presentasi, bukan perubahan data). */
  const pascaPersen = totalNasional > 0 ? (totalPascaPanen / totalNasional) * 100 : 0;
  const primerPersen = totalNasional > 0 ? (totalPrimer / totalNasional) * 100 : 0;

  const cardClass =
    'group flex flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md';

  return (
    <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-4">
      {/* 1. Sektor Ekspor */}
      <article className={cardClass}>
        <div className="h-1.5 w-full bg-gradient-to-r from-blue-600 to-cyan-500" />
        <div className="flex flex-1 flex-col p-5">
          <CardHeader
            title="Sektor Ekspor"
            eyebrow="Volume & Nilai"
            icon={<Ship className="h-5 w-5" aria-hidden="true" />}
            iconClassName="bg-blue-50 text-blue-600"
          />

          <div className="mt-4">
            <p className="text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
              {formatTon(ekspor?.totalVolumeTon ?? 0)}
              <span className="ml-1 text-sm font-semibold text-slate-500">Ton</span>
            </p>
            <p className="mt-1 text-xs tabular-nums text-slate-500">
              {formatCount(ekspor?.totalVolumeKg ?? 0)} kg volume bersih
            </p>
          </div>

          <div className="mt-4 flex flex-1 flex-col gap-2">
            <DetailRow
              icon={<Activity className="h-3.5 w-3.5 text-blue-500" aria-hidden="true" />}
              label="Total Frekuensi"
              value={formatCount(ekspor?.totalFrekuensi ?? 0)}
            />
            <DetailRow
              icon={<FileText className="h-3.5 w-3.5 text-blue-500" aria-hidden="true" />}
              label="Total Pengajuan"
              value={formatCount(ekspor?.totalPengajuan ?? 0)}
            />
            <div className="flex items-center justify-between gap-3 rounded-lg bg-emerald-50/80 px-2.5 py-1.5">
              <span className="flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                <Wallet className="h-3.5 w-3.5" aria-hidden="true" />
                Nilai Ekspor
              </span>
              <span className="text-xs font-semibold tabular-nums text-emerald-700">
                {formatRupiahRingkas(ekspor?.totalNilaiRupiah ?? 0)}
              </span>
            </div>
          </div>
        </div>
      </article>

      {/* 2. Sertifikasi Pasca Panen */}
      <article className={cardClass}>
        <div className="h-1.5 w-full bg-gradient-to-r from-emerald-600 to-teal-500" />
        <div className="flex flex-1 flex-col p-5">
          <CardHeader
            title="Sertifikasi Pasca Panen"
            eyebrow="Mutu Pasca Panen"
            icon={<FileCheck2 className="h-5 w-5" aria-hidden="true" />}
            iconClassName="bg-emerald-50 text-emerald-600"
          />

          <div className="mt-4">
            <p className="text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
              {formatCount(totalPascaPanen)}
            </p>
            <p className="mt-1 text-xs font-medium text-slate-500">SKP + HACCP + SPDI</p>
          </div>
          {/*
           * Baris SMKHP dihapus sesuai aturan bisnis: SMKHP tidak dihitung sebagai
           * sertifikasi pasca panen, sedangkan angka backend
           * `totalSertifikatTerbit` masih menghitungnya. Baris Pending juga
           * dihapus karena kartu ini hanya menampilkan sertifikat terbit.
           */}
          <div className="mt-4 flex flex-col">
            <div className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-100">
              <div className="flex items-center justify-between px-3 py-2">
                <span className="flex items-center gap-1.5 text-xs text-slate-500">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
                  SKP
                </span>
                <span className="text-xs font-semibold tabular-nums text-slate-700">
                  {formatCount(totalSkp)}
                </span>
              </div>
              <div className="flex items-center justify-between px-3 py-2">
                <span className="flex items-center gap-1.5 text-xs text-slate-500">
                  <span className="h-1.5 w-1.5 rounded-full bg-teal-500" aria-hidden="true" />
                  HACCP
                </span>
                <span className="text-xs font-semibold tabular-nums text-slate-700">
                  {formatCount(totalHaccp)}
                </span>
              </div>
              <div className="flex items-center justify-between px-3 py-2">
                <span className="flex items-center gap-1.5 text-xs text-slate-500">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-300" aria-hidden="true" />
                  SPDI
                </span>
                <span className="text-xs font-semibold tabular-nums text-slate-700">
                  {formatCount(totalSpdi)}
                </span>
              </div>
            </div>
          </div>
        </div>
      </article>

      {/* 3. Sertifikasi Primer */}
      <article className={cardClass}>
        <div className="h-1.5 w-full bg-gradient-to-r from-amber-500 to-orange-500" />
        <div className="flex flex-1 flex-col p-5">
          <CardHeader
            title="Sertifikasi Primer"
            eyebrow="6 Layanan Budidaya"
            icon={<Sprout className="h-5 w-5" aria-hidden="true" />}
            iconClassName="bg-amber-50 text-amber-600"
          />

          <div className="mt-4">
            <p className="text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
              {formatCount(primer?.totalSertifikat ?? 0)}
            </p>
            <p className="mt-1 text-xs font-medium text-slate-500">
              CPIB, CBIB, CPPIB, CPOIB, CDOIB, CPIB Kapal
            </p>
          </div>
          {/*
           * Rincian per jenis izin. Urutannya mengikuti urutan pada
           * `primerRepository.getAggregatedSummary` supaya mudah dicocokkan dengan
           * query backend.
           */}
          <div className="mt-3 flex flex-1 flex-col justify-end">
            <div className="divide-y divide-slate-100">
              {[
                { label: 'CPIB', value: primer?.detail?.cpib ?? 0 },
                { label: 'CBIB', value: primer?.detail?.cbib ?? 0 },
                { label: 'CPPIB', value: primer?.detail?.cppib ?? 0 },
                { label: 'CPOIB', value: primer?.detail?.cpoib ?? 0 },
                { label: 'CDOIB', value: primer?.detail?.cdoib ?? 0 },
                { label: 'CPIB Kapal', value: primer?.detail?.cpibKapal ?? 0 },
              ].map((item) => (
                <div
                  key={item.label}
                  className="flex items-center justify-between gap-3 py-1.5 text-xs sm:text-sm"
                >
                  <span className="flex items-center gap-1.5 text-xs text-slate-500 sm:text-[13px]">
                    <span className="h-1.5 w-1.5 rounded-full bg-amber-400" aria-hidden="true" />
                    {item.label}
                  </span>
                  <span className="text-xs font-semibold tabular-nums text-slate-700 sm:text-[13px]">
                    {formatCount(item.value)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </article>

      {/* 4. Total Sertifikasi Nasional */}
      <article className={cardClass}>
        <div className="h-1.5 w-full bg-gradient-to-r from-indigo-600 to-violet-500" />
        <div className="flex flex-1 flex-col p-5">
          <CardHeader
            title={scopeLimited ? 'Total Sertifikasi Wilayah UPT' : 'Total Sertifikasi Nasional'}
            eyebrow="Agregat Lintas Pilar"
            icon={<Layers className="h-5 w-5" aria-hidden="true" />}
            iconClassName="bg-indigo-50 text-indigo-600"
          />

          <div className="mt-4">
            <p className="text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
              {formatCount(totalNasional)}
            </p>
            <p className="mt-1 text-xs font-medium text-slate-500">
              9 sertifikasi mutu (SKP + HACCP + SPDI + 6 layanan primer)
            </p>
          </div>
          {/*
           * `totalNasional` dihitung ulang di frontend. Nilai
           * `kpi.totalSertifikasiNasional` dari backend tidak dipakai lagi karena
           * dihitung dari `pascaPanen.totalSertifikatTerbit` yang masih
           * memasukkan SMKHP.
           */}
          <div className="mt-4 flex flex-col gap-3">
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between gap-3">
                <span className="flex items-center gap-1.5 text-xs text-slate-500">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
                  Kontribusi Pasca Panen
                </span>
                <span className="text-xs font-semibold tabular-nums text-emerald-700">
                  {formatCount(totalPascaPanen)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="flex items-center gap-1.5 text-xs text-slate-500">
                  <span className="h-1.5 w-1.5 rounded-full bg-amber-400" aria-hidden="true" />
                  Kontribusi Primer
                </span>
                <span className="text-xs font-semibold tabular-nums text-amber-600">
                  {formatCount(totalPrimer)}
                </span>
              </div>
            </div>

            <div>
              <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full bg-gradient-to-r from-emerald-500 to-teal-400"
                  style={{ width: `${pascaPersen}%` }}
                  aria-hidden="true"
                />
                <div
                  className="h-full bg-gradient-to-r from-amber-400 to-orange-400"
                  style={{ width: `${primerPersen}%` }}
                  aria-hidden="true"
                />
              </div>
              <div className="mt-1.5 flex items-center justify-between text-[10px] font-medium tabular-nums text-slate-400">
                <span>Pasca Panen {pascaPersen.toFixed(0)}%</span>
                <span>Primer {primerPersen.toFixed(0)}%</span>
              </div>
            </div>
          </div>
        </div>
      </article>
    </div>
  );
}
