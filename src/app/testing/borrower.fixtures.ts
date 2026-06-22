import { Borrower } from '../models/borrower.model';

export function createBorrower(overrides: Partial<Borrower> = {}): Borrower {
  return {
    id: 'BRW-TEST',
    name: 'Test Borrower',
    email: 'test@email.com',
    phone: '+91-9000000000',
    daysPastDue: 20,
    overdueAmount: 10000,
    priorPaymentBehavior: 'fair',
    responseHistory: 'medium',
    preferredChannel: 'sms',
    repaymentPromises: 0,
    hardshipIndicator: false,
    ...overrides,
  };
}
