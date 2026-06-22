import { createBorrower } from './borrower.fixtures';

describe('createBorrower', () => {
  it('should return default borrower when called without overrides', () => {
    const borrower = createBorrower();

    expect(borrower.id).toBe('BRW-TEST');
    expect(borrower.name).toBe('Test Borrower');
    expect(borrower.preferredChannel).toBe('sms');
  });
});
