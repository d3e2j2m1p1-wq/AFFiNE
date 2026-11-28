// ClassMap Notes: light and dark follow ClassMap's switch.
// ClassMap keeps its choice in localStorage 'classmap_theme' ('dark', anything else = light).
// The notes app (next-themes) keeps its own in 'theme'. Both live on classmap.dev, so we
// copy ClassMap's choice in before the app starts, and copy it back when it's changed here.
(function () {
  try {
    var mode = localStorage.getItem('classmap_theme') === 'dark' ? 'dark' : 'light';
    localStorage.setItem('theme', mode);
    document.documentElement.setAttribute('data-theme', mode);
    document.documentElement.style.colorScheme = mode;
    new MutationObserver(function () {
      var now = document.documentElement.getAttribute('data-theme');
      if (now === 'dark' || now === 'light') localStorage.setItem('classmap_theme', now);
    }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  } catch (e) {
    /* storage blocked: the app falls back to its own setting */
  }
})();
