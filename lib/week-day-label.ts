type WeekDayLabelInput = {
  dateLabel: string;
  letter: string | null;
  isToday: boolean;
  isLoading: boolean;
};

function letterPhrase(letter: string | null, isLoading: boolean) {
  if (letter === null) {
    return isLoading ? 'day letter loading' : 'day letter unknown';
  }

  if (letter === 'Off') {
    return 'no school';
  }

  return letter.trim() === '' ? null : `${letter} day`;
}

export function weekDayLabel({ dateLabel, letter, isToday, isLoading }: WeekDayLabelInput) {
  const parts = [isToday ? 'Today' : null, dateLabel, letterPhrase(letter, isLoading)];

  return parts.filter((part) => part !== null).join(', ');
}
