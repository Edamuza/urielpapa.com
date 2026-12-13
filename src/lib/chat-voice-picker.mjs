/** @template {{lang:string, name:string, localService:boolean}} V
 * @param {V[]} voices
 * @param {string} userAgent
 */
export function pickEnglishVoice(voices, userAgent) {
  const english = voices.filter(v => /^en(?:[-_]|$)/i.test(v.lang));
  const installed = english.filter(v => v.localService);
  const quality = installed.find(v => /Enhanced|Premium/i.test(v.name));
  if (quality) return quality;
  if (/iPhone|iPad|iPod|Macintosh/i.test(userAgent)) {
    for (const name of ["Samantha", "Daniel", "Karen"]) {
      const apple = english.find(v => v.name.includes(name));
      if (apple) return apple;
    }
  }
  if (/Chrome|Chromium|CriOS/i.test(userAgent)) {
    const google = english.find(v => v.name === "Google US English");
    if (google) return google;
  }
  return installed[0] ?? english[0];
}
