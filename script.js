const form = document.querySelector('#play-form');
const nameInput = document.querySelector('#player-name');
const nameCount = document.querySelector('#name-count');
const message = document.querySelector('#play-message');

const savedName = localStorage.getItem('blade-player-name');
if (savedName) nameInput.value = savedName;
updateCounter();

function updateCounter() {
  nameCount.textContent = `${nameInput.value.length}/18`;
}

nameInput.addEventListener('input', () => {
  // Keep player names on one line and remove control characters.
  const cleanName = nameInput.value.replace(/[\r\n\t]/g, '');
  if (cleanName !== nameInput.value) nameInput.value = cleanName;
  updateCounter();
  message.textContent = 'İlk savaşına hazırlan!';
  message.classList.remove('error');
});

form.addEventListener('submit', (event) => {
  event.preventDefault();
  const playerName = nameInput.value.trim();

  if (!playerName) {
    message.textContent = 'Devam etmek için önce bir oyuncu adı yazmalısın.';
    message.classList.add('error');
    nameInput.focus();
    return;
  }

  localStorage.setItem('blade-player-name', playerName);
  message.textContent = `Hoş geldin, ${playerName}! Oyun sunucuları henüz hazırlanıyor.`;
  message.classList.remove('error');
});
