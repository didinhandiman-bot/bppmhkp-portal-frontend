import { useState } from 'react';
import { Globe2 } from 'lucide-react';
import { formatRupiah, formatTon } from '../../utils/formatters';
import type { TopDestinationItem } from '../../types/export';

interface TopDestinationsBarProps {
  /** Daftar negara tujuan dari endpoint `top-destinations`. */
  data: TopDestinationItem[];
}

/** Jumlah negara yang ditampilkan. */
const VISIBLE_COUNT = 5;

/**
 * Peta nama negara (case-insensitive) ke kode ISO-3166-1 alpha-2 untuk bendera.
 * Nama umum di data ekspor ditulis dalam Bahasa Indonesia maupun Inggris.
 */
const COUNTRY_ISO_MAP: Readonly<Record<string, string>> = {
  CHINA: 'cn',
  TIONGKOK: 'cn',
  'REPUBLIK RAKYAT TIONGKOK': 'cn',
  RRC: 'cn',
  VIETNAM: 'vn',
  'VIET NAM': 'vn',
  JEPANG: 'jp',
  JAPAN: 'jp',
  'AMERIKA SERIKAT': 'us',
  AMERIKA: 'us',
  USA: 'us',
  'UNITED STATES': 'us',
  'UNITED STATES OF AMERICA': 'us',
  THAILAND: 'th',
  MALAYSIA: 'my',
  SINGAPURA: 'sg',
  SINGAPORE: 'sg',
  'KOREA SELATAN': 'kr',
  'SOUTH KOREA': 'kr',
  KOREA: 'kr',
  FILIPINA: 'ph',
  PHILIPPINES: 'ph',
  TAIWAN: 'tw',
  'HONG KONG': 'hk',
  HONGKONG: 'hk',
  INDIA: 'in',
  AUSTRALIA: 'au',
  BELANDA: 'nl',
  NETHERLANDS: 'nl',
  'THE NETHERLANDS': 'nl',
  JERMAN: 'de',
  GERMANY: 'de',
  INGGRIS: 'gb',
  'UNITED KINGDOM': 'gb',
  UK: 'gb',
  ENGLAND: 'gb',
  PRANCIS: 'fr',
  FRANCE: 'fr',
  SPANYOL: 'es',
  SPAIN: 'es',
  ITALIA: 'it',
  ITALY: 'it',
  KANADA: 'ca',
  CANADA: 'ca',
  MESIR: 'eg',
  EGYPT: 'eg',
  'ARAB SAUDI': 'sa',
  'SAUDI ARABIA': 'sa',
  'UNI EMIRAT ARAB': 'ae',
  UAE: 'ae',
  'UNITED ARAB EMIRATES': 'ae',
  PAKISTAN: 'pk',
  BANGLADESH: 'bd',
  'SRI LANKA': 'lk',
  MYANMAR: 'mm',
  KAMBOJA: 'kh',
  CAMBODIA: 'kh',
  LAOS: 'la',
  BRUNEI: 'bn',
  'SELANDIA BARU': 'nz',
  'NEW ZEALAND': 'nz',
  BRASIL: 'br',
  BRAZIL: 'br',
  MEXIKO: 'mx',
  MEXICO: 'mx',
  RUSIA: 'ru',
  RUSSIA: 'ru',
  TURKI: 'tr',
  TURKEY: 'tr',
  'AFRIKA SELATAN': 'za',
  'SOUTH AFRICA': 'za',
  NIGERIA: 'ng',
  KENYA: 'ke',
  'PAPUA NUGINI': 'pg',
  'PAPUA NEW GUINEA': 'pg',
};

/** Normalisasi nama negara menjadi kunci pencarian peta. */
function normalizeCountryName(value: string): string {
  return value.trim().replace(/\s+/g, ' ').toUpperCase();
}

/** Menentukan kode ISO alpha-2 dari nama negara dan/atau kode mitra. */
function resolveIsoCode(nama: string, kodePartner?: string): string | null {
  const byName = COUNTRY_ISO_MAP[normalizeCountryName(nama)];
  if (byName) {
    return byName;
  }

  const partner = kodePartner?.trim().toLowerCase();
  if (partner && /^[a-z]{2}$/.test(partner)) {
    return partner;
  }

  return null;
}

