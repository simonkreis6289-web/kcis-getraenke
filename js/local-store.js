/* KCZ1 is intentionally not plain JSON: old readers fail closed instead of treating a compressed queue as empty.
 * Lossless browser storage. Stored operations and receipts are never discarded. */
(() => {
  'use strict';
  const marker = '__kcLocal', prefix = 'KCZ1:';
  function checksum(text) {
    let hash = 2166136261;
    for (let i=0;i<text.length;i++) hash = Math.imul(hash ^ text.charCodeAt(i),16777619);
    return (hash>>>0).toString(16);
  }
  function encode(text) {
    const data = LZString.compressToUTF16(text);
    return prefix + JSON.stringify({[marker]:1,length:text.length,checksum:checksum(text),data});
  }
  function decode(raw, fallback=null) {
    if (raw===null || raw===undefined || raw==='') return fallback;
    const value = JSON.parse(raw.startsWith(prefix)?raw.slice(prefix.length):raw);
    if (value?.[marker]!==1) return value;
    const text = LZString.decompressFromUTF16(value.data);
    if (typeof text!=='string' || text.length!==value.length || checksum(text)!==value.checksum)
      throw Error('Die lokale Sicherung konnte nicht vollständig gelesen werden. Sie bleibt gespeichert.');
    return JSON.parse(text);
  }
  function getJSON(key, fallback=null) { return decode(localStorage.getItem(key),fallback); }
  function compactClubCache() {
    const key='kcis_club_system_v1',raw=localStorage.getItem(key);
    if (!raw || raw.startsWith(prefix)) return;
    const packed=encode(raw);
    if (packed.length<raw.length) localStorage.setItem(key,packed);
  }
  function setJSON(key,value) {
    const text=JSON.stringify(value),saved=localStorage.getItem(key);
    // Once a large record needed compression, keep it compact on later writes.
    const compact=text.length>8192 && (key==='kcis_club_system_v1' && text.length>131072 || saved?.startsWith(prefix));
    let packed=compact?encode(text):null;
    try { localStorage.setItem(key,packed&&packed.length<text.length?packed:text); }
    catch (error) {
      if (error.name==='SecurityError') throw error;
      // A redundant club cache can fill the origin before the next outbox write.
      // Replace it atomically with an equivalent representation, never remove it.
      try { compactClubCache(); } catch (_) { /* The original record remains intact. */ }
      packed ||= encode(text);
      if (packed.length>=text.length) throw error;
      localStorage.setItem(key,packed);
    }
  }
  window.KCLocalStore=Object.freeze({getJSON,setJSON,decode});
})();
