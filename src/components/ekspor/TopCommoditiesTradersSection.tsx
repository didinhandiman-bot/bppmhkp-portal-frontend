import { Building2, Package, Trophy, TriangleAlert } from 'lucide-react';
import { fetchTopCommoditiesTraders } from '../../services/exportService';
import { useMatrixData } from '../../hooks/useMatrixData';
import { formatRupiah, formatTon } from '../../utils/formatters';
import type { TopCommoditiesTradersResponse } from '../../types/export';

interface TopCommoditiesTradersSectionProps {
  /** Tanggal awal rentang (YYYY-MM-DD). */
  startDate?: string;
  /** Tanggal akhir rentang (YYYY-MM-DD). */
  endDate?: string;
  /** Kode UPT terpilih (sudah dinormalisasi). */
  kd_upt?: string;
}

/** Jumlah entitas yang ditampilkan per kolom. */
const VISIBLE_COUNT = 5;

/**
 * Menjaga nilai share tetap berada di 0–100 dan tidak pernah NaN/Infinity.
 * Backend sudah mengirim angka aman; guard ini melindungi dari payload rusak.
 */
function normalizeShare(value: number): number {
  const raw = Number(value);
  return Number.isFinite(raw) ? Math.max(0, Math.min(100, raw)) : 0;
}

/** Lebar bar: minimal 2% hanya bila share positif, sehingga nol tetap kosong. */
function progressWidth(share: number): number {
  return share > 0 ? Math.max(2, share) : 0;
}