/** Bendera negara bulat dengan fallback ikon globe bila gambar gagal dimuat. */
function CountryFlag({ isoCode, label }: { isoCode: string | null; label: string }) {
  const [failed, setFailed] = useState(false);

  if (!isoCode || failed) {
    return (
      <span
        className="flex h-7 w-7 items-center justify-center rounded-full border border-slate-200 bg-slate-100 text-slate-400 shadow-sm"
        aria-hidden="true"
      >
        <Globe2 className="h-4 w-4" />
      </span>
    );
  }

  return (
    <img
      src={`https://flagcdn.com/w40/${isoCode}.png`}
      alt={`Bendera ${label}`}
      loading="lazy"
      onError={() => setFailed(true)}
      className="h-7 w-7 rounded-full border border-slate-200 object-cover shadow-sm"
    />
  );
}

/**
 * Peringkat Top 5 negara tujuan ekspor sebagai progress bar horizontal.
 * Pangsa pasar diambil dari `sharePersentase` backend; bila tidak tersedia
 * nilainya dihitung ulang terhadap total lima negara teratas.
 */
export default function TopDestinationsBar({ data }: TopDestinationsBarProps) {
  const ranked = [...data]
    .sort((a, b) => b.totalNilaiRupiah - a.totalNilaiRupiah)
    .slice(0, VISIBLE_COUNT);

  if (ranked.length === 0) {
    return <p className="text-sm text-slate-500">Data negara tujuan tidak tersedia.</p>;
  }

  const totalNilai = ranked.reduce((sum, item) => sum + item.totalNilaiRupiah, 0);

  return (
    <div>
      <ol className="flex flex-col gap-1">
        {ranked.map((item, index) => {
          const share =
            item.sharePersentase > 0
              ? item.sharePersentase
              : totalNilai > 0
                ? (item.totalNilaiRupiah / totalNilai) * 100
                : 0;

          // Lebar bar mengikuti pangsa pasar, dengan batas minimum agar tetap terlihat.
          const widthPercent = Math.max(2, Math.min(100, share));
          const isoCode = resolveIsoCode(item.negara_tujuan, item.kode_negara_partner);
          const isTopRank = index === 0;

          return (
            <li
              key={`${item.kode_negara_partner}-${item.negara_tujuan}`}
              className="group flex flex-col gap-2 rounded-xl border border-transparent p-3 transition-all duration-200 hover:border-slate-200 hover:bg-slate-50/80"
            >
              <div className="flex items-center gap-3">
                <div className="relative shrink-0">
                  <CountryFlag isoCode={isoCode} label={item.negara_tujuan} />
                  <span
                    className={`absolute -left-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full text-[10px] font-bold ring-2 ring-white ${
                      isTopRank ? 'bg-amber-400 text-amber-950' : 'bg-slate-600 text-white'
                    }`}
                    aria-hidden="true"
                  >
                    {index + 1}
                  </span>
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="truncate text-sm font-semibold text-slate-800"
                      title={item.negara_tujuan}
                    >
                      {item.negara_tujuan}
                    </span>
                    <span className="shrink-0 rounded-full border border-sky-200/60 bg-sky-50 px-2.5 py-0.5 text-xs font-semibold text-[#0F3D68]">
                      {share.toFixed(2)}%
                    </span>
                  </div>

                  <div className="mt-1 flex items-center justify-between gap-2 text-xs text-slate-500">
                    <span className="font-medium text-slate-700">
                      {formatRupiah(item.totalNilaiRupiah)}
                    </span>
                    <span>{formatTon(item.totalNettoKg)}</span>
                  </div>
                </div>
              </div>

              <div
                className="h-2 w-full overflow-hidden rounded-full bg-slate-100"
                role="progressbar"
                aria-label={`Pangsa pasar ${item.negara_tujuan}`}
                aria-valuenow={share}
                aria-valuemin={0}
                aria-valuemax={100}
              >
                <div
                  className="h-full min-w-[6px] rounded-full bg-gradient-to-r from-[#0F3D68] via-[#1D4ED8] to-[#0284C7] transition-all duration-500 group-hover:brightness-110"
                  style={{ width: `${widthPercent}%` }}
                />
              </div>
            </li>
          );
        })}
      </ol>

      {ranked.length < VISIBLE_COUNT ? (
        <p className="mt-2 border-t border-slate-100 pt-3 text-xs text-slate-400">
          Menampilkan {ranked.length} dari {VISIBLE_COUNT} peringkat · {data.length} negara aktif
          pada periode terpilih.
        </p>
      ) : null}
    </div>
  );
}
