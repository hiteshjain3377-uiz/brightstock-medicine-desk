export interface OfflinePayment {
  paymentMethod: string;
  clearsDues: number;
  membershipSale: boolean;
  membershipDiscount: number;
  stampDiscount: number;
}

export function canSaveCheckoutOffline(input: OfflinePayment): boolean {
  return ["cash", "upi", "card"].includes(input.paymentMethod) && input.clearsDues === 0 &&
    !input.membershipSale && input.membershipDiscount === 0 && input.stampDiscount === 0;
}