/** Badge peringkat; peringkat #1 memakai aksen emas. */
function RankBadge({ rank }: { rank: number }) {
  const isTopRank = rank === 1;

  return (
    <span
      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold tabular-nums ${
        isTopRank ? 'bg-amber-400 text-amber-950' : 'bg-slate-100 text-slate-600'
      }`}
      aria-hidden="true"
    >
      {rank}
    </span>
  );
}

interface RankedRowProps {
  rank: number;
  name: string;
  totalNilaiRupiah: number;
  totalNettoKg: number;
  sharePersentase: number;
}

/** Satu baris peringkat dengan nilai, tonase, share, dan progress bar. */
function RankedRow({
  rank,
  name,
  totalNilaiRupiah,
  totalNettoKg,
  sharePersentase,
}: RankedRowProps) {
  const share = normalizeShare(sharePersentase);
  const widthPercent = progressWidth(share);

  return (
    <li className="group flex flex-col gap-2 rounded-xl border border-transparent p-3 transition-all duration-200 hover:border-slate-200 hover:bg-slate-50/80">
      <div className="flex items-center gap-3">
        <RankBadge rank={rank} />

        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <span className="truncate text-sm font-semibold text-slate-800" title={name}>
              {name}
            </span>
            <span className="shrink-0 rounded-full border border-sky-200/60 bg-sky-50 px-2.5 py-0.5 text-xs font-semibold tabular-nums text-[#0F3D68]">
              {share.toFixed(2)}%
            </span>
          </div>

          <div className="mt-1 flex items-center justify-between gap-2 text-xs text-slate-500">
            <span className="font-medium tabular-nums text-slate-700">
              {formatRupiah(totalNilaiRupiah)}
            </span>
            <span className="tabular-nums">{formatTon(totalNettoKg)}</span>
          </div>
        </div>
      </div>

      <div
        className="h-2 w-full overflow-hidden rounded-full bg-slate-100"
        role="progressbar"
        aria-label={`Pangsa nilai ${name}`}
        aria-valuenow={share}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        {widthPercent > 0 ? (
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#0F3D68] via-[#1D4ED8] to-[#0284C7] transition-all duration-500 group-hover:brightness-110"
            style={{ width: `${widthPercent}%` }}
          />
        ) : null}
      </div>
    </li>
  );
}

/** Skeleton dua kolom selama data dimuat. */
function SectionSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2" aria-busy="true" aria-live="polite">
      {Array.from({ length: 2 }).map((_, columnIndex) => (
        <div key={columnIndex} className="space-y-2">
          <div className="h-4 w-40 animate-pulse rounded bg-slate-100" />
          {Array.from({ length: 5 }).map((_, rowIndex) => (
            <div key={rowIndex} className="animate-pulse space-y-2 rounded-xl p-3">
              <div className="flex items-center gap-3">
                <div className="h-7 w-7 rounded-full bg-slate-100" />
                <div className="flex-1 space-y-1.5">
                  <div className="h-3 w-2/3 rounded bg-slate-100" />
                  <div className="h-2.5 w-1/3 rounded bg-slate-100" />
                </div>
              </div>
              <div className="h-2 w-full rounded-full bg-slate-100" />
            </div>
          ))}
        </div>
      ))}
      <p className="sr-only">Memuat top komoditas dan trader…</p>
    </div>
  );
}

/** Tampilan kesalahan dengan tombol coba ulang. */
function SectionError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div
      className="flex flex-col items-start gap-3 rounded-lg border border-rose-200 bg-rose-50 p-4 sm:flex-row sm:items-center sm:justify-between"
      role="alert"
    >
      <div className="flex items-start gap-2 text-sm text-rose-700">
        <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        <span>{message}</span>
      </div>

      <button
        type="button"
        onClick={onRetry}
        className="shrink-0 rounded-md border border-rose-300 px-3 py-1.5 text-sm font-semibold text-rose-700 transition-colors hover:bg-rose-100"
      >
        Coba lagi
      </button>
    </div>
  );
}

/** Pesan kosong per kolom. */
function EmptyColumn({ message }: { message: string }) {
  return <p className="rounded-xl bg-slate-50 px-3 py-6 text-center text-xs text-slate-500">{message}</p>;
}

/** Catatan jumlah data bila kurang dari lima. */
function PartialNote({ shown, total }: { shown: number; total: number }) {
  if (shown <= 0 || shown >= VISIBLE_COUNT) {
    return null;
  }

  return (
    <p className="mt-2 border-t border-slate-100 pt-2 text-xs text-slate-400">
      Menampilkan {shown} dari {VISIBLE_COUNT} peringkat · {total} entitas aktif pada periode terpilih.
    </p>
  );
}

/**
 * Kartu Top 5 Komoditas & Top 5 Trader.
 *
 * Memakai `useMatrixData` agar pemuatan/error terisolasi dari KPI dan analitik
 * utama. Filter yang diteruskan hanya periode dan UPT, sesuai kebutuhan kartu.
 */
export default function TopCommoditiesTradersSection({
  startDate,
  endDate,
  kd_upt,
}: TopCommoditiesTradersSectionProps) {
  const { data, isLoading, errorMessage, reload } = useMatrixData<TopCommoditiesTradersResponse>(
    fetchTopCommoditiesTraders,
    { startDate, endDate, kd_upt },
  );

  const commodities = (data?.topKomoditas ?? []).slice(0, VISIBLE_COUNT);
  const traders = (data?.topTrader ?? []).slice(0, VISIBLE_COUNT);
  const totalCommodities = data?.topKomoditas.length ?? 0;
  const totalTraders = data?.topTrader.length ?? 0;

  return (
    <section
      className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
      aria-label="Top komoditas dan trader ekspor"
    >
      <div className="mb-5 flex items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-800">
            <span
              className="h-4 w-1 rounded-full bg-gradient-to-b from-[#0F3D68] to-[#0284C7]"
              aria-hidden="true"
            />
            Top Komoditas &amp; Trader
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Berdasarkan nilai ekspor tertinggi pada periode dan UPT yang aktif.
          </p>
        </div>

        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-50 text-slate-500">
          <Trophy className="h-4 w-4" aria-hidden="true" />
        </span>
      </div>

      {isLoading ? <SectionSkeleton /> : null}

      {!isLoading && errorMessage !== null ? (
        <SectionError message={errorMessage} onRetry={reload} />
      ) : null}

      {!isLoading && errorMessage === null ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Top 5 Komoditas */}
          <div>
            <div className="mb-2 flex items-center justify-between px-3">
              <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <Package className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                Top 5 Komoditas
              </h3>
              <span className="text-xs font-medium tabular-nums text-slate-400">
                {commodities.length}/{VISIBLE_COUNT}
              </span>
            </div>

            {commodities.length === 0 ? (
              <EmptyColumn message="Data komoditas belum tersedia untuk filter ini." />
            ) : (
              <ol className="flex flex-col gap-1">
                {commodities.map((item, index) => (
                  <RankedRow
                    key={item.nama}
                    rank={index + 1}
                    name={item.nama}
                    totalNilaiRupiah={item.totalNilaiRupiah}
                    totalNettoKg={item.totalNettoKg}
                    sharePersentase={item.sharePersentase}
                  />
                ))}
              </ol>
            )}

            <PartialNote shown={commodities.length} total={totalCommodities} />
          </div>

          {/* Top 5 Trader */}
          <div>
            <div className="mb-2 flex items-center justify-between px-3">
              <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <Building2 className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                Top 5 Trader
              </h3>
              <span className="text-xs font-medium tabular-nums text-slate-400">
                {traders.length}/{VISIBLE_COUNT}
              </span>
            </div>

            {traders.length === 0 ? (
              <EmptyColumn message="Data trader belum tersedia untuk filter ini." />
            ) : (
              <ol className="flex flex-col gap-1">
                {traders.map((item, index) => (
                  <RankedRow
                    key={`${item.kode_trader}-${item.nama_trader}-${index}`}
                    rank={index + 1}
                    name={item.nama_trader || item.kode_trader || 'Tanpa nama'}
                    totalNilaiRupiah={item.totalNilaiRupiah}
                    totalNettoKg={item.totalNettoKg}
                    sharePersentase={item.sharePersentase}
                  />
                ))}
              </ol>
            )}

            <PartialNote shown={traders.length} total={totalTraders} />
          </div>
        </div>
      ) : null}
    </section>
  );
}
