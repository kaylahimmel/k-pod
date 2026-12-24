import { AuthFormBase } from '../../models';

export interface DeleteAccountViewModelReturn extends AuthFormBase {
  // Asks "are you sure?" before deleting anything
  handleDeletePress: () => void;
}
