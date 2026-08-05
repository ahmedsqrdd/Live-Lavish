/**
 * Every page in the site. Add new pages here — smoke and chrome-parity
 * specs iterate this list, so a page added without a line here is untested.
 */
const PAGES = [
  { path: "/index.html",       name: "Home",           nav: "Home" },
  { path: "/fleet.html",       name: "Fleet",          nav: "Fleet" },
  // vehicle.html renders whichever car ?id= names; without one it shows a
  // not-found panel, which vehicle.spec.js covers separately.
  { path: "/vehicle.html?id=range-rover-sport", name: "Vehicle detail", nav: "Fleet" },
  { path: "/booking.html",     name: "Booking",        nav: null },
  { path: "/contact.html",     name: "Contact",        nav: "Contact" },
  { path: "/corporate.html",   name: "Corporate hire", nav: "Corporate Hire" },
  { path: "/about.html",       name: "About",          nav: "About" },
  { path: "/confirmation.html", name: "Confirmation",  nav: null }
];

module.exports = { PAGES };
