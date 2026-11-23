export class AcceptanceItemResponseDto {
  id!: string;
  sourceTaskId!: string;
  functionName!: string;
  description!: string;
  sourceTaskSnapshot!: Record<string, unknown>;
}

export class AcceptanceResponseDto {
  id!: string;
  code!: string;
  workOrderId!: string;
  version!: number;
  status!: string;
  title!: string;
  acceptanceDate!: string | null;
  acceptanceNumber!: string | null;
  partyA!: string;
  partyB!: string;
  conclusion!: string;
  opinion!: string | null;
  signedAt!: Date | null;
  contentHash!: string | null;
  createdAt!: Date;
  items!: AcceptanceItemResponseDto[];
}
