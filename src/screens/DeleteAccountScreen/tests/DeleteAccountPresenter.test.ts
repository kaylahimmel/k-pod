import { DELETE_ACCOUNT_EXPLANATION } from '../DeleteAccountPresenter';

describe('DeleteAccountPresenter', () => {
  it('should say the cloud copy goes, on-phone data stays, and it is permanent', () => {
    expect(DELETE_ACCOUNT_EXPLANATION).toContain('saved in the cloud');
    expect(DELETE_ACCOUNT_EXPLANATION).toContain('stays until');
    expect(DELETE_ACCOUNT_EXPLANATION).toContain("can't be undone");
  });
});
