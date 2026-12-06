{
  const hdr = document.querySelector('header'), btn = document.getElementById('menuBtn');
  if (hdr && btn) {
    btn.addEventListener('click', () => { const o = hdr.classList.toggle('open'); btn.setAttribute('aria-expanded', o); });
  }
  // Close an open dropdown when clicking elsewhere, and only allow one open at a time
  const all = () => document.querySelectorAll('nav details');
  all().forEach(d => d.addEventListener('toggle', () => { if (d.open) all().forEach(o => { if (o !== d) o.open = false; }); }));
  document.addEventListener('click', e => { all().forEach(d => { if (d.open && !d.contains(e.target)) d.open = false; }); });
}
{
  const els = document.querySelectorAll('.prose > h2, .prose > figure, .cards > *, .contact > *, .gallery > *, .vrow');
  if ('IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    document.documentElement.classList.add('js');
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' });
    els.forEach(el => { el.classList.add('reveal'); io.observe(el); });
  }
}
