/* Optional local diagnostics adapter: preserve the SDK surface and call semantics. */
import * as SDK from 'https://www.gstatic.com/firebasejs/12.0.0/firebase-firestore.js';
export const {getFirestore,doc,serverTimestamp,collection,query,where,limit,orderBy,Timestamp}=SDK;
const call=(name)=>(...args)=>{const sdk=SDK[name];const adapter=window.KCUsage?.wrap?.(name,sdk);return (adapter||sdk)(...args);};
export const getDoc=call('getDoc'),getDocFromServer=call('getDocFromServer'),getDocs=call('getDocs'),setDoc=call('setDoc'),updateDoc=call('updateDoc'),deleteDoc=call('deleteDoc'),onSnapshot=call('onSnapshot'),runTransaction=call('runTransaction');
