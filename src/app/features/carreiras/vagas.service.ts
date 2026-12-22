import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../../environments/environment';

// Vagas publicadas no Strapi. Rascunhos não aparecem sem autenticação.
const API_VAGAS = `${environment.strapiUrl}/api/vagas`;

const CAMPOS_LISTA = ['title', 'slug', 'descritivo', 'updatedAt'];
const CAMPOS_DETALHE = [...CAMPOS_LISTA, 'conteudo'];

export interface Vaga {
  title: string;
  slug: string;
  descritivo: string | null;
  /** Data da última atualização, no formato ISO do Strapi. */
  updatedAt: string;
}

export interface VagaDetalhe extends Vaga {
  /** Conteúdo em Markdown (campo rich text do Strapi). */
  conteudo: string | null;
}

interface ColecaoResponse<T> {
  data: T[];
}

function comCampos(params: HttpParams, campos: string[]): HttpParams {
  return campos.reduce((acc, campo, i) => acc.set(`fields[${i}]`, campo), params);
}

@Injectable({ providedIn: 'root' })
export class VagasService {
  private readonly http = inject(HttpClient);

  /** Uma vaga pelo slug, ou `null` se não existir ou não estiver publicada. */
  buscarPorSlug(slug: string): Observable<VagaDetalhe | null> {
    const params = comCampos(
      new HttpParams().set('filters[slug][$eq]', slug).set('pagination[pageSize]', '1'),
      CAMPOS_DETALHE,
    );
    return this.http
      .get<ColecaoResponse<VagaDetalhe>>(API_VAGAS, { params })
      .pipe(map((response) => response.data[0] ?? null));
  }

  /**
   * Vagas publicadas, da mais recente para a mais antiga. Usa GET (e não POST) para que
   * o HTTP transfer cache do Angular reaproveite, no navegador, a resposta do build.
   */
  listar(): Observable<Vaga[]> {
    const params = comCampos(
      new HttpParams().set('sort', 'updatedAt:desc').set('pagination[pageSize]', '6'),
      CAMPOS_LISTA,
    );
    return this.http
      .get<ColecaoResponse<Vaga>>(API_VAGAS, { params })
      .pipe(map((response) => response.data));
  }
}

const FORMATO_DATA_CARD = new Intl.DateTimeFormat('pt-BR', {
  day: '2-digit',
  month: 'short',
  timeZone: 'UTC',
  year: 'numeric',
});

/**
 * Formata a data no mesmo padrão dos cards de "Na Mídia": "05 NOV 2026".
 * Usa só a parte da data, então o fuso do servidor não altera o dia exibido.
 */
export function formatarDataCard(isoDate: string): string {
  const [year, month, day] = isoDate.slice(0, 10).split('-').map(Number);
  const parts = FORMATO_DATA_CARD.formatToParts(new Date(Date.UTC(year, month - 1, day)));
  const valor = (tipo: Intl.DateTimeFormatPartTypes) => parts.find((p) => p.type === tipo)?.value ?? '';
  return `${valor('day')} ${valor('month').replace(/\./g, '').toUpperCase()} ${valor('year')}`;
}
