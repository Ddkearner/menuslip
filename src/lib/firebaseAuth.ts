import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { app, registerAuthUserGetter } from './firebase';

export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();

registerAuthUserGetter(() => auth.currentUser);
