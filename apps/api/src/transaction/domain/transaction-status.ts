export type TransactionStatus = 'PENDING' | 'APPROVED' | 'DECLINED' | 'VOIDED' | 'ERROR';
export type FinalStatus = Exclude<TransactionStatus, 'PENDING'>;
export type CardBrand = 'VISA' | 'MASTERCARD';
