export interface PaginationMetadataInterface {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface PaginatedResponseInterface<T> {
  data: T[];
  pagination: PaginationMetadataInterface;
}
