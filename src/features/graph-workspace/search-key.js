export function searchKey(text) {
  return text
    .normalize('NFC')
    .toLocaleLowerCase('uk')
    .trim()
    .replace(/['’‘ʼ`]/g, '')
    .replace(/\s+/g, ' ');
}
