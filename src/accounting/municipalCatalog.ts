import { MunicipalCatalogData, MunicipalCatalogEntry } from './types';

let cachedCatalog: MunicipalCatalogData | null = null;

function normalizeText(value: string): string {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function setMunicipalCatalogCache(data: MunicipalCatalogData): void {
  cachedCatalog = data;
}

export async function loadMunicipalCatalog(): Promise<MunicipalCatalogData> {
  if (cachedCatalog) {
    return cachedCatalog;
  }

  if (typeof window !== 'undefined' && typeof fetch === 'function') {
    const response = await fetch('/fiscal/municipios_nfse_5571.json');
    if (!response.ok) {
      throw new Error(`Falha ao carregar catálogo municipal NFS-e (${response.status}).`);
    }
    const data = (await response.json()) as MunicipalCatalogData;
    cachedCatalog = data;
    return data;
  }

  // Fallback para ambiente Node/tsx (testes automatizados)
  const fsSpec = 'node:' + 'fs';
  const pathSpec = 'node:' + 'path';
  const fs = (await import(/* @vite-ignore */ fsSpec)) as typeof import('node:fs');
  const path = (await import(/* @vite-ignore */ pathSpec)) as typeof import('node:path');
  const filePath = path.resolve(process.cwd(), 'public/fiscal/municipios_nfse_5571.json');
  const raw = fs.readFileSync(filePath, 'utf-8');
  const data = JSON.parse(raw) as MunicipalCatalogData;
  cachedCatalog = data;
  return data;
}

export function getMunicipioByIbge(
  catalog: MunicipalCatalogData,
  ibge: string
): MunicipalCatalogEntry | undefined {
  const cleanIbge = String(ibge ?? '').replace(/\D/g, '').padStart(7, '0');
  return catalog.municipios.find((m) => m.ibge === cleanIbge);
}

export interface MunicipalSearchOptions {
  query?: string;
  uf?: string;
  emissorNacionalOnly?: boolean;
  page?: number;
  pageSize?: number;
}

export function searchMunicipalCatalog(
  catalog: MunicipalCatalogData,
  options: MunicipalSearchOptions = {}
): {
  items: MunicipalCatalogEntry[];
  total: number;
  page: number;
  totalPages: number;
} {
  const q = normalizeText(options.query ?? '');
  const uf = String(options.uf ?? '').trim().toUpperCase();
  const pageSize = Math.max(1, Math.min(100, options.pageSize ?? 25));

  const filtered = catalog.municipios.filter((m) => {
    if (uf && m.uf !== uf) return false;
    if (options.emissorNacionalOnly && !m.emiNac) return false;
    if (!q) return true;
    return (
      m.ibge.includes(q) ||
      normalizeText(m.nome).includes(q) ||
      normalizeText(m.fonte).includes(q)
    );
  });

  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.max(1, Math.min(totalPages, options.page ?? 1));
  const start = (page - 1) * pageSize;

  return {
    items: filtered.slice(start, start + pageSize),
    total,
    page,
    totalPages,
  };
}
