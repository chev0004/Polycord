const kana = /[\p{Script=Hiragana}\p{Script=Katakana}]/u;
const han = /\p{Script=Han}/gu;

let japanese: Set<string> | undefined;

const japaneseCharacters = () => {
  if (!japanese) {
    const bytes: number[] = [];
    for (let lead = 0x81; lead <= 0xfc; lead++) {
      if (lead > 0x9f && lead < 0xe0) continue;
      for (let trail = 0x40; trail <= 0xfc; trail++) bytes.push(lead, trail);
    }
    japanese = new Set(
      new TextDecoder('shift_jis').decode(new Uint8Array(bytes)),
    );
  }
  return japanese;
};

export const chineseLang = (text: string) =>
  !kana.test(text) &&
  text.match(han)?.some((character) => !japaneseCharacters().has(character))
    ? 'zh'
    : undefined;
