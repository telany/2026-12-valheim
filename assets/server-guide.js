(() => {
  const defaultAddress = '176.57.181.132:28800';
  const status = document.querySelector('#copy-status');

  function announce(message, state) {
    if (!status) return;
    status.textContent = message;
    status.dataset.state = state;
  }

  function selectAddress(address) {
    const addressElement = [...document.querySelectorAll('[data-server-address]')]
      .find(element => element.textContent.trim() === address);
    if (!addressElement) return false;
    const selection = window.getSelection();
    if (!selection) return false;
    const range = document.createRange();
    range.selectNodeContents(addressElement);
    selection.removeAllRanges();
    selection.addRange(range);
    addressElement.focus({ preventScroll: true });
    return true;
  }

  document.querySelectorAll('[data-copy-address]').forEach(button => {
    button.addEventListener('click', async () => {
      const address = button.dataset.copyAddress || defaultAddress;
      try {
        if (!navigator.clipboard || !window.isSecureContext) throw new Error('Clipboard unavailable');
        await navigator.clipboard.writeText(address);
        announce('Serveradresse kopiert. Du kannst sie jetzt in Valheim einfuegen.', 'success');
      } catch {
        const selected = selectAddress(address);
        announce(selected
          ? 'Automatisches Kopieren ist hier nicht moeglich. Die Adresse ist markiert; bitte manuell kopieren.'
          : `Bitte die Adresse manuell kopieren: ${address}`, 'manual');
      }
    });
  });
})();
