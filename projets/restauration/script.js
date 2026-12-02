/* Le sous-verre : quand on survole une entrée de la carte (ou qu'on
   y arrive au clavier), la photo du lieu se pose à droite de la carte,
   à la hauteur de l'entrée. Sur mobile, les photos sont déjà dans la carte. */
(function () {
  var wrap = document.querySelector('.carte-wrap');
  var coaster = document.querySelector('.sous-verre');
  if (!wrap || !coaster) return;
  var img = coaster.querySelector('img');
  var canHover = window.matchMedia('(hover: hover) and (pointer: fine) and (min-width: 1180px)');

  // précharge les photos pour que le sous-verre apparaisse sans attente
  document.querySelectorAll('.entree').forEach(function (entree) {
    new Image().src = entree.getAttribute('data-photo');
  });

  function show(entree) {
    if (!canHover.matches) return;
    img.src = entree.getAttribute('data-photo');
    var top = entree.offsetTop + entree.offsetHeight / 2 - coaster.offsetHeight / 2;
    coaster.style.top = Math.max(0, top) + 'px';
    coaster.classList.add('visible');
  }

  function hide() {
    coaster.classList.remove('visible');
  }

  document.querySelectorAll('.entree').forEach(function (entree) {
    entree.addEventListener('mouseenter', function () { show(entree); });
    entree.addEventListener('mouseleave', hide);
    var link = entree.querySelector('h2 a');
    if (link) {
      link.addEventListener('focus', function () { show(entree); });
      link.addEventListener('blur', hide);
    }
  });
})();
