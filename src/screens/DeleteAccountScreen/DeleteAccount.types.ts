import { AuthFormBase, AuthTextChangeHandler } from '../../models';

export interface DeleteAccountViewModelReturn extends AuthFormBase {
  password: string;
  handlePasswordChange: AuthTextChangeHandler;
  // Checks the field, then asks "are you sure?" before deleting anything
  handleDeletePress: () => void;
}
