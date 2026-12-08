import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

export const PAGE_SIZE_ALL = 999999;

export function paginateList<T>(
  items: T[],
  currentPage: number,
  pageSize: number
): {
  pageItems: T[];
  safePage: number;
  totalPages: number;
  effectivePageSize: number;
  startIndex: number;
  endIndex: number;
} {
  const total = items.length;
  const effectivePageSize =
    pageSize >= PAGE_SIZE_ALL ? Math.max(1, total) : Math.max(1, pageSize);
  const totalPages = Math.max(1, Math.ceil(total / effectivePageSize));
  const safePage = Math.min(Math.max(1, currentPage), totalPages);
  const startIndex = (safePage - 1) * effectivePageSize;
  const endIndex = Math.min(safePage * effectivePageSize, total);
  const pageItems = items.slice(startIndex, endIndex);
  return {
    pageItems,
    safePage,
    totalPages,
    effectivePageSize,
    startIndex,
    endIndex,
  };
}

interface ListPaginationBarProps {
  totalItems: number;
  currentPage: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
  itemLabel?: string;
  pageSizeOptions?: number[];
  compact?: boolean;
  className?: string;
}

export const ListPaginationBar: React.FC<ListPaginationBarProps> = ({
  totalItems,
  currentPage,
  pageSize,
  onPageChange,
  onPageSizeChange,
  itemLabel = 'registro(s)',
  pageSizeOptions = [10, 20, 50, 100],
  compact = false,
  className = '',
}) => {
  if (totalItems <= 0) return null;

  const effectivePageSize =
    pageSize >= PAGE_SIZE_ALL ? Math.max(1, totalItems) : Math.max(1, pageSize);
  const totalPages = Math.max(1, Math.ceil(totalItems / effectivePageSize));
  const safePage = Math.min(Math.max(1, currentPage), totalPages);
  const start = (safePage - 1) * effectivePageSize + 1;
  const end = Math.min(safePage * effectivePageSize, totalItems);

  return (
    <div
      className={`flex flex-col sm:flex-row items-center justify-between gap-2.5 bg-white ${
        compact ? 'px-3 py-2 rounded-xl' : 'px-4 sm:pr-20 py-3 rounded-2xl'
      } border border-slate-200 text-xs text-slate-600 ${className}`}
    >
      <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2.5">
        <span>
          Mostrando <strong>{start}–{end}</strong> de <strong>{totalItems}</strong> {itemLabel}
        </span>
        <label className="inline-flex items-center gap-1.5 text-slate-500">
          <span className="hidden sm:inline">Exibir:</span>
          <select
            aria-label={`Quantidade de ${itemLabel} por página`}
            value={pageSize}
            onChange={(e) => {
              onPageSizeChange(Number(e.target.value));
              onPageChange(1);
            }}
            className="px-2.5 py-1 text-xs font-semibold border border-slate-300 rounded-lg bg-slate-50 hover:bg-white text-slate-800 cursor-pointer focus:outline-none focus:border-blue-600"
          >
            {pageSizeOptions.map((opt) => (
              <option key={opt} value={opt}>
                {opt} / pág
              </option>
            ))}
            <option value={PAGE_SIZE_ALL}>Todos ({totalItems})</option>
          </select>
        </label>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          disabled={safePage <= 1}
          onClick={() => onPageChange(Math.max(1, safePage - 1))}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 font-semibold text-slate-700 disabled:opacity-40 cursor-pointer transition-colors"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
          <span>Anterior</span>
        </button>
        <span className="font-semibold text-slate-800 whitespace-nowrap">
          Página {safePage} de {totalPages}
        </span>
        <button
          type="button"
          disabled={safePage >= totalPages}
          onClick={() => onPageChange(Math.min(totalPages, safePage + 1))}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 font-semibold text-slate-700 disabled:opacity-40 cursor-pointer transition-colors"
        >
          <span>Próxima</span>
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
