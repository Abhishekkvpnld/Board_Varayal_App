export function speakMalayalamNumber(number) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(`നമ്പർ ${number}`);
    utterance.lang = 'ml-IN';
    utterance.rate = 0.95;
    window.speechSynthesis.speak(utterance);
  } catch (e) {
    // Ignore speech synthesis errors
  }
}

export function speakMalayalamWinner(userName, boardNumber, rank = 1) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    const utterance = new SpeechSynthesisUtterance(
      `അഭിനന്ദനങ്ങൾ! ${rank}ാം സമ്മാനം ബോർഡ് നമ്പർ ${boardNumber}, ${userName} വിജയിച്ചു`
    );
    utterance.lang = 'ml-IN';
    utterance.rate = 0.95;
    window.speechSynthesis.speak(utterance);
  } catch (e) {
    // Ignore speech synthesis errors
  }
}
