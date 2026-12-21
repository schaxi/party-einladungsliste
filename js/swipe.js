// Swipe-Gesten für eine Karte. onDecide('yes'|'no') wird nach dem Rausfliegen aufgerufen.
const Swipe = (() => {
  const THRESHOLD = 0.28; // Anteil der Kartenbreite

  function attach(card, onDecide) {
    let startX = 0, startY = 0, dx = 0, dy = 0, dragging = false, pid = null;
    const stampYes = card.querySelector('.stamp.yes');
    const stampNo = card.querySelector('.stamp.no');

    function setTransform() {
      const rot = dx / 18;
      card.style.transform = `translate(${dx}px, ${dy}px) rotate(${rot}deg)`;
      const ratio = Math.min(Math.abs(dx) / (card.offsetWidth * THRESHOLD), 1);
      stampYes.style.opacity = dx > 0 ? ratio : 0;
      stampNo.style.opacity = dx < 0 ? ratio : 0;
    }

    card.addEventListener('pointerdown', e => {
      if (card.dataset.gone) return;
      dragging = true; pid = e.pointerId;
      startX = e.clientX; startY = e.clientY; dx = dy = 0;
      card.classList.remove('anim');
      card.setPointerCapture(pid);
    });
    card.addEventListener('pointermove', e => {
      if (!dragging || e.pointerId !== pid) return;
      dx = e.clientX - startX;
      dy = (e.clientY - startY) * 0.4;
      setTransform();
    });
    const end = e => {
      if (!dragging || e.pointerId !== pid) return;
      dragging = false;
      if (Math.abs(dx) > card.offsetWidth * THRESHOLD) {
        fling(card, dx > 0 ? 'yes' : 'no', onDecide);
      } else {
        card.classList.add('anim');
        dx = dy = 0;
        setTransform();
      }
    };
    card.addEventListener('pointerup', end);
    card.addEventListener('pointercancel', end);
  }

  function fling(card, decision, onDecide) {
    if (card.dataset.gone) return;
    card.dataset.gone = '1';
    const dir = decision === 'yes' ? 1 : -1;
    card.classList.add('anim');
    card.querySelector('.stamp.' + decision).style.opacity = 1;
    card.style.transform = `translate(${dir * window.innerWidth * 1.3}px, -40px) rotate(${dir * 30}deg)`;
    card.style.opacity = '0';
    card.style.pointerEvents = 'none';
    // Sofort entscheiden, damit die nächste Karte gleich bedienbar ist; die alte fliegt als Overlay weiter
    setTimeout(() => card.remove(), 350);
    onDecide(decision);
  }

  return { attach, fling };
})();
