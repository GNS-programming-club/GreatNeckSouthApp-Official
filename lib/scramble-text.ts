export function scrambleText(
  text: string,
  revealedCount: number,
  pickGlyph: (index: number) => string
) {
  return Array.from(text)
    .map((character, index) => {
      if (index < revealedCount || /\s/.test(character)) {
        return character;
      }

      return pickGlyph(index);
    })
    .join('');
}
