/* S.I.A. — enlace de vuelta a la oficina de Santi desde cualquier página de la sala de estudio.
   En el Mac la oficina está en http://127.0.0.1:4321; en el iPhone y el iPad, por Tailscale (https). */
(() => {
  const esMac = /Macintosh/.test(navigator.userAgent) && !('ontouchstart' in window);
  const OFICINA = esMac ? 'http://127.0.0.1:4321/' : 'https://macbook-pro-de-santiago.tail6be54b.ts.net/';
  const poner = () => {
    if (document.querySelector('.sia-enlace')) return;
    const a = document.createElement('a');
    a.className = 'sia-enlace'; a.href = OFICINA; a.title = 'Volver a S.I.A. (la oficina)';
    a.innerHTML = '<i aria-hidden="true"></i><span>S.I.A.</span>';
    document.body.appendChild(a);
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', poner); else poner();
})();
