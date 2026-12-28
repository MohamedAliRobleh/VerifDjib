if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      // L'app reste utilisable sans mode hors-ligne si l'enregistrement echoue.
    });
  });
}

const boutonInstaller = document.getElementById('bouton-installer');
const notifPwa = document.getElementById('notif-pwa');

function estDejaInstallee() {
  return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
}

function estIos() {
  return /iphone|ipad|ipod/i.test(window.navigator.userAgent) && !window.MSStream;
}

function afficherInstructionsIos() {
  if (!notifPwa) return;
  if (notifPwa.childElementCount > 0) {
    notifPwa.textContent = '';
    return;
  }
  const bloc = document.createElement('p');
  bloc.className = 'instructions-installation';
  bloc.textContent = "Sur iPhone : appuyez sur le bouton Partager de Safari, puis sur \"Sur l'ecran d'accueil\".";
  notifPwa.appendChild(bloc);
}

if (boutonInstaller && !estDejaInstallee()) {
  if (estIos()) {
    boutonInstaller.hidden = false;
    boutonInstaller.addEventListener('click', afficherInstructionsIos);
  } else {
    let evenementInstallation = null;

    window.addEventListener('beforeinstallprompt', (evenement) => {
      evenement.preventDefault();
      evenementInstallation = evenement;
      boutonInstaller.hidden = false;
    });

    boutonInstaller.addEventListener('click', async () => {
      if (!evenementInstallation) return;
      boutonInstaller.disabled = true;
      evenementInstallation.prompt();
      await evenementInstallation.userChoice;
      evenementInstallation = null;
      boutonInstaller.hidden = true;
      boutonInstaller.disabled = false;
    });

    window.addEventListener('appinstalled', () => {
      boutonInstaller.hidden = true;
    });
  }
}
