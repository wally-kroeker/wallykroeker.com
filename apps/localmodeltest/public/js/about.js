/* #/about — The Menagerie & Odd Harbour. One page that ties the fiction together. */

export function renderAbout(mount) {
  mount.innerHTML = `
  <div class="page about">
    <nav class="crumbs" aria-label="Breadcrumb">
      <a href="#/">The shop</a><span>/</span><span aria-current="page">The Menagerie</span>
    </nav>

    <header class="about__head">
      <p class="card__cat">Est. in fog · Odd Harbour, third floor</p>
      <h1>The Brass Menagerie</h1>
      <p class="about__lede">We make the impossible, politely.</p>
    </header>

    <section class="about__prose">
      <p>The Menagerie began as a clock repair counter on the third floor of a warehouse
      that the harbour once used to store fog signals — three floors above the chandlery,
      which is how most people found it. The town of Odd Harbour is not on most maps, for
      reasons the harbour defends. What arrives by ferry is small, carefully packed, and
      slightly damp. What leaves is smaller, and carries something.</p>

      <p>Everything on these shelves was made somewhere by someone who took it completely
      seriously. The storm in the bottle was caught, not manufactured. The clock runs
      four minutes slow because its maker was chronically late and decided, at fifty-two,
      to be late gently. The workshop keeps files on every object it has ever finished,
      and the files know things.</p>

      <p>The promise is a small one, and it is the whole of it: <em>nothing here will
      solve your life, but nothing here will lie to you either.</em> The lantern will not
      walk you down a road you have decided not to walk. The hourglass will give you
      twenty minutes and no more. The compass will point home, and if you are not sure
      where home is, it will wait — patiently, and at some length — while you decide.</p>

      <p>We ship from Odd Harbour, third floor, wrapped by hand either way. Free shipping
      over $120. If an object misbehaves, send us a card and describe the misbehaviour
      precisely; we have a drawer for that.</p>
    </section>

    <section class="about__departments">
      <h2>The six departments</h2>
      <div class="grid about__grid">
        <a class="dept" href="#/#shelves"><b>Weatherworks</b><span>Small meteorology for desks, windowsills and the deeply practical.</span></a>
        <a class="dept" href="#/#shelves"><b>Clockwork &amp; Hours</b><span>Instruments that keep time, occasionally on purpose.</span></a>
        <a class="dept" href="#/#shelves"><b>Curious Botanicals</b><span>Plants with opinions. Potted, packed and apologetic.</span></a>
        <a class="dept" href="#/#shelves"><b>Domestic Sorcery</b><span>Household objects that quietly do the thinking for you.</span></a>
        <a class="dept" href="#/#shelves"><b>Ink &amp; Paper</b><span>Stationery for correspondents who mean it, or wish they did.</span></a>
        <a class="dept" href="#/#shelves"><b>Celestial Wares</b><span>For the study of very large things from very small rooms.</span></a>
      </div>
    </section>

    <section class="about__file">
      <p class="lore__file">From the workshop files, first page: "The Menagerie sells
      objects. The harbour sells the ferry. Neither of us has ever explained the
      connection, and the fog keeps the accounts."</p>
    </section>

    <p class="about__back"><a class="btn btn--ghost" href="#/">Back to the shelves</a></p>
  </div>`;
}