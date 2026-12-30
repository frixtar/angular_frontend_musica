/** Respuesta de un JsonResource de Laravel: `{ data: T }`. */
export interface ApiResource<T> {
  data: T;
}

export interface ApiPaginationLinks {
  first: string | null;
  last: string | null;
  prev: string | null;
  next: string | null;
}

export interface ApiPaginationMeta {
  current_page: number;
  last_page: number;
  per_page: number;
  total: number;
  from: number | null;
  to: number | null;
}

/** Respuesta paginada de un ResourceCollection de Laravel. */
export interface ApiPaginated<T> {
  data: T[];
  links: ApiPaginationLinks;
  meta: ApiPaginationMeta;
}

/** Cuerpo de un error 422 de validación de Laravel. */
export interface ApiValidationErrorBody {
  message: string;
  errors: Record<string, string[]>;
}

/** Página de resultados ya adaptada al cliente. */
export interface Page<T> {
  items: T[];
  currentPage: number;
  lastPage: number;
  perPage: number;
  total: number;
  /** Posición (1-based) del primer y último elemento de la página; null si está vacía. */
  from: number | null;
  to: number | null;
}

/** Datos de paginación de una página, sin los elementos. */
export type PaginationMeta = Omit<Page<unknown>, 'items'>;

export function toPage<A, T>(response: ApiPaginated<A>, map: (item: A) => T): Page<T> {
  return {
    items: response.data.map(map),
    currentPage: response.meta.current_page,
    lastPage: response.meta.last_page,
    perPage: response.meta.per_page,
    total: response.meta.total,
    from: response.meta.from,
    to: response.meta.to,
  };
}
