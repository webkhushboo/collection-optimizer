export type PaymentBehavior = 'good' | 'fair' | 'poor';
export type ResponseLevel = 'high' | 'medium' | 'low';
export type CommunicationChannel = 'sms' | 'email' | 'phone' | 'mail';

export interface Borrower {
  id: string;
  name: string;
  email: string;
  phone: string;
  daysPastDue: number;
  overdueAmount: number;
  priorPaymentBehavior: PaymentBehavior;
  responseHistory: ResponseLevel;
  preferredChannel: CommunicationChannel;
  repaymentPromises: number;
  hardshipIndicator: boolean;
}